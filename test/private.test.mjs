// The app and this repo can be opened by anyone: nothing of the site's that isn't theirs to see comes along.
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { privateIn } from "../scripts/private.mjs";

const at = (path) => fileURLToPath(new URL(`../${path}`, import.meta.url));

test("private: nothing in what the app is made of", async () => {
  assert.deepEqual(await privateIn(at("site")), []);
  assert.deepEqual(await privateIn(at("src")), []);
});

test("private: the server code is only ever what the sync put together", () => {
  for (const dir of ["site/api", "site/lib"]) {
    for (const f of readdirSync(at(dir)).filter((f) => f.endsWith(".js"))) assert.match(readFileSync(join(at(dir), f), "utf8"), /^\/\/ Made by scripts\/sync\.mjs/, `${dir}/${f}`);
  }
});

test("private: a key, a webhook, an address or a setting is found", async () => {
  const dir = mkdtempSync(join(tmpdir(), "surf-private-"));
  try {
    mkdirSync(join(dir, "lib"));
    const has = { "a.js": `const k = "AKIA${"A".repeat(16)}";`, "b.html": "https://discord.com/api/webhooks/1/x", "c.css": "/* https://thing.someone.workers.dev */", "d.md": "someone@gmail.com", "lib/e.js": "env.SOME_NEW_SETTING", "f.js": "env.SOME_NEW_SETTING" };
    for (const [f, text] of Object.entries(has)) writeFileSync(join(dir, f), text);
    const found = (await privateIn(dir)).map((x) => x.split(":")[0]).sort();
    assert.deepEqual(found, ["a.js", "b.html", "c.css", "d.md", "lib/e.js"]);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
