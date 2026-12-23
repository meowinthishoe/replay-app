// Draws the app's icon (scripts/icon.html) into build/icon.png, which electron-builder turns into Windows' and
// macOS's own formats, build/icons for Linux (which wants every size), and one for the window. Only needed after changing the drawing: node scripts/icon.mjs
import { chromium } from "playwright-core";
import { mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";

const path = (p) => fileURLToPath(new URL(p, import.meta.url));
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM || "/opt/pw-browsers/chromium" });
mkdirSync(path("../build/icons"), { recursive: true });
const linux = [16, 24, 32, 48, 64, 128, 256, 512].map((n) => [n, `../build/icons/${n}x${n}.png`]);
for (const [size, out] of [[1024, "../build/icon.png"], [256, "../src/shell/icon.png"], ...linux]) {
  const page = await browser.newPage({ viewport: { width: 1024, height: 1024 }, deviceScaleFactor: size / 1024 });
  await page.goto(`file://${path("icon.html")}`);
  await page.screenshot({ path: path(out), omitBackground: true });
}
await browser.close();
