import { z } from "zod";
import { isRealDate, isTimeZone } from "./dates";
import { CATEGORIES, GROUP_KINDS, MAX_CENTS, MAX_MEMBERS } from "./types";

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
  kind: z.enum(GROUP_KINDS).default("home"),
  name: name("a name for your group"),
  you: name("your name"),
  roommates: z
    .array(name("a name"))
    .min(1, "Please add at least one other person.")
    .max(MAX_MEMBERS - 1, `A group can have up to ${MAX_MEMBERS} people.`),
});

const expenseFields = z.object({
  id,
  title: z.string().trim().min(1, "Please enter a title.").max(80, "Please use a shorter title."),
  amountCents: cents,
  date,
  category: z.enum(CATEGORIES),
  payerId: id,
  addedBy: id,
  memberIds: z.array(id).min(1, "Please tick at least one person.").max(MAX_MEMBERS),
  /** Left out for an equal split between memberIds. */
  customShares: z
    .array(z.object({ memberId: id, shareCents: cents }))
    .min(1, "Please enter at least one person's amount.")
    .max(MAX_MEMBERS)
    .optional(),
  /** Present when this expense should start repeating every month. */
  repeat: z.object({ timeZone: z.string().max(64).refine(isTimeZone, "Unknown time zone.") }).optional(),
});

export const expenseInput = expenseFields
  .refine((e) => !e.customShares || e.customShares.reduce((sum, s) => sum + s.shareCents, 0) === e.amountCents, {
    message: "The amounts per person must add up to the total.",
  })
  .refine((e) => !e.customShares || new Set(e.customShares.map((s) => s.memberId)).size === e.customShares.length, {
    message: "Someone is listed twice.",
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
