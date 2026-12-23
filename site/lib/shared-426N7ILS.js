// Made by scripts/sync.mjs from the site's code: change it there.
import { fetchReplay } from "./shared-DIUGPMAJ.js";
import { buildMaterials, buildProps, buildSky, decodeVtf, donorList, ksfEntry, ksfList, ksfMaterial, ksfMeta, ksfPixels, lzma_exports, packedVmtReader, pakDirectory, pakFiles, propList, readAmbient, resolveBaseTexture, textureFiles, vtfMaxAlpha } from "./shared-LLEOAUFA.js";
import * as zlib from "node:zlib";
import { replayMovement } from "../public/surf-mtv.js";
import { parseReplayMovement, perTick, replayMovement as replayMovement2 } from "../public/surf-mtv.js";
var FLOATS = 24;
function entityList(text) {
  const out = [];
  for (const [, body] of String(text || "").matchAll(/\{([^{}]*)\}/g)) {
    const kv = {};
    for (const [, k, v] of body.matchAll(/"([^"]*)"\s+"([^"]*)"/g)) {
      const key = k.toLowerCase();
      if (!(key in kv)) kv[key] = v;
    }
    out.push(kv);
  }
  return out;
}
var num = (v, fallback) => {
  const s = String(v ?? "").trim();
  const n = s ? Number(s) : NaN;
  return Number.isFinite(n) ? n : fallback;
};
var vec = (v) => {
  const p = String(v || "").trim().split(/\s+/).map(Number);
  return p.length >= 3 && p.slice(0, 3).every(Number.isFinite) ? p.slice(0, 3) : null;
};
var colour = (v) => {
  const p = vec(v);
  return p ? p.map((c) => Math.max(0, Math.min(255, c)) / 255) : [1, 1, 1];
};
function fogFrom(kv, prefix = "fog") {
  if (num(kv[`${prefix}enable`], 0) !== 1) return null;
  const start = num(kv[`${prefix}start`], 500), end = num(kv[`${prefix}end`], 2e3);
  const max = Math.max(0, Math.min(1, num(kv[`${prefix}maxdensity`], 1)));
  if (!(end > 0) || max <= 0) return null;
  return { start, end: Math.max(end, start + 1), max, color: colour(kv[`${prefix}color`]) };
}
function mapFog(ents) {
  const fogs = ents.filter((e) => /^env_fog_controller$/i.test(e.classname || ""));
  const master = fogs.find((e) => num(e.spawnflags, 0) & 1) || fogs[0];
  return master ? fogFrom(master) : null;
}
function skyCamera(ents) {
  const e = ents.find((x) => /^sky_camera$/i.test(x.classname || ""));
  const origin = e && vec(e.origin);
  if (!origin) return null;
  const scale = num(e.scale, 16);
  if (!(scale >= 1 && scale <= 4096)) return null;
  return { origin, scale, fog: fogFrom(e) };
}
function leafReader(u8, version) {
  const dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength);
  if (version === 2) {
    return { n: Math.floor(u8.length / 56), cluster: (i) => dv.getInt32(i * 56 + 4, true), box: (i) => Array.from({ length: 6 }, (_, k) => dv.getFloat32(i * 56 + 12 + k * 4, true)) };
  }
  const size = version === 0 ? 56 : 32;
  return { n: Math.floor(u8.length / size), cluster: (i) => dv.getInt16(i * size + 4, true), box: (i) => Array.from({ length: 6 }, (_, k) => dv.getInt16(i * size + 8 + k * 2, true)) };
}
function visibleClusters(vis, cluster) {
  if (!vis || vis.length < 4) return null;
  const dv = new DataView(vis.buffer, vis.byteOffset, vis.byteLength);
  const count = dv.getInt32(0, true);
  if (count <= 0 || cluster < 0 || cluster >= count || 4 + count * 8 > vis.length) return null;
  let at = dv.getInt32(4 + cluster * 8, true);
  if (at < 0 || at >= vis.length) return null;
  const seen = new Uint8Array(count);
  for (let c = 0; c < count && at < vis.length; at++) {
    const byte = vis[at];
    if (byte === 0) {
      c += 8 * (vis[++at] || 0);
      continue;
    }
    for (let bit = 0; bit < 8 && c < count; bit++, c++) if (byte & 1 << bit) seen[c] = 1;
  }
  seen[cluster] = 1;
  return seen;
}
function skyRoomBox(leafs, version, vis, origin, spots = []) {
  if (!leafs?.length) return null;
  const L = leafReader(leafs, version);
  let best = -1, bestVolume = Infinity;
  for (let i = 0; i < L.n; i++) {
    if (L.cluster(i) < 0) continue;
    const b = L.box(i);
    if (origin[0] < b[0] || origin[1] < b[1] || origin[2] < b[2] || origin[0] > b[3] || origin[1] > b[4] || origin[2] > b[5]) continue;
    const v = (b[3] - b[0]) * (b[4] - b[1]) * (b[5] - b[2]);
    if (v < bestVolume) bestVolume = v, best = i;
  }
  if (best < 0) return null;
  const seen = visibleClusters(vis, L.cluster(best));
  if (!seen) return null;
  const box = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
  for (let i = 0; i < L.n; i++) {
    const c = L.cluster(i);
    if (c < 0 || !seen[c]) continue;
    const b = L.box(i);
    for (let k = 0; k < 3; k++) {
      box[k] = Math.min(box[k], b[k]);
      box[k + 3] = Math.max(box[k + 3], b[k + 3]);
    }
  }
  if (!(box[3] > box[0] && box[4] > box[1] && box[5] > box[2])) return null;
  const inside = (p) => p[0] >= box[0] && p[1] >= box[1] && p[2] >= box[2] && p[0] <= box[3] && p[1] <= box[4] && p[2] <= box[5];
  if (spots.some(inside)) return null;
  return box;
}
function playerSpots(ents) {
  return ents.filter((e) => /^(info_player_(start|counterterrorist|terrorist|teamspawn|deathmatch)|info_teleport_destination)$/i.test(e.classname || "")).map((e) => vec(e.origin)).filter(Boolean);
}
function atmosphere({ fog = null, sky = null, box = null } = {}) {
  const f = new Float32Array(FLOATS);
  if (fog) f.set([1, fog.start, fog.end, fog.max, ...fog.color], 0);
  if (sky && box) {
    f.set([sky.scale, ...sky.origin, ...box], 7);
    if (sky.fog) f.set([1, sky.fog.start, sky.fog.end, sky.fog.max, ...sky.fog.color], 17);
  }
  return Buffer.concat([Buffer.from("ATM1", "latin1"), Buffer.from(f.buffer)]);
}
function skyWithAtmosphere(ssk1, atm) {
  const out = Buffer.from(ssk1);
  if (out.toString("latin1", 0, 4) !== "SSK3") out.write("SSK2", 0, "latin1");
  return Buffer.concat([out, atm]);
}
function packVisibility(leaves, version, vis) {
  if (!leaves?.length || ![0, 1, 2].includes(version) || !vis || vis.length < 12) return null;
  const d = new DataView(vis.buffer, vis.byteOffset, vis.byteLength);
  const count = d.getInt32(0, true);
  if (count < 2 || count > 32768 || 4 + count * 8 > vis.length || vis.length > 16 * 1024 * 1024) return null;
  const L = leafReader(leaves, version);
  const out = Buffer.alloc(8 + count * 28);
  out.write("SPV1");
  out.writeUInt32LE(count, 4);
  const boxes = new Float32Array(out.buffer, out.byteOffset + 8, 6 * count);
  for (let i = 0; i < count; i++) {
    boxes.fill(Infinity, i * 6, i * 6 + 3);
    boxes.fill(-Infinity, i * 6 + 3, i * 6 + 6);
  }
  for (let i = 0; i < L.n; i++) {
    const c = L.cluster(i);
    if (c < 0) continue;
    if (c >= count) return null;
    const b = L.box(i);
    for (let j = 0; j < 3; j++) {
      if (!Number.isFinite(b[j] + b[j + 3]) || b[j] > b[j + 3]) return null;
      boxes[c * 6 + j] = Math.min(boxes[c * 6 + j], b[j]);
      boxes[c * 6 + j + 3] = Math.max(boxes[c * 6 + j + 3], b[j + 3]);
    }
  }
  const rows = /* @__PURE__ */ new Map(), chunks = [out];
  let size = 0;
  for (let i = 0; i < count; i++) {
    const start = d.getInt32(4 + 8 * i, true);
    if (start < 4 + 8 * count || start >= vis.length) return null;
    if (!rows.has(start)) {
      let end = start;
      for (let c = 0; c < count; ) {
        if (end >= vis.length) return null;
        if (vis[end++]) c += 8;
        else {
          if (!vis[end]) return null;
          c += vis[end++] * 8;
        }
      }
      rows.set(start, size);
      size += end - start;
      if (size > 8 * 1024 * 1024) return null;
      chunks.push(vis.subarray(start, end));
    }
    out.writeUInt32LE(rows.get(start), 8 + count * 24 + i * 4);
  }
  return Buffer.concat(chunks);
}
var SPRITE_SIZE = 128;
var MAX_ROPES = 512;
var MAX_SPRITES = 1024;
var MAX_PICTURES = 24;
var PIECES = 12;
var GRAVITY_SLACK = 100;
var CABLE = [0.13, 0.12, 0.11];
var vec2 = (v) => {
  const a = String(v ?? "").trim().split(/\s+/).map(Number);
  return a.length >= 3 && a.slice(0, 3).every(Number.isFinite) ? a.slice(0, 3) : null;
};
var num2 = (v, d) => v !== void 0 && v !== "" && Number.isFinite(Number(v)) ? Number(v) : d;
var material = (v) => String(v || "").toLowerCase().replace(/\\/g, "/").replace(/^\/*(materials\/)?/, "").replace(/\.(vmt|spr|vtf)$/, "");
function ropePieces(ents) {
  const named = /* @__PURE__ */ new Map();
  for (const e of ents) if (e.targetname && !named.has(e.targetname.toLowerCase())) named.set(e.targetname.toLowerCase(), e);
  const out = [];
  let ropes = 0;
  for (const e of ents) {
    if (!/^(keyframe|move)_rope$/i.test(e.classname || "") || !e.nextkey) continue;
    const next = named.get(e.nextkey.toLowerCase()), a = vec2(e.origin), b = next && vec2(next.origin);
    if (!a || !b || ++ropes > MAX_ROPES) continue;
    const length = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    if (length < 1 || length > 16384) continue;
    const extra = num2(e.slack, 25) - GRAVITY_SLACK;
    const sag = Math.min(extra > 0 ? Math.sqrt(3 * length * extra / 8) : 0, length + Math.max(0, extra));
    const n = sag ? PIECES : 1, half = Math.max(0.25, Math.min(64, num2(e.width, 2)) / 2);
    const at = (t) => [0, 1, 2].map((c) => a[c] + (b[c] - a[c]) * t - (c === 2 ? 4 * sag * t * (1 - t) : 0));
    for (let i = 0; i < n; i++) out.push({ from: at(i / n), to: at((i + 1) / n), half, material: material(e.ropematerial || "cable/cable") });
  }
  return out;
}
function spriteList(ents) {
  const out = [];
  for (const e of ents) {
    if (!/^env_(sprite|glow|sprite_oriented)$/i.test(e.classname || "") || out.length >= MAX_SPRITES) continue;
    const at = vec2(e.origin), mode = num2(e.rendermode, 0), strength = Math.max(0, Math.min(1, num2(e.renderamt, 255) / 255));
    if (!at || mode === 10 || !strength || !e.model || e.targetname && !(num2(e.spawnflags, 0) & 1)) continue;
    const c = vec2(e.rendercolor) || [255, 255, 255];
    const colour2 = c.every((v) => !v) ? [1, 1, 1] : c.map((v) => Math.max(0, Math.min(1, v / 255)));
    out.push({ at, scale: num2(e.scale, 1) > 0 ? num2(e.scale, 1) : 1, colour: colour2, strength, mode: mode === 3 ? 2 : mode === 5 || mode === 9 ? 1 : 0, material: material(e.model) });
  }
  return out;
}
async function pictures(names, fetchRange, off, len, openMap) {
  const out = /* @__PURE__ */ new Map(), want = /* @__PURE__ */ new Map(), packed = /* @__PURE__ */ new Set();
  const dir = len >= 22 ? await pakDirectory(fetchRange, off, len) : /* @__PURE__ */ new Map();
  const paths = names.map((n) => `materials/${n}.vmt`);
  const read = await packedVmtReader(fetchRange, off, dir, await pakFiles(fetchRange, off, dir, paths.filter((p) => dir.has(p))));
  const ksf = ksfList(), donors = donorList();
  for (const n of names) {
    const own = await resolveBaseTexture(`materials/${n}.vmt`, read), vmt = await read(`materials/${n}.vmt`);
    if (vmt) packed.add(n);
    if (vmt && /"?(playerspeed|playerproximity|playerview|playerteammatch)"?\s*\{/i.test(Buffer.from(vmt).toString("latin1"))) {
      want.set(n, null);
      continue;
    }
    want.set(n, own?.texture || ksfMaterial(n, ksf)?.texture || `materials/${n}.vtf`);
  }
  const take = async (range2, o, d, wanted) => {
    const files = await textureFiles(range2, o, d, wanted.map((n) => want.get(n)), 128 * 1024, SPRITE_SIZE);
    for (const n of wanted) {
      const f = files.get(want.get(n)), rgba = f && decodeVtf(f, SPRITE_SIZE);
      if (rgba) out.set(n, { rgba, w: f[16] | f[17] << 8, h: f[18] | f[19] << 8 });
    }
  };
  names = names.filter((n) => want.get(n));
  await take(fetchRange, off, dir, names.filter((n) => dir.has(want.get(n))));
  const deadline = Date.now() + 15e3;
  for (const n of names) {
    if (out.has(n) || want.get(n) === "materials/cable/cable.vtf") continue;
    const entry = ksfEntry(want.get(n), ksf), meta = entry && await ksfMeta(entry, deadline), rgba = meta && await ksfPixels(meta, SPRITE_SIZE, deadline);
    if (rgba) {
      out.set(n, { rgba, w: meta.width, h: meta.height });
      continue;
    }
    const donor = donors.files[want.get(n).replace(/^materials\//, "")]?.[0];
    if (donor === void 0 || !openMap) continue;
    try {
      const m = await openMap(donors.maps[donor]);
      await take(m.fetchRange, m.off, await pakDirectory(m.fetchRange, m.off, m.len), [n]);
    } catch {
    }
  }
  return { found: out, packed };
}
async function mapExtras(ents, { fetchRange, off, len, openMap = null } = {}) {
  const ropes = ropePieces(ents), sprites = spriteList(ents);
  if (!ropes.length && !sprites.length) return null;
  const names = [...new Set([...sprites, ...ropes].map((x) => x.material))].slice(0, MAX_PICTURES * 2);
  const { found, packed } = await pictures(names, fetchRange, off, len, openMap).catch(() => ({ found: /* @__PURE__ */ new Map(), packed: new Set(names) }));
  const average = /* @__PURE__ */ new Map();
  const colourOf = (name) => {
    if (!average.has(name)) {
      const p = found.get(name), sum = [0, 0, 0];
      let weight = 0;
      if (p) for (let i = 0; i < p.rgba.length; i += 4) {
        for (let c = 0; c < 3; c++) sum[c] += p.rgba[i + c] * p.rgba[i + 3];
        weight += p.rgba[i + 3] * 255;
      }
      average.set(name, weight ? sum.map((v) => v / weight) : CABLE);
    }
    return average.get(name);
  };
  const layers = [], layerOf = /* @__PURE__ */ new Map(), rows = [];
  for (const s of sprites) {
    const p = found.get(s.material);
    if (!p && (packed.has(s.material) || !/^sprites\/(\w*glow|\w*flare|\w*halo)\w*$/.test(s.material))) continue;
    if (p && !layerOf.has(s.material) && layers.length < MAX_PICTURES) layerOf.set(s.material, layers.push(p.rgba) - 1);
    if (p && !layerOf.has(s.material)) continue;
    rows.push([...s.at, (p?.w || 64) * s.scale, (p?.h || 64) * s.scale, ...s.colour, s.strength, p ? layerOf.get(s.material) : -1, s.mode]);
  }
  if (!ropes.length && !rows.length) return null;
  const head = Buffer.alloc(16);
  head.write("EXT1", 0, "latin1");
  [ropes.length, layers.length, rows.length].forEach((v, i) => head.writeUInt32LE(v, 4 + i * 4));
  const floats = (list) => Buffer.from(Float32Array.from(list.flat()).buffer);
  return Buffer.concat([head, floats(ropes.map((p) => [...p.from, ...p.to, p.half, ...colourOf(p.material)])), ...layers.map((l) => Buffer.from(l)), floats(rows)]);
}
var UA = "musicsite/1.0 (+https://ibemeowing.xyz)";
var MOMENTUM_API = "https://api.momentum-mod.org/v1";
var MAX_REPLAY = 16 * 1024 * 1024;
async function getReplayMovement(env = {}, hash) {
  if (!/^[0-9a-f]{40}$/.test(String(hash || ""))) throw new Error("Bad replay.");
  const res = await fetchReplay(env, hash, { headers: { "User-Agent": UA }, signal: AbortSignal.timeout(2e4) });
  if (!res.ok) throw new Error(res.status === 404 ? "That replay isn't on Momentum's servers anymore." : `Momentum answered ${res.status}.`);
  const len = Number(res.headers.get("content-length") || 0);
  if (len > MAX_REPLAY) throw new Error("This replay is too big to play here.");
  const buf = new Uint8Array(await res.arrayBuffer());
  return replayMovement(buf, { zstd: zlib.zstdDecompressSync || null });
}
var HIDDEN = 2 | 4 | 64 | 128 | 256 | 512;
var SURF_TRANS = 16;
var WATER = [38, 72, 84];
var DRAWN = /^(func_(brush|wall|wall_toggle|illusionary|door|door_rotating|rotating|movelinear|breakable|breakable_surf|button|rot_button|tracktrain|train|tanktrain|physbox|physbox_multiplayer|conveyor|lod|water_analog|reflective_glass|monitor|plat|platrot|pushable|guntarget|lookdoor|fish_pool)|momentary_rot_button)$/;
var LUMPS = { visibility: 4, leaves: 10, entities: 0, lighting: 8, lightingHDR: 53, texdata: 2, vertexes: 3, texinfo: 6, faces: 7, facesHDR: 58, edges: 12, surfedges: 13, models: 14, dispinfo: 26, dispverts: 33, texstr: 43, texstrtab: 44, overlays: 45 };
var MAX_LUMP = 64 * 1024 * 1024;
async function range(url, from, len) {
  const res = await fetch(url, { headers: { "User-Agent": UA, Range: `bytes=${from}-${from + len - 1}` }, signal: AbortSignal.timeout(25e3) });
  if (!res.ok) throw Object.assign(new Error(`Momentum answered ${res.status} for the map.`), { status: res.status });
  const buf = new Uint8Array(await res.arrayBuffer());
  return res.status === 206 ? buf.subarray(0, len) : buf.subarray(from, from + len);
}
async function mapFileURLs(name, hash) {
  const res = await fetch(`${MOMENTUM_API}/maps/${encodeURIComponent(name)}?expand=versions`, { headers: { "User-Agent": UA, Accept: "application/json" }, signal: AbortSignal.timeout(15e3) });
  if (!res.ok) throw new Error(res.status === 404 ? "Momentum doesn't have that map." : `Momentum answered ${res.status}.`);
  const map = await res.json();
  const versions = (Array.isArray(map?.versions) ? map.versions : []).filter((v) => typeof v?.downloadURL === "string" && v.downloadURL.startsWith("https://cdn.momentum-mod.org/")).sort((a, b) => (b?.versionNum || 0) - (a?.versionNum || 0));
  const isExact = (v) => !!hash && String(v?.bspHash || "").toLowerCase() === hash;
  const rank = (v) => isExact(v) ? 0 : v.id === map?.currentVersionID ? 1 : 2;
  const list = versions.map((v, i) => [rank(v), i, v]).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const out = [];
  for (const [, , v] of list) if (!out.some((o) => o.url === v.downloadURL)) out.push({ url: v.downloadURL, exact: isExact(v) });
  if (!out.length) throw new Error("Couldn't find this map's file.");
  return out;
}
function srgb(v) {
  const c = Math.max(0, Math.min(1, v));
  return Math.round(255 * (c <= 31308e-7 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055));
}
var MESH_LUMPS = ["entities", "texdata", "vertexes", "texinfo", "faces", "edges", "surfedges", "models", "dispinfo", "dispverts", "texstr", "texstrtab", "overlays"];
var LIGHT_LUMPS = ["entities", "faces", "lighting", "lightingHDR"];
function faceReader(u8, version) {
  const D = dvOf(u8);
  if (version === 2) {
    const S2 = 72;
    return { n: u8.length / S2 | 0, firstEdge: (f) => D.getInt32(f * S2 + 8, true), numEdges: (f) => D.getInt32(f * S2 + 12, true), texinfo: (f) => D.getInt32(f * S2 + 16, true), dispinfo: (f) => D.getInt32(f * S2 + 20, true), style0: (f) => u8[f * S2 + 28], lightofs: (f) => D.getInt32(f * S2 + 32, true), lmMins: (f) => [D.getInt32(f * S2 + 40, true), D.getInt32(f * S2 + 44, true)], lmSize: (f) => [D.getInt32(f * S2 + 48, true) + 1, D.getInt32(f * S2 + 52, true) + 1] };
  }
  if (version > 2) throw new Error("This map's file format isn't supported yet.");
  const S = 56;
  return { n: u8.length / S | 0, firstEdge: (f) => D.getInt32(f * S + 4, true), numEdges: (f) => D.getInt16(f * S + 8, true), texinfo: (f) => D.getInt16(f * S + 10, true), dispinfo: (f) => D.getInt16(f * S + 12, true), style0: (f) => u8[f * S + 16], lightofs: (f) => D.getInt32(f * S + 20, true), lmMins: (f) => [D.getInt32(f * S + 28, true), D.getInt32(f * S + 32, true)], lmSize: (f) => [D.getInt32(f * S + 36, true) + 1, D.getInt32(f * S + 40, true) + 1] };
}
var lightFaces = (L) => !L.lighting?.length && L.facesHDR?.length ? faceReader(L.facesHDR, L.ver.facesHDR) : faceReader(L.faces, L.ver.faces);
async function mapSource(name, hash) {
  if (!/^[a-z0-9_\-.]{1,64}$/i.test(String(name || ""))) throw new Error("Bad map.");
  hash = String(hash || "").toLowerCase();
  if (hash && !/^[0-9a-f]{40}$/.test(hash)) throw new Error("Bad map.");
  for (const c of await mapFileURLs(name, hash)) {
    try {
      return { url: c.url, exact: c.exact, head: await range(c.url, 0, 1036) };
    } catch (err) {
      if (err.status !== 404 && err.status !== 403) throw err;
    }
  }
  throw new Error("Momentum doesn't have this map's file any more.");
}
async function openDonorMap(donor) {
  const src = await mapSource(donor, "");
  const dv = new DataView(src.head.buffer, src.head.byteOffset, src.head.byteLength);
  return { fetchRange: (o, l) => range(src.url, o, l), off: dv.getInt32(8 + 16 * 40, true), len: dv.getInt32(12 + 16 * 40, true) };
}
async function mapProps(name) {
  const src = await mapSource(name, "");
  const dv = new DataView(src.head.buffer, src.head.byteOffset, src.head.byteLength);
  return propList((o, l) => range(src.url, o, l), dv.getInt32(8 + 16 * 35, true), dv.getInt32(12 + 16 * 35, true));
}
async function getMapMesh(env = {}, name, hash, part = "mesh", maxPropBytes, { compactMaterials = false, standIns = false, textureSize = 128, source = null, bc = false, blends = false, hd = false, seamless = false, native = false } = {}) {
  const { url, exact, head } = source || await mapSource(name, hash);
  const hv = new DataView(head.buffer, head.byteOffset, head.byteLength);
  if (hv.getUint32(0, true) !== 1347633750) throw new Error("That isn't a map file.");
  const lumpAt = (i) => [hv.getInt32(8 + 16 * i, true), hv.getInt32(12 + 16 * i, true)];
  if (part === "props" || part === "proptex" || part === "sky") {
    const [eo, el] = lumpAt(0);
    const ents = el > 0 && el < 8 * 1024 * 1024 ? await range(url, eo, el) : new Uint8Array(0);
    const [gameOff, gameLen] = lumpAt(35), [pakOff, pakLen] = lumpAt(40);
    const entities = Buffer.from((0, lzma_exports.valveLzma)(ents) || ents).toString("latin1");
    if (part === "sky") {
      const list = entityList(entities);
      const fog = mapFog(list), sky = skyCamera(list);
      const lump = async (i) => {
        const [o, l] = lumpAt(i);
        if (l <= 0 || l > MAX_LUMP) return new Uint8Array(0);
        const raw = await range(url, o, l);
        return (0, lzma_exports.valveLzma)(raw) || raw;
      };
      const [faces, box, extras] = await Promise.all([buildSky((o, l) => range(url, o, l), pakOff, pakLen, entities, { openMap: openDonorMap, hd, native }), sky ? Promise.all([lump(10), lump(4)]).then(([leafs, vis]) => skyRoomBox(leafs, hv.getInt32(16 + 16 * 10, true), vis, sky.origin, playerSpots(list))).catch(() => null) : null, native ? mapExtras(list, { fetchRange: (o, l) => range(url, o, l), off: pakOff, len: pakLen, openMap: openDonorMap }).catch(() => null) : null]);
      const buf2 = skyWithAtmosphere(faces, atmosphere({ fog, sky, box }));
      return { buf: extras ? Buffer.concat([buf2, extras]) : buf2, exact };
    }
    const buf = await buildProps((o, l) => range(url, o, l), { gameOff, gameLen, pakOff, pakLen, entities, maxBytes: maxPropBytes, loadAmbient: () => readAmbient(hv, lumpAt, (off, len) => range(url, off, len)), textures: part === "proptex", native, map: name, propsOf: mapProps });
    if (part === "proptex") return { buf: buf || Buffer.from("PTX1\0\0\0\0\0\0\0\0\0\0\0\0", "latin1"), exact };
    return { buf: buf || Buffer.from("SPR1\0\0\0\0\0\0\0\0", "latin1"), exact };
  }
  const verOf = (key) => hv.getInt32(16 + 16 * LUMPS[key], true);
  const lumps = { ver: { faces: verOf("faces"), facesHDR: verOf("facesHDR"), edges: verOf("edges"), dispinfo: verOf("dispinfo") } };
  if (lumps.ver.edges > 1 || lumps.ver.dispinfo > 1 || lumps.ver.faces > 2) throw new Error("This map's file format isn't supported yet.");
  const want = part === "materials" ? ["texdata", "texinfo", "texstr", "texstrtab"] : part === "light" ? [...LIGHT_LUMPS] : [...MESH_LUMPS];
  if (part !== "materials" && (part === "light" || lumpAt(LUMPS.lighting)[1] <= 0) && lumpAt(LUMPS.facesHDR)[1] > 0) want.push("facesHDR");
  await Promise.all(want.map(async (key) => {
    const i = LUMPS[key];
    const off = hv.getInt32(8 + 16 * i, true), len = hv.getInt32(12 + 16 * i, true);
    if (len <= 0) return lumps[key] = new Uint8Array(0);
    if (len > MAX_LUMP) throw new Error("This map is too big to show.");
    const raw = await range(url, off, len);
    lumps[key] = (0, lzma_exports.valveLzma)(raw) || raw;
  }));
  if (part === "materials") {
    const names = texdataNames(lumps), info = dvOf(lumps.texinfo);
    const weights = /* @__PURE__ */ new Map();
    for (let i = 0; i + 72 <= info.byteLength; i += 72) {
      const id = info.getInt32(i + 68, true);
      if (id < 0 || id > 65535 || !names[id] || info.getInt32(i + 64, true) & HIDDEN) continue;
      weights.set(id, (weights.get(id) || 0) + 1);
    }
    const ids = [...weights.keys()].sort((a, b) => weights.get(b) - weights.get(a));
    const [off, len] = lumpAt(40);
    const openMap = openDonorMap;
    return { buf: await buildMaterials((o, l) => range(url, o, l), off, len, names, ids, { compact: compactMaterials, standIns, size: textureSize, openMap, bc, blends, hd, seamless, native }), exact };
  }
  if (part === "light") {
    const atlas = buildLightmap(lumps);
    const get = async (id) => {
      const [off, len] = lumpAt(id);
      if (len <= 0 || len > 16 * 1024 * 1024 || hv.getUint32(20 + id * 16, true) > 16 * 1024 * 1024) return null;
      const raw = await range(url, off, len);
      return (0, lzma_exports.valveLzma)(raw) || raw;
    };
    const pvs = await Promise.all([get(LUMPS.leaves), get(LUMPS.visibility)]).then(([leaves, vis]) => packVisibility(leaves, verOf("leaves"), vis)).catch(() => null);
    return { buf: pvs ? Buffer.concat([atlas, pvs]) : atlas, exact };
  }
  {
    const [pakOff, pakLen] = lumpAt(40);
    lumps.unseen = await unseenTextures(lumps, (o, l) => range(url, o, l), pakOff, pakLen).catch(() => /* @__PURE__ */ new Set());
  }
  return { buf: buildMesh(lumps, part === "surface"), exact };
}
function texdataNames(L) {
  const TD = dvOf(L.texdata), TS = dvOf(L.texstrtab);
  const out = [];
  for (let i = 0; i < (L.texdata.length / 32 | 0); i++) {
    const sid = TD.getInt32(i * 32 + 12, true);
    let nm = "";
    if (sid >= 0 && sid * 4 + 4 <= L.texstrtab.length) {
      const o = TS.getInt32(sid * 4, true);
      const e = L.texstr.indexOf(0, o);
      nm = Buffer.from(L.texstr.subarray(o, e < 0 ? o + 64 : e)).toString("latin1").toLowerCase().replace(/\\/g, "/");
    }
    out.push(nm);
  }
  return out;
}
var INVISIBLE_IMAGE = /(^|[/_])(invisible|invis|nodraw|transparent|blank|clear)[^/]*\.vtf$/;
async function unseenTextures(L, fetchRange, pakOff, pakLen) {
  const out = /* @__PURE__ */ new Set();
  out.packed = /* @__PURE__ */ new Set();
  out.twoSided = /* @__PURE__ */ new Set();
  if (!(pakLen > 22)) return out;
  const TI = dvOf(L.texinfo), names = texdataNames(L);
  const trans = /* @__PURE__ */ new Set();
  for (let t = 0; t < (L.texinfo.length / 72 | 0); t++) if (TI.getInt32(t * 72 + 64, true) & SURF_TRANS) trans.add(TI.getInt32(t * 72 + 68, true));
  const vmtOf = /* @__PURE__ */ new Map();
  for (let td = 0; td < names.length; td++) if (names[td] && !names[td].startsWith("tools/")) vmtOf.set(td, `materials/${names[td]}.vmt`);
  if (!vmtOf.size) return out;
  const dir = await pakDirectory(fetchRange, pakOff, pakLen);
  const vmts = await pakFiles(fetchRange, pakOff, dir, [...vmtOf.values()].filter((n) => dir.has(n)));
  const readFile = await packedVmtReader(fetchRange, pakOff, dir, vmts);
  const vtfOf = /* @__PURE__ */ new Map();
  for (const [td, n] of vmtOf) {
    const vmt = vmts.get(n);
    if (!vmt) {
      if (dir.has(n.slice(0, -4) + ".vtf")) out.packed.add(td);
      continue;
    }
    const see = trans.has(td);
    const text = Buffer.from(vmt).toString("latin1");
    if (/\$nocull["']?\s+["']?(?:1|true)\b/i.test(text)) out.twoSided.add(td);
    if (see && (/["']?(%compilenodraw|\$no_draw)["']?\s+["']?1\b/i.test(text) || /["']?\$alpha["']?\s+["']?(0+(\.0*)?|\.0+)["']?\s*[\r\n]/i.test(text + "\n"))) {
      out.add(td);
      continue;
    }
    const material2 = await resolveBaseTexture(n, readFile);
    if (material2 && dir.has(material2.texture)) out.packed.add(td);
    if (material2 && dir.has(material2.texture) && (see || INVISIBLE_IMAGE.test(material2.texture))) vtfOf.set(td, material2.texture);
  }
  const vtfs = await pakFiles(fetchRange, pakOff, dir, [...vtfOf.values()], 4096);
  for (const [td, n] of vtfOf) {
    const a = vtfMaxAlpha(vtfs.get(n));
    if (a !== null && a < 0.01) out.add(td);
  }
  return out;
}
var dvOf = (u8) => new DataView(u8.buffer, u8.byteOffset, u8.byteLength);
function lightmapLayout(F) {
  const n = F.n;
  const list = [];
  for (let f = 0; f < n; f++) {
    if (F.style0(f) === 255 || F.lightofs(f) < 0) continue;
    const [w, h] = F.lmSize(f);
    if (w < 1 || h < 1 || w > 512 || h > 512) continue;
    list.push({ f, w, h });
  }
  list.sort((a, b) => b.h - a.h || a.f - b.f);
  let area = 0;
  for (const r of list) area += (r.w + 2) * (r.h + 2);
  const W = area > 35e5 ? 4096 : 2048;
  const rects = /* @__PURE__ */ new Map();
  let x = 4, y = 0, rowH = 4;
  for (const r of list) {
    if (x + r.w + 2 > W) {
      x = 0;
      y += rowH;
      rowH = 0;
    }
    rects.set(r.f, [x + 1, y + 1, r.w, r.h]);
    x += r.w + 2;
    rowH = Math.max(rowH, r.h + 2);
  }
  const H = Math.max(4, y + rowH + 3 & ~3);
  if (H > 8192) return { W, H: 4, rects: /* @__PURE__ */ new Map() };
  return { W, H, rects };
}
function lightSource(L, F) {
  if (L.lightingHDR?.length) {
    const H = L.facesHDR?.length ? faceReader(L.facesHDR, L.ver.facesHDR) : F;
    if (!L.lighting?.length || H === F || H.n === F.n) return { light: L.lightingHDR, OF: H };
  }
  return { light: L.lighting?.length ? L.lighting : L.lightingHDR || new Uint8Array(0), OF: F };
}
function tonemapRange(entities) {
  const text = String(entities || "");
  const names = /* @__PURE__ */ new Set();
  for (const block of text.match(/\{[^{}]*\}/g) || []) {
    if (!/"classname"\s+"env_tonemap_controller"/i.test(block)) continue;
    names.add((block.match(/"targetname"\s+"([^"]*)"/i)?.[1] || "").toLowerCase());
  }
  if (!names.size) return null;
  const found = { min: [], max: [] };
  const re = /"(On\w+)"\s+"([^"\x1b,]*)[\x1b,]\s*SetAutoExposure(Min|Max)[\x1b,]\s*([^"\x1b,]*)/gi;
  for (const [, output, target, which, value] of text.matchAll(re)) {
    const v = Number(value);
    const t = target.trim().toLowerCase();
    if (!Number.isFinite(v) || v <= 0) continue;
    const named = names.has(t) || t.endsWith("*") && [...names].some((n) => n.startsWith(t.slice(0, -1)));
    if (!named) continue;
    found[which.toLowerCase()].push({ v, start: /^On(MapSpawn|NewGame|LoadGame|MapTransition)$/i.test(output) });
  }
  const pick = (list) => (list.find((x) => x.start) || list[0])?.v;
  const min = pick(found.min), max = pick(found.max);
  if (min == null && max == null) return null;
  return { min: min ?? Math.min(1, max), max: Math.max(max ?? Math.max(1, min), min ?? 0) };
}
function lightmapExposure(range2, middle) {
  if (!range2) return 1;
  const auto = middle > 0 ? 0.2 / middle : range2.max;
  return Math.max(0.25, Math.min(16, Math.max(range2.min, Math.min(range2.max, auto))));
}
function buildLightmap(L) {
  const F = lightFaces(L);
  const { W, H, rects } = lightmapLayout(F);
  const { light, OF } = lightSource(L, F);
  const out = new Uint8Array(W * H * 3);
  const enc = (v) => Math.round(255 * Math.min(1, v / 2) ** (1 / 2.2));
  for (let yy = 0; yy < 4; yy++) for (let xx = 0; xx < 4; xx++) out.fill(enc(1), (yy * W + xx) * 3, (yy * W + xx) * 3 + 3);
  const pow2 = new Float64Array(256);
  for (let e = 0; e < 256; e++) pow2[e] = 2 ** (e << 24 >> 24) / 255;
  const hist = new Float64Array(24 * 8);
  for (const [f, [rx, ry, w, h]] of rects) {
    let src = light, ofs = OF.lightofs(f);
    if (OF !== F && (OF.style0(f) === 255 || ofs < 0 || ofs + w * h * 4 > src.length || OF.lmSize(f)[0] !== w || OF.lmSize(f)[1] !== h)) {
      src = L.lighting || [];
      ofs = F.lightofs(f);
    }
    if (ofs < 0 || ofs + w * h * 4 > src.length) {
      for (let y = ry - 1; y <= ry + h; y++) out.fill(enc(1), (y * W + rx - 1) * 3, (y * W + rx + w + 1) * 3);
      continue;
    }
    for (let j = -1; j <= h; j++) for (let i = -1; i <= w; i++) {
      const si = Math.min(w - 1, Math.max(0, i)), sj = Math.min(h - 1, Math.max(0, j));
      const k = ofs + (sj * w + si) * 4;
      const m = pow2[src[k + 3]];
      const o = ((ry + j) * W + rx + i) * 3;
      const r = src[k] * m, g = src[k + 1] * m, b = src[k + 2] * m;
      out[o] = enc(r);
      out[o + 1] = enc(g);
      out[o + 2] = enc(b);
      if (si === i && sj === j) {
        const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
        hist[Math.max(0, Math.min(hist.length - 1, Math.floor((Math.log2(Math.max(lum, 2 ** -16)) + 16) * 8)))]++;
      }
    }
  }
  let total = 0, middle = 0;
  for (const n of hist) total += n;
  for (let i = 0, seen = 0; i < hist.length && total; i++) {
    seen += hist[i];
    if (seen >= total / 2) {
      middle = 2 ** ((i + 0.5) / 8 - 16);
      break;
    }
  }
  const ents = L.entities?.length ? Buffer.from(L.entities.buffer, L.entities.byteOffset, L.entities.byteLength).toString("latin1") : "";
  const head = Buffer.alloc(12);
  head.write("SLM2", 0, "latin1");
  head.writeUInt16LE(W, 4);
  head.writeUInt16LE(H, 6);
  head.writeFloatLE(lightmapExposure(tonemapRange(ents), middle), 8);
  return Buffer.concat([head, out]);
}
function placement(origin = "", angles = "") {
  const o = String(origin).trim().split(/\s+/).map(Number), a = String(angles).trim().split(/\s+/).map(Number);
  const [ox, oy, oz] = o.length === 3 && o.every(Number.isFinite) ? o : [0, 0, 0];
  const [p, y, r] = (a.length === 3 && a.every(Number.isFinite) ? a : [0, 0, 0]).map((d) => d * Math.PI / 180);
  if (!ox && !oy && !oz && !p && !y && !r) return null;
  const sp = Math.sin(p), cp = Math.cos(p), sy = Math.sin(y), cy = Math.cos(y), sr = Math.sin(r), cr = Math.cos(r);
  const M = [cp * cy, sr * sp * cy - cr * sy, cr * sp * cy + sr * sy, cp * sy, sr * sp * sy + cr * cy, cr * sp * sy - sr * cy, -sp, sr * cp, cr * cp];
  return ([x, yy, z]) => [M[0] * x + M[1] * yy + M[2] * z + ox, M[3] * x + M[4] * yy + M[5] * z + oy, M[6] * x + M[7] * yy + M[8] * z + oz];
}
var OVERLAY_SIZE = 352;
function overlayQuads(L, m) {
  const n = L.overlays?.length ? L.overlays.length / OVERLAY_SIZE | 0 : 0;
  if (!n || L.overlays.length % OVERLAY_SIZE) return 0;
  const O = dvOf(L.overlays);
  const f32 = (o) => O.getFloat32(o, true);
  let added = 0;
  for (let i = 0; i < n; i++) {
    const o = i * OVERLAY_SIZE;
    const ti = O.getInt16(o + 4, true), faces = O.getUint16(o + 6, true) & 16383;
    if (ti < 0 || ti >= m.nTI || !faces) continue;
    if (m.TI.getInt32(ti * 72 + 64, true) & HIDDEN) continue;
    const td = m.TI.getInt32(ti * 72 + 68, true);
    if (td < 0 || td >= m.nTD || m.tdSkip[td] || !m.packed?.has(td)) continue;
    const face = O.getInt32(o + 8, true);
    if (face < 0 || face >= m.nFaces) continue;
    const di = m.FA.dispinfo(face);
    if (di >= 0 && di < m.nDisp) continue;
    const fti = m.FA.texinfo(face);
    if (fti < 0 || fti >= m.nTI) continue;
    const U0 = f32(o + 264), U1 = f32(o + 268), V0 = f32(o + 272), V1 = f32(o + 276);
    const pts = [0, 1, 2, 3].map((k) => [f32(o + 280 + k * 12), f32(o + 284 + k * 12), f32(o + 288 + k * 12)]);
    const origin = [f32(o + 328), f32(o + 332), f32(o + 336)], nrm = [f32(o + 340), f32(o + 344), f32(o + 348)];
    const bu = [pts[0][2], pts[1][2], pts[2][2]];
    let bv = [nrm[1] * bu[2] - nrm[2] * bu[1], nrm[2] * bu[0] - nrm[0] * bu[2], nrm[0] * bu[1] - nrm[1] * bu[0]];
    if (pts[3][2] === 1) bv = bv.map((v) => -v);
    const nl = Math.hypot(...nrm);
    if (![...origin, ...bu, ...bv, U0, U1, V0, V1].every(Number.isFinite) || !(nl > 0.5) || !(Math.hypot(...bu) > 0.5)) continue;
    const fv = m.faceVerts(face);
    if (!fv || fv.length < 3) continue;
    const ps = fv.map(m.vtx), pn = [0, 0, 0];
    ps.forEach((a, k) => {
      const b = ps[(k + 1) % ps.length];
      pn[0] += (a[1] - b[1]) * (a[2] + b[2]);
      pn[1] += (a[2] - b[2]) * (a[0] + b[0]);
      pn[2] += (a[0] - b[0]) * (a[1] + b[1]);
    });
    const pl = Math.hypot(...pn);
    if (!(pl > 0)) continue;
    const fn = pn.map((v) => v / pl), fd = fn[0] * ps[0][0] + fn[1] * ps[0][1] + fn[2] * ps[0][2];
    const nn = (fn[0] * nrm[0] + fn[1] * nrm[1] + fn[2] * nrm[2]) / nl;
    if (Math.abs(nn) < 0.2) continue;
    const lift = nn > 0 ? 0.5 : -0.5;
    const tex = [[U0, V0], [U0, V1], [U1, V1], [U1, V0]];
    const lm = m.lmUV(face, fti);
    const base = m.pos.length / 3;
    for (let k = 0; k < 4; k++) {
      const [x, y] = pts[k];
      const q = [0, 1, 2].map((a) => origin[a] + x * bu[a] + y * bv[a]);
      const t = (fd - (fn[0] * q[0] + fn[1] * q[1] + fn[2] * q[2])) / (nn * nl);
      const p = [0, 1, 2].map((a) => q[a] + nrm[a] * t + fn[a] * lift);
      const [lu, lv] = lm(p);
      if (m.surface) m.surfaceUV.push(tex[k][0], tex[k][1]), m.materialIDs.push(td);
      m.vert(p[0], p[1], p[2], m.tdColor[td], lu, lv);
    }
    m.see.push(base, base + 1, base + 2, base, base + 2, base + 3);
    added++;
  }
  return added;
}
function buildMesh(L, surface = false) {
  const V = dvOf(L.vertexes), E = dvOf(L.edges), SE = dvOf(L.surfedges), TI = dvOf(L.texinfo), TD = dvOf(L.texdata);
  const MO = dvOf(L.models), DI = dvOf(L.dispinfo), DV = dvOf(L.dispverts);
  const ver = L.ver || {};
  const FA = faceReader(L.faces, ver.faces | 0);
  const { W: LW, H: LH, rects } = lightmapLayout(lightFaces({ ...L, ver }));
  const ES = ver.edges === 1 ? 8 : 4, DS = ver.dispinfo === 1 ? 232 : 176;
  const nV = L.vertexes.length / 12 | 0, nE = L.edges.length / ES | 0, nSE = L.surfedges.length / 4 | 0;
  const edgeEnd = ES === 8 ? (e, k) => E.getUint32(e * 8 + k * 4, true) : (e, k) => E.getUint16(e * 4 + k * 2, true);
  const nTD = L.texdata.length / 32 | 0;
  const tdColor = [], tdSkip = [], tdWater = [];
  const names = texdataNames(L);
  for (let i = 0; i < nTD; i++) {
    tdColor.push([srgb(TD.getFloat32(i * 32, true)), srgb(TD.getFloat32(i * 32 + 4, true)), srgb(TD.getFloat32(i * 32 + 8, true))]);
    const nm = names[i];
    tdSkip.push(nm.startsWith("tools/") && !nm.startsWith("tools/toolsblack") || !!L.unseen?.has(i));
    tdWater.push(/water|liquid|slime/.test(nm));
  }
  const drawn = /* @__PURE__ */ new Map();
  const ents = L.entities ? Buffer.from(L.entities).toString("latin1") : "";
  for (const [, body] of ents.matchAll(/\{([^{}]*)\}/g)) {
    const kv = {};
    for (const [, k, v] of body.matchAll(/"([^"]*)"\s+"([^"]*)"/g)) kv[k.toLowerCase()] = v;
    const m = /^\*(\d+)$/.exec(kv.model || "");
    if (!m || !DRAWN.test(kv.classname || "")) continue;
    const mode = Number(kv.rendermode || 0);
    if (mode === 10 || mode !== 0 && kv.renderamt === "0") continue;
    if (/^func_brush$/i.test(kv.classname) && kv.startdisabled === "1") continue;
    drawn.set(Number(m[1]), placement(kv.origin, kv.angles));
  }
  const pos = [], col = [], uv = [], ind = [], see = [], sky = [];
  const surfaceUV = [], materialIDs = [], blend = [];
  let far = false;
  const coord = (v) => {
    if (v > 32767 || v < -32767) far = true;
    return v;
  };
  const uv16 = (v, size) => Math.max(0, Math.min(65535, Math.round(v / size * 65535)));
  const vert = (x, y, z, c, u, v, a = 0) => {
    blend.push(a);
    pos.push(coord(x), coord(y), coord(z));
    col.push(c[0], c[1], c[2]);
    uv.push(uv16(u, LW), uv16(v, LH));
  };
  const vtx = (i) => [V.getFloat32(i * 12, true), V.getFloat32(i * 12 + 4, true), V.getFloat32(i * 12 + 8, true)];
  const faceVerts = (f) => {
    const first = FA.firstEdge(f), num3 = FA.numEdges(f);
    if (first < 0 || num3 < 0 || first + num3 > nSE) return null;
    const out2 = [];
    for (let k = 0; k < num3; k++) {
      const se = SE.getInt32((first + k) * 4, true);
      const e = Math.abs(se);
      if (e >= nE) return null;
      const v = edgeEnd(e, se >= 0 ? 0 : 1);
      if (v >= nV) return null;
      out2.push(v);
    }
    return out2;
  };
  const lmUV = (f, ti) => {
    const r = rects.get(f);
    if (!r) return () => [2, 2];
    const o = ti * 72 + 32;
    const sv = [TI.getFloat32(o, true), TI.getFloat32(o + 4, true), TI.getFloat32(o + 8, true), TI.getFloat32(o + 12, true)];
    const tv = [TI.getFloat32(o + 16, true), TI.getFloat32(o + 20, true), TI.getFloat32(o + 24, true), TI.getFloat32(o + 28, true)];
    const [minS, minT] = FA.lmMins(f);
    return (p) => {
      const s = p[0] * sv[0] + p[1] * sv[1] + p[2] * sv[2] + sv[3] - minS;
      const t = p[0] * tv[0] + p[1] * tv[1] + p[2] * tv[2] + tv[3] - minT;
      return [r[0] + Math.max(0, Math.min(r[2] - 1, s)) + 0.5, r[1] + Math.max(0, Math.min(r[3] - 1, t)) + 0.5];
    };
  };
  const nModels = L.models.length / 48 | 0;
  const nFaces = FA.n;
  const nTI = L.texinfo.length / 72 | 0;
  const nDisp = L.dispinfo.length / DS | 0;
  for (let m = 0; m < nModels; m++) {
    if (m && ents && !drawn.has(m)) continue;
    const place = m && drawn.get(m) || null;
    const first = MO.getInt32(m * 48 + 40, true), num3 = MO.getInt32(m * 48 + 44, true);
    for (let f = first; f < first + num3 && f < nFaces; f++) {
      const ti = FA.texinfo(f);
      if (ti < 0 || ti >= nTI) continue;
      const flags = TI.getInt32(ti * 72 + 64, true);
      if (surface && m === 0 && flags & 6 && !(flags & 128)) {
        const points = faceVerts(f)?.map(vtx);
        if (points) for (let k = 1; k < points.length - 1; k++) sky.push(...points[0], ...points[k], ...points[k + 1]);
      }
      if (flags & HIDDEN) continue;
      const td = TI.getInt32(ti * 72 + 68, true);
      if (td < 0 || td >= nTD || tdSkip[td]) continue;
      const clear = tdWater[td] || (flags & SURF_TRANS) !== 0;
      const twoSided = surface && L.unseen?.twoSided?.has(td);
      const c = tdWater[td] ? WATER : tdColor[td];
      const lm = lmUV(f, ti);
      const baseUV = surface ? Array.from({ length: 8 }, (_, k) => TI.getFloat32(ti * 72 + k * 4, true)) : null;
      const tw = Math.max(1, TD.getInt32(td * 32 + 16, true)), th = Math.max(1, TD.getInt32(td * 32 + 20, true));
      const recordUV = (p) => {
        if (!baseUV) return;
        const project = (k) => p[0] * baseUV[k] + p[1] * baseUV[k + 1] + p[2] * baseUV[k + 2] + baseUV[k + 3];
        surfaceUV.push(project(0) / tw, project(4) / th);
        materialIDs.push(td);
      };
      const di = FA.dispinfo(f);
      const corners = faceVerts(f);
      if (!corners) continue;
      const vs = corners.map(vtx);
      if (di >= 0 && di < nDisp && vs.length === 4) {
        const rect = rects.get(f);
        const o = di * DS;
        const start = [DI.getFloat32(o, true), DI.getFloat32(o + 4, true), DI.getFloat32(o + 8, true)];
        const dvStart = DI.getInt32(o + 12, true), power = DI.getInt32(o + 20, true);
        if (power < 2 || power > 4) continue;
        let s = 0, best = Infinity;
        vs.forEach((v, k) => {
          const d = Math.hypot(v[0] - start[0], v[1] - start[1], v[2] - start[2]);
          if (d < best) best = d, s = k;
        });
        const c0 = vs[s], c1 = vs[(s + 1) % 4], c2 = vs[(s + 2) % 4], c3 = vs[(s + 3) % 4];
        const size = (1 << power) + 1;
        const base2 = pos.length / 3;
        for (let i = 0; i < size; i++) {
          const t = i / (size - 1);
          const a = [c0[0] + (c1[0] - c0[0]) * t, c0[1] + (c1[1] - c0[1]) * t, c0[2] + (c1[2] - c0[2]) * t];
          const b = [c3[0] + (c2[0] - c3[0]) * t, c3[1] + (c2[1] - c3[1]) * t, c3[2] + (c2[2] - c3[2]) * t];
          for (let j = 0; j < size; j++) {
            const u = j / (size - 1);
            const flat = [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u];
            const k = (dvStart + i * size + j) * 20;
            let nx = 0, ny = 0, nz = 0, d = 0, mix = 0;
            if (k + 20 <= L.dispverts.length) {
              nx = DV.getFloat32(k, true);
              ny = DV.getFloat32(k + 4, true);
              nz = DV.getFloat32(k + 8, true);
              d = DV.getFloat32(k + 12, true);
              mix = DV.getFloat32(k + 16, true);
            }
            recordUV(flat);
            const lu = rect ? rect[0] + 0.5 + u * (rect[2] - 1) : 2;
            const lv = rect ? rect[1] + 0.5 + t * (rect[3] - 1) : 2;
            vert(flat[0] + nx * d, flat[1] + ny * d, flat[2] + nz * d, c, lu, lv, Number.isFinite(mix) ? Math.max(0, Math.min(255, Math.round(mix))) : 0);
          }
        }
        for (let i = 0; i < size - 1; i++) for (let j = 0; j < size - 1; j++) {
          const q = base2 + i * size + j;
          ind.push(q, q + size, q + 1, q + 1, q + size, q + size + 1);
          if (twoSided) ind.push(q, q + 1, q + size, q + 1, q + size + 1, q + size);
        }
        continue;
      }
      if (vs.length < 3) continue;
      const base = pos.length / 3;
      for (const v of vs) {
        recordUV(v);
        const [lu, lv] = lm(v);
        const w = place ? place(v) : v;
        vert(w[0], w[1], w[2], c, lu, lv);
      }
      for (let k = 1; k < vs.length - 1; k++) {
        (clear ? see : ind).push(base, base + k, base + k + 1);
        if (!clear && twoSided) ind.push(base, base + k + 1, base + k);
      }
    }
  }
  if (surface) overlayQuads(L, { FA, TI, nTI, nTD, nFaces, nDisp, tdSkip, tdColor, lmUV, vert, see, pos, surface, surfaceUV, materialIDs, faceVerts, vtx, packed: L.unseen?.packed });
  const nv = pos.length / 3;
  const posBytes = far ? nv * 12 : nv * 6 + 3 & ~3;
  const colBytes = nv * 3 + 3 & ~3;
  const uvBytes = nv * 4;
  const solid = ind.length;
  for (const i of see) ind.push(i);
  const H = 20;
  const out = new ArrayBuffer(H + posBytes + colBytes + uvBytes + ind.length * 4);
  const h = new DataView(out);
  h.setUint32(0, far ? 877874515 : 861097299, true);
  h.setUint32(4, nv, true);
  h.setUint32(8, ind.length, true);
  h.setUint16(12, LW, true);
  h.setUint16(14, LH, true);
  h.setUint32(16, solid, true);
  if (far) new Float32Array(out, H, nv * 3).set(pos);
  else new Int16Array(out, H, nv * 3).set(pos.map((v) => Math.max(-32767, Math.min(32767, Math.round(v)))));
  new Uint8Array(out, H + posBytes, nv * 3).set(col);
  new Uint16Array(out, H + posBytes + colBytes, nv * 2).set(uv);
  new Uint32Array(out, H + posBytes + colBytes + uvBytes, ind.length).set(ind);
  if (!surface) return Buffer.from(out);
  const marker = Buffer.from("SUV1");
  const blendBytes = Buffer.alloc(nv + 3 & ~3);
  blendBytes.set(blend);
  const chunks = [Buffer.from(out), marker, Buffer.from(new Float32Array(surfaceUV).buffer), Buffer.from(new Uint16Array(materialIDs).buffer), Buffer.from("SBL1"), blendBytes];
  if (sky.length) chunks.push(Buffer.from("SCP1"), Buffer.from(new Float32Array(sky).buffer));
  return Buffer.concat(chunks);
}
export { getReplayMovement, mapSource, getMapMesh };
