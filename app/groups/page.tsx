"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { BottomBar, Logo, MainLink } from "@/components/ui";
import { PrivacyLink } from "@/components/privacy-link";
import { api, ApiError, device, type SavedGroup } from "@/lib/client";
import { KINDS } from "@/lib/kinds";
import { computeBalances, formatCents } from "@/lib/money";
import { platform } from "@/lib/platform";
import type { HomeState } from "@/lib/types";

/** undefined: still loading. null: couldn't be loaded. */
type Row = SavedGroup & { balance?: number | null };

function summary(token: string, { name, kind, members, expenses, payments }: HomeState): Partial<Row> {
  const balances = computeBalances(members.map((m) => m.id), expenses, payments);
  return { name, kind, balance: balances.get(device.member(token) ?? "") ?? null };
}

export default function GroupsPage() {
  const [rows, setRows] = useState<Row[] | null>(null);

  useEffect(() => {
    const groups = device.groups();
    const saved = (token: string) => {
      const state = device.savedState(token);
      return state && summary(token, state);
    };
    setRows(groups.map((group) => ({ ...group, ...saved(group.token) })));
    for (const { token } of groups) {
      const update = (change: Partial<Row>) =>
        setRows((list) => list?.map((row) => (row.token === token ? { ...row, ...change } : row)) ?? null);
      api<HomeState>(`/api/homes/${encodeURIComponent(token)}`)
        .then((state) => {
          device.saveState(token, state);
          update(summary(token, state));
        })
        .catch((error) => {
          if (error instanceof ApiError && error.status === 404) {
            device.forget(token);
            setRows((list) => list?.filter((row) => row.token !== token) ?? null);
          } else if (!saved(token)) update({ balance: null });
        });
    }
  }, []);

  return (
    <main className="flex min-h-dvh flex-col pt-4">
      <div className="flex min-h-11 items-center">
        <Logo />
      </div>
      <h1 className="mt-7 text-3xl font-bold">Your groups</h1>
      {rows?.length === 0 && (
        <p className="mt-2 text-lg text-soft">
          None on this device yet. Create one, or open a link someone sent you.
        </p>
      )}
      <ul className="mt-3 grow divide-y divide-line">
        {rows?.map((row) => (
          <li key={row.token}>
            <Link
              href={`/h/${row.token}`}
              className="-mx-2 flex min-h-16 items-center justify-between gap-4 rounded-xl px-2 py-3 hover:bg-wash"
            >
              <span className="min-w-0">
                <span className="block text-lg font-semibold wrap-anywhere">{row.name}</span>
                <span className="block text-sm text-soft">{row.kind === "other" ? "Group" : KINDS[row.kind].label}</span>
              </span>
              <Balance cents={row.balance} />
            </Link>
          </li>
        ))}
      </ul>
      <BottomBar>
        <MainLink href="/new">New group</MainLink>
        <div className="mt-1 flex justify-center gap-6">
          {platform.isApp && (
            <Link href="/join" className="flex min-h-11 items-center text-sm font-semibold text-brand">
              Join with a link
            </Link>
          )}
          <PrivacyLink />
        </div>
      </BottomBar>
    </main>
  );
}

function Balance({ cents }: { cents?: number | null }) {
  if (cents == null) return cents === null ? <span className="shrink-0 text-sm text-soft">Couldn&rsquo;t refresh</span> : null;
  if (cents === 0) return <span className="shrink-0 text-sm text-soft">Settled up</span>;
  return (
    <span className={`shrink-0 text-right ${cents > 0 ? "text-owed" : "text-owe"}`}>
      <span className="block text-sm">{cents > 0 ? "You are owed" : "You owe"}</span>
      <span className="block font-bold tabular-nums">{formatCents(Math.abs(cents))}</span>
    </span>
  );
}
