import type { Metadata } from "next";
import Link from "next/link";
import { Contact } from "@/components/contact";
import { PageHeader } from "@/components/ui";

export const metadata: Metadata = { title: "Hanchu help" };
export const dynamic = "force-dynamic";

const heading = "pt-4 text-lg font-bold";

export default function SupportPage() {
  return (
    <main className="pb-10">
      <PageHeader title="Help" back="/" />
      <div className="space-y-3">
        <h2 className={heading}>How do I join a group?</h2>
        <p>Open the link someone in the group sent you and tap your name. In the app, you can also choose &ldquo;Join with a link&rdquo; and paste it.</p>
        <h2 className={heading}>I changed phones and my groups are gone</h2>
        <p>Hanchu has no accounts, so ask someone in the group to send you its link again. Nothing in the group is lost.</p>
        <h2 className={heading}>Does Hanchu send money?</h2>
        <p>No. Pay each other the way you normally do, then mark it as paid.</p>
        <h2 className={heading}>How do I delete a group?</h2>
        <p>
          See <Link href="/privacy" className="font-semibold text-brand underline">Privacy</Link>.
        </p>
        <h2 className={heading}>Something else?</h2>
        <p>
          Write to <Contact />.
        </p>
      </div>
    </main>
  );
}
