// The app's settings, in one JSON file
import { mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";

export const DEFAULTS = {
  me: null, // whose stats are "mine": { id, alias, avatar, steam }, or null: nobody said who they are
  seen: null, // the version whose changes were shown last (src/news.js)
  asked: false, // the first start's question was answered or skipped
  keepGB: 5, // how much of the disk replays and maps may use
  replaysFolder: null, // Momentum Mod's replays folder, when it isn't found by itself
  sidebar: true,
  zoom: 0,
  window: null, // { x, y, width, height, maximized }
  following: null, // players followed: [{ id, steam, name, avatar, seen }] (src/following.js), or null: not asked the page yet
  recent: [], // replays watched: [{ path, map, about, at }], newest first
};
export class Settings {
  constructor(file) {
    this.file = file;
    this.data = { ...DEFAULTS };
    try {
      const saved = JSON.parse(readFileSync(file, "utf8"));
      for (const k of Object.keys(DEFAULTS)) if (saved[k] !== undefined) this.data[k] = saved[k];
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
    } catch (err) {
      console.error("couldn't save the settings:", err.message);
    }
  }
}
// a replay watched just now goes to the top, once
export const withRecent = (list, item, max = 40) => [item, ...list.filter((r) => r.path !== item.path)].slice(0, max);
