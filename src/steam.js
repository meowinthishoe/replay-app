// Where Momentum Mod is on this computer, so "save it for the game" can put a replay straight into its replays folder
// and a ported map into its maps (a website can only download them). null when the game isn't installed.
import { readFile, stat } from "node:fs/promises";
import { homedir } from "node:os";
import { join } from "node:path";

export function steamFolders(platform = process.platform, env = process.env, home = homedir()) {
  if (platform === "win32") return [env["ProgramFiles(x86)"], env.ProgramFiles, "C:\\Program Files (x86)"].filter(Boolean).map((d) => join(d, "Steam"));
  if (platform === "darwin") return [join(home, "Library/Application Support/Steam")];
  return [".steam/steam", ".local/share/Steam", ".var/app/com.valvesoftware.Steam/.local/share/Steam", "snap/steam/common/.local/share/Steam"].map((d) => join(home, d));
}
// the library folders in Steam's libraryfolders.vdf
export const libraries = (vdf) => [...String(vdf).matchAll(/"path"\s+"((?:[^"\\]|\\.)*)"/g)].map((m) => m[1].replace(/\\(.)/g, "$1"));

// what Steam calls its folder: the game's own, and the playtest's
const GAMES = ["Momentum Mod", "Momentum Mod Playtest"];

const is = (path) => stat(path).catch(() => null);
// where a game keeps its replays (game: its "momentum" folder): newer versions in "momtv", older ones in "replays"
export async function replaysIn(game) {
  for (const name of ["replays", "momtv"]) if ((await is(join(game, name)))?.isDirectory()) return join(game, name);
  return join(game, "replays");
}

export async function momentumReplays(steams = steamFolders()) {
  const there = [];
  for (const steam of steams) {
    const listed = libraries(await readFile(join(steam, "steamapps/libraryfolders.vdf"), "utf8").catch(() => ""));
    for (const lib of new Set([steam, ...listed])) {
      for (const name of GAMES) {
        const game = join(lib, "steamapps/common", name, "momentum");
        if ((await is(game))?.isDirectory()) there.push(game);
      }
    }
  }
  // (an uninstalled one can leave its maps and replays behind: one that's really there goes first)
  let game = there[0];
  for (const g of there) if (await is(join(g, "gameinfo.txt"))) { game = g; break; }
  return game ? replaysIn(game) : null;
}
