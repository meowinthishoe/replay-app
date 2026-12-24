import { test } from "node:test";
import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import { Updates } from "../src/updates.js";

const rig = (check) => {
  const u = Object.assign(new EventEmitter(), { looked: 0, checkForUpdates: () => (u.looked++, check(u)), quitAndInstall: (...a) => (u.restarted = a) });
  const seen = [], up = new Updates({ updater: u, changed: () => seen.push(up.state.step) });
  return { u, up, seen };
};

test("updates: found, downloaded, and put in with a restart", async () => {
  const { u, up, seen } = rig(async (u) => u.emit("update-available", { version: "9.0.0" }));
  up.restart();
  assert.equal(u.restarted, undefined); // (nothing to put in yet)
  await up.look();
  assert.deepEqual(up.state, { on: true, step: "loading", version: "9.0.0", percent: 0 });
  u.emit("download-progress", { percent: 41.7 });
  u.emit("download-progress", { percent: 41.9 });
  assert.equal(up.state.percent, 41);
  assert.equal(seen.length, 3);
  up.look();
  assert.equal(u.looked, 1); // (not again while it's downloading)
  u.emit("update-downloaded", { version: "9.0.0" });
  assert.equal(up.state.step, "ready");
  up.restart();
  assert.deepEqual(u.restarted, [true, true]);
});

test("updates: no connection is said, and the next look tries again", async () => {
  const { u, up } = rig(async (u) => (u.emit("error", new Error("net::ERR_INTERNET_DISCONNECTED")), Promise.reject(new Error("net"))));
  const say = console.error;
  console.error = () => {};
  await up.look();
  console.error = say;
  assert.equal(up.state.step, "failed");
  up.look();
  assert.equal(u.looked, 2);
});

test("updates: a release without its files yet is one being made, looked for again soon but not forever", async () => {
  const missing = Object.assign(new Error("Cannot find latest.yml"), { code: "ERR_UPDATER_CHANNEL_FILE_NOT_FOUND" });
  const { u, up } = rig(async (u) => (u.looked === 3 ? u.emit("update-available", { version: "9.0.0" }) : (u.emit("error", missing), Promise.reject(missing))));
  const say = console.error, wait = (ms) => new Promise((r) => setTimeout(r, ms));
  console.error = () => {};
  up.again = 1;
  await up.look();
  assert.equal(up.state.step, "making");
  await wait(60);
  assert.deepEqual([u.looked, up.state.step], [3, "loading"]);
  // files that never come
  up.state.step = "";
  await up.look();
  await wait(200);
  console.error = say;
  assert.deepEqual([u.looked, up.state.step], [3 + 13, "making"]);
});

test("updates: every time the window opens it looks, also after there was nothing new", async () => {
  const { u, up } = rig(async (u) => u.emit("update-not-available"));
  const wait = () => new Promise((r) => setTimeout(r, 20));
  up.opened(1);
  up.opened(1); // (opened twice in a moment: one look)
  await wait();
  assert.equal(u.looked, 1);
  assert.equal(up.state.step, "newest");
  up.opened(1);
  await wait();
  assert.equal(u.looked, 2);
});

test("updates: an app that wasn't installed doesn't look for any", () => {
  const up = new Updates({ updater: null });
  up.start();
  up.opened();
  up.look();
  up.restart();
  assert.equal(up.state.on, false);
});
