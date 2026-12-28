// Takes the store screenshots from the real screens, with made-up people and amounts.
// Start and build the same way as for tests/app.mjs, then: node scripts/screenshots.mjs
import { mkdirSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { launch, openApp } from "./browser.mjs";

const API = "http://localhost:3000/api/homes";
const post = async (path, body) => {
  const response = await fetch(API + path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!response.ok) throw new Error(await response.text());
  return response.json();
};
const now = new Date();
const day = (back) => {
  const d = new Date(now.getFullYear(), now.getMonth(), Math.max(1, now.getDate() - back));
  return [d.getFullYear(), d.getMonth() + 1, d.getDate()].map((n) => String(n).padStart(2, "0")).join("-");
};

async function group(kind, name, people, expenses) {
  const { token, memberId } = await post("", { kind, name, you: people[0], roommates: people.slice(1) });
  const { members } = await (await fetch(`${API}/${token}`)).json();
  const id = (person) => members.find((m) => m.name === person).id;
  for (const [title, dollars, category, payer, back, among = people] of expenses) {
    await post(`/${token}/expenses`, {
      id: crypto.randomUUID(), title, category, amountCents: Math.round(dollars * 100), date: day(back),
      payerId: id(payer), addedBy: memberId, memberIds: among.map(id),
    });
  }
  return { token, memberId, name, kind };
}

const all = ["Asha", "Ben", "Chitra"];
const home = await group("home", "Maple Street", all, [
  ["Rent", 1800, "Rent", "Asha", 20],
  ["Electricity", 84.6, "Utilities", "Ben", 12],
  ["Internet", 60, "Internet", "Ben", 8],
  ["Weekly groceries", 112.35, "Groceries", "Chitra", 4],
  ["Pizza night", 45, "Food", "Asha", 1],
]);
const trip = await group("trip", "Lake Tahoe", ["Asha", "Dev", "Maya"], [
  ["Cabin", 540, "Stay", "Dev", 6],
  ["Gas", 62.4, "Gas", "Asha", 5],
]);

const SIZES = {
  // The larger iPhone size App Store Connect accepts, and a size Google Play accepts and can feature.
  "app-store": { viewport: { width: 440, height: 956 }, deviceScaleFactor: 3 },
  "google-play": { viewport: { width: 405, height: 720 }, deviceScaleFactor: 1080 / 405 },
};
const browser = await launch();
for (const [store, size] of Object.entries(SIZES)) {
  const folder = fileURLToPath(new URL(`../store/${store}/`, import.meta.url));
  mkdirSync(folder, { recursive: true });
  const page = await openApp(browser, size);
  await page.evaluate((groups) => {
    groups.forEach(({ token, memberId, name, kind }, i) => {
      localStorage.setItem(`hanchu.member.${token}`, memberId);
      localStorage.setItem(`hanchu.group.${token}`, JSON.stringify({ name, kind, openedAt: 9 - i }));
    });
  }, [home, trip]);
  const shot = async (name, path, ready, before) => {
    await page.goto(`https://localhost${path}`);
    await page.getByText(ready).first().waitFor();
    // Room for the clock, as on a real phone.
    await page.addStyleTag({ content: "body{padding-top:44px}.min-h-dvh{min-height:calc(100dvh - 44px)!important}" });
    await before?.();
    await page.evaluate(() => document.fonts.ready);
    writeFileSync(`${folder}${name}.png`, await page.screenshot());
  };
  await shot("1-balances", `/h/${home.token}`, "Who pays whom");
  await shot("2-add-expense", `/h/${home.token}/add`, "When was it?", async () => {
    await page.getByLabel("Title").fill("Groceries");
    await page.getByRole("textbox", { name: "Amount", exact: true }).fill("86.40");
    await page.getByText("Groceries", { exact: true }).click();
    await page.evaluate(() => (document.activeElement.blur(), scrollTo(0, 0)));
  });
  await shot("3-settle-up", `/h/${home.token}/settle`, "Amount paid");
  await shot("4-totals", `/h/${home.token}/totals`, "By category", () => page.getByRole("button", { name: "All time" }).click());
  await shot("5-groups", "/groups", "Lake Tahoe", () => page.getByText("You are owed").first().waitFor());
  await page.context().close();
}
await browser.close();
