// What a time I haven't done would get on a map: its place, and the points on top of what I have there. For the "what if" on
// a map's page (whatif-page.js).
import { secsOf } from "../site/public/surf-depth.js";
import { finishOnTop, groupAt, ksfPlace, ksfPoints, pointsAt } from "./both.js";

export const SAME = 5e-4;
// "1:23.456", "83.4", "83,4" → seconds, or null
export function typed(text) {
  const t = String(text).trim().replace(",", ".");
  const m = /^(?:(?:(\d{1,2}):)?(\d{1,3}):)?(\d{1,4}(?:\.\d{1,6})?)$/.exec(t), secs = m && (Number(m[1] || 0) * 60 + Number(m[2] || 0)) * 60 + Number(m[3]);
  return secs > 0 && secs < 36000 && !(m[2] != null && Number(m[3]) >= 60) ? secs : null;
}

// d: { rank, total, wr, mine }, from src/worth.js, with the map's tier and status · finish: what finishing a map of its tier gives, in ksf's points
export function onMomentum(secs, d, sys, finish = 0) {
  const { rank, total, wr, mine } = d, now = mine ? pointsAt(mine.rank, total, sys, d) : 0;
  const gain = mine && secs >= mine.time - SAME ? 0 : pointsAt(rank, total, sys, d) - now + (mine || !finishOnTop(sys) ? 0 : finish);
  return { record: !(wr <= secs), rank, total, group: groupAt(rank, total), gain: Math.max(0, gain), from: mine && mine.rank > rank ? { rank: mine.rank, group: groupAt(mine.rank, total) } : null };
}
// m: the map as ?ksf-records= has it (or only its record and rank 10, for somebody without a time on ksf) · site: surf-ksf.js
export function onKsfToo(secs, m, site, finish = 0) {
  const to = ksfPlace(m, secs, site), here = secsOf(m.time), now = here == null ? 0 : m.points ?? ksfPoints(m.label);
  return { to, about: to !== "wr" && to !== "top 10", here, gain: here != null && secs >= here - SAME ? 0 : Math.max(0, ksfPoints(to) - now) + (here == null ? finish : 0) };
}
