import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { destination, isAppPath, needsMe, placed } from "../src/links.js";
import { appPage, pageFile } from "../src/pages.js";
import { gameFolder, portHeaders, portSource, putPort, readPort } from "../src/port.js";
import { zip } from "../site/public/port/engine.js";

const temp = () => mkdtempSync(join(tmpdir(), "surf-"));
const made = (files) => {
  const to = join(temp(), "map.zip");
  writeFileSync(to, Buffer.concat(zip(files).map((p) => Buffer.from(p))));
  return to;
};
const BSP = "momentum/maps/surf_x.bsp", JSON_ = "momentum/maps/zones/local/surf_x.json";
const both = (bsp = "VBSP map", zones = "{}") => made([{ name: BSP, data: [Buffer.from(bsp.slice(0, 3)), Buffer.from(bsp.slice(3))] }, { name: JSON_, data: Buffer.from(zones) }]);

test("surfport's page, and where its files come from", async () => {
  assert.equal(portSource("/port/api/maps/surf_x"), "https://api.momentum-mod.org/v1/maps/surf_x?expand=info,currentVersion,leaderboards,credits");
  assert.equal(portSource("/port/api/maps/12/zones"), "https://api.momentum-mod.org/v1/maps/12/zones");
  const id = "0123abcd-0000-4000-8000-0123456789ab";
  assert.equal(portSource(`/port/bsp/${id}.bsp`), `https://cdn.momentum-mod.org/maps/${id}.bsp`);
  for (const p of ["/port", "/port/api/maps/kz_x", "/port/api/maps/../users", "/port/bsp/x.bsp", "/port/app.js"]) assert.equal(portSource(p), null, p);
  const page = await pageFile("/port", { me: { id: 7 } });
  assert.match(page.body, /<html data-app="7"[^>]* lang/);
  assert.match(page.body, /__app\/page\.css/);
  assert.doesNotMatch(page.body, /src="\/site\.js"/);
  assert.match(String((await pageFile("/port/app.js")).body), /^const RELAY = "";$/m);
  assert.equal((await pageFile("/port/zones.json")).type, "application/json");
  // (its own list of ksf's maps, for when the mirror is down)
  assert.match(String((await pageFile("/port/ksf.csv"))?.body), /^mapname,sha1,/);
  // (what this app adds to the page hangs on these)
  for (const id of ["download", "app-put", "app-in", "app-said", "ported", "ported-list"]) assert.ok(page.body.includes(`id="${id}"`), id);
  assert.match(page.body, /<div class="install">\s*<div><strong>/);
  // (and the site's code on everything it looks for: the page around it is the app's own)
  const code = String((await pageFile("/port/app.js")).body);
  for (const [, id] of code.matchAll(/\bel\("(\w+)"\)/g)) assert.ok(page.body.includes(`id="${id}"`), id);
  assert.match(page.body, /class="[^"]*\bguide"/);
  assert.doesNotMatch(page.body + code, /surfport/i);
});

test("surfport hears how long Momentum wants it to wait", () => {
  const got = (h) => Object.fromEntries(portHeaders(new Headers(h)));
  assert.deepEqual(got({ "retry-after-long": "26", "content-type": "application/json", "x-other": "1" }), { "content-type": "application/json", "retry-after": "26" });
  assert.deepEqual(got({ "retry-after-short": "1", "content-length": "5" }), { "content-length": "5", "retry-after": "1" });
  assert.deepEqual(got({ "retry-after": "3" }), { "retry-after": "3" });
  assert.deepEqual(got({ "content-length": "5", "content-encoding": "br" }), {});
});

test("links to surfport open it here", () => {
  for (const [typed, path] of Object.entries({
    "port.ibemeowing.xyz": "/port", "https://port.ibemeowing.xyz/maps/surf_kitsune": "/port?map=surf_kitsune", "https://porter.ibemeowing.xyz/?map=fornax": "/port?map=fornax",
    "https://www.ibemeowing.xyz/port?map=surf_x": "/port?map=surf_x",
  })) assert.deepEqual(destination(typed, []), { path }, typed);
  assert.equal(isAppPath("/port?map=surf_x"), true);
  assert.equal(isAppPath("/port/api/maps/surf_x"), false);
  assert.equal(needsMe("/port"), false);
  assert.equal(placed("/port?map=surf_x", false), "/port?map=surf_x");
});

test("the game's folder, whichever one of it is picked", async () => {
  const root = join(temp(), "Momentum Mod"), game = join(root, "momentum");
  mkdirSync(join(game, "replays"), { recursive: true });
  for (const dir of [root, game, join(game, "replays")]) assert.equal(await gameFolder(dir), game, dir);
  assert.equal(await gameFolder(temp()), null);
  assert.equal(await gameFolder(null), null);
  // (the playtest: replays in "momtv")
  const playtest = join(temp(), "Momentum Mod Playtest", "momentum");
  mkdirSync(join(playtest, "momtv"), { recursive: true });
  mkdirSync(join(playtest, "maps"));
  assert.equal(await gameFolder(join(playtest, "momtv")), playtest);
  const other = temp();
  writeFileSync(join(other, "gameinfo.txt"), "");
  assert.equal(await gameFolder(other), other);
});

test("a finished map goes into the game", async () => {
  const game = temp(), no = () => assert.fail("nothing to ask about");
  const at = (...p) => readFileSync(join(game, "maps", ...p), "utf8");
  assert.deepEqual(await putPort(both(), game, { replace: no }), { map: "surf_x", zones: true, there: false });
  assert.deepEqual([at("surf_x.bsp"), at("zones/local/surf_x.json")], ["VBSP map", "{}"]);
  assert.deepEqual(await putPort(both(), game, { replace: no }), { map: "surf_x", zones: true, there: true });
  assert.deepEqual(await putPort(made([{ name: BSP, data: Buffer.from("VBSP map") }]), game, { replace: no }), { map: "surf_x", zones: false, there: true });

  // something else under that name: only when they say so
  const asked = [];
  assert.equal(await putPort(both("VBSP new", "[1]"), game, { replace: async (o) => (asked.push(o), false) }), null);
  assert.deepEqual([at("surf_x.bsp"), at("zones/local/surf_x.json")], ["VBSP map", "{}"]);
  assert.ok(await putPort(both("VBSP map", "[1]"), game, { replace: async (o) => (asked.push(o), true) }));
  assert.deepEqual(asked, [{ name: "surf_x", map: true, zones: true }, { name: "surf_x", map: false, zones: true }]);
  assert.deepEqual([at("zones/local/surf_x.json"), at("zones/local/surf_x.json.old")], ["[1]", "{}"]);
});

test("the same zones made again aren't other ones", async () => {
  const game = temp(), zones = (at, x = 1) => `{"formatVersion":1,"dataTimestamp":${at},"tracks":${x}}`, no = () => assert.fail("nothing to ask about");
  await putPort(both("VBSP map", zones(1700000000000)), game, { replace: no });
  assert.deepEqual(await putPort(both("VBSP map", zones(1800000000000)), game, { replace: no }), { map: "surf_x", zones: true, there: true });
  // (nothing was written, and other ones are still asked about)
  assert.equal(readFileSync(join(game, "maps/zones/local/surf_x.json"), "utf8"), zones(1700000000000));
  assert.equal(await putPort(both("VBSP map", zones(1800000000000, 2)), game, { replace: async () => false }), null);
});

test("nothing but a map and its zones goes anywhere, and never half of one", async () => {
  const data = Buffer.from("x");
  for (const name of ["momentum/cfg/autoexec.cfg", "../surf_x.bsp", "momentum/maps/../../surf_x.bsp", "momentum/maps/surf_x.exe", "momentum/maps/zones/local/surf_x.json"]) await assert.rejects(readPort(made([{ name, data }])), /couldn't be read/, name);
  await assert.rejects(readPort(made([{ name: BSP, data }, { name: "momentum/maps/surf_y.bsp", data }])), /couldn't be read/);
  const zipped = both(), bytes = readFileSync(zipped), game = temp();
  bytes[bytes.indexOf("VBSP map") + 2] ^= 1;
  writeFileSync(zipped, bytes);
  await assert.rejects(putPort(zipped, game), /couldn't be read/);
  assert.deepEqual(readdirSync(join(game, "maps")), []);
  writeFileSync(zipped, bytes.subarray(0, 60));
  await assert.rejects(putPort(zipped, game), /couldn't be read/);
  assert.equal(existsSync(join(game, "maps/surf_x.bsp")), false);
});

test("a map that can't be replaced: the zones that were there stay", async () => {
  const game = temp(), zones = join(game, "maps/zones/local");
  mkdirSync(zones, { recursive: true });
  writeFileSync(join(zones, "surf_x.json"), "[mine]");
  // (a folder where the map goes can't be replaced by a file, like a map that's being played on Windows)
  mkdirSync(join(game, "maps/surf_x.bsp"));
  await assert.rejects(putPort(both(), game, { replace: async () => true }));
  assert.deepEqual(readdirSync(zones), ["surf_x.json"]);
  assert.equal(readFileSync(join(zones, "surf_x.json"), "utf8"), "[mine]");
  assert.deepEqual(readdirSync(join(game, "maps")).sort(), ["surf_x.bsp", "zones"]);
});
