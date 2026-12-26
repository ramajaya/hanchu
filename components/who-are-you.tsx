"use client";

import { useState, type FormEvent } from "react";
import { messageOf } from "@/lib/client";
import { KINDS } from "@/lib/kinds";
import { MAX_MEMBERS, type HomeState } from "@/lib/types";
import { ErrorNote, Field, Logo, MainButton } from "./ui";

export function WhoAreYou({
  home,
  onPick,
  onAdd,
}: {
  home: HomeState;
  onPick: (id: string) => void;
  onAdd: (name: string) => Promise<void>;
}) {
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function add(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      await onAdd(name);
    } catch (e) {
      setError(messageOf(e));
      setBusy(false);
    }
  }

  return (
    <main className="pt-5 pb-8">
      <Logo />
      <h1 className="mt-10 text-3xl font-bold">Who are you?</h1>
      <p className="mt-2 mb-6 text-lg text-soft">Tap your name to open {home.name}.</p>
      <ul className="space-y-2.5">
        {home.members.map((member) => (
          <li key={member.id}>
            <button
              type="button"
              onClick={() => onPick(member.id)}
              className="min-h-14 w-full rounded-2xl bg-wash px-4 text-left text-lg font-semibold wrap-anywhere hover:bg-line"
            >
              {member.name}
            </button>
          </li>
        ))}
      </ul>
      {home.members.length < MAX_MEMBERS && (
        <form onSubmit={add} className="mt-10 space-y-4">
          <Field label="Not on the list? Add your name" value={name} onChange={(e) => setName(e.target.value)} maxLength={40} required />
          {error && <ErrorNote>{error}</ErrorNote>}
          <MainButton type="submit" disabled={busy}>
            {busy ? "Joining…" : `Join this ${KINDS[home.kind].noun}`}
          </MainButton>
        </form>
      )}
    </main>
  );
}
