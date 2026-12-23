// Made by scripts/sync.mjs from the site's code: change it there.
var q5 = (v) => Math.max(0, Math.min(31, Math.round(v * 31 / 255)));
var q6 = (v) => Math.max(0, Math.min(63, Math.round(v * 63 / 255)));
var e5 = (v) => v << 3 | v >> 2;
var e6 = (v) => v << 2 | v >> 4;
function encodeBlock(px, out, o) {
  let mr = 0, mg = 0, mb = 0;
  for (let i = 0; i < 16; i++) {
    mr += px[i * 4];
    mg += px[i * 4 + 1];
    mb += px[i * 4 + 2];
  }
  mr /= 16;
  mg /= 16;
  mb /= 16;
  let rr = 0, rg = 0, rb = 0, gg = 0, gb = 0, bb = 0;
  for (let i = 0; i < 16; i++) {
    const r = px[i * 4] - mr, g = px[i * 4 + 1] - mg, b = px[i * 4 + 2] - mb;
    rr += r * r;
    rg += r * g;
    rb += r * b;
    gg += g * g;
    gb += g * b;
    bb += b * b;
  }
  let ax = rr, ay = rg, az = rb;
  if (gg > rr && gg >= bb) ax = rg, ay = gg, az = gb;
  else if (bb > rr) ax = rb, ay = gb, az = bb;
  for (let k = 0; k < 6; k++) {
    const x = rr * ax + rg * ay + rb * az, y = rg * ax + gg * ay + gb * az, z = rb * ax + gb * ay + bb * az;
    const len = Math.hypot(x, y, z);
    if (len < 1e-6) break;
    ax = x / len;
    ay = y / len;
    az = z / len;
  }
  let lo = Infinity, hi = -Infinity;
  for (let i = 0; i < 16; i++) {
    const t = (px[i * 4] - mr) * ax + (px[i * 4 + 1] - mg) * ay + (px[i * 4 + 2] - mb) * az;
    if (t < lo) lo = t;
    if (t > hi) hi = t;
  }
  const inset = (hi - lo) / 16;
  lo += inset;
  hi -= inset;
  let c0 = q5(mr + ax * hi) << 11 | q6(mg + ay * hi) << 5 | q5(mb + az * hi);
  let c1 = q5(mr + ax * lo) << 11 | q6(mg + ay * lo) << 5 | q5(mb + az * lo);
  if (c0 < c1) [c0, c1] = [c1, c0];
  out[o] = c0 & 255;
  out[o + 1] = c0 >> 8;
  out[o + 2] = c1 & 255;
  out[o + 3] = c1 >> 8;
  if (c0 === c1) {
    out[o + 4] = out[o + 5] = out[o + 6] = out[o + 7] = 0;
    return;
  }
  const r0 = e5(c0 >> 11), g0 = e6(c0 >> 5 & 63), b0 = e5(c0 & 31);
  const r1 = e5(c1 >> 11), g1 = e6(c1 >> 5 & 63), b1 = e5(c1 & 31);
  const pal = [r0, g0, b0, r1, g1, b1, (2 * r0 + r1) / 3, (2 * g0 + g1) / 3, (2 * b0 + b1) / 3, (r0 + 2 * r1) / 3, (g0 + 2 * g1) / 3, (b0 + 2 * b1) / 3];
  let bits = 0;
  for (let i = 15; i >= 0; i--) {
    const r = px[i * 4], g = px[i * 4 + 1], b = px[i * 4 + 2];
    let best = 0, bestD = Infinity;
    for (let k = 0; k < 4; k++) {
      const dr = r - pal[k * 3], dg = g - pal[k * 3 + 1], db = b - pal[k * 3 + 2];
      const d = dr * dr * 0.3 + dg * dg * 0.59 + db * db * 0.11;
      if (d < bestD) bestD = d, best = k;
    }
    bits = bits << 2 | best;
  }
  out[o + 4] = bits & 255;
  out[o + 5] = bits >>> 8 & 255;
  out[o + 6] = bits >>> 16 & 255;
  out[o + 7] = bits >>> 24 & 255;
}
function encodeBC1(rgba, w, h) {
  const bw = Math.max(1, w + 3 >> 2), bh = Math.max(1, h + 3 >> 2);
  const out = new Uint8Array(bw * bh * 8), px = new Uint8Array(64);
  for (let by = 0; by < bh; by++) for (let bx = 0; bx < bw; bx++) {
    for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) {
      const sx = Math.min(w - 1, bx * 4 + x), sy = Math.min(h - 1, by * 4 + y), s = (sy * w + sx) * 4, d = (y * 4 + x) * 4;
      px[d] = rgba[s];
      px[d + 1] = rgba[s + 1];
      px[d + 2] = rgba[s + 2];
      px[d + 3] = 255;
    }
    encodeBlock(px, out, (by * bw + bx) * 8);
  }
  return out;
}
function halve(rgba, size) {
  const n = size >> 1, out = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) for (let c = 0; c < 4; c++) {
    const a = (2 * y * size + 2 * x) * 4 + c, b = ((2 * y + 1) * size + 2 * x) * 4 + c;
    out[(y * n + x) * 4 + c] = rgba[a] + rgba[a + 4] + rgba[b] + rgba[b + 4] + 2 >> 2;
  }
  return out;
}
function bc1MipChain(rgba, size) {
  const parts = [];
  for (let s = size, img = rgba; s >= 1; img = s > 1 ? halve(img, s) : img, s >>= 1) parts.push(encodeBC1(img, s, s));
  return Buffer.concat(parts);
}
function decodeBC1(data, w, h) {
  const out = new Uint8Array(w * h * 4), bw = Math.max(1, w + 3 >> 2);
  for (let by = 0; by * 4 < h; by++) for (let bx = 0; bx * 4 < w; bx++) {
    const o = (by * bw + bx) * 8, c0 = data[o] | data[o + 1] << 8, c1 = data[o + 2] | data[o + 3] << 8;
    const r0 = e5(c0 >> 11), g0 = e6(c0 >> 5 & 63), b0 = e5(c0 & 31), r1 = e5(c1 >> 11), g1 = e6(c1 >> 5 & 63), b1 = e5(c1 & 31);
    const four = c0 > c1;
    const pal = [[r0, g0, b0], [r1, g1, b1], four ? [(2 * r0 + r1) / 3, (2 * g0 + g1) / 3, (2 * b0 + b1) / 3] : [(r0 + r1) / 2, (g0 + g1) / 2, (b0 + b1) / 2], four ? [(r0 + 2 * r1) / 3, (g0 + 2 * g1) / 3, (b0 + 2 * b1) / 3] : [0, 0, 0]];
    const bits = data[o + 4] | data[o + 5] << 8 | data[o + 6] << 16 | data[o + 7] << 24;
    for (let i = 0; i < 16; i++) {
      const x = bx * 4 + (i & 3), y = by * 4 + (i >> 2);
      if (x >= w || y >= h) continue;
      const c = pal[bits >>> i * 2 & 3];
      out.set([Math.round(c[0]), Math.round(c[1]), Math.round(c[2]), 255], (y * w + x) * 4);
    }
  }
  return out;
}
var MAX_SIDE = 2048;
var MATERIAL_BYTES = 96 * 1024 * 1024;
var PROP_BYTES = 48 * 1024 * 1024;
var blockBytes = (kind) => kind === 3 ? 16 : 8;
var levelBytes = (w, h, kind) => kind ? Math.max(1, w >> 2) * Math.max(1, h >> 2) * blockBytes(kind) : w * h * 4;
var pot = (n) => n > 0 && (n & n - 1) === 0;
var nearestPot = (n) => Math.min(MAX_SIDE, 2 ** Math.max(0, Math.round(Math.log2(n))));
function vtfChain(bytes, sizeOf) {
  if (!bytes || bytes.length < 64 || bytes[0] !== 86 || bytes[1] !== 84 || bytes[2] !== 70 || bytes[3] !== 0) return null;
  const d = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const minor = d.getUint32(8, true), header = d.getUint32(12, true);
  const w = d.getUint16(16, true), h = d.getUint16(18, true), fmt = d.getInt32(52, true);
  const frames = d.getUint16(24, true), count = bytes[56];
  if (d.getUint32(4, true) !== 7 || !w || !h || !frames || !count || count > 16 || !sizeOf(fmt, 1, 1) || d.getUint32(20, true) & 16384 || minor >= 2 && (bytes.length < 65 || d.getUint16(63, true) > 1)) return null;
  let off = header;
  if (minor >= 3) {
    if (bytes.length < 80) return null;
    off = -1;
    const n = Math.min(d.getUint32(68, true), bytes.length - 80 >> 3);
    for (let i = 0; i < n; i++) if (d.getUint32(80 + i * 8, true) === 48) off = d.getUint32(84 + i * 8, true);
  } else off += sizeOf(d.getInt32(57, true), bytes[61], bytes[62]);
  if (off < header || header < 64) return null;
  const levels = [];
  for (let l = count - 1; l >= 0; l--) {
    const lw = Math.max(1, w >> l), lh = Math.max(1, h >> l), size = sizeOf(fmt, lw, lh);
    if (off + size > bytes.length) break;
    levels.unshift({ w: lw, h: lh, off, size });
    off += size * frames;
  }
  return levels.length ? { w: levels[0].w, h: levels[0].h, fmt, levels } : null;
}
function colourBlocks(bc3) {
  const n = bc3.length >> 4, out = Buffer.alloc(n * 8);
  for (let i = 0; i < n; i++) {
    const s = i * 16 + 8, o = i * 8;
    const c0 = bc3[s] | bc3[s + 1] << 8, c1 = bc3[s + 2] | bc3[s + 3] << 8;
    if (c0 > c1) {
      for (let k = 0; k < 8; k++) out[o + k] = bc3[s + k];
      continue;
    }
    out[o] = bc3[s + 2];
    out[o + 1] = bc3[s + 3];
    out[o + 2] = bc3[s];
    out[o + 3] = bc3[s + 1];
    if (c0 < c1) for (let k = 4; k < 8; k++) out[o + k] = bc3[s + k] ^ 85;
  }
  return out;
}
function encodeBC3(rgba, w, h) {
  const colour = encodeBC1(rgba, w, h), bw = Math.max(1, w + 3 >> 2), bh = Math.max(1, h + 3 >> 2);
  const out = new Uint8Array(bw * bh * 16), a = new Uint8Array(16);
  for (let by = 0; by < bh; by++) for (let bx = 0; bx < bw; bx++) {
    let lo = 255, hi = 0;
    for (let i = 0; i < 16; i++) {
      const v = a[i] = rgba[(Math.min(h - 1, by * 4 + (i >> 2)) * w + Math.min(w - 1, bx * 4 + (i & 3))) * 4 + 3];
      if (v < lo) lo = v;
      if (v > hi) hi = v;
    }
    const at = (by * bw + bx) * 16;
    out[at] = hi;
    out[at + 1] = lo;
    if (hi > lo) for (let i = 0; i < 16; i++) {
      const step = Math.round((hi - a[i]) * 7 / (hi - lo)), index = step === 0 ? 0 : step === 7 ? 1 : step + 1;
      const bit = i * 3, byte = at + 2 + (bit >> 3), bits = index << (bit & 7);
      out[byte] |= bits & 255;
      if (bits > 255) out[byte + 1] |= bits >> 8;
    }
    out.set(colour.subarray((by * bw + bx) * 8, (by * bw + bx) * 8 + 8), at + 8);
  }
  return out;
}
function halve2(rgba, w, h) {
  const nw = Math.max(1, w >> 1), nh = Math.max(1, h >> 1), out = new Uint8Array(nw * nh * 4);
  const dx = w > 1 ? 4 : 0, dy = h > 1 ? w * 4 : 0;
  for (let y = 0; y < nh; y++) for (let x = 0; x < nw; x++) for (let c = 0; c < 4; c++) {
    const a = ((h > 1 ? 2 * y : 0) * w + (w > 1 ? 2 * x : 0)) * 4 + c;
    out[(y * nw + x) * 4 + c] = rgba[a] + rgba[a + dx] + rgba[a + dy] + rgba[a + dx + dy] + 2 >> 2;
  }
  return out;
}
function resize(rgba, w, h, tw, th) {
  if (w === tw && h === th) return rgba;
  const weights = (from, to) => Array.from({ length: to }, (_, i) => {
    const list = [];
    if (from > to) {
      const a = i * from / to, b = (i + 1) * from / to;
      for (let s = Math.floor(a); s < b; s++) list.push([s, (Math.min(s + 1, b) - Math.max(s, a)) / (b - a)]);
    } else {
      const p = (i + 0.5) * from / to - 0.5, s = Math.floor(p);
      list.push([(s + from) % from, 1 - (p - s)], [(s + 1) % from, p - s]);
    }
    return list;
  });
  const xs = weights(w, tw), ys = weights(h, th);
  const mid = new Float32Array(tw * h * 4), out = new Uint8Array(tw * th * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < tw; x++) for (const [s, k] of xs[x]) for (let c = 0; c < 4; c++) mid[(y * tw + x) * 4 + c] += rgba[(y * w + s) * 4 + c] * k;
  for (let y = 0; y < th; y++) for (let x = 0; x < tw; x++) for (let c = 0; c < 4; c++) {
    let v = 0;
    for (const [s, k] of ys[y]) v += mid[(s * tw + x) * 4 + c] * k;
    out[(y * tw + x) * 4 + c] = Math.round(v);
  }
  return out;
}
function compressImage(rgba, w, h, alpha) {
  const tw = nearestPot(w), th = nearestPot(h);
  let img = resize(rgba, w, h, tw, th);
  let see = false;
  if (alpha) for (let i = 3; i < img.length && !see; i += 4) see = img[i] < 255;
  const encode = see ? encodeBC3 : encodeBC1, parts = [];
  for (let lw = tw, lh = th; ; ) {
    parts.push(encode(img, lw, lh));
    if (lw === 1 && lh === 1) break;
    img = halve2(img, lw, lh);
    lw = Math.max(1, lw >> 1);
    lh = Math.max(1, lh >> 1);
  }
  return { w: tw, h: th, kind: see ? 3 : 1, levels: parts.length, data: Buffer.concat(parts) };
}
function nativeImage(bytes, alpha, { sizeOf, decode }) {
  const chain = vtfChain(bytes, sizeOf);
  if (!chain) return null;
  let { levels } = chain;
  while (levels.length > 1 && Math.max(levels[0].w, levels[0].h) > MAX_SIDE) levels = levels.slice(1);
  const top = levels[0], { fmt } = chain;
  if (Math.max(top.w, top.h) > MAX_SIDE * 2) return null;
  const plain = pot(top.w) && pot(top.h) && Math.max(top.w, top.h) <= MAX_SIDE;
  if (!plain || !(fmt === 13 || fmt === 20 || fmt === 15)) return compressImage(decode(bytes, { ...top, fmt }), top.w, top.h, alpha);
  const kind = fmt === 15 && alpha ? 3 : 1;
  const parts = levels.map((l) => {
    const raw = bytes.subarray(l.off, l.off + l.size);
    return fmt === 15 && !alpha ? colourBlocks(raw) : raw;
  });
  let last = levels[levels.length - 1];
  if (last.w > 1 || last.h > 1) {
    let { w, h } = last, img = decode(bytes, { ...last, fmt });
    while (w > 1 || h > 1) {
      img = halve2(img, w, h);
      w = Math.max(1, w >> 1);
      h = Math.max(1, h >> 1);
      parts.push((kind === 3 ? encodeBC3 : encodeBC1)(img, w, h));
    }
  }
  return { w: top.w, h: top.h, kind, levels: parts.length, data: Buffer.concat(parts) };
}
function fitBudget(images, limit) {
  let total = images.reduce((n, im) => n + im.data.length, 0);
  for (let side = MAX_SIDE; side > 256 && total > limit; side >>= 1) {
    for (let i = images.length - 1; i >= 0 && total > limit; i--) {
      const im = images[i];
      if (!im.kind || Math.max(im.w, im.h) < side) continue;
      const n = levelBytes(im.w, im.h, im.kind);
      im.data = im.data.subarray(n);
      im.w = Math.max(1, im.w >> 1);
      im.h = Math.max(1, im.h >> 1);
      im.levels--;
      total -= n;
    }
  }
  return total;
}
function imageTable(images) {
  const table = Buffer.alloc(images.length * 8);
  images.forEach((im, i) => {
    table.writeUInt16LE(im.w, i * 8);
    table.writeUInt16LE(im.h, i * 8 + 2);
    table[i * 8 + 4] = im.kind;
    table[i * 8 + 5] = im.levels;
  });
  return [table, ...images.map((im) => im.data)];
}
export { bc1MipChain, decodeBC1, MAX_SIDE, MATERIAL_BYTES, PROP_BYTES, levelBytes, vtfChain, colourBlocks, encodeBC3, resize, compressImage, nativeImage, fitBudget, imageTable };
