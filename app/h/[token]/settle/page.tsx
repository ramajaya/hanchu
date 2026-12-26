"use client";

import { useState, type FormEvent } from "react";
import { useHome } from "@/components/home-provider";
import { ErrorNote, inputStyle, MainLink, PageHeader } from "@/components/ui";
import { messageOf } from "@/lib/client";
import { today } from "@/lib/dates";
import { centsToInput, formatCents, parseDollars, suggestPayments, type Suggestion } from "@/lib/money";

export default function SettlePage() {
  const { base, home, balances } = useHome();
  const suggestions = suggestPayments(balances);

  return (
    <main className="pb-8">
      <PageHeader title="Settle up" back={base} />
      {suggestions.length === 0 ? (
        <>
          <p className="mt-4 text-2xl font-bold">Everyone is settled up</p>
          <p className="mt-1 mb-8 text-soft">Nobody owes anything right now.</p>
          <MainLink href={base}>Back to {home.name}</MainLink>
        </>
      ) : (
        <>
          <p className="mb-2 text-soft">
            Pay each other the way you normally do, then mark it here. Hanchu only keeps the record;
            it doesn&rsquo;t move money.
          </p>
          <ul className="divide-y divide-line">
            {suggestions.map((s) => (
              // The amount is part of the key, so an updated balance starts a fresh row.
              <SuggestionRow key={`${s.fromId}-${s.toId}-${s.amountCents}`} suggestion={s} />
            ))}
          </ul>
        </>
      )}
    </main>
  );
}

function SuggestionRow({ suggestion }: { suggestion: Suggestion }) {
  const { me, nameOf, change } = useHome();
  const [id] = useState(() => crypto.randomUUID());
  const [amount, setAmount] = useState(centsToInput(suggestion.amountCents));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const { fromId, toId, amountCents } = suggestion;
  const sentence = `${fromId === me.id ? "You pay" : `${nameOf(fromId)} pays`} ${toId === me.id ? "you" : nameOf(toId)}`;

  async function pay(event: FormEvent) {
    event.preventDefault();
    const cents = parseDollars(amount);
    if (!cents) return setError("Please enter an amount, like 45.00.");
    setBusy(true);
    setError("");
    try {
      await change("/payments", "POST", { id, fromId, toId, amountCents: cents, date: today() });
    } catch (e) {
      setError(messageOf(e));
      setBusy(false);
    }
  }

  return (
    <li className="py-5">
      <form onSubmit={pay}>
        <p className="wrap-anywhere">{sentence}</p>
        <p className="mb-3 text-3xl font-bold tabular-nums">{formatCents(amountCents)}</p>
        <div className="flex items-end gap-2">
          <label className="grow">
            <span className="mb-1 block text-sm text-soft">Amount paid</span>
            <span className="relative block">
              <span aria-hidden className="pointer-events-none absolute inset-y-0 left-3.5 flex items-center text-soft">$</span>
              <input
                value={amount}
                inputMode="decimal"
                autoComplete="off"
                onChange={(e) => setAmount(e.target.value)}
                className={`${inputStyle()} pl-7 tabular-nums`}
              />
            </span>
          </label>
          <button
            type="submit"
            disabled={busy}
            aria-label={`Mark as paid: ${sentence}`}
            className="min-h-12 shrink-0 rounded-xl bg-brand px-4 font-semibold text-white hover:bg-brand-dark disabled:opacity-60"
          >
            {busy ? "Saving…" : "Mark as paid"}
          </button>
        </div>
        {error && (
          <div className="mt-3">
            <ErrorNote>{error}</ErrorNote>
          </div>
        )}
      </form>
    </li>
  );
}
