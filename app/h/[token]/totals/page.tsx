"use client";

import { useState } from "react";
import { useHome } from "@/components/home-provider";
import { PageHeader } from "@/components/ui";
import { formatMonth, shiftMonth, today } from "@/lib/dates";
import { formatCents, spendingTotals } from "@/lib/money";

export default function TotalsPage() {
  const { base, home, copy, me } = useHome();
  const [view, setView] = useState(copy.totals);
  const [month, setMonth] = useState(() => today().slice(0, 7));
  const { total, mine, categories } = spendingTotals(home.expenses, view === "all" ? null : month, me.id);

  return (
    <main className="pb-8">
      <PageHeader title="Totals" back={base} />
      <div className="mb-3 grid grid-cols-2 gap-1 rounded-xl bg-wash p-1">
        {(["month", "all"] as const).map((option) => (
          <button
            key={option}
            type="button"
            aria-pressed={view === option}
            onClick={() => setView(option)}
            className="min-h-11 rounded-lg font-semibold text-soft aria-pressed:bg-white aria-pressed:text-brand aria-pressed:shadow-sm"
          >
            {option === "month" ? "By month" : copy.allTime}
          </button>
        ))}
      </div>
      {view === "month" && (
        <div className="flex items-center justify-between rounded-2xl bg-wash">
          <MonthButton label="Previous month" onClick={() => setMonth(shiftMonth(month, -1))} path="M15 5l-7 7 7 7" />
          <h2 aria-live="polite" className="font-bold">{formatMonth(month)}</h2>
          <MonthButton label="Next month" onClick={() => setMonth(shiftMonth(month, 1))} path="M9 5l7 7-7 7" />
        </div>
      )}

      <dl className="mt-7 space-y-5">
        <div>
          <dt className="text-soft">{home.name} spent</dt>
          <dd className="text-4xl font-bold tabular-nums">{formatCents(total)}</dd>
        </div>
        <div>
          <dt className="text-soft">Your share</dt>
          <dd className="text-2xl font-bold tabular-nums">{formatCents(mine)}</dd>
        </div>
      </dl>

      <h3 className="mt-9 font-bold">By category</h3>
      {categories.length === 0 ? (
        <p className="mt-2 text-soft">{view === "all" ? "No expenses yet." : `No expenses in ${formatMonth(month)}.`}</p>
      ) : (
        <ul className="mt-3 space-y-4">
          {categories.map(([category, cents]) => (
            <li key={category}>
              <div className="mb-1.5 flex justify-between gap-4">
                <span>{category}</span>
                <span className="font-semibold tabular-nums">{formatCents(cents)}</span>
              </div>
              <div className="h-2.5 rounded-full bg-wash" aria-hidden>
                <div
                  className="h-full min-w-1 rounded-full bg-brand"
                  style={{ width: `${(cents / categories[0][1]) * 100}%` }}
                />
              </div>
            </li>
          ))}
        </ul>
      )}
      <p className="mt-9 text-sm text-soft">Payments to each other aren&rsquo;t counted as spending.</p>
    </main>
  );
}

function MonthButton({ label, onClick, path }: { label: string; onClick: () => void; path: string }) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      className="flex size-12 items-center justify-center rounded-2xl hover:bg-line"
    >
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d={path} />
      </svg>
    </button>
  );
}
