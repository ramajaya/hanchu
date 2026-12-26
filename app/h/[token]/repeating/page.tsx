"use client";

import Link from "next/link";
import { useHome } from "@/components/home-provider";
import { MainLink, PageHeader } from "@/components/ui";
import { formatDay } from "@/lib/dates";
import { formatCents } from "@/lib/money";

export default function RepeatingPage() {
  const { base, home, me, nameOf } = useHome();

  return (
    <main className="pb-8">
      <PageHeader title="Repeating" back={base} />
      {home.recurring.length === 0 ? (
        <>
          <p className="mt-4 text-2xl font-bold">Nothing repeats yet</p>
          <p className="mt-1 mb-8 text-soft">
            For rent, internet and other monthly bills, add an expense and tick &ldquo;Repeat every
            month&rdquo;.
          </p>
          <MainLink href={`${base}/add`}>Add expense</MainLink>
        </>
      ) : (
        <>
          <p className="mb-2 text-soft">Hanchu adds these every month. Tap one to change or stop it.</p>
          <ul className="divide-y divide-line">
            {home.recurring.map((repeat) => (
              <li key={repeat.id}>
                <Link
                  href={`${base}/repeating/${repeat.id}`}
                  className="-mx-2 flex items-center justify-between gap-4 rounded-xl px-2 py-3 hover:bg-wash"
                >
                  <span className="min-w-0">
                    <span className="block font-semibold wrap-anywhere">{repeat.title}</span>
                    <span className="block text-sm text-soft wrap-anywhere">
                      Next on {formatDay(repeat.nextDate)}, paid by{" "}
                      {repeat.payerId === me.id ? "you" : nameOf(repeat.payerId)}
                    </span>
                  </span>
                  <span className="shrink-0 font-bold tabular-nums">{formatCents(repeat.amountCents)}</span>
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}
    </main>
  );
}
