"use client";

import Link from "next/link";
import { useState } from "react";
import { useHome } from "@/components/home-provider";
import { ShareLink } from "@/components/share-link";
import { BottomBar, ErrorNote, Logo, MainLink, QuietButton } from "@/components/ui";
import { messageOf } from "@/lib/client";
import { formatDay } from "@/lib/dates";
import { formatCents, suggestPayments } from "@/lib/money";
import type { Expense, Payment } from "@/lib/types";

export default function HomePage() {
  const { base, token, home, copy, me, balances, nameOf, switchPerson } = useHome();
  const [showLink, setShowLink] = useState(false);
  const mine = balances.get(me.id) ?? 0;
  const suggestions = suggestPayments(balances);
  const showRepeating = copy.repeats || home.recurring.length > 0;
  const rows = [
    ...home.expenses.map((e) => ({ ...e, kind: "expense" as const })),
    ...home.payments.map((p) => ({ ...p, kind: "payment" as const })),
  ].sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt));

  return (
    <main className="flex min-h-dvh flex-col pt-4">
      <header className="flex items-center justify-between gap-3">
        <Logo />
        <span className="-mr-3 flex">
          <Link href="/groups" className="flex min-h-11 items-center rounded-xl px-3 font-semibold text-brand hover:bg-wash">
            All groups
          </Link>
          <QuietButton aria-expanded={showLink} onClick={() => setShowLink(!showLink)}>
            {showLink ? "Close" : "Share"}
          </QuietButton>
        </span>
      </header>

      {showLink && (
        <section className="mt-3 rounded-2xl bg-wash p-4">
          <ShareLink token={token} kind={home.kind} />
        </section>
      )}

      <section className="mt-7">
        <h1 className="text-soft wrap-anywhere">{home.name}</h1>
        <p
          className={`mt-1 text-3xl leading-tight font-bold text-balance ${
            mine > 0 ? "text-owed" : mine < 0 ? "text-owe" : ""
          }`}
        >
          {mine > 0 && `You are owed ${formatCents(mine)}`}
          {mine < 0 && `You owe ${formatCents(-mine)}`}
          {mine === 0 && "You're all settled up"}
        </p>
        <p className="flex flex-wrap items-center text-soft">
          <span className="wrap-anywhere">You&rsquo;re using Hanchu as {me.name}.</span>
          <button type="button" onClick={switchPerson} className="min-h-11 px-2 font-semibold text-brand">
            Not you?
          </button>
        </p>
      </section>

      {suggestions.length > 0 && (
        <section className="mt-5">
          <h2 className="font-bold">Who pays whom</h2>
          <ul className="mt-1">
            {suggestions.map((s) => (
              <li key={`${s.fromId}${s.toId}`} className="flex justify-between gap-4 py-1.5">
                <span className="wrap-anywhere">
                  {s.fromId === me.id ? "You pay" : `${nameOf(s.fromId)} pays`}{" "}
                  {s.toId === me.id ? "you" : nameOf(s.toId)}
                </span>
                <span className="font-semibold tabular-nums">{formatCents(s.amountCents)}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <nav className="mt-4 grid auto-cols-fr grid-flow-col gap-2.5">
        {[
          ["Settle up", "settle"],
          ["Totals", "totals"],
          ...(showRepeating ? [["Repeating", "repeating"]] : []),
        ].map(([label, path]) => (
          <Link
            key={path}
            href={`${base}/${path}`}
            className="flex min-h-12 items-center justify-center rounded-xl bg-wash font-semibold text-brand hover:bg-line"
          >
            {label}
          </Link>
        ))}
      </nav>

      <section className="mt-8 grow">
        <h2 className="font-bold">Expenses</h2>
        {rows.length === 0 ? (
          <p className="mt-2 text-soft">
            Nothing here yet. Add your first expense, {copy.firstExpense}.
          </p>
        ) : (
          <ul className="mt-1 divide-y divide-line">
            {rows.map((row) => (
              <li key={row.id}>
                {row.kind === "expense" ? <ExpenseRow expense={row} /> : <PaymentRow payment={row} />}
              </li>
            ))}
          </ul>
        )}
      </section>

      <BottomBar>
        <MainLink href={`${base}/add`}>Add expense</MainLink>
      </BottomBar>
    </main>
  );
}

function ExpenseRow({ expense }: { expense: Expense }) {
  const { base, me, nameOf } = useHome();
  const share = expense.shares.find((s) => s.memberId === me.id)?.shareCents ?? 0;
  const paid = expense.payerId === me.id;
  const lent = expense.amountCents - share;

  return (
    <Link
      href={`${base}/expense/${expense.id}`}
      className="-mx-2 flex items-center justify-between gap-4 rounded-xl px-2 py-3 hover:bg-wash"
    >
      <span className="min-w-0">
        <span className="block font-semibold wrap-anywhere">{expense.title}</span>
        <span className="block text-sm text-soft wrap-anywhere">
          {formatDay(expense.date)}, {paid ? "you" : nameOf(expense.payerId)} paid{" "}
          {formatCents(expense.amountCents)}
          {expense.recurringId && ", repeats monthly"}
        </span>
      </span>
      {paid && lent > 0 && <Amount label="You lent" cents={lent} color="text-owed" />}
      {!paid && share > 0 && <Amount label="You owe" cents={share} color="text-owe" />}
      {((paid && lent === 0) || (!paid && share === 0)) && (
        <span className="shrink-0 text-sm text-soft">{paid ? "Just you" : "Not included"}</span>
      )}
    </Link>
  );
}

function Amount({ label, cents, color }: { label: string; cents: number; color: string }) {
  return (
    <span className={`shrink-0 text-right ${color}`}>
      <span className="block text-sm">{label}</span>
      <span className="block font-bold tabular-nums">{formatCents(cents)}</span>
    </span>
  );
}

function PaymentRow({ payment }: { payment: Payment }) {
  const { me, nameOf, change } = useHome();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const from = payment.fromId === me.id ? "You" : nameOf(payment.fromId);
  const to = payment.toId === me.id ? "you" : nameOf(payment.toId);

  async function remove() {
    setBusy(true);
    setError("");
    try {
      await change(`/payments/${payment.id}`, "DELETE");
    } catch (e) {
      setError(messageOf(e));
      setBusy(false);
    }
  }

  return (
    <>
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className="-mx-2 flex w-[calc(100%+1rem)] items-center justify-between gap-4 rounded-xl px-2 py-3 text-left hover:bg-wash"
      >
        <span className="min-w-0">
          <span className="block font-semibold wrap-anywhere">
            {from} paid {to}
          </span>
          <span className="block text-sm text-soft">{formatDay(payment.date)}, payment</span>
        </span>
        <span className="shrink-0 font-bold tabular-nums">{formatCents(payment.amountCents)}</span>
      </button>
      {open && (
        <div className="pb-3">
          {error && <ErrorNote>{error}</ErrorNote>}
          <QuietButton onClick={remove} disabled={busy} className="-ml-3 text-[#9b1c1c]!">
            {busy ? "Deleting…" : "Delete this payment"}
          </QuietButton>
        </div>
      )}
    </>
  );
}
