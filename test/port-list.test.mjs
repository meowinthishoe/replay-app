// Surfport's list of ksf's maps (src/port-list.js)
import assert from "node:assert/strict";
import { test } from "node:test";
import { parseCatalog } from "../site/public/port/engine.js";
import { ALL, LIST, PortList, listHere, withMore } from "../src/port-list.js";
import { names } from "../src/ported.js";

const HEAD = "mapname,sha1,filesize,filesize_bz2,url", row = (name, n = "a") => `${name},${n.repeat(40)},2000,1000,`, text = (...rows) => `${[HEAD, ...rows].join("\r\n")}\r\n`;
const NEW = ["surf_ambiguous", "surf_board_this_fix", "surf_tormentor", "surf_vestige_fix"];
const rig = ({ list = text(row("surf_a")), all = text(row("surf_a", "b"), row("surf_new", "c"), row("surf_other", "d")), maps = async () => ["surf_a", "surf_New"] } = {}) => {
  const asked = [];
  const it = new PortList({ limit: 50, maps, fetch: async (url) => (asked.push(url), (url === LIST ? list : all) == null ? new Response("", { status: 503 }) : new Response(url === LIST ? list : all)) });
  return { asked, get: async () => parseCatalog(await it.get()) };
};

test("the port page's list: what it doesn't have is put in, what it has stays as it is", () => {
  const out = parseCatalog(withMore(text(row("surf_a")), text(row("surf_a", "b"), row("surf_b", "c"), row("surf_c", "d")), ["surf_a", "surf_b"]));
  assert.deepEqual([...out].map(([m, [hash]]) => [m, hash[0]]), [["surf_a", "a"], ["surf_b", "c"]]);
  // (other columns: left alone)
  assert.equal(withMore(text(row("surf_a")), "name,size\nsurf_b,1\n"), text(row("surf_a")));
});

test("the port page's list: the three it couldn't find are in what comes with the app", async () => {
  const here = parseCatalog(await listHere()), known = await names();
  assert.ok(here.size > 960 && NEW.every((m) => here.has(m) && known.has(m)));
});

test("the port page's list: a map ksf added is looked up in the mirror's list of everything, once an hour", async () => {
  const { asked, get } = rig();
  const one = await get();
  assert.deepEqual([one.get("surf_a")[0][0], one.get("surf_new")[0][0], one.has("surf_other"), NEW.every((m) => one.has(m))], ["a", "c", false, true]);
  await get();
  assert.deepEqual(asked.filter((u) => u === ALL).length, 1);
  // nothing missing: the big one isn't asked for
  const none = rig({ maps: async () => ["surf_a", "surf_tormentor"] });
  await none.get();
  assert.deepEqual(none.asked, [LIST]);
});

test("the port page's list: the mirror or ksf's maps can't be had: what's there, with the ones that come with the app", async () => {
  for (const world of [{ list: null }, { all: null }, { maps: async () => Promise.reject(new Error("no")) }, { maps: () => new Promise(() => {}) }]) {
    const got = await rig(world).get();
    assert.ok(NEW.every((m) => got.has(m)) && (world.list === null ? got.size > 960 : got.has("surf_a")));
  }
});
