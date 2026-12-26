"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { messageOf } from "@/lib/client";
import { today } from "@/lib/dates";
import { centsToInput, formatCents, parseDollars, splitEqually } from "@/lib/money";
import { CATEGORIES, type Category, type Expense, type QuickFill, type UnclearField } from "@/lib/types";
import { useHome } from "./home-provider";
import { QuickFillPanel } from "./quick-fill-panel";
import { BottomBar, ErrorNote, Field, Flag, inputStyle, MainButton, PageHeader, QuietButton } from "./ui";

export function ExpenseForm({ expense }: { expense?: Expense }) {
  const { base, home, me, change } = useHome();
  const router = useRouter();
  const [id] = useState(() => expense?.id ?? crypto.randomUUID());
  const [title, setTitle] = useState(expense?.title ?? "");
  const [amount, setAmount] = useState(expense ? centsToInput(expense.amountCents) : "");
  const [date, setDate] = useState(expense?.date ?? today());
  const [category, setCategory] = useState<Category | "">(expense?.category ?? "");
  const [payerId, setPayerId] = useState(expense?.payerId ?? me.id);
  const [ticked, setTicked] = useState<string[]>(
    expense?.shares.map((s) => s.memberId) ?? home.members.map((m) => m.id),
  );
  const [unclear, setUnclear] = useState<UnclearField[]>([]);
  const [busy, setBusy] = useState<"" | "save" | "delete">("");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [error, setError] = useState("");

  const cents = parseDollars(amount);
  // Same order as the server, so the preview matches what is saved.
  const people = home.members.filter((m) => ticked.includes(m.id)).map((m) => m.id);
  const shares = new Map(
    cents && people.length ? splitEqually(cents, people).map((s) => [s.memberId, s.shareCents]) : [],
  );
  const flagged = (field: UnclearField) => unclear.includes(field);
  const checked = (field: UnclearField) => setUnclear((list) => list.filter((f) => f !== field));

  function applyQuickFill(fill: QuickFill) {
    // A blank here means the AI wasn't sure, so clear any old value instead of keeping it.
    setTitle(fill.title ?? "");
    setAmount(fill.amount ?? "");
    setCategory(fill.category ?? "");
    setDate(fill.date ?? today());
    if (fill.payerId !== undefined) setPayerId(fill.payerId);
    if (fill.memberIds !== undefined) setTicked(fill.memberIds);
    setUnclear(fill.unclear);
    setError("");
  }

  async function save(event: FormEvent) {
    event.preventDefault();
    if (!title.trim()) return setError("Please enter a title.");
    if (!cents) return setError("Please enter an amount, like 45.00.");
    if (!date) return setError("Please pick a date.");
    if (!category) return setError("Please pick a category.");
    if (!payerId) return setError("Please choose who paid.");
    if (!people.length) return setError("Please tick at least one person.");
    setBusy("save");
    setError("");
    const body = { id, title, amountCents: cents, date, category, payerId, addedBy: expense?.addedBy ?? me.id, memberIds: people };
    try {
      if (expense) await change(`/expenses/${id}`, "PUT", body);
      else await change("/expenses", "POST", body);
      router.replace(base);
    } catch (e) {
      setError(messageOf(e));
      setBusy("");
    }
  }

  async function remove() {
    setBusy("delete");
    setError("");
    try {
      await change(`/expenses/${id}`, "DELETE");
      router.replace(base);
    } catch (e) {
      setError(messageOf(e));
      setBusy("");
    }
  }

  const everyone = people.length === home.members.length;
  const each = [...shares.values()];

  return (
    <main>
      <PageHeader title={expense ? "Edit expense" : "Add expense"} back={base} />
      {!expense && home.aiEnabled && <QuickFillPanel onFill={applyQuickFill} />}
      <form onSubmit={save} noValidate className="space-y-6">
        <Field
          label="Title"
          value={title}
          flagged={flagged("title")}
          maxLength={80}
          placeholder="Groceries"
          onChange={(e) => {
            setTitle(e.target.value);
            checked("title");
          }}
        />
        <label className="block">
          <span className="mb-1.5 block font-semibold">Amount</span>
          <span className="relative block">
            <span className="pointer-events-none absolute inset-y-0 left-3.5 flex items-center text-3xl font-bold text-soft">
              $
            </span>
            <input
              value={amount}
              inputMode="decimal"
              autoComplete="off"
              placeholder="0.00"
              onChange={(e) => {
                setAmount(e.target.value);
                checked("amount");
              }}
              className={`${inputStyle(flagged("amount"))} h-16 pl-10 text-3xl! font-bold tabular-nums`}
            />
          </span>
          {flagged("amount") && <Flag>Please enter the amount</Flag>}
        </label>
        <Field
          label="When was it?"
          type="date"
          value={date}
          flagged={flagged("date")}
          hint="No clear date found, so check this"
          onChange={(e) => {
            setDate(e.target.value);
            checked("date");
          }}
        />

        <fieldset>
          <legend className="mb-2 font-semibold">Category</legend>
          <div className="flex flex-wrap gap-2">
            {CATEGORIES.map((option) => (
              <label
                key={option}
                className="flex min-h-11 cursor-pointer items-center rounded-full border border-[#8d8499] px-4 font-medium has-checked:border-brand has-checked:bg-brand has-checked:text-white has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-brand/45"
              >
                <input
                  type="radio"
                  name="category"
                  className="sr-only"
                  checked={category === option}
                  onChange={() => {
                    setCategory(option);
                    checked("category");
                  }}
                />
                {option}
              </label>
            ))}
          </div>
          {flagged("category") && <Flag>Please pick a category</Flag>}
        </fieldset>

        <fieldset>
          <legend className="text-lg leading-loose">
            Paid by{" "}
            <select
              aria-label="Paid by"
              value={payerId}
              onChange={(e) => {
                setPayerId(e.target.value);
                checked("payer");
              }}
              className={`min-h-11 max-w-48 rounded-xl border px-2 text-lg font-bold text-brand ${
                flagged("payer") ? "border-owe bg-flag" : "border-[#8d8499] bg-white"
              }`}
            >
              {!payerId && <option value="">Choose…</option>}
              {home.members.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.id === me.id ? "you" : m.name}
                </option>
              ))}
            </select>
            , split equally between{" "}
            <strong>{everyone ? "everyone" : `${people.length} ${people.length === 1 ? "person" : "people"}`}</strong>.
          </legend>
          {flagged("payer") && <Flag>Please choose who paid</Flag>}
          {flagged("people") && <Flag>Please check who shares this</Flag>}
          <ul className={`mt-2 divide-y divide-line rounded-xl ${flagged("people") ? "bg-flag px-3" : ""}`}>
            {home.members.map((m) => (
              <li key={m.id}>
                <label className="flex min-h-13 cursor-pointer items-center gap-3">
                  <input
                    type="checkbox"
                    className="size-6 shrink-0 accent-brand"
                    checked={ticked.includes(m.id)}
                    onChange={(e) => {
                      setTicked(e.target.checked ? [...ticked, m.id] : ticked.filter((t) => t !== m.id));
                      checked("people");
                    }}
                  />
                  <span className="grow font-medium wrap-anywhere">{m.id === me.id ? `${m.name} (you)` : m.name}</span>
                  <span className="tabular-nums text-soft">
                    {shares.has(m.id) ? formatCents(shares.get(m.id)!) : ""}
                  </span>
                </label>
              </li>
            ))}
          </ul>
          <p aria-live="polite" className="mt-2 min-h-6 font-semibold">
            {each.length > 0 &&
              (each[0] === each[each.length - 1]
                ? `${formatCents(each[0])} per person`
                : `About ${formatCents(each[each.length - 1])} per person`)}
          </p>
        </fieldset>

        {expense && (
          <div>
            {confirmDelete ? (
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-medium">Delete it for everyone?</span>
                <QuietButton onClick={remove} disabled={busy !== ""} className="text-[#9b1c1c]!">
                  {busy === "delete" ? "Deleting…" : "Yes, delete"}
                </QuietButton>
                <QuietButton onClick={() => setConfirmDelete(false)}>Keep it</QuietButton>
              </div>
            ) : (
              <QuietButton onClick={() => setConfirmDelete(true)} className="-ml-3 text-[#9b1c1c]!">
                Delete expense
              </QuietButton>
            )}
          </div>
        )}

        <BottomBar>
          {error && (
            <div className="mb-3">
              <ErrorNote>{error}</ErrorNote>
            </div>
          )}
          <MainButton type="submit" disabled={busy !== ""}>
            {busy === "save" ? "Saving…" : "Save"}
          </MainButton>
        </BottomBar>
      </form>
    </main>
  );
}
