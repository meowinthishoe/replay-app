// One replay out of several: my best go at each part of a map, one after the other, as a ghost to race (src/best.js says
// which run each comes from). The runs are read with the site's own code, and what comes out is a file like the game's,
// so the viewer takes it like any other. Where two runs meet it jumps a little.
import zlib from "node:zlib";
import { parseReplay, replayMovement } from "../site/public/surf-mtv.js";
import { starts } from "./recap.js";

const HEADER = 195, NAME = "best stages";
const PROPS = [["m_vecOrigin", 64], ["m_vecOrigin[2]", 32], ["m_vecVelocity[0]", 32], ["m_vecVelocity[1]", 32], ["m_vecVelocity[2]", 32], ["m_angEyeAngles[0]", 11], ["m_angEyeAngles[1]", 11], ["m_nPhysicalButtons", 32]];
const FRAME = Math.ceil((2 + 6 + 6 + 6 + PROPS.length * 6 + PROPS.reduce((n, [, bits]) => n + bits, 0)) / 8);
// the keys as surf-mtv.js gives them → the game's own buttons
const BUTTONS = [[1, 8], [2, 16], [4, 512], [8, 1024], [16, 2], [32, 4], [64, 262144], [128, 128], [256, 256]];
const buttonsOf = (keys) => BUTTONS.reduce((b, [key, button]) => (keys & key ? b | button : b), 0);
const ms = (v) => Math.round(v * 1000) / 1000;

// the movement, a frame for every tick with everything in it. ticks: [{ x, y, z, v: [x, y, z], yaw, pitch, keys }]
function movement(ticks, start) {
  const names = Buffer.from(`CMomentumPlayer\0${String.fromCharCode(PROPS.length)}${PROPS.map(([n]) => `${n}\0`).join("")}`, "latin1");
  const head = Buffer.alloc(12);
  head.writeUInt16LE(2, 0);
  head.writeInt32LE(start, 2); // it starts
  head.writeInt32LE(ticks.length - 1, 7); // it's finished
  head[11] = 1;
  const out = Buffer.alloc(head.length + names.length + ticks.length * FRAME + 16), f = new DataView(new ArrayBuffer(4));
  head.copy(out);
  names.copy(out, head.length);
  let at = (head.length + names.length) * 8;
  const put = (value, bits) => {
    for (let done = 0; done < bits; ) {
      const free = 8 - (at & 7), n = Math.min(free, bits - done);
      out[at >>> 3] |= (Math.floor(value / 2 ** done) % 2 ** n) << (at & 7);
      at += n;
      done += n;
    }
  };
  const float = (v) => (f.setFloat32(0, v), put(f.getUint32(0), 32));
  const angle = (v) => put(Math.round((((v % 360) + 360) % 360) * 2048 / 360) % 2048, 11);
  for (const t of ticks) {
    at = Math.ceil(at / 8) * 8;
    put(0, 2);
    put(1, 6);
    put(0, 6);
    put(PROPS.length, 6);
    PROPS.forEach((_, i) => put(i, 6));
    // (0, 0 is "not known" to a reader)
    for (const v of [t.x || t.y ? t.x : 0.01, t.y, t.z, ...t.v]) float(v);
    angle(t.pitch);
    angle(t.yaw);
    put(buttonsOf(t.keys), 32);
  }
  return out;
}
// zstandard, but as it is: smaller isn't needed for a file that stays here
function stored(data) {
  const most = 128 * 1024, parts = [Buffer.from([0x28, 0xb5, 0x2f, 0xfd, 0xa0, 0, 0, 0, 0])];
  parts[0].writeUInt32LE(data.length, 5);
  for (let i = 0; i < data.length; i += most) {
    const block = data.subarray(i, i + most), head = Buffer.alloc(3);
    head.writeUIntLE((i + most >= data.length ? 1 : 0) | (block.length << 3), 0, 3);
    parts.push(head, block);
  }
  return Buffer.concat(parts);
}

// base: my pb's file · pieces: for each part of the map, the file of the run that was fastest there → { file, time }
export function join(base, pieces, now = Date.now()) {
  const read = new Map(), of = (buf) => read.get(buf) || read.set(buf, { run: parseReplay(buf), move: replayMovement(buf, { zstd: zlib.zstdDecompressSync || null }) }).get(buf);
  const pb = of(base), shape = starts(pb.run), dt = pb.move.interval, tickOf = (t) => Math.round(t / dt);
  if (shape.length < 2 || pieces.length !== shape.length) throw new Error("there's nothing to put together on this map");
  // (when each part starts in the run it's from, and in the one that's made)
  let time = 0;
  const parts = pieces.map((buf, i) => {
    const { run, move } = of(buf), at = starts(run), from = at[i]?.time, to = i + 1 < at.length ? at[i + 1].time : run.time;
    if (at.length !== shape.length || at[i].key !== shape[i].key || !(to > from)) throw new Error("one of the runs doesn't go through the same stages");
    const part = { run, move, from, to, at: time };
    time = ms(time + to - from);
    return part;
  });
  const before = Math.max(0, Math.min(tickOf(2), Math.floor(-parts[0].move.t0 / dt))), last = tickOf(time), ticks = [], seams = [];
  for (let k = -before, p = 0; k <= last; k++) {
    if (p + 1 < parts.length && k >= tickOf(parts[p + 1].at)) (p++, seams.push(ticks.length));
    const { move: m, from, at } = parts[p], i = Math.max(0, Math.min(m.x.length - 1, Math.round((from + k * dt - at - m.t0) / m.interval)));
    ticks.push({ x: m.x[i], y: m.y[i], z: m.z[i], v: [m.vx[i], m.vy[i], m.vz[i]], yaw: m.yaw[i], pitch: m.pitch[i], keys: m.keys[i] });
  }
  // (a file has no times in it: a reader goes by the speed, so where two runs meet that covers the jump)
  seams.forEach((k) => {
    const a = ticks[k - 1], b = ticks[k], far = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z), speed = (Math.hypot(...a.v) + Math.hypot(...b.v)) / 2;
    if (far < 200 && far > speed * dt * 1.4 && speed > 0) for (const t of [a, b]) t.v = t.v.map((v) => (v * far) / (speed * dt));
  });
  // (and by the speeds that are in the splits too: each of those is one that's nowhere else in the file)
  const marked = new Set();
  const speedAt = (t) => {
    const tick = ticks[Math.max(0, Math.min(ticks.length - 1, before + tickOf(t)))];
    if (!marked.has(tick)) {
      marked.add(tick);
      tick.v = tick.v.map((v) => Math.fround(v + 0.0031 * marked.size));
    }
    return tick.v;
  };
  const sub = (p, t) => ({ minorNum: p.cp, timeReached: t, velocityWhenReached: speedAt(t) });
  const staged = shape.some((p) => p.stage > 1), segments = [];
  parts.forEach(({ run, from, to, at }, i) => {
    const its = run.points.filter((p, n) => p.time >= from && p.time < to && (n ? `${p.stage}/${p.cp}` : starts(run)[0].key) !== shape[i].key).map((p) => sub(p, ms(at + p.time - from)));
    const all = [sub(shape[i], at), ...its];
    if (staged || !segments.length) segments.push({ effectiveStartVelocity: speedAt(at), subsegments: all });
    else segments[0].subsegments.push(...all);
  });
  const splits = Buffer.from(`${JSON.stringify({ segments })}\0`), head = Buffer.alloc(HEADER);
  base.copy(head, 0, 0, HEADER);
  head.writeInt32LE(2, 4);
  head.writeBigInt64LE(BigInt(now), 8);
  head.fill(0, 135, 167).write(NAME, 135);
  head.writeDoubleLE(time, 169);
  head.writeInt32LE(ticks.length, 177);
  head[192] = 6;
  if (base.readInt32LE(4) < 2) head[194] = 0;
  const size = Buffer.alloc(4);
  size.writeInt32LE(splits.length);
  const file = Buffer.concat([head, size, splits, stored(movement(ticks, before))]);
  // (what the viewer will make of it)
  const made = replayMovement(file, { zstd: (b) => unstored(b) });
  if (Math.abs(made.x.length - ticks.length) > 1) throw new Error("the runs couldn't be put together");
  return { file, time };
}
// (so making one needs no zstandard)
function unstored(b) {
  const out = [];
  for (let at = 9, last = false; !last; ) {
    const head = b[at] | (b[at + 1] << 8) | (b[at + 2] << 16), n = head >>> 3;
    last = !!(head & 1);
    out.push(b.subarray(at + 3, at + 3 + n));
    at += 3 + n;
  }
  return Buffer.concat(out);
}
