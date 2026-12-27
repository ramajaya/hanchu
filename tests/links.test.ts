import { describe, expect, it } from "vitest";
import { parentOf, tokenFromLink } from "@/lib/links";

const token = "Ab3_-".repeat(6) + "xy";

describe("group links", () => {
  it("finds the token in a pasted link or message", () => {
    expect(tokenFromLink(`https://hanchu.vercel.app/h/${token}`)).toBe(token);
    expect(tokenFromLink(`Join us: https://hanchu.vercel.app/h/${token}/add?x=1 thanks`)).toBe(token);
  });

  it("rejects anything else", () => {
    for (const text of ["", "hello", "https://hanchu.vercel.app/", "https://hanchu.vercel.app/h/short", `/h/${token}z`]) {
      expect(tokenFromLink(text)).toBeNull();
    }
  });
});

describe("the Android back button", () => {
  it("goes up one screen, then leaves", () => {
    expect(parentOf(`/h/${token}/repeating/1`)).toBe(`/h/${token}/repeating`);
    expect(parentOf(`/h/${token}/expense/1`)).toBe(`/h/${token}`);
    expect(parentOf(`/h/${token}/add`)).toBe(`/h/${token}`);
    expect(parentOf(`/h/${token}`)).toBe("/groups");
    expect(parentOf("/new")).toBe("/");
    expect(parentOf("/groups")).toBeNull();
    expect(parentOf("/")).toBeNull();
  });
});
