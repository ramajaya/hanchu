import { describe, expect, it } from "vitest";
import { imageType, interpretReply, type AiReply } from "@/lib/quickfill";

const members = [
  { id: "1", name: "Asha" },
  { id: "2", name: "Ben" },
  { id: "3", name: "Chitra" },
];
const reply = (changes: Partial<AiReply>): AiReply => ({
  title: "Internet",
  amount: "60",
  date: null,
  category: "Internet",
  payer: { status: "clear", name: "Ben" },
  people: { status: "clear", everyone: true, names: [] },
  ...changes,
});

describe("AI quick fill", () => {
  it("fills in a clear sentence", () => {
    expect(interpretReply(reply({}), members, "text")).toEqual({
      title: "Internet",
      amount: "60.00",
      category: "Internet",
      payerId: "2",
      memberIds: ["1", "2", "3"],
      unclear: [],
    });
  });

  it("leaves an unknown payer blank and flags it", () => {
    const fill = interpretReply(reply({ payer: { status: "clear", name: "Dev" } }), members, "text");
    expect(fill.payerId).toBe("");
    expect(fill.unclear).toEqual(["payer"]);
  });

  it("keeps the people it knows and flags the rest", () => {
    const people = { status: "clear" as const, everyone: false, names: ["asha", "Dev"] };
    const fill = interpretReply(reply({ people }), members, "text");
    expect(fill.memberIds).toEqual(["1"]);
    expect(fill.unclear).toEqual(["people"]);
  });

  it("never accepts a bad amount or date", () => {
    const fill = interpretReply(reply({ amount: "about 60", date: "2026-02-30" }), members, "text");
    expect(fill.amount).toBeUndefined();
    expect(fill.date).toBeUndefined();
    expect(fill.unclear).toEqual(["amount", "date"]);
  });

  it("leaves payer and people alone for receipts", () => {
    const fill = interpretReply(reply({ date: "2026-12-20" }), members, "image");
    expect(fill).not.toHaveProperty("payerId");
    expect(fill).not.toHaveProperty("memberIds");
    expect(fill.date).toBe("2026-12-20");
  });

  it("recognises photos by their contents", () => {
    expect(imageType(Buffer.from([0xff, 0xd8, 0xff, 0xe0]).toString("base64"))).toBe("image/jpeg");
    expect(imageType(Buffer.from("<svg onload=alert(1)>").toString("base64"))).toBeNull();
  });
});
