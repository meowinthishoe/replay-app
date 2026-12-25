// The movement in a replay is found by looking for a tick at every byte. scripts/sync.mjs (EDITS) puts shortcuts in that
// search, which made it over ten times faster: with them taken out again, it has to find exactly the same.
import { after, test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { decompress } from "../site/public/fzstd.js";
import { replayMovement } from "../site/public/surf-mtv.js";
import { flat } from "./replays.mjs";

const SHORTCUTS = [/^ *if \(n <= 24\) \{\n[\s\S]*?\n    \}\n/gm, /^ *if \(marker \? \(data\[off \+ 1\] & 63\) .*\n/gm, /(?<=bad = true;\n) *break;\n/g];
const dir = mkdtempSync(join(tmpdir(), "surf-movement-")), here = new URL("../site/public/", import.meta.url);
after(() => rmSync(dir, { recursive: true, force: true }));
let text = readFileSync(new URL("surf-mtv.js", here), "utf8"), out = 0;
for (const what of SHORTCUTS) text = text.replace(what, () => (out++, ""));
writeFileSync(join(dir, "plain.mjs"), text.replace('"./lzma.js"', JSON.stringify(new URL("lzma.js", here).href)));
const { replayMovement: plain } = await import(pathToFileURL(join(dir, "plain.mjs")));

const read = (how, buf) => {
  try {
    return JSON.stringify(how(new Uint8Array(buf), { zstd: decompress }));
  } catch (err) {
    return `error: ${err.message}`;
  }
};
const same = (buf, what) => {
  const a = read(replayMovement, buf);
  assert.ok(a === read(plain, buf), `${what}: not the same as without the shortcuts`);
  return a;
};
// (the same "random" bytes every time)
const damage = (buf, seed, n) => {
  const bad = Buffer.from(buf);
  for (let i = 0; i < n; i++) bad[(seed = (seed * 48271) % 2147483647) % (buf.length - 1000) + 1000] = (seed = (seed * 48271) % 2147483647) >> 8;
  return bad;
};

test("movement: the shortcuts are all there, and taken out for the plain search", () => assert.equal(out, 4));

test("movement: a whole run is read the same, also one whose ticks start with a marker", () => {
  for (const marker of [0, 5, 37]) {
    const run = JSON.parse(same(flat({ secs: [3, 2], marker }), `marker ${marker}`));
    assert.ok(Object.values(run).some((v) => v?.length > 300), "there's movement in it");
  }
});

test("movement: a damaged or cut off replay gives the same movement, or the same error", () => {
  const said = new Set();
  for (const marker of [0, 5]) {
    const buf = flat({ secs: [2, 1], marker });
    for (let k = 1; k <= 30; k++) said.add(same(damage(buf, k, k * k), `damaged ${marker}/${k}`).startsWith("error"));
    for (let k = 1; k <= 8; k++) said.add(same(buf.subarray(0, Math.floor((buf.length * k) / 9)), `cut off ${marker}/${k}`).startsWith("error"));
  }
  assert.deepEqual([...said].sort(), [false, true]);
});
