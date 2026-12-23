import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const maps = JSON.parse(readFileSync(new URL("../site/maps.json", import.meta.url), "utf8"));
const finished = ["surf_mesa_mine", "surf_mesa_revo", "surf_surreal"];

test("the analyzer opens the map that was typed, never a similar one that's finished", async (t) => {
  t.mock.method(globalThis, "fetch", async (url) => Response.json(String(url).includes("boards=1") ? { maps: maps.map((map) => ({ map })) } : { momentum: { maps: finished.map((map) => ({ map })) } }));
  const { resolveMapNameInput: at } = await import("../site/public/replay-analyzer/js/replayFetcher.js");
  for (const [typed, path] of Object.entries({ surf_mesa: "surf_mesa", mesa: "surf_mesa", "surf_mesa wr": "surf_mesa_wr", surr: "surf_surreal", mesa_m: "surf_mesa_mine" })) assert.equal(await at(typed), `/replay/${path}`, typed);
  for (const map of maps) assert.equal(await at(map), `/replay/${map}`);
});
