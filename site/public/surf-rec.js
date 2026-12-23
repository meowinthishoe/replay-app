const ENTER = 2, LEAVE = 3, END = 99, FIRST_BONUS = 31;
const round = (v, d) => Math.round(v * 10 ** d) / 10 ** d;
export function readRec(buf, info) {
  const bad = () => new Error("couldn't read this ksf replay");
  if (buf.byteLength < 24) throw bad();
  const dv = new DataView(buf), int = (o) => dv.getInt32(o, true), num = (o) => dv.getFloat32(o, true);
  const format = int(0), ticks = int(8), markCount = int(12);
  if (format !== 2 && format !== 3 || !(ticks > 1 && ticks < 5e6) || !(markCount >= 0 && markCount < 1e5)) throw bad();
  const cells = format === 3 ? int(16) : 10;
  let at = format === 3 ? 24 + Math.max(0, int(20)) * 4 : 16;
  if (cells < 10 || cells > 64) throw bad();
  const marks = [];
  for (let i = 0; i < markCount && at + 524 <= buf.byteLength; i++, at += 524) {
    let name = "";
    for (let c = 0; c < 64; c++) {
      const code = int(at + 12 + c * 4);
      if (code <= 0 || code > 65535) break;
      name += String.fromCharCode(code);
    }
    const n = /^5939(\d{3})$/.exec(name);
    marks.push({ tick: int(at), what: int(at + 4), zone: int(at + 8), n: n ? Number(n[1]) : 0 });
  }
  const size = cells * 4, count = Math.min(ticks, Math.floor((buf.byteLength - at) / size));
  if (count < 2) throw bad();
  const dt = 1 / (info.tickrate || 100), zone = info.zone || 0;
  const stageEnd = (m) => m.n >= 301 && m.n <= 399, bonusEnd = (m) => m.n >= 101 && m.n <= 199 && m.n % 2 === 0;
  const startZone = zone || 1;
  let start = marks.find((m) => m.what === LEAVE && m.zone === startZone && !bonusEnd(m)) || marks.find((m) => zone >= 1 && zone < FIRST_BONUS && m.what === ENTER && m.zone === zone || m.what === LEAVE);
  start = Math.max(0, Math.min(count - 1, start?.tick ?? 0));
  const finish = marks.find((m) => {
    if (m.tick <= start || m.what !== ENTER) return false;
    if (zone >= FIRST_BONUS) return m.zone === zone && (!m.n || bonusEnd(m));
    if (zone) return stageEnd(m) && m.n - 300 === zone || m.zone === zone + 1 || m.zone === END;
    return m.zone === END;
  })?.tick;
  const ran = ((finish ?? count - 1) - start) * dt;
  const time = info.time > 0 && (finish == null ? info.time <= ran + 0.1 : Math.abs(info.time - ran) < 0.1) ? info.time : ran;
  const from = Math.max(0, start - Math.round(2 / dt)), to = Math.min(count - 1, start + Math.ceil(time / dt - 1e-3));
  const move = { map: info.map, mapHash: "", player: info.player || "", interval: dt, runTime: round(time, 3), jumpKey: true, t0: (from - start) * dt, x: [], y: [], z: [], vx: [], vy: [], vz: [], yaw: [], pitch: [], keys: [] };
  const real = (o) => {
    const v = num(o);
    if (!Number.isFinite(v)) throw bad();
    return v;
  };
  for (let i = from; i <= to; i++) {
    const o = at + i * size, b = int(o);
    move.x.push(round(real(o + 4), 2));
    move.y.push(round(real(o + 8), 2));
    move.z.push(round(real(o + 12), 2));
    move.pitch.push(round(real(o + 16), 2));
    move.yaw.push(round((real(o + 20) % 360 + 360) % 360, 2));
    move.vx.push(Math.round(real(o + 28)));
    move.vy.push(Math.round(real(o + 32)));
    move.vz.push(round(real(o + 36), 2));
    move.keys.push((b & 8 ? 1 : 0) | (b & 16 ? 2 : 0) | (b & 512 ? 4 : 0) | (b & 1024 ? 8 : 0) | (b & 2 ? 16 : 0) | (b & 4 ? 32 : 0) | (b & 262144 ? 64 : 0) | (b & 128 ? 128 : 0) | (b & 256 ? 256 : 0));
  }
  const speedAt = (tick) => {
    const o = at + Math.max(0, Math.min(count - 1, tick)) * size;
    return Math.round(Math.hypot(num(o + 28), num(o + 32)));
  };
  const points = [{ stage: 1, cp: 1, label: "start", time: 0, speed: speedAt(start), stats: null }];
  const passed = [];
  let last = 1;
  if (!zone) for (const m of marks) {
    if (m.tick <= start || finish != null && m.tick >= finish || m.what === LEAVE || stageEnd(m) || m.zone <= last || m.zone >= FIRST_BONUS) continue;
    passed.push(m);
    last = m.zone;
  }
  const staged = passed.some((m) => m.what === ENTER);
  for (const m of passed) {
    const left = staged && marks.find((x) => x.what === LEAVE && x.zone === m.zone && x.tick >= m.tick && !stageEnd(x));
    points.push({ stage: staged ? m.zone : 1, cp: staged ? 1 : m.zone, label: staged ? `stage ${m.zone}` : `cp ${m.zone - 1}`, time: round((m.tick - start) * dt, 3), speed: speedAt(left ? left.tick : m.tick), stats: null });
  }
  let maxSpeed = 0, jumps = 0, strafes = 0, side = 0;
  for (let i = Math.max(0, start - from); i < move.x.length; i++) {
    maxSpeed = Math.max(maxSpeed, Math.hypot(move.vx[i], move.vy[i]));
    if (i && move.keys[i] & 16 && move.vz[i] - move.vz[i - 1] > 100 && Math.abs(move.vz[i - 1]) < 30) jumps++;
    const s = move.keys[i] & 12;
    if ((s === 4 || s === 8) && s !== side) strafes++;
    if (s === 4 || s === 8) side = s;
  }
  const run = { date: info.date || null, map: info.map, player: info.player || "", tickrate: Math.round(1 / dt), trackType: zone >= FIRST_BONUS ? 2 : zone ? 1 : 0, trackNum: zone >= FIRST_BONUS ? zone - FIRST_BONUS + 1 : zone || 1, time: round(time, 3), style: 0, stages: staged ? passed.at(-1).zone : 0, stats: { jumps, strafes, maxSpeed: Math.round(maxSpeed), distance: null }, stageStats: [], points };
  return { run, move };
}
