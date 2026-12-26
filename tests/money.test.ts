import { describe, expect, it } from "vitest";
import {
  computeBalances,
  formatCents,
  spendingTotals,
  parseDollars,
  splitEqually,
  suggestPayments,
} from "@/lib/money";

const expense = (payerId: string, amountCents: number, people: string[], date = "2026-12-01", category = "Rent" as const) => ({
  payerId,
  amountCents,
  date,
  category,
  shares: splitEqually(amountCents, people),
});
const sum = (numbers: Iterable<number>) => [...numbers].reduce((a, b) => a + b, 0);

describe("splitting", () => {
  it("gives the leftover cent to the first person", () => {
    expect(splitEqually(10000, ["a", "b", "c"]).map((s) => s.shareCents)).toEqual([3334, 3333, 3333]);
  });

  it("always adds up to the exact total", () => {
    for (let people = 1; people <= 8; people++) {
      const ids = Array.from({ length: people }, (_, i) => String(i));
      for (const cents of [1, 2, 7, 99, 100, 101, 12345, 99999999, 100000000]) {
        const shares = splitEqually(cents, ids).map((s) => s.shareCents);
        expect(sum(shares)).toBe(cents);
        expect(Math.max(...shares) - Math.min(...shares)).toBeLessThanOrEqual(1);
      }
    }
  });

  it("refuses to split between nobody", () => {
    expect(() => splitEqually(100, [])).toThrow();
  });
});

describe("reading amounts", () => {
  it.each([
    ["45", 4500],
    ["$1,200.50", 120050],
    ["0.07", 7],
    [".5", 50],
    ["19.99", 1999],
    ["1000000", 100000000],
  ])("%s", (text, cents) => expect(parseDollars(text)).toBe(cents));

  it.each(["", ".", "0", "-5", "1.234", "12,34", "abc", "1e5", "1000000.01", "€5"])("rejects %j", (text) =>
    expect(parseDollars(text)).toBeNull(),
  );

  it("formats cents", () => {
    expect(formatCents(130500)).toBe("$1,305.00");
    expect(formatCents(-5)).toBe("-$0.05");
  });
});

describe("Asha, Ben and Chitra", () => {
  const people = ["Asha", "Ben", "Chitra"];
  const expenses = [
    expense("Asha", 120000, people),
    expense("Ben", 6000, people),
    expense("Chitra", 4500, ["Asha", "Chitra"]),
  ];

  it("gets the balances right", () => {
    expect(Object.fromEntries(computeBalances(people, expenses, []))).toEqual({
      Asha: 75750,
      Ben: -36000,
      Chitra: -39750,
    });
  });

  it("settles to zero, and spending stays the same", () => {
    const payments = suggestPayments(computeBalances(people, expenses, []));
    expect(payments).toEqual([
      { fromId: "Chitra", toId: "Asha", amountCents: 39750 },
      { fromId: "Ben", toId: "Asha", amountCents: 36000 },
    ]);
    expect([...computeBalances(people, expenses, payments).values()]).toEqual([0, 0, 0]);
    expect(spendingTotals(expenses, "2026-12", "Asha").total).toBe(130500);
  });
});

describe("settling up any home", () => {
  it("always clears every balance in fewer payments than people", () => {
    let seed = 7;
    const random = (max: number) => (seed = (seed * 48271) % 2147483647) % max;
    for (let round = 0; round < 300; round++) {
      const people = Array.from({ length: 2 + random(7) }, (_, i) => String(i));
      const expenses = Array.from({ length: 1 + random(10) }, () => {
        const ticked = people.filter(() => random(3) > 0);
        return expense(people[random(people.length)], 1 + random(500000), ticked.length ? ticked : people);
      });
      const balances = computeBalances(people, expenses, []);
      expect(sum(balances.values())).toBe(0);
      const payments = suggestPayments(balances);
      expect(payments.length).toBeLessThan(people.length);
      expect(payments.every((p) => p.amountCents > 0 && p.fromId !== p.toId)).toBe(true);
      expect([...computeBalances(people, expenses, payments).values()].every((c) => c === 0)).toBe(true);
    }
  });
});

describe("totals", () => {
  it("counts one month, your share, and each category", () => {
    const expenses = [
      { ...expense("a", 10000, ["a", "b", "c"], "2026-12-31"), category: "Food" as const },
      { ...expense("b", 5000, ["b"], "2026-12-01"), category: "Rent" as const },
      expense("a", 999, ["a"], "2026-11-30"),
    ];
    expect(spendingTotals(expenses, "2026-12", "a")).toEqual({
      total: 15000,
      mine: 3334,
      categories: [["Food", 10000], ["Rent", 5000]],
    });
    expect(spendingTotals(expenses, null, "a")).toMatchObject({ total: 15999, mine: 4333 });
  });
});
