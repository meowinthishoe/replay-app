const GRAVITY = 800, CAP = 30, FULL = CAP * CAP;
const RAMP_AIR = 0.12;
const SLAM = 5;
const SWAP = 2;
const SWAP_NEAR = 12;
const DEG = 180 / Math.PI;
const turnOf = (a, b) => ((b - a) % 360 + 540) % 360 - 180;
export function moveStats(m) {
  const n = m.x.length, dt = m.interval, fall = GRAVITY * dt;
  const start = Math.max(2, Math.round(-(m.t0 ?? 0) / dt) + 1);
  let turning = 0, synced = 0;
  let air = 0, dead = 0, gain = 0;
  let strafes = 0, good = 0, error = 0, matched = 0, matchable = 0;
  let flown = RAMP_AIR, boards = 0, boardAngle = 0, slams = 0;
  let ride = null, rides = 0, kept = 0;
  const turns = [], keys = [];
  let side = 0, facing = 0, facingFor = 0, facingFrom = 0;
  for (let i = start; i < n; i++) {
    const ground = m.vz[i] === 0 && m.vz[i - 1] === 0;
    const jumped = Math.hypot(m.x[i] - m.x[i - 1], m.y[i] - m.y[i - 1], m.z[i] - m.z[i - 1]) >= 200;
    const turn = turnOf(m.yaw[i - 1], m.yaw[i]);
    const now = m.keys[i] & 12;
    if (jumped || ground) {
      flown = 0;
      side = facing = facingFor = 0;
      ride = null;
      continue;
    }
    if (turn) {
      turning++;
      if (now === (turn > 0 ? 4 : 8)) synced++;
    }
    const way = Math.sign(turn);
    if (way && way !== facing) {
      if (way === facingFor) {
        if (i - facingFrom >= 2) {
          if (facing) turns.push([facingFrom, way]);
          facing = way;
        }
      } else facingFor = way, facingFrom = i;
    } else if (way) facingFor = 0;
    const key = now === 4 ? 1 : now === 8 ? -1 : 0;
    if (key && key !== side) {
      if (side) keys.push([i, key]);
      side = key;
    }
    const vx = m.vx[i - 1], vy = m.vy[i - 1], speed = Math.hypot(vx, vy);
    const k = m.keys[i - 1], fwd = (k & 1 ? 1 : 0) - (k & 2 ? 1 : 0), right = (k & 8 ? 1 : 0) - (k & 4 ? 1 : 0);
    const yaw = m.yaw[i] / DEG;
    let px = 0, py = 0;
    if (fwd || right) {
      const l = Math.hypot(fwd, right);
      px = (fwd * Math.cos(yaw) + right * Math.sin(yaw)) / l;
      py = (fwd * Math.sin(yaw) - right * Math.cos(yaw)) / l;
    }
    const along = vx * px + vy * py, add = fwd || right ? Math.max(0, CAP - along) : 0;
    const ox = m.vx[i] - vx - add * px, oy = m.vy[i] - vy - add * py, oz = m.vz[i] - m.vz[i - 1] + fall;
    const touched = Math.abs(oz) > Math.max(4, fall * 0.35);
    const fast = Math.hypot(speed, m.vz[i - 1]);
    if (touched) {
      const hit = Math.hypot(ox, oy, oz);
      if (flown >= RAMP_AIR && fast > 300 && hit < fast && oz > -fast * 0.2 && Math.hypot(ox, oy) > oz * 0.3) {
        const angle = Math.asin(hit / fast) * DEG;
        if (angle < 45) {
          boards++;
          boardAngle += angle;
          if (angle >= SLAM) slams++;
          ride = { fast, z: m.z[i - 1] };
        }
      }
      flown = 0;
      continue;
    }
    flown += dt;
    if (ride && flown >= RAMP_AIR) {
      const left = Math.sqrt(Math.max(0, fast * fast + 2 * GRAVITY * (m.z[i - 1] - ride.z))) / ride.fast * 100;
      if (left > 50 && left < 130) rides++, kept += left;
      ride = null;
    }
    if (speed < 100) continue;
    air++;
    const worth = fwd || right ? add > 0 ? (FULL - along * along) / FULL : 0 : 0;
    gain += Math.max(0, worth);
    if (worth <= 0) dead++;
    if (!right) continue;
    strafes++;
    const off = Math.asin(Math.min(1, Math.abs(along) / speed)) * DEG;
    error += Math.min(off, 10);
    if (worth >= 0.5) good++;
    const best = Math.atan(CAP / speed) * DEG, did = turn * -right;
    if (right) {
      matchable++;
      matched += Math.max(0, 1 - Math.abs(did / best - 1));
    }
  }
  let swaps = 0, clean = 0;
  for (const [at, way] of turns) {
    let near = Infinity;
    for (const [t, key] of keys) if (key === way) near = Math.min(near, Math.abs(t + 1 - at));
    if (near > SWAP_NEAR) continue;
    swaps++;
    if (near <= SWAP) clean++;
  }
  const pct = (a, b, least) => b >= least ? 100 * a / b : null;
  return { sync: pct(synced, turning, 100), gain: pct(gain, air, 60), swap: pct(clean, swaps, 4), error: strafes >= 60 ? error / strafes : null, angle: pct(good, strafes, 60), board: boards >= 2 ? boardAngle / boards : null, slam: pct(boards - slams, boards, 2), kept: rides >= 2 ? kept / rides : null, yaw: pct(matched, matchable, 60), dead: pct(dead, air, 60) };
}
