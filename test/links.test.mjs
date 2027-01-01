import { test } from "node:test";
import assert from "node:assert/strict";
import { destination, isOwnRun, linkFor, needsMe, partOf, placed, suggest, withPlayer, ksfMapPage } from "../src/links.js";
import { pageOf } from "../src/pages.js";

const MAPS = ["surf_sofia", "surf_surreal", "surf_kitsune", "surf_kitsune2", "surf_aircontrol_ksf", "slide_kzbr_hasty2"];
const HASH = "dbfff54b875d4d6ddec2b478651a21c16ab4ea69";
const cases = {
  sofia_fix: { path: "/surf/map/surf_sofia" },
  "surf_sofia_fix wr": { path: "/replay/surf_sofia_wr" },
  surf_flyin_fortress_fix: { path: "/surf/map/surf_flyin_fortress" },
  surreal: { path: "/surf/map/surf_surreal" },
  Surf_Kitsune2: { path: "/surf/map/surf_kitsune2" },
  slide_kzbr_hasty2: { path: "/surf/map/slide_kzbr_hasty2" },
  surf_brandnew: { path: "/surf/map/surf_brandnew" },
  "surreal wr": { path: "/replay/surf_surreal_wr" },
  surf_surreal_wr: { path: "/replay/surf_surreal_wr" },
  meow: { path: "/surf?stats=meow&alone" },
  "STEAM_0:1:2345": { path: "/surf?stats=STEAM_0%3A1%3A2345&alone" },
  [HASH.toUpperCase()]: { hash: HASH },
  [`https://cdn.momentum-mod.org/runs/${HASH}`]: { hash: HASH },
  [`surfapp://run/${HASH}`]: { hash: HASH },
  [`surfapp://run/${HASH}/`]: { hash: HASH },
  "surfapp://run/surf_surreal": null,
  [`surfapp://run/${HASH}?x=/surf`]: null,
  "surfapp://https://example.com": null,
  "ibemeowing.xyz/replay/surf_surreal": { path: "/replay/surf_surreal" },
  "https://www.ibemeowing.xyz/replays/surf_surreal/s2?t=4.5": { path: "/replay/surf_surreal/s2?t=4.5" },
  "https://www.ibemeowing.xyz/music": { open: "https://www.ibemeowing.xyz/music" },
  "https://dashboard.momentum-mod.org/maps/surf_kitsune": { path: "/surf/map/surf_kitsune" },
  "https://dashboard.momentum-mod.org/profile/60": { path: "/surf?stats=https%3A%2F%2Fdashboard.momentum-mod.org%2Fprofile%2F60&alone" },
  "https://steamcommunity.com/id/meow": { path: "/surf?stats=https%3A%2F%2Fsteamcommunity.com%2Fid%2Fmeow&alone" },
  "https://ksf.surf/maps/surf_ferros": { path: "/replay/ksf/surf_ferros" },
  "https://ksf.surf/replays/surf_ferros/a_b.rec": { path: "/replay/ksf/surf_ferros/a_b.rec" },
  "https://ksf.surf/players/STEAM_0:1:23": { path: "/surf?ksf-stats=STEAM_0%3A1%3A23" },
  "https://example.com/ibemeowing.xyz/replay/x": { open: "https://example.com/ibemeowing.xyz/replay/x" },
  "  ": null,
};
for (const [typed, want] of Object.entries(cases)) test(`search box: ${typed}`, () => assert.deepEqual(destination(typed, MAPS), want));

test("suggestions: names that start with it first", () => {
  assert.deepEqual(suggest("kit", MAPS), ["surf_kitsune", "surf_kitsune2"]);
  assert.deepEqual(suggest("surf_sur", MAPS), ["surf_surreal"]);
  assert.deepEqual(suggest("control", MAPS), ["surf_aircontrol_ksf"]);
  assert.deepEqual(suggest("sofia_fix", MAPS), ["surf_sofia"]);
  assert.deepEqual(suggest("s", MAPS), []);
  assert.deepEqual(suggest("https://x", MAPS), []);
});

test("an address that names nobody gets a name; one that does, or needs none, stays", () => {
  assert.equal(withPlayer("/replay/surf_x", 7), "/replay/surf_x?user=7");
  assert.equal(withPlayer("/replay/surf_x/s2?t=4", 7), "/replay/surf_x/s2?t=4&user=7");
  assert.equal(withPlayer("/surf/map/surf_x", 7), "/surf/map/surf_x?player=7");
  for (const p of ["/replay/surf_x_wr", "/replay/surf_x/s2/wr", "/replay/surf_x/wr", "/replay/surf_x?user=5", `/replay/surf_x?run=${HASH}`, "/replay/ksf/surf_x", "/surf/map/surf_x?player=5", "/surf/maps", "/surf", "/replayanalyzer/surf_x"]) assert.equal(withPlayer(p, 7), p, p);
  assert.equal(withPlayer("/replay/surf_x", null), "/replay/surf_x");
  assert.equal(isOwnRun("/replay/surf_x/b1"), true);
  assert.equal(isOwnRun("/replay/surf_x_wr"), false);
  assert.equal(isOwnRun("/surf/map/surf_x"), false);
  assert.equal(linkFor("https://www.ibemeowing.xyz/replay/surf_x", 7), "https://www.ibemeowing.xyz/replay/surf_x?user=7");
  assert.equal(linkFor("https://example.com/replay/surf_x", 7), "https://example.com/replay/surf_x");
  assert.equal(linkFor("mom_replay_play x", 7), "mom_replay_play x");
});

test("/surf's pages: which one it is, whether it's about me, and tools on a page of their own", () => {
  const pages = {
    "/surf": ["momentum", true], "/surf?search-my-maps&alone": ["momentum", true], "/surf?stats=bob": ["momentum", false], "/surf?compare&alone": ["momentum", false], "/surf/maps": ["momentum", false], "/surf?following": ["momentum", false],
    "/replay/surf_x": ["momentum", false], "/surf?ksf": ["mine", true], "/surf?ksf=what": ["mine", true], "/surf?ksf=player": ["player", false], "/surf?ksf-stats=bob": ["player", false],
    "/surf?ksf=player&ksf-compare=bob": ["compare", true], "/surf?ksf=parses": ["parses", false], "/surf?ksf=recommend&ksf-recommend": ["recommend", false], "/surf?ksf-completion=bob": ["completion", false], "/surf?ksf-in-depth": ["in-depth", false], "/surf?in-depth&alone": ["momentum", false], "/surf?ksf-parses-player=bob": ["parses", false],
  };
  for (const [path, [part, me]] of Object.entries(pages)) assert.deepEqual([partOf(path), needsMe(path)], [part, me], path);
  assert.equal(placed("/surf?ksf-stats=bob"), "/surf?ksf-stats=bob&ksf=player");
  assert.equal(placed("/surf?ksf=player&ksf-stats"), "/surf?ksf=player&ksf-stats");
  assert.equal(placed("/surf?ksf-in-depth=bob"), "/surf?ksf-in-depth=bob&ksf=in-depth");
  assert.equal(placed("/surf?stats=bob"), "/surf?stats=bob");
  assert.equal(placed("/surf?in-depth=bob", false), "/surf?in-depth=bob&alone");
  assert.equal(placed("/surf?stats=bob", false), "/surf?stats=bob&alone");
  assert.equal(placed("/surf?stats=bob&alone", false), "/surf?stats=bob&alone");
  assert.equal(placed("/surf/maps?q=x", false), "/surf/maps?q=x");
  // (an address the site has too, but src/pages.js doesn't know)
  for (const [link, path] of [["/replays/surf_x?t=4", "/replay/surf_x?t=4"], ["/Replays", "/replay"], ["/Replay/surf_X", "/replay/surf_X"], ["/surf/replays/surf_x", "/surf/replays/surf_x"], ["/replayanalyzer/surf_x", "/replayanalyzer/surf_x"]]) assert.deepEqual([placed(link), !!pageOf(placed(link).split("?")[0])], [path, true], link);
});

test("suggestions: a typo still finds the map, and a player's name isn't taken for one", () => {
  assert.deepEqual(suggest("kitsnue", MAPS), ["surf_kitsune", "surf_kitsune2"]);
  assert.deepEqual(suggest("surrael", MAPS), ["surf_surreal"]);
  assert.deepEqual(suggest("suf_sofia", MAPS), ["surf_sofia"]);
  assert.deepEqual(suggest("sofai", MAPS), ["surf_sofia"]);
  assert.deepEqual(suggest("aircontrol ksf", MAPS), ["surf_aircontrol_ksf"]);
  for (const typed of ["bob", "meow", "jonathan", "surreal wr"]) assert.deepEqual(suggest(typed, MAPS), [], typed);
  // (only a suggestion: enter still looks up what was typed)
  assert.deepEqual(destination("kitsnue", MAPS), { path: "/surf?stats=kitsnue&alone" });
  assert.deepEqual(destination("aircontrol ksf", MAPS), { path: "/surf/map/surf_aircontrol_ksf" });
});

test("a map's page on ksf.surf opens in the app, but not its own link to the real one", () => {
  const at = (url) => ksfMapPage(new URL(url));
  assert.deepEqual(["https://ksf.surf/maps/surf_Sync_njv", "https://www.ksf.surf/maps/surf_a/"].map(at), ["/surf?ksf-map=surf_sync_njv", "/surf?ksf-map=surf_a"]);
  assert.deepEqual(["https://ksf.surf/maps/surf_a#web", "https://ksf.surf/maps", "https://ksf.surf/players/1", "https://ksf.surf/maps/a/b", "https://evil.example/maps/surf_a"].map(at), [null, null, null, null, null]);
  assert.equal(needsMe("/surf?ksf-map=surf_a"), false);
});
