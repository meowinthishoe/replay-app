// How fast I leave the start of a map (across, in units a second), against its record. The game writes it at the start of
// every replay, so nothing has to be worked out from the movement.
const LATELY = 20; // the newest runs that count for what's usual
const START = 65536, MOST = 4 * 1024 * 1024; // bytes: the header and checkpoints are in the first nearly always
const TRACK = "gamemode=1&trackType=0&trackNum=1&style=0", CDN = "https://cdn.momentum-mod.org/runs/";
export const startOf = (run) => (run?.points?.[0]?.speed > 0 ? Math.round(run.points[0].speed) : null);
const middle = (list) => [...list].sort((a, b) => a - b)[(list.length - 1) >> 1];

// my runs → [{ map, runs, usual, best, pb: { id, time, speed } }], the maps played last first
export function startSpeeds(runs) {
  const maps = new Map();
  for (const r of runs) if (r.mine && !r.style && r.track === "main" && startOf(r)) maps.set(r.map, [...(maps.get(r.map) || []), r]);
  return [...maps].map(([map, all]) => {
    const pb = all.reduce((a, r) => (r.time < a.time ? r : a)), newest = [...all].sort((a, b) => (b.date || 0) - (a.date || 0));
    return { map, runs: all.length, last: newest[0].date || 0, usual: middle(newest.slice(0, LATELY).map(startOf)), best: Math.max(...all.map(startOf)), pb: { id: pb.id, time: pb.time, speed: startOf(pb) } };
  }).sort((a, b) => b.last - a.last);
}

// the record's: only the start of its replay is downloaded. → { hash, time, by, user, speed }, or null: there's none to go by
export async function recordStart(id, { get, fetch, parse }) {
  const [e] = (await get(`https://api.momentum-mod.org/v1/maps/${id}/leaderboard?${TRACK}&take=1`)).data || [], hash = /\/runs\/([0-9a-f]{40})$/.exec(e?.downloadURL || "")?.[1];
  if (!hash) return null;
  const read = async (n) => {
    const res = await fetch(CDN + hash, { headers: { range: `bytes=0-${n - 1}` }, signal: AbortSignal.timeout(20000) });
    if (!res.ok) throw new Error(`the replay answered ${res.status}`);
    return Buffer.from(await res.arrayBuffer());
  };
  let buf = await read(START);
  const at = buf.readInt32LE(4) >= 2 ? 195 : 194, need = at + 4 + buf.readInt32LE(at);
  if (need > MOST) return null;
  if (need > buf.length) buf = await read(need);
  return { hash, time: e.time, by: String(e.user?.alias || "").slice(0, 64), user: e.userID ?? e.user?.id ?? null, speed: startOf(parse(buf)) };
}
