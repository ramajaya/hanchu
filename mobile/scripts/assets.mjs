// Draws every icon and launch image from Hanchu's logo: node scripts/assets.mjs
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { launch } from "./browser.mjs";

const root = fileURLToPath(new URL("..", import.meta.url));
const BRAND = "#5b2a86";
// The roof tile from app/icon.svg, with its line cut out so it also works in one color.
const tile = `<mask id="m"><rect width="64" height="64" fill="#fff"/><path d="M32 19v11" stroke="#000" stroke-width="4"/></mask>
  <path mask="url(#m)" d="M12 42c0-13 8-22 20-22s20 9 20 22h-9c0-8-4-13-11-13s-11 5-11 13z" fill="#fff"/>`;

/** The logo centered on a canvas. `size` is the logo's width as a part of the shorter side. */
function draw(width, height, { background = "none", logo, size, corner = 0, round = false }) {
  const side = Math.min(width, height) * size;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">
    <rect width="${width}" height="${height}" fill="${background}" rx="${round ? width / 2 : corner * width}"/>
    <svg x="${(width - side) / 2}" y="${(height - side) / 2}" width="${side}" height="${side}" viewBox="0 0 64 64">
      ${logo ? `<rect width="64" height="64" rx="15" fill="${BRAND}"/>` : ""}${tile}
    </svg></svg>`;
}

const browser = await launch();
const page = await browser.newPage();
async function save(path, width, height, svg, transparent = false) {
  await page.setViewportSize({ width, height });
  await page.setContent(`<style>*{margin:0}body>svg{display:block}</style>${svg}`);
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, await page.screenshot({ omitBackground: transparent }));
}
const pngSize = (path) => {
  const header = readFileSync(path);
  return [header.readUInt32BE(16), header.readUInt32BE(20)];
};

const icon = (w, h) => draw(w, h, { background: BRAND, size: 1 });
const splash = (w, h) => draw(w, h, { background: "#fff", logo: true, size: 0.2 });

const images = join(root, "ios/App/App/Assets.xcassets");
await save(join(images, "AppIcon.appiconset/AppIcon-512@2x.png"), 1024, 1024, icon(1024, 1024));
const splashSet = join(images, "Splash.imageset");
for (const file of readdirSync(splashSet).filter((f) => f.endsWith(".png"))) {
  await save(join(splashSet, file), 2732, 2732, draw(2732, 2732, { background: "#fff", logo: true, size: 0.1 }));
}

const res = join(root, "android/app/src/main/res");
for (const folder of readdirSync(res)) {
  for (const file of readdirSync(join(res, folder)).filter((f) => f.endsWith(".png"))) {
    const path = join(res, folder, file);
    const [w, h] = pngSize(path);
    if (file === "splash.png") await save(path, w, h, splash(w, h));
    // Android crops the foreground to its middle two thirds.
    else if (file.includes("foreground")) await save(path, w, h, draw(w, h, { size: 0.62 }), true);
    else await save(path, w, h, draw(w, h, { background: BRAND, size: 1, corner: 0.2, round: file.includes("round") }), true);
  }
}

await save(join(root, "store/play-icon-512.png"), 512, 512, icon(512, 512));
const font = readFileSync(join(root, "node_modules/@fontsource-variable/figtree/files/figtree-latin-wght-normal.woff2"));
await save(
  join(root, "store/play-feature-1024x500.png"),
  1024,
  500,
  `<style>@font-face{font-family:F;font-weight:300 900;src:url(data:font/woff2;base64,${font.toString("base64")})}
    main{width:1024px;height:500px;background:${BRAND};color:#fff;font-family:F;display:flex;align-items:center;justify-content:center;gap:44px}
    h1{font-size:104px;line-height:1;font-weight:700}p{font-size:38px;margin-top:16px}</style>
  <main><svg width="210" height="210" viewBox="8 16 48 30">${tile}</svg><div><h1>Hanchu</h1><p>Share costs fairly</p></div></main>`,
);
await browser.close();
