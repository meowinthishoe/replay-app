const TELEPORT_STEP = 250;
export const HABITS = ["ws", "overlap", "noKey", "wrongKey", "ground"];
const wrap = (d) => (d % 360 + 540) % 360 - 180;
export function tickHabits(frames) {
  if (!frames?.length || !frames.some((f) => typeof f.keys === "number")) return null;
  const n = frames.length;
  const bits = new Uint8Array(n);
  const near = new Uint8Array(n);
  for (let i = 1; i < n; i++) {
    const a = frames[i - 1];
    const b = frames[i];
    if (Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z) > TELEPORT_STEP) {
      for (let j = Math.max(0, i - 10); j <= Math.min(n - 1, i + 10); j++) near[j] = 1;
    }
  }
  for (let i = 1; i < n; i++) {
    if (near[i]) continue;
    const a = frames[i - 1];
    const b = frames[i];
    const keys = b.keys | 0;
    const onGround = b.vz === 0 && a.vz === 0;
    const speed = Math.hypot(b.vx || 0, b.vy || 0);
    const turn = wrap((b.yaw || 0) - (a.yaw || 0));
    let v = 0;
    if (!onGround) {
      if (keys & 3) v |= 1;
      if ((keys & 12) === 12) v |= 2;
      if (Math.abs(turn) > 0.05 && !(keys & 12)) v |= 4;
      if (turn > 0.05 && (keys & 12) === 8 || turn < -0.05 && (keys & 12) === 4) v |= 8;
    } else if (speed > 300) {
      v |= 16;
    }
    bits[i] = v;
  }
  return { bits, frames };
}
const frameT = (frames, i, dt) => frames[i].t ?? i * dt;
export function habitsBetween(h, from, to, dt = 1 / 66) {
  const out = Object.fromEntries(HABITS.map((k) => [k, 0]));
  if (!h) return out;
  for (let i = 0; i < h.bits.length; i++) {
    const t = frameT(h.frames, i, dt);
    if (t < from) continue;
    if (t > to) break;
    HABITS.forEach((k, b) => {
      if (h.bits[i] & 1 << b) out[k] += dt;
    });
  }
  return out;
}
export function habitStretches(h, habit, dt = 1 / 66, minLength = 0.2) {
  if (!h) return [];
  const bit = 1 << HABITS.indexOf(habit);
  const out = [];
  let from = null;
  let last = null;
  for (let i = 0; i < h.bits.length; i++) {
    const t = frameT(h.frames, i, dt);
    if (h.bits[i] & bit) {
      if (from === null || t - last > 0.1) {
        if (from !== null && last - from >= minLength) out.push({ from, to: last, length: last - from });
        from = t;
      }
      last = t;
    }
  }
  if (from !== null && last - from >= minLength) out.push({ from, to: last, length: last - from });
  return out.sort((a, b) => b.length - a.length);
}
export function habitCount(h, habit, dt = 1 / 66) {
  const all = habitStretches(h, habit, dt, 0);
  const total = all.reduce((a, s) => a + s.length + dt, 0);
  return { count: all.length, total, avg: all.length ? total / all.length : 0 };
}
export const HABIT_TEXT = { ws: { title: "Holding W / S while surfing", what: (s) => `You held W or S in the air or on a ramp for ${s}.`, fix: "Surf with A / D only: on a ramp W pushes you into it and S brakes, both bleed speed. Let go of them as soon as you leave the ground.", short: "surf with A / D only (let go of W and S once you leave the ground)", hint: "A / D only • No W / S" }, overlap: { title: "A and D held together", what: (s) => `You held A and D at the same time in the air for ${s}, so neither one accelerated you.`, fix: "Let go of one strafe key before pressing the other: a clean switch, no overlap.", short: "let go of one strafe key before pressing the other (a clean switch, no overlap)", hint: "Clean A / D switch" }, noKey: { title: "Turning with no strafe key", what: (s) => `You turned the mouse in the air with no strafe key held for ${s}, so the turn gained no speed.`, fix: "Hold the strafe key for the way you turn (A turning left, D turning right) for the whole turn, and press the next one as you start turning back.", short: "hold the strafe key for the way you turn for the whole turn (A turning left, D turning right)", hint: "Hold a strafe key while turning" }, wrongKey: { title: "Strafe key against the turn", what: (s) => `You turned one way while holding the other side's strafe key for ${s}, which pulls against your turn and costs speed.`, fix: "Switch keys exactly when your mouse changes direction: A while turning left, D while turning right.", short: "switch keys exactly when your mouse changes direction (A turning left, D turning right)", hint: "Switch keys with the mouse" }, ground: { title: "Touching the ground at speed", what: (s) => `You were on the ground at speed for ${s}, where friction slows you down.`, fix: "Stay on the ramps or keep jumping: land on the next ramp instead of the floor, and jump right away when you do touch it.", short: "stay on the ramps (land on the next ramp instead of the floor, and jump right away when you touch it)", hint: "Stay off the floor" } };
export const seconds = (s) => `${s.toFixed(s < 1 ? 2 : 1)}s`;
export function keyStrafes(frames) {
  if (!frames?.length || !frames.some((f) => typeof f.keys === "number")) return null;
  let last = 0;
  let n = 0;
  for (const f of frames) {
    const k = (f.keys | 0) & 12;
    if ((k === 4 || k === 8) && k !== last) {
      n++;
      last = k;
    }
  }
  return n;
}
