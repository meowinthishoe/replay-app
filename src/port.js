// Surfport in the app: ksf maps for Momentum Mod (site/public/port, the page behind port.ibemeowing.xyz). The page does
// the work itself. Here: where Momentum's files come from, and putting a finished map into the game's own folder.
import { createReadStream, createWriteStream } from "node:fs";
import { mkdir, open, readFile, rename, rm, stat } from "node:fs/promises";
import { dirname, join } from "node:path";
import { Transform } from "node:stream";
import { pipeline } from "node:stream/promises";
import { crc32 } from "node:zlib";
import { sameAs } from "./ported.js";

// what the page asks its own address for (Momentum lets no page but its own read these) → where it really is, or null
export function portSource(path) {
  const map = /^\/port\/api\/maps\/(surf_[a-z0-9_-]{1,75})$/.exec(path), zones = /^\/port\/api\/maps\/(\d{1,9})\/zones$/.exec(path), file = /^\/port\/bsp\/([a-f0-9-]{36})\.bsp$/.exec(path);
  if (map) return `https://api.momentum-mod.org/v1/maps/${map[1]}?expand=info,currentVersion,leaderboards,credits`;
  if (zones) return `https://api.momentum-mod.org/v1/maps/${zones[1]}/zones`;
  return file ? `https://cdn.momentum-mod.org/maps/${file[1]}.bsp` : null;
}
// the headers of its answer the page needs. Momentum says how long to wait after too many requests in Retry-After-short
// / -long (its two limits), not in Retry-After
export function portHeaders(headers) {
  const kept = new Headers(), wait = Math.max(0, ...["retry-after", "retry-after-short", "retry-after-long"].map((h) => Number(headers.get(h)) || 0));
  // (what was unpacked on the way isn't as long as it says)
  for (const h of ["content-type", ...(headers.has("content-encoding") ? [] : ["content-length"])]) if (headers.has(h)) kept.set(h, headers.get(h));
  if (wait) kept.set("retry-after", String(wait));
  return kept;
}

// ── the finished ZIP: a map, and mostly its timer zones ──
const MAP = /^momentum\/maps\/(surf_[a-z0-9_-]{1,75})\.bsp$/, ZONES = /^momentum\/maps\/zones\/local\/(surf_[a-z0-9_-]{1,75})\.json$/;
// (the page packs nothing, so a file in it is a piece of it) → [{ name, map, zones, at, size, crc }]
export async function readPort(zip) {
  const file = await open(zip), files = [];
  const bad = () => new Error("the finished map couldn't be read");
  try {
    const head = Buffer.alloc(30), { size: end } = await file.stat();
    for (let at = 0; ; ) {
      const { bytesRead } = await file.read(head, 0, 30, at);
      if (bytesRead < 4 || head.readUInt32LE(0) !== 0x04034b50) break;
      if (bytesRead < 30 || head.readUInt16LE(8) !== 0) throw bad();
      const size = head.readUInt32LE(18), name = Buffer.alloc(head.readUInt16LE(26));
      await file.read(name, 0, name.length, at + 30);
      const map = MAP.exec(name)?.[1] || ZONES.exec(name)?.[1], start = at + 30 + name.length + head.readUInt16LE(28);
      if (!map || !size || start + size > end) throw bad();
      files.push({ name: String(name), map, zones: ZONES.test(name), at: start, size, crc: head.readUInt32LE(14) });
      at = start + size;
    }
  } finally {
    await file.close();
  }
  if (!files.some((f) => !f.zones) || new Set(files.map((f) => f.map)).size !== 1) throw bad();
  return files;
}
const piece = (zip, f) => createReadStream(zip, { start: f.at, end: f.at + f.size - 1 });
// (zones say when they were made, so the same ones made again are never the same file)
async function sameZones(zip, f, to) {
  const made = [];
  for await (const chunk of piece(zip, f)) made.push(chunk);
  return sameAs(Buffer.concat(made)) === sameAs(await readFile(to));
}
async function crcOf(stream) {
  let c = 0;
  for await (const chunk of stream) c = crc32(chunk, c);
  return c;
}

// The game's folder is the one called "momentum" inside Momentum Mod's. picked: that one, the one around it, or one in it
export async function gameFolder(picked) {
  const has = async (dir, name) => !!(await stat(join(dir, name)).catch(() => null));
  for (const dir of picked ? [picked, join(picked, "momentum"), dirname(picked)] : []) if ((await has(dir, "gameinfo.txt")) || (/[\\/]momentum[\\/]?$/i.test(dir) && ((await has(dir, "maps")) || (await has(dir, "replays"))))) return dir;
  return null;
}

// Puts it into the game (its folder is `game`). replace({ map, zones }): asked when there's something else under the same
// name already → whether to go ahead → { map, zones, there: nothing was new }, or null: they'd rather keep theirs
export async function putPort(zip, game, { replace = async () => false } = {}) {
  const files = await readPort(zip), todo = [];
  const other = { map: false, zones: false };
  for (const f of files) {
    const to = join(game, ...f.name.split("/").slice(1)), was = await stat(to).catch(() => null);
    if (was && was.size === f.size && (await crcOf(createReadStream(to))) === f.crc) continue;
    if (was && f.zones && (await sameZones(zip, f, to))) continue;
    if (was) other[f.zones ? "zones" : "map"] = true;
    todo.push({ ...f, to, was: !!was });
  }
  const { map } = files[0], done = { map, zones: files.some((f) => f.zones), there: !todo.length };
  if ((other.map || other.zones) && !(await replace({ name: map, ...other }))) return null;
  const moved = [];
  try {
    // (all of it next to where it goes first, so the game never sees half a map)
    for (const f of todo) {
      await mkdir(dirname(f.to), { recursive: true });
      let c = 0;
      const count = new Transform({ transform: (chunk, _e, next) => ((c = crc32(chunk, c)), next(null, chunk)) });
      await pipeline(piece(zip, f), count, createWriteStream(`${f.to}.part`));
      if (c !== f.crc) throw new Error("the finished map couldn't be read");
    }
    // zones someone made themselves can't be downloaded again: the old ones stay, next to the new
    for (const f of todo) if (f.was && f.zones) (await rename(f.to, `${f.to}.old`), moved.push(f));
    for (const f of todo) await rename(`${f.to}.part`, f.to);
  } catch (err) {
    // (the map couldn't be replaced, mostly because it's being played: its old zones go back)
    for (const f of moved) await rename(`${f.to}.old`, f.to).catch(() => {});
    for (const f of todo) await rm(`${f.to}.part`, { force: true }).catch(() => {});
    if (["EBUSY", "EPERM", "EACCES"].includes(err.code)) throw new Error("windows won't let it be replaced. leave that map in the game first, then try again");
    if (err.code === "ENOSPC") throw new Error("the disk is full");
    throw err;
  }
  return done;
}
