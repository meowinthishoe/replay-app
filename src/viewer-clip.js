// How good a clip of a replay can be and still fit on Discord (src/viewer.js).
const DISCORD = 10e6; // bytes a file may have there without paying
const LEAST = 1.2e6, MOST = 16e6; // bits a second: under this it's a mess, over it nobody sees a difference

// how good a clip can be to still fit (seconds it lasts) → bits a second, or null: too long for that
export function clipBits(secs) {
  const bits = (DISCORD * 8 * 0.85) / Math.max(0.5, secs + 0.5);
  return bits < LEAST ? null : Math.round(Math.min(MOST, bits));
}
