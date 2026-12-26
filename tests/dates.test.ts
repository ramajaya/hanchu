import { describe, expect, it } from "vitest";
import { firstRepeat, nextMonthly, todayIn } from "@/lib/dates";
import { expenseInput } from "@/lib/validation";

describe("monthly repeats", () => {
  it("uses the last day in shorter months, then goes back to the real day", () => {
    const dates = ["2027-01-31"];
    for (let i = 0; i < 4; i++) dates.push(nextMonthly(dates[i], 31));
    expect(dates.slice(1)).toEqual(["2027-02-28", "2027-03-31", "2027-04-30", "2027-05-31"]);
    expect(nextMonthly("2028-01-30", 30)).toBe("2028-02-29");
  });

  it("crosses into the new year", () => {
    expect(nextMonthly("2026-12-01", 1)).toBe("2027-01-01");
  });

  it("doesn't fill in months that passed before the repeat was set up", () => {
    expect(firstRepeat("2026-12-01", "2026-12-26")).toBe("2027-01-01");
    expect(firstRepeat("2026-09-01", "2026-12-26")).toBe("2027-01-01");
    expect(firstRepeat("2026-11-26", "2026-12-26")).toBe("2026-12-26");
    expect(firstRepeat("2027-03-05", "2026-12-26")).toBe("2027-04-05");
  });

  it("writes today as YYYY-MM-DD", () => {
    expect(todayIn("America/Phoenix")).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
});

describe("custom amounts", () => {
  const [a, b] = [crypto.randomUUID(), crypto.randomUUID()];
  const check = (shares: [string, number][]) =>
    expenseInput.safeParse({
      id: crypto.randomUUID(),
      title: "Rent",
      amountCents: 120000,
      date: "2026-12-01",
      category: "Rent",
      payerId: a,
      addedBy: a,
      memberIds: [a, b],
      customShares: shares.map(([memberId, shareCents]) => ({ memberId, shareCents })),
    }).success;

  it("must add up to the exact total, with nobody listed twice", () => {
    expect(check([[a, 70000], [b, 50000]])).toBe(true);
    expect(check([[a, 70000], [b, 49999]])).toBe(false);
    expect(check([[a, 60000], [a, 60000]])).toBe(false);
    expect(check([[a, 130000], [b, -10000]])).toBe(false);
  });
});
