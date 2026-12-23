// Made by scripts/sync.mjs from the site's code: change it there.
import { MATERIAL_BYTES, bc1MipChain, compressImage, decodeBC1, fitBudget, imageTable, levelBytes, nativeImage } from "./shared-AXJOZSLK.js";
import { __reExport } from "./shared-LGHIKQ4L.js";
import { readFileSync } from "node:fs";
var lzma_exports = {};
__reExport(lzma_exports, lzma_star);
import * as lzma_star from "../public/lzma.js";
var dvOf = (bytes) => new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
async function readAmbient(header, lumpAt, fetchRange) {
  const version = (id) => header.getInt32(16 + 16 * id, true);
  const leafVersion = version(10);
  if (leafVersion < 0 || leafVersion > 2) return null;
  const stride = leafVersion === 1 ? 32 : 56;
  const limit = 16 * 1024 * 1024;
  const read2 = async (id) => {
    const [off, len] = lumpAt(id);
    if (len <= 0 || len > limit || header.getUint32(20 + 16 * id, true) > limit) return null;
    const raw = await fetchRange(off, len);
    if (!raw || raw.length !== len) return null;
    if (raw.length >= 17 && dvOf(raw).getUint32(0, true) === 1095588428 && dvOf(raw).getUint32(4, true) > limit) return null;
    return (0, lzma_exports.valveLzma)(raw) || raw;
  };
  const leaves = await read2(10);
  if (!leaves || leaves.length % stride) return null;
  const data = { leaves: dvOf(leaves), stride, wide: leafVersion === 2 };
  if (leafVersion === 0) return { ...data, samples: leaves };
  const count = leaves.length / stride;
  for (const id of lumpAt(53)[1] ? [55, 56] : [56]) {
    if (!lumpAt(id)[1]) continue;
    const layout = version(id);
    if (layout !== 0 && layout !== 1) continue;
    const [samples, index] = await Promise.all([read2(id), layout ? read2(id - 4) : null]).catch(() => []);
    if (!samples) continue;
    if (!layout && samples.length === count * 24) return { ...data, samples };
    if (layout && samples.length % 28 === 0 && index && (index.length === count * 4 || index.length === count * 8)) return { ...data, samples, index: dvOf(index), wideIndex: index.length === count * 8 };
  }
  return null;
}
function ambientCube(prop, propLeaves, { leaves, stride, index, samples, wide, wideIndex }) {
  let nearest = Infinity, at = -1;
  const target = prop.lightingOrigin;
  const end = Math.min(prop.firstLeaf + prop.leafCount, propLeaves.length);
  const field = (i) => wideIndex ? index.getUint32(i * 4, true) : index.getUint16(i * 2, true);
  const coord = (leaf, c) => wide ? leaves.getFloat32(leaf * stride + 12 + c * 4, true) : leaves.getInt16(leaf * stride + 8 + c * 2, true);
  for (let k = prop.firstLeaf; k < end; k++) {
    let leaf = propLeaves[k];
    if ((leaf + 1) * stride > leaves.byteLength) continue;
    if (target !== prop.origin && target.some((v, c) => v < coord(leaf, c) || v > coord(leaf, c + 3))) continue;
    if (index && !field(leaf * 2)) {
      leaf = field(leaf * 2 + 1);
      if ((leaf + 1) * stride > leaves.byteLength) continue;
    }
    const count = index ? field(leaf * 2) : 1;
    const first = index ? field(leaf * 2 + 1) * 28 : stride === 56 && !wide ? leaf * stride + 30 : leaf * 24;
    if (!count || first + (count - 1) * 28 + 24 > samples.length) continue;
    const mins = [0, 1, 2].map((c) => coord(leaf, c));
    const spans = mins.map((v, c) => coord(leaf, c + 3) - v);
    for (let n = 0; n < count; n++) {
      const j = first + n * 28;
      let distance = 0;
      for (let c = 0; c < 3; c++) {
        const fraction = index ? samples[j + 24 + c] / 255 : 0.5;
        distance += (mins[c] + spans[c] * fraction - target[c]) ** 2;
      }
      if (distance < nearest) {
        nearest = distance;
        at = j;
      }
    }
  }
  return at < 0 ? null : samples.subarray(at, at + 24);
}
import { inflateRawSync, constants as zlibConstants } from "node:zlib";
var dvOf2 = (u8) => new DataView(u8.buffer, u8.byteOffset, u8.byteLength);
var str = (u8, at, max = 256) => {
  let s = "";
  for (let i = at; i < u8.length && i < at + max && u8[i]; i++) s += String.fromCharCode(u8[i]);
  return s;
};
var MAX_FILE = 16 * 1024 * 1024;
async function pakDirectory(fetchRange, pakOff, pakLen) {
  const tailLen = Math.min(pakLen, 256 * 1024);
  const tail = await fetchRange(pakOff + pakLen - tailLen, tailLen);
  const dv = dvOf2(tail);
  let eocd = -1;
  for (let i = tail.length - 22; i >= 0; i--) if (dv.getUint32(i, true) === 101010256) {
    eocd = i;
    break;
  }
  if (eocd < 0) return /* @__PURE__ */ new Map();
  const count = dv.getUint16(eocd + 10, true), cdSize = dv.getUint32(eocd + 12, true), cdOff = dv.getUint32(eocd + 16, true);
  if (cdOff + cdSize > pakLen || cdSize > MAX_FILE) return /* @__PURE__ */ new Map();
  const inTail = cdOff - (pakLen - tailLen);
  const cd = inTail >= 0 ? tail.subarray(inTail, inTail + cdSize) : await fetchRange(pakOff + cdOff, cdSize);
  const cv = dvOf2(cd);
  const out = /* @__PURE__ */ new Map();
  for (let i = 0, o = 0; i < count && o + 46 <= cd.length; i++) {
    if (cv.getUint32(o, true) !== 33639248) break;
    const nl = cv.getUint16(o + 28, true), el = cv.getUint16(o + 30, true), cl = cv.getUint16(o + 32, true);
    const name = Buffer.from(cd.subarray(o + 46, o + 46 + nl)).toString("latin1").toLowerCase().replace(/\\/g, "/");
    out.set(name, { method: cv.getUint16(o + 10, true), csize: cv.getUint32(o + 20, true), usize: cv.getUint32(o + 24, true), local: cv.getUint32(o + 42, true) });
    o += 46 + nl + el + cl;
  }
  return out;
}
function unpack(e, raw, limit = e.usize) {
  if (e.method === 0) return raw.subarray(0, limit);
  if (e.method === 8) return new Uint8Array(inflateRawSync(raw, { finishFlush: zlibConstants.Z_SYNC_FLUSH })).subarray(0, limit);
  if (e.method === 14) return (0, lzma_exports.lzmaDecode)(raw, 4 + (raw[2] | raw[3] << 8), raw.subarray(4, 9), Math.min(limit, e.usize));
  return null;
}
async function pakFiles(fetchRange, pakOff, dir, names, head = 0) {
  const list = [...new Set(names)].map((n) => [n, dir.get(n)]).filter(([, e]) => e && e.usize <= 2 * MAX_FILE).sort((a, b) => a[1].local - b[1].local);
  const want = (e) => 30 + 1024 + (head ? Math.min(e.csize, head + 2048) : e.csize);
  const chunks = [];
  for (const [n, e] of list) {
    const c = chunks.at(-1);
    if (c && e.local - c.end < 512 * 1024 && e.local + want(e) - c.start < 24 * 1024 * 1024) {
      c.items.push([n, e]);
      c.end = Math.max(c.end, e.local + want(e));
    } else chunks.push({ start: e.local, end: e.local + want(e), items: [[n, e]] });
  }
  const out = /* @__PURE__ */ new Map();
  for (let i = 0; i < chunks.length; i += 6) await Promise.all(chunks.slice(i, i + 6).map(async (c) => {
    const buf = await fetchRange(pakOff + c.start, c.end - c.start);
    const dv = dvOf2(buf);
    for (const [n, e] of c.items) {
      try {
        const o = e.local - c.start;
        if (dv.getUint32(o, true) !== 67324752) continue;
        const data = o + 30 + dv.getUint16(o + 26, true) + dv.getUint16(o + 28, true);
        const raw = buf.subarray(data, Math.min(buf.length, data + e.csize));
        const file = unpack(e, raw, head ? Math.min(head, e.usize) : e.usize);
        if (file) out.set(n, file);
      } catch {
      }
    }
  }));
  return out;
}
function staticProps(sp, version = 0) {
  const dv = dvOf2(sp);
  let o = 0;
  const nNames = dv.getInt32(o, true);
  o += 4;
  if (nNames < 0 || nNames > 65536 || 4 + nNames * 128 + 4 > sp.length) return { names: [], props: [], leaves: [] };
  const names = [];
  for (let i = 0; i < nNames; i++, o += 128) names.push(str(sp, o, 128).toLowerCase().replace(/\\/g, "/"));
  const nLeaves = dv.getInt32(o, true);
  const leafStart = o + 4;
  const layout = (width, exact = true) => {
    const at = leafStart + nLeaves * width;
    if (nLeaves < 0 || at + 4 > sp.length) return null;
    const n2 = dv.getInt32(at, true), rest = sp.length - at - 4;
    if (n2 <= 0 || n2 > 1e5 || exact && rest % n2) return null;
    const size2 = Math.floor(rest / n2);
    return size2 >= 26 ? { width, at: at + 4, n: n2, size: size2 } : null;
  };
  const L = (version >= 13 ? layout(4) || layout(2) : layout(2) || layout(4)) || layout(2, false);
  if (!L) return { names, props: [], leaves: [] };
  const leaves = L.width === 4 ? new Uint32Array(nLeaves) : new Uint16Array(nLeaves);
  for (let i = 0; i < nLeaves; i++) leaves[i] = L.width === 4 ? dv.getUint32(leafStart + i * 4, true) : dv.getUint16(leafStart + i * 2, true);
  const { n, size } = L;
  o = L.at;
  const props = [];
  for (let i = 0; i < n; i++, o += size) {
    const f = (k) => dv.getFloat32(o + k * 4, true);
    const origin = [f(0), f(1), f(2)];
    const lightingOrigin = size >= 56 && sp[o + 31] & 2 ? [f(11), f(12), f(13)] : origin;
    let scale = [1, 1, 1];
    if (version >= 13 && size >= 88) scale = [f(19), f(20), f(21)];
    else if (version >= 11 && size >= 80) scale = [f(19), f(19), f(19)];
    if (!scale.every((v) => Number.isFinite(v) && v > 1e-3 && v < 1e3)) scale = [1, 1, 1];
    props.push({ origin, lightingOrigin, angles: [f(3), f(4), f(5)], model: dv.getUint16(o + 24, true), scale, firstLeaf: size >= 30 ? dv.getUint16(o + 26, true) : 0, leafCount: size >= 30 ? dv.getUint16(o + 28, true) : 0 });
  }
  return { names, props, leaves };
}
function modelGeometry(mdl, vvd, vtx) {
  const M = dvOf2(mdl), VV = dvOf2(vvd), VT = dvOf2(vtx);
  if (M.getUint32(0, true) !== 1414743113 || VV.getUint32(0, true) !== 1448297545) return null;
  const vStart = VV.getInt32(56, true);
  const nFix = VV.getInt32(48, true), fixStart = VV.getInt32(52, true);
  const total = VV.getInt32(16, true);
  let order = null;
  if (nFix > 0) {
    order = [];
    for (let i = 0; i < nFix; i++) {
      const src = VV.getInt32(fixStart + i * 12 + 4, true), num = VV.getInt32(fixStart + i * 12 + 8, true);
      for (let k = 0; k < num; k++) order.push(src + k);
    }
  }
  const vert = (i) => {
    const k = order ? order[i] : i;
    if (k == null || k < 0 || k >= total) return null;
    const o = vStart + k * 48;
    if (o + 48 > vvd.length) return null;
    return [VV.getFloat32(o + 16, true), VV.getFloat32(o + 20, true), VV.getFloat32(o + 24, true), VV.getFloat32(o + 28, true), VV.getFloat32(o + 32, true), VV.getFloat32(o + 36, true), VV.getFloat32(o + 40, true), VV.getFloat32(o + 44, true)];
  };
  const numSkinRef = M.getInt32(220, true), skinIndex = M.getInt32(228, true);
  const skin = (m) => m >= 0 && m < numSkinRef ? M.getInt16(skinIndex + m * 2, true) : m;
  const pos = [], nrm = [], idx = [], mat = [], uv = [];
  const nBody = M.getInt32(232, true), bodyIndex = M.getInt32(236, true);
  const vtxBody = VT.getInt32(32, true);
  if (VT.getInt32(28, true) !== nBody) return null;
  for (const sgSize of [25, 33]) {
    pos.length = nrm.length = idx.length = mat.length = uv.length = 0;
    let bad = false;
    for (let b = 0; b < nBody && !bad; b++) {
      const bp = bodyIndex + b * 16;
      if (M.getInt32(bp + 4, true) < 1) continue;
      const model = bp + M.getInt32(bp + 12, true);
      const modelVert = M.getInt32(model + 84, true) / 48;
      const nMesh = M.getInt32(model + 72, true), meshIndex = M.getInt32(model + 76, true);
      const vb = vtxBody + b * 8;
      const vModel = vb + VT.getInt32(vb + 4, true);
      const vLod = vModel + VT.getInt32(vModel + 4, true);
      if (VT.getInt32(vLod, true) !== nMesh) {
        bad = true;
        break;
      }
      const vMesh0 = vLod + VT.getInt32(vLod + 4, true);
      for (let me = 0; me < nMesh && !bad; me++) {
        const mesh = model + meshIndex + me * 116;
        const meshVert = M.getInt32(mesh + 12, true), meshNum = M.getInt32(mesh + 8, true);
        const texture = skin(M.getInt32(mesh, true));
        const vm = vMesh0 + me * 9;
        const nSG = VT.getInt32(vm, true), sg0 = vm + VT.getInt32(vm + 4, true);
        for (let g = 0; g < nSG; g++) {
          const sg = sg0 + g * sgSize;
          if (sg + sgSize > vtx.length) {
            bad = true;
            break;
          }
          const nV = VT.getInt32(sg, true), vOff = sg + VT.getInt32(sg + 4, true);
          const nI = VT.getInt32(sg + 8, true), iOff = sg + VT.getInt32(sg + 12, true);
          if (nV < 0 || nI < 0 || vOff + nV * 9 > vtx.length || iOff + nI * 2 > vtx.length) {
            bad = true;
            break;
          }
          const base = pos.length / 3;
          for (let v = 0; v < nV; v++) {
            const orig = VT.getUint16(vOff + v * 9 + 4, true);
            const p = orig < meshNum ? vert(modelVert + meshVert + orig) : null;
            if (!p) {
              bad = true;
              break;
            }
            pos.push(p[0], p[1], p[2]);
            nrm.push(p[3], p[4], p[5]);
            uv.push(p[6], p[7]);
            mat.push(texture);
          }
          if (bad) break;
          for (let k = 0; k + 2 < nI; k += 3) {
            const a = VT.getUint16(iOff + k * 2, true), c = VT.getUint16(iOff + k * 2 + 2, true), d = VT.getUint16(iOff + k * 2 + 4, true);
            if (a >= nV || c >= nV || d >= nV) {
              bad = true;
              break;
            }
            idx.push(base + a, base + c, base + d);
          }
        }
      }
    }
    if (!bad && idx.length) return { pos, nrm, idx, mat, uv };
  }
  return null;
}
function modelMaterials(mdl) {
  const M = dvOf2(mdl);
  const nTex = M.getInt32(204, true), texIndex = M.getInt32(208, true);
  const nCd = M.getInt32(212, true), cdIndex = M.getInt32(216, true);
  const dirs = [];
  for (let i = 0; i < nCd && i < 16; i++) dirs.push(str(mdl, M.getInt32(cdIndex + i * 4, true)).toLowerCase().replace(/\\/g, "/").replace(/^\/+/, ""));
  const out = [];
  for (let t = 0; t < nTex && t < 64; t++) {
    const o = texIndex + t * 64;
    const name = str(mdl, o + M.getInt32(o, true)).toLowerCase().replace(/\\/g, "/");
    out.push(dirs.map((d) => `materials/${d}${d && !d.endsWith("/") ? "/" : ""}${name}.vmt`.replace(/\/+/g, "/")));
  }
  return out;
}
function vmtBaseTexture(vmt) {
  const m = /["']?\$basetexture["']?\s+["']?([^"'\r\n]+?)["']?\s*[\r\n]/i.exec(Buffer.from(vmt).toString("latin1") + "\n");
  return m ? `materials/${m[1].trim().toLowerCase().replace(/\\/g, "/").replace(/^\/+/, "").replace(/\.vtf$/, "")}.vtf` : null;
}
function vtfReflectivity(vtf) {
  if (!vtf || vtf.length < 44 || str(vtf, 0, 4) !== "VTF") return null;
  const dv = dvOf2(vtf);
  const c = [dv.getFloat32(32, true), dv.getFloat32(36, true), dv.getFloat32(40, true)];
  return c.every((v) => Number.isFinite(v) && v >= 0 && v <= 1.5) ? c : null;
}
function vtfMaxAlpha(vtf) {
  if (!vtf || vtf.length < 64 || str(vtf, 0, 4) !== "VTF") return null;
  const dv = dvOf2(vtf);
  const minor = dv.getUint32(8, true), headerSize = dv.getUint32(12, true);
  const fmt = dv.getInt32(52, true);
  let at = -1;
  if (minor >= 3 && vtf.length >= 80) {
    const n = Math.min(32, dv.getUint32(68, true));
    for (let k = 0; k < n && 80 + k * 8 + 8 <= vtf.length; k++) if (vtf[80 + k * 8] === 48 && vtf[81 + k * 8] === 0 && vtf[82 + k * 8] === 0) at = dv.getUint32(84 + k * 8, true);
  } else {
    const lowFmt = dv.getInt32(57, true), lw = vtf[61], lh = vtf[62];
    at = headerSize + (lowFmt === 13 && lw && lh ? Math.ceil(lw / 4) * Math.ceil(lh / 4) * 8 : 0);
  }
  if (at < 0 || at + 16 > vtf.length) return null;
  const b = (i) => vtf[at + i];
  switch (fmt) {
    case 0:
    case 12:
      return b(3) / 255;
    case 1:
    case 11:
    case 8:
      return b(0) / 255;
    case 6:
      return b(1) / 255;
    case 14: {
      let m = 0;
      for (let i = 0; i < 8; i++) m = Math.max(m, b(i) & 15, b(i) >> 4);
      return m / 15;
    }
    case 15: {
      const a0 = b(0), a1 = b(1);
      const pal = a0 > a1 ? [a0, a1, ...[1, 2, 3, 4, 5, 6].map((k) => ((7 - k) * a0 + k * a1) / 7)] : [a0, a1, ...[1, 2, 3, 4].map((k) => ((5 - k) * a0 + k * a1) / 5), 0, 255];
      let bits = 0n;
      for (let i = 0; i < 6; i++) bits |= BigInt(b(2 + i)) << BigInt(8 * i);
      let m = 0;
      for (let t = 0; t < 16; t++) m = Math.max(m, pal[Number(bits >> BigInt(3 * t) & 7n)]);
      return m / 255;
    }
    default:
      return null;
  }
}
async function propList(fetchRange, gameOff, gameLen) {
  const game = await fetchRange(gameOff, Math.min(gameLen, 4 + 16 * 64));
  const G = dvOf2(game);
  const nLumps = G.getInt32(0, true);
  let sp = null;
  for (let k = 0; k < nLumps && 4 + k * 16 + 16 <= game.length; k++) {
    const o = 4 + k * 16;
    if (str(game, o, 4) !== "prps") continue;
    const flags = G.getUint16(o + 4, true), version = G.getUint16(o + 6, true), fo = G.getInt32(o + 8, true), fl = G.getInt32(o + 12, true);
    if (fl <= 0 || fl > MAX_FILE) return null;
    let raw = await fetchRange(fo, Math.max(fl, 17));
    if (flags & 1 && raw.length >= 17 && str(raw, 0, 4) === "LZMA") {
      const packed = 17 + dvOf2(raw).getUint32(8, true);
      if (packed > raw.length && packed <= MAX_FILE) raw = await fetchRange(fo, packed);
    }
    sp = flags & 1 ? (0, lzma_exports.valveLzma)(raw) : raw;
    if (sp) sp = { sp, version };
  }
  if (!sp) return null;
  return staticProps(sp.sp, sp.version);
}
async function buildProps(fetchRange, { gameOff, gameLen, pakOff, pakLen, entities = "", loadAmbient, maxBytes = Infinity, textures = false, native = false, map = null, propsOf = null }) {
  if (!(gameLen > 4) || !(pakLen > 22) && !native) return null;
  const list = await propList(fetchRange, gameOff, gameLen);
  if (!list) return null;
  const { names, props, leaves } = list;
  if (!props.length) return null;
  const dir = pakLen > 22 ? await pakDirectory(fetchRange, pakOff, pakLen) : /* @__PURE__ */ new Map();
  const files = /* @__PURE__ */ new Map();
  const vtxName = (base) => [".dx90.vtx", ".vtx", ".dx80.vtx", ".sw.vtx"].map((x) => base + x).find((n) => dir.has(n));
  const want = [];
  for (const nm of names) {
    const base = nm.replace(/\.mdl$/, "");
    if (dir.has(nm) && dir.has(base + ".vvd") && vtxName(base)) want.push(nm, base + ".vvd", vtxName(base));
  }
  for (const [k, v] of await pakFiles(fetchRange, pakOff, dir, want)) files.set(k, v);
  const { ksfEntry: ksfEntry2 } = await import("./shared-32AGRNRM.js");
  const geo = /* @__PURE__ */ new Map();
  const vmtPaths = /* @__PURE__ */ new Set();
  for (const nm of names) {
    const base = nm.replace(/\.mdl$/, "");
    const mdl = files.get(nm), vvd = files.get(base + ".vvd"), vtx = files.get(vtxName(base));
    if (!mdl || !vvd || !vtx) continue;
    try {
      const g = modelGeometry(mdl, vvd, vtx);
      if (!g) continue;
      g.materials = modelMaterials(mdl).map((list2) => list2.find((p) => dir.has(p)) || native && list2.find((p) => ksfEntry2(p)) || null);
      g.materials.forEach((p) => p && dir.has(p) && vmtPaths.add(p));
      geo.set(nm, g);
    } catch {
    }
  }
  const colour = /* @__PURE__ */ new Map();
  const vmts = await pakFiles(fetchRange, pakOff, dir, [...vmtPaths]);
  const vtfOf = /* @__PURE__ */ new Map();
  for (const [p, v] of vmts) {
    const t = vmtBaseTexture(v);
    if (t && (dir.has(t) || native && ksfEntry2(t))) vtfOf.set(p, t);
  }
  if (native) {
    for (const g of geo.values()) for (const p of g.materials) if (p && !dir.has(p)) vtfOf.set(p, p.replace(/\.vmt$/, ".vtf"));
  }
  const vtfs = await pakFiles(fetchRange, pakOff, dir, [...new Set(vtfOf.values())], 16384);
  const srgb = (c) => Math.round(255 * (c <= 31308e-7 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055));
  const linear = (b) => b / 255 <= 0.04045 ? b / 255 / 12.92 : ((b / 255 + 0.055) / 1.055) ** 2.4;
  const tone = (c) => srgb(Math.max(0.02, Math.min(0.7, c)));
  for (const [p, t] of vtfOf) {
    const r = vtfReflectivity(vtfs.get(t));
    if (r) colour.set(p, r.map(tone));
  }
  const { decodeVtf: decodeVtf2 } = await import("./shared-32AGRNRM.js");
  const palette = /* @__PURE__ */ new Map(), PAL = 32;
  for (const [p, t] of vtfOf) {
    const bytes2 = vtfs.get(t);
    if (!bytes2 || bytes2.length < 20) continue;
    const size = Math.max(bytes2[16] | bytes2[17] << 8, bytes2[18] | bytes2[19] << 8);
    if (!/(^|\/)palettes?\//.test(t) && !/(^|\/)palettes?\//.test(p) && size > 64) continue;
    const px = decodeVtf2(bytes2, PAL);
    if (px) palette.set(p, px);
  }
  const swatch = (px, u, v) => {
    const x = (Math.floor(u * PAL) % PAL + PAL) % PAL, y = (Math.floor(v * PAL) % PAL + PAL) % PAL;
    const i = (y * PAL + x) * 4;
    const c = [linear(px[i]), linear(px[i + 1]), linear(px[i + 2])], k = Math.min(1, 0.7 / Math.max(...c, 1e-6));
    return c.map((v2) => srgb(Math.max(0.02, v2 * k)));
  };
  const hidden = /* @__PURE__ */ new Set();
  for (const [p, v] of vmts) {
    const text = Buffer.from(v).toString("latin1");
    if (/["']?(%compilenodraw|\$no_draw|\$nodraw)["']?\s+["']?1\b/i.test(text) || /["']?\$alpha["']?\s+["']?(0+(\.0*)?|\.0+)["']?\s*[\r\n]/i.test(text + "\n")) hidden.add(p);
    else if (/["']?\$(translucent|alphatest)["']?\s+["']?1\b/i.test(text)) {
      const a = vtfMaxAlpha(vtfs.get(vtfOf.get(p)));
      if (a !== null && a < 0.01) hidden.add(p);
    }
  }
  for (const [nm, g] of geo) {
    if (!g.materials.some((p) => hidden.has(p))) continue;
    const idx = g.idx.filter((_, k) => !hidden.has(g.materials[g.mat[g.idx[k - k % 3]]]));
    if (!idx.length) {
      geo.delete(nm);
      continue;
    }
    const remap = /* @__PURE__ */ new Map();
    const keep2 = { pos: [], nrm: [], mat: [], uv: [], materials: g.materials, all: g.pos.length / 3, from: remap };
    keep2.idx = idx.map((i) => {
      if (!remap.has(i)) {
        remap.set(i, remap.size);
        keep2.pos.push(g.pos[i * 3], g.pos[i * 3 + 1], g.pos[i * 3 + 2]);
        keep2.nrm.push(g.nrm[i * 3], g.nrm[i * 3 + 1], g.nrm[i * 3 + 2]);
        keep2.uv.push(g.uv[i * 2], g.uv[i * 2 + 1]);
        keep2.mat.push(g.mat[i]);
      }
      return remap.get(i);
    });
    geo.set(nm, keep2);
  }
  let sun = [0.45, 0.3, 0.84];
  const env = /\{[^{}]*"classname"\s+"light_environment"[^{}]*\}/.exec(entities)?.[0];
  if (env) {
    const ang = (/"angles"\s+"([^"]+)"/.exec(env)?.[1] || "0 0 0").split(/\s+/).map(Number);
    const pitchKey = /"pitch"\s+"([^"]+)"/.exec(env);
    const p = (pitchKey ? Number(pitchKey[1]) : ang[0]) * Math.PI / 180, y = ang[1] * Math.PI / 180;
    if (Number.isFinite(p) && Number.isFinite(y)) sun = [-Math.cos(p) * Math.cos(y), -Math.cos(p) * Math.sin(y), -Math.sin(p)];
  }
  const scaled = (g, scale) => {
    const pos = g.pos.map((v, i) => v * scale[i % 3]);
    const nrm = new Array(g.nrm.length);
    for (let i = 0; i < g.nrm.length; i += 3) {
      const x = g.nrm[i] / scale[0], y = g.nrm[i + 1] / scale[1], z = g.nrm[i + 2] / scale[2];
      const l = Math.hypot(x, y, z) || 1;
      nrm[i] = x / l;
      nrm[i + 1] = y / l;
      nrm[i + 2] = z / l;
    }
    return { ...g, pos, nrm };
  };
  const keyOf = (p) => p.scale.every((v) => v === 1) ? names[p.model] : `${names[p.model]}|${p.scale.join(",")}`;
  const counts = /* @__PURE__ */ new Map();
  for (const p of props) {
    const key = keyOf(p), g = geo.get(names[p.model]);
    counts.set(key, (counts.get(key) || 0) + 1);
    if (!g || geo.has(key)) continue;
    geo.set(key, scaled(g, p.scale));
  }
  const models = [];
  for (const [nm, g] of geo) {
    if (!counts.get(nm)) continue;
    let r = 0;
    for (const v of g.pos) r = Math.max(r, Math.abs(v));
    models.push({ nm, g, r, count: counts.get(nm) });
  }
  models.sort((a, b) => b.r - a.r);
  const keep = [];
  let bytes = 28, lightingBytes = 4;
  for (const m of models) {
    const s = modelBytes(m.g) + m.count * 28;
    if (bytes + s + lightingBytes + m.count * 25 > maxBytes) continue;
    lightingBytes += m.count * 25;
    bytes += s;
    keep.push(m);
  }
  const index = new Map(keep.map((m, i) => [m.nm, i]));
  if (textures && native) {
    const list2 = props.flatMap((p, i) => index.has(keyOf(p)) ? [{ g: geo.get(keyOf(p)), at: i }] : []);
    const packed = new Set(want), away = map ? props.filter((p) => names[p.model] && !packed.has(names[p.model])) : [];
    const { gameProps } = await import("./shared-LNXOQCPD.js");
    const game = away.length ? await gameProps(map, names, away, { propsOf }).catch(() => null) : null;
    const more = [], moreIndex = /* @__PURE__ */ new Map(), images = /* @__PURE__ */ new Map(), there = [];
    if (game) {
      for (const [name, m] of game.materials) {
        vmts.set(name, Buffer.from(`"${m.unlit ? "UnlitGeneric" : "VertexLitGeneric"}" { ${m.additive ? '"$additive" "1"' : m.cutout ? '"$alphatest" "1"' : m.see ? '"$translucent" "1"' : ""} }`));
        vtfOf.set(name, m.image);
        images.set(m.image, m);
      }
      for (const p of away) {
        const g = game.geo.get(names[p.model]), key = keyOf(p);
        if (!g) continue;
        if (!moreIndex.has(key)) {
          const mine = p.scale.every((v) => v === 1) ? g : scaled(g, p.scale);
          moreIndex.set(key, more.push({ nm: key, g: mine, r: mine.pos.reduce((r, v) => Math.max(r, Math.abs(v)), 0), count: 0 }) - 1);
        }
        more[moreIndex.get(key)].count++;
        there.push(p);
        list2.push({ g, colours: await game.light(p, g) });
      }
    }
    const all = [...keep, ...more];
    if (!all.length) return null;
    const light = await propLight(fetchRange, pakOff, dir, list2).catch(() => null);
    const second = more.length ? await propModels(more, there, (p) => moreIndex.get(keyOf(p)), { sun, leaves, loadAmbient }) : null;
    return propTextures(fetchRange, pakOff, dir, all.map((m) => m.g), vmts, vtfOf, hidden, all.map((m) => m.count), native, light, { second, images });
  }
  if (!keep.length) return null;
  if (textures) return propTextures(fetchRange, pakOff, dir, keep.map((m) => m.g), vmts, vtfOf, hidden, keep.map((m) => m.count));
  const colourOf = (g, i) => {
    const m = g.materials[g.mat[i]], px = palette.get(m);
    return px && Number.isFinite(g.uv[i * 2] + g.uv[i * 2 + 1]) ? swatch(px, g.uv[i * 2], g.uv[i * 2 + 1]) : colour.get(m);
  };
  return propModels(keep, props.filter((p) => index.has(keyOf(p))), (p) => index.get(keyOf(p)), { sun, leaves, loadAmbient, colourOf });
}
var GREY = [170, 170, 170];
var modelBytes = (g) => {
  const nv = g.pos.length / 3, ni = g.idx.length;
  return 12 + (nv * 6 + 3 & ~3) + (nv * 3 + 3 & ~3) * 2 + (nv > 65535 ? ni * 4 : ni * 2 + 3 & ~3);
};
async function propModels(keep, inst, indexOf, { sun, leaves, loadAmbient, colourOf = () => null }) {
  const bytes = 28 + inst.length * 28 + keep.reduce((s, m) => s + modelBytes(m.g), 0);
  const out = new ArrayBuffer(bytes);
  const dv = new DataView(out);
  let o = 0;
  dv.setUint32(0, 827478099, true);
  dv.setUint32(4, keep.length, true);
  dv.setUint32(8, inst.length, true);
  dv.setFloat32(12, sun[0], true);
  dv.setFloat32(16, sun[1], true);
  dv.setFloat32(20, sun[2], true);
  o = 28;
  for (const { g, r } of keep) {
    const nv = g.pos.length / 3, ni = g.idx.length;
    const scale = Math.max(r, 1) / 32767;
    dv.setUint32(o, nv, true);
    dv.setUint32(o + 4, ni, true);
    dv.setFloat32(o + 8, scale, true);
    o += 12;
    const P = new Int16Array(out, o, nv * 3);
    for (let i = 0; i < nv * 3; i++) P[i] = Math.round(g.pos[i] / scale);
    o += nv * 6 + 3 & ~3;
    const N = new Int8Array(out, o, nv * 3);
    for (let i = 0; i < nv * 3; i++) N[i] = Math.max(-127, Math.min(127, Math.round(g.nrm[i] * 127)));
    o += nv * 3 + 3 & ~3;
    const C = new Uint8Array(out, o, nv * 3);
    for (let i = 0; i < nv; i++) C.set(colourOf(g, i) || GREY, i * 3);
    o += nv * 3 + 3 & ~3;
    if (nv > 65535) {
      new Uint32Array(out, o, ni).set(g.idx);
      o += ni * 4;
    } else {
      new Uint16Array(out, o, ni).set(g.idx);
      o += ni * 2 + 3 & ~3;
    }
  }
  const I = new Float32Array(out, o, inst.length * 7);
  inst.forEach((p, k) => I.set([indexOf(p), ...p.origin, ...p.angles], k * 7));
  const base = Buffer.from(out);
  const extra = 4 + inst.length * 25;
  if (!loadAmbient) return base;
  const ambient = await loadAmbient().catch(() => null);
  if (!ambient) return base;
  const trailer = Buffer.alloc(extra);
  trailer.write("SAC1");
  let found = false;
  inst.forEach((prop, i) => {
    let cube = ambientCube(prop, leaves, ambient);
    if (!cube && prop.lightingOrigin !== prop.origin) cube = ambientCube({ ...prop, lightingOrigin: prop.origin }, leaves, ambient);
    if (!cube) return;
    found = true;
    trailer[4 + i * 25] = 1;
    trailer.set(cube, 5 + i * 25);
  });
  return found ? Buffer.concat([base, trailer]) : base;
}
var LIGHT_BYTES = 32 * 1024 * 1024;
function vhvColours(b, vertices) {
  const V = dvOf2(b);
  if (b.length < 40 || V.getInt32(0, true) !== 2) return null;
  const size = V.getUint32(12, true), meshes = V.getInt32(20, true);
  if (size !== 4 && size !== 12 || meshes < 1 || 40 + meshes * 28 > b.length) return null;
  const out = new Uint8Array(vertices * 3);
  let at = 0;
  for (let m = 0; m < meshes; m++) {
    const h = 40 + m * 28, n = V.getUint32(h + 4, true), from = V.getUint32(h + 8, true);
    if (V.getUint32(h, true) !== 0) continue;
    if (from + n * size > b.length || at + n > vertices) return null;
    for (let i = 0; i < n; i++, at++) {
      const o = from + i * size;
      for (let c = 0; c < 3; c++) {
        out[at * 3 + c] = size === 4 ? b[o + 2 - c] : Math.round(((b[o + 2 - c] ** 2.2 + b[o + 6 - c] ** 2.2 + b[o + 10 - c] ** 2.2) / 3) ** (1 / 2.2));
      }
    }
  }
  return at === vertices ? out : null;
}
async function propLight(fetchRange, pakOff, dir, list) {
  const file = (i) => [`sp_hdr_${i}.vhv`, `sp_${i}.vhv`].find((n) => dir.has(n));
  const files = await pakFiles(fetchRange, pakOff, dir, list.filter((x) => x.at !== void 0).map(({ at }) => file(at)).filter(Boolean));
  const table = Buffer.alloc(list.length * 4, 255), parts = [];
  let total = 0;
  list.forEach(({ g, at, colours: read2 }, k) => {
    const bytes = at !== void 0 && files.get(file(at)), nv = g.pos.length / 3;
    const colours = total + nv <= LIGHT_BYTES / 3 && (read2 || bytes && vhvColours(bytes, g.all ?? nv));
    if (!colours) return;
    let own = colours;
    if (g.from) {
      own = new Uint8Array(nv * 3);
      for (const [was, now] of g.from) own.set(colours.subarray(was * 3, was * 3 + 3), now * 3);
    }
    table.writeUInt32LE(total, k * 4);
    parts.push(own);
    total += nv;
  });
  return total ? Buffer.concat([table, ...parts, Buffer.alloc(4 - (total * 3 & 3) & 3)]) : null;
}
var UV_SCALE = 2048;
function nearUVs({ uv, idx }) {
  const up = Int32Array.from({ length: uv.length / 2 }, (_, i) => i);
  const root = (i) => {
    while (up[i] !== i) i = up[i] = up[up[i]];
    return i;
  };
  for (let i = 0; i < idx.length; i += 3) {
    const a = root(idx[i]);
    up[root(idx[i + 1])] = a;
    up[root(idx[i + 2])] = a;
  }
  const box = /* @__PURE__ */ new Map();
  for (let i = 0; i < up.length; i++) {
    const k = root(i), u = uv[i * 2], v = uv[i * 2 + 1];
    if (!Number.isFinite(u + v)) continue;
    const b = box.get(k);
    if (!b) box.set(k, [u, u, v, v]);
    else b[0] = Math.min(b[0], u), b[1] = Math.max(b[1], u), b[2] = Math.min(b[2], v), b[3] = Math.max(b[3], v);
  }
  return uv.map((x, i) => {
    const b = box.get(root(i >> 1)), k = (i & 1) * 2;
    return b ? x - Math.round((b[k] + b[k + 1]) / 2) : x;
  });
}
async function propTextures(fetchRange, pakOff, dir, models, vmts, vtfOf, hidden, uses, native = false, light = null, { second = null, images: known = /* @__PURE__ */ new Map() } = {}) {
  const { decodeVtf: decodeVtf2, textureFiles: textureFiles2, vtfNative: vtfNative2 } = await import("./shared-32AGRNRM.js");
  const { ksfEntry: ksfEntry2, ksfFull: ksfFull2, ksfMeta: ksfMeta2 } = await import("./shared-32AGRNRM.js");
  const { PROP_BYTES, compressImage: compressImage2, fitBudget: fitBudget2, imageTable: imageTable2 } = await import("./shared-I3DFAOUY.js");
  const weight = /* @__PURE__ */ new Map();
  models.forEach((g, k) => {
    for (let i = 0; i < g.mat.length; i++) {
      const m = g.materials[g.mat[i]];
      if (m && vtfOf.has(m) && !hidden.has(m)) weight.set(m, (weight.get(m) || 0) + (uses?.[k] || 1));
    }
  });
  const how = /* @__PURE__ */ new Map(), tints = /* @__PURE__ */ new Map(), fades = /* @__PURE__ */ new Map();
  for (const m of weight.keys()) {
    const text = Buffer.from(vmts.get(m) || []).toString("latin1").replace(/\/\/[^\n]*/g, "");
    const unlit = /^\s*["']?unlitgeneric\b/i.test(text);
    const fade = native && Number(/["']?\$alpha["']?\s+["']?([\d.]+)/i.exec(text)?.[1] ?? 1);
    if (native && fade < 1 && /\$(translucent|additive)["']?\s+["']?1\b/i.test(text)) fades.set(m, Math.max(0, fade));
    if (/["']?\$additive["']?\s+["']?1\b/i.test(text)) how.set(m, native ? 512 | (unlit ? 1024 : 0) : 2);
    else if (/["']?\$selfillum["']?\s+["']?1\b/i.test(text)) {
      how.set(m, 4096);
      const rgb = /\$selfillumtint["']?\s+["']?\s*([\[{])\s*([\d.]+)\s+([\d.]+)\s+([\d.]+)/i.exec(text);
      if (rgb) {
        const tint = rgb.slice(2).map(Number);
        if (tint.every(Number.isFinite)) tints.set(m, tint.map((v) => Math.min(1, rgb[1] === "{" ? v / 255 : v)));
      }
    } else {
      const cutout = /["']?\$(translucent|alphatest)["']?\s+["']?1\b/i.test(text);
      const see = native && cutout && !/["']?\$alphatest["']?\s+["']?1\b/i.test(text);
      const game2 = vmts.has(m) ? 0 : ksfEntry2(vtfOf.get(m))?.flags || 0;
      how.set(m, (unlit ? 1024 : 0) | (see || game2 & 4 ? 256 : cutout || game2 & 1 ? 1 : 0));
    }
  }
  const order = [...weight.keys()].filter((m) => how.get(m) !== 2).sort((a, b) => weight.get(b) - weight.get(a));
  const key = (m) => vtfOf.get(m) + "|" + (tints.get(m) || "") + "|" + (fades.get(m) ?? "") + (how.get(m) & (native ? 1 | 256 | 4096 : 0) ? "a" : "");
  const variants = /* @__PURE__ */ new Map();
  for (const m of order) if (variants.size < 255) variants.set(key(m), m);
  const images = [...new Set([...variants.values()].map((m) => vtfOf.get(m)))];
  const size = variants.size <= 32 ? 128 : variants.size <= 150 ? 64 : 32;
  const deadline = Date.now() + 4e4;
  const files = await (native ? textureFiles2(fetchRange, pakOff, dir, images, 24 * 1024 * 1024, 65535, 24 * 1024 * 1024) : textureFiles2(fetchRange, pakOff, dir, images, 160 * 1024, size)).catch(() => /* @__PURE__ */ new Map());
  const pixels = [], layerOf = /* @__PURE__ */ new Map();
  const game = /* @__PURE__ */ new Map(), missing = native ? images.filter((p) => !dir.has(p)) : [];
  for (let i = 0; i < missing.length; i += 8) await Promise.all(missing.slice(i, i + 8).map(async (p) => {
    const entry = known.get(p) || ksfEntry2(p), meta = entry && await ksfMeta2(entry, deadline), png = meta && await ksfFull2(meta, deadline);
    if (png) game.set(p, png);
  }));
  for (const [k, m] of variants) {
    const png = game.get(vtfOf.get(m));
    if (png) {
      pixels.push(compressImage2(png.rgba, png.width, png.height, !!(how.get(m) & (1 | 256 | 4096))));
      layerOf.set(k, pixels.length);
      continue;
    }
    const tint = tints.get(m), fade = fades.get(m);
    if (native && !tint && fade === void 0) {
      const image = vtfNative2(files.get(vtfOf.get(m)), !!(how.get(m) & (1 | 256 | 4096)));
      if (!image) continue;
      pixels.push(image);
      layerOf.set(k, pixels.length);
      continue;
    }
    const side = native ? 512 : size, px = decodeVtf2(files.get(vtfOf.get(m)), side);
    if (!px) continue;
    if (tint) for (let i = 0; i < px.length; i += 4) for (let c = 0; c < 3; c++) px[i + c] = Math.round(px[i + c] * (1 + (tint[c] - 1) * px[i + 3] / 255));
    if (fade !== void 0) for (let i = 0; i < px.length; i += 4) {
      if (how.get(m) & 512) for (let c = 0; c < 3; c++) px[i + c] = Math.round(px[i + c] * fade);
      else px[i + 3] = Math.round(px[i + 3] * fade);
    }
    pixels.push(native ? compressImage2(px, side, side, true) : px);
    layerOf.set(k, pixels.length);
  }
  if (native) fitBudget2(pixels, PROP_BYTES);
  const codes = /* @__PURE__ */ new Map();
  for (const m of order) {
    const layer = layerOf.get(key(m));
    const flags = how.get(m) || 0;
    if (layer) codes.set(m, (flags & 1 ? -1 : 1) * (layer + (flags & ~1)));
  }
  const codeOf = (m) => codes.get(m) || 0;
  const parts = [];
  const head = Buffer.alloc(16);
  head.write(native ? "PTX2" : "PTX1");
  head.writeUInt32LE(models.length, 4);
  head.writeUInt16LE(native ? 0 : size, 8);
  head.writeUInt16LE(pixels.length, 10);
  parts.push(head);
  if (second) {
    head.writeUInt16LE(2, 14);
    const n = Buffer.alloc(4);
    n.writeUInt32LE(second.length);
    parts.push(n, second, Buffer.alloc(-second.length & 3));
  }
  for (const g of models) {
    const nv = g.pos.length / 3;
    const each = native ? 8 : 4, near = nearUVs(g);
    const b = Buffer.alloc(4 + nv * each + (nv * 2 + 3 & ~3));
    b.writeUInt32LE(nv, 0);
    const uv = native ? new Float32Array(b.buffer, b.byteOffset + 4, nv * 2) : new Int16Array(b.buffer, b.byteOffset + 4, nv * 2);
    const code = new Int16Array(b.buffer, b.byteOffset + 4 + nv * each, nv);
    for (let i = 0; i < nv; i++) {
      const c = codeOf(g.materials[g.mat[i]]);
      code[i] = c;
      if (!c) continue;
      const u = near[i * 2], v = near[i * 2 + 1];
      if (native) {
        uv[i * 2] = Number.isFinite(u) ? u : 0;
        uv[i * 2 + 1] = Number.isFinite(v) ? v : 0;
        continue;
      }
      uv[i * 2] = Number.isFinite(u) ? Math.max(-32767, Math.min(32767, Math.round(u * UV_SCALE))) : 0;
      uv[i * 2 + 1] = Number.isFinite(v) ? Math.max(-32767, Math.min(32767, Math.round(v * UV_SCALE))) : 0;
    }
    parts.push(b);
  }
  if (native && light) {
    head.writeUInt16LE(1 | (second ? 2 : 0), 14);
    const n = Buffer.alloc(4);
    n.writeUInt32LE(light.length);
    parts.push(n, light);
  }
  if (native) return Buffer.concat([...parts, ...imageTable2(pixels)]);
  for (const px of pixels) parts.push(Buffer.from(px.buffer, px.byteOffset, px.byteLength));
  return Buffer.concat(parts);
}
import { inflateSync } from "node:zlib";
var SIG = [137, 80, 78, 71, 13, 10, 26, 10];
var CHANNELS = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 };
function decodePng(bytes) {
  try {
    return read(bytes);
  } catch {
    return null;
  }
}
function read(bytes) {
  if (!bytes || bytes.length < 33 || SIG.some((v, i) => bytes[i] !== v)) return null;
  const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let width = 0, height = 0, depth = 0, type = 0, interlace = 0, palette = null, trns = null;
  const idat = [];
  for (let p = 8; p + 12 <= bytes.length; ) {
    const len = dv.getUint32(p), name = String.fromCharCode(...bytes.subarray(p + 4, p + 8));
    const data = bytes.subarray(p + 8, p + 8 + len);
    if (name === "IHDR") {
      width = dv.getUint32(p + 8);
      height = dv.getUint32(p + 12);
      depth = bytes[p + 16];
      type = bytes[p + 17];
      interlace = bytes[p + 20];
    } else if (name === "PLTE") palette = data;
    else if (name === "tRNS") trns = data;
    else if (name === "IDAT") idat.push(data);
    else if (name === "IEND") break;
    p += 12 + len;
  }
  const ch = CHANNELS[type];
  const low = (type === 0 || type === 3) && (depth === 1 || depth === 2 || depth === 4);
  if (!width || !height || width > 8192 || height > 8192 || !ch || interlace || !(low || depth === 8 || depth === 16 && type !== 3) || type === 3 && !palette) return null;
  const raw = inflateSync(Buffer.concat(idat));
  const bpp2 = Math.max(1, ch * depth / 8), stride = Math.ceil(width * ch * depth / 8);
  if (raw.length < height * (stride + 1)) return null;
  const px = new Uint8Array(height * stride);
  for (let y = 0; y < height; y++) {
    const f = raw[y * (stride + 1)], src = y * (stride + 1) + 1, row = y * stride, up = row - stride;
    for (let x = 0; x < stride; x++) {
      const a = x >= bpp2 ? px[row + x - bpp2] : 0, b = y ? px[up + x] : 0, c = x >= bpp2 && y ? px[up + x - bpp2] : 0;
      let v = raw[src + x];
      if (f === 1) v += a;
      else if (f === 2) v += b;
      else if (f === 3) v += a + b >> 1;
      else if (f === 4) {
        const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c);
        v += pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
      }
      px[row + x] = v;
    }
  }
  const rgba = new Uint8Array(width * height * 4);
  const step = depth / 8;
  const max = (1 << depth) - 1;
  for (let i = 0; i < width * height; i++) {
    const s = i * bpp2, o = i * 4;
    const sub = low && px[Math.floor(i / width) * stride + (i % width * depth >> 3)] >> 8 - depth - (i % width * depth & 7) & max;
    const at = (k) => low ? type === 0 ? Math.round(sub * 255 / max) : sub : px[s + k * step];
    if (type === 6) rgba[o] = at(0), rgba[o + 1] = at(1), rgba[o + 2] = at(2), rgba[o + 3] = at(3);
    else if (type === 2) {
      rgba[o] = at(0), rgba[o + 1] = at(1), rgba[o + 2] = at(2), rgba[o + 3] = 255;
      if (trns?.length >= 6 && depth === 8 && at(0) === trns[1] && at(1) === trns[3] && at(2) === trns[5]) rgba[o + 3] = 0;
    } else if (type === 0) rgba[o] = rgba[o + 1] = rgba[o + 2] = at(0), rgba[o + 3] = 255;
    else if (type === 4) rgba[o] = rgba[o + 1] = rgba[o + 2] = at(0), rgba[o + 3] = at(1);
    else {
      const k = at(0);
      rgba[o] = palette[k * 3] ?? 0;
      rgba[o + 1] = palette[k * 3 + 1] ?? 0;
      rgba[o + 2] = palette[k * 3 + 2] ?? 0;
      rgba[o + 3] = trns && k < trns.length ? trns[k] : 255;
    }
  }
  return { width, height, rgba };
}
var channels = /* @__PURE__ */ new Map([[0, [0, 1, 2, 3]], [1, [3, 2, 1, 0]], [2, [0, 1, 2]], [3, [2, 1, 0]], [5, [0, 0, 0]], [6, [0, 0, 0, 1]], [11, [1, 2, 3, 0]], [12, [2, 1, 0, 3]], [16, [2, 1, 0]]]);
var bpp = [4, 4, 3, 3, 0, 1, 2, 0, 0, 0, 0, 4, 4, 0, 0, 0, 4];
var blockBytes = (fmt) => fmt === 13 || fmt === 20 ? 8 : fmt === 14 || fmt === 15 || fmt === 70 ? 16 : 0;
function sizeOf(fmt, w, h) {
  return blockBytes(fmt) ? Math.ceil(w / 4) * Math.ceil(h / 4) * blockBytes(fmt) : (bpp[fmt] || 0) * w * h;
}
function rgb565(v) {
  return [Math.round((v >> 11) * 255 / 31), Math.round((v >> 5 & 63) * 255 / 63), Math.round((v & 31) * 255 / 31), 255];
}
var BC7_MODES = [[3, 4, 0, 0, 4, 0, 1, 0, 3, 0], [2, 6, 0, 0, 6, 0, 0, 1, 3, 0], [3, 6, 0, 0, 5, 0, 0, 0, 2, 0], [2, 6, 0, 0, 7, 0, 1, 0, 2, 0], [1, 0, 2, 1, 5, 6, 0, 0, 2, 3], [1, 0, 2, 0, 7, 8, 0, 0, 2, 2], [1, 0, 0, 0, 7, 7, 1, 0, 4, 0], [2, 6, 0, 0, 5, 5, 1, 0, 2, 0]];
var BC7_WEIGHTS = [null, null, [0, 21, 43, 64], [0, 9, 18, 27, 37, 46, 55, 64], [0, 4, 9, 13, 17, 21, 26, 30, 34, 38, 43, 47, 51, 55, 60, 64]];
var BC7_ANCHOR2 = new Uint8Array([15, 15, 15, 15, 15, 15, 15, 15, 15, 15, 15, 15, 15, 15, 15, 15, 15, 2, 8, 2, 2, 8, 8, 15, 2, 8, 2, 2, 8, 8, 2, 2, 15, 15, 6, 8, 2, 8, 15, 15, 2, 8, 2, 2, 2, 15, 15, 6, 6, 2, 6, 8, 15, 15, 2, 2, 15, 15, 15, 15, 15, 2, 2, 15]);
var BC7_ANCHOR3_1 = new Uint8Array([3, 3, 15, 15, 8, 3, 15, 15, 8, 8, 6, 6, 6, 5, 3, 3, 3, 3, 8, 15, 3, 3, 6, 10, 5, 8, 8, 6, 8, 5, 15, 15, 8, 15, 3, 5, 6, 10, 8, 15, 15, 3, 15, 5, 15, 15, 15, 15, 3, 15, 5, 5, 5, 8, 5, 10, 5, 10, 8, 13, 15, 12, 3, 3]);
var BC7_ANCHOR3_2 = new Uint8Array([15, 8, 8, 3, 15, 15, 3, 8, 15, 15, 15, 15, 15, 15, 15, 8, 15, 8, 15, 3, 15, 8, 15, 8, 3, 15, 6, 10, 15, 15, 10, 8, 15, 3, 15, 10, 10, 8, 9, 10, 6, 15, 8, 15, 3, 6, 6, 8, 15, 3, 15, 15, 15, 15, 15, 15, 15, 15, 15, 15, 3, 15, 15, 8]);
function parsePartitions(rows) {
  const out = new Uint8Array(rows.length * 16);
  for (let p = 0; p < rows.length; p++) {
    const s = rows[p];
    for (let t = 0; t < 16; t++) out[p << 4 | t] = s.charCodeAt(t) - 48;
  }
  return out;
}
var BC7_P2 = parsePartitions(["0011001100110011", "0001000100010001", "0111011101110111", "0001001100110111", "0000000100010011", "0011011101111111", "0001001101111111", "0000000100110111", "0000000000010011", "0011011111111111", "0000000101111111", "0000000000010111", "0001011111111111", "0000000011111111", "0000000000001111", "0000111111111111", "0000100011101111", "0111000100000000", "0000000010001110", "0111001100010000", "0011000100000000", "0000100011001110", "0000000010001100", "0111001100110001", "0011000100010000", "0000100010001100", "0110011001100110", "0011011001101100", "0001011111101000", "0000111111110000", "0111000110001110", "0011100110011100", "0101010101010101", "0000111100001111", "0101101001011010", "0011001111001100", "0011110000111100", "0101010110101010", "0110100101101001", "0101101010100101", "0111001111001110", "0001001111001000", "0011001001001100", "0011101111011100", "0110100110010110", "0011110011000011", "0110011010011001", "0000011001100000", "0100111001000000", "0010011100100000", "0000001001110010", "0000010011100100", "0110110010010011", "0011011011001001", "0110001110011100", "0011100111000110", "0110110011001001", "0110001100111001", "0111111010000001", "0001100011100111", "0000111100110011", "0011001111110000", "0010001011101110", "0100010001110111"]);
var BC7_P3 = parsePartitions(["0011001102212222", "0001001122112221", "0000200122112211", "0222002200110111", "0000000011221122", "0011001100220022", "0022002211111111", "0011001122112211", "0000000011112222", "0000111111112222", "0000111122222222", "0012001200120012", "0112011201120112", "0122012201220122", "0011011211221222", "0011200122002220", "0001001101121122", "0111001120012200", "0000112211221122", "0022002200221111", "0111011102220222", "0001000122212221", "0000001101220122", "0000110022102210", "0122012200110000", "0012001211222222", "0110122112210110", "0000011012211221", "0022110211020022", "0110011020022222", "0011012201220011", "0000200022112221", "0000000211221222", "0222002200120011", "0011001200220222", "0120012001200120", "0000111122220000", "0120120120120120", "0120201212010120", "0011220011220011", "0011112222000011", "0101010101012222", "0000000021212121", "0022112200221122", "0022001100220011", "0220122102201221", "0101222222220101", "0000212121212121", "0101010122222222", "0222011102220111", "0002111200021112", "0000211221122112", "0222011101110222", "0002111211120002", "0110011001102222", "0000000021122112", "0110011022222222", "0022001100110022", "0022112211220022", "0000000000002112", "0002000100020001", "0222122202221222", "0101222222222222", "0111201122012220"]);
var bc7Words = new Uint32Array(4);
var bc7R = new Uint8Array(6);
var bc7G = new Uint8Array(6);
var bc7B = new Uint8Array(6);
var bc7A = new Uint8Array(6);
var bc7Idx1 = new Uint8Array(16);
var bc7Idx2 = new Uint8Array(16);
function decodeBc7Block(dv, start, out, width, height, bx, by) {
  const b0 = dv.getUint32(start, true);
  const first = b0 & 255;
  if (first === 0) {
    for (let t = 0; t < 16; t++) {
      const py = by + (t >> 2), px = bx + (t & 3);
      if (py >= height || px >= width) continue;
      const p = (py * width + px) * 4;
      out[p] = 0;
      out[p + 1] = 0;
      out[p + 2] = 0;
      out[p + 3] = 0;
    }
    return;
  }
  bc7Words[0] = b0;
  bc7Words[1] = dv.getUint32(start + 4, true);
  bc7Words[2] = dv.getUint32(start + 8, true);
  bc7Words[3] = dv.getUint32(start + 12, true);
  let mode = 0;
  while ((first >> mode & 1) === 0) mode++;
  let pos = mode + 1;
  const read2 = (n) => {
    if (!n) return 0;
    const wi = pos >> 5, bi = pos & 31;
    let v = bc7Words[wi] >>> bi;
    if (bi + n > 32) v |= bc7Words[wi + 1] << 32 - bi;
    pos += n;
    return v & (1 << n) - 1;
  };
  const [ns, pb, rb, isb, cb, ab, epb, spb, ib, ib2] = BC7_MODES[mode];
  const part = read2(pb);
  const rot = read2(rb);
  const idxSel = read2(isb);
  const epCount = ns * 2;
  for (let i = 0; i < epCount; i++) bc7R[i] = read2(cb);
  for (let i = 0; i < epCount; i++) bc7G[i] = read2(cb);
  for (let i = 0; i < epCount; i++) bc7B[i] = read2(cb);
  if (ab) {
    for (let i = 0; i < epCount; i++) bc7A[i] = read2(ab);
  } else {
    for (let i = 0; i < epCount; i++) bc7A[i] = 255;
  }
  const hasP = epb || spb;
  if (epb) {
    for (let i = 0; i < epCount; i++) {
      const p = read2(1);
      bc7R[i] = bc7R[i] << 1 | p;
      bc7G[i] = bc7G[i] << 1 | p;
      bc7B[i] = bc7B[i] << 1 | p;
      if (ab) bc7A[i] = bc7A[i] << 1 | p;
    }
  } else if (spb) {
    for (let s = 0; s < ns; s++) {
      const p = read2(1);
      for (let j = 0; j < 2; j++) {
        const i = s * 2 + j;
        bc7R[i] = bc7R[i] << 1 | p;
        bc7G[i] = bc7G[i] << 1 | p;
        bc7B[i] = bc7B[i] << 1 | p;
      }
    }
  }
  const cPrec = cb + hasP, cShift = 8 - cPrec, cRep = 2 * cPrec - 8;
  for (let i = 0; i < epCount; i++) {
    bc7R[i] = bc7R[i] << cShift | bc7R[i] >> cRep;
    bc7G[i] = bc7G[i] << cShift | bc7G[i] >> cRep;
    bc7B[i] = bc7B[i] << cShift | bc7B[i] >> cRep;
  }
  if (ab) {
    const aPrec = ab + hasP, aShift = 8 - aPrec, aRep = 2 * aPrec - 8;
    for (let i = 0; i < epCount; i++) {
      bc7A[i] = bc7A[i] << aShift | bc7A[i] >> aRep;
    }
  }
  const anchor1 = ns === 2 ? BC7_ANCHOR2[part] : ns === 3 ? BC7_ANCHOR3_1[part] : -1;
  const anchor2 = ns === 3 ? BC7_ANCHOR3_2[part] : -1;
  for (let t = 0; t < 16; t++) {
    const isAnchor = t === 0 || t === anchor1 || t === anchor2;
    bc7Idx1[t] = read2(isAnchor ? ib - 1 : ib);
  }
  if (ib2) {
    for (let t = 0; t < 16; t++) bc7Idx2[t] = read2(t === 0 ? ib2 - 1 : ib2);
  }
  const colorIdx = idxSel ? bc7Idx2 : bc7Idx1;
  const alphaIdx = ib2 ? idxSel ? bc7Idx1 : bc7Idx2 : bc7Idx1;
  const colorW = BC7_WEIGHTS[idxSel ? ib2 : ib];
  const alphaW = BC7_WEIGHTS[ib2 ? idxSel ? ib : ib2 : ib];
  const partBase = part << 4;
  for (let t = 0; t < 16; t++) {
    const py = by + (t >> 2), px = bx + (t & 3);
    if (py >= height || px >= width) continue;
    const s = ns === 1 ? 0 : ns === 2 ? BC7_P2[partBase | t] : BC7_P3[partBase | t];
    const e0 = s * 2, e1 = e0 + 1;
    const wc = colorW[colorIdx[t]], wa = alphaW[alphaIdx[t]];
    const ic = 64 - wc, ia = 64 - wa;
    let r = ic * bc7R[e0] + wc * bc7R[e1] + 32 >> 6;
    let g = ic * bc7G[e0] + wc * bc7G[e1] + 32 >> 6;
    let b = ic * bc7B[e0] + wc * bc7B[e1] + 32 >> 6;
    let a = ab ? ia * bc7A[e0] + wa * bc7A[e1] + 32 >> 6 : 255;
    if (rot === 1) {
      const tmp = r;
      r = a;
      a = tmp;
    } else if (rot === 2) {
      const tmp = g;
      g = a;
      a = tmp;
    } else if (rot === 3) {
      const tmp = b;
      b = a;
      a = tmp;
    }
    const p = (py * width + px) * 4;
    out[p] = r;
    out[p + 1] = g;
    out[p + 2] = b;
    out[p + 3] = a;
  }
}
function readBlock(dv, start, fmt, out, width, height, bx, by) {
  if (fmt === 70) return decodeBc7Block(dv, start, out, width, height, bx, by);
  const c = start + (blockBytes(fmt) === 16 ? 8 : 0);
  const a = dv.getUint16(c, true), b = dv.getUint16(c + 2, true);
  const palette = [rgb565(a), rgb565(b)];
  const four = a > b || fmt === 14 || fmt === 15;
  const blend = (k, n) => palette[0].map((v, i) => Math.round(((n - k) * v + k * palette[1][i]) / n));
  palette.push(blend(1, four ? 3 : 2), four ? blend(2, 3) : [0, 0, 0, 0]);
  const colors = dv.getUint32(c + 4, true);
  let alpha;
  if (fmt === 15) {
    const lo = dv.getUint8(start), hi = dv.getUint8(start + 1), n = lo > hi ? 7 : 5;
    alpha = [lo, hi];
    for (let i = 1; i < n; i++) alpha.push(Math.round(((n - i) * lo + i * hi) / n));
    if (n === 5) alpha.push(0, 255);
  }
  for (let i = 0; i < 16; i++) {
    const x = bx + (i & 3), y = by + (i >> 2);
    if (x >= width || y >= height) continue;
    const at = (y * width + x) * 4;
    out.set(palette[colors >>> 2 * i & 3], at);
    if (fmt === 14) out[at + 3] = (dv.getUint8(start + (i >> 1)) >> (i & 1) * 4 & 15) * 17;
    if (alpha) {
      const bit = 3 * i, byte = start + 2 + (bit >> 3);
      const bits = dv.getUint8(byte) | dv.getUint8(byte + 1) << 8;
      out[at + 3] = alpha[bits >> (bit & 7) & 7];
    }
  }
}
function vtfLevel(bytes, target, available) {
  if (!bytes || bytes.length < 64 || bytes[0] !== 86 || bytes[1] !== 84 || bytes[2] !== 70 || bytes[3] !== 0) return null;
  const d = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const minor = d.getUint32(8, true), header = d.getUint32(12, true);
  const width = d.getUint16(16, true), height = d.getUint16(18, true), fmt = d.getInt32(52, true);
  const frames = d.getUint16(24, true), levels = bytes[56];
  if (d.getUint32(4, true) !== 7 || !width || !height || !frames || !levels || levels > 16 || !sizeOf(fmt, 1, 1) || d.getUint32(20, true) & 16384 || minor >= 2 && (bytes.length < 65 || d.getUint16(63, true) > 1)) return null;
  let off = header;
  if (minor >= 3) {
    if (bytes.length < 80) return null;
    off = -1;
    const n = Math.min(d.getUint32(68, true), bytes.length - 80 >> 3);
    for (let i = 0; i < n; i++) {
      const p = 80 + i * 8;
      if (d.getUint32(p, true) === 48) off = d.getUint32(p + 4, true);
    }
  } else off += sizeOf(d.getInt32(57, true), bytes[61], bytes[62]);
  if (off < header || header < 64) return null;
  let best;
  for (let l = levels - 1; l >= 0; l--) {
    const w = Math.max(1, width >> l), h = Math.max(1, height >> l), size = sizeOf(fmt, w, h);
    if (off + size > available) break;
    best = { w, h, off, fmt, end: off + size };
    if (Math.max(w, h) >= target) break;
    off += size * frames;
  }
  return best || null;
}
function sampleSpans(length, target) {
  return Array.from({ length: target }, (_, i) => {
    if (length > target) return [i * length / target, (i + 1) * length / target];
    const p = Math.floor((i + 0.5) * length / target);
    return [p, p + 1];
  });
}
function decodeVtf(bytes, target) {
  if (!Number.isSafeInteger(target) || target < 1) return null;
  const best = vtfLevel(bytes, target, bytes?.length);
  return best && fitSquare(decodeLevel(bytes, best), best.w, best.h, target);
}
function decodeLevel(bytes, best) {
  const { w, h, fmt } = best;
  const d = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const rgba = new Uint8Array(w * h * 4);
  if (blockBytes(fmt)) {
    let cursor = best.off;
    for (let y = 0; y < h; y += 4) for (let x = 0; x < w; x += 4) {
      readBlock(d, cursor, fmt, rgba, w, h, x, y);
      cursor += blockBytes(fmt);
    }
  } else {
    const order = channels.get(fmt);
    for (let i = 0; i < w * h; i++) {
      const p = best.off + i * bpp[fmt];
      for (let k = 0; k < 4; k++) rgba[i * 4 + k] = order[k] == null ? 255 : bytes[p + order[k]];
    }
  }
  return rgba;
}
var vtfNative = (bytes, alpha) => nativeImage(bytes, alpha, { sizeOf, decode: decodeLevel });
function fitSquare(rgba, w, h, target) {
  if (w === target && h === target) return rgba;
  const out = new Uint8Array(target * target * 4);
  const xs = sampleSpans(w, target), ys = sampleSpans(h, target);
  for (let y = 0; y < target; y++) for (let x = 0; x < target; x++) {
    const [left, right] = xs[x], [top, bottom] = ys[y];
    const area = (right - left) * (bottom - top);
    let r = 0, g = 0, b = 0, a = 0;
    for (let sy = Math.floor(top); sy < bottom; sy++) {
      const dy = Math.min(sy + 1, bottom) - Math.max(sy, top);
      for (let sx = Math.floor(left); sx < right; sx++) {
        const weight = dy * (Math.min(sx + 1, right) - Math.max(sx, left));
        const i2 = 4 * (sy * w + sx);
        r += rgba[i2] * weight;
        g += rgba[i2 + 1] * weight;
        b += rgba[i2 + 2] * weight;
        a += rgba[i2 + 3] * weight;
      }
    }
    const i = (y * target + x) * 4;
    out[i] = Math.round(r / area);
    out[i + 1] = Math.round(g / area);
    out[i + 2] = Math.round(b / area);
    out[i + 3] = Math.round(a / area);
  }
  return out;
}
var maxIncludes = 3;
function materialPath(value, extension) {
  const parts = value.trim().toLowerCase().replace(/\\/g, "/").split("/").filter((p) => p && p !== ".");
  if (parts[0] === "materials") parts.shift();
  if (!parts.length || parts.includes("..")) return null;
  const path = "materials/" + parts.join("/");
  return path.endsWith(extension) ? path : path + extension;
}
function materialFields(bytes) {
  const text = Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength).toString("latin1").replace(/^\xEF\xBB\xBF/, "");
  const tokens = /\/\/[^\r\n]*|\/\*[\s\S]*?(?:\*\/|$)|"[^"]*"|'[^']*'|[{}]|\[[^\]\r\n]*\]|[^\s{}"]+/g;
  const blocks = [];
  let key = null, include = null, base = null, insert = null, replace = null, alpha = false, surfaceprop = null;
  let base2 = null, insert2 = null, replace2 = null, detail = null, detailScale, detailMode, detailFactor;
  let fogColor = null, refractTint = null, modulate = null, seamless, normal = null, fogStart, fogEnd;
  let additive = false, translucent = false, opacity, proxy = null, shader = null;
  for (const [token] of text.matchAll(tokens)) {
    if (token.startsWith("//") || token.startsWith("/*")) continue;
    if (token === "{") {
      if (!blocks.length) shader = key;
      blocks.push(key);
      if (blocks.length === 3 && blocks[1] === "proxies") proxy = { name: key, kv: {} };
      key = null;
    } else if (token === "}") {
      if (proxy && blocks.length === 3) {
        const average = proxyAverage(proxy);
        if (average !== null) opacity = average;
        proxy = null;
      }
      blocks.pop();
      key = null;
    } else {
      const word = (token[0] === '"' || token[0] === "'" ? token.slice(1, -1) : token).toLowerCase();
      if (key === null) {
        if (!token.startsWith("[")) key = word;
        continue;
      }
      const root = blocks.length === 1;
      const patchEdit = blocks[0] === "patch" && blocks.length === 2;
      if (key === "include" && root && blocks[0] === "patch") include = materialPath(word, ".vmt");
      if (key === "$basetexture") {
        if (root) base = materialPath(word, ".vtf");
        else if (patchEdit && blocks[1] === "replace") replace = materialPath(word, ".vtf");
        else if (patchEdit && blocks[1] === "insert") insert = materialPath(word, ".vtf");
      }
      if (key === "$basetexture2") {
        if (root) base2 = materialPath(word, ".vtf");
        else if (patchEdit && blocks[1] === "replace") replace2 = materialPath(word, ".vtf");
        else if (patchEdit && blocks[1] === "insert") insert2 = materialPath(word, ".vtf");
      }
      if (root || patchEdit) {
        if (key === "$detail") detail = materialPath(word, ".vtf");
        if (key === "$blendmodulatetexture") modulate = materialPath(word, ".vtf");
        if (key === "$detailscale") detailScale = Number(word.replace(/^\[/, "").split(/\s+/)[0]);
        if (key === "$detailblendmode") detailMode = Number(word);
        if (key === "$detailblendfactor") detailFactor = Number(word);
        if (key === "$fogcolor") fogColor = vmtColor(word);
        if (key === "$refracttint") refractTint = vmtColor(word);
        if (key === "$normalmap" || key === "$bumpmap" && !normal) normal = materialPath(word, ".vtf");
        if (key === "$fogstart") fogStart = Number(word);
        if (key === "$fogend") fogEnd = Number(word);
        if (key === "$seamless_scale") seamless = Number(word);
      }
      if ((key === "$alphatest" || key === "$translucent") && Number(word) === 1) alpha = true;
      if (key === "$translucent" && Number(word) === 1) translucent = true;
      if (key === "$additive" && Number(word) === 1) additive = true;
      if (key === "$surfaceprop" && (root || patchEdit)) surfaceprop = word;
      if (key === "$alpha" && (root || patchEdit) && opacity === void 0 && Number.isFinite(Number(word))) opacity = Math.max(0, Math.min(1, Number(word)));
      if (proxy) proxy.kv[key] = word;
      key = null;
    }
  }
  return { include, texture: replace || insert || base, texture2: replace2 || insert2 || base2, alpha, surfaceprop, additive, translucent, opacity, shader: shader === "patch" ? null : shader, detail, detailScale, detailMode, detailFactor, fogColor, refractTint, modulate, seamless, normal, fogStart, fogEnd };
}
function vmtColor(word) {
  const n = word.replace(/[[\]{}]/g, " ").trim().split(/\s+/).map(Number);
  if (n.length < 3 || !n.slice(0, 3).every(Number.isFinite)) return null;
  const k = word.trim().startsWith("{") || n.slice(0, 3).some((v) => v > 1) ? 1 : 255;
  return n.slice(0, 3).map((v) => Math.max(0, Math.min(255, Math.round(v * k))));
}
function proxyAverage({ name, kv }) {
  if (name !== "sine" || kv.resultvar !== "$alpha") return null;
  const lo = Number(kv.sinemin ?? -1), hi = Number(kv.sinemax ?? 1);
  if (!Number.isFinite(lo) || !Number.isFinite(hi)) return null;
  let sum = 0;
  for (let i = 0; i < 64; i++) sum += Math.max(0, Math.min(1, lo + (hi - lo) * (Math.sin(2 * Math.PI * (i + 0.5) / 64) + 1) / 2));
  return sum / 64;
}
async function materialInfo(vmtPath, readFile) {
  let path = materialPath(vmtPath, ".vmt"), texture = null, alpha = false, surfaceprop = null, last = path;
  let additive = false, translucent = false, opacity, shader = null, texture2 = null, detail = null;
  let fogColor = null, refractTint = null, modulate = null, seamless, normal = null, fogStart, fogEnd;
  const seen = /* @__PURE__ */ new Set();
  while (path && seen.size <= maxIncludes && !seen.has(path)) {
    seen.add(path);
    last = path;
    const bytes = await readFile(path);
    if (!bytes) break;
    const material = materialFields(bytes);
    texture ||= material.texture;
    alpha ||= material.alpha;
    additive ||= material.additive;
    translucent ||= material.translucent;
    surfaceprop ||= material.surfaceprop;
    if (opacity === void 0) opacity = material.opacity;
    shader ||= material.shader;
    texture2 ||= material.texture2;
    modulate ||= material.modulate;
    fogColor ||= material.fogColor;
    refractTint ||= material.refractTint;
    normal ||= material.normal;
    fogStart ??= material.fogStart;
    fogEnd ??= material.fogEnd;
    if (seamless === void 0) seamless = material.seamless;
    if (!detail && material.detail) {
      detail = { texture: material.detail, scale: Number.isFinite(material.detailScale) && material.detailScale > 0 ? material.detailScale : 4, mode: Number.isFinite(material.detailMode) ? material.detailMode : 0, factor: Number.isFinite(material.detailFactor) ? Math.max(0, Math.min(1, material.detailFactor)) : 1 };
    }
    path = material.include;
  }
  const wvt = /vertextransition/.test(shader || "");
  return { texture, texture2: wvt ? texture2 : null, modulate: wvt && texture2 ? modulate : null, alpha, surfaceprop, last, additive, translucent, opacity: opacity ?? 1, unlit: shader === "unlitgeneric", refract: shader === "refract", detail, fogColor, refractTint, normal, fogStart, fogEnd, seamless: seamless > 0 && seamless < 1 ? seamless : 0 };
}
var WATER = /water|liquid|slime/;
async function resolveBaseTexture(vmtPath, readFile) {
  const { texture, alpha } = await materialInfo(vmtPath, readFile);
  return texture ? { texture, alpha } : null;
}
var STAND_IN_KINDS = ["generic", "concrete", "metal", "metal floor", "wood", "rock", "stone blocks", "brick", "tile", "ground", "dev grid", "fabric", "plain"];
var PROP_KIND = [[/^(glass|water|slosh|wade|ice_?water)/, -1], [/grate|plate|catwalk|ladder/, 3], [/metal|chain|vent|pipe|canister|computer/, 2], [/wood|crate/, 4], [/rock|boulder|stone/, 5], [/brick/, 7], [/tile|ceramic|porcelain/, 8], [/carpet|cloth|rubber|cardboard|paper/, 11], [/dirt|grass|gravel|mud|sand|snow|foliage|ice|antlion/, 9], [/concrete|plaster|default/, 1]];
function standInKind(name, { texture = "", surfaceprop = "", base = "" } = {}) {
  const words = [name, base, texture].join(" ").toLowerCase().replace(/\\/g, "/");
  if (/glass|window|water|liquid|slime|lava|translucent|decal|overlay|_card\b|(^|[\s/])tools\//.test(words)) return -1;
  if (/(^|\/)dev\/|dev_|measure/.test(words)) return 10;
  if (/(^|\/|tools)(white|black|gr[ae]y|red|blue|green|yellow|orange|purple|pink)\d*[a-z]?(_(unlit|nochop|noshadow|nodraw|nolight))*(\s|$)/.test(words)) return 12;
  for (const [re, kind] of [[/brick/, 7], [/tile|marble|mosaic|checker|parquet/, 8], [/wood|plank|crate|bark|timber/, 4], [/cobble|stonewall|stone_?wall|stone_?block|masonry|ashlar|stonefloor|stone_?floor|castle/, 6], [/rock|cliff|mountain|boulder|cave|canyon/, 5], [/grass|dirt|mud|sand|snow|gravel|ground|soil|turf/, 9], [/grate|floorplate|diamond|tread|metalfloor|metal_?floor|catwalk/, 3], [/cement|concrete|plaster|asphalt|stucco/, 1], [/metal|steel|iron|pipe|hull|rust|chrome|alumin|vent|combine|tech|panel|train/, 2], [/carpet|fabric|cloth|rug|curtain|leather|felt/, 11], [/stone/, 6], [/concrete|plaster|cement|asphalt|road|stucco|wall|ceiling|floor|pavement|paver/, 1]]) if (re.test(words)) return kind;
  const prop = String(surfaceprop || "").toLowerCase();
  for (const [re, kind] of PROP_KIND) if (re.test(prop)) return kind;
  return 0;
}
async function packedVmtReader(fetchRange, off, dir, roots) {
  const files = new Map(roots);
  let batch = roots;
  for (let depth = 0; depth < maxIncludes; depth++) {
    const next = /* @__PURE__ */ new Set();
    for (const bytes of batch.values()) {
      const { include } = materialFields(bytes);
      if (include && dir.has(include) && !files.has(include)) next.add(include);
    }
    if (!next.size) break;
    batch = await pakFiles(fetchRange, off, dir, next);
    for (const path of next) files.set(path, batch.get(path));
  }
  return (path) => files.get(path);
}
async function textureFiles(fetchRange, off, dir, paths, head, target, maxFile = 4 * 1024 * 1024) {
  const files = await pakFiles(fetchRange, off, dir, paths, head);
  const retry = [];
  for (const path of new Set(paths)) {
    const e = dir.get(path), bytes = files.get(path);
    if (!e || e.usize > maxFile || e.csize > maxFile || bytes?.length === e.usize) continue;
    if (!bytes || vtfLevel(bytes, target, e.usize)?.end > bytes.length) retry.push(path);
  }
  if (retry.length) {
    const full = await pakFiles(fetchRange, off, dir, retry);
    for (const [path, bytes] of full) if (bytes.length === dir.get(path).usize) files.set(path, bytes);
  }
  return files;
}
var donorIndex = null;
function donorList() {
  if (!donorIndex) {
    try {
      const data = JSON.parse(readFileSync(new URL("./surf-donors.json", import.meta.url), "utf8"));
      donorIndex = { maps: data.maps || [], files: data.files || {} };
    } catch {
      donorIndex = { maps: [], files: {} };
    }
  }
  return donorIndex;
}
var MAX_DONOR_MAPS = 12;
var DONOR_TIME = 2e4;
function donorWants(name, material, dir) {
  const out = [];
  const add = (path) => path && !dir.has(path) && !out.includes(path.slice(10)) && out.push(path.slice(10));
  if (material?.texture) add(material.texture);
  if (material?.last && !dir.has(material.last)) {
    add(material.last);
    add(material.last.slice(0, -4) + ".vtf");
  }
  add(`materials/${name}.vmt`);
  add(`materials/${name}.vtf`);
  return out;
}
async function donorTextures(ids, names, info, dir, openMap, index = donorList()) {
  if (!openMap || !Object.keys(index.files).length) return /* @__PURE__ */ new Map();
  const plan = /* @__PURE__ */ new Map();
  const wants = ids.map((id) => [id, donorWants(names[id], info.get(id), dir).map((key, rank) => [key, rank, (index.files[key] || []).map((i) => index.maps[i]).filter(Boolean)]).filter(([, , list]) => list.length)]);
  for (const first of [true, false]) {
    for (const [id, list] of wants) {
      for (const [key, rank, maps] of first ? list.slice(0, 1) : list.slice(1)) {
        const map = maps.find((m) => plan.has(m)) || (plan.size < MAX_DONOR_MAPS ? maps[0] : null);
        if (!map) continue;
        if (!plan.has(map)) plan.set(map, []);
        plan.get(map).push([id, key, rank]);
      }
    }
  }
  const found = /* @__PURE__ */ new Map();
  const keep = (id, rank, value) => {
    if (!found.has(id) || found.get(id).rank > rank) found.set(id, { ...value, rank });
  };
  const read2 = async (map, wants2) => {
    const { fetchRange, off, len } = await openMap(map);
    const ddir = len > 22 ? await pakDirectory(fetchRange, off, len) : /* @__PURE__ */ new Map();
    const vmtPaths = wants2.filter(([, k]) => k.endsWith(".vmt")).map(([, k]) => "materials/" + k).filter((p) => ddir.has(p));
    const reader = await packedVmtReader(fetchRange, off, ddir, await pakFiles(fetchRange, off, ddir, vmtPaths));
    const open = { fetchRange, off, dir: ddir };
    const infos = /* @__PURE__ */ new Map();
    for (const [id, key, rank] of wants2) {
      const path = "materials/" + key;
      if (key.endsWith(".vtf")) {
        if (ddir.has(path)) keep(id, rank, { map, open, texture: path, flags: blendFlags(info.get(id) || {}) });
        continue;
      }
      if (!ddir.has(path)) continue;
      if (!infos.has(path)) infos.set(path, materialInfo(path, (p) => reader(p)));
      const m = await infos.get(path);
      if (m.texture && ddir.has(m.texture)) {
        const own = info.get(id) || {};
        keep(id, rank, { map, open, texture: m.texture, flags: blendFlags({ alpha: own.alpha || m.alpha, additive: own.additive || m.additive, translucent: own.translucent || m.translucent, unlit: own.unlit || m.unlit }) });
      }
    }
  };
  const all = Promise.allSettled([...plan].map(([map, wants2]) => read2(map, wants2)));
  await Promise.race([all, new Promise((resolve) => setTimeout(resolve, DONOR_TIME).unref?.())]);
  return found;
}
var ksfIndex = null;
function ksfList() {
  if (!ksfIndex) {
    try {
      const data = JSON.parse(readFileSync(new URL("./surf-ksf-textures.json", import.meta.url), "utf8"));
      ksfIndex = { files: data.files || {}, materials: data.materials || {}, water: data.water || {} };
    } catch {
      ksfIndex = { files: {}, materials: {}, water: {} };
    }
  }
  return ksfIndex;
}
var KSF_FILES = "https://ksf.surf/files/viewer/materials/";
var KSF_TIME = 25e3;
var ksfCache = /* @__PURE__ */ new Map();
var ksfCacheBytes = 0;
function ksfEntry(path, index = ksfList()) {
  if (!path) return null;
  const key = path.replace(/^materials\//, "").replace(/\.(vtf|vmt)$/, "");
  const v = index.files?.[key];
  return v ? { path: key, hash: v.slice(0, 16), flags: Number(v.slice(16)) || 0 } : null;
}
function ksfMaterial(name, index = ksfList()) {
  if (!name) return null;
  const key = name.replace(/^materials\//, "").replace(/\.vmt$/, "").replace(/^maps\/[^/]+\/(.+?)(_-?\d+_-?\d+_-?\d+)?$/, "$1");
  const v = index.materials?.[key];
  if (!v) return null;
  const [texture, flags = 0, texture2, modulate, detail, detailScale] = typeof v === "string" ? [v] : v;
  const vtf = (p) => p ? `materials/${p}.vtf` : null;
  return { texture: vtf(texture), flags, texture2: vtf(texture2), modulate: vtf(modulate), detail: vtf(detail), detailScale: Number(detailScale) > 0 ? Number(detailScale) : 4 };
}
function ksfWater(name, index = ksfList()) {
  const v = index.water?.[(name || "").replace(/^materials\//, "").replace(/\.vmt$/, "").replace(/^maps\/[^/]+\/(.+?)(_-?\d+_-?\d+_-?\d+)?$/, "$1")];
  return v ? { normal: `materials/${v[0]}.vtf`, fogColor: v[1], fogStart: v[2], fogEnd: v[3], refractTint: v[4] } : null;
}
function ksfWants(name, material) {
  return [material?.texture, material?.last, `materials/${name}.vtf`].filter(Boolean);
}
async function ksfFetch(url, deadline, json) {
  if (ksfCache.has(url)) {
    const hit = ksfCache.get(url);
    ksfCache.delete(url);
    ksfCache.set(url, hit);
    return hit.value;
  }
  const value = await ksfDownload(url, deadline, json);
  if (value) {
    const bytes = json ? 2048 : value.length;
    ksfCache.set(url, { value, bytes });
    ksfCacheBytes += bytes;
    const cap = (Number(process.env.SURF_KSF_CACHE_MB) || 128) * 1024 * 1024;
    for (const [key, old] of ksfCache) {
      if (ksfCacheBytes <= cap) break;
      ksfCache.delete(key);
      ksfCacheBytes -= old.bytes;
    }
  }
  return value;
}
async function ksfDownload(url, deadline, json) {
  const left = deadline - Date.now();
  if (left < 500) return null;
  try {
    const res = await fetch(url, { headers: { "User-Agent": "Mozilla/5.0 (compatible; personal-site-surf-stats)" }, signal: AbortSignal.timeout(Math.min(left, 15e3)) });
    if (!res.ok) return null;
    return json ? await res.json() : new Uint8Array(await res.arrayBuffer());
  } catch {
    return null;
  }
}
var urlPath = (path) => path.split("/").map(encodeURIComponent).join("/");
async function ksfMeta(entry, deadline = Date.now() + KSF_TIME) {
  const meta = await ksfFetch(`${KSF_FILES}${urlPath(entry.path)}.vtf/${entry.hash}.vtf.json`, deadline, true);
  if (!meta?.width || !meta?.height || !Array.isArray(meta.elements)) return null;
  const levels = /* @__PURE__ */ new Map();
  for (const e of meta.elements) if (typeof e?.url === "string" && /^\/files\/viewer\/materials\/.+\.png$/.test(e.url) && Number.isInteger(e.level)) levels.set(e.level, "https://ksf.surf" + e.url);
  return levels.size ? { width: meta.width, height: meta.height, levels } : null;
}
async function ksfPixels(meta, target, deadline = Date.now() + KSF_TIME) {
  let pick = null;
  for (const [level, url] of [...meta.levels].sort((a, b) => b[0] - a[0])) {
    pick = url;
    if (Math.max(meta.width >> level, meta.height >> level) >= target) break;
  }
  const png = decodePng(await ksfFetch(pick, deadline, false));
  return png ? fitSquare(png.rgba, png.width, png.height, target) : null;
}
async function ksfFull(meta, deadline = Date.now() + KSF_TIME) {
  const level = [...meta.levels.keys()].sort((a, b) => a - b).find((l) => Math.max(meta.width >> l, meta.height >> l) <= 2048);
  return level === void 0 ? null : decodePng(await ksfFetch(meta.levels.get(level), deadline, false));
}
function tintPixels(tint, size) {
  const mean = (tint[0] + tint[1] + tint[2]) / (3 * 255);
  const alpha = Math.round(255 * Math.max(0.2, Math.min(0.8, 0.2 + 0.6 * (1 - mean))));
  const px = new Uint8Array(size * size * 4);
  for (let i = 0; i < px.length; i += 4) px[i] = tint[0], px[i + 1] = tint[1], px[i + 2] = tint[2], px[i + 3] = alpha;
  return px;
}
function fadeOf(m) {
  return (m.additive || m.translucent) && m.opacity < 1 ? Math.max(0, m.opacity) : 1;
}
function applyFade(px, fade, additive) {
  for (let i = 0; i < px.length; i += 4) {
    if (additive) {
      const k = fade * (px[i + 3] / 255);
      px[i] = Math.round(px[i] * k);
      px[i + 1] = Math.round(px[i + 1] * k);
      px[i + 2] = Math.round(px[i + 2] * k);
    } else px[i + 3] = Math.round(px[i + 3] * fade);
  }
}
function blendFlags(m) {
  return (m.alpha ? 1 : 0) | (m.additive ? 2 : 0) | (m.translucent ? 4 : 0) | (m.unlit ? 8 : 0);
}
var BC_SIZE = 512;
var BC_LAYERS = 64;
var HD_SIZE = 1024;
var HD_LAYERS = 32;
async function buildMaterials(fetchRange, off, len, names, priority, { compact = false, standIns = false, size = 128, openMap = null, donors, bc = false, blends = false, hd = false, seamless = false, native = false, ksf = ksfList() } = {}) {
  const ksfDeadline = Date.now() + KSF_TIME;
  if (hd || native) bc = true;
  const smt4 = bc || blends;
  if (smt4) standIns = true;
  if (standIns) compact = true;
  if (size !== 256 || !compact) size = 128;
  const small = size / 2, budget = 60 * size * size * 4;
  const maxLayers = compact ? 240 : 60;
  const dir = len > 22 ? await pakDirectory(fetchRange, off, len) : /* @__PURE__ */ new Map();
  const paths = priority.map((id) => "materials/" + names[id] + ".vmt");
  const vmts = await pakFiles(fetchRange, off, dir, paths);
  const readFile = await packedVmtReader(fetchRange, off, dir, vmts);
  const jobs = /* @__PURE__ */ new Map(), source = /* @__PURE__ */ new Map(), records = [], images = [], info = /* @__PURE__ */ new Map();
  const own = { fetchRange, off, dir };
  const addJob = (key, src, entry) => {
    if (!jobs.has(key)) jobs.set(key, []), source.set(key, src);
    jobs.get(key).push(entry);
  };
  const sourceOf = (path) => {
    if (dir.has(path)) return [path, own];
    const entry = ksfEntry(path, ksf);
    return entry ? [`ksf|${entry.path}`, { ksf: entry }] : null;
  };
  const unpacked = [];
  for (const [i, id] of priority.entries()) {
    const path = paths[i];
    const material = dir.has(path) ? await materialInfo(path, readFile) : { texture: path.slice(0, -4) + ".vtf", alpha: false };
    info.set(id, material);
    const plainWater = native && WATER.test(names[id] || "") && (ksfMaterial(names[id], ksf) || ksfMaterial(material.last, ksf));
    if (native && WATER.test(names[id] || "") && !plainWater) {
      const game = ksfWater(names[id], ksf) || ksfWater(material.last, ksf);
      for (const k of ["normal", "fogColor", "fogStart", "fogEnd", "refractTint"]) material[k] ??= game?.[k];
      const normal = [material.normal, game?.normal, "materials/dev/water_normal.vtf"].map((p) => p && sourceOf(p)).find(Boolean);
      if (normal) addJob(...normal, [id, 0, 4]);
    }
    if (smt4 && !material.texture && material.refract && material.refractTint && !/water|liquid|slime/.test(names[id] || "")) {
      const key2 = `tint:${material.refractTint.join(",")}`;
      if (!jobs.has(key2)) jobs.set(key2, []), source.set(key2, { tint: material.refractTint });
      jobs.get(key2).push([id, 1 | 4 | 8]);
      continue;
    }
    if (!material.texture || !dir.has(material.texture)) {
      if (!/water|liquid|slime|lava|(^|\/)tools\//.test(names[id] || "") || plainWater) unpacked.push(id);
      continue;
    }
    const fade = fadeOf(material);
    const key = fade < 1 ? `${material.texture}#${fade.toFixed(3)}` : material.texture;
    if (!jobs.has(key)) jobs.set(key, []), source.set(key, fade < 1 ? { ...own, path: material.texture, fade, additive: material.additive } : own);
    jobs.get(key).push([id, blendFlags(material)]);
    const second = smt4 && material.texture2 && sourceOf(material.texture2);
    if (second) {
      addJob(...second, [id, 0, 1]);
      const mask = material.modulate && sourceOf(material.modulate);
      if (mask) addJob(...mask, [id, 0, 3]);
    }
    const detail = smt4 && material.detail && sourceOf(material.detail.texture);
    if (detail) addJob(...detail, [id, 0, 2]);
  }
  if (unpacked.length) {
    const given = /* @__PURE__ */ new Set();
    for (const [id, d] of await donorTextures(unpacked, names, info, dir, openMap, donors)) {
      const key = `${d.map}|${d.texture}`;
      if (!jobs.has(key)) jobs.set(key, []), source.set(key, { ...d.open, path: d.texture });
      jobs.get(key).push([id, d.flags]);
      given.add(id);
    }
    for (const id of unpacked) {
      const m = info.get(id) || {};
      const game = ksfMaterial(names[id], ksf) || ksfMaterial(m.last, ksf);
      const gameImage = game && ksfEntry(game.texture, ksf);
      const entry = given.has(id) ? null : gameImage || ksfWants(names[id], m).map((p) => ksfEntry(p, ksf)).find(Boolean);
      if (entry) {
        const flags = (game ? game.flags : 0) | entry.flags;
        const cut = flags & 1 || flags & 4, see = flags & 4;
        addJob(`ksf|${entry.path}`, { ksf: entry }, [id, blendFlags({ ...m, alpha: m.alpha || cut, translucent: m.translucent || see, unlit: m.unlit || flags & 8 })]);
      }
      if (!smt4 || !game || !entry && !given.has(id)) continue;
      const second = game.texture2 && ksfEntry(game.texture2, ksf);
      if (second) {
        addJob(`ksf|${second.path}`, { ksf: second }, [id, 0, 1]);
        const mask = game.modulate && ksfEntry(game.modulate, ksf);
        if (mask) addJob(`ksf|${mask.path}`, { ksf: mask }, [id, 0, 3]);
      }
      const detail = game.detail && ksfEntry(game.detail, ksf);
      if (detail && !m.detail) {
        info.set(id, { ...m, detail: { texture: game.detail, scale: game.detailScale, mode: 0, factor: 1 } });
        addJob(`ksf|${detail.path}`, { ksf: detail }, [id, 0, 2]);
      }
    }
  }
  const ksfBatch = async (keys2, targetOf) => {
    const out = /* @__PURE__ */ new Map();
    await Promise.all(keys2.filter((key) => source.get(key).ksf).map(async (key) => {
      const meta = await ksfMeta(source.get(key).ksf, ksfDeadline);
      const target = meta && targetOf(meta);
      out.set(key, target ? { meta, pixels: await ksfPixels(meta, target, ksfDeadline), target } : null);
    }));
    return out;
  };
  const rank = new Map(priority.map((id, i) => [id, i]));
  const firstUse = (key) => Math.min(...jobs.get(key).map(([id, , role]) => rank.get(id) + (role ? 0.5 : 0)));
  const blendRecords = [], detailRecords = [], modulateLayer = /* @__PURE__ */ new Map();
  const recordLayer = (key, layer) => {
    for (const [id, flags, role] of jobs.get(key)) {
      if (role === 3) modulateLayer.set(id, layer);
      else (role === 2 ? detailRecords : role === 1 ? blendRecords : records).push([id, layer, flags]);
    }
  };
  const plain = (key) => source.get(key).tint ? 1 : 0;
  let keys = [...jobs.keys()].sort((a, b) => plain(a) - plain(b) || firstUse(a) - firstUse(b));
  if (native) return nativeMaterials({ keys, jobs, source, info, names, priority, own, ksfDeadline, seamless });
  const sharp = [], sharpKeys = /* @__PURE__ */ new Set(), hdLayers = [], hdKeys = [], sharpList = [];
  if (bc) {
    const opaque = keys.filter((key) => jobs.get(key).every(([, flags, role]) => !(flags & 7) && role !== 3) && source.get(key).fade === void 0).slice(0, BC_LAYERS);
    for (let i = 0; i < opaque.length; i += 12) {
      const batch = opaque.slice(i, i + 12), bySource = /* @__PURE__ */ new Map(), files = /* @__PURE__ */ new Map();
      for (const key of batch) {
        const src = source.get(key);
        if (src.ksf) continue;
        if (!bySource.has(src)) bySource.set(src, []);
        bySource.get(src).push(key);
      }
      const fromKsf = ksfBatch(batch, (meta) => {
        const side = Math.max(meta.width, meta.height);
        return side < BC_SIZE ? 0 : hd && side >= HD_SIZE ? HD_SIZE : BC_SIZE;
      });
      await Promise.all([...bySource].map(async ([src, list]) => {
        const pathOf = (key) => src.path || key;
        try {
          const got = await textureFiles(src.fetchRange, src.off, src.dir, list.map(pathOf), 2 * 1024 * 1024, hd ? HD_SIZE : BC_SIZE);
          for (const key of list) files.set(key, got.get(pathOf(key)));
        } catch (err) {
          if (src === own) throw err;
        }
      }));
      const ksfGot = await fromKsf;
      for (const key of batch) {
        if (source.get(key).ksf) {
          const got = ksfGot.get(key);
          if (!got?.pixels) continue;
          const big2 = got.target === HD_SIZE && hdLayers.length < HD_LAYERS;
          const pixels2 = got.target === HD_SIZE && !big2 ? fitSquare(got.pixels, HD_SIZE, HD_SIZE, BC_SIZE) : got.pixels;
          (big2 ? hdLayers : sharp).push(bc1MipChain(pixels2, big2 ? HD_SIZE : BC_SIZE));
          (big2 ? hdKeys : sharpList).push(key);
          sharpKeys.add(key);
          continue;
        }
        const file = files.get(key);
        const side = file?.length >= 20 ? Math.max(file[16] | file[17] << 8, file[18] | file[19] << 8) : 0;
        if (side < BC_SIZE) continue;
        let big = hd && side >= HD_SIZE && hdLayers.length < HD_LAYERS;
        let pixels = decodeVtf(file, big ? HD_SIZE : BC_SIZE);
        if (!pixels && big) {
          big = false;
          pixels = decodeVtf(file, BC_SIZE);
        }
        if (!pixels) continue;
        (big ? hdLayers : sharp).push(bc1MipChain(pixels, big ? HD_SIZE : BC_SIZE));
        (big ? hdKeys : sharpList).push(key);
        sharpKeys.add(key);
      }
    }
    hdKeys.forEach((key, i) => recordLayer(key, i + 1));
    sharpList.forEach((key, i) => recordLayer(key, hdLayers.length + i + 1));
    keys = keys.filter((key) => !sharpKeys.has(key));
  }
  const bcCount = hdLayers.length + sharp.length;
  const wanted = Math.min(keys.length, maxLayers - bcCount);
  const full = wanted <= 60 ? 60 : Math.floor((budget - wanted * small * small * 4) / ((size * size - small * small) * 4));
  for (let i = 0; i < keys.length && bcCount + images.length < maxLayers; i += 12) {
    const batch = keys.slice(i, i + 12);
    const files = /* @__PURE__ */ new Map();
    const bySource = /* @__PURE__ */ new Map();
    for (const key of batch) {
      const src = source.get(key);
      if (src.ksf) continue;
      if (!bySource.has(src)) bySource.set(src, []);
      bySource.get(src).push(key);
    }
    const fromKsf = ksfBatch(batch, () => size);
    await Promise.all([...bySource].map(async ([src, list]) => {
      if (src.tint) return;
      const pathOf = (key) => src.path || key;
      try {
        const got = await textureFiles(src.fetchRange, src.off, src.dir, list.map(pathOf), (size / 128) ** 2 * 128 * 1024, images.length < full ? size : small);
        for (const key of list) files.set(key, got.get(pathOf(key)));
      } catch (err) {
        if (src === own) throw err;
      }
    }));
    const ksfGot = await fromKsf;
    for (const key of batch) {
      const { tint, ksf: fromKsfSite } = source.get(key);
      const target = images.length < full ? size : small, got = fromKsfSite && ksfGot.get(key)?.pixels;
      const pixels = fromKsfSite ? got && fitSquare(got, size, size, target) : tint ? tintPixels(tint, target) : decodeVtf(files.get(key), target);
      if (!pixels) continue;
      const { fade, additive } = source.get(key);
      if (fade !== void 0) applyFade(pixels, fade, additive);
      images.push(pixels);
      recordLayer(key, bcCount + images.length);
      if (bcCount + images.length === maxLayers) break;
    }
  }
  const stand = [];
  if (standIns) {
    const shown = new Set(records.map(([id]) => id));
    for (const id of priority) {
      if (shown.has(id)) continue;
      const m = info.get(id) || {};
      const kind = standInKind(names[id], { texture: m.texture?.slice(10, -4), surfaceprop: m.surfaceprop, base: m.last?.slice(10, -4) });
      if (kind >= 0) stand.push([id, kind]);
    }
  }
  const at = hd ? 40 : smt4 ? 36 : standIns ? 20 : compact ? 16 : 12;
  const waterList = smt4 ? priority.filter((id) => /water|liquid|slime/.test(names[id] || "")).map((id) => {
    const m = info.get(id) || {};
    return [id, m.fogColor || [38, 72, 84], m.refractTint || [255, 255, 255]];
  }) : [];
  const fullCount = Math.min(images.length, full);
  const shownIds = new Set(records.map(([id]) => id));
  const blendList = smt4 ? blendRecords.filter(([id]) => shownIds.has(id)) : [];
  const detailList = smt4 ? detailRecords.filter(([id]) => shownIds.has(id)) : [];
  const head = Buffer.alloc(at + (records.length + stand.length + blendList.length) * 4 + (detailList.length + waterList.length) * 8);
  head.write(hd ? "SMT5" : smt4 ? "SMT4" : standIns ? "SMT3" : compact ? "SMT2" : "SMT1");
  head.writeUInt16LE(size, 4);
  head.writeUInt16LE(compact ? fullCount : images.length, 6);
  if (smt4) {
    head.writeUInt16LE(bc ? BC_SIZE : 0, 20);
    head.writeUInt16LE(sharp.length, 22);
    head.writeUInt32LE(blendList.length, 24);
    if (hd) {
      head.writeUInt16LE(HD_SIZE, 36);
      head.writeUInt16LE(hdLayers.length, 38);
    }
    blendList.forEach(([id, layer], i) => {
      const o = at + (records.length + stand.length + i) * 4;
      head.writeUInt16LE(id, o);
      head[o + 2] = layer;
      head[o + 3] = modulateLayer.get(id) || 0;
    });
    head.writeUInt32LE(detailList.length, 28);
    const detailAt = at + (records.length + stand.length + blendList.length) * 4;
    detailList.forEach(([id, layer], i) => {
      const d = info.get(id).detail, o = detailAt + i * 8;
      head.writeUInt16LE(id, o);
      head[o + 2] = layer;
      head[o + 3] = d.mode & 255;
      head[o + 4] = Math.round(d.factor * 255);
      head.writeUInt16LE(Math.max(1, Math.min(65535, Math.round(d.scale * 256))), o + 6);
    });
    head.writeUInt32LE(waterList.length, 32);
    const waterAt = detailAt + detailList.length * 8;
    waterList.forEach(([id, fog, tint], i) => {
      const o = waterAt + i * 8;
      head.writeUInt16LE(id, o);
      head.set(fog, o + 2);
      head.set(tint, o + 5);
    });
  }
  head.writeUInt32LE(records.length, 8);
  if (compact) {
    head.writeUInt16LE(small, 12);
    head.writeUInt16LE(images.length - fullCount, 14);
  }
  records.forEach(([id, layer, alpha], i) => {
    head.writeUInt16LE(id, at + i * 4);
    head[at + 2 + i * 4] = layer;
    head[at + 3 + i * 4] = alpha;
  });
  if (standIns) {
    head.writeUInt32LE(stand.length, 16);
    stand.forEach(([id, kind], i) => {
      const o = at + (records.length + i) * 4;
      head.writeUInt16LE(id, o);
      head[o + 2] = kind;
    });
  }
  const seamList = smt4 && seamless ? [...shownIds].filter((id) => info.get(id)?.seamless > 0) : [];
  const seam = Buffer.alloc(seamList.length ? 8 + seamList.length * 8 : 0);
  if (seamList.length) {
    seam.write("SSC1");
    seam.writeUInt32LE(seamList.length, 4);
    seamList.forEach((id, i) => {
      seam.writeUInt16LE(id, 8 + i * 8);
      seam.writeFloatLE(info.get(id).seamless, 12 + i * 8);
    });
  }
  return Buffer.concat([head, ...hdLayers, ...sharp, ...images, seam]);
}
var NATIVE_IMAGES = 240;
async function nativeMaterials({ keys, jobs, source, info, names, priority, own, ksfDeadline, seamless }) {
  const images = [], keyOf = [];
  for (let i = 0; i < keys.length && images.length < NATIVE_IMAGES; i += 8) {
    const batch = keys.slice(i, i + 8), bySource = /* @__PURE__ */ new Map(), made = /* @__PURE__ */ new Map();
    for (const key of batch) {
      const src = source.get(key);
      if (src.ksf || src.tint) continue;
      if (!bySource.has(src)) bySource.set(src, []);
      bySource.get(src).push(key);
    }
    const alphaOf = (key) => jobs.get(key).some(([id, flags, role]) => role === 2 ? info.get(id)?.detail?.mode === 2 : !role && flags & 5);
    await Promise.all([...[...bySource].map(async ([src, list]) => {
      const pathOf = (key) => src.path || key;
      try {
        const files = await textureFiles(src.fetchRange, src.off, src.dir, list.map(pathOf), 24 * 1024 * 1024, 65535, 24 * 1024 * 1024);
        for (const key of list) {
          const bytes = files.get(pathOf(key));
          const { fade, additive } = src;
          if (fade === void 0) made.set(key, vtfNative(bytes, alphaOf(key)));
          else {
            const best = bytes && vtfLevel(bytes, 1024, bytes.length);
            if (!best) continue;
            const px = decodeLevel(bytes, best);
            applyFade(px, fade, additive);
            made.set(key, compressImage(px, best.w, best.h, !additive));
          }
        }
      } catch (err) {
        if (src === own) throw err;
      }
    }), ...batch.filter((key) => source.get(key).ksf).map(async (key) => {
      const meta = await ksfMeta(source.get(key).ksf, ksfDeadline), png = meta && await ksfFull(meta, ksfDeadline);
      if (png) made.set(key, compressImage(png.rgba, png.width, png.height, alphaOf(key)));
    })]);
    for (const key of batch) {
      const { tint } = source.get(key);
      const image = tint ? { w: 4, h: 4, kind: 0, levels: 1, data: Buffer.from(tintPixels(tint, 4)) } : made.get(key);
      if (!image || images.length === NATIVE_IMAGES) continue;
      images.push(image);
      keyOf.push(key);
    }
  }
  fitBudget(images, MATERIAL_BYTES);
  const records = [], blends = [], details = [], maskOf = /* @__PURE__ */ new Map(), normalOf = /* @__PURE__ */ new Map();
  keyOf.forEach((key, i) => {
    for (const [id, flags, role] of jobs.get(key)) {
      if (role === 3) maskOf.set(id, i + 1);
      else if (role === 4) normalOf.set(id, i + 1);
      else (role === 2 ? details : role === 1 ? blends : records).push([id, i + 1, flags]);
    }
  });
  const shown = new Set(records.map(([id]) => id)), stand = [];
  for (const id of priority) {
    if (shown.has(id)) continue;
    const m = info.get(id) || {};
    const kind = standInKind(names[id], { texture: m.texture?.slice(10, -4), surfaceprop: m.surfaceprop, base: m.last?.slice(10, -4) });
    if (kind >= 0) stand.push([id, kind]);
  }
  const waters = priority.filter((id) => WATER.test(names[id] || ""));
  const seams = seamless ? [...shown].filter((id) => info.get(id)?.seamless > 0) : [];
  const row = (size, write) => {
    const b = Buffer.alloc(size);
    write(b);
    return b;
  };
  const rows = [...records.map(([id, image, flags]) => row(8, (b) => {
    b.writeUInt16LE(id, 0);
    b.writeUInt16LE(image, 2);
    b[4] = flags;
  })), ...stand.map(([id, kind]) => row(4, (b) => {
    b.writeUInt16LE(id, 0);
    b.writeUInt16LE(kind, 2);
  }))];
  const shownBlends = blends.filter(([id]) => shown.has(id)), shownDetails = details.filter(([id]) => shown.has(id));
  for (const [id, image] of shownBlends) rows.push(row(8, (b) => {
    b.writeUInt16LE(id, 0);
    b.writeUInt16LE(image, 2);
    b.writeUInt16LE(maskOf.get(id) || 0, 4);
  }));
  for (const [id, image] of shownDetails) {
    const d = info.get(id).detail;
    rows.push(row(8, (b) => {
      b.writeUInt16LE(id, 0);
      b.writeUInt16LE(image, 2);
      b[4] = d.mode & 255;
      b[5] = Math.round(d.factor * 255);
      b.writeUInt16LE(Math.max(1, Math.min(65535, Math.round(d.scale * 256))), 6);
    }));
  }
  for (const id of waters) {
    const m = info.get(id) || {};
    rows.push(row(16, (b) => {
      b.writeUInt16LE(id, 0);
      b.writeUInt16LE(normalOf.get(id) || 0, 2);
      b.set(m.fogColor || [38, 72, 84], 4);
      b.set(m.refractTint || [255, 255, 255], 7);
      b[10] = m.fogColor ? 1 : 0;
      const near = (v) => Math.max(-32768, Math.min(32767, Math.round(v)));
      if (m.fogEnd > (m.fogStart || 0)) b.writeInt16LE(near(m.fogStart || 0), 12), b.writeInt16LE(near(m.fogEnd), 14);
    }));
  }
  for (const id of seams) rows.push(row(8, (b) => {
    b.writeUInt16LE(id, 0);
    b.writeFloatLE(info.get(id).seamless, 4);
  }));
  const head = Buffer.alloc(32);
  head.write("SMT6");
  head.writeUInt16LE(images.length, 4);
  [records, stand, shownBlends, shownDetails, waters, seams].forEach((list, i) => head.writeUInt32LE(list.length, 8 + i * 4));
  return Buffer.concat([head, ...rows, ...imageTable(images)]);
}
async function buildSky(fetchRange, off, len, entities, { openMap = null, donors = donorList(), hd = false, native = false, ksf = ksfList() } = {}) {
  const world = /\{[^{}]*"classname"\s+"worldspawn"[^{}]*\}/i.exec(entities)?.[0] || "";
  const name = /"skyname"\s+"([\w./-]+)"/i.exec(world)?.[1]?.toLowerCase();
  const empty = Buffer.from("SSK1\0\0\0\0", "latin1");
  if (!name) return empty;
  const faces = (sky) => ["rt", "lf", "bk", "ft", "up", "dn"].map((face) => "skybox/" + sky + face);
  const named = { vtfs: null };
  const own = await mapSky(fetchRange, off, len, faces(name), { openMap, donors, hd, native, named }).catch(() => null);
  if (own) return own;
  for (const list of [named.vtfs, faces(name).map((f) => `materials/${f}.vtf`), name.endsWith("_hdr") && faces(name.slice(0, -4)).map((f) => `materials/${f}.vtf`)]) {
    const sky = list && await ksfSky(list, hd, ksf, native);
    if (sky) return sky;
  }
  return empty;
}
async function mapSky(fetchRange, off, len, faceNames, { openMap, donors, hd, native, named }) {
  let dir = len >= 22 ? await pakDirectory(fetchRange, off, len) : /* @__PURE__ */ new Map();
  if (!faceNames.every((f) => dir.has(`materials/${f}.vtf`) || dir.has(`materials/${f}.vmt`))) {
    const lists = faceNames.map((f) => (donors.files[`${f}.vtf`] || []).map((i) => donors.maps[i]));
    const donor = openMap && lists[0].find((m) => lists.every((l) => l.includes(m)));
    if (!donor) return null;
    ({ fetchRange, off, len } = await openMap(donor));
    dir = len >= 22 ? await pakDirectory(fetchRange, off, len) : /* @__PURE__ */ new Map();
  }
  const paths = faceNames.map((f) => "materials/" + f);
  const vmts = await pakFiles(fetchRange, off, dir, paths.map((p) => p + ".vmt"), 8192);
  const vtfs = paths.map((p) => {
    const vmt = vmts.get(p + ".vmt");
    return vmt && vmtBaseTexture(vmt) || p + ".vtf";
  });
  named.vtfs = vtfs;
  if (native) {
    const files = await textureFiles(fetchRange, off, dir, vtfs, 24 * 1024 * 1024, 65535, 24 * 1024 * 1024);
    const images = /* @__PURE__ */ new Map();
    for (const path of new Set(vtfs)) images.set(path, vtfNative(files.get(path), false));
    const sky = nativeSky(vtfs.map((p) => images.get(p)));
    if (sky) return sky;
    hd = true;
  }
  let size = 256;
  if (hd) {
    const heads = await textureFiles(fetchRange, off, dir, vtfs, 4096, 1);
    let side = 0;
    for (const path of new Set(vtfs)) {
      const f = heads.get(path);
      if (f?.length >= 20) side = Math.max(side, Math.min(f[16] | f[17] << 8, f[18] | f[19] << 8));
    }
    if (side >= 512) size = side >= 1024 ? 1024 : 512;
  }
  const decoded = /* @__PURE__ */ new Map();
  for (; ; ) {
    const files = await textureFiles(fetchRange, off, dir, vtfs, size > 256 ? 2 * 1024 * 1024 : 512 * 1024, size);
    for (const path of new Set(vtfs)) {
      const pixels = decodeVtf(files.get(path), size);
      if (pixels) decoded.set(path, pixels);
    }
    if (decoded.size === new Set(vtfs).size) break;
    if (size === 256) return null;
    size = 256;
    decoded.clear();
  }
  return skyAnswer(vtfs.map((p) => decoded.get(p)), size);
}
async function ksfSky(vtfs, hd, ksf, native = false) {
  const entries = vtfs.map((p) => ksfEntry(p, ksf));
  if (!entries.every(Boolean)) return null;
  const deadline = Date.now() + KSF_TIME;
  const metas = await Promise.all(entries.map((e) => ksfMeta(e, deadline)));
  if (!metas.every(Boolean)) return null;
  if (native) {
    const full = await Promise.all(metas.map((m) => ksfFull(m, deadline)));
    const sky = full.every(Boolean) && nativeSky(full.map((p) => compressImage(p.rgba, p.width, p.height, false)));
    if (sky) return sky;
    hd = true;
  }
  const side = Math.min(...metas.map((m) => Math.min(m.width, m.height)));
  const size = hd && side >= 512 ? side >= 1024 ? 1024 : 512 : 256;
  const faces = await Promise.all(metas.map((m) => ksfPixels(m, size, deadline)));
  return faces.every(Boolean) ? skyAnswer(faces, size) : null;
}
function nativeSky(faces) {
  if (!faces.every((f) => f && f.kind === 1 && f.w === f.h)) return null;
  const size = Math.min(...faces.map((f) => f.w));
  if (size < 512) return null;
  const chains = faces.map((f) => {
    let at = 0;
    for (let s = f.w; s > size; s >>= 1) at += levelBytes(s, s, 1);
    return f.data.subarray(at);
  });
  const horizon = [0, 0, 0];
  for (const chain of chains.slice(0, 4)) {
    let at = 0;
    for (let s = size; s > 256; s >>= 1) at += levelBytes(s, s, 1);
    const px = decodeBC1(chain.subarray(at + 32 * 64 * 8, at + 33 * 64 * 8), 256, 4);
    for (let x = 0; x < 256; x++) for (let c = 0; c < 3; c++) horizon[c] += px[x * 4 + c] / 1024;
  }
  const head = Buffer.alloc(12);
  head.write("SSK3");
  head.writeUInt16LE(size, 4);
  horizon.forEach((v, c) => {
    head[8 + c] = Math.round(v);
  });
  return Buffer.concat([head, ...chains]);
}
function skyAnswer(faces, size) {
  if (size > 256) {
    const horizon = [0, 0, 0];
    for (let f = 0; f < 4; f++) {
      const px = faces[f], row = size / 2 * size * 4;
      for (let x = 0; x < size; x++) for (let c = 0; c < 3; c++) horizon[c] += px[row + x * 4 + c] / (4 * size);
    }
    const head2 = Buffer.alloc(12);
    head2.write("SSK3");
    head2.writeUInt16LE(size, 4);
    horizon.forEach((v, c) => {
      head2[8 + c] = Math.round(v);
    });
    return Buffer.concat([head2, ...faces.map((px) => bc1MipChain(px, size))]);
  }
  const head = Buffer.alloc(8);
  head.write("SSK1");
  head.writeUInt16LE(size, 4);
  return Buffer.concat([head, ...faces]);
}
export { lzma_exports, readAmbient, decodeVtf, vtfNative, resolveBaseTexture, STAND_IN_KINDS, standInKind, packedVmtReader, textureFiles, donorList, ksfList, ksfEntry, ksfMaterial, ksfWater, ksfMeta, ksfPixels, ksfFull, tintPixels, BC_SIZE, BC_LAYERS, HD_SIZE, HD_LAYERS, buildMaterials, NATIVE_IMAGES, buildSky, pakDirectory, pakFiles, vtfMaxAlpha, propList, buildProps };
