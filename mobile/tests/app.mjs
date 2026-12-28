// Runs the screens that ship in the apps, against a local website started with a throwaway database.
// Build them for it first: VITE_ORIGIN=http://localhost:3000 npm run build
import assert from "node:assert/strict";
import { launch, openApp } from "../scripts/browser.mjs";

const browser = await launch();
const problems = [];
const phone = async () => {
  const page = await openApp(browser);
  page.on("pageerror", (e) => problems.push(e.message));
  return page;
};
const see = (page, text) => page.getByText(text, { exact: true }).first().waitFor();

try {
  const asha = await phone();
  await asha.getByLabel("Home name").fill("Maple Street");
  await asha.getByLabel("Your name").fill("Asha");
  await asha.getByLabel("Roommate 1").fill("Ben");
  await asha.evaluate(() => (navigator.share = async (data) => void (window.shared = data)));
  await asha.getByRole("button", { name: "Create home" }).click();
  await asha.getByRole("button", { name: "Send the link" }).click();
  const link = await asha.locator("#share-link").inputValue();
  assert.match(link, /^http:\/\/localhost:3000\/h\/[\w-]{32}$/);
  assert.equal(await asha.evaluate(() => window.shared.url), link);
  await asha.getByRole("link", { name: "Open your home" }).click();
  await see(asha, "You're all settled up");
  console.log("✓ A group is created from the app and its website link can be shared");

  const ben = await phone();
  await ben.getByRole("link", { name: "Join with a link instead" }).click();
  await ben.getByLabel("Paste the link you were sent").fill("https://example.com");
  await ben.getByRole("button", { name: "Continue" }).click();
  await ben.getByText(/isn't a Hanchu group link/).waitFor();
  await ben.getByLabel("Paste the link you were sent").fill(`Join us ${link}`);
  await ben.getByRole("button", { name: "Continue" }).click();
  await ben.getByRole("button", { name: "Ben" }).click();
  await see(ben, "You're all settled up");
  console.log("✓ Someone else joins by pasting the link");

  await asha.getByRole("link", { name: "Add expense" }).click();
  assert.equal(await asha.getByText("Snap receipt").count(), 0);
  await asha.getByLabel("Title").fill("Internet");
  await asha.getByRole("textbox", { name: "Amount", exact: true }).fill("60");
  await asha.getByText("Internet", { exact: true }).click();
  await asha.getByRole("button", { name: "Save" }).click();
  await see(asha, "You are owed $30.00");
  await asha.getByRole("link", { name: /Internet/ }).click();
  await asha.getByRole("textbox", { name: "Amount", exact: true }).fill("80");
  await asha.getByRole("button", { name: "Save" }).click();
  await see(asha, "You are owed $40.00");
  console.log("✓ Expenses are added and edited");

  await ben.reload();
  await see(ben, "You owe $40.00");
  await ben.getByRole("link", { name: "Settle up" }).click();
  await ben.getByRole("button", { name: /Mark as paid/ }).click();
  await see(ben, "Everyone is settled up");
  await ben.getByRole("link", { name: "Back", exact: true }).click();
  await see(ben, "You're all settled up");
  await ben.getByRole("button", { name: /You paid Asha/ }).click();
  await ben.getByRole("button", { name: "Delete this payment" }).click();
  await see(ben, "You owe $40.00");
  console.log("✓ Settling up and deleting a payment work");

  // Offline, only the website is out of reach. The screens are inside the app.
  await ben.context().route("http://localhost:3000/**", (route) => route.abort());
  await ben.goto("https://localhost/");
  await see(ben, "You owe $40.00");
  await ben.getByText(/Can.t refresh right now/).waitFor();
  await ben.getByRole("link", { name: "Totals" }).click();
  await see(ben, "$80.00");
  await ben.goto("https://localhost/groups");
  await ben.getByRole("link", { name: /Maple Street Home You owe \$40\.00/ }).waitFor();
  assert.equal(await ben.getByRole("link", { name: "Privacy" }).getAttribute("href"), "http://localhost:3000/privacy");
  console.log("✓ Opening the app offline shows the last balances");

  assert.deepEqual(problems, []);
} finally {
  await browser.close();
}
