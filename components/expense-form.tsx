"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { messageOf } from "@/lib/client";
import { firstRepeat, formatDay, today } from "@/lib/dates";
import { centsToInput, formatCents, parseDollars, splitEqually } from "@/lib/money";
import { platform } from "@/lib/platform";
import { type Category, type Expense, type QuickFill, type Recurring, type Split, type UnclearField } from "@/lib/types";
import { useHome } from "./home-provider";
import { QuickFillPanel } from "./quick-fill-panel";
import { BottomBar, ErrorNote, Field, Flag, inputStyle, MainButton, PageHeader, QuietButton } from "./ui";

type Props =
  | { mode: "add"; expense?: undefined }
  | { mode: "edit"; expense: Expense }
  /** Edits a monthly repeat. Only future months change. */
  | { mode: "repeating"; expense: Recurring };

const COPY = {
  add: { title: "Add expense", date: "When was it?" },
  edit: { title: "Edit expense", date: "When was it?" },
  repeating: { title: "Edit repeating expense", date: "Next one on" },
};

export function ExpenseForm({ mode, expense }: Props) {
  const { base, home, copy, me, change } = useHome();
  const router = useRouter();
  const done = mode === "repeating" ? `${base}/repeating` : base;
  const recurringId = mode === "edit" ? expense.recurringId : null;
  const [id] = useState(() => expense?.id ?? crypto.randomUUID());
  const [title, setTitle] = useState(expense?.title ?? "");
  const [amount, setAmount] = useState(expense ? centsToInput(expense.amountCents) : "");
  const [date, setDate] = useState(mode === "repeating" ? expense.nextDate : (expense?.date ?? today()));
  const [category, setCategory] = useState<Category | "">(expense?.category ?? "");
  const [payerId, setPayerId] = useState(expense?.payerId ?? me.id);
  const [ticked, setTicked] = useState<string[]>(
    expense?.shares.map((s) => s.memberId) ?? home.members.map((m) => m.id),
  );
  const [split, setSplit] = useState<Split>(expense?.split ?? "equal");
  const [custom, setCustom] = useState<Record<string, string>>(() =>
    expense?.split === "custom"
      ? Object.fromEntries(expense.shares.map((s) => [s.memberId, centsToInput(s.shareCents)]))
      : {},
  );
  const [repeat, setRepeat] = useState(false);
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
  // null marks an amount that can't be read. A blank or zero amount means that person pays nothing.
  const customShares = people.map((memberId) => {
    const text = (custom[memberId] ?? "").trim();
    return { memberId, shareCents: /^[$0.]*$/.test(text) ? 0 : parseDollars(text) };
  });
  const customIsReadable = customShares.every((s) => s.shareCents !== null);
  const left = (cents ?? 0) - customShares.reduce((sum, s) => sum + (s.shareCents ?? 0), 0);

  function chooseSplit(next: Split) {
    // Start from the equal split, so only the amounts that differ need typing.
    if (next === "custom" && Object.keys(custom).length === 0) {
      setCustom(Object.fromEntries([...shares].map(([id, share]) => [id, centsToInput(share)])));
    }
    setSplit(next);
  }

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
    setSplit("equal");
    setCustom({});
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
    if (split === "custom") {
      if (!customIsReadable) return setError("Please check the amounts per person.");
      if (left > 0) return setError(`${formatCents(left)} of the total isn't assigned to anyone yet.`);
      if (left < 0) return setError(`The amounts per person are ${formatCents(-left)} over the total.`);
    }
    setBusy("save");
    setError("");
    const body = { id, title, amountCents: cents, date, category, payerId, addedBy: expense?.addedBy ?? me.id, memberIds: people,
      customShares: split === "custom" ? customShares.filter((s) => s.shareCents) : undefined,
      repeat: repeat ? { timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone } : undefined,
    };
    try {
      if (mode === "repeating") await change(`/recurring/${id}`, "PUT", body);
      else if (mode === "edit") await change(`/expenses/${id}`, "PUT", body);
      else await change("/expenses", "POST", body);
      router.replace(done);
    } catch (e) {
      setError(messageOf(e));
      setBusy("");
    }
  }

  async function remove() {
    setBusy("delete");
    setError("");
    try {
      await change(mode === "repeating" ? `/recurring/${id}` : `/expenses/${id}`, "DELETE");
      router.replace(done);
    } catch (e) {
      setError(messageOf(e));
      setBusy("");
    }
  }

  const everyone = people.length === home.members.length;
  const each = [...shares.values()];

  return (
    <main>
      <PageHeader title={COPY[mode].title} back={done} />
      {mode === "repeating" && (
        <p className="mb-6 text-soft">
          Changes apply from the next one on. Expenses already added stay as they are.
        </p>
      )}
      {mode === "add" && home.aiEnabled && !platform.isApp && <QuickFillPanel onFill={applyQuickFill} />}
      <form onSubmit={save} onChange={() => setError("")} noValidate className="space-y-6">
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
            <span aria-hidden className="pointer-events-none absolute inset-y-0 left-3.5 flex items-center text-3xl font-bold text-soft">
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
          label={COPY[mode].date}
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
            {copy.categories.map((option) => (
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
            , split between{" "}
            <strong>{everyone ? "everyone" : `${people.length} ${people.length === 1 ? "person" : "people"}`}</strong>.
          </legend>
          {flagged("payer") && <Flag>Please choose who paid</Flag>}
          {flagged("people") && <Flag>Please check who shares this</Flag>}
          <div className="mt-3 grid grid-cols-2 gap-1 rounded-xl bg-wash p-1">
            {(["equal", "custom"] as const).map((option) => (
              <label
                key={option}
                className="flex min-h-11 cursor-pointer items-center justify-center rounded-lg font-semibold text-soft has-checked:bg-white has-checked:text-brand has-checked:shadow-sm has-focus-visible:outline-3 has-focus-visible:outline-brand/45"
              >
                <input
                  type="radio"
                  name="split"
                  className="sr-only"
                  checked={split === option}
                  onChange={() => chooseSplit(option)}
                />
                {option === "equal" ? "Equally" : "Custom amounts"}
              </label>
            ))}
          </div>
          <ul className={`mt-2 divide-y divide-line rounded-xl ${flagged("people") ? "bg-flag px-3" : ""}`}>
            {home.members.map((m) => (
              <li key={m.id} className="flex min-h-13 items-center gap-3">
                <label className="flex min-h-13 grow cursor-pointer items-center gap-3">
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
                  {split === "equal" && (
                    <span className="tabular-nums text-soft">
                      {shares.has(m.id) ? formatCents(shares.get(m.id)!) : ""}
                    </span>
                  )}
                </label>
                {split === "custom" && ticked.includes(m.id) && (
                  <span className="relative my-1.5 w-32 shrink-0">
                    <span aria-hidden className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-soft">$</span>
                    <input
                      aria-label={`${m.name}'s amount`}
                      value={custom[m.id] ?? ""}
                      inputMode="decimal"
                      autoComplete="off"
                      placeholder="0.00"
                      onChange={(e) => setCustom({ ...custom, [m.id]: e.target.value })}
                      className={`${inputStyle()} pl-7 tabular-nums`}
                    />
                  </span>
                )}
              </li>
            ))}
          </ul>
          <p aria-live="polite" className="mt-2 min-h-6 font-semibold">
            {split === "custom" && cents !== null && (
              <span className={left === 0 && customIsReadable ? "text-owed" : "text-owe"}>
                {!customIsReadable
                  ? "Please check the amounts per person"
                  : left === 0
                    ? `Adds up to ${formatCents(cents)}`
                    : left > 0
                      ? `${formatCents(left)} left to assign`
                      : `${formatCents(-left)} over the total`}
              </span>
            )}
            {split === "equal" &&
              each.length > 0 &&
              (each[0] === each[each.length - 1]
                ? `${formatCents(each[0])} per person`
                : `About ${formatCents(each[each.length - 1])} per person`)}
          </p>
        </fieldset>

        {recurringId ? (
          <p className="text-soft">
            This repeats every month. Changes here only affect this one.{" "}
            <Link href={`${base}/repeating/${recurringId}`} className="font-semibold text-brand underline">
              Change future months
            </Link>
          </p>
        ) : (
          mode !== "repeating" && copy.repeats && (
            <label className="flex min-h-13 cursor-pointer items-center gap-3">
              <input
                type="checkbox"
                className="size-6 shrink-0 accent-brand"
                checked={repeat}
                onChange={(e) => setRepeat(e.target.checked)}
              />
              <span>
                <span className="block font-semibold">Repeat every month</span>
                {repeat && date && (
                  <span className="block text-soft">
                    Hanchu adds the next one on {formatDay(firstRepeat(date, today()))}.
                  </span>
                )}
              </span>
            </label>
          )
        )}

        {expense && (
          <div>
            {confirmDelete ? (
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-medium">
                  {mode === "repeating" ? "Stop adding this each month?" : "Delete it for everyone?"}
                </span>
                <QuietButton onClick={remove} disabled={busy !== ""} className="text-[#9b1c1c]!">
                  {busy === "delete" ? "Saving…" : mode === "repeating" ? "Yes, stop" : "Yes, delete"}
                </QuietButton>
                <QuietButton onClick={() => setConfirmDelete(false)}>Keep it</QuietButton>
              </div>
            ) : (
              <QuietButton onClick={() => setConfirmDelete(true)} className="-ml-3 text-[#9b1c1c]!">
                {mode === "repeating" ? "Stop repeating" : recurringId ? "Delete only this one" : "Delete expense"}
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
