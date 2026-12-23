const TICK = 1 / 66;
const STAGES = 5;
const SWINGS = 18;
function linePoint(u, off = null) {
  const swing = Math.sin(u * Math.PI * SWINGS);
  const wide = off ? off.wide(u) : 0;
  return { x: u * 36e3, y: swing * 2200 * (1 + wide), z: 14e3 - u * 9e3 - Math.abs(swing) * 420 + (off ? off.up(u) : 0) };
}
const bump = (u, at, width) => Math.exp(-(((u - at) / width) ** 2));
const hit = (u, at, decay) => u < at ? 0 : Math.exp(-(u - at) / decay);
const ease = (u, a, b) => u <= a ? 0 : u >= b ? 1 : 0.5 - 0.5 * Math.cos(Math.PI * (u - a) / (b - a));
const refSpeed = (u) => 1150 + 950 * (1 - Math.exp(-u * 4)) + 120 * Math.cos(u * Math.PI * SWINGS * 2);
const YOU = { wide: (u) => 0.22 * bump(u, 0.31, 0.035) + 0.18 * bump(u, 0.89, 0.03), up: (u) => 260 * bump(u, 0.31, 0.035) + 140 * bump(u, 0.29, 6e-3) + 160 * bump(u, 0.89, 0.03), speed: (u) => refSpeed(u) * 0.975 - 90 * bump(u, 0.31, 0.04) - 340 * hit(u, 0.52, 0.03) - 130 * ease(u, 0.55, 0.6) * (1 - ease(u, 0.62, 0.8)) - 70 * bump(u, 0.89, 0.03), wobble: (u, t) => 16 * bump(u, 0.89, 0.02) * Math.sin(t * 8), overlap: (u) => u > 0.4 && u < 0.6 ? 12 : 0 };
const STAGE_STARTS = [0, 0.2, 0.4, 0.6, 0.8];
function buildRun(you) {
  const off = you ? YOU : null;
  const speedAt = you ? YOU.speed : refSpeed;
  const stretch = (u2) => {
    const a = linePoint(Math.max(0, u2 - 1e-5), off);
    const b = linePoint(Math.min(1, u2 + 1e-5), off);
    return Math.hypot(b.x - a.x, b.y - a.y) / (Math.min(1, u2 + 1e-5) - Math.max(0, u2 - 1e-5));
  };
  const frames = [];
  let u = 0;
  let t = 0;
  let prev = linePoint(0, off);
  let lastKey = 4;
  let switchAt = -1e9;
  const heading = [];
  while (u < 1) {
    const speed = speedAt(u);
    const next = Math.min(1, u + speed * TICK / stretch(u));
    const p = linePoint(next, off);
    const dx = p.x - prev.x;
    const dy = p.y - prev.y;
    const h = Math.hypot(dx, dy) || 1;
    const vx = dx / h * speed;
    const vy = dy / h * speed;
    const vz = (p.z - prev.z) / h * speed || -1;
    const dir = Math.atan2(vy, vx) * 180 / Math.PI;
    heading.push(dir);
    const yaw = dir + (you ? YOU.wobble(next, t) : 0);
    frames.push({ t, x: p.x, y: p.y, z: p.z, vx, vy, vz, yaw, pitch: 0, keys: 0 });
    prev = p;
    u = next;
    t += TICK;
  }
  for (let i = 1; i < frames.length; i++) {
    const turn = heading[i] - heading[i - 1];
    const key = Math.abs(turn) < 0.01 ? lastKey : turn > 0 ? 4 : 8;
    if (key !== lastKey) switchAt = i;
    lastKey = key;
    const uHere = i / frames.length;
    const both = you && i - switchAt < YOU.overlap(uHere);
    frames[i].keys = both ? 12 : key;
  }
  frames[0].keys = frames[1]?.keys ?? 4;
  return frames;
}
function uOf(frames, i) {
  return frames[i].x / 36e3;
}
function splitsFrom(frames, jumps) {
  const runTime = frames[frames.length - 1].t;
  const starts = STAGE_STARTS.map((s) => {
    const i = frames.findIndex((f, k) => uOf(frames, k) >= s);
    return Math.max(0, i);
  });
  const segments = starts.map((from, s) => {
    const to = s + 1 < starts.length ? starts[s + 1] : frames.length - 1;
    let h = 0;
    let o = 0;
    let maxH = 0;
    let maxO = 0;
    for (let i = from + 1; i <= to; i++) {
      const a = frames[i - 1];
      const b = frames[i];
      h += Math.hypot(b.x - a.x, b.y - a.y);
      o += Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z);
      maxH = Math.max(maxH, Math.hypot(b.vx, b.vy));
      maxO = Math.max(maxO, Math.hypot(b.vx, b.vy, b.vz));
    }
    let strafes = 0;
    for (let i = from + 1; i <= to; i++) {
      const k = frames[i].keys & 12;
      if ((k === 4 || k === 8) && k !== (frames[i - 1].keys & 12)) strafes++;
    }
    const f = frames[from];
    return { timeReached: f.t, velocityWhenReached: { x: f.vx, y: f.vy, z: f.vz }, stats: { jumps: jumps[s], strafes, maxHorizontalSpeed: Math.round(maxH), maxOverallSpeed: Math.round(maxO), horizontalDistanceTravelled: Math.round(h), overallDistanceTravelled: Math.round(o) } };
  });
  const sum = (k) => segments.reduce((a, s) => a + s.stats[k], 0);
  const max = (k) => Math.max(...segments.map((s) => s.stats[k]));
  return { runTime, splits: { trackStats: { jumps: sum("jumps"), strafes: sum("strafes"), maxHorizontalSpeed: max("maxHorizontalSpeed"), maxOverallSpeed: max("maxOverallSpeed"), horizontalDistanceTravelled: sum("horizontalDistanceTravelled"), overallDistanceTravelled: sum("overallDistanceTravelled") }, segments } };
}
export function makeDemoRuns() {
  const refFrames = buildRun(false);
  const youFrames = buildRun(true);
  const run = (frames, playerName, jumps) => ({ mapName: "surf_demo", playerName, tickrate: 66, frames, ...splitsFrom(frames, jumps) });
  return { reference: run(refFrames, "World Record (3D Demo)", [1, 0, 0, 0, 0]), player: run(youFrames, "Your Run (3D Demo)", [1, 1, 0, 0, 0]) };
}
