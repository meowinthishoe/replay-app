// The map of the day (the same one for everybody, without asking anybody) and a random map.
const DAY = 86400000;
// the day it is, the same moment everywhere: "2026-12-25"
export const dayKey = (now = Date.now()) => new Date(now).toISOString().slice(0, 10);
export const nextDay = (now = Date.now()) => (Math.floor(now / DAY) + 1) * DAY;
export function hash(text) {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193);
  // (stirred: names that are nearly the same are nowhere near each other)
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return (h ^ (h >>> 16)) >>> 0;
}
// maps: ?maps=1's · day: dayKey's → one of them, or null. Every map draws a number for the day and the highest wins: a map
// that's added or taken away only changes the days that it would win or has won itself, not all of them. (Added on the day
// itself it doesn't count yet: somebody could have seen the other one)
export function mapOfDay(maps, day) {
  const start = Date.parse(day);
  return (maps || []).filter((m) => m.ranked && !(m.added >= start)).map((m) => ({ m, n: hash(`${day} ${m.map.toLowerCase()}`) })).reduce((a, x) => (!a || x.n > a.n || (x.n === a.n && x.m.map < a.m.map) ? x : a), null)?.m || null;
}
// the days before one, the last first
export const daysBefore = (day, n) => Array.from({ length: n }, (_, i) => dayKey(Date.parse(day) - (i + 1) * DAY));

// maps: [{ map, tier, done }] · tier: a number or null: any · which: "any", "new" (not finished) or "done"
// only: a Set of names in small letters, or null · last: the one that was just there, which isn't picked again
export function randomMap(maps, { tier = null, which = "any", only = null, last = null } = {}, rnd = Math.random) {
  const fits = maps.filter((m) => (tier == null || m.tier === tier) && (which === "any" || !!m.done === (which === "done")) && (!only || only.has(m.map.toLowerCase())));
  const list = fits.length > 1 ? fits.filter((m) => m.map !== last) : fits;
  return { map: list[Math.floor(rnd() * list.length)] || null, of: fits.length };
}
