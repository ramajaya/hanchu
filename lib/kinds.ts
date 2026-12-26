import type { Category, GroupKind } from "./types";

type KindCopy = {
  label: string;
  /** Used in sentences: "Create trip", "Open your trip". */
  noun: string;
  person: string;
  people: string;
  example: string;
  firstExpense: string;
  categories: readonly Category[];
  /** Monthly bills make sense for a home or a van pool, but not for a trip. */
  repeats: boolean;
  /** What Totals opens on. A trip is usually looked at as a whole. */
  totals: "month" | "all";
  allTime: string;
};

export const KINDS: Record<GroupKind, KindCopy> = {
  home: {
    label: "Home",
    noun: "home",
    person: "roommate",
    people: "roommates",
    example: "Maple Street",
    firstExpense: "like this month’s rent or last night’s groceries",
    categories: ["Rent", "Utilities", "Internet", "Groceries", "Household", "Food", "Other"],
    repeats: true,
    totals: "month",
    allTime: "All time",
  },
  trip: {
    label: "Trip",
    noun: "trip",
    person: "friend",
    people: "friends",
    example: "Lake Tahoe weekend",
    firstExpense: "like the hotel or a tank of gas",
    categories: ["Stay", "Flights", "Transport", "Gas", "Food", "Activities", "Shopping", "Other"],
    repeats: false,
    totals: "all",
    allTime: "Whole trip",
  },
  other: {
    label: "Other",
    noun: "group",
    person: "person",
    people: "people",
    example: "Van pool",
    firstExpense: "like gas, tickets or a shared gift",
    categories: ["Gas", "Transport", "Food", "Tickets", "Gifts", "Shopping", "Other"],
    repeats: true,
    totals: "month",
    allTime: "All time",
  },
};
