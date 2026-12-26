"use client";

import { useParams } from "next/navigation";
import { useState } from "react";
import { ExpenseForm } from "@/components/expense-form";
import { useHome } from "@/components/home-provider";
import { MainLink, PageHeader } from "@/components/ui";

export default function EditPage() {
  const { id } = useParams<{ id: string }>();
  const { home, base } = useHome();
  // Keep what was opened, so a background refresh can't change the form while someone is typing.
  const [expense] = useState(() => home.expenses.find((e) => e.id === id));

  if (!expense) {
    return (
      <main>
        <PageHeader title="Expense not found" back={base} />
        <p className="mb-6 text-soft">A roommate may have deleted it.</p>
        <MainLink href={base}>Back to {home.name}</MainLink>
      </main>
    );
  }
  return <ExpenseForm mode="edit" expense={expense} />;
}
