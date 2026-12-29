// The app's settings, in one JSON file
import { copyFileSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";

export const DEFAULTS = {
  me: null, // whose stats are "mine": { id, alias, avatar, steam }, or null: nobody said who they are
  seen: null, // the version whose changes were shown last (src/news.js)
  asked: false, // the first start's question was answered or skipped
  keepGB: 5, // how much of the disk replays and maps may use
  keepFiles: true, // off: they're deleted when the replay is closed
  replaysFolder: null, // Momentum Mod's replays folder, when it isn't found by itself
  sidebar: true,
  nav: { pinned: [], hidden: [] }, // the sidebar's pages (src/sidebar.js)
  visit: null, // when I was last here: { since: the visit before this one, last } (src/since.js)
  startSince: true, // another visit starts with what happened since
  zoom: 0,
  window: null, // { x, y, width, height, maximized }
  following: null, // players followed: [{ id, steam, name, avatar, seen }] (src/following.js), or null: not asked the page yet
  tray: true, // closing the window leaves the app next to the clock, for the notifications
  trayTold: false, // that was said, the first time
  alerts: {}, // which notifications are off: { people, friends, places, records, goals, maps, ports, runs: false } (src/alerts.js; runs: src/main.js)
  serverTiers: [], // ksf's servers: tell about maps I haven't finished in these tiers
  serverMaps: [], // and about these whenever they're on
  told: {}, // what the notifications were about already
  goals: null, // my goals as the page has them: { who, sys, list }
  tonight: null, // tonight's list: { at, items } (src/tonight-page.js)
  practice: [], // stages to get better at (src/practice.js)
  lists: [], // my own lists of maps: [{ id, name, game, alert, records, maps }] (src/lists.js)
  ported: {}, // the maps put into Momentum Mod: { map: { at, zones, by, alt, made } } (src/ported.js)
  portedNews: null, // the ones with a newer version: { at: when it was looked, maps, told }
  watch: [], // maps to tell about when there's a new record (src/lists.js)
  moments: [], // notes at a moment of a replay: [{ id, map, replay, t, text, at, run }] (src/moments.js)
  notes: {}, // my notes on maps: { map: { text, at } } (src/mine.js)
  screen: null, // the second screen: { x, y, width, height, top: over other windows }
  screenGame: "auto", // which game it's about: "auto" (the one being played), "momentum" or "ksf" (src/ksf-now.js)
  screenKey: null, // the keys that show and hide it from inside a game, as Electron writes them ("Ctrl+Shift+S")
  discord: false, // the ksf map I'm on is on my Discord profile (src/discord.js)
  discordShows: ["tier", "pb", "group", "time"], // what's said there about it (its PARTS)
  overlay: false, // it's also at an address on this computer, for OBS (src/overlay.js)
  obs: null, // how it looks there (src/obs.js), or null: as it comes
  quiet: { on: false, from: "23:00", to: "08:00", game: false }, // when notifications are kept back (src/quiet.js), game: while one is open
  keepNotices: 200, // how many notifications are kept: one of src/notices.js KEEPS
  streak: { on: false, at: "20:00" }, // say so when my days in a row are about to end (src/alerts.js)
  dayZone: "UTC", // where a new day starts for the map of the day: one of src/day.js ZONES
  autoBackup: true, // a backup by itself once a week (src/backup.js)
  statsBackup: "week", // my stats from before 1.0 by themselves: "week", "month" or "off" (src/before.js)
  reports: false, // problems are sent to the site's owner by themselves (src/reports.js), or only with the button
  reported: null, // which were today: { day, what }
  tags: {}, // what I think of maps: { map: { stars: 1 to 5 or 0, tags } } (src/mine.js)
  recent: [], // replays watched: [{ path, map, about, at }], newest first
};
const DAY = 86400000;
export class Settings {
  constructor(file, { now = Date.now } = {}) {
    Object.assign(this, { file, now, copied: 0, data: { ...DEFAULTS } });
    try {
      this.#read(file);
      this.#copy();
    } catch (err) {
      if (err.code === "ENOENT") return; // (the first start)
      // (damaged, like after the power went out: my notes, lists and goals are nowhere else, so there's a copy)
      console.error("couldn't read the settings, trying the copy:", err.message);
      try {
        this.#read(`${file}.old`);
      } catch {}
    }
  }
  #read(file) {
    const saved = JSON.parse(readFileSync(file, "utf8")), data = {};
    for (const k of Object.keys(DEFAULTS)) if (saved[k] !== undefined) data[k] = saved[k];
    Object.assign(this.data, data);
  }
  // the file as it is, which could be read: at every start, and once a day
  #copy() {
    this.copied = this.now();
    try {
      copyFileSync(this.file, `${this.file}.old`);
    } catch {}
  }
  get(key) {
    return this.data[key];
  }
  set(changes) {
    Object.assign(this.data, changes);
    try {
      mkdirSync(dirname(this.file), { recursive: true });
      writeFileSync(`${this.file}.part`, JSON.stringify(this.data, null, 2));
      renameSync(`${this.file}.part`, this.file);
      if (this.now() - this.copied > DAY) this.#copy();
    } catch (err) {
      console.error("couldn't save the settings:", err.message);
    }
  }
}
// a replay watched just now goes to the top, once
export const withRecent = (list, item, max = 40) => [item, ...list.filter((r) => r.path !== item.path)].slice(0, max);
