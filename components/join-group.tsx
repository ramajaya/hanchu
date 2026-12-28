"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { tokenFromLink } from "@/lib/links";
import { Field, MainButton, PageHeader } from "./ui";

/** Only in the apps, where there is no address bar to open a group link in. */
export function JoinGroup() {
  const router = useRouter();
  const [link, setLink] = useState("");
  const [wrong, setWrong] = useState(false);

  function join(event: FormEvent) {
    event.preventDefault();
    const token = tokenFromLink(link);
    if (token) router.push(`/h/${token}`);
    else setWrong(true);
  }

  return (
    <main>
      <PageHeader title="Join a group" back="/" />
      <form onSubmit={join} noValidate className="space-y-6">
        <Field
          label="Paste the link you were sent"
          value={link}
          flagged={wrong}
          hint="That isn't a Hanchu group link. Copy the whole link and try again."
          inputMode="url"
          autoComplete="off"
          autoCapitalize="none"
          placeholder="https://hanchu.vercel.app/h/…"
          onChange={(e) => {
            setLink(e.target.value);
            setWrong(false);
          }}
        />
        <MainButton type="submit">Continue</MainButton>
      </form>
    </main>
  );
}
