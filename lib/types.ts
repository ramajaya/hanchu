export const GROUP_KINDS = ["home", "trip", "other"] as const;
export type GroupKind = (typeof GROUP_KINDS)[number];

/** Every category in the app. Each kind of group shows its own shorter list (see kinds.ts). */
export const CATEGORIES = [
  "Rent",
  "Utilities",
  "Internet",
  "Groceries",
  "Household",
  "Food",
  "Stay",
  "Flights",
  "Transport",
  "Gas",
  "Activities",
  "Shopping",
  "Tickets",
  "Gifts",
  "Other",
] as const;
export type Category = (typeof CATEGORIES)[number];

export const MAX_MEMBERS = 20;
export const MAX_CENTS = 100_000_000; // $1,000,000.00

export type Member = { id: string; name: string };
export type Share = { memberId: string; shareCents: number };
export type Split = "equal" | "custom";
export type Expense = {
  id: string;
  title: string;
  amountCents: number;
  date: string; // YYYY-MM-DD
  category: Category;
  payerId: string;
  addedBy: string;
  createdAt: string;
  split: Split;
  /** Set when this expense came from, or started, a monthly repeat that is still running. */
  recurringId: string | null;
  shares: Share[];
};
export type Recurring = {
  id: string;
  title: string;
  amountCents: number;
  category: Category;
  payerId: string;
  addedBy: string;
  split: Split;
  shares: Share[];
  nextDate: string;
};
export type Payment = {
  id: string;
  fromId: string;
  toId: string;
  amountCents: number;
  date: string;
  createdAt: string;
};
/** One group: a home, a trip or anything else. The code and the database call every group a "home". */
export type HomeState = {
  kind: GroupKind;
  name: string;
  members: Member[];
  expenses: Expense[];
  payments: Payment[];
  recurring: Recurring[];
  aiEnabled: boolean;
};

export type UnclearField = "title" | "amount" | "date" | "category" | "payer" | "people";

/** What the AI suggests. Missing keys mean "leave the form as it is". */
export type QuickFill = {
  title?: string;
  amount?: string;
  date?: string;
  category?: Category;
  payerId?: string;
  memberIds?: string[];
  unclear: UnclearField[];
};
