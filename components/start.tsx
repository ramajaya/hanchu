"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { api, device, messageOf } from "@/lib/client";
import { MAX_MEMBERS } from "@/lib/types";
import { ShareLink } from "./share-link";
import { BottomBar, ErrorNote, Field, inputStyle, Logo, MainButton, MainLink, QuietButton } from "./ui";

export function Start() {
  const router = useRouter();
  const [ready, setReady] = useState(false);
  const [name, setName] = useState("");
  const [you, setYou] = useState("");
  const [roommates, setRoommates] = useState(["", ""]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [token, setToken] = useState("");

  useEffect(() => {
    const last = device.lastHome();
    const wantsNew = new URLSearchParams(location.search).has("new");
    if (last && !wantsNew) router.replace(`/h/${last}`);
    else setReady(true);
  }, [router]);

  async function create(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const home = await api<{ token: string; memberId: string }>("/api/homes", "POST", {
        name,
        you,
        roommates: roommates.map((r) => r.trim()).filter(Boolean),
      });
      device.remember(home.token, home.memberId);
      setToken(home.token);
      scrollTo(0, 0);
    } catch (e) {
      setError(messageOf(e));
    } finally {
      setBusy(false);
    }
  }

  if (!ready) return <p className="py-10 text-soft">Opening Hanchu…</p>;

  if (token) {
    return (
      <main className="flex min-h-dvh flex-col pt-5">
        <Logo />
        <h1 className="mt-10 text-3xl font-bold text-balance">{name.trim()} is ready</h1>
        <p className="mt-2 mb-8 text-lg text-soft">
          Send this link to your roommates. They open it and tap their name.
        </p>
        <ShareLink token={token} />
        <div className="grow" />
        <BottomBar>
          <MainLink href={`/h/${token}`}>Go to your home</MainLink>
        </BottomBar>
      </main>
    );
  }

  return (
    <main className="pt-5">
      <Logo />
      <h1 className="mt-10 text-3xl font-bold text-balance">Share home costs fairly</h1>
      <p className="mt-2 mb-8 text-lg text-soft">
        Add what you each pay and see who owes whom. No accounts needed.
      </p>
      <form onSubmit={create} className="space-y-6">
        <Field label="Home name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Maple Street" maxLength={40} required />
        <Field label="Your name" value={you} onChange={(e) => setYou(e.target.value)} maxLength={40} autoComplete="given-name" required />
        <fieldset>
          <legend className="mb-1.5 font-semibold">Roommates&rsquo; names</legend>
          <div className="space-y-2.5">
            {roommates.map((roommate, i) => (
              <input
                key={i}
                aria-label={`Roommate ${i + 1}`}
                value={roommate}
                maxLength={40}
                autoComplete="off"
                required={i === 0}
                onChange={(e) => setRoommates(roommates.map((r, j) => (j === i ? e.target.value : r)))}
                className={inputStyle()}
              />
            ))}
          </div>
          {roommates.length < MAX_MEMBERS - 1 && (
            <QuietButton className="mt-1 -ml-3" onClick={() => setRoommates([...roommates, ""])}>
              Add another roommate
            </QuietButton>
          )}
        </fieldset>
        {error && <ErrorNote>{error}</ErrorNote>}
        <BottomBar>
          <MainButton type="submit" disabled={busy}>
            {busy ? "Creating…" : "Create home"}
          </MainButton>
          <p className="mt-2 text-center text-sm text-balance text-soft">
            Joining a home? Open the link your roommate sent you.
          </p>
        </BottomBar>
      </form>
    </main>
  );
}
