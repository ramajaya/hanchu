// Shared by the scripts here: a browser, and a stand-in for the phone that serves dist/ from
// https://localhost, the address the Android app really uses.
import { existsSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { extname, join } from "node:path";
import { fileURLToPath } from "node:url";

const { chromium } = createRequire(new URL("../../package.json", import.meta.url))("playwright-core");
const dist = fileURLToPath(new URL("../dist", import.meta.url));
const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".woff2": "font/woff2" };

export const launch = () =>
  chromium.launch({
    ...(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : { channel: "chrome" }),
    // Chrome otherwise asks before a page may call a website running on this computer.
    args: ["--disable-features=LocalNetworkAccessChecks"],
  });

export async function openApp(browser, options = {}) {
  const context = await browser.newContext({
    viewport: { width: 375, height: 740 },
    isMobile: true,
    hasTouch: true,
    ...options,
  });
  await context.route("https://localhost/**", (route) => {
    const file = join(dist, new URL(route.request().url()).pathname);
    const path = extname(file) && existsSync(file) ? file : join(dist, "index.html");
    return route.fulfill({ body: readFileSync(path), contentType: types[extname(path)] ?? "application/octet-stream" });
  });
  const page = await context.newPage();
  page.setDefaultTimeout(10_000);
  await page.goto("https://localhost/");
  return page;
}
