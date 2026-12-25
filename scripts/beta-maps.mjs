// Momentum's beta surf maps as they are now, into src/beta-maps.json: `npm run beta-maps`, now and then before a new
// version. The app starts from this list (src/beta.js): without it, the first start asks Momentum for each of them, some
// 280 questions where it allows 200 a minute. The site's own code makes the list here, the way it does in the app, and
// src/gate.js keeps to Momentum's limit, so this takes a minute or two.
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { KEY, usable } from "../src/beta.js";
import { gate } from "../src/gate.js";
import { STORE_URL, call, install } from "../src/net.js";
import { Store } from "../src/store.js";

const dir = await mkdtemp(join(tmpdir(), "surf-beta-")), store = new Store(join(dir, "surf.db"));
try {
  const out = globalThis.fetch;
  install({ fetch: gate(out), store });
  Object.assign(process.env, { KV_REST_API_URL: STORE_URL, KV_REST_API_TOKEN: "local", CPU_DAY_MIN: "100000", CPU_MONTH_MIN: "1000000", CPU_BROWSER_MIN: "100000", CPU_BROWSER_MONTH_MIN: "1000000" });
  const { default: surf } = await import("../site/api/surf.js");
  await call(surf, { url: "/api/surf?boards=1" });
  const list = JSON.parse(store.run([["GET", KEY]])[0].result || "null");
  // (some that couldn't be asked: it's only kept for ten minutes then)
  if (!usable(list) || list.until - Date.now() < 3600000) throw new Error("not every map was answered: try again in a few minutes");
  const { until, ...kept } = list;
  await writeFile(new URL("../src/beta-maps.json", import.meta.url), `${JSON.stringify(kept)}\n`);
  console.log(`${kept.maps.length} beta maps, looked at up to map ${kept.scannedTo}`);
} finally {
  store.close();
  await rm(dir, { recursive: true, force: true });
}
