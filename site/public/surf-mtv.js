import { valveLzma } from "./lzma.js";
const view = (u8) => new DataView(u8.buffer, u8.byteOffset, u8.byteLength);
const latin1 = (u8, start, end) => {
  let s = "";
  for (let i = start; i < Math.min(end, u8.length); i++) s += String.fromCharCode(u8[i]);
  return s;
};
const UTF8 = new TextDecoder("utf-8", { ignoreBOM: true });
const utf8 = (u8, start, end) => UTF8.decode(u8.subarray(start, end));
const cstr = (buf, start, end) => {
  const i = buf.indexOf(0, start);
  return utf8(buf, start, i >= start && i < end ? i : end);
};
function find(u8, str, limit) {
  const last = Math.min(u8.length, limit) - str.length, first = str.charCodeAt(0);
  next: for (let i = 0; i <= last; i++) {
    if (u8[i] !== first) continue;
    for (let k = 1; k < str.length; k++) if (u8[i + k] !== str.charCodeAt(k)) continue next;
    return i;
  }
  return -1;
}
const PROPS = { origin: ["m_vecOrigin", 64], originZ: ["m_vecOrigin[2]", 32], vx: ["m_vecVelocity[0]", 32], vy: ["m_vecVelocity[1]", 32], vz: ["m_vecVelocity[2]", 32], wish: ["wishVel", 64], rot: ["m_angRotation", 39], pitch: ["m_angEyeAngles[0]", 11], yaw: ["m_angEyeAngles[1]", 11], buttons: ["m_nPhysicalButtons", 32] };
function playerProps(data) {
  const at = find(data, "CMomentumPlayer\0", 64 * 1024);
  if (at < 0) throw new Error("Couldn't read the movement in this replay.");
  let o = at + 16;
  const count = data[o++];
  const names = [];
  for (let i = 0; i < count; i++) {
    let e = o;
    while (e < data.length && data[e]) e++;
    names.push(latin1(data, o, e));
    o = e + 1;
  }
  const P = { count }, SIZE = {};
  for (const [key, [name, size]] of Object.entries(PROPS)) {
    P[key] = names.indexOf(name);
    if (P[key] >= 0) SIZE[P[key]] = size;
  }
  if (P.origin < 0 || P.originZ < 0) throw new Error("Couldn't read the movement in this replay.");
  return { P, SIZE };
}
class Bits {
  constructor(u8) {
    this.u8 = u8;
    this.dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength);
    this.f = new DataView(new ArrayBuffer(4));
  }
  u(pos, n) {
    if (n <= 24) {
      const { u8 } = this, i = pos >>> 3;
      return (u8[i] | u8[i + 1] << 8 | u8[i + 2] << 16 | u8[i + 3] << 24) >>> (pos & 7) & (1 << n) - 1;
    }
    let v = 0;
    for (let got = 0; got < n; ) {
      const byte = this.u8[pos + got >>> 3] | 0;
      const sh = pos + got & 7;
      const take = Math.min(8 - sh, n - got);
      v += (byte >>> sh & (1 << take) - 1) * 2 ** got;
      got += take;
    }
    return v;
  }
  float(pos) {
    this.f.setUint32(0, this.u(pos, 32));
    return this.f.getFloat32(0);
  }
}
function findLzma(buf, from) {
  for (let i = from; i < Math.min(buf.length - 17, from + 64); i++) if (buf[i] === 76 && latin1(buf, i, i + 4) === "LZMA") return i;
  return -1;
}
function findZstd(buf, from) {
  for (let i = from; i < Math.min(buf.length - 4, from + 64); i++) if (view(buf).getUint32(i, true) === 4247762216) return i;
  return -1;
}
const ok = (v) => Number.isFinite(v) && Math.abs(v) <= 65536 && (v === 0 || Math.abs(v) > 1e-20);
export function parseReplayMovement(buf, { zstd = null } = {}) {
  if (buf.length < 200 || latin1(buf, 0, 4) !== "MMTV") throw new Error("That isn't a Momentum replay.");
  const dv = view(buf);
  const version = dv.getInt32(4, true);
  const headerSize = version >= 2 ? 195 : 194;
  const interval = dv.getFloat32(123, true);
  const runTime = dv.getFloat64(169, true);
  const frameCount = dv.getInt32(177, true);
  const header = { map: cstr(buf, 16, 80), mapHash: cstr(buf, 80, 121).toLowerCase(), player: cstr(buf, 135, 167), interval: interval > 0 && interval < 1 ? interval : 0.015, runTime, frameCount };
  const splitsLen = dv.getInt32(headerSize, true);
  const from = headerSize + 4 + Math.max(0, splitsLen);
  const lz = findLzma(buf, from);
  const zs = lz < 0 ? findZstd(buf, from) : -1;
  if (lz < 0 && zs < 0) throw new Error("This replay has no movement data.");
  let data = null;
  try {
    data = lz >= 0 ? valveLzma(buf, lz) : zstd ? new Uint8Array(zstd(buf.subarray(zs))) : null;
  } catch {
  }
  if (!data) throw new Error("This replay has no movement data.");
  const bits = new Bits(data);
  const { P, SIZE } = playerProps(data);
  const pb = buf[192] >= 6 && buf[192] <= 8 ? buf[192] : 6;
  const end = data.length * 8 - 64;
  const findFrames = (marker) => {
    const cands2 = [];
    for (let off = 0; off * 8 < end; off++) {
      let p = off * 8 + 2;
      const a = bits.u(p, 6);
      p += 6;
      if (a < 1) continue;
      if (marker ? (data[off + 1] & 63) !== marker : data[off + 1] & 15) continue;
      const ids = /* @__PURE__ */ new Set();
      let bad = false;
      if (marker) {
        if (bits.u(p, 6) !== marker) continue;
        p += 6;
      } else for (let k = 0; k < a; k++) {
        let id = bits.u(p, 6);
        p += 6;
        const more = [0, 4, 8, 28][id >> 4];
        if (more) id = id & 15 | bits.u(p, more) * 16, p += more;
        if (ids.has(id) || id >= 2048 || k === 0 !== (id === 0)) {
          bad = true;
          break;
        }
        ids.add(id);
      }
      if (bad) continue;
      const n2 = bits.u(p, pb);
      p += pb;
      if (n2 < 1 || n2 > P.count) continue;
      const idx = [];
      const seen = /* @__PURE__ */ new Set();
      let size = 0;
      for (let k = 0; k < n2; k++) {
        const i = bits.u(p, pb);
        p += pb;
        if (i >= P.count || seen.has(i)) {
          bad = true;
          break;
        }
        seen.add(i);
        idx.push(i);
        size = size === null || !SIZE[i] ? null : size + SIZE[i];
      }
      if (bad) continue;
      cands2.push({ off, p, idx, end: size === null ? null : Math.ceil((p + size) / 8) });
    }
    return cands2;
  };
  let cands = findFrames(0);
  if (cands.filter((c) => c.idx[0] === P.origin).length < frameCount * 0.3) {
    const seen = /* @__PURE__ */ new Map();
    for (let off = 0; off * 8 < end; off++) {
      const q = off * 8;
      if (bits.u(q + 2, 6) < 1) continue;
      const n2 = bits.u(q + 14, pb);
      if (n2 < 2 || n2 > P.count || bits.u(q + 14 + pb, pb) !== P.origin) continue;
      const m = bits.u(q + 8, 6);
      if (m) seen.set(m, (seen.get(m) || 0) + 1);
    }
    let marker = 0;
    for (const [m, k] of seen) if (k > (seen.get(marker) || 0)) marker = m;
    if (marker) {
      const other = findFrames(marker);
      if (other.filter((c) => c.idx[0] === P.origin).length > cands.filter((c) => c.idx[0] === P.origin).length) cands = other;
    }
  }
  const starts = new Set(cands.map((c) => c.off));
  const F = { x: [], y: [], z: [], vx: [], vy: [], vz: [], yaw: [], pitch: [], fm: [], sm: [], buttons: [] };
  const wishes = [];
  let vel = [0, 0, 0], yaw = null, eyeYaw = false, pitch = null, z = null, firstZ = null, x = null, y = null;
  let lastEnd = null, buttons = 0;
  for (const c of cands) {
    const { idx } = c;
    let p = c.p;
    if (lastEnd !== null && c.off < lastEnd) continue;
    const moved = idx[0] === P.origin;
    if (!moved && (x === null || c.end === null || !(starts.has(c.end) || starts.has(c.end + 1)))) continue;
    const vals = {};
    for (const i of idx) {
      if (!SIZE[i]) break;
      if (i === P.origin || i === P.wish) vals[i] = [bits.float(p), bits.float(p + 32)];
      else if (i === P.rot) vals[i] = bits.u(p + 13, 13);
      else if (i === P.pitch || i === P.yaw || i === P.buttons) vals[i] = bits.u(p, SIZE[i]);
      else vals[i] = bits.float(p);
      p += SIZE[i];
    }
    if (moved) {
      const [nx, ny] = vals[P.origin];
      if (!ok(nx) || !ok(ny) || nx === 0 && ny === 0) continue;
      if (P.originZ in vals && !ok(vals[P.originZ])) continue;
      x = nx;
      y = ny;
    } else if ([P.originZ, P.vx, P.vy, P.vz, P.wish].some((i) => i in vals && ![].concat(vals[i]).every(ok))) continue;
    else if (Math.hypot(...vel) > 5) continue;
    if (P.originZ in vals) {
      z = vals[P.originZ];
      if (firstZ === null) firstZ = z;
    }
    if (P.vx in vals) vel[0] = vals[P.vx];
    if (P.vy in vals) vel[1] = vals[P.vy];
    if (P.vz in vals) vel[2] = vals[P.vz];
    if (!vel.every(ok)) continue;
    lastEnd = c.end;
    if (P.yaw in vals) yaw = vals[P.yaw] * 360 / 2048, eyeYaw = true;
    else if (idx.includes(P.yaw)) yaw = null;
    else if (P.rot in vals && !eyeYaw) yaw = vals[P.rot] * 360 / 8192;
    if (P.pitch in vals) {
      const a = vals[P.pitch] * 360 / 2048;
      pitch = a <= 90.5 ? a : a >= 269.5 ? a - 360 : null;
    } else if (idx.includes(P.pitch)) pitch = null;
    if (P.buttons in vals) buttons = vals[P.buttons];
    F.x.push(x);
    F.y.push(y);
    F.z.push(z);
    F.vx.push(vel[0]);
    F.vy.push(vel[1]);
    F.vz.push(vel[2]);
    F.yaw.push(yaw);
    F.pitch.push(pitch);
    F.buttons.push(buttons);
    wishes.push(P.wish in vals && vals[P.wish].every(ok) ? vals[P.wish] : null);
  }
  {
    const far = (i, j) => Math.hypot(F.x[i] - F.x[j], F.y[i] - F.y[j], (F.z[i] ?? 0) - (F.z[j] ?? 0)) >= 200;
    const drop = /* @__PURE__ */ new Set();
    for (let i = 1; i < F.x.length - 1; i++) if (far(i, i - 1) && far(i, i + 1) && !far(i - 1, i + 1)) drop.add(i);
    if (drop.size) for (const k of Object.keys(F)) F[k] = F[k].filter((_, i) => !drop.has(i));
    if (drop.size) {
      for (let i = wishes.length - 1; i >= 0; i--) if (drop.has(i)) wishes.splice(i, 1);
    }
  }
  let cut = 0;
  for (let i = F.x.length - 1; i >= Math.max(1, F.x.length - 4); i--) if (Math.hypot(F.x[i] - F.x[i - 1], F.y[i] - F.y[i - 1], (F.z[i] ?? 0) - (F.z[i - 1] ?? 0)) >= 200) cut = F.x.length - i;
  if (cut && F.x.length - cut >= 10) {
    const keep = F.x.length - cut;
    for (const k of Object.keys(F)) if (F[k].length > keep) F[k].length = keep;
    wishes.length = keep;
  } else cut = 0;
  const n = F.x.length;
  if (n < 10) throw new Error("Couldn't read the movement in this replay.");
  for (let i = 0; i < n && F.z[i] === null; i++) F.z[i] = firstZ ?? 0;
  const teleported = (a, b) => {
    for (let i = Math.max(1, a); i <= b; i++) if (Math.hypot(F.x[i] - F.x[i - 1], F.y[i] - F.y[i - 1], F.z[i] - F.z[i - 1]) >= 200) return true;
    return false;
  };
  const fill = (arr, turn2) => {
    for (let i = 0; i < n; i++) {
      if (arr[i] !== null) continue;
      let j = i;
      while (j < n && arr[j] === null) j++;
      const before = i > 0 ? arr[i - 1] : null, after = j < n ? arr[j] : null;
      for (let k = i; k < j; k++) arr[k] = after === null ? before ?? 0 : before === null || teleported(i, j) ? after : before + turn2(before, after) * (k - i + 1) / (j - i + 1);
      i = j;
    }
  };
  fill(F.yaw, (a, b) => ((b - a) % 360 + 540) % 360 - 180);
  fill(F.pitch, (a, b) => b - a);
  for (let i = 0; i < n; i++) F.pitch[i] = Math.max(-89, Math.min(89, F.pitch[i]));
  for (let i = 0; i < n; i++) {
    const w = wishes[i];
    let fm = 0, sm = 0;
    if (w && Math.hypot(w[0], w[1]) > 1) {
      const r = F.yaw[i] * Math.PI / 180;
      const fwd = w[0] * Math.cos(r) + w[1] * Math.sin(r);
      const side = w[0] * Math.sin(r) - w[1] * Math.cos(r);
      fm = Math.abs(fwd) > 10 ? Math.sign(fwd) : 0;
      sm = Math.abs(side) > 10 ? Math.sign(side) : 0;
    }
    F.fm.push(fm);
    F.sm.push(sm);
  }
  const events = [];
  try {
    const ev = new DataView(data.buffer, data.byteOffset, data.byteLength);
    const count = ev.getUint16(0, true);
    let o = 2;
    for (let i = 0; i < count && i < 4096; i++) {
      const t = ev.getInt32(o, true), type = data[o + 4];
      const stage = type === 2 ? data[o + 5] : 0, cp = type === 2 ? data[o + 6] : 0;
      o += type === 2 ? 7 : 5;
      if (type > 3 || t < 0 || t > frameCount + 10) throw 0;
      events.push({ tick: t, type, stage, cp });
    }
  } catch {
    events.length = 0;
  }
  const dt = header.interval;
  const est = new Float64Array(n);
  const teleports = [];
  for (let i = 1; i < n; i++) {
    const d = Math.hypot(F.x[i] - F.x[i - 1], F.y[i] - F.y[i - 1], F.z[i] - F.z[i - 1]);
    const sp = (Math.hypot(F.vx[i], F.vy[i], F.vz[i]) + Math.hypot(F.vx[i - 1], F.vy[i - 1], F.vz[i - 1])) / 2 * dt;
    let g = 1;
    if (d >= 200) teleports.push(i);
    else if (sp > 3) g = Math.max(1, Math.min(50, Math.round(d / sp)));
    est[i] = est[i - 1] + g;
  }
  const endTick = events.find((e) => e.type === 1)?.tick ?? frameCount - 1;
  const startTick = events.find((e) => e.type === 0)?.tick ?? endTick - Math.round(runTime / dt);
  const anchors = [[n - 1, endTick - cut]];
  const known = [];
  try {
    const sj = JSON.parse(utf8(buf, headerSize + 4, headerSize + 4 + splitsLen).replace(/\0+$/, ""));
    const seg = Array.isArray(sj.segments) ? sj.segments : [];
    if (seg[0]?.effectiveStartVelocity) known.push([0, seg[0].effectiveStartVelocity]);
    for (const s of seg) for (const ss of s.subsegments || []) if (ss.timeReached > 0) known.push([ss.timeReached, ss.velocityWhenReached]);
  } catch {
  }
  for (const [t, v] of known) {
    if (!Array.isArray(v) || v.length !== 3 || !v.every(ok) || Math.hypot(...v) < 50) continue;
    const [a, b, c] = v.map(Math.fround);
    const hits = [];
    for (let i = 0; i < n && hits.length < 8; i++) if (F.vx[i] === a && F.vy[i] === b && F.vz[i] === c) hits.push(i);
    if (!hits.length || hits.at(-1) - hits[0] >= hits.length + 2) continue;
    const at = startTick + Math.round(t / dt);
    if (hits[0] < n - 1 && at < endTick - cut) anchors.push([hits[0], at]);
  }
  anchors.sort((p, q) => p[0] - q[0]);
  const kept = [];
  for (const a of anchors) {
    while (a[0] === n - 1 && kept.length && kept.at(-1)[1] >= a[1]) kept.pop();
    if (!kept.length || a[0] > kept.at(-1)[0] && a[1] > kept.at(-1)[1]) kept.push(a);
  }
  anchors.splice(0, anchors.length, ...kept);
  const fresh = [];
  for (const i of teleports) if (!fresh.some((j) => Math.hypot(F.x[i] - F.x[j], F.y[i] - F.y[j], F.z[i] - F.z[j]) < 64)) fresh.push(i);
  const left = events.filter((e) => e.type === 2 && e.cp === 1 && e.tick > startTick && e.tick < endTick - cut).map((e) => e.tick);
  const bracket = (st) => {
    const k = anchors.findIndex(([, t]) => t >= st);
    return { k, gap: Math.min(anchors[k][1] - st, k > 0 ? st - anchors[k - 1][1] : Infinity) };
  };
  const missed = [];
  while (left.length) {
    let pick = 0;
    for (let q = 1; q < left.length; q++) if (bracket(left[q]).gap < bracket(left[pick]).gap) pick = q;
    const st = left.splice(pick, 1)[0];
    const { k, gap } = bracket(st);
    if (gap <= 2) continue;
    const [fb, tb] = anchors[k], [fa, ta] = k > 0 ? anchors[k - 1] : [-1, -Infinity];
    const rate = fa >= 0 && tb > ta && est[fb] > est[fa] ? (est[fb] - est[fa]) / (tb - ta) : 1;
    const want = est[fb] - (tb - st) * rate;
    let best = -1, bd = Math.max(0.5 / dt, gap * 0.04);
    const near = [];
    for (const i of fresh) {
      if (i <= fa || i >= fb) continue;
      const d = Math.abs(est[i] - want) / rate;
      if (d < bd) bd = d, best = i;
      if (d < gap * 0.1) near.push([d, i]);
    }
    if (best < 0 && near.length && est[near.at(-1)[1]] - est[near[0][1]] <= 1 / dt) best = near.sort((p, q) => p[0] - q[0])[0][1];
    if (best > 0) {
      anchors.splice(k, 0, [best, st]);
      left.push(...missed.splice(0));
    } else missed.push(st);
  }
  const tick = new Float64Array(n);
  let ai = 0;
  for (let i = 0; i < n; i++) {
    while (anchors[ai][0] < i) ai++;
    const [fi, ft] = anchors[ai];
    if (ai === 0) tick[i] = ft - (est[fi] - est[i]);
    else {
      const [pi, pt] = anchors[ai - 1];
      tick[i] = est[fi] > est[pi] ? pt + (est[i] - est[pi]) * (ft - pt) / (est[fi] - est[pi]) : ft;
    }
  }
  const time = Array.from(tick, (t) => (t - startTick) * dt);
  return { header, n, time, tick: Array.from(tick), startTick, hasButtons: P.buttons >= 0, ...F };
}
const r1 = (v) => Math.round(v * 10) / 10;
const turn = (a, b) => ((b - a) % 360 + 540) % 360 - 180;
export function perTick(m, fromTime = -2) {
  const dt = m.header.interval;
  const t0 = Math.max(Math.ceil(m.tick[0]), m.startTick + Math.round(fromTime / dt));
  const t1 = Math.floor(m.tick[m.n - 1]);
  const out = { t0: (t0 - m.startTick) * dt, x: [], y: [], z: [], vx: [], vy: [], vz: [], yaw: [], pitch: [], keys: [] };
  let i = 0;
  for (let k = t0; k <= t1; k++) {
    while (i < m.n - 2 && m.tick[i + 1] <= k) i++;
    const j = Math.min(i + 1, m.n - 1);
    const span = m.tick[j] - m.tick[i];
    let f = span > 0 ? Math.max(0, Math.min(1, (k - m.tick[i]) / span)) : 0;
    if (Math.hypot(m.x[j] - m.x[i], m.y[j] - m.y[i], m.z[j] - m.z[i]) >= 200) f = f >= 1 ? 1 : 0;
    const L = (a) => a[i] + (a[j] - a[i]) * f;
    out.x.push(r1(L(m.x)));
    out.y.push(r1(L(m.y)));
    out.z.push(r1(L(m.z)));
    out.vx.push(Math.round(L(m.vx)));
    out.vy.push(Math.round(L(m.vy)));
    out.vz.push(Math.round(L(m.vz)));
    out.yaw.push(r1(((m.yaw[i] + turn(m.yaw[i], m.yaw[j]) * f) % 360 + 360) % 360));
    out.pitch.push(r1(L(m.pitch)));
    const at = f >= 1 ? j : i;
    let keys;
    if (m.hasButtons) {
      const b = m.buttons[at];
      keys = (b & 8 ? 1 : 0) | (b & 16 ? 2 : 0) | (b & 512 ? 4 : 0) | (b & 1024 ? 8 : 0) | (b & 2 ? 16 : 0) | (b & 4 ? 32 : 0) | (b & 262144 ? 64 : 0) | (b & 128 ? 128 : 0) | (b & 256 ? 256 : 0);
    } else keys = (m.fm[at] > 0 ? 1 : m.fm[at] < 0 ? 2 : 0) | (m.sm[at] < 0 ? 4 : m.sm[at] > 0 ? 8 : 0);
    out.keys.push(keys);
  }
  return out;
}
export function replayMovement(buf, opts) {
  const m = parseReplayMovement(buf, opts);
  const ticks = perTick(m);
  return { map: m.header.map, mapHash: m.header.mapHash, player: m.header.player, interval: m.header.interval, runTime: Math.round(m.header.runTime * 1e3) / 1e3, jumpKey: m.hasButtons, ...ticks, t0: Math.round(ticks.t0 * 1e6) / 1e6 };
}
const REPLAY_HEADER_SIZE = 195;
const vecSpeed = (v) => Array.isArray(v) && typeof v[0] === "number" ? Math.hypot(v[0], v[1] || 0) : v && typeof v.x === "number" ? Math.hypot(v.x, v.y || 0) : null;
const round = (n, d = 1) => typeof n === "number" && isFinite(n) ? Math.round(n * 10 ** d) / 10 ** d : null;
const cleanStats = (s) => s && typeof s === "object" ? { jumps: Number.isInteger(s.jumps) ? s.jumps : null, strafes: Number.isInteger(s.strafes) ? s.strafes : null, maxSpeed: round(s.maxHorizontalSpeed, 0), distance: round(s.horizontalDistanceTravelled, 0) || null } : null;
export function parseReplay(buf) {
  if (buf.length < REPLAY_HEADER_SIZE + 5 || latin1(buf, 0, 4) !== "MMTV") throw new Error("That isn't a Momentum replay.");
  const dv = view(buf);
  const version = dv.getInt32(4, true);
  const tick = dv.getFloat32(123, true);
  const header = { version, date: Number(dv.getBigInt64(8, true)) || null, map: cstr(buf, 16, 80), player: cstr(buf, 135, 167).slice(0, 32), gamemode: buf[121], tickrate: tick > 0 ? Math.round(1 / tick) : null, trackType: buf[167], trackNum: buf[168], time: dv.getFloat64(169, true), style: version >= 2 ? buf[194] : 0 };
  const hs = version >= 2 ? REPLAY_HEADER_SIZE : REPLAY_HEADER_SIZE - 1;
  const len = dv.getInt32(hs, true) - 1;
  if (!(len > 1) || hs + 4 + len > buf.length) throw new Error("This replay has no checkpoint data.");
  let splits;
  try {
    splits = JSON.parse(utf8(buf, hs + 4, hs + 4 + len));
  } catch {
    throw new Error("Couldn't read this replay's checkpoints.");
  }
  const segs = Array.isArray(splits?.segments) ? splits.segments : [];
  const staged = segs.length > 1;
  const points = [];
  segs.forEach((seg, i) => {
    for (const sub of Array.isArray(seg?.subsegments) ? seg.subsegments : []) {
      if (typeof sub?.timeReached !== "number") continue;
      const minor = Number(sub.minorNum) || 1;
      const first = !points.length;
      points.push({ stage: i + 1, cp: minor, label: first ? "start" : staged ? minor === 1 ? `stage ${i + 1}` : `s${i + 1} cp${minor - 1}` : `cp ${minor - 1}`, time: round(sub.timeReached, 3), speed: round(first || minor === 1 && vecSpeed(seg.effectiveStartVelocity) > 0 ? vecSpeed(seg.effectiveStartVelocity) : vecSpeed(sub.velocityWhenReached), 0), stats: cleanStats(sub.stats) });
    }
  });
  points.sort((a, b) => a.time - b.time);
  return { ...header, time: round(header.time, 3), stages: staged ? segs.length : 0, stats: cleanStats(splits?.trackStats), stageStats: staged ? segs.map((seg) => cleanStats(seg?.segmentStats)) : [], points };
}
