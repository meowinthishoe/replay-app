// While I'm playing: the second screen's keys, the ksf map on my Discord profile, and how fast I leave the start.
import assert from "node:assert/strict";
import { mkdtempSync, rmSync, readFileSync, writeFileSync, utimesSync } from "node:fs";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { parseReplay } from "../site/public/surf-mtv.js";
import { APP, Discord, PARTS, activityOf, pack, pipes } from "../src/discord.js";
import { isKeys, keysOf } from "../src/hotkey.js";
import { KsfNow } from "../src/ksf-now.js";
import { Library } from "../src/library.js";
import { playing } from "../src/playing.js";
import { recordStart, startOf, startSpeeds } from "../src/speed.js";
import { flat } from "./replays.mjs";

const press = (code, mods = "") => keysOf({ code, ctrlKey: /c/.test(mods), altKey: /a/.test(mods), shiftKey: /s/.test(mods), metaKey: /m/.test(mods) });
test("keys for the second screen: an F key on its own, a letter only with ctrl or alt", () => {
  assert.deepEqual([press("F8"), press("KeyS", "cs"), press("Digit1", "a"), press("Insert"), press("Numpad5"), press("NumpadAdd"), press("F13", "s"), press("ArrowUp", "ca")], ["F8", "Ctrl+Shift+S", "Alt+1", "Insert", "num5", "numadd", "Shift+F13", "Ctrl+Alt+Up"]);
  assert.deepEqual([press("ControlLeft", "c"), press("ShiftRight", "s"), press("AltLeft", "a")], [null, null, null]);
  for (const [code, mods] of [["KeyW"], ["KeyW", "s"], ["Space"], ["Digit2"], ["ArrowUp"]]) assert.match(press(code, mods).error, /hold ctrl/);
  assert.match(press("IntlBackslash", "c").error, /can't be used/);
  for (const bad of [null, "", "Ctrl", "Ctrl+Ctrl+S", "W", "F25", "Ctrl+", "Ctrl+<b>", {}]) assert.equal(isKeys(bad), false, String(bad));
});

// a stand-in for Discord
async function discord(answer) {
  const dir = mkdtempSync(join(tmpdir(), "surf-dc-")), path = process.platform === "win32" ? `\\\\?\\pipe\\surf-test-${process.pid}-${Math.random()}` : join(dir, "discord-ipc-0"), got = [], socks = [];
  const server = createServer((s) => {
    socks.push(s);
    let buf = Buffer.alloc(0);
    s.on("error", () => {});
    s.on("data", (d) => {
      buf = Buffer.concat([buf, d]);
      while (buf.length >= 8 && buf.length >= 8 + buf.readInt32LE(4)) {
        const op = buf.readInt32LE(0), body = JSON.parse(buf.toString("utf8", 8, 8 + buf.readInt32LE(4)));
        buf = buf.subarray(8 + buf.readInt32LE(4));
        got.push([op, body]);
        if (op === 0) answer(s, body);
      }
    });
  });
  await new Promise((r) => server.listen(path, r));
  return { path, got, socks, close: () => (socks.forEach((s) => s.destroy()), server.close(), rmSync(dir, { recursive: true, force: true })) };
}
const ID = "123456789012345678", wait = () => new Promise((r) => setTimeout(r, 40));
test("discord: says hello, then where I am, once each time it's different", async () => {
  // (the answer in two pieces)
  const at = await discord((s) => {
    const b = pack(1, { cmd: "DISPATCH", evt: "READY" });
    s.write(b.subarray(0, 5));
    setTimeout(() => s.write(b.subarray(5)), 10);
  });
  const d = new Discord({ paths: [join(tmpdir(), "nobody-here"), at.path], pid: 5 }), on = activityOf({ map: "surf_a", tier: 3, server: "EU", since: 1000, known: true, pb: { time: 62.5, label: "g2" } });
  try {
    assert.deepEqual(on, { details: "surf_a", state: "tier 3 · pb 1:02.500 (g2)", assets: { large_image: "ksf", large_text: "ksf EU" }, timestamps: { start: 1000 } });
    assert.deepEqual([await d.there(), await new Discord({ paths: [join(tmpdir(), "nobody-here")] }).there()], [true, false]);
    assert.equal(await d.show(ID, null), false);
    assert.equal(at.got.length, 0); // (nothing to say: it isn't even opened)
    assert.equal(await d.show(ID, on), true);
    assert.equal(await d.show(ID, { ...on }), true);
    assert.equal(await d.show(ID, null), true);
    await wait();
    assert.deepEqual(at.got.map(([op, x]) => [op, x.client_id || x.args]), [[0, ID], [1, { pid: 5, activity: on }], [1, { pid: 5, activity: null }]]);
    at.socks.at(-1).write(pack(3, { hi: 1 }));
    await wait();
    assert.deepEqual(at.got.at(-1), [4, { hi: 1 }]);
    // (closed and opened again: it's told again)
    at.socks.at(-1).destroy();
    await wait();
    assert.equal(await d.show(ID, on), true);
    await wait();
    assert.deepEqual(at.got.at(-1)[1].args.activity, on);
  } finally {
    d.stop();
    at.close();
  }
});
test("discord: not open, or an application it doesn't know", async () => {
  assert.equal(await new Discord({ paths: [join(tmpdir(), "nobody-here")] }).show(ID, { details: "x" }), false);
  const at = await discord((s) => s.write(pack(2, { code: 4000, message: "Invalid Client ID" })));
  try {
    await assert.rejects(new Discord({ paths: [at.path] }).show(ID, { details: "x" }), /doesn't know that application/);
  } finally {
    at.close();
  }
  assert.match(APP, /^\d{17,20}$/);
  assert.equal(pipes("win32")[0], "\\\\?\\pipe\\discord-ipc-0");
  assert.ok(pipes("linux", { XDG_RUNTIME_DIR: "/run/user/1" }).includes(join("/run/user/1", "discord-ipc-0")));
  const of = (more) => activityOf({ map: "surf_a", tier: 1, server: "EU", known: true, pb: null, ...more }).state;
  assert.deepEqual([activityOf(null), of(), of({ known: false }), of({ tier: null, known: false }), of({ pb: { time: 62.5, label: "no group" } })], [null, "tier 1 · not finished yet", "tier 1", "on ksf", "tier 1 · pb 1:02.500"]);
  const on = { map: "surf_a", tier: 1, server: "EU", since: 5, known: true, pb: { time: 62.5, label: "g2", vsWr: 2.5 }, kind: "4 stages", players: 12, rank: 1234, minutes: 12 }, only = (...shows) => activityOf(on, null, shows).state;
  assert.deepEqual([only("tier", "pb", "group"), only("pb", "group"), only("tier", "group"), only("tier", "pb"), only("wr"), only()], ["tier 1 · pb 1:02.500 (g2)", "pb 1:02.500 (g2)", "tier 1 · g2", "tier 1 · pb 1:02.500", "+2.500 on the wr", "on ksf"]);
  assert.equal(only(...PARTS), "tier 1 · 4 stages · pb 1:02.500 (g2) · +2.500 on the wr · #1,234 on ksf · 12 players · EU · 12 min in the lobby");
  assert.deepEqual([0, 1, 59, 60, 125].map((minutes) => activityOf({ ...on, minutes }, null, ["lobby"]).state), ["just joined", "1 min in the lobby", "59 min in the lobby", "1 h in the lobby", "2 h 5 min in the lobby"]);
  assert.equal(activityOf({ ...on, pb: null }, null, ["tier", "wr"]).state, "tier 1"); // (nor that I haven't finished it)
  assert.deepEqual([activityOf(on, null, ["time", "link"]).timestamps, activityOf(on, null, ["time", "link"]).buttons[0].url, activityOf(on, null, []).timestamps, activityOf(on, null, []).buttons], [{ start: 5 }, "https://ksf.surf/maps/surf_a", undefined, undefined]);
  assert.deepEqual(activityOf({ map: "surf_a", tier: 1, server: "EU", known: true, pb: null }, "https://ksf.surf/images/surf_a.jpg").assets, { large_image: "https://ksf.surf/images/surf_a.jpg", large_text: "ksf EU", small_image: "ksf", small_text: "ksf.surf" });
});
test("discord: my times on ksf are only asked for while I'm on one of its servers", async () => {
  const server = (map, who = "", ip = "1.2.3.4") => `{"serverID":1,"name":"EU","ip":"${ip}","port":27015,"map":"${map}","isLinear":false,"tier":2,"cp_count":3,"b_count":1,"time_left":600,"updated":${w.now / 1000 - 40},"playerCount":1,"private":false,"players":[${who && `{"player_id":1,"steamid":"${who}","playername":"x","timeconnected":25,"zone":1}`}]}`;
  const w = { now: 1.8e12, page: "", times: 0, told: 0 }, k = new KsfNow({ changed: () => w.told++, settings: { get: () => ({ steam: "76561197960265733" }) }, now: () => w.now, connect: async () => w.page, times: async () => (w.times++, { maps: [{ map: "surf_a", time: "1:00.500", label: "g4", date: 5 }], zones: {} }) });
  const see = async (ms) => ((w.now += ms), k.here(), await wait(), k.here(), await wait(), k.here());
  w.page = server("surf_a");
  assert.deepEqual([await see(0), w.times], [null, 0]);
  // (joined: found the next time, half a minute later, with how long I've been there. The list was 40 seconds old)
  w.page = server("surf_a", "STEAM_0:1:2");
  const joined = w.now - 65000, on = await see(31000);
  assert.deepEqual([on.map, on.tier, on.known, on.pb.time, on.since], ["surf_a", 2, true, 60.5, joined]);
  assert.equal(on.minutes, 1);
  assert.equal(w.told, 3); // (it said so each time something was answered)
  // (the same server: that stays, on its next map too. On another server it starts again)
  assert.equal((await see(61000)).since, joined);
  w.page = server("surf_b", "STEAM_0:1:2");
  const next = await see(61000);
  assert.deepEqual([next.map, next.pb, next.since], ["surf_b", null, joined]);
  w.page = server("surf_b", "STEAM_0:1:2", "1.2.3.5");
  assert.equal((await see(61000)).since, w.now - 61000 - 65000);
});
test("discord: is the game open? Steam says, or the programs that are open", async () => {
  const none = "ERROR: The system was unable to find the specified registry key or value.", reg = (n) => `\r\nHKEY_CURRENT_USER\\Software\\Valve\\Steam\\Apps\\240\r\n    Running    REG_DWORD    0x${n}\r\n\r\n`, list = (...names) => names.map((n) => `"${n}","1234","Console","1","99,999 K"\r\n`).join("");
  const of = (steam, programs, platform = "win32") => playing({ platform, env: {}, run: async (file) => (/reg\.exe$/.test(file) ? steam : programs) ?? Promise.reject(new Error(none)) });
  assert.equal(await of(reg(1), null), true);
  assert.equal(await of(reg(0), list("System", "steam.exe", "explorer.exe")), false);
  assert.equal(await of(null, list("steam.exe", "cstrike.exe.bak.exe")), false);
  for (const exe of ["cstrike_win64.exe", "cstrike.exe", "hl2.exe"]) assert.equal(await of(reg(0), list("steam.exe", exe)), true, exe);
  // (can't tell)
  assert.deepEqual([await of(null, null), await of(reg(0), "INFO: no tasks"), await of(reg(0), list("steam.exe"), "darwin")], [null, null, null]);
});
test("on windows itself, that's asked for real", { skip: process.platform !== "win32" }, async () => assert.equal(await playing(), false));

test("my starts: from what the game writes in the replay, usual, best and in my pb", () => {
  const run = (map, speed, time, date, more) => ({ id: `${date}`, map, time, date, mine: true, track: "main", style: 0, points: [{ speed }], ...more });
  const runs = [run("surf_a", 300.4, 50, 1), run("surf_a", 250, 48, 2), run("surf_a", 280, 60, 3), run("surf_b", 340, 60, 9), run("surf_c", null, 60, 9), run("surf_a", 999, 40, 4, { mine: false }), run("surf_a", 999, 40, 4, { track: "s1" })];
  assert.deepEqual(startSpeeds(runs), [
    { map: "surf_b", runs: 1, last: 9, usual: 340, best: 340, pb: { id: "9", time: 60, speed: 340 } },
    { map: "surf_a", runs: 3, last: 3, usual: 280, best: 300, pb: { id: "2", time: 48, speed: 250 } },
  ]);
  assert.equal(startOf({ points: [] }), null);
});
test("the record's start: only the first part of its replay is downloaded, more when that isn't enough", async () => {
  const file = flat({ secs: [2, 3], speed: 345 }), asked = [], hash = "a".repeat(40);
  const io = { parse: parseReplay, get: async () => ({ data: [{ time: 5, userID: 9, user: { alias: "bob" }, downloadURL: `https://cdn.momentum-mod.org/runs/${hash}` }] }), fetch: async (url, { headers }) => (asked.push(headers.range), new Response(file.subarray(0, Number(headers.range.split("-")[1]) + 1), { status: 206 })) };
  assert.deepEqual(await recordStart(4, io), { hash, time: 5, by: "bob", user: 9, speed: 345 });
  assert.deepEqual(asked, ["bytes=0-65535"]);
  assert.equal(await recordStart(4, { ...io, get: async () => ({ data: [] }) }), null);
});
test("the library: replays read by an older version are read again for their speed, and aren't new runs", async () => {
  const dir = mkdtempSync(join(tmpdir(), "surf-lib-")), path = join(dir, "a.mtv"), kept = join(dir, "library.json");
  try {
    writeFileSync(path, flat({ secs: [2, 3], speed: 345 }));
    utimesSync(path, new Date(Date.now() - 60000), new Date(Date.now() - 60000));
    const make = () => new Library({ file: kept, folder: async () => dir, me: () => "76561197960265733", ran: () => assert.fail("it isn't new") }), l = make();
    await l.scan();
    l.stop();
    const old = JSON.parse(readFileSync(kept, "utf8"));
    for (const [, k] of old) for (const p of k.run.points) delete p.speed;
    writeFileSync(kept, JSON.stringify(old));
    const again = make();
    assert.equal(startOf(again.runs[0]), null);
    await again.scan();
    again.stop();
    assert.equal(startOf(again.runs[0]), 345);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
