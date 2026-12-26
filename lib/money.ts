import { MAX_CENTS, type Expense, type Payment, type Share } from "./types";

/** "$1,200.50" -> 120050. Returns null for anything that isn't a positive dollar amount. */
export function parseDollars(input: string): number | null {
  const text = input.trim().replace(/^\$\s*/, "");
  const match = /^(\d{1,3}(?:,\d{3})+|\d*)(?:\.(\d{0,2}))?$/.exec(text);
  if (!match) return null;
  const whole = match[1].replaceAll(",", "");
  const fraction = match[2] ?? "";
  if (whole.length > 9 || (whole === "" && fraction === "")) return null;
  const cents = Number(whole || "0") * 100 + Number(fraction.padEnd(2, "0"));
  return cents > 0 && cents <= MAX_CENTS ? cents : null;
}

export function formatCents(cents: number): string {
  const abs = Math.abs(cents);
  const whole = Math.trunc(abs / 100).toLocaleString("en-US");
  return `${cents < 0 ? "-" : ""}$${whole}.${String(abs % 100).padStart(2, "0")}`;
}

/** Plain text for an amount input: 36000 -> "360.00" */
export function centsToInput(cents: number): string {
  return `${Math.trunc(cents / 100)}.${String(cents % 100).padStart(2, "0")}`;
}

/** Leftover cents go to the first people in the list, so shares always add up exactly. */
export function splitEqually(amountCents: number, memberIds: string[]): Share[] {
  if (memberIds.length === 0) throw new Error("Nobody to split between");
  const base = Math.floor(amountCents / memberIds.length);
  const leftover = amountCents % memberIds.length;
  return memberIds.map((memberId, i) => ({
    memberId,
    shareCents: base + (i < leftover ? 1 : 0),
  }));
}

/** Positive = is owed money. Negative = owes money. All balances sum to zero. */
export function computeBalances(
  memberIds: string[],
  expenses: Pick<Expense, "payerId" | "amountCents" | "shares">[],
  payments: Pick<Payment, "fromId" | "toId" | "amountCents">[],
): Map<string, number> {
  const balances = new Map(memberIds.map((id) => [id, 0]));
  const add = (id: string, cents: number) => balances.set(id, (balances.get(id) ?? 0) + cents);
  for (const expense of expenses) {
    add(expense.payerId, expense.amountCents);
    for (const share of expense.shares) add(share.memberId, -share.shareCents);
  }
  for (const payment of payments) {
    add(payment.fromId, payment.amountCents);
    add(payment.toId, -payment.amountCents);
  }
  return balances;
}

export type Suggestion = { fromId: string; toId: string; amountCents: number };

/** Biggest debtor pays biggest creditor, until everyone is at zero. */
export function suggestPayments(balances: Map<string, number>): Suggestion[] {
  const people = [...balances].map(([id, cents]) => ({ id, cents }));
  const suggestions: Suggestion[] = [];
  for (;;) {
    let from = people[0];
    let to = people[0];
    for (const person of people) {
      if (person.cents < from.cents) from = person;
      if (person.cents > to.cents) to = person;
    }
    if (!from || from.cents >= 0 || to.cents <= 0) return suggestions;
    const amountCents = Math.min(-from.cents, to.cents);
    suggestions.push({ fromId: from.id, toId: to.id, amountCents });
    from.cents += amountCents;
    to.cents -= amountCents;
  }
}

/** Spending for one month ("YYYY-MM"), or for all time when month is null. Payments are not spending, so they aren't passed in. */
export function spendingTotals(
  expenses: Pick<Expense, "date" | "amountCents" | "category" | "shares">[],
  month: string | null,
  memberId: string,
) {
  let total = 0;
  let mine = 0;
  const byCategory = new Map<string, number>();
  for (const expense of expenses) {
    if (month && !expense.date.startsWith(`${month}-`)) continue;
    total += expense.amountCents;
    mine += expense.shares.find((s) => s.memberId === memberId)?.shareCents ?? 0;
    byCategory.set(expense.category, (byCategory.get(expense.category) ?? 0) + expense.amountCents);
  }
  const categories = [...byCategory].sort((a, b) => b[1] - a[1]);
  return { total, mine, categories };
}
