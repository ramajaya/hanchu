"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { api, device, messageOf } from "@/lib/client";
import { KINDS } from "@/lib/kinds";
import { platform } from "@/lib/platform";
import { GROUP_KINDS, MAX_MEMBERS, type GroupKind } from "@/lib/types";
import { PrivacyLink } from "./privacy-link";
import { ShareLink } from "./share-link";
import { BottomBar, ErrorNote, Field, inputStyle, Logo, MainButton, MainLink, PageHeader, QuietButton } from "./ui";

const capital = (text: string) => text[0].toUpperCase() + text.slice(1);

export function NewGroup({ back }: { back?: string }) {
  const [kind, setKind] = useState<GroupKind>("home");
  const [name, setName] = useState("");
  const [you, setYou] = useState("");
  const [others, setOthers] = useState(["", ""]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [token, setToken] = useState("");
  const copy = KINDS[kind];

  async function create(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const group = await api<{ token: string; memberId: string }>("/api/homes", "POST", {
        kind,
        name,
        you,
        roommates: others.map((r) => r.trim()).filter(Boolean),
      });
      device.remember(group.token, group.memberId);
      device.opened(group.token, name.trim(), kind);
      setToken(group.token);
      scrollTo(0, 0);
    } catch (e) {
      setError(messageOf(e));
    } finally {
      setBusy(false);
    }
  }

  if (token) {
    return (
      <main className="flex min-h-dvh flex-col pt-5">
        <Logo />
        <h1 className="mt-10 text-3xl font-bold text-balance wrap-anywhere">{name.trim()} is ready</h1>
        <p className="mt-2 mb-8 text-lg text-soft">
          Send this link to {kind === "other" ? "everyone in the group" : `your ${copy.people}`}. They open it and tap
          their name.
        </p>
        <ShareLink token={token} kind={kind} />
        <div className="grow" />
        <BottomBar>
          <MainLink href={`/h/${token}`}>Open your {copy.noun}</MainLink>
        </BottomBar>
      </main>
    );
  }

  return (
    <main className={back ? "" : "pt-5"}>
      {back ? (
        <PageHeader title="New group" back={back} />
      ) : (
        <>
          <Logo />
          <h1 className="mt-10 text-3xl font-bold text-balance">Share costs fairly</h1>
          <p className="mt-2 mb-7 text-lg text-soft">
            Add what you each pay and see who owes whom. No accounts needed.
          </p>
        </>
      )}
      <form onSubmit={create} className="space-y-6">
        <fieldset>
          <legend className="mb-1.5 font-semibold">What is it for?</legend>
          <div className="grid grid-cols-3 gap-2">
            {GROUP_KINDS.map((option) => (
              <label
                key={option}
                className="flex min-h-12 cursor-pointer items-center justify-center rounded-xl border border-[#8d8499] font-semibold has-checked:border-brand has-checked:bg-brand has-checked:text-white has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-brand/45"
              >
                <input
                  type="radio"
                  name="kind"
                  className="sr-only"
                  checked={kind === option}
                  onChange={() => setKind(option)}
                />
                {KINDS[option].label}
              </label>
            ))}
          </div>
        </fieldset>
        <Field label={`${capital(copy.noun)} name`} value={name} onChange={(e) => setName(e.target.value)} placeholder={copy.example} maxLength={40} required />
        <Field label="Your name" value={you} onChange={(e) => setYou(e.target.value)} maxLength={40} autoComplete="given-name" required />
        <fieldset>
          <legend className="mb-1.5 font-semibold">
            {kind === "other" ? "Other people’s names" : `${capital(copy.people)}’ names`}
          </legend>
          <div className="space-y-2.5">
            {others.map((other, i) => (
              <input
                key={i}
                aria-label={`${capital(copy.person)} ${i + 1}`}
                value={other}
                maxLength={40}
                autoComplete="off"
                required={i === 0}
                onChange={(e) => setOthers(others.map((r, j) => (j === i ? e.target.value : r)))}
                className={inputStyle()}
              />
            ))}
          </div>
          {others.length < MAX_MEMBERS - 1 && (
            <QuietButton className="mt-1 -ml-3" onClick={() => setOthers([...others, ""])}>
              Add another {copy.person}
            </QuietButton>
          )}
        </fieldset>
        {error && <ErrorNote>{error}</ErrorNote>}
        <BottomBar>
          <MainButton type="submit" disabled={busy}>
            {busy ? "Creating…" : `Create ${copy.noun}`}
          </MainButton>
          {platform.isApp ? (
            <Link href="/join" className="mt-1 flex min-h-11 items-center justify-center font-semibold text-brand">
              Join with a link instead
            </Link>
          ) : (
            <p className="mt-2 text-center text-sm text-balance text-soft">
              Joining a group? Open the link you were sent.
            </p>
          )}
        </BottomBar>
      </form>
      {!back && <PrivacyLink />}
    </main>
  );
}
