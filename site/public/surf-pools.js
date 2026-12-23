export const MAX_POOLS = 4;
const blockBytes = (kind) => kind === 3 ? 16 : 8;
const levelBytes = (w, h, kind) => Math.max(1, w >> 2) * Math.max(1, h >> 2) * blockBytes(kind);
export function chainBytes(side, kind) {
  let n = 0;
  for (let s = side; s >= 1; s >>= 1) n += levelBytes(s, s, kind);
  return n;
}
export function readImages(buf, at, count) {
  const d = new DataView(buf);
  let data = at + count * 8;
  if (data > buf.byteLength) return null;
  const images = [];
  for (let i = 0; i < count; i++) {
    const w = d.getUint16(at + i * 8, true), h = d.getUint16(at + i * 8 + 2, true);
    const kind = d.getUint8(at + i * 8 + 4), levels = d.getUint8(at + i * 8 + 5);
    if (!w || !h || w > 2048 || h > 2048 || w & w - 1 || h & h - 1 || ![0, 1, 3].includes(kind)) return null;
    let size = w * h * 4;
    if (kind) {
      if (levels !== 1 + Math.log2(Math.max(w, h))) return null;
      size = 0;
      for (let l = 0; l < levels; l++) size += levelBytes(Math.max(1, w >> l), Math.max(1, h >> l), kind);
    }
    images.push({ w, h, kind, levels, at: data, size });
    data += size;
  }
  return data === buf.byteLength ? images : null;
}
export function planPools(images, max = MAX_POOLS) {
  const groups = /* @__PURE__ */ new Map();
  images.forEach((im, i) => {
    if (!im.kind) return;
    const side = Math.max(4, im.w, im.h), key = `${im.kind}/${side}`;
    if (!groups.has(key)) groups.set(key, { kind: im.kind, side, images: [] });
    groups.get(key).images.push(i);
  });
  let pools = [...groups.values()];
  while (pools.length > max) {
    let best = null;
    for (const a of pools) for (const b of pools) {
      if (a.kind !== b.kind || a.side >= b.side) continue;
      const cost = a.images.length * (chainBytes(b.side, b.kind) - chainBytes(a.side, a.kind));
      if (!best || cost < best.cost) best = { a, b, cost };
    }
    if (!best) break;
    best.b.images.push(...best.a.images);
    pools = pools.filter((p) => p !== best.a);
  }
  pools.sort((a, b) => a.kind - b.kind || b.side - a.side);
  const place = images.map(() => null);
  let layer = 0;
  for (const p of pools) for (const i of p.images) {
    const { w, h } = images[i];
    place[i] = { layer: ++layer, tile: Math.log2(p.side / w) + 16 * Math.log2(p.side / h) };
  }
  return { pools, place };
}
function repeatBlock(src, kind, w, h) {
  if (w >= 4 && h >= 4) return src;
  const out = src.slice(), colour = kind === 3 ? 12 : 4;
  out.fill(0, colour, colour + 4);
  if (kind === 3) out.fill(0, 2, 8);
  for (let i = 0; i < 16; i++) {
    const from = (i >> 2) % h * 4 + (i & 3) % w;
    out[colour + (i >> 2)] |= (src[colour + (from >> 2)] >> (from & 3) * 2 & 3) << (i & 3) * 2;
    if (kind !== 3) continue;
    const bit = from * 3, at = 2 + (bit >> 3), index = (src[at] | (at < 7 ? src[at + 1] : 0) << 8) >> (bit & 7) & 7;
    const to = i * 3, o = 2 + (to >> 3), v = index << (to & 7);
    out[o] |= v & 255;
    if (v > 255 && o < 7) out[o + 1] |= v >> 8;
  }
  return out;
}
export function layerLevels(buf, image, side, each) {
  const { w, h, kind, levels } = image, bytes = blockBytes(kind);
  let at = image.at;
  for (let level = 0, size = side; size >= 1; level++, size >>= 1) {
    const l = Math.min(level, levels - 1), lw = Math.max(1, w >> l), lh = Math.max(1, h >> l);
    const src = new Uint8Array(buf, at, levelBytes(lw, lh, kind));
    if (level < levels - 1) at += src.length;
    if (lw === size && lh === size) {
      each(level, size, src);
      continue;
    }
    const bw = Math.max(1, lw >> 2), bh = Math.max(1, lh >> 2), n = Math.max(1, size >> 2);
    let blocks = src;
    if (lw < 4 || lh < 4) {
      blocks = new Uint8Array(src.length);
      for (let i = 0; i < src.length; i += bytes) blocks.set(repeatBlock(src.subarray(i, i + bytes), kind, lw, lh), i);
    }
    const out = new Uint8Array(n * n * bytes);
    for (let y = 0; y < n; y++) {
      const row = blocks.subarray(y % bh * bw * bytes, (y % bh + 1) * bw * bytes);
      for (let x = 0; x < n; x += bw) out.set(row, (y * n + x) * bytes);
    }
    each(level, size, out);
  }
}
export function minAlpha(buf, image) {
  if (!image) return 0;
  const b = new Uint8Array(buf, image.at, image.kind ? levelBytes(image.w, image.h, image.kind) : image.size);
  let min = 255;
  if (!image.kind) for (let i = 3; i < b.length; i += 4) min = Math.min(min, b[i]);
  if (image.kind === 1) for (let o = 0; o < b.length; o += 8) {
    if ((b[o] | b[o + 1] << 8) > (b[o + 2] | b[o + 3] << 8)) continue;
    for (let k = 4; k < 8; k++) if (b[o + k] & b[o + k] >> 1 & 85) return 0;
  }
  if (image.kind === 3) for (let o = 0; o < b.length; o += 16) {
    min = Math.min(min, b[o], b[o + 1]);
    if (b[o] > b[o + 1]) continue;
    for (let i = 0; i < 16; i++) {
      const bit = i * 3, at = o + 2 + (bit >> 3);
      if (((b[at] | (bit >> 3 < 5 ? b[at + 1] << 8 : 0)) >> (bit & 7) & 7) === 6) return 0;
    }
  }
  return min;
}
