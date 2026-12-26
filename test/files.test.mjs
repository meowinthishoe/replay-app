import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, readFileSync, utimesSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Files } from "../src/files.js";
import { isReplay } from "../src/links.js";
import { Settings } from "../src/settings.js";
import { appPage, pageFile } from "../src/pages.js";
import { libraries, momentumReplays, replaysIn } from "../src/steam.js";
import { mapPart } from "../src/maps.js";
import { again, replayFiles } from "../src/net.js";

const temp = () => mkdtempSync(join(tmpdir(), "surf-"));

test("files: saved, found, and the ones not opened for longest go first", async () => {
  const f = new Files(temp());
  for (const [i, n] of ["maps/a/x.bin", "maps/b/x.bin", "replays/c.mtv"].entries()) {
    const at = await f.save(n, Buffer.alloc(100));
    utimesSync(at, 1000 + i, 1000 + i);
  }
  assert.equal(await f.size(), 300);
  assert.ok(await f.find("maps/a/x.bin")); // opened now: the newest used
  await new Promise((r) => setTimeout(r, 20));
  assert.deepEqual(await f.prune(200), { removed: 1, bytes: 200 });
  assert.equal(await f.find("maps/b/x.bin"), null);
  assert.ok(await f.find("maps/a/x.bin"));
  assert.equal(await f.find("maps/a/x.bin", { maxAge: 1000 }), null);
  assert.throws(() => f.path("../x"), /bad file name/);
  assert.throws(() => f.path("a/../../x"), /bad file name/);
  assert.throws(() => f.path("/etc/x"), /bad file name/);
});

test("replays: downloaded once, from the site's copy when Momentum doesn't have it", async () => {
  const asked = [];
  const r = replayFiles({ files: new Files(temp()), fetch: async (u) => (asked.push(new URL(u).hostname), /momentum/.test(u) ? new Response(null, { status: 404 }) : new Response("run")) });
  const hash = "a".repeat(40);
  const [x, y] = await Promise.all([r.momentum(hash), r.momentum(hash)]);
  assert.equal(String(x), "run");
  assert.equal(String(y), "run");
  assert.equal(String(await r.momentum(hash)), "run");
  assert.deepEqual(asked, ["cdn.momentum-mod.org", "www.ibemeowing.xyz"]);
});

test("replays: a download that fails or goes quiet is started again, one that isn't there is not", async () => {
  const of = (answers) => {
    let n = 0;
    return { r: replayFiles({ files: new Files(temp()), silent: 30, wait: async () => {}, fetch: async (_u, init) => answers[Math.min(n++, answers.length - 1)](init) }), asked: () => n };
  };
  const ok = () => new Response("run"), status = (s) => () => new Response("{}", { status: s }), broke = () => { throw new Error("net::ERR_CONNECTION_RESET"); };
  const stuck = ({ signal }) => new Promise((_, no) => signal.addEventListener("abort", () => no(signal.reason)));
  // (it starts, and then nothing more comes)
  const half = ({ signal }) => new Response(new ReadableStream({ start: (c) => (c.enqueue(new Uint8Array([1])), signal.addEventListener("abort", () => c.error(signal.reason))) }));
  for (const bad of [status(503), broke, stuck, half]) {
    const { r, asked } = of([bad, ok]);
    assert.equal(String(await r.ksf("66t", "a.rec")), "run");
    assert.equal(asked(), 2);
  }
  const down = of([status(500)]);
  await assert.rejects(down.r.ksf("66t", "a.rec"), { status: 500, message: "ksf.surf answered 500" });
  assert.equal(down.asked(), 3);
  await assert.rejects(of([stuck]).r.ksf("66t", "a.rec"), /ksf\.surf isn't answering/);
  const gone = of([status(404)]);
  await assert.rejects(gone.r.ksf("66t", "a.rec"), { status: 404 });
  assert.equal(gone.asked(), 1);
  // slow, but something keeps coming: that isn't stopped
  const slow = of([() => new Response(new ReadableStream({ async start(c) { for (let i = 0; i < 6; i++) { await new Promise((r) => setTimeout(r, 12)); c.enqueue(new Uint8Array([65])); } c.close(); } }))]);
  assert.equal(String(await slow.r.ksf("66t", "a.rec")), "AAAAAA");
  assert.equal(slow.asked(), 1);
});

test("a request that breaks off is sent once more, unless nobody waits for it or it isn't a GET", async () => {
  const of = (...answers) => {
    let n = 0;
    return { ask: again(async () => { const a = answers[Math.min(n++, answers.length - 1)]; if (a instanceof Error) throw a; return new Response(null, { status: a }); }, { wait: async () => {} }), asked: () => n };
  };
  for (const [answers, init, status, times] of [[[503, 200], {}, 200, 2], [[new Error("reset"), 200], {}, 200, 2], [[404], {}, 404, 1], [[429], {}, 429, 1], [[502], {}, 502, 2], [[502], { method: "POST" }, 502, 1]]) {
    const { ask, asked } = of(...answers);
    assert.equal((await ask("https://ksf.surf/maps", init)).status, status);
    assert.equal(asked(), times);
  }
  const late = of(new Error("timeout"));
  await assert.rejects(late.ask("https://ksf.surf/maps", { signal: AbortSignal.abort() }), /timeout/);
  assert.equal(late.asked(), 1);
});

test("pages: the site's surf page without the site around it", async () => {
  const page = await pageFile("/replay/surf_surreal/s2");
  assert.match(page.body, /src="\/surf\.js"/);
  assert.match(page.body, /__app\/page\.css/);
  assert.doesNotMatch(page.body, /src="\/(?:music|site|nav|footer|heart|notice)\.js"|class="site-links"/);
  const analyzer = await pageFile("/replayanalyzer");
  assert.match(analyzer.body, /replay-analyzer\/js\/app\.js/);
  assert.doesNotMatch(analyzer.body, /music\.js/);
  assert.equal((await pageFile("/surf-3d.js")).type, "text/javascript; charset=utf-8");
  assert.equal(await pageFile("/music.js"), null);
  assert.equal(await pageFile("/../../package.json"), null);
  assert.equal(await pageFile("/%2e%2e/%2e%2e/package.json"), null);
  assert.equal(await pageFile("/music"), null);
  assert.match(appPage("<head></head>"), /page\.css/);
  assert.equal(await pageFile("/__app/main.js"), null);
  assert.match((await pageFile("/__app/links.js")).type, /javascript/);
  // (everything the page's own scripts load is there too: one that isn't stops all of them)
  for (const name of ["page.js", "following-page.js", "links.js"])
    for (const [, from] of String((await pageFile(`/__app/${name}`)).body).matchAll(/^import .* from "([^"]+)";$/gm)) assert.ok(await pageFile(new URL(from, `https://x/__app/${name}`).pathname), `${name} loads ${from}`);
  // the players followed: a page of its own, and the list on every page, whatever they're called
  const following = await pageFile("/surf", { search: "?following", following: [{ id: 5, alias: `"><b>$&'` }] });
  assert.match(following.body, /id="follow-form"/);
  assert.match(following.body, /data-following="\[\{&#34;id&#34;:5,&#34;alias&#34;:&#34;\\&#34;&#62;&#60;b&#62;\$&#38;'&#34;\}\]"/);
  assert.doesNotMatch((await pageFile("/surf")).body, /follow-form|data-following/);
  assert.match((await pageFile("/__app/following-page.js")).type, /javascript/);
  assert.equal(await pageFile("/__app/following.js"), null);
  // whose app it is, and which half of /surf
  assert.match((await pageFile("/surf", { me: { id: 7 } })).body, /<html data-app="7" data-part="momentum" lang/);
  assert.match((await pageFile("/surf", { me: { id: 60, owner: true }, search: "?ksf" })).body, /<html data-app="owner" data-part="mine" lang/);
});

test("pages: with nobody set, nothing offers \"mine\"", async () => {
  for (const p of ["/surf", "/replayanalyzer"]) {
    const texts = (html) => [...html.matchAll(/(?:placeholder|aria-label)="([^"]*)"|class="(?:surf-all|ra-tools)-note"[^>]*>([^<]*)/g)].map((m) => m[1] ?? m[2]).filter((t) => /\b(?:mine|for my)\b/.test(t));
    const nobody = (await pageFile(p)).body;
    assert.match(nobody, /data-app="nobody"/);
    assert.deepEqual(texts(nobody), [], p);
    assert.notDeepEqual(texts((await pageFile(p, { me: { id: 7 } })).body), [], p);
  }
});

test("steam: the playtest's folder counts too, and one that's really installed goes first", async () => {
  const steam = temp(), game = (name) => join(steam, "steamapps/common", name, "momentum");
  mkdirSync(game("Momentum Mod Playtest"), { recursive: true });
  assert.equal(await momentumReplays([steam]), join(game("Momentum Mod Playtest"), "replays"));
  mkdirSync(game("Momentum Mod"), { recursive: true });
  assert.equal(await momentumReplays([steam]), join(game("Momentum Mod"), "replays"));
  writeFileSync(join(game("Momentum Mod Playtest"), "gameinfo.txt"), "");
  assert.equal(await momentumReplays([steam]), join(game("Momentum Mod Playtest"), "replays"));
  mkdirSync(join(game("Momentum Mod Playtest"), "momtv"));
  assert.equal(await momentumReplays([steam]), join(game("Momentum Mod Playtest"), "momtv"));
  assert.equal(await replaysIn(game("Momentum Mod Playtest")), join(game("Momentum Mod Playtest"), "momtv"));
  mkdirSync(join(game("Momentum Mod Playtest"), "replays"));
  assert.equal(await momentumReplays([steam]), join(game("Momentum Mod Playtest"), "replays"));
});
test("maps: made on this computer and kept, never asked of the site", async () => {
  const files = new Files(temp()), q = new URLSearchParams({ map: "surf_test", bsp: "a".repeat(40), part: "sky", hq: "4" });
  let made = 0;
  const convert = async (want) => (made++, Buffer.from(`${want.name} ${want.part} ${want.hq}`));
  const path = await mapPart(q, { files, convert });
  assert.equal(readFileSync(path, "utf8"), "surf_test sky 4");
  assert.equal(await mapPart(q, { files, convert }), path);
  assert.equal(made, 1);
  const other = new URLSearchParams({ map: "surf_gone" });
  await assert.rejects(mapPart(other, { files, convert: async () => { throw new Error("Momentum doesn't have that map."); } }), { status: 404 });
  assert.doesNotMatch(readFileSync(new URL("../src/maps.js", import.meta.url), "utf8"), /fetch\(|SITE|ibemeowing/);
});
test("steam: Momentum's replays folder in another library", async () => {
  const steam = temp(), lib = temp();
  mkdirSync(join(steam, "steamapps"));
  mkdirSync(join(lib, "steamapps/common/Momentum Mod/momentum"), { recursive: true });
  assert.equal(await momentumReplays([steam]), null);
  writeFileSync(join(steam, "steamapps/libraryfolders.vdf"), `"libraryfolders"\n{\n\t"0"\n\t{\n\t\t"path"\t\t"${lib.replaceAll("\\", "\\\\")}"\n\t}\n}`);
  assert.equal(await momentumReplays([steam]), join(lib, "steamapps/common/Momentum Mod/momentum", "replays"));
  assert.deepEqual(libraries('"path"  "D:\\\\Games\\\\Steam"'), ["D:\\Games\\Steam"]);
  assert.ok(readFileSync(join(steam, "steamapps/libraryfolders.vdf")));
});

test("settings: a damaged file is no reason to lose my notes", () => {
  const file = join(temp(), "settings.json"), DAY = 86400000, quiet = console.error;
  let now = 1e12;
  const open = () => new Settings(file, { now: () => now }), notes = (text) => ({ surf_a: { text, at: 1 } });
  assert.equal(open().get("sidebar"), true); // (a first start)
  open().set({ notes: notes("one") });
  const s = open();
  s.set({ notes: notes("two") });
  console.error = () => {};
  try {
    writeFileSync(file, Buffer.alloc(300));
    assert.equal(open().get("notes").surf_a.text, "one", "as it was at the last start");
    // (open for days: the copy is made again)
    now += DAY + 1;
    s.set({ notes: notes("three") });
    writeFileSync(file, "{");
    const back = open();
    assert.equal(back.get("notes").surf_a.text, "three");
    back.set({ zoom: 1 });
    assert.deepEqual([open().get("notes").surf_a.text, open().get("zoom")], ["three", 1]);
    for (const f of [file, `${file}.old`]) writeFileSync(f, "");
    assert.deepEqual(open().get("notes"), {});
  } finally {
    console.error = quiet;
  }
});

test("files: replays and maps can go once they're closed, not the ones opened since, and not the pictures", async () => {
  const f = new Files(temp()), closed = Date.now() - 1000;
  for (const n of ["maps/a/x.bin", "maps/b/x.bin", "replays/c.mtv", "ksf/d.rec", "pictures/a-256.jpg", "replays/e.mtv.1234.part"]) utimesSync(await f.save(n, Buffer.alloc(10)), 1000, 1000);
  await f.find("maps/b/x.bin"); // (opened again)
  await new Promise((r) => setTimeout(r, 50));
  assert.equal(await f.forget(closed), 3);
  assert.deepEqual((await f.list()).map((x) => x.name).sort(), ["maps/b/x.bin", "pictures/a-256.jpg", "replays/e.mtv.1234.part"]);
  assert.deepEqual(["/replay/surf_a", "/replay/surf_a_wr", "/replayanalyzer", "/replay", "/surf", "/surf/maps"].map(isReplay), [true, true, true, false, false, false]);
});
