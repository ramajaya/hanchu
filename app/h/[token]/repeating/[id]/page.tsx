"use client";

import { useParams } from "next/navigation";
import { useState } from "react";
import { ExpenseForm } from "@/components/expense-form";
import { useHome } from "@/components/home-provider";
import { MainLink, PageHeader } from "@/components/ui";

export default function EditRepeatingPage() {
  const { id } = useParams<{ id: string }>();
  const { home, base } = useHome();
  // Keep what was opened, so a background refresh can't change the form while someone is typing.
  const [repeat] = useState(() => home.recurring.find((r) => r.id === id));

  if (!repeat) {
    return (
      <main>
        <PageHeader title="Not repeating any more" back={`${base}/repeating`} />
        <p className="mb-6 text-soft">A roommate may have stopped it.</p>
        <MainLink href={base}>Back to {home.name}</MainLink>
      </main>
    );
  }
  return <ExpenseForm mode="repeating" expense={repeat} />;
}
