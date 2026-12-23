import { planPools, readImages } from "./surf-pools.js";
function readTextures(tex, models, props) {
  if (!tex || tex.byteLength < 16) return null;
  const dv = new DataView(tex);
  const v2 = dv.getUint32(0, true) === 844649552;
  if (dv.getUint32(0, true) !== 827872336 && !v2 || dv.getUint32(4, true) !== models.length) return null;
  const size = dv.getUint16(8, true), layers = dv.getUint16(10, true);
  const flags = v2 ? dv.getUint16(14, true) : 0;
  let o = 16 + (flags & 2 ? 4 + (dv.getUint32(16, true) + 3 & ~3) : 0);
  const per = [];
  for (const md of models) {
    if (o + 4 > tex.byteLength || dv.getUint32(o, true) !== md.nv) return null;
    const nv = md.nv;
    const each = v2 ? 8 : 4;
    if (o + 4 + nv * each + (nv * 2 + 3 & ~3) > tex.byteLength) return null;
    per.push({ uv: new (v2 ? Float32Array : Int16Array)(tex, o + 4, nv * 2), code: new Int16Array(tex, o + 4 + nv * each, nv) });
    o += 4 + nv * each + (nv * 2 + 3 & ~3);
  }
  if (v2) {
    let light = null;
    if (flags & 1) {
      const bytes = dv.getUint32(o, true);
      light = { from: new Uint32Array(tex, o + 4, props), rgb: new Uint8Array(tex, o + 4 + props * 4, bytes - props * 4) };
      o += 4 + bytes;
    }
    const images = layers ? readImages(tex, o, layers) : [];
    if (!images || !layers && !light) return null;
    const plan = planPools(images);
    for (const t of per) {
      const uv = new Float32Array(t.uv.length), code = new Int16Array(t.code.length);
      for (let v = 0; v < code.length; v++) {
        const c = t.code[v], place = plan.place[(Math.abs(c) & 255) - 1];
        if (!place) continue;
        code[v] = Math.sign(c) * ((Math.abs(c) & ~255) + place.layer);
        uv[v * 2] = t.uv[v * 2] / 2 ** (place.tile & 15);
        uv[v * 2 + 1] = t.uv[v * 2 + 1] / 2 ** (place.tile >> 4);
      }
      t.uv = uv;
      t.code = code;
    }
    return { per, light, native: { images, plan } };
  }
  if (!layers || !size || tex.byteLength !== o + layers * size * size * 4) return null;
  return { per, size, layers, images: new Uint8Array(tex.slice(o)) };
}
export function cutoutLevels({ size, layers, per, images }) {
  if (size < 16 || size > 128 || size & size - 1 || layers > 255) return;
  const uses = new Uint8Array(layers + 1);
  for (const { code } of per) for (const c of code) {
    const layer = Math.abs(c) & 255;
    if (layer && layer <= layers) uses[layer] |= c < 0 && !(Math.abs(c) & 4096) ? 1 : 2;
  }
  const side = size * size, ids = [], coverage = [];
  for (let i = 1; i <= layers; i++) {
    if (uses[i] !== 1) continue;
    let n = 0;
    for (let j = (i - 1) * side * 4 + 3; j < i * side * 4; j += 4) if (images[j] >= 128) n++;
    if (n && n < side) {
      ids.push(i);
      coverage.push(n / side);
    }
  }
  if (!ids.length) return;
  const pixels = new Uint8Array(ids.length * (side - 1) / 3 * 4);
  const hist = new Uint32Array(256);
  let at = 0;
  for (let i = 0; i < ids.length; i++) {
    let src = images.subarray((ids[i] - 1) * side * 4, ids[i] * side * 4);
    for (let w = size >> 1; w; w >>= 1) {
      const dst = pixels.subarray(at, at + w * w * 4);
      at += dst.length;
      hist.fill(0);
      let count = 0;
      for (let y = 0, j = 0; y < w; y++) for (let x = 0; x < w; x++, j += 4) {
        const a = (y * w * 2 + x) * 8, b = a + w * 8;
        const p = src[a + 3], q = src[a + 7], r = src[b + 3], s = src[b + 7], sum = p + q + r + s;
        if (sum) for (let k = 0; k < 3; k++) dst[j + k] = Math.round((p * src[a + k] + q * src[a + 4 + k] + r * src[b + k] + s * src[b + 4 + k]) / sum);
        const alpha = dst[j + 3] = Math.round(sum / 4);
        hist[alpha]++;
        if (alpha >= 128) count++;
      }
      const target = coverage[i] * w * w;
      let best = Math.abs(count - target), threshold = 128;
      if (w >= 8) for (let a = 127; a >= 96 && count < target; a--) {
        count += hist[a];
        const error = Math.abs(count - target);
        if (error < best && count < w * w) {
          best = error;
          threshold = a;
        }
      }
      src = threshold === 128 ? dst : dst.slice();
      if (threshold < 128) for (let j = 3; j < dst.length; j += 4) dst[j] = Math.min(255, Math.round(dst[j] * 128 / threshold));
    }
  }
  return { cutouts: Uint8Array.from(ids), cutoutPixels: pixels };
}
function distantIndices({ nv, ni, P, I }, textures, divisions = 23) {
  if (ni < 1200 || nv < 100) return null;
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < P.length; i++) {
    const k = i % 3;
    lo[k] = Math.min(lo[k], P[i]);
    hi[k] = Math.max(hi[k], P[i]);
  }
  const span = Math.max(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]);
  if (!span) return null;
  const cells = /* @__PURE__ */ new Map(), remap = new Uint32Array(nv);
  const step = divisions / span;
  for (let i = 0; i < nv; i++) {
    const x = Math.round((P[3 * i] - lo[0]) * step);
    const y = Math.round((P[3 * i + 1] - lo[1]) * step);
    const z = Math.round((P[3 * i + 2] - lo[2]) * step);
    const cell = (textures?.code[i] || 0) * 32768 + x + 32 * y + 1024 * z;
    if (!cells.has(cell)) cells.set(cell, i);
    remap[i] = cells.get(cell);
  }
  const kept = [];
  for (let i = 0; i < ni; i += 3) {
    const a = remap[I[i]], b = remap[I[i + 1]], c = remap[I[i + 2]];
    if (a !== b && b !== c && c !== a) kept.push(a, b, c);
  }
  return kept.length >= 60 && kept.length < ni * 0.6 ? new Uint32Array(kept) : null;
}
function sections(buf) {
  const dv = new DataView(buf);
  if (buf.byteLength < 28 || dv.getUint32(0, true) !== 827478099) return null;
  const models = dv.getUint32(4, true), props = dv.getUint32(8, true);
  let o = 28;
  for (let m = 0; m < models; m++) {
    const nv = dv.getUint32(o, true), ni = dv.getUint32(o + 4, true);
    o += 12 + (nv * 6 + 3 & ~3) + 2 * (nv * 3 + 3 & ~3) + (nv > 65535 ? ni * 4 : ni * 2 + 3 & ~3);
  }
  const at = o + props * 28;
  if (at > buf.byteLength) return null;
  return { models, props, head: new Uint8Array(buf, 0, 28), data: new Uint8Array(buf, 28, o - 28), inst: new Float32Array(buf, o, props * 7), probes: buf.byteLength === at + 4 + props * 25 && dv.getUint32(at, true) === 826491219 ? new Uint8Array(buf, at + 4) : null };
}
export function withGameProps(buf, tex) {
  if (!tex || tex.byteLength < 48) return buf;
  const dv = new DataView(tex);
  if (dv.getUint32(0, true) !== 844649552 || !(dv.getUint16(14, true) & 2)) return buf;
  const bytes = dv.getUint32(16, true);
  if (20 + bytes > tex.byteLength) return buf;
  const second = tex.slice(20, 20 + bytes), b = sections(second), a = sections(buf);
  if (!b || !a?.models) return b ? second : buf;
  const props = a.props + b.props, probes = a.probes || b.probes;
  const instAt = 28 + a.data.length + b.data.length, probeAt = instAt + props * 28;
  const out = new Uint8Array(probeAt + (probes ? 4 + props * 25 : 0)), od = new DataView(out.buffer);
  out.set(a.head);
  od.setUint32(4, a.models + b.models, true);
  od.setUint32(8, props, true);
  out.set(a.data, 28);
  out.set(b.data, 28 + a.data.length);
  const inst = new Float32Array(out.buffer, instAt, props * 7);
  inst.set(a.inst);
  inst.set(b.inst, a.inst.length);
  for (let i = a.props; i < props; i++) inst[i * 7] += a.models;
  if (probes) {
    od.setUint32(probeAt, 826491219, true);
    if (a.probes) out.set(a.probes, probeAt + 4);
    if (b.probes) out.set(b.probes, probeAt + 4 + a.props * 25);
  }
  return out.buffer;
}
export function prepareProps(buf, tex = null) {
  buf = withGameProps(buf, tex);
  const dv = new DataView(buf);
  if (buf.byteLength < 28 || dv.getUint32(0, true) !== 827478099) return;
  const nModels = dv.getUint32(4, true), nInst = dv.getUint32(8, true);
  if (!nModels || !nInst) return;
  const sun = [dv.getFloat32(12, true), dv.getFloat32(16, true), dv.getFloat32(20, true)];
  let o = 28;
  const models = [];
  for (let m = 0; m < nModels; m++) {
    const nv = dv.getUint32(o, true), ni = dv.getUint32(o + 4, true), scale = dv.getFloat32(o + 8, true);
    o += 12;
    const P = new Int16Array(buf, o, nv * 3);
    o += nv * 6 + 3 & ~3;
    const N = new Int8Array(buf, o, nv * 3);
    o += nv * 3 + 3 & ~3;
    const C = new Uint8Array(buf, o, nv * 3);
    o += nv * 3 + 3 & ~3;
    const I = nv > 65535 ? new Uint32Array(buf, o, ni) : new Uint16Array(buf, o, ni);
    o += nv > 65535 ? ni * 4 : ni * 2 + 3 & ~3;
    models.push({ nv, ni, scale, P, N, C, I });
  }
  const inst = new Float32Array(buf, o, nInst * 7);
  const trailer = o + inst.byteLength;
  const probes = buf.byteLength === trailer + 4 + nInst * 25 && dv.getUint32(trailer, true) === 826491219 ? new Uint8Array(buf, trailer + 4) : null;
  const textures = readTextures(tex, models, nInst);
  let tv = 0, ti = 0, extra = 0;
  for (let i = 0; i < models.length; i++) {
    const md = models[i];
    md.lod = distantIndices(md, textures?.per[i]);
    if (!md.lod && md.ni >= 1200) {
      md.lod = distantIndices(md, textures?.per[i], 8);
      md.tiny = !!md.lod;
    }
  }
  for (let k = 0; k < nInst; k++) {
    const md = models[inst[k * 7]];
    if (!md) continue;
    tv += md.nv;
    ti += md.ni;
    extra += md.lod?.length || 0;
  }
  const pos = new Float32Array(tv * 3), col = new Uint8Array(tv * 4).fill(255), idx = new Uint32Array(ti + extra);
  const lodEnds = new Uint32Array(nInst), tiny = new Uint8Array(nInst);
  let lodAt = ti;
  const uv = textures ? new (textures.native ? Float32Array : Int16Array)(tv * 2) : null, code = textures ? new Int16Array(tv) : null;
  const lightCol = textures ? new Uint8Array(tv * 4) : null;
  const albedo = Float32Array.from({ length: 256 }, (_, i) => i <= 10 ? i / (255 * 12.92) : ((i / 255 + 0.055) / 1.055) ** 2.4);
  const vertexLight = Float32Array.from({ length: 256 }, (_, i) => (i / 255 * 2) ** 2.2);
  const cube = new Float32Array(18);
  const toByte = (v) => Math.round(255 * (v <= 31308e-7 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055));
  const bounds = new Float32Array(nInst * 6), ends = new Uint32Array(nInst);
  let v0 = 0, i0 = 0;
  for (let k = 0; k < nInst; k++) {
    const md = models[inst[k * 7]];
    ends[k] = i0;
    lodEnds[k] = lodAt;
    if (!md) continue;
    const t = textures?.per[inst[k * 7]];
    if (t) {
      uv.set(t.uv, v0 * 2);
      code.set(t.code, v0);
    }
    const ox = inst[k * 7 + 1], oy = inst[k * 7 + 2], oz = inst[k * 7 + 3];
    const r = Math.PI / 180;
    const sp = Math.sin(inst[k * 7 + 4] * r), cp = Math.cos(inst[k * 7 + 4] * r);
    const sy = Math.sin(inst[k * 7 + 5] * r), cy = Math.cos(inst[k * 7 + 5] * r);
    const sr = Math.sin(inst[k * 7 + 6] * r), cr = Math.cos(inst[k * 7 + 6] * r);
    const M = [cp * cy, sr * sp * cy - cr * sy, cr * sp * cy + sr * sy, cp * sy, sr * sp * sy + cr * cy, cr * sp * sy - sr * cy, -sp, sr * cp, cr * cp];
    const own = textures?.light && textures.light.from[k] !== 4294967295 ? textures.light.from[k] * 3 : -1;
    const baked = probes && probes[25 * k] === 1;
    let key = 0.4;
    if (baked) {
      let sum = 0;
      for (let face = 0; face < 6; face++) {
        const p = 25 * k + 1 + face * 4;
        const scale = 2 ** (probes[p + 3] << 24 >> 24);
        for (let c = 0; c < 3; c++) cube[face * 3 + c] = probes[p + c] * scale;
        sum += 0.2126 * cube[face * 3] + 0.7152 * cube[face * 3 + 1] + 0.0722 * cube[face * 3 + 2];
      }
      key = 0.4 * Math.min(1, Math.max(0.05, sum / 6 / 0.06));
    }
    let minX = Infinity, minY = Infinity, minZ = Infinity;
    let maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;
    for (let v = 0; v < md.nv; v++) {
      const x = md.P[v * 3] * md.scale, y = md.P[v * 3 + 1] * md.scale, z = md.P[v * 3 + 2] * md.scale;
      const w = (v0 + v) * 3;
      pos[w] = M[0] * x + M[1] * y + M[2] * z + ox;
      pos[w + 1] = M[3] * x + M[4] * y + M[5] * z + oy;
      pos[w + 2] = M[6] * x + M[7] * y + M[8] * z + oz;
      minX = Math.min(minX, pos[w]);
      maxX = Math.max(maxX, pos[w]);
      minY = Math.min(minY, pos[w + 1]);
      maxY = Math.max(maxY, pos[w + 1]);
      minZ = Math.min(minZ, pos[w + 2]);
      maxZ = Math.max(maxZ, pos[w + 2]);
      const nx = md.N[v * 3] / 127, ny = md.N[v * 3 + 1] / 127, nz = md.N[v * 3 + 2] / 127;
      const wx = M[0] * nx + M[1] * ny + M[2] * nz, wy = M[3] * nx + M[4] * ny + M[5] * nz, wz = M[6] * nx + M[7] * ny + M[8] * nz;
      const fallback = 0.42 + 0.14 * wz + 0.62 * Math.max(0, wx * sun[0] + wy * sun[1] + wz * sun[2]);
      const ix = wx < 0 ? 3 : 0, iy = wy < 0 ? 9 : 6, iz = wz < 0 ? 15 : 12;
      for (let c = 0; c < 3; c++) {
        const light = own >= 0 ? vertexLight[textures.light.rgb[own + v * 3 + c]] : baked ? key * fallback + wx * wx * cube[ix + c] + wy * wy * cube[iy + c] + wz * wz * cube[iz + c] : fallback;
        col[(v0 + v) * 4 + c] = Math.min(255, toByte(albedo[md.C[v * 3 + c]] * light));
        if (t && t.code[v]) lightCol[(v0 + v) * 4 + c] = Math.min(255, toByte(light / 2));
      }
    }
    for (let i = 0; i < md.ni; i++) idx[i0 + i] = md.I[i] + v0;
    if (md.lod) {
      if (md.tiny) tiny[k] = 1;
      for (let i = 0; i < md.lod.length; i++) idx[lodAt++] = md.lod[i] + v0;
      lodEnds[k] = lodAt;
    }
    v0 += md.nv;
    i0 += md.ni;
    ends[k] = i0;
    bounds.set([minX, minY, minZ, maxX, maxY, maxZ], k * 6);
  }
  const out = { pos, col, idx, bounds, ends, lodEnds, tiny };
  if (textures?.native) {
    const clear = textures.per.map((t) => t.code.some((c) => Math.abs(c) & 768)), see = [];
    for (let k = 0; k < nInst; k++) if (clear[inst[k * 7]]) see.push(k);
    Object.assign(out, { uv, code, light: lightCol, native: textures.native, see });
  } else if (textures) Object.assign(out, { uv, code, light: lightCol, images: textures.images, imageSize: new Uint16Array([textures.size, textures.layers]) }, cutoutLevels(textures));
  return out;
}
if (typeof WorkerGlobalScope !== "undefined" && self instanceof WorkerGlobalScope) {
  self.onmessage = ({ data }) => {
    const result = data instanceof ArrayBuffer ? prepareProps(data) : prepareProps(data.buf, data.tex);
    self.postMessage(result, result ? Object.values(result).map((view) => view.buffer).filter(Boolean) : []);
  };
}
