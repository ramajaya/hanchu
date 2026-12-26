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
  await page.getByRole("textbox", { name: "Amount", exact: true }).fill(amount);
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
  await asha.getByRole("link", { name: "Open your home" }).click();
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
  await chitra.getByRole("alert").filter({ hasText: "already in this group" }).waitFor();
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
  await ben.getByRole("textbox", { name: "Amount", exact: true }).fill("90.00");
  await see(ben, "$30.00 per person");
  await ben.getByRole("button", { name: "Save" }).click();
  await see(ben, "You owe $340.00");
  await ben.getByRole("link", { name: /Internet/ }).click();
  await ben.getByRole("textbox", { name: "Amount", exact: true }).fill("60");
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

  // Custom amounts: they have to add up before they can be saved.
  await chitra.getByRole("link", { name: "Add expense" }).click();
  await chitra.getByLabel("Title").fill("January rent");
  await chitra.getByRole("textbox", { name: "Amount", exact: true }).fill("1000");
  await chitra.getByText("Rent", { exact: true }).click();
  await chitra.getByText("Custom amounts").click();
  assert.equal(await chitra.getByLabel("Asha's amount").inputValue(), "333.34");
  await chitra.getByLabel("Asha's amount").fill("500");
  await chitra.getByLabel("Ben's amount").fill("300");
  await see(chitra, "$133.33 over the total");
  await chitra.getByLabel("Chitra's amount").fill("");
  await see(chitra, "$200.00 left to assign");
  await chitra.getByRole("button", { name: "Save" }).click();
  await chitra.getByRole("alert").filter({ hasText: "isn't assigned" }).waitFor();
  await chitra.getByLabel("Chitra's amount").fill("200");
  await see(chitra, "Adds up to $1,000.00");
  await shot(chitra, "custom");
  await chitra.getByRole("button", { name: "Save" }).click();
  await see(chitra, "You are owed $402.50"); // Paid 1,000, own share 200, owed Asha 397.50.
  await chitra.getByRole("link", { name: /January rent/ }).click();
  assert.equal(await chitra.getByLabel("Asha's amount").inputValue(), "500.00");
  await chitra.getByRole("button", { name: "Delete expense" }).click();
  await chitra.getByRole("button", { name: "Yes, delete" }).click();
  await see(chitra, "You owe $397.50");
  console.log("✓ Custom amounts must add up, and are remembered");

  // Repeats: dated a month ago, so the next one is due today and shows up straight away.
  const now = new Date();
  const lastMonth = new Date(now.getFullYear(), now.getMonth() - 1, Math.min(now.getDate(), 28));
  const iso = (d) => [d.getFullYear(), d.getMonth() + 1, d.getDate()].map((n) => String(n).padStart(2, "0")).join("-");
  const dueToday = now.getDate() <= 28;
  await chitra.getByRole("link", { name: "Add expense" }).click();
  await chitra.getByLabel("Title").fill("Water");
  await chitra.getByRole("textbox", { name: "Amount", exact: true }).fill("30");
  await chitra.getByLabel("When was it?").fill(iso(lastMonth));
  await chitra.getByText("Utilities", { exact: true }).click();
  await chitra.getByText("Custom amounts").click();
  await chitra.getByLabel("Asha's amount").fill("20");
  await chitra.getByLabel("Ben's amount").fill("10");
  await chitra.getByRole("checkbox", { name: "Chitra" }).uncheck();
  await chitra.getByRole("checkbox", { name: /Repeat every month/ }).check();
  await chitra.getByText(/Hanchu adds the next one on/).waitFor();
  await shot(chitra, "repeat");
  await chitra.getByRole("button", { name: "Save" }).click();
  await chitra.getByRole("link", { name: /Water/ }).first().waitFor();
  const water = dueToday ? 2 : 1;
  assert.equal(await chitra.getByRole("link", { name: /Water/ }).count(), water);
  await see(chitra, dueToday ? "You owe $337.50" : "You owe $367.50");
  // Everyone opening the home at once must not add it again.
  await Promise.all([asha, ben, chitra].map((page) => page.goto(link)));
  await see(chitra, dueToday ? "You owe $337.50" : "You owe $367.50");
  assert.equal(await chitra.getByRole("link", { name: /Water/ }).count(), water);

  // Changing the repeat leaves what's already there alone.
  await chitra.getByRole("link", { name: "Repeating" }).click();
  await chitra.getByRole("heading", { name: "Repeating" }).waitFor();
  await chitra.getByRole("link", { name: /Water/ }).click();
  await chitra.getByRole("textbox", { name: "Amount", exact: true }).fill("60");
  await see(chitra, "$30.00 left to assign");
  await chitra.getByText("Equally", { exact: true }).click();
  await shot(chitra, "repeat-edit");
  await chitra.getByRole("button", { name: "Save" }).click();
  await see(chitra, "$60.00");
  await shot(chitra, "repeating");
  await chitra.goto(link);
  await see(chitra, dueToday ? "You owe $337.50" : "You owe $367.50");

  // Stop it, then remove the test expenses.
  await chitra.getByRole("link", { name: "Repeating" }).click();
  await chitra.getByRole("heading", { name: "Repeating" }).waitFor();
  await chitra.getByRole("link", { name: /Water/ }).click();
  await chitra.getByRole("button", { name: "Stop repeating" }).click();
  await chitra.getByRole("button", { name: "Yes, stop" }).click();
  await see(chitra, "Nothing repeats yet");
  await chitra.goto(link);
  for (let i = water; i > 0; i--) {
    await chitra.getByRole("link", { name: /Water/ }).first().click();
    await chitra.getByRole("button", { name: "Delete expense" }).click();
    await chitra.getByRole("button", { name: "Yes, delete" }).click();
    await chitra.waitForFunction((n) => {
      const rows = [...document.querySelectorAll("a")].filter((a) => a.textContent.includes("Water"));
      return location.pathname.split("/").length === 3 && rows.length === n;
    }, i - 1);
  }
  await see(chitra, "You owe $397.50");
  console.log("✓ Monthly repeats are added once, can be changed, and can be stopped");

  // The device remembers the home, and people can be switched.
  await chitra.goto(BASE);
  await see(chitra, "You owe $397.50");
  await chitra.getByRole("button", { name: "Not you?" }).click();
  await chitra.getByRole("button", { name: "Asha" }).click();
  await see(chitra, "You are owed $397.50");

  // Chitra also starts a trip, with its own friends, categories and balances.
  await chitra.getByRole("button", { name: "Not you?" }).click();
  await chitra.getByRole("button", { name: "Chitra" }).click();
  await chitra.getByRole("link", { name: "All groups" }).click();
  await chitra.getByRole("link", { name: "New group" }).click();
  await chitra.getByText("Trip", { exact: true }).click();
  await chitra.getByLabel("Trip name").fill("Lake Tahoe");
  await chitra.getByLabel("Your name").fill("Chitra");
  await chitra.getByLabel("Friend 1").fill("Dev");
  await shot(chitra, "new-trip");
  await chitra.getByRole("button", { name: "Create trip" }).click();
  await chitra.waitForFunction(() => document.querySelector("#share-link")?.value);
  const tripLink = await chitra.locator("#share-link").inputValue();
  await chitra.getByRole("link", { name: "Open your trip" }).click();
  await see(chitra, "You're all settled up");
  assert.equal(await chitra.getByRole("link", { name: "Repeating" }).count(), 0);
  await addExpense(chitra, { title: "Cabin", amount: "250", category: "Stay" });
  await see(chitra, "You are owed $125.00");
  await shot(chitra, "home-trip");

  const dev = await phone();
  await dev.goto(tripLink);
  await dev.getByRole("button", { name: "Dev" }).click();
  await see(dev, "You owe $125.00");
  await dev.getByRole("link", { name: "Totals" }).click();
  await dev.getByRole("button", { name: "Whole trip", pressed: true }).waitFor();
  await see(dev, "$250.00");
  await shot(dev, "totals-trip");

  // With two groups, Hanchu opens on the list.
  await chitra.goto(BASE);
  await chitra.getByRole("heading", { name: "Your groups" }).waitFor();
  await chitra.getByRole("link", { name: /Lake Tahoe Trip You are owed \$125\.00/ }).waitFor();
  await chitra.getByRole("link", { name: /Maple Street Home You owe \$397\.50/ }).waitFor();
  await shot(chitra, "groups");
  await chitra.getByRole("link", { name: /Maple Street/ }).click();
  await see(chitra, "You owe $397.50");
  console.log("✓ A home and a trip stay separate, and both are listed with their balances");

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
