import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Files } from "../src/files.js";
import { Look } from "../src/look.js";
import { Pictures, pictureAsked } from "../src/pictures.js";

const at = (u, w = 256) => new URL(`https://www.ibemeowing.xyz/_vercel/image?url=${encodeURIComponent(u)}&w=${w}&q=75`);
const folder = (t) => {
  const dir = mkdtempSync(join(tmpdir(), "surf-pictures-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  return dir;
};

test("only ksf's own map pictures, in the two sizes the pages use", () => {
  assert.deepEqual(pictureAsked(at("https://ksf.surf/images/surf_Ferros.jpg")), { url: "https://ksf.surf/images/surf_Ferros.jpg", width: 256, name: "pictures/surf_ferros-256.jpg" });
  for (const u of [at("https://evil.example/images/surf_x.jpg"), at("https://ksf.surf/images/../x.jpg"), at("https://ksf.surf/images/surf_x.jpg", 9000)]) assert.equal(pictureAsked(u), null);
});

test("a picture is fetched and made small once", async (t) => {
  let asked = 0, made = 0;
  const p = new Pictures({ files: new Files(folder(t)), fetch: async () => (asked++, new Response("big")), small: (b, w) => (made++, Buffer.from(`${b} at ${w}`)) });
  const u = at("https://ksf.surf/images/surf_ferros.jpg");
  const both = await Promise.all([p.get(u), p.get(u)]);
  assert.deepEqual(both.map(String), ["big at 256", "big at 256"]);
  assert.equal(String(await p.get(u)), "big at 256");
  assert.deepEqual([asked, made], [1, 1]);
  p.fetch = async () => new Response(null, { status: 404 });
  assert.equal(await p.get(at("https://ksf.surf/images/surf_none.jpg")), null);
});

test("how the site is set up is asked for once a day, and the last answer kept", async (t) => {
  const file = join(folder(t), "look.json");
  let now = 1e12, asked = 0, down = false;
  const make = () => new Look({ file, now: () => now, ask: async () => {
    asked++;
    if (down) throw new Error("down");
    return JSON.stringify({ n: asked });
  } });
  assert.equal((await make().get()).n, 1);
  assert.equal((await make().get()).n, 1);
  now += 2 * 86400000;
  down = true;
  const look = make();
  t.mock.method(console, "error", () => {});
  assert.equal((await look.get()).n, 1);
  await look.busy;
  assert.equal((await look.get()).n, 1); // (and not asked again right away)
  assert.equal(asked, 2);
});

test("the map of the day's picks: a new answer is waited for a moment, and one that's late is told about", async (t) => {
  const file = join(folder(t), "day.json");
  let now = 1e12, n = 1, slow = 0, told = 0;
  const day = new Look({ file, now: () => now, every: 1000, patience: 40, changed: () => told++, ask: async () => {
    await new Promise((r) => setTimeout(r, slow));
    return JSON.stringify({ n });
  } });
  assert.equal((await day.get()).n, 1);
  now += 2000;
  n = 2;
  assert.equal((await day.get()).n, 2); // (it was there in time)
  now += 2000;
  [n, slow] = [3, 150];
  assert.equal((await day.get()).n, 2);
  assert.equal(told, 0);
  await day.busy;
  await new Promise((r) => setTimeout(r));
  assert.deepEqual([(await day.get()).n, told], [3, 1]);
});
