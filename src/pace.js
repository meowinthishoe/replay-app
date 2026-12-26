// When I'll reach a points goal, going by the last four weeks: on "goals" under my stats (goals-page.js) and in "since last
// time" (src/since.js).
const DAY = 86400000, WEEKS = 28 * DAY, LEAST = 7 * DAY, FAR = 3 * 365;

// history: [["2026-12-24", points at the end of that day], …], as the site's code keeps it → points a day, or null: not known
export function pace(history, total, now = Date.now()) {
  const days = (history || []).map(([d, n]) => [Date.parse(`${d}T23:59:59Z`), n]).filter(([at, n]) => at < now && Number.isFinite(n)).sort((a, b) => a[0] - b[0]);
  const from = days.filter(([at]) => at <= now - WEEKS).at(-1) || days[0];
  return !from || now - from[0] < LEAST || typeof total !== "number" ? null : (total - from[1]) / ((now - from[0]) / DAY);
}
// → "at this pace (about 47 points a day), around march 12", or null: nothing to say
export function arrival(history, total, value, now = Date.now()) {
  const each = pace(history, total, now);
  if (each == null || total >= value) return null;
  if (each <= 0) return "no points gained in the last four weeks, so there's no pace to go by";
  const days = (value - total) / each, a = each >= 1 ? `about ${Math.round(each).toLocaleString("en-US")} point${Math.round(each) === 1 ? "" : "s"} a day` : "less than a point a day";
  if (days > FAR) return `at this pace (${a}) it takes more than three years`;
  const date = new Date(now + days * DAY), year = date.getFullYear() !== new Date(now).getFullYear();
  return `at this pace (${a}), ${days < 1.5 ? "in a day or so" : `around ${date.toLocaleDateString("en-US", { month: "long", day: "numeric", ...(year && { year: "numeric" }) }).toLowerCase()}`}`;
}
// my points in one of Momentum's systems: { total, history }
export const pointsIn = (mine, sys) => {
  const p = mine?.momentum?.points;
  const own = sys === "ksf" ? p : p?.by?.[sys];
  return p?.partial || own?.partial ? null : own || null; // (momentum v2's can still be missing stages when the rest is in)
};
