"use client";

import { useEffect, useState } from "react";
import { KINDS } from "@/lib/kinds";
import { platform } from "@/lib/platform";
import type { GroupKind } from "@/lib/types";
import { inputStyle, MainButton } from "./ui";

export function ShareLink({ token, kind }: { token: string; kind: GroupKind }) {
  const [url, setUrl] = useState("");
  const [copied, setCopied] = useState(false);
  useEffect(() => setUrl(`${platform.origin || location.origin}/h/${token}`), [token]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      // Clipboard blocked: select the text so it can be copied by hand.
      document.querySelector<HTMLInputElement>("#share-link")?.select();
    }
  }

  // Closing the share sheet without sending counts as an error, and needs no message.
  const share = () =>
    platform.share?.({ title: "Hanchu", text: `Join our ${KINDS[kind].noun} on Hanchu`, url }).catch(() => {});

  return (
    <div>
      <label htmlFor="share-link" className="mb-1.5 block font-semibold">
        {kind === "other" ? "Link for the group" : `Link for your ${KINDS[kind].people}`}
      </label>
      <div className="flex gap-2">
        <input
          id="share-link"
          readOnly
          value={url}
          onFocus={(e) => e.target.select()}
          className={inputStyle()}
        />
        <button
          type="button"
          onClick={copy}
          className="min-h-12 min-w-24 rounded-xl border-2 border-brand px-4 font-semibold text-brand hover:bg-wash"
        >
          {copied ? "Copied" : "Copy"}
        </button>
      </div>
      {platform.share && (
        <div className="mt-2.5">
          <MainButton onClick={share}>Send the link</MainButton>
        </div>
      )}
      <p className="mt-2 text-sm text-soft">
        Anyone with this link can view and edit this {KINDS[kind].noun}, so only share it with people in it.
      </p>
    </div>
  );
}
