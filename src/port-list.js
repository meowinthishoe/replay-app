// The list Surfport finds a ksf map's file in. The mirror keeps one of ksf's maps only, but it's behind: a few maps ksf plays
// aren't in it, while the mirror has their files, and has them in the list of everything it has. Those are put in here.
// (that one has another version of a few maps than ksf, so it's only for what isn't in ksf's own list)
import { readFile } from "node:fs/promises";

const MIRROR = "https://main.fastdl.me";
export const LIST = `${MIRROR}/maps_ksfthings.html.csv`, ALL = `${MIRROR}/maps_index.html.csv`;
const nameIn = (line) => line.split(",")[0].toLowerCase(), linesOf = (text) => text.replace(/^\uFEFF/, "").split(/\r?\n/).filter(Boolean);

// list, more: two of its lists, as text · wanted: names, or null: everything in more → list with what it didn't have
export function withMore(list, more, wanted = null) {
  const lines = linesOf(list), had = new Set(lines.map(nameIn)), want = wanted && new Set(wanted);
  // (its columns could be others one day)
  if (linesOf(more)[0] !== lines[0]) return list;
  for (const line of linesOf(more).slice(1)) {
    const name = nameIn(line);
    if (had.has(name) || (want && !want.has(name))) continue;
    had.add(name);
    lines.push(line);
  }
  return `${lines.join("\n")}\n`;
}
const here = (path) => readFile(new URL(path, import.meta.url), "utf8");
// what comes with the app, with the ones that were missing when it was made
export const listHere = async () => withMore(await here("../site/public/port/ksf.csv"), await here("ksf-more.csv"));

// The zones Surfport puts on ksf's maps, with the ones it can't work out itself (more-zones.json, written like the site's
// zones.json: [1 start, 2 end or 3 stage, which stage (from 0: stage 2), 0 or the bonus, two corners]).
// surf_tormentor: its bonuses are triggers called "b2_kza_start", with who made it in the middle, and bonus 5's have no name.
// They're where ksf's timer starts and stops: checked with the three best replays of each bonus there
export const zonesHere = async () => ({ ...JSON.parse(await here("../site/public/port/zones.json")), ...JSON.parse(await here("more-zones.json")) });

// fetch(url, { signal }) · maps(): the names of ksf's maps now. The page waits 15 s for its list and takes the one that comes with
// the site's code after that, so this is done before then
export class PortList {
  #all = null; // the big list (2 MB), and when it was asked for
  constructor({ fetch, maps, now = Date.now, limit = 6000 }) {
    Object.assign(this, { fetch, maps, now, limit });
  }
  async #text(url) {
    const res = await this.fetch(url, { signal: AbortSignal.timeout(this.limit) });
    if (!res.ok) throw new Error(`the mirror answered ${res.status}`);
    return res.text();
  }
  async #index() {
    if (!this.#all || this.now() - this.#all.at > 3600000) this.#all = { at: this.now(), text: await this.#text(ALL) };
    return this.#all.text;
  }
  async get() {
    const soon = (p) => Promise.race([p, new Promise((_, no) => setTimeout(no, this.limit, new Error("it takes too long")))]);
    const [list, names] = await Promise.all([this.#text(LIST).catch(() => null), soon(this.maps()).catch(() => [])]);
    let out = list ? withMore(list, await here("ksf-more.csv")) : await listHere();
    const had = new Set(linesOf(out).map(nameIn)), missing = names.map((n) => n.toLowerCase()).filter((n) => !had.has(n));
    if (missing.length) out = await this.#index().then((all) => withMore(out, all, missing)).catch(() => out);
    return out;
  }
}
