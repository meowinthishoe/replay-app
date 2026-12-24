// Who's around me on Momentum's leaderboards: a run to chase that's only a bit faster than mine (the practice list's other
// ghosts), and how close the next one is behind my top 10 places (/surf?at-risk). In the stats process (src/worker.js).
import { split } from "./best.js";

const API = "https://api.momentum-mod.org/v1/maps", TOP = 10;
const TRIES = 6; // runs above mine that are opened to find one that's faster on a part
const HASH = /\/runs\/([0-9a-f]{40})$/;
// is it a top 10 place? (e: a map as the site's code keeps it. A rank that isn't known is null, and null <= 10)
export const inTop = (e) => e?.rank >= 1 && e.rank <= TOP;
const board = (id, more) => `${API}/${id}/leaderboard?gamemode=1&trackType=0&trackNum=1&style=0&${more}`;
const nameOf = (e) => String(e?.user?.alias || "somebody").slice(0, 64);
const hashOf = (e) => HASH.exec(e?.downloadURL || "")?.[1] || (/^[0-9a-f]{40}$/.test(e?.replayHash || "") ? e.replayHash : null);
const placeName = (rank) => (rank === 1 ? "the wr" : `#${rank.toLocaleString("en-US")}`);

// which: "next" (the slowest run of the next group up, or the place above mine in the top 10), "near" (a run just above
// mine that's faster than `under` on this part of the map) → { hash, time, label, secs: its time on that part, or null }
// state(map): my pb there { rank, group } or null · group(map, "g3"): the site's own run for that group
export async function ahead({ map, key, under = null, which, me }, { get, replay, state, group }) {
  const mine = await state(map);
  if (!mine?.rank) throw new Error("your pb on this map isn't on momentum mod's leaderboard");
  if (mine.rank === 1) throw new Error("you have the record here: nobody is ahead of you");
  const secsIn = async (hash) => split(replay.parse(await replay.read(hash)), key);
  const made = (e, secs) => ({ hash: hashOf(e), time: e.time, label: `${placeName(e.rank)} ${nameOf(e)}`, secs });
  let id = null;
  const runs = async (take, skip) => {
    id ??= (await get(`${API}/${encodeURIComponent(map)}`)).id;
    return ((await get(board(id, `take=${take}&skip=${skip}`))).data || []).map((e, i) => ({ ...e, rank: e.rank ?? skip + i + 1 })).filter((e) => typeof e.time === "number" && hashOf(e));
  };
  if (which === "near") {
    const n = Math.min(TRIES, mine.rank - 1), above = (await runs(n, mine.rank - 1 - n)).filter((e) => (e.userID ?? e.user?.id) !== me).sort((a, b) => b.rank - a.rank);
    let best = null;
    for (const e of above) {
      const secs = await secsIn(hashOf(e)).catch(() => null);
      if (secs != null && (!best || secs < best.secs)) best = { ...made(e, secs) };
      if (secs != null && (under == null || secs < under - 5e-4)) return made(e, secs);
    }
    // (none of them is: the one that comes closest, and it says so)
    if (best) return { ...best, slower: true };
    throw new Error("the runs just ahead of you couldn't be opened, try again in a bit");
  }
  if (mine.rank <= TOP) {
    const [e] = await runs(1, mine.rank - 2);
    if (!e) throw new Error("the run ahead of you couldn't be opened, try again in a bit");
    return made(e, await secsIn(hashOf(e)).catch(() => null));
  }
  // (a small leaderboard hasn't every group: then the one above that)
  const at = /^g([1-6])$/.exec(mine.group || "")?.[1], from = at ? Number(at) - 1 : 6;
  for (let g = from; g >= 1; g--) {
    const d = await group(map, `g${g}`).catch(() => null), hash = HASH.exec(d?.replay || "")?.[1];
    if (hash) return { hash, time: d.seconds, label: `g${g} ${d.by || ""}`.trim(), secs: await secsIn(hash).catch(() => null) };
  }
  const [e] = await runs(1, TOP - 1);
  if (!e) throw new Error("there's no run to chase on this leaderboard");
  return { ...made(e, await secsIn(hashOf(e)).catch(() => null)), label: `top 10 ${nameOf(e)}` };
}

// my places in the top 10 on Momentum, and who is right behind. maps: [{ id, map, tier }] → { rows, failed }
// rows: [{ map, tier, rank, time, behind: { name, id, time, date } or null: nobody }]
export async function behindMe(maps, { get, me }) {
  let failed = 0;
  const rows = await Promise.all(maps.map(async ({ id, map, tier }) => {
    const d = await get(board(id, `take=${TOP + 1}`)).catch(() => null);
    if (!Array.isArray(d?.data)) return void failed++;
    const all = d.data.filter((e) => typeof e.time === "number"), i = all.findIndex((e) => (e.userID ?? e.user?.id) === me);
    // (not in the top 10 any more: that's gone already)
    if (i < 0 || i >= TOP) return;
    const e = all[i + 1];
    return { map, tier: tier ?? null, rank: all[i].rank ?? i + 1, time: all[i].time, behind: e ? { name: nameOf(e), id: e.userID ?? e.user?.id ?? null, time: e.time, date: Date.parse(e.createdAt) || null } : null };
  }));
  return { rows: rows.filter(Boolean), failed };
}
// the same on ksf, which only shows the top 10 itself. board: its answer for a map → a row like above. past: I'm 10th, so
// who's next isn't to be seen
export function behindOnKsf(d, tier) {
  const all = d?.rows || [], i = all.findIndex((r) => r.me);
  if (i < 0) return null;
  const e = all[i + 1];
  return { map: d.map, tier: tier ?? d.tier ?? null, rank: all[i].rank, time: all[i].time, behind: e ? { name: e.player || "somebody", id: null, time: e.time, date: e.date ?? null, file: e.file ?? null } : null, ...(!e && all[i].rank >= TOP && { past: true }) };
}
// the closest first, for how long the map is
export const byRisk = (rows) => [...rows].sort((a, b) => share(a) - share(b));
export const share = (r) => (r.behind ? (r.behind.time - r.time) / r.time : Infinity);
// my places in a group (rank, room: how many places are left in it), the ones that are gone first when people pass me: being
// passed is as likely as there are runs ahead of mine
export const byRoom = (rows) => [...rows].sort((a, b) => a.room / a.rank - b.room / b.rank || a.rank - b.rank);
