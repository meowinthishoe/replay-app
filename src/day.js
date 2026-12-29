// The map of the day (the same one for everybody, without asking anybody) and a random map.
const DAY = 86400000;
// where a new day can start, in the settings: UTC as it comes, the same moment for everybody. "here": this computer's own time zone
export const ZONES = [
  ["UTC", "utc"], ["here", "this computer's"],
  ["America/New_York", "us eastern (new york)"], ["America/Chicago", "us central (chicago)"], ["America/Denver", "us mountain (denver)"], ["America/Los_Angeles", "us pacific (los angeles)"],
  ["America/Sao_Paulo", "são paulo"], ["America/Argentina/Buenos_Aires", "buenos aires"],
  ["Europe/London", "london"], ["Europe/Berlin", "central europe (berlin)"], ["Europe/Helsinki", "eastern europe (helsinki)"], ["Europe/Istanbul", "istanbul"], ["Europe/Moscow", "moscow"],
  ["Asia/Dubai", "dubai"], ["Asia/Kolkata", "india"], ["Asia/Bangkok", "bangkok"], ["Asia/Shanghai", "china"], ["Asia/Seoul", "seoul"], ["Asia/Tokyo", "tokyo"],
  ["Australia/Perth", "perth"], ["Australia/Sydney", "sydney"], ["Pacific/Auckland", "new zealand"],
];
export const isZone = (zone) => ZONES.some(([z]) => z === zone);
// the day it is there: "2026-12-25"
export const dayKey = (now = Date.now(), zone = "UTC") => {
  const d = Object.fromEntries(new Intl.DateTimeFormat("en-US", { ...(zone !== "here" && { timeZone: zone }), year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(now).map((p) => [p.type, p.value]));
  return `${d.year}-${d.month}-${d.day}`;
};
// when the next one starts there (looked for: a day has 23 or 25 hours when the clocks change)
export function nextDay(now = Date.now(), zone = "UTC") {
  const today = dayKey(now, zone);
  let a = now, b = now + 26 * 3600000;
  while (b - a > 1) {
    const mid = Math.floor((a + b) / 2);
    if (dayKey(mid, zone) === today) a = mid;
    else b = mid;
  }
  return b;
}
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
// itself it doesn't count yet: somebody could have seen the other one. A day starts 14 hours before UTC's at the earliest)
// rules: what the site's owner picked in its dashboard, or null: { tiers: [{ from: "2026-12-30", tiers: [1, 2] }, …], oldest first,
// picks: { "2026-12-31": "surf_mesa" } }. A day's map comes from the tiers that counted then, unless it was picked by hand.
// (The dashboard shows the maps that are coming by the same rules: musicsite's public/surf-day.js. Change one, change the other)
export function tiersOn(rules, day) {
  const last = (rules?.tiers || []).filter((r) => r.from <= day).at(-1)?.tiers;
  return last?.length && last.length < 10 ? last : null;
}
// what the site answered → rules, without anything that isn't one
export const cleanRules = (d) => ({
  tiers: (Array.isArray(d?.tiers) ? d.tiers : []).filter((r) => typeof r?.from === "string" && Array.isArray(r.tiers)).sort((a, b) => (a.from < b.from ? -1 : 1)),
  picks: Object.fromEntries(Object.entries(d?.picks || {}).filter(([, map]) => typeof map === "string").map(([day, map]) => [day, map.toLowerCase()])),
});
export function mapOfDay(maps, day, rules = null) {
  const picked = rules?.picks?.[day], theirs = picked && (maps || []).find((m) => m.map.toLowerCase() === picked);
  if (theirs) return theirs;
  const start = Date.parse(day) - 14 * 3600000, tiers = tiersOn(rules, day);
  const all = (maps || []).filter((m) => m.ranked && !(m.added >= start)), fits = tiers ? all.filter((m) => tiers.includes(Math.floor(m.tier))) : all;
  return (fits.length ? fits : all).map((m) => ({ m, n: hash(`${day} ${m.map.toLowerCase()}`) })).reduce((a, x) => (!a || x.n > a.n || (x.n === a.n && x.m.map < a.m.map) ? x : a), null)?.m || null;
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
