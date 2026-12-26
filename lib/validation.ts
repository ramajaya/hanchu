import { z } from "zod";
import { isRealDate } from "./dates";
import { CATEGORIES, MAX_CENTS, MAX_MEMBERS } from "./types";

const name = (what: string) =>
  z.string().trim().min(1, `Please enter ${what}.`).max(40, "Please use 40 characters or fewer.");
const cents = z
  .number()
  .int("Please enter a valid amount.")
  .positive("Please enter an amount above $0.00.")
  .max(MAX_CENTS, "That amount is too large.");
const date = z.string().refine(isRealDate, "Please pick a valid date.");
const id = z.uuid();

export const memberInput = z.object({ name: name("a name") });

export const homeInput = z.object({
  name: name("a name for your home"),
  you: name("your name"),
  roommates: z
    .array(name("a name"))
    .min(1, "Please add at least one roommate.")
    .max(MAX_MEMBERS - 1, `A home can have up to ${MAX_MEMBERS} people.`),
});

export const expenseInput = z.object({
  id,
  title: z.string().trim().min(1, "Please enter a title.").max(80, "Please use a shorter title."),
  amountCents: cents,
  date,
  category: z.enum(CATEGORIES),
  payerId: id,
  addedBy: id,
  memberIds: z.array(id).min(1, "Please tick at least one person.").max(MAX_MEMBERS),
});

export const paymentInput = z.object({
  id,
  fromId: id,
  toId: id,
  amountCents: cents,
  date,
});

export const MAX_IMAGE_BASE64 = 3_000_000;

export const quickFillInput = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("text"), text: z.string().trim().min(1).max(500), memberId: id, today: date }),
  z.object({
    kind: z.literal("image"),
    data: z.string().min(100).max(MAX_IMAGE_BASE64, "That photo is too large.").regex(/^[A-Za-z0-9+/]+={0,2}$/),
    memberId: id,
    today: date,
  }),
]);
