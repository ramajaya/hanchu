"use client";

import { useRef, useState, type FormEvent } from "react";
import { api, ApiError, shrinkPhoto } from "@/lib/client";
import { today } from "@/lib/dates";
import type { QuickFill } from "@/lib/types";
import { useHome } from "./home-provider";
import { ErrorNote, inputStyle } from "./ui";

const FAILED = "Couldn't read that. Please fill it in below.";
const choice =
  "flex min-h-13 items-center justify-center whitespace-nowrap rounded-xl border-2 border-brand px-3 font-semibold text-brand hover:bg-wash disabled:opacity-60";

export function QuickFillPanel({ onFill }: { onFill: (fill: QuickFill) => void }) {
  const { token, me } = useHome();
  const photo = useRef<HTMLInputElement>(null);
  const [typing, setTyping] = useState(false);
  const [text, setText] = useState("");
  const [status, setStatus] = useState<"" | "reading" | "done">("");
  const [error, setError] = useState("");

  async function read(getInput: () => Promise<object>) {
    setStatus("reading");
    setError("");
    try {
      const fill = await api<QuickFill>(`/api/homes/${token}/quickfill`, "POST", {
        ...(await getInput()),
        memberId: me.id,
        today: today(),
      });
      onFill(fill);
      setStatus("done");
    } catch (e) {
      // The form and the typed sentence both stay as they were.
      setStatus("");
      setError(e instanceof ApiError && e.status !== 400 ? e.message : FAILED);
    }
  }

  const readText = (event: FormEvent) => {
    event.preventDefault();
    if (text.trim()) void read(async () => ({ kind: "text", text }));
  };

  return (
    <section aria-label="Quick fill" className="mb-7">
      <div className="grid grid-cols-2 gap-2.5">
        <button type="button" className={choice} disabled={status === "reading"} onClick={() => photo.current?.click()}>
          Snap receipt
        </button>
        <button
          type="button"
          className={choice}
          aria-expanded={typing}
          disabled={status === "reading"}
          onClick={() => setTyping(!typing)}
        >
          Type it
        </button>
      </div>
      <input
        ref={photo}
        type="file"
        accept="image/*"
        aria-label="Receipt photo"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (file) void read(async () => ({ kind: "image", data: await shrinkPhoto(file) }));
        }}
      />
      {typing && (
        <form onSubmit={readText} className="mt-3 flex gap-2">
          <input
            autoFocus
            aria-label="Describe the expense"
            value={text}
            maxLength={500}
            placeholder="Internet $60, Ben paid"
            onChange={(e) => setText(e.target.value)}
            className={inputStyle()}
          />
          <button type="submit" disabled={status === "reading"} className={choice}>
            Fill in
          </button>
        </form>
      )}
      <div aria-live="polite" className="mt-3">
        {status === "reading" && <p className="font-medium">Reading it…</p>}
        {status === "done" && <p className="font-medium">Filled in below. Check it, then tap Save.</p>}
        {status === "" && !error && (
          <p className="text-sm text-soft">Claude reads it and fills in the form. Hanchu doesn&rsquo;t keep photos.</p>
        )}
        {error && <ErrorNote>{error}</ErrorNote>}
      </div>
    </section>
  );
}
