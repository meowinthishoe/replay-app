import { lzmaDecode } from "../lzma.js";
import { toKsf, toMomentum } from "./map-names.js";
export const MIB = 1024 ** 2;
export const MAX_MAP = 512 * MIB;
export const MIRROR = "https://main.fastdl.me";
const NAME = /^surf_[a-z0-9_-]{1,75}$/;
const LINK = /^(?:(?:https?:\/\/)?(?:(?:www\.)?ksf\.surf|(?:[\w-]+\.)?momentum-mod\.org)\/maps\/)?(surf_[a-z0-9_-]{1,75})\/?(?:[?#][^\s\\]*)?$/i;
const SHORT = /^(?!surf_)[a-z0-9][a-z0-9_-]{0,69}$/i;
const OTHER = /^(?:bhop|kz|kzpro|xc|climb|trikz|deathrun|dr|jump|rj|jb|ba|mg|ze|zm|zs|ttt|de|cs|ar|aim|awp|fy|gg|dm|ctf|cp|pl|koth|mvm|tr|tricksurf|conc|df)_/i;
const HASH = /^[0-9a-f]{40}$/;
const CDN = /^https:\/\/cdn\.momentum-mod\.org\/maps\/([a-f0-9-]{36})\.bsp$/;
const IMAGE = /^https:\/\/cdn\.momentum-mod\.org\/img\/[a-f0-9-]{36}-(?:medium|large)\.jpg$/;
export const GAMES = { 240: "Counter-Strike: Source", 440: "Team Fortress 2", 620: "Portal 2", 4465480: "Counter-Strike: Global Offensive" };
export const EDITION = /_(?:retexture|refix|fix(?:ed)?|ksf|njv|final|v[0-9]+|[ab][0-9]+)$/;
const GEOMETRY = [1, 3, 5, 10, 12, 13, 14, 16, 17, 18, 19, 26, 33, 48];
const REQUIRED = /* @__PURE__ */ new Set([1, 3, 12, 13, 14, 18, 19]);
export class Problem extends Error {
  constructor(code, message) {
    super(message);
    this.code = code;
  }
}
export const check = (ok, message = "The source returned incomplete map data. Try again later.") => {
  if (!ok) throw new Problem("integrity", message);
};
export function parseName(value) {
  if (typeof value === "string" && value.length <= 512) {
    const hit = LINK.exec(value.trim());
    if (hit) return hit[1].toLowerCase();
    const short = value.trim();
    if (SHORT.test(short) && !OTHER.test(short)) return "surf_" + short.toLowerCase();
  }
  throw new Problem("input", "Use a ksf.surf/maps/surf_… link or a name like surf_beginner or beginner.");
}
const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
export const sha1 = async (bytes) => hex(await crypto.subtle.digest("SHA-1", bytes));
export const sha256 = async (bytes) => hex(await crypto.subtle.digest("SHA-256", bytes));
export function parseCatalog(text) {
  const lines = text.replace(/^\uFEFF/, "").split(/\r?\n/);
  const head = lines.shift().split(",");
  const col = (k) => head.indexOf(k);
  const [n, h, s, p] = ["mapname", "sha1", "filesize", "filesize_bz2"].map(col);
  check(n >= 0 && h >= 0 && s >= 0 && p >= 0);
  const rows = /* @__PURE__ */ new Map();
  for (const line of lines) {
    if (!line) continue;
    const f = line.split(",");
    const name = f[n], hash = /^([0-9a-f]{40})[g-z]?$/.exec(f[h] || "")?.[1], size = Number(f[s]), packed = Number(f[p]);
    if (!NAME.test(name || "") || !HASH.test(hash || "")) continue;
    if (!(Number.isInteger(size) && Number.isInteger(packed) && size >= 1036 && size <= MAX_MAP && packed > 0 && packed <= MAX_MAP)) continue;
    check(!rows.has(name));
    rows.set(name, [hash, size, packed]);
  }
  check(rows.size);
  return rows;
}
export async function get(url, options = {}) {
  if (!Array.isArray(url)) return getOne(url, options);
  for (let i = 0; ; i++) {
    try {
      return await getOne(url[i], { ...options, longest: i < url.length - 1 ? 4 : void 0 });
    } catch (err) {
      if (i === url.length - 1 || !(err instanceof Problem && err.code === "source") || options.signal?.aborted) throw err;
    }
  }
}
export const waitOf = (headers) => Math.max(0, ...["retry-after", "retry-after-short", "retry-after-long"].map((h) => Number(headers.get(h)) || 0));
const pause = (ms, signal) => new Promise((done, stop) => {
  const quit = () => (clearTimeout(timer), stop(signal.reason));
  const timer = setTimeout(() => (signal?.removeEventListener("abort", quit), done()), ms);
  if (signal?.aborted) quit();
  else signal?.addEventListener("abort", quit, { once: true });
});
async function getOne(url, { limit = 8 * MIB, missingOk = false, onProgress, onWait, signal, timeout = 3e4, longest = 65 } = {}) {
  let res;
  for (let tries = 3; ; tries--) {
    try {
      res = await fetch(url, { signal: signal ? AbortSignal.any([signal, AbortSignal.timeout(timeout)]) : AbortSignal.timeout(timeout), credentials: "omit", referrerPolicy: "no-referrer", cache: "no-store" });
    } catch (err) {
      if (signal?.aborted) throw err;
      throw new Problem("source", "Couldn’t reach a map source. Try again in a moment.");
    }
    const secs = res.status === 429 ? waitOf(res.headers) || 1.5 : 0;
    if (!secs || tries <= 1 || secs > longest) break;
    await res.body?.cancel().catch(() => {
    });
    if (secs > 4) onWait?.(Math.ceil(secs));
    await pause(secs * 1e3, signal);
  }
  if ((res.status === 404 || res.status === 403) && missingOk) {
    await res.body?.cancel().catch(() => {
    });
    return null;
  }
  if (!res.ok) throw new Problem("source", `A map source returned HTTP ${res.status}. Try again later.`);
  const size = Number(res.headers.get("content-length")) || 0;
  check(size <= limit, "The source file is too big for this tool.");
  const out = size ? new Uint8Array(size) : null;
  const parts = [];
  let read = 0;
  const reader = res.body.getReader();
  try {
    for (; ; ) {
      let chunk;
      try {
        chunk = await reader.read();
      } catch (err) {
        if (signal?.aborted) throw err;
        throw new Problem("source", "A download was interrupted. Try again.");
      }
      if (chunk.done) break;
      const v = chunk.value;
      check(read + v.length <= limit, "The source file is too big for this tool.");
      if (out) {
        check(read + v.length <= size, "A download was incomplete. Try again.");
        out.set(v, read);
      } else parts.push(v);
      read += v.length;
      onProgress?.(read, size);
    }
  } finally {
    reader.releaseLock();
  }
  check(read && (!size || read === size), "A download was incomplete. Try again.");
  if (out) return out;
  const all = new Uint8Array(read);
  let at = 0;
  for (const v of parts) all.set(v, at), at += v.length;
  return all;
}
export function lump(bsp, slot) {
  const dv = new DataView(bsp.buffer, bsp.byteOffset, bsp.byteLength);
  const at = 8 + 16 * slot;
  const off = dv.getUint32(at, true), length = dv.getUint32(at + 4, true), expanded = dv.getUint32(at + 12, true);
  check(length <= 64 * MIB && expanded <= 64 * MIB && off + length <= bsp.length);
  if (!length) return new Uint8Array(0);
  check(off >= 1036);
  const data = bsp.subarray(off, off + length);
  if (!expanded) return data;
  check(data.length >= 17 && data[0] === 76 && data[1] === 90 && data[2] === 77 && data[3] === 65);
  const ld = new DataView(data.buffer, data.byteOffset, data.byteLength);
  const raw = ld.getUint32(4, true), packed = ld.getUint32(8, true), dictionary = ld.getUint32(13, true);
  check(raw === expanded && packed === length - 17 && dictionary > 0 && dictionary <= 64 * MIB && data[12] < 225);
  let out;
  try {
    out = lzmaDecode(data, 17, data.subarray(12, 17), expanded);
  } catch {
    check(false);
  }
  check(out.length === expanded);
  return out;
}
export async function geometry(bsp) {
  check(bsp.length >= 1036 && bsp[0] === 86 && bsp[1] === 66 && bsp[2] === 83 && bsp[3] === 80);
  const blocks = [];
  let total = 0;
  for (const slot of GEOMETRY) {
    const block = lump(bsp, slot);
    if (REQUIRED.has(slot)) check(block.length, "The map has incomplete geometry.");
    const head = new Uint8Array(8);
    new DataView(head.buffer).setUint32(0, slot, true);
    new DataView(head.buffer).setUint32(4, block.length, true);
    blocks.push(head, block);
    total += 8 + block.length;
  }
  const all = new Uint8Array(total);
  let at = 0;
  for (const b of blocks) all.set(b, at), at += b.length;
  return sha256(all);
}
export function bunzip2(src, size, onProgress) {
  const out = new Uint8Array(size);
  let pos = 0, buf = 0, live = 0, n = 0;
  const bits = (k) => {
    while (live < k) {
      check(pos < src.length, "The KSF mirror file is cut short.");
      buf = buf << 8 | src[pos++];
      live += 8;
    }
    live -= k;
    return buf >>> live & (1 << k) - 1;
  };
  const bit = () => bits(1);
  const bad = "The KSF mirror file is damaged.";
  let tt = null;
  for (; ; ) {
    check(bits(8) === 66 && bits(8) === 90 && bits(8) === 104, bad);
    const level = bits(8) - 48;
    check(level >= 1 && level <= 9, bad);
    const blockMax = level * 1e5;
    if (!tt || tt.length < blockMax) tt = new Uint32Array(blockMax);
    for (; ; ) {
      onProgress?.(n);
      const m1 = bits(24), m2 = bits(24);
      bits(16), bits(16);
      if (m1 === 1536581 && m2 === 3690640) break;
      check(m1 === 3227993 && m2 === 2511705, bad);
      check(!bit(), bad);
      const origPtr = bits(24);
      const used = bits(16);
      const seqToUnseq = new Uint8Array(256);
      let inUse = 0;
      for (let i = 0; i < 16; i++) {
        if (!(used & 32768 >>> i)) continue;
        const sub = bits(16);
        for (let j = 0; j < 16; j++) if (sub & 32768 >>> j) seqToUnseq[inUse++] = i * 16 + j;
      }
      check(inUse, bad);
      const alpha = inUse + 2;
      const groups = bits(3), selectorCount = bits(15);
      check(groups >= 2 && groups <= 6 && selectorCount >= 1, bad);
      const mtfGroups = [0, 1, 2, 3, 4, 5].slice(0, groups);
      const selectors = new Uint8Array(selectorCount);
      for (let i = 0; i < selectorCount; i++) {
        let j = 0;
        while (bit()) check(++j < groups, bad);
        const v = mtfGroups[j];
        mtfGroups.splice(j, 1);
        mtfGroups.unshift(v);
        selectors[i] = v;
      }
      const tables = [];
      for (let g = 0; g < groups; g++) {
        const len = new Uint8Array(alpha);
        let cur = bits(5);
        for (let i = 0; i < alpha; i++) {
          for (; ; ) {
            check(cur >= 1 && cur <= 20, bad);
            if (!bit()) break;
            cur += bit() ? -1 : 1;
          }
          len[i] = cur;
        }
        let minLen = 32, maxLen = 0;
        for (const l of len) minLen = Math.min(minLen, l), maxLen = Math.max(maxLen, l);
        const perm = new Int32Array(alpha), base = new Int32Array(25), limit = new Int32Array(25);
        let pp = 0;
        for (let i = minLen; i <= maxLen; i++) for (let j = 0; j < alpha; j++) if (len[j] === i) perm[pp++] = j;
        for (let i = 0; i < alpha; i++) base[len[i] + 1]++;
        for (let i = 1; i < 25; i++) base[i] += base[i - 1];
        let vec = 0;
        for (let i = minLen; i <= maxLen; i++) {
          vec += base[i + 1] - base[i];
          limit[i] = vec - 1;
          vec <<= 1;
        }
        for (let i = minLen + 1; i <= maxLen; i++) base[i] = (limit[i - 1] + 1 << 1) - base[i];
        tables.push({ minLen, maxLen, perm, base, limit });
      }
      const mtf = new Uint8Array(256);
      for (let i = 0; i < 256; i++) mtf[i] = i;
      const counts = new Int32Array(256);
      const eob = inUse + 1;
      let count = 0, selector = 0, left = 0, table = null, runPos = 0, run = 0;
      for (; ; ) {
        if (!left) {
          check(selector < selectorCount, bad);
          table = tables[selectors[selector++]];
          left = 50;
        }
        left--;
        let zn = table.minLen, zvec = bits(zn);
        while (zn <= table.maxLen && zvec > table.limit[zn]) zvec = zvec << 1 | bit(), zn++;
        check(zn <= table.maxLen, bad);
        const idx = zvec - table.base[zn];
        check(idx >= 0 && idx < alpha, bad);
        const sym = table.perm[idx];
        if (sym <= 1) {
          if (!runPos) runPos = 1, run = 0;
          run += (sym + 1) * runPos;
          runPos <<= 1;
          check(run <= blockMax, bad);
          continue;
        }
        if (runPos) {
          runPos = 0;
          check(count + run <= blockMax, bad);
          const b2 = seqToUnseq[mtf[0]];
          counts[b2] += run;
          tt.fill(b2, count, count + run);
          count += run;
        }
        if (sym === eob) break;
        const i = sym - 1;
        check(i < inUse && count < blockMax, bad);
        const v = mtf[i];
        mtf.copyWithin(1, 0, i);
        mtf[0] = v;
        const b = seqToUnseq[v];
        counts[b]++;
        tt[count++] = b;
      }
      check(origPtr < count, bad);
      const start = new Int32Array(256);
      for (let i = 0, s = 0; i < 256; i++) start[i] = s, s += counts[i];
      for (let i = 0; i < count; i++) {
        const b = tt[i] & 255;
        tt[start[b]++] |= i << 8;
      }
      let t = tt[origPtr] >>> 8, last = -1, same = 0;
      for (let i = 0; i < count; i++) {
        t = tt[t];
        const b = t & 255;
        t >>>= 8;
        if (same === 4) {
          check(n + b <= size, bad);
          out.fill(last, n, n + b);
          n += b;
          same = 0;
          last = -1;
          continue;
        }
        if (b === last) same++;
        else same = 1, last = b;
        check(n < size, bad);
        out[n++] = b;
      }
    }
    live -= live % 8;
    if (pos >= src.length && live < 8) break;
    if (!(live === 0 && src[pos] === 66)) break;
  }
  check(n === size, "The KSF mirror file doesn’t match its listed size.");
  return out;
}
async function ksfMapHere(bz, size, hash, onProgress) {
  const ksf = bunzip2(bz, size, onProgress);
  if (await sha1(ksf) !== hash) throw new Problem("integrity", "The KSF mirror file failed its checksum.");
  return ksf;
}
export function validateZones(raw) {
  const number = (v) => typeof v === "number" && Number.isFinite(v);
  const region = (r, start) => {
    const pts = r.points;
    check(Array.isArray(pts) && pts.length >= 3);
    check(pts.every((p) => Array.isArray(p) && p.length === 2 && p.every(number)));
    check(number(r.bottom) && number(r.height) && r.height > 0);
    if (start) {
      const pos = r.teleDestPos;
      if (pos !== void 0 && pos !== null) check(Array.isArray(pos) && pos.length === 3 && pos.every(number) && number(r.teleDestYaw));
      else check(typeof r.teleDestTargetname === "string" && r.teleDestTargetname.trim());
    }
  };
  const zone = (item, start = false) => {
    check(Array.isArray(item.regions) && item.regions.length);
    for (const r of item.regions) region(r, start);
  };
  try {
    const data = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(raw));
    check(data.formatVersion === 1, "This zone format isn’t supported yet.");
    const tracks = data.tracks;
    const bonuses = tracks.bonuses ?? [];
    check(Array.isArray(bonuses));
    for (const track of [tracks.main, ...bonuses]) {
      const zones = track.zones;
      zone(zones.end);
      check(Array.isArray(zones.segments) && zones.segments.length);
      for (const segment of zones.segments) {
        const cps = segment.checkpoints;
        check(Array.isArray(cps) && cps.length);
        cps.forEach((cp, i) => zone(cp, i === 0));
        const cancel = segment.cancel ?? [];
        check(Array.isArray(cancel));
        for (const c of cancel) zone(c);
      }
    }
    const segments = tracks.main.zones.segments;
    return { segments: segments.length, bonuses: bonuses.length, checkpoints: segments.reduce((a, s) => a + s.checkpoints.length - 1, 0) };
  } catch (err) {
    if (err instanceof Problem) throw err;
    throw new Problem("integrity", "The release has incomplete zone data.");
  }
}
export function entities(bsp) {
  const text = new TextDecoder("latin1").decode(lump(bsp, 0));
  const list = [];
  for (const block of text.matchAll(/\{([^{}]*)\}/g)) {
    const e = {};
    for (const [, k, v] of block[1].matchAll(/"([^"]*)"\s+"([^"]*)"/g)) if (!(k in e)) e[k] = v;
    list.push(e);
  }
  return list;
}
const SUF = "(?:_?zone|_?trig(?:ger)?|z)?";
const NAMES = [[new RegExp(`^(?:zone_|timer_?(?:zone_)?)?(?:main_?)?(?:map_?)?(start|end)${SUF}$`), (m) => ["main", 0, m[1]]], [/^(start|end)_?(?:map|main)$/, (m) => ["main", 0, m[1]]], [/^linear_?(start|end)$/, (m) => ["main", 0, m[1]]], [/^m(s|e)$/, (m) => ["short", 0, m[1] === "s" ? "start" : "end"]], [new RegExp(`^(?:zone_)?(?:s|stage)_?(\\d{1,2})_?(start|end)?${SUF}$`), (m) => ["stage", Number(m[1]), m[2] || "start"]], [/^(start|end)_?(?:s|stage)_?(\d{1,2})$/, (m) => ["stage", Number(m[2]), m[1]]], [new RegExp(`^(?:zone_)?(?:checkpoint|cp)_?(\\d{1,2})${SUF}$`), (m) => ["cp", Number(m[1]), "start"]], [new RegExp(`^(?:zone_)?(?:b|bonus)_?(\\d{0,2})_?(start|end)${SUF}$`), (m) => ["bonus", Number(m[1] || 1), m[2]]], [/^(?:zone_)?b(\d{1,2})(s|e)$/, (m) => ["bonus", Number(m[1]), m[2] === "s" ? "start" : "end"]], [new RegExp(`^(start|end)_?(?:b|bonus)_?(\\d{0,2})${SUF}$`), (m) => ["bonus", Number(m[2] || 1), m[1]]], [/^(start|end)_b(?:onus)?_?([a-z][a-z0-9]{1,20})$/, (m) => ["bonus", m[2], m[1]]], [/^b(?:onus)?_([a-z][a-z0-9]{1,20})_(start|end)$/, (m) => ["bonus", m[1], m[2]]], [/^([a-z][a-z0-9]{1,20})_bonus_(start|end)$/, (m) => ["bonus", m[1], m[2]]], [/^([a-z0-9]+)_(start|end)_?zone$/, (m) => ["named", m[1], m[2]]]];
const WORDS = /checkpoint|trigger|bonus|finish|stage|start|timer|zone|main|trig|map|end|mod|cp|[sb]|[0-9]+/y;
const FILLER = /* @__PURE__ */ new Set(["zone", "trigger", "trig", "timer", "mod"]);
const wordsOf = (name) => {
  const out = [];
  for (const part of name.split("_")) {
    WORDS.lastIndex = 0;
    while (WORDS.lastIndex < part.length) {
      const at = WORDS.lastIndex, m = WORDS.exec(part);
      if (!m || m.index !== at) return null;
      if (!FILLER.has(m[0])) out.push(m[0] === "finish" ? "end" : m[0]);
    }
  }
  return out;
};
function zoneWords(name) {
  const w = wordsOf(name);
  if (!w?.length) return null;
  const side = w.filter((x) => x === "start" || x === "end");
  if (side.length > 1) return null;
  const rest = w.filter((x) => x !== "start" && x !== "end");
  const s = side[0];
  const num = rest.length === 2 && /^[0-9]+$/.test(rest[1]) ? Number(rest[1]) : null;
  if (!rest.length || rest.length === 1 && (rest[0] === "map" || rest[0] === "main")) return s ? ["main", 0, s] : null;
  if (num === null || num > 99) return rest.length === 1 && (rest[0] === "b" || rest[0] === "bonus") && s ? ["bonus", 1, s] : null;
  if (rest[0] === "s" || rest[0] === "stage") return ["stage", num, s || "start"];
  if (rest[0] === "b" || rest[0] === "bonus") return s ? ["bonus", num, s] : null;
  if ((rest[0] === "cp" || rest[0] === "checkpoint") && !s) return ["cp", num, "start"];
  return null;
}
const zoneName = (name) => {
  for (const [re, f] of NAMES) {
    const m = re.exec(name);
    if (m) return f(m);
  }
  return zoneWords(name);
};
const ZONE_CLASS = /^(?:trigger_(?:multiple|once|soundscape)|momentum_(?:timer|zone)_[a-z_]+)$/;
const TIMER_CLASS = /^trigger_momentum_timer_(start|stop|stage)$/;
const timerKind = (e) => {
  const [, what] = TIMER_CLASS.exec(e.classname);
  const track = Number(e.track_number ?? e.ZoneNumber ?? e.zone_number ?? 0);
  if (!Number.isInteger(track) || track < 0) return null;
  if (what === "stage") return track === 0 && Number(e.stage) >= 2 ? ["stage", Number(e.stage), "start"] : null;
  const side = what === "start" ? "start" : "end";
  return track === 0 ? ["main", 0, side] : ["bonus", track, side];
};
const STILL = /^func_(?:brush|wall|wall_toggle|illusionary_solid|rotating|door|movelinear|breakable)$/;
export function solidAt(bsp, list = entities(bsp)) {
  const planes = new DataView(lump(bsp, 1).slice().buffer), nodes = new DataView(lump(bsp, 5).slice().buffer);
  const leafs = new DataView(lump(bsp, 10).slice().buffer), models = new DataView(lump(bsp, 14).slice().buffer);
  const dv = new DataView(bsp.buffer, bsp.byteOffset, bsp.byteLength);
  const leafSize = dv.getUint32(8 + 16 * 10 + 8, true) === 0 ? 56 : 32;
  const walk = (head, x, y, z) => {
    let n = head;
    for (let i = 0; n >= 0 && i < 4096; i++) {
      const p = nodes.getInt32(n * 32, true) * 20;
      const d = planes.getFloat32(p, true) * x + planes.getFloat32(p + 4, true) * y + planes.getFloat32(p + 8, true) * z - planes.getFloat32(p + 12, true);
      n = nodes.getInt32(n * 32 + (d >= 0 ? 4 : 8), true);
    }
    const at = (-1 - n) * leafSize;
    return n < 0 && at + 4 <= leafs.byteLength && (leafs.getInt32(at, true) & 33636363) !== 0;
  };
  const parts = [{ head: models.getInt32(36, true), o: [0, 0, 0], box: null }];
  for (const e of list) {
    if (!STILL.test(e.classname || "") || !/^\*\d+$/.test(e.model || "")) continue;
    if (e.Solidity === "1" || e.solidity === "1" || e.StartDisabled === "1" || e.startdisabled === "1") continue;
    if (e.angles && e.angles.split(/\s+/).some((a) => Number(a) !== 0)) continue;
    const i = Number(e.model.slice(1)), o = (e.origin || "0 0 0").split(/\s+/).map(Number);
    if (i <= 0 || (i + 1) * 48 > models.byteLength || o.length !== 3 || !o.every(Number.isFinite)) continue;
    const at = (k) => models.getFloat32(i * 48 + k * 4, true);
    parts.push({ head: models.getInt32(i * 48 + 36, true), o, box: [at(0) - 1, at(1) - 1, at(2) - 1, at(3) + 1, at(4) + 1, at(5) + 1] });
  }
  return (x, y, z) => parts.some(({ head, o, box }) => {
    const [lx, ly, lz] = [x - o[0], y - o[1], z - o[2]];
    if (box && (lx < box[0] || lx > box[3] || ly < box[1] || ly > box[4] || lz < box[2] || lz > box[5])) return false;
    return walk(head, lx, ly, lz);
  });
}
function standIn(box, points, solid, own) {
  const [x0, y0, z0, x1, y1, z1] = box;
  if (own) return { teleDestPos: [own.x, own.y, own.z], teleDestYaw: own.yaw };
  for (const p of points) {
    if (inBox(box, p, 32)) return { teleDestPos: [p.x, p.y, p.z], teleDestYaw: p.yaw };
  }
  const roomy = (x, y, z) => {
    for (let dz = 1; dz <= 72; dz += 4) for (const [dx, dy] of [[0, 0], [-16, -16], [16, -16], [-16, 16], [16, 16]]) if (solid(x + dx, y + dy, z + dz)) return false;
    return true;
  };
  const tries = [[0.5, 0.5]];
  for (const a of [0.25, 0.5, 0.75]) for (const b of [0.25, 0.5, 0.75]) if (a !== 0.5 || b !== 0.5) tries.push([a, b]);
  for (const [a, b] of tries) {
    const x = x0 + (x1 - x0) * a, y = y0 + (y1 - y0) * b;
    for (let z = Math.floor(z1) - 1; z >= z0 - 64; z--) {
      if (!solid(x, y, z) || solid(x, y, z + 1)) continue;
      if (z + 1 > z1 - 16) break;
      if (roomy(x, y, z)) return { teleDestPos: [Math.round(x), Math.round(y), z + 1], teleDestYaw: 0 };
      break;
    }
  }
  for (const p of points) if (inBox(box, p, 128)) return { teleDestPos: [p.x, p.y, p.z], teleDestYaw: p.yaw };
  const over = points.filter((p) => inBox(box, p, 512)).sort((a, b) => a.z - b.z);
  for (const p of over) {
    let clear = true;
    for (let z = p.z; z > z1 && clear; z -= 8) clear = !solid(p.x, p.y, z);
    if (clear) return { teleDestPos: [p.x, p.y, p.z], teleDestYaw: p.yaw };
  }
  return null;
}
function floorIn([x0, y0, z0, x1, y1, z1], solid) {
  for (const a of [0.25, 0.5, 0.75]) for (const b of [0.25, 0.5, 0.75]) {
    const x = x0 + (x1 - x0) * a, y = y0 + (y1 - y0) * b;
    for (let z = Math.floor(z1) - 1; z >= z0 - 64; z -= 2) if (solid(x, y, z) && !solid(x, y, z + 2)) return true;
  }
  return false;
}
const inBox = ([x0, y0, z0, x1, y1, z1], p, above = 0) => p.x >= x0 && p.x <= x1 && p.y >= y0 && p.y <= y1 && p.z >= z0 - 2 && p.z <= z1 + above;
function runSpot(box, run) {
  if (!Array.isArray(run?.s) || run.s.length !== 4 || !Array.isArray(run.sx) || run.sx.length !== 6 || !run.s.every(Number.isFinite) || !run.sx.every(Number.isFinite)) return null;
  const near = (p) => p[0] >= box[0] - 48 && p[0] <= box[3] + 48 && p[1] >= box[1] - 48 && p[1] <= box[4] + 48 && p[2] >= box[2] - 120 && p[2] <= box[5] + 48;
  return near(run.s) || near(run.sx) ? { teleDestPos: run.s.slice(0, 3), teleDestYaw: run.s[3] } : null;
}
function spawnPoints(list) {
  const points = [];
  for (const e of list) {
    if (!/^info_(?:teleport_destination|player_(?:counterterrorist|terrorist|start))$/.test(e.classname || "")) continue;
    const o = (e.origin || "").split(/\s+/).map(Number), a = (e.angles || "0 0 0").split(/\s+/).map(Number);
    if (o.length === 3 && o.every(Number.isFinite)) points.push({ x: o[0], y: o[1], z: o[2], yaw: Number.isFinite(a[1]) ? a[1] : 0, name: (e.targetname || "").toLowerCase() });
  }
  return points;
}
const startBoxes = (z) => z.zones.tracks.main.zones.segments[0].checkpoints[0].regions.map((r) => {
  const xs = r.points.map((p) => p[0]), ys = r.points.map((p) => p[1]);
  return [Math.min(...xs), Math.min(...ys), r.bottom, Math.max(...xs), Math.max(...ys), r.bottom + r.height];
});
const overlaps = (a, b) => a[0] < b[3] && b[0] < a[3] && a[1] < b[4] && b[1] < a[4] && a[2] < b[5] && b[2] < a[5];
export function mapZones(bsp, map = "", run = null) {
  const list = entities(bsp);
  const models = new DataView(lump(bsp, 14).slice().buffer);
  const found = { main: /* @__PURE__ */ new Map(), short: /* @__PURE__ */ new Map(), stage: /* @__PURE__ */ new Map(), cp: /* @__PURE__ */ new Map(), bonus: /* @__PURE__ */ new Map(), named: /* @__PURE__ */ new Map() };
  const names = /* @__PURE__ */ new Map();
  const seen = /* @__PURE__ */ new Set();
  for (const e of list) {
    if (!/^\*\d+$/.test(e.model || "")) continue;
    const timer = TIMER_CLASS.test(e.classname || "");
    if (!timer && (!ZONE_CLASS.test(e.classname || "") || !e.targetname)) continue;
    const name = timer ? e.classname : e.targetname.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "");
    const kind = timer ? timerKind(e) : zoneName(name);
    if (!kind) continue;
    const i = Number(e.model.slice(1));
    if (i <= 0 || (i + 1) * 48 > models.byteLength) continue;
    const o = (e.origin || "0 0 0").split(/\s+/).map(Number);
    if (o.length !== 3 || !o.every(Number.isFinite)) continue;
    const at = (k) => models.getFloat32(i * 48 + k * 4, true);
    const box = [o[0] + at(0), o[1] + at(1), o[2] + at(2), o[0] + at(3), o[1] + at(4), o[2] + at(5)];
    if (!box.every(Number.isFinite) || box[3] - box[0] < 1 || box[4] - box[1] < 1 || box[5] - box[2] < 1) continue;
    const [what, which, side] = kind;
    const key = `${what}:${which}:${side}:${box.join(",")}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const group = found[what];
    if (!group.has(which)) group.set(which, { start: [], end: [] });
    group.get(which)[side].push(box);
    names.set(box, e.targetname || e.classname);
  }
  const points = spawnPoints(list);
  const main = found.main.get(0) || { start: [], end: [] };
  const short = found.short.get(0);
  if (short && !main.start.length && !main.end.length) main.start.push(...short.start), main.end.push(...short.end);
  const own = /* @__PURE__ */ new Map();
  const mapName = map.toLowerCase().replace(/^surf_/, "").replace(/[^a-z0-9]+/g, "");
  const pairs = [...found.named].filter(([, z]) => z.start.length && z.end.length);
  for (const [n, z] of found.named) {
    if (n !== mapName && !(pairs.length === 1 && pairs[0][0] === n && !main.start.length && !main.end.length)) continue;
    const re = new RegExp(`^${n}_?(?:spawn|start|tele|dest(?:ination)?)?$`);
    for (const b of z.start) {
      const p = points.find((q) => re.test(q.name) && inBox([b[0] - 512, b[1] - 512, b[2], b[3] + 512, b[4] + 512, b[5]], q, 32));
      if (p) own.set(b, p);
    }
    main.start.push(...z.start);
    main.end.push(...z.end);
  }
  for (const [n, z] of pairs) {
    if (n === mapName || main.start.includes(z.start[0])) continue;
    const nums = new Set(points.filter((p) => z.start.some((b) => inBox(b, p, 32))).map((p) => /^b(?:onus)?_?(\d{1,2})(?:_?start)?$/.exec(p.name)?.[1]).filter(Boolean).map(Number));
    if (nums.size !== 1) continue;
    const k = [...nums][0];
    if (!found.bonus.has(k)) found.bonus.set(k, z);
  }
  let starts = main.start;
  const s1 = found.stage.get(1)?.start || [];
  if (s1.length) {
    if (starts.length && !s1.every((b) => starts.some((c) => overlaps(b, c)))) return null;
    if (!starts.length) starts = s1;
  }
  const stageNums = [...found.stage].filter(([n, z]) => n >= 2 && z.start.length).map(([n]) => n).sort((a, b) => a - b);
  if (stageNums.some((n, i) => n !== i + 2)) return null;
  let ends = main.end;
  if (!ends.length) ends = found.stage.get(stageNums.at(-1) ?? 1)?.end || [];
  if (!starts.length || !ends.length) return null;
  const solid = solidAt(bsp, list);
  const used = /* @__PURE__ */ new Set();
  const zone = (boxes, start, main2 = false) => {
    for (const b of boxes) used.add(names.get(b));
    const shape = (box) => ({ points: [[box[0], box[1]], [box[3], box[1]], [box[3], box[4]], [box[0], box[4]]], bottom: box[2], height: box[5] - box[2] });
    if (!start) return { regions: boxes.map(shape) };
    const spots = boxes.map((b) => standIn(b, points, solid, own.get(b)) || (main2 ? runSpot(b, run) : null));
    const any = spots.find(Boolean);
    if (!any) return null;
    return { regions: boxes.map((b, i) => ({ ...shape(b), ...spots[i] || any, safeHeight: 0 })) };
  };
  const segment = (checkpoints) => ({ limitStartGroundSpeed: true, checkpointsRequired: true, checkpointsOrdered: true, checkpoints });
  const segments = [];
  const first = zone(starts, true, true);
  if (!first) return null;
  const cpNums = [...found.cp.keys()].sort((a, b) => a - b);
  const cps = !stageNums.length && cpNums.length && cpNums.every((n, i) => n === i + 1) ? cpNums.map((n) => zone(found.cp.get(n).start, false)) : [];
  segments.push(segment([first, ...cps]));
  for (const n of stageNums) {
    const z = zone(found.stage.get(n).start, true);
    if (!z) return null;
    segments.push(segment([z]));
  }
  const end = zone(ends, false);
  const bonusKeys = [...found.bonus.keys()].sort((a, b) => typeof a === typeof b ? a < b ? -1 : a > b ? 1 : 0 : typeof a === "number" ? -1 : 1);
  const bonuses = [];
  for (const k of bonusKeys) {
    const b = found.bonus.get(k);
    if (!b.start.length || !b.end.length) continue;
    const s = zone(b.start, true);
    if (!s) continue;
    bonuses.push({ zones: { segments: [segment([s])], end: zone(b.end, false) }, defragModifiers: 0 });
  }
  const zones = { formatVersion: 1, dataTimestamp: Date.now(), tracks: { main: { zones: { segments, end }, stagesEndAtStageStarts: true }, bonuses } };
  return { zones, stats: { segments: segments.length, checkpoints: cps.length, bonuses: bonuses.length }, from: [...used].filter(Boolean).sort() };
}
export function serverZones(bsp, sets, layout, own = null, run = null) {
  if (!sets?.length) return null;
  const list = entities(bsp);
  const solid = solidAt(bsp, list);
  const points = spawnPoints(list);
  const world = new DataView(lump(bsp, 14).slice().buffer);
  const bounds = [0, 1, 2, 3, 4, 5].map((k) => world.getFloat32(k * 4, true));
  const open = (b) => {
    for (const fx of [0.25, 0.5, 0.75]) for (const fy of [0.25, 0.5, 0.75]) for (const fz of [0.2, 0.5, 0.8]) {
      if (!solid(b[0] + (b[3] - b[0]) * fx, b[1] + (b[4] - b[1]) * fy, b[2] + (b[5] - b[2]) * fz)) return true;
    }
    return false;
  };
  const inWorld = (b) => b[0] >= bounds[0] - 64 && b[1] >= bounds[1] - 64 && b[2] >= bounds[2] - 64 && b[3] <= bounds[3] + 64 && b[4] <= bounds[4] + 64 && b[5] <= bounds[5] + 64;
  const shape = (b) => ({ points: [[b[0], b[1]], [b[3], b[1]], [b[3], b[4]], [b[0], b[4]]], bottom: b[2], height: b[5] - b[2] });
  const startZone = (boxes, main = false) => {
    const spots = boxes.map((b) => standIn(b, points, solid) || (main ? runSpot(b, run) : null));
    const any = spots.find(Boolean);
    return any && { regions: boxes.map((b, i) => ({ ...shape(b), ...spots[i] || any, safeHeight: 0 })) };
  };
  const segment = (checkpoints) => ({ limitStartGroundSpeed: true, checkpointsRequired: true, checkpointsOrdered: true, checkpoints });
  let best = null, bestScore = -1;
  set: for (let n = 0; n < sets.length; n++) {
    const groups = /* @__PURE__ */ new Map();
    for (const r of sets[n]) {
      if (!Array.isArray(r) || r.length !== 9 || !r.every(Number.isFinite)) continue set;
      const [type, id, group, ax, ay, az, bx, by, bz] = r;
      const box = [Math.min(ax, bx), Math.min(ay, by), Math.min(az, bz), Math.max(ax, bx), Math.max(ay, by), Math.max(az, bz)];
      if (!groups.has(group)) groups.set(group, { start: [], end: [], stage: /* @__PURE__ */ new Map(), cp: /* @__PURE__ */ new Map(), bad: false });
      const g = groups.get(group);
      if (box[3] - box[0] < 1 || box[4] - box[1] < 1 || box[5] - box[2] < 1 || !inWorld(box)) {
        if (group === 0) continue set;
        g.bad = true;
        continue;
      }
      if (type === 1) g.start.push(box);
      else if (type === 2) g.end.push(box);
      else if (type === 3) (g.stage.get(id + 2) || g.stage.set(id + 2, []).get(id + 2)).push(box);
      else if (type === 4) (g.cp.get(id + 1) || g.cp.set(id + 1, []).get(id + 1)).push(box);
    }
    const main = groups.get(0);
    if (!main?.start.length || !main.end.length || !main.end.every(open)) continue;
    if (own && !main.start.some((b) => startBoxes(own).some((c) => overlaps([b[0], b[1], b[2] - 8, b[3], b[4], b[5] + 8], c)))) continue;
    const stageNums = [...main.stage.keys()].sort((a, b) => a - b);
    if (stageNums.some((k, i) => k !== i + 2)) continue;
    const first = startZone(main.start, true);
    if (!first) continue;
    let fits = 1;
    const likeKsf = !layout || (layout[0] ? stageNums.length === 0 : stageNums.length + 1 === layout[1]);
    let stages = stageNums.map((k) => startZone(main.stage.get(k)));
    let cps = [];
    if (stages.every(Boolean)) fits += stages.length;
    else {
      if (!stageNums.every((k) => main.stage.get(k).every(open))) continue;
      fits += stages.filter(Boolean).length;
      cps = stageNums.map((k) => ({ regions: main.stage.get(k).map(shape) }));
      stages = [];
    }
    const cpNums = [...main.cp.keys()].sort((a, b) => a - b);
    if (!stageNums.length && cpNums.length && cpNums.every((k, i) => k === i + 1) && cpNums.every((k) => main.cp.get(k).every(open))) {
      cps = cpNums.map((k) => ({ regions: main.cp.get(k).map(shape) }));
    }
    const segments = [segment([first, ...cps]), ...stages.map((z) => segment([z]))];
    const bonuses = [];
    const bonusGroups = [...groups.keys()].filter((k) => k > 0).sort((a, b) => a - b);
    for (const k of bonusGroups) {
      const g = groups.get(k);
      if (g.bad || !g.start.length || !g.end.length || !g.end.every(open)) continue;
      const s = startZone(g.start);
      if (s) bonuses.push({ zones: { segments: [segment([s])], end: { regions: g.end.map(shape) } }, defragModifiers: 0 });
    }
    fits += bonuses.length;
    if (bonusGroups.length >= 2 && bonuses.length * 2 < bonusGroups.length) continue;
    if (layout && layout[2] > 0 && bonusGroups.length === layout[2] && bonuses.length < bonusGroups.length) continue;
    const nearSpawn = main.start.some((b) => points.some((p) => inBox([b[0] - 768, b[1] - 768, b[2] - 256, b[3] + 768, b[4] + 768, b[5] + 256], p)));
    const spotIn = main.start.some((b) => points.some((p) => inBox(b, p, 128)));
    const onFloor = main.start.some((b) => {
      const x = (b[0] + b[3]) / 2, y = (b[1] + b[4]) / 2;
      for (let z = b[2] + 2; z >= b[2] - 24; z -= 2) if (solid(x, y, z) && !solid(x, y, z + 2)) return true;
      return false;
    });
    if (fits < 2 && !(nearSpawn && (spotIn || onFloor || main.end.some((b) => floorIn(b, solid))))) continue;
    const zones = { formatVersion: 1, dataTimestamp: Date.now(), tracks: { main: { zones: { segments, end: { regions: main.end.map(shape) } }, stagesEndAtStageStarts: true }, bonuses } };
    const score = (likeKsf ? 4 : 0) + (layout && layout[0] && cps.length === layout[1] ? 2 : 0) + (layout && bonuses.length === layout[2] ? 1 : 0);
    if (score > bestScore) {
      bestScore = score;
      best = { zones, stats: { segments: segments.length, checkpoints: cps.length, bonuses: bonuses.length }, set: n, likeKsf };
    }
  }
  return best;
}
const HULL = 16, TALL = 72;
export function runZones(bsp, run) {
  if (!run || !Array.isArray(run.s) || !Array.isArray(run.sb) || !Array.isArray(run.e)) return null;
  if ([run.st, run.cp, run.p].some((a) => a !== void 0 && !Array.isArray(a))) return null;
  if (run.sa !== void 0 && (!Array.isArray(run.sa) || run.sa.length !== 6 || !run.sa.every(Number.isFinite))) return null;
  const nums = [run.s, run.sb, run.sx, run.e, ...run.st || [], ...run.cp || [], ...run.p || []];
  if (nums.some((a) => !Array.isArray(a) || !a.every(Number.isFinite))) return null;
  if (run.s.length !== 4 || run.sb.length !== 6 || run.sx.length !== 6 || run.e.length !== 12) return null;
  if ((run.st || []).some((x) => x.length !== 20) || (run.cp || []).some((x) => x.length !== 7) || (run.p || []).some((x) => x.length % 3)) return null;
  const stages = run.st || [];
  if (stages.some((s, i) => s[0] !== i + 2)) return null;
  const list = entities(bsp);
  const solid = solidAt(bsp, list);
  const points = spawnPoints(list);
  const world = new DataView(lump(bsp, 14).slice().buffer);
  const bounds = [0, 1, 2, 3, 4, 5].map((k) => world.getFloat32(k * 4, true));
  const inWorld = (p) => p.every((v, k) => v >= bounds[k] - 64 && v <= bounds[k + 3] + 64);
  const stripOpen = (b, f, at) => {
    const axis = f % 3, other = axis === 0 ? 1 : 0;
    for (const fo of [0.1, 0.3, 0.5, 0.7, 0.9]) for (const fz of [0.35, 0.6, 0.85]) {
      const p = [0, 0, 0];
      p[axis] = at;
      p[other] = b[other] + (b[other + 3] - b[other]) * fo;
      p[2] = b[2] + (b[5] - b[2]) * fz;
      if (solid(p[0], p[1], p[2])) return false;
    }
    return true;
  };
  const widen = (box, keep, max) => {
    const b = box.slice();
    for (const f of [0, 1, 3, 4]) {
      if (keep.has(f)) continue;
      const dir = f < 3 ? -1 : 1;
      for (let d = 0; d < max; d += 16) {
        const at = b[f] + dir * 16;
        if (!stripOpen(b, f, at)) break;
        b[f] = at;
      }
    }
    return b;
  };
  const pieces = run.p || [];
  const touched = (b) => {
    const lo = [b[0] - HULL, b[1] - HULL, b[2] - TALL], hi = [b[3] + HULL, b[4] + HULL, b[5]];
    for (const q of pieces) {
      for (let i = 0; i < q.length; i += 3) {
        const a = [q[i], q[i + 1], q[i + 2]], c = i + 3 < q.length ? [q[i + 3], q[i + 4], q[i + 5]] : a;
        let t0 = 0, t1 = 1;
        for (let k = 0; k < 3 && t0 <= t1; k++) {
          const d = c[k] - a[k];
          if (d === 0) {
            if (a[k] <= lo[k] || a[k] >= hi[k]) t1 = -1;
          } else {
            let u = (lo[k] - a[k]) / d, v = (hi[k] - a[k]) / d;
            if (u > v) [u, v] = [v, u];
            t0 = Math.max(t0, u), t1 = Math.min(t1, v);
          }
        }
        if (t0 < t1) return true;
      }
    }
    return false;
  };
  const edge = (f, a, c) => (a + c) / 2 + (f === 2 ? TALL : f === 5 ? 0 : f < 3 ? HULL : -HULL);
  const crossed = (box, a, c, spot) => {
    const d = c.map((v, k) => v - a[k]);
    let best = -1, most = 0;
    for (const strict of [true, false]) {
      for (let k = 0; k < 3; k++) {
        if (!d[k]) continue;
        const f = d[k] < 0 ? k : k + 3, room = f < 3 ? a[k] - box[k] : box[k + 3] - a[k], at = edge(f, a[k], c[k]);
        const inside = (v) => f === 2 ? v + TALL > at : f === 5 ? v < at : f < 3 ? v + HULL > at : v - HULL < at;
        const holds = inside(spot[k]) && inside(f < 3 ? box[k] : box[k + 3]);
        if ((!strict || room <= Math.abs(d[k]) + 2 && holds) && Math.abs(d[k]) > most) best = f, most = Math.abs(d[k]);
      }
      if (best >= 0) break;
    }
    return new Set(best >= 0 ? [best] : []);
  };
  const deep = (b, set) => {
    for (const f of set) {
      const o = (f + 3) % 6;
      if (set.has(o)) continue;
      b[o] = f < 3 ? Math.max(b[o], b[f] + 64) : Math.min(b[o], b[f] - 64);
    }
  };
  const shape = (b) => ({ points: [[b[0], b[1]], [b[3], b[1]], [b[3], b[4]], [b[0], b[4]]], bottom: b[2], height: b[5] - b[2] });
  const sane = (b) => b.every(Number.isFinite) && b[3] - b[0] >= 8 && b[4] - b[1] >= 8 && b[5] - b[2] >= 8 && inWorld(b.slice(0, 3)) && inWorld(b.slice(3));
  const fit = (b, keep, max) => {
    if (!sane(b)) return null;
    const wide = widen(b, keep, max);
    return sane(wide) && !touched(wide) ? wide : touched(b) ? null : b;
  };
  const start = (spot, yaw, path, exit, last, own, before = null) => {
    const keep = crossed(path, last, exit, spot);
    let b = [path[0] - HULL, path[1] - HULL, path[2] - 8, path[3] + HULL, path[4] + HULL, Math.max(path[5] + TALL, path[2] + 128)];
    for (const f of keep) {
      const k = f % 3, dir = f < 3 ? -1 : 1;
      const inside = own && dir * (exit[k] - path[f]) > 0 && dir * (path[f] - (last[k] + exit[k]) / 2) >= 0 ? path[f] : last[k];
      b[f] = edge(f, inside, exit[k]);
    }
    deep(b, keep);
    const moved = before ? Math.hypot(spot[0] - before[0], spot[1] - before[1], spot[2] - before[2]) : 0;
    if (moved > 0 && moved < 300) {
      const into = new Set(keep), c = b.slice();
      for (const f of [...crossed(path, spot, before, last)]) {
        if (into.has(f)) continue;
        into.add(f);
        c[f] = edge(f, spot[f % 3], before[f % 3]);
        if (f === 5) for (const [x2, y2, z2, next] of pieces) {
          if (next === void 0 && Math.abs(x2 - spot[0]) < 32 && Math.abs(y2 - spot[1]) < 32 && z2 > spot[2] && z2 < c[f]) c[f] = (z2 + spot[2]) / 2;
        }
      }
      deep(c, into);
      if (sane(c)) b = c, keep.clear(), into.forEach((f) => keep.add(f));
    }
    b = fit(b, keep, 384);
    if (!b) return null;
    const dest = !own && points.find((p) => inBox(b, p, 32));
    const at = dest ? { teleDestPos: [dest.x, dest.y, dest.z], teleDestYaw: dest.yaw } : { teleDestPos: spot, teleDestYaw: yaw };
    const [x, y, z] = at.teleDestPos;
    if (solid(x, y, z + 2) || solid(x, y, z + 36)) return null;
    return { regions: [{ ...shape(b), ...at, safeHeight: 0 }] };
  };
  const segment = (checkpoints, required = true) => ({ limitStartGroundSpeed: true, checkpointsRequired: required, checkpointsOrdered: true, checkpoints });
  const first = start(run.s.slice(0, 3), run.s[3], run.sb, run.sx.slice(0, 3), run.sx.slice(3), true);
  if (!first) return null;
  if (run.sa) {
    const [x0, y0, z0, x1, y1, z1] = run.sa;
    const b = [x0 - HULL, y0 - HULL, z0 - 8, x1 + HULL, y1 + HULL, z1 + TALL];
    const [x, y, z] = run.sx;
    const axis = Math.abs(x - run.sx[3]) >= Math.abs(y - run.sx[4]) ? 0 : 1;
    if (run.sx[axis] > run.sx[axis + 3]) b[axis] -= 2 * HULL;
    else b[axis + 3] += 2 * HULL;
    const hit = x + HULL > b[0] && x - HULL < b[3] && y + HULL > b[1] && y - HULL < b[4] && z + TALL > b[2] && z < b[5];
    if (!hit && sane(b) && !touched(b)) first.regions.push({ ...first.regions[0], ...shape(b) });
  }
  const [tx, ty, tz, px, py, pz] = run.e;
  const eb = run.e.slice(6);
  const came = crossed(eb, [tx, ty, tz], [px, py, pz], [tx, ty, tz]);
  let end = [eb[0] - HULL, eb[1] - HULL, eb[2] - 8, eb[3] + HULL, eb[4] + HULL, eb[5] + TALL];
  for (const f of came) end[f] = edge(f, [tx, ty, tz][f % 3], [px, py, pz][f % 3]);
  deep(end, came);
  end = fit(end, came, 512);
  if (!end) return null;
  const segments = [];
  const cps = [];
  if (!stages.length) {
    for (const c of [...run.cp || []].sort((a, b) => a[0] - b[0])) {
      const [, x, y, z, vx, vy, vz] = c;
      const v = [vx, vy, vz].map(Math.abs);
      const axis = v.indexOf(Math.max(...v));
      if (!(v[axis] > 0)) continue;
      let b = [x - HULL, y - HULL, z - 8, x + HULL, y + HULL, z + TALL];
      b[axis] = [x, y, z][axis] - 32;
      b[axis + 3] = [x, y, z][axis] + 32;
      b = widen(b, /* @__PURE__ */ new Set([axis, axis + 3]), 1024);
      if (axis !== 2) b[2] -= 128, b[5] += 128;
      if (sane(b)) cps.push({ regions: [shape(b)] });
    }
  }
  segments.push(segment([first, ...cps], !cps.length));
  const instantStage = (spot, yaw) => {
    const [x, y, z] = spot;
    for (const e of list) {
      if (e.classname !== "trigger_multiple" || !/^stage_[a-z0-9_]+_start$/i.test(e.targetname || "") || !/^\*\d+$/.test(e.model || "")) continue;
      const i = Number(e.model.slice(1)), o = (e.origin || "0 0 0").split(/\s+/).map(Number);
      if (!i || (i + 1) * 48 > world.byteLength || o.length !== 3) continue;
      const b = Array.from({ length: 6 }, (_, k) => world.getFloat32(i * 48 + k * 4, true) + o[k % 3]);
      if (sane(b) && inBox(b, { x, y, z }) && !touched(b) && !solid(x, y, z + 2) && !solid(x, y, z + 36)) {
        return { regions: [{ ...shape(b), teleDestPos: spot, teleDestYaw: yaw, safeHeight: 0 }] };
      }
    }
    return null;
  };
  for (const s of stages) {
    const spot = s.slice(1, 4);
    const instant = spot.every((v, k) => v === s[5 + k] && v === s[8 + k]) && Math.hypot(...spot.map((v, k) => v - s[11 + k])) > 300;
    const z = instant ? instantStage(spot, s[4]) : start(spot, s[4], s.slice(5, 11), s.slice(11, 14), s.slice(14, 17), false, s.slice(17, 20));
    if (!z) return null;
    segments.push(segment([z]));
  }
  const zones = { formatVersion: 1, dataTimestamp: Date.now(), tracks: { main: { zones: { segments, end: { regions: [shape(end)] } }, stagesEndAtStageStarts: true }, bonuses: [] } };
  return { zones, stats: { segments: segments.length, checkpoints: cps.length, bonuses: 0 } };
}
const BOOST = /^"On[A-Za-z]+"\s+"[^"]*,AddOutput,basevelocity [^"]*"\s*$/m;
export function fixBoosters(bsp) {
  const text = new TextDecoder("latin1").decode(lump(bsp, 0)).replace(/\0+$/, "");
  let count = 0;
  const out = text.replace(/\{[^{}]*\}/g, (block) => {
    if (!/^"classname"\s+"trigger_multiple"\s*$/m.test(block) || !BOOST.test(block) || /"[^"]*"\s+"!self,Disable,/.test(block)) return block;
    count++;
    return block.replace(/\}$/, '"OnEndTouch" "!self,Disable,,0,-1"\n"OnEndTouch" "!self,Enable,,1,-1"\n}');
  });
  if (!count) return null;
  const ents = new Uint8Array(out.length + 1);
  for (let i = 0; i < out.length; i++) ents[i] = out.charCodeAt(i) & 255;
  const pad = (4 - bsp.length % 4) % 4;
  const head = bsp.slice(0, 8 + 64 * 16 + 4);
  const dv = new DataView(head.buffer);
  dv.setInt32(8, bsp.length + pad, true);
  dv.setInt32(12, ents.length, true);
  dv.setInt32(16, 0, true);
  dv.setInt32(20, 0, true);
  return { chunks: [head, bsp.subarray(head.length), new Uint8Array(pad), ents], count };
}
const CRC = (() => {
  const t = new Int32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 3988292384 ^ c >>> 1 : c >>> 1;
    t[n] = c;
  }
  return t;
})();
export function crc32(bytes) {
  let c = -1;
  for (const b of Array.isArray(bytes) ? bytes : [bytes]) for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 255] ^ c >>> 8;
  return (c ^ -1) >>> 0;
}
export function zip(files, when = /* @__PURE__ */ new Date()) {
  const time = when.getHours() << 11 | when.getMinutes() << 5 | when.getSeconds() >> 1;
  const date = when.getFullYear() - 1980 << 9 | when.getMonth() + 1 << 5 | when.getDate();
  const parts = [], central = [];
  let offset = 0;
  for (const f of files) {
    const name = new TextEncoder().encode(f.name);
    const chunks = Array.isArray(f.data) ? f.data : [f.data];
    const crc = crc32(chunks), size = chunks.reduce((a, c) => a + c.length, 0);
    check(size < 4294967295 && offset < 4294967295);
    const local = new DataView(new ArrayBuffer(30));
    local.setUint32(0, 67324752, true);
    local.setUint16(4, 10, true);
    local.setUint16(10, time, true);
    local.setUint16(12, date, true);
    local.setUint32(14, crc, true);
    local.setUint32(18, size, true);
    local.setUint32(22, size, true);
    local.setUint16(26, name.length, true);
    const entry = new DataView(new ArrayBuffer(46));
    entry.setUint32(0, 33639248, true);
    entry.setUint16(4, 20, true);
    entry.setUint16(6, 10, true);
    entry.setUint16(12, time, true);
    entry.setUint16(14, date, true);
    entry.setUint32(16, crc, true);
    entry.setUint32(20, size, true);
    entry.setUint32(24, size, true);
    entry.setUint16(28, name.length, true);
    entry.setUint32(42, offset, true);
    parts.push(new Uint8Array(local.buffer), name, ...chunks);
    central.push(new Uint8Array(entry.buffer), name);
    offset += 30 + name.length + size;
  }
  const dirSize = central.reduce((a, p) => a + p.length, 0);
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 101010256, true);
  end.setUint16(8, files.length, true);
  end.setUint16(10, files.length, true);
  end.setUint32(12, dirSize, true);
  end.setUint32(16, offset, true);
  return [...parts, ...central, new Uint8Array(end.buffer)];
}
export const DIRECT = { map: (name) => `https://api.momentum-mod.org/v1/maps/${name}?expand=info,currentVersion,leaderboards,credits`, zones: (id) => `https://api.momentum-mod.org/v1/maps/${id}/zones`, bsp: (uuid) => `https://cdn.momentum-mod.org/maps/${uuid}.bsp` };
export async function release(name, { urls = DIRECT, signal, onWait } = {}) {
  check(NAME.test(name));
  const raw = await get(urls.map(name), { missingOk: true, signal, onWait });
  if (!raw) return null;
  let data;
  try {
    data = JSON.parse(new TextDecoder().decode(raw));
  } catch {
    check(false);
  }
  if (data?.name !== name || data.status !== 0) return null;
  check(Number.isInteger(data.id) && data.id > 0);
  const v = data.currentVersion;
  check(v && v.id === data.currentVersionID && Number.isInteger(v.versionNum));
  check(HASH.test(v.bspHash || "") && HASH.test(v.zoneHash || ""));
  check(CDN.test(v.downloadURL || ""));
  const board = (data.leaderboards || []).find((b) => b.gamemode === 1 && b.trackType === 0 && b.style === 0);
  if (!board) return null;
  data.tier = board.tier ?? null;
  return data;
}
export async function build(input, { urls = DIRECT, catalog, proofs, zoneSets, report = () => {
}, signal, ksfMap = ksfMapHere }) {
  let name = parseName(input);
  report("lookup", "Checking the KSF map index");
  const index = await catalog();
  if (!index.has(name)) name = toKsf(name);
  const entry = index.get(name);
  if (!entry) throw new Problem("unknown", "This name isn’t in the KSF mirror index. Check the link. Newly added maps can take time to appear.");
  const [hash, size, packed] = entry;
  let ksfP = null;
  const ksf = () => ksfP ||= (async () => {
    check(size <= MAX_MAP, "This map is too large to prepare here.");
    const bz = await get(`${MIRROR}/h2/${hash}/${name}.bsp.bz2`, { limit: packed, signal, timeout: 6e5, onProgress: (n) => report("ksf", "Fetching the KSF map", n, packed) });
    check(bz.length === packed);
    report("unpack", "Unpacking the KSF map", 0, size);
    const bsp2 = await ksfMap(bz, size, hash, (n) => report("unpack", "Unpacking the KSF map", n, size));
    check(bsp2.length >= 1036 && bsp2[0] === 86 && bsp2[1] === 66 && bsp2[2] === 83 && bsp2[3] === 80);
    return bsp2;
  })();
  report("lookup", "Looking for an approved Momentum port");
  const onWait = (secs) => report("wait", `Momentum is busy, trying again in ${secs} seconds`);
  let meta = await release(name, { urls, signal, onWait });
  if (!meta) {
    const known = toMomentum(name), base = known !== name ? known : name.replace(EDITION, "");
    if (base !== name && NAME.test(base)) meta = await release(base, { urls, signal, onWait });
  }
  if (!meta) return fromKsf(name, hash, await ksf(), { report, why: "none", zoneSets });
  const port = meta.name;
  const version = meta.currentVersion;
  report("zones", "Checking the timer zones");
  const zones = await get(urls.zones(meta.id), { signal, onWait });
  check(await sha1(zones) === version.zoneHash, "The zones don’t match this release. Please retry once the source has synced.");
  const stats = validateZones(zones);
  report("map", "Fetching the Momentum map");
  const uuid = CDN.exec(version.downloadURL)[1];
  const bsp = await get(urls.bsp(uuid), { limit: MAX_MAP, signal, timeout: 3e5, onProgress: (n, total) => report("map", "Fetching the Momentum map", n, total) });
  const actual = await sha1(bsp);
  check(actual === version.bspHash, "The map file failed its release checksum. Please try again later.");
  check(bsp.length >= 1036 && bsp[0] === 86 && bsp[1] === 66 && bsp[2] === 83 && bsp[3] === 80);
  let matched = "name";
  if (port !== name) {
    report("compare", "Verifying the renamed map’s geometry");
    let reference = (await proofs())[name];
    if (reference?.sha1 === hash) reference = reference.geometry;
    else {
      const map = await ksf();
      report("compare", "Comparing the two map layouts");
      reference = await geometry(map);
    }
    if (await geometry(bsp) !== reference) return fromKsf(name, hash, await ksf(), { report, why: "different", port, zoneSets });
    matched = "geometry";
  }
  report("pack", "Packing the map and zones");
  const parts = zip([{ name: `momentum/maps/${port}.bsp`, data: bsp }, { name: `momentum/maps/zones/local/${port}.json`, data: zones }]);
  const thumb = meta.thumbnail?.large || "";
  const authors = (meta.credits || []).filter((c) => c.type === 0 && c.user).map((c) => c.user.alias);
  return { parts, info: { kind: "momentum", zoned: true, ...stats, source: name, name: port, matched, mapId: meta.id, tier: meta.tier, version: version.versionNum, bytes: parts.reduce((a, p) => a + p.length, 0), author: authors.join(", "), image: IMAGE.test(thumb) ? thumb : "", games: (meta.info?.requiredGames || []).map((i) => GAMES[i] || `Steam app ${i}`), bspHash: actual, zoneHash: version.zoneHash } };
}
async function fromKsf(name, hash, bsp, { report, why, port = "", zoneSets }) {
  report("zones", "Reading the map’s zones");
  const entry = zoneSets ? await zoneSets(name).catch(() => null) : null;
  const layout = Array.isArray(entry?.ksf) ? entry.ksf : null;
  const run = entry?.run || null;
  const own = mapZones(bsp, name, run);
  const shared = serverZones(bsp, entry?.sets, layout, own, run);
  const likeKsf = (z) => !layout || (layout[0] ? z.stats.segments === 1 : z.stats.segments === layout[1]);
  const size = (z) => z ? (likeKsf(z) ? 1e3 : 0) + z.stats.segments * 2 + z.stats.checkpoints + z.stats.bonuses : -1;
  let found = size(shared) > size(own) ? shared : own;
  let ran = null;
  if (!found || !likeKsf(found)) {
    ran = runZones(bsp, run);
    if (ran && (!found || likeKsf(ran))) found = ran;
  }
  const zonesFrom = !found ? "" : found === ran ? "ksf" : found === shared ? "servers" : "triggers";
  const fixed = fixBoosters(bsp);
  const files = [{ name: `momentum/maps/${name}.bsp`, data: fixed ? fixed.chunks : bsp }];
  let zoneHash = "";
  if (found) {
    const json = new TextEncoder().encode(JSON.stringify(found.zones));
    validateZones(json);
    files.push({ name: `momentum/maps/zones/local/${name}.json`, data: json });
    zoneHash = await sha1(json);
  }
  report("pack", found ? "Packing the map and zones" : "Packing the map");
  const parts = zip(files);
  return { parts, info: { kind: "ksf", why, port, zoned: !!found, zonesFrom, from: found?.from || [], boosters: fixed?.count || 0, layout, likeKsf: !found || likeKsf(found), zoneSource: found && found === shared ? String(entry?.from?.[shared.set] || "") : "", segments: found?.stats.segments || 0, checkpoints: found?.stats.checkpoints || 0, bonuses: found?.stats.bonuses || 0, source: name, name, matched: "ksf", mapId: "", tier: layout?.[3] || 0, version: 0, bytes: parts.reduce((a, p) => a + p.length, 0), author: "", image: `https://ksf.surf/images/${name}.jpg`, games: [GAMES[240]], bspHash: hash, zoneHash } };
}
