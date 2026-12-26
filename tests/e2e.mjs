// Runs the whole app as Asha, Ben and Chitra in three separate browsers.
import assert from "node:assert/strict";
import { chromium } from "playwright-core";

const BASE = process.env.BASE_URL ?? "http://localhost:3000";
const SHOTS = process.env.SHOTS_DIR;
const browser = await chromium.launch(
  process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : { channel: "chrome" },
);
const problems = [];

async function phone() {
  const context = await browser.newContext({
    viewport: { width: 375, height: 740 },
    deviceScaleFactor: 2,
    hasTouch: true,
    isMobile: true,
  });
  const page = await context.newPage();
  page.setDefaultTimeout(15_000);
  page.on("pageerror", (e) => problems.push(e.message));
  page.on("console", (m) => m.type() === "error" && problems.push(m.text()));
  return page;
}
const shot = async (page, name) => {
  const width = await page.evaluate(() => document.documentElement.scrollWidth);
  assert.ok(width <= 375, `${name} scrolls sideways (${width}px)`);
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/${name}.png` });
};
const see = (page, text) => page.getByText(text, { exact: true }).first().waitFor();

async function addExpense(page, { title, amount, category, untick = [] }) {
  await page.getByRole("link", { name: "Add expense" }).click();
  await page.getByLabel("Title").fill(title);
  await page.getByLabel("Amount").fill(amount);
  await page.getByText(category, { exact: true }).click();
  for (const name of untick) await page.getByRole("checkbox", { name }).uncheck();
  await shot(page, `add-${title.toLowerCase()}`);
  await page.getByRole("button", { name: "Save" }).click();
  await page.getByRole("link", { name: "Add expense" }).waitFor();
}

try {
  // Asha creates the home.
  const asha = await phone();
  await asha.goto(BASE);
  await asha.getByLabel("Home name").waitFor();
  await shot(asha, "start");
  await asha.getByLabel("Home name").fill("Maple Street");
  await asha.getByLabel("Your name").fill("Asha");
  await asha.getByLabel("Roommate 1").fill("Ben");
  await asha.getByRole("button", { name: "Create home" }).click();
  await asha.waitForFunction(() => document.querySelector("#share-link")?.value);
  const link = await asha.locator("#share-link").inputValue();
  await shot(asha, "share");
  await asha.getByRole("link", { name: "Go to your home" }).click();
  await see(asha, "You're all settled up");
  await shot(asha, "home-empty");

  // Ben picks his name. Chitra isn't on the list, so she adds herself.
  const ben = await phone();
  await ben.goto(link);
  await ben.getByRole("button", { name: "Ben" }).waitFor();
  await shot(ben, "who");
  await ben.getByRole("button", { name: "Ben" }).click();
  await see(ben, "You're all settled up");

  const chitra = await phone();
  await chitra.goto(link);
  await chitra.getByLabel("Not on the list? Add your name").fill("ben");
  await chitra.getByRole("button", { name: "Join this home" }).click();
  await chitra.getByRole("alert").filter({ hasText: "already in this home" }).waitFor();
  problems.length = 0; // The browser logs that expected 409.
  await chitra.getByLabel("Not on the list? Add your name").fill("Chitra");
  await chitra.getByRole("button", { name: "Join this home" }).click();
  await see(chitra, "You're all settled up");

  await asha.reload();
  await ben.reload();
  await addExpense(asha, { title: "Rent", amount: "1,200", category: "Rent" });
  await addExpense(ben, { title: "Internet", amount: "60", category: "Internet" });
  await addExpense(chitra, { title: "Groceries", amount: "45", category: "Groceries", untick: ["Ben"] });

  for (const page of [asha, ben, chitra]) await page.reload();
  await see(asha, "You are owed $757.50");
  await see(ben, "You owe $360.00");
  await see(chitra, "You owe $397.50");
  await shot(asha, "home-asha");
  await shot(ben, "home-ben");
  console.log("✓ Balances are +$757.50, -$360.00 and -$397.50 in three browsers");

  // Edit, then put it back.
  await ben.getByRole("link", { name: /Internet/ }).click();
  await ben.getByLabel("Amount").fill("90.00");
  await see(ben, "$30.00 per person");
  await ben.getByRole("button", { name: "Save" }).click();
  await see(ben, "You owe $340.00");
  await ben.getByRole("link", { name: /Internet/ }).click();
  await ben.getByLabel("Amount").fill("60");
  await ben.getByRole("button", { name: "Save" }).click();
  await see(ben, "You owe $360.00");

  // Add one and delete it.
  await addExpense(ben, { title: "Pizza", amount: "100", category: "Food" });
  await see(ben, "You owe $293.33");
  await ben.getByRole("link", { name: /Pizza/ }).click();
  await ben.getByRole("button", { name: "Delete expense" }).click();
  await ben.getByRole("button", { name: "Yes, delete" }).click();
  await see(ben, "You owe $360.00");
  console.log("✓ Editing and deleting update the balances");

  // Settle up.
  await asha.getByRole("link", { name: "Settle up" }).click();
  await see(asha, "Ben pays you");
  await shot(asha, "settle");
  await asha.getByRole("button", { name: "Mark as paid: Ben pays you" }).click();
  await asha.getByRole("button", { name: "Mark as paid: Ben pays you" }).waitFor({ state: "detached" });
  await asha.getByRole("button", { name: "Mark as paid: Chitra pays you" }).click();
  await see(asha, "Everyone is settled up");
  await shot(asha, "settled");
  for (const page of [ben, chitra]) {
    await page.reload();
    await see(page, "You're all settled up");
  }
  console.log("✓ Marking both payments as paid clears every balance");

  await ben.getByRole("link", { name: "Totals" }).click();
  await see(ben, "$1,305.00");
  await see(ben, "$420.00");
  await shot(ben, "totals");
  console.log("✓ Totals still show $1,305.00");

  // Deleting a payment brings the debt back.
  await chitra.getByRole("button", { name: /You paid Asha/ }).click();
  await chitra.getByRole("button", { name: "Delete this payment" }).click();
  await see(chitra, "You owe $397.50");
  await shot(chitra, "home-payment");
  console.log("✓ Payments can be deleted");

  // The device remembers the home, and people can be switched.
  await chitra.goto(BASE);
  await see(chitra, "You owe $397.50");
  await chitra.getByRole("button", { name: "Not you?" }).click();
  await chitra.getByRole("button", { name: "Asha" }).click();
  await see(chitra, "You are owed $397.50");

  assert.deepEqual(problems, []);

  // Without the right link there is nothing to see or change.
  const token = link.split("/").pop();
  const wrong = `${BASE}/api/homes/${"x".repeat(token.length)}`;
  assert.equal((await fetch(wrong)).status, 404);
  assert.equal((await fetch(`${wrong}/expenses`, { method: "POST", body: "{}" })).status, 404);

  // One home's link can't touch another home's people or expenses.
  const post = (url, method, body) =>
    fetch(url, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const api = `${BASE}/api/homes`;
  const other = await (await post(api, "POST", { name: "Other", you: "Eve", roommates: ["Dan"] })).json();
  const state = await (await fetch(`${api}/${token}`)).json();
  const expense = state.expenses[0];
  const body = { ...expense, memberIds: expense.shares.map((s) => s.memberId) };
  const url = `${api}/${other.token}/expenses`;
  assert.equal((await post(url, "POST", { ...body, id: crypto.randomUUID() })).status, 400);
  await fetch(`${url}/${expense.id}`, { method: "DELETE" });
  const own = { ...body, payerId: other.memberId, addedBy: other.memberId, memberIds: [other.memberId] };
  assert.equal((await post(`${url}/${expense.id}`, "PUT", own)).status, 404);
  assert.deepEqual((await (await fetch(`${api}/${token}`)).json()).expenses, state.expenses);
  console.log("✓ A home can only be read or changed with its own link");
} finally {
  await browser.close();
}
