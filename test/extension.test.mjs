// The browser extension (extension/) is loaded as it is: what it names has to be there, and its links have to be the app's.
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { SCHEME, destination } from "../src/links.js";

const read = (file) => readFileSync(new URL(`../${file}`, import.meta.url), "utf8");
const manifest = JSON.parse(read("extension/manifest.json"));

test("extension: every file its manifest names is there", () => {
  for (const f of [...Object.values(manifest.icons), manifest.background.service_worker, ...manifest.content_scripts.flatMap((s) => [...s.js, ...s.css])]) assert.ok(existsSync(new URL(`../extension/${f}`, import.meta.url)), f);
});

test("extension: it may ask the site it asks, and nothing else", () => {
  const asked = [...read("extension/background.js").matchAll(/https:\/\/[\w.-]+\//g)].map((m) => `${m[0]}*`);
  assert.deepEqual([...new Set(asked)], manifest.host_permissions);
});

test("extension: its links are ones the app opens, and the installed app is asked for", () => {
  const hash = "dbfff54b875d4d6ddec2b478651a21c16ab4ea69", link = /const LINK = "([^"]+)"/.exec(read("extension/page.js"))[1];
  assert.deepEqual(destination(link + hash), { hash });
  assert.match(read("electron-builder.yml"), new RegExp(`schemes: \\[${SCHEME}\\]`));
  assert.ok(read("build/installer.nsh").includes(`Software\\Classes\\${SCHEME}"`));
});
