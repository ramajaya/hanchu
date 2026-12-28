"use client";

import Link from "next/link";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { api, ApiError, device, messageOf } from "@/lib/client";
import { computeBalances } from "@/lib/money";
import { KINDS } from "@/lib/kinds";
import type { HomeState, Member } from "@/lib/types";
import { Logo, MainButton } from "./ui";
import { WhoAreYou } from "./who-are-you";

type HomeContext = {
  token: string;
  base: string;
  home: HomeState;
  /** Wording and categories for this kind of group. */
  copy: (typeof KINDS)[HomeState["kind"]];
  me: Member;
  balances: Map<string, number>;
  nameOf: (id: string) => string;
  /** Sends a change to the server, then loads the latest version of the home. */
  change: (path: string, method: string, body?: unknown) => Promise<void>;
  switchPerson: () => void;
};

const Context = createContext<HomeContext | null>(null);

export function useHome(): HomeContext {
  const value = useContext(Context);
  if (!value) throw new Error("useHome must be used inside HomeProvider");
  return value;
}

const REFRESH_MS = 15_000;

export function HomeProvider({ token, children }: { token: string; children: ReactNode }) {
  const [home, setHome] = useState<HomeState | null>(null);
  const [memberId, setMemberId] = useState<string | null>(null);
  const [error, setError] = useState<{ status: number; message: string } | null>(null);
  const latest = useRef(0);
  const path = `/api/homes/${encodeURIComponent(token)}`;

  const load = useCallback(async () => {
    const request = ++latest.current;
    try {
      const state = await api<HomeState>(path);
      // Ignore a slow, older answer that arrives after a newer one.
      if (request !== latest.current) return;
      setHome(state);
      device.saveState(token, state);
      setError(null);
    } catch (e) {
      if (request !== latest.current) return;
      const status = e instanceof ApiError ? e.status : 0;
      if (status === 404) device.forget(token);
      setError({ status, message: messageOf(e) });
    }
  }, [path, token]);

  useEffect(() => {
    setMemberId(device.member(token));
    setHome(device.savedState(token));
    void load();
    const refresh = () => document.visibilityState === "visible" && void load();
    const timer = setInterval(refresh, REFRESH_MS);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [load, token]);

  // Remember when this group was last opened, so the list of groups can be sorted.
  const { name, kind } = home ?? {};
  useEffect(() => {
    if (name && kind && memberId) device.opened(token, name, kind);
  }, [token, name, kind, memberId]);

  const balances = useMemo(
    () =>
      home
        ? computeBalances(home.members.map((m) => m.id), home.expenses, home.payments)
        : new Map<string, number>(),
    [home],
  );

  if (error && (!home || error.status === 404)) {
    return (
      <main className="pt-5">
        <Logo />
        <h1 className="mt-10 text-2xl font-bold">
          {error.status === 404 ? "We can't find that group" : "We couldn't open your group"}
        </h1>
        <p className="mt-2 mb-8 text-lg text-soft">{error.message}</p>
        {error.status === 404 ? (
          <Link href="/groups" className="font-semibold text-brand underline">
            See your groups
          </Link>
        ) : (
          <MainButton onClick={() => void load()}>Try again</MainButton>
        )}
      </main>
    );
  }

  if (!home) {
    return (
      <main className="pt-5" aria-busy="true">
        <Logo />
        <p className="mt-10 text-soft">Opening your group…</p>
      </main>
    );
  }

  const me = home.members.find((m) => m.id === memberId);
  if (!me) {
    return (
      <WhoAreYou
        home={home}
        onPick={(id) => {
          device.remember(token, id);
          setMemberId(id);
        }}
        onAdd={async (name) => {
          const member = await api<Member>(`${path}/members`, "POST", { name });
          device.remember(token, member.id);
          await load();
          setMemberId(member.id);
        }}
      />
    );
  }

  const value: HomeContext = {
    token,
    base: `/h/${token}`,
    home,
    copy: KINDS[home.kind],
    me,
    balances,
    nameOf: (id) => home.members.find((m) => m.id === id)?.name ?? "Someone",
    change: async (suffix, method, body) => {
      await api(`${path}${suffix}`, method, body);
      await load();
    },
    switchPerson: () => setMemberId(null),
  };

  return (
    <Context value={value}>
      {error && (
        <p role="status" className="-mx-5 bg-flag px-5 py-2 text-center text-sm font-medium text-owe">
          Can&rsquo;t refresh right now. You may be seeing older numbers.
        </p>
      )}
      {children}
    </Context>
  );
}
