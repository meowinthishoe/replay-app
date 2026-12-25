// When notifications are kept back: at the hours picked in the settings, and while a game is open. They're on the
// notifications page instead (src/notices.js).
import { readFile, readdir } from "node:fs/promises";
import { basename, dirname, join } from "node:path";
import { ask } from "./playing.js";

export const TIME = /^(?:[01]\d|2[0-3]):[0-5]\d$/;
const mins = (t) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3));
// from, to: "23:00" (the end can be the next morning. The same twice: all day)
export function isQuiet({ on = false, from, to } = {}, now = new Date()) {
  if (!on || !TIME.test(from) || !TIME.test(to)) return false;
  const at = now.getHours() * 60 + now.getMinutes(), a = mins(from), b = mins(to);
  return a < b ? at >= a && at < b : at >= a || at < b;
}

const GAMES = ["240", "1802710"]; // Counter-Strike: Source, which ksf is on, and momentum mod's playtest
// what Steam calls Momentum Mod by number, from its own list of what's installed (game: its "momentum" folder)
export async function numberOf(game) {
  if (!game) return null;
  const name = basename(dirname(game)), apps = join(dirname(game), "../..");
  for (const f of await readdir(apps).catch(() => [])) {
    const id = /^appmanifest_(\d+)\.acf$/.exec(f)?.[1];
    if (id && /"installdir"\s+"([^"]+)"/.exec(await readFile(join(apps, f), "utf8").catch(() => ""))?.[1] === name) return id;
  }
  return null;
}
// is one of the two games open? Steam writes down which one it runs → true, false, or null: can't tell
export async function gameOpen({ game = null, platform = process.platform, env = process.env, run = ask } = {}) {
  if (platform !== "win32") return null;
  const said = await run(join(env.SystemRoot || "C:\\Windows", "System32", "reg.exe"), ["query", "HKCU\\Software\\Valve\\Steam", "/v", "RunningAppID"]).catch(() => ""), id = /\bRunningAppID\s+REG_DWORD\s+0x([0-9a-f]+)/i.exec(said)?.[1];
  if (!id) return null;
  const now = String(parseInt(id, 16));
  return now !== "0" && (GAMES.includes(now) || now === (await numberOf(game)));
}
