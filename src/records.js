// How a map's world record on Momentum Mod came down. It says nowhere what the record used to be, but it keeps every run
// there ever was: a run was the record when nobody had been faster before it.
const API = "https://api.momentum-mod.org/v1", PAGE = 100, PAGES = 5, ASKED = 50; // (ASKED: players in one question)
const TRACK = "gamemode=1&trackType=0&trackNum=1&style=0", CLOSE = 0.0015;

// runs: [{ time, date, user }] · from: earlier ones don't count · ok(run): whether it's one that still stands
// → the ones that were the record, newest first
export function recordsOf(runs, { from = 0, ok = () => true } = {}) {
  let earliest = Infinity;
  const out = [];
  for (const r of [...runs].sort((a, b) => a.time - b.time || a.date - b.date)) {
    if (r.date < from || r.date >= earliest || !ok(r)) continue;
    earliest = r.date;
    out.push(r);
  }
  return out;
}

// get(address): an answer of Momentum's · me: my ID there
// → { map, records: [{ time, date, user, name }], newest first, mine: my time or null, whole: nothing's missing at the start }
export async function readRecords({ map, me = null, get }) {
  const m = await get(`${API}/maps/${encodeURIComponent(map)}?expand=submission`);
  // (runs from before a map was approved were on its beta leaderboard, which was cleared then)
  const from = m.status === 0 ? Math.max(0, ...(m.submission?.dates || []).filter((d) => d?.status === 0).map((d) => Date.parse(d.date) || 0)) : 0;
  const page = (i) => get(`${API}/runs?mapID=${m.id}&${TRACK}&orderBy=time&order=asc&take=${PAGE}&skip=${i * PAGE}`);
  const first = await page(0), total = first.totalCount || 0;
  const rest = await Promise.all(Array.from({ length: Math.max(0, Math.min(PAGES, Math.ceil(total / PAGE)) - 1) }, (_, i) => page(i + 1)));
  const runs = [first, ...rest].flatMap((d) => d.data || []).map((r) => ({ time: r.time, date: Date.parse(r.createdAt), user: r.userID }));
  // a run that was taken away (cheated, usually) is still there, but its player's place on the leaderboard isn't, or it's
  // a slower one: that goes for everybody who'd have had the record
  const players = new Map(), stands = (r) => !players.has(r.user) || (players.get(r.user) != null && r.time > players.get(r.user).time - CLOSE);
  const ask = async (ids) => {
    const d = await get(`${API}/maps/${m.id}/leaderboard?${TRACK}&take=100&userIDs=${ids.join(",")}`);
    for (const id of ids) players.set(id, null);
    for (const e of d.data || []) players.set(e.userID ?? e.user?.id, { time: e.time, name: String(e.user?.alias || "").slice(0, 64) || `player ${e.userID}` });
  };
  // (nearly always some of them don't stand, and the ones behind them would be another question: they're in the same one)
  const behind = (ids) => {
    for (;;) {
      const next = recordsOf(runs, { from, ok: (r) => stands(r) && !ids.has(r.user) }).map((r) => r.user).filter((id) => !players.has(id));
      if (!next.length || ids.size >= ASKED) return [...ids].slice(0, ASKED);
      for (const id of next) ids.add(id);
    }
  };
  let records = [];
  for (;;) {
    records = recordsOf(runs, { from, ok: stands });
    const unknown = [...(me != null ? [me] : []), ...records.map((r) => r.user)].filter((id) => !players.has(id));
    if (!unknown.length) break;
    await ask(behind(new Set(unknown)));
  }
  return { map: m.name, records: records.map((r) => ({ ...r, name: players.get(r.user)?.name || `player ${r.user}` })), mine: players.get(me)?.time ?? null, whole: total <= PAGES * PAGE };
}

const NEWS = 20; // new maps that are looked up at once
// the surf maps on Momentum's list, and more about the ones that aren't in `known` (their ids; null: nothing to go by yet)
// → { ids: the ones known from now on, news: [{ id, map, tier, ranked, stages }] }
export async function newMaps({ known = null, get }) {
  const page = (skip) => get(`${API}/maps?gamemode=1&take=${PAGE}&skip=${skip}`), first = await page(0), skips = [];
  for (let skip = PAGE; skip < Math.min(first.totalCount || 0, 3000); skip += PAGE) skips.push(skip);
  // (one that can't be read fails it all: its maps would be new the next time)
  const maps = [first, ...(await Promise.all(skips.map(page)))].flatMap((d) => d.data || []).filter((m) => m?.id && m.name && !m.status);
  if (!maps.length) throw new Error("momentum mod gave no maps");
  // (a map that's added meanwhile moves the others along: one can be on two pages)
  const had = new Set(known || []), unknown = known ? [...new Map(maps.filter((m) => !had.has(m.id)).map((m) => [m.id, m])).values()] : [], fresh = unknown.slice(0, NEWS), later = new Set(unknown.slice(NEWS).map((m) => m.id));
  const news = await Promise.all(fresh.map(async (m) => {
    const boards = ((await get(`${API}/maps/${m.id}?expand=leaderboards`)).leaderboards || []).filter((l) => l.gamemode === 1 && l.style === 0 && l.type !== 2), main = boards.find((l) => l.trackType === 0);
    return main && { id: m.id, map: m.name, tier: main.tier ?? null, ranked: main.type === 0, stages: new Set(boards.filter((l) => l.trackType === 1).map((l) => l.trackNum)).size };
  }));
  // (the ones there were too many of aren't known yet: they're new the next time)
  return { ids: [...new Set([...(known || []), ...maps.map((m) => m.id)])].filter((id) => !later.has(id)), news: news.filter(Boolean) };
}

// ── the records right now, for the maps I watch (src/alerts.js) ──
export const KSF_MAPS = "https://ksf.surf/maps"; // every map there, with its record's time
export function ksfRecordsIn(text) {
  const out = new Map();
  for (const part of String(text).split(/(?=\{"mapID":\d+,"name":")/)) {
    const name = /^\{"mapID":\d+,"name":"([\w.-]{1,64})"/.exec(part)?.[1], time = Number(/"wrTime":(\d+(?:\.\d+)?)/.exec(part)?.[1]);
    if (name && time > 0) out.set(name.toLowerCase(), time);
  }
  return out;
}
// momentum, ksf: names of maps · ids: kept between calls, name → id (null: not on Momentum) · ksfMaps(): that page's text
export async function recordsOn({ momentum = [], ksf = [] }, { get, idOf, ids, ksfMaps }) {
  const out = { momentum: {}, ksf: {} }, there = ksf.length ? ksfMaps().then(ksfRecordsIn).catch((err) => (console.error("couldn't look at ksf's records:", err.message), new Map())) : new Map();
  await Promise.all(momentum.map(async (map) => {
    out.momentum[map] = null;
    try {
      if (!ids.has(map)) ids.set(map, await idOf(map));
      const id = ids.get(map), [e] = id == null ? [] : (await get(`${API}/maps/${id}/leaderboard?${TRACK}&take=1`)).data || [];
      if (e?.time > 0) out.momentum[map] = { time: e.time, user: e.userID ?? e.user?.id ?? null, name: String(e.user?.alias || "").slice(0, 64) };
    } catch {}
  }));
  const times = await there;
  for (const map of ksf) out.ksf[map] = times.has(map) ? { time: times.get(map) } : null;
  return out;
}
