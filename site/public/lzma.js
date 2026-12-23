class RangeDecoder {
  constructor(buf, pos) {
    this.buf = buf;
    this.pos = pos + 1;
    this.range = 4294967295;
    this.code = 0;
    for (let i = 0; i < 4; i++) this.code = (this.code << 8 | buf[this.pos++]) >>> 0;
  }
  normalize() {
    if (this.range < 16777216) {
      this.range = this.range << 8 >>> 0;
      this.code = (this.code << 8 | (this.buf[this.pos++] | 0)) >>> 0;
    }
  }
  direct(n) {
    let res = 0;
    while (n--) {
      this.range >>>= 1;
      let code = this.code - this.range >>> 0;
      const hb = code >>> 31;
      if (hb) code = code + this.range >>> 0;
      this.code = code;
      res = (res << 1 | 1 - hb) >>> 0;
      this.normalize();
    }
    return res;
  }
  bit(probs2, i) {
    const v = probs2[i];
    const bound = (this.range >>> 11) * v;
    let sym;
    if (this.code < bound) {
      probs2[i] = v + (2048 - v >>> 5);
      this.range = bound;
      sym = 0;
    } else {
      probs2[i] = v - (v >>> 5);
      this.code -= bound;
      this.range -= bound;
      sym = 1;
    }
    this.normalize();
    return sym;
  }
  tree(probs2, base, bits) {
    let m = 1;
    for (let i = 0; i < bits; i++) m = (m << 1) + this.bit(probs2, base + m);
    return m - (1 << bits);
  }
  reverse(probs2, base, bits) {
    let m = 1, sym = 0;
    for (let i = 0; i < bits; i++) {
      const b = this.bit(probs2, base + m);
      m = (m << 1) + b;
      sym |= b << i;
    }
    return sym;
  }
}
const probs = (n) => new Uint16Array(n).fill(1024);
class LenDecoder {
  constructor() {
    this.choice = probs(2);
    this.low = probs(16 << 3);
    this.mid = probs(16 << 3);
    this.high = probs(256);
  }
  decode(rc, posState) {
    if (!rc.bit(this.choice, 0)) return rc.tree(this.low, posState << 3, 3);
    if (!rc.bit(this.choice, 1)) return 8 + rc.tree(this.mid, posState << 3, 3);
    return 16 + rc.tree(this.high, 0, 8);
  }
}
export function lzmaDecode(src, pos, props, outSize) {
  let d = props[0];
  if (d >= 9 * 5 * 5) throw new Error("bad LZMA props");
  const lc = d % 9;
  d = d / 9 | 0;
  const lp = d % 5;
  const pb = d / 5 | 0;
  const out = new Uint8Array(outSize);
  const rc = new RangeDecoder(src, pos);
  const lit = probs(768 << lc + lp);
  const isMatch = probs(12 << 4), isRep = probs(12), isRepG0 = probs(12), isRepG1 = probs(12), isRepG2 = probs(12);
  const isRep0Long = probs(12 << 4);
  const posSlot = probs(4 << 6);
  const posDec = probs(1 + 128 - 14);
  const align = probs(16);
  const lenDec = new LenDecoder(), repLenDec = new LenDecoder();
  const pbMask = (1 << pb) - 1, lpMask = (1 << lp) - 1;
  let state = 0, rep0 = 0, rep1 = 0, rep2 = 0, rep3 = 0, n = 0;
  while (n < outSize) {
    const posState = n & pbMask;
    if (!rc.bit(isMatch, (state << 4) + posState)) {
      const prev = n ? out[n - 1] : 0;
      const base = 768 * (((n & lpMask) << lc) + (prev >>> 8 - lc));
      let sym = 1;
      if (state >= 7) {
        let match = out[n - rep0 - 1];
        do {
          const mb = match >>> 7 & 1;
          match <<= 1;
          const b = rc.bit(lit, base + (1 + mb << 8) + sym);
          sym = sym << 1 | b;
          if (mb !== b) break;
        } while (sym < 256);
      }
      while (sym < 256) sym = sym << 1 | rc.bit(lit, base + sym);
      out[n++] = sym - 256;
      state = state < 4 ? 0 : state < 10 ? state - 3 : state - 6;
      continue;
    }
    let len;
    if (rc.bit(isRep, state)) {
      if (!n) throw new Error("bad LZMA data");
      if (!rc.bit(isRepG0, state)) {
        if (!rc.bit(isRep0Long, (state << 4) + posState)) {
          state = state < 7 ? 9 : 11;
          out[n] = out[n - rep0 - 1];
          n++;
          continue;
        }
      } else {
        let dist;
        if (!rc.bit(isRepG1, state)) dist = rep1;
        else {
          if (!rc.bit(isRepG2, state)) dist = rep2;
          else {
            dist = rep3;
            rep3 = rep2;
          }
          rep2 = rep1;
        }
        rep1 = rep0;
        rep0 = dist;
      }
      len = repLenDec.decode(rc, posState);
      state = state < 7 ? 8 : 11;
    } else {
      rep3 = rep2;
      rep2 = rep1;
      rep1 = rep0;
      len = lenDec.decode(rc, posState);
      state = state < 7 ? 7 : 10;
      const slot = rc.tree(posSlot, Math.min(len, 3) << 6, 6);
      if (slot < 4) rep0 = slot;
      else {
        const bits = (slot >>> 1) - 1;
        let dist = (2 | slot & 1) << bits >>> 0;
        if (slot < 14) dist += rc.reverse(posDec, dist - slot, bits);
        else dist += (rc.direct(bits - 4) << 4 >>> 0) + rc.reverse(align, 0, 4);
        rep0 = dist >>> 0;
      }
      if (rep0 === 4294967295) break;
      if (rep0 >= n) throw new Error("bad LZMA data");
    }
    len += 2;
    const from = n - rep0 - 1;
    for (let i = 0; i < len && n < outSize; i++) out[n++] = out[from + i];
  }
  return out;
}
export function valveLzma(buf, pos = 0) {
  if (buf.length < pos + 17 || buf[pos] !== 76 || buf[pos + 1] !== 90 || buf[pos + 2] !== 77 || buf[pos + 3] !== 65) return null;
  const dv = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
  const size = dv.getUint32(pos + 4, true);
  const packed = dv.getUint32(pos + 8, true);
  if (size > 256 * 1024 * 1024 || pos + 17 + packed > buf.length) throw new Error("bad LZMA block");
  return lzmaDecode(buf, pos + 17, buf.subarray(pos + 12, pos + 17), size);
}
