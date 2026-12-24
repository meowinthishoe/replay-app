// One run's movement, for src/study.js: read with the site's own code (the numbers of ksf's map parses, and the replay
// analyzer's list of what went wrong). In a background process.
import zlib from "node:zlib";
import { replayMovement } from "../site/public/surf-mtv.js";
import { moveStats } from "../site/public/surf-parse-stats.js";
import { HABITS, habitStretches, habitsBetween, tickHabits } from "../site/public/replay-analyzer/js/habits.js";
import { parseReplay } from "../site/public/replay-analyzer/js/mtvParser.js";
import { analyzeSurfRun } from "../site/public/replay-analyzer/js/surfAnalyzer.js";

const KEPT = ["sync", "gain", "swap", "angle", "board"], TOPICS = ["climb", "landing", "hit", "steer"];
const move = (buf) => replayMovement(buf, { zstd: zlib.zstdDecompressSync || null });
// a replay as the analyzer takes it: its page gets the movement from the viewer next to it
function withFrames(buf, m) {
  const r = parseReplay(new Uint8Array(buf));
  r.frames = m.x.map((x, i) => ({ t: m.t0 + i * m.interval, x, y: m.y[i], z: m.z[i], vx: m.vx[i], vy: m.vy[i], vz: m.vz[i], yaw: m.yaw[i], pitch: m.pitch[i], keys: m.keys[i] })).filter((f) => f.t >= 0);
  r.hasFrameTelemetry = true;
  return r;
}

// → { kind: { n: how often, secs: what it cost or how long it was held, at: where it was worst } }
export function mistakes(mine, theirs) {
  const found = {}, put = (kind, secs, at) => {
    const f = (found[kind] ??= { n: 0, secs: 0, at, most: -1 });
    f.n++;
    f.secs += secs;
    if (secs > f.most) Object.assign(f, { most: secs, at });
  };
  for (const c of analyzeSurfRun(mine, theirs).critiques) {
    if (c.kind !== "moment" || c.small || c.noCost || !(c.impactSeconds > 0)) continue;
    const kind = c.category === "route" ? "line" : TOPICS.includes(c.topic) ? c.topic : null;
    if (kind) put(kind, c.impactSeconds, c.time);
  }
  // (held keys: when it's a good deal more than in the record, like in the analyzer)
  const dt = [mine, theirs].map((r) => r.tickInterval || 1 / 66), p = tickHabits(mine.frames), r = tickHabits(theirs.frames);
  if (p && r) {
    const a = habitsBetween(p, 0, Infinity, dt[0]), b = habitsBetween(r, 0, Infinity, dt[1]);
    for (const k of HABITS) if (a[k] >= 0.3 && a[k] > b[k] * 1.5 + 0.25) put(`key:${k}`, a[k], habitStretches(p, k, dt[0], 0)[0]?.from ?? 0);
  }
  return Object.fromEntries(Object.entries(found).map(([k, { n, secs, at }]) => [k, { n, secs: Math.round(secs * 100) / 100, at: Math.round(at * 1000) / 1000 }]));
}

// buf: my replay · wr: the record's, or null → { moves, mistakes }, null for what can't be read
export function studyRun(buf, wr = null) {
  let m = null, moves = null;
  try {
    m = move(buf);
    const s = moveStats(m);
    moves = Object.fromEntries(KEPT.map((k) => [k, s[k] == null ? null : Math.round(s[k] * 10) / 10]));
  } catch {}
  if (!m || !wr) return { moves, mistakes: null };
  try {
    return { moves, mistakes: mistakes(withFrames(buf, m), withFrames(wr, move(wr))) };
  } catch {
    return { moves, mistakes: null };
  }
}
