// A target for this week (monday to sunday): points, pbs or runs, and how far I am.
import { monday } from "./hours.js";
import { span, totalAt } from "./week.js";

export const KINDS = [["pbs", "new pbs"], ["runs", "runs on momentum"], ["momentum", "points on momentum"], ["ksf", "points on ksf"]];
export const nameOf = (kind) => KINDS.find(([k]) => k === kind)?.[1] || "";
export const clean = (t) => (KINDS.some(([k]) => k === t?.kind) && Number.isInteger(t.n) && t.n > 0 && t.n <= 1e6 ? { kind: t.kind, n: t.n } : null);
// runs, ksf: as src/week.js span takes them · points: { momentum, ksf }: { total, history, dated (src/week.js) }, null where it isn't known
// → { have, share, left, days: how many are left after today }, or null: it can't be told right now
export function progress(target, { runs, ksf = [], points = {} }, now = Date.now()) {
  const from = monday(now);
  let have;
  if (target.kind === "momentum" || target.kind === "ksf") {
    const p = points[target.kind], was = totalAt(p?.history, from, p?.dated);
    if (p?.total == null || was == null) return null;
    have = p.total - was;
  } else {
    // (finished for the first time is a pb too)
    const s = span(runs, ksf, { from, to: now });
    have = target.kind === "runs" ? s.runs : s.pbs + s.firsts + s.ksf;
  }
  return { have, share: Math.max(0, Math.min(1, have / target.n)), left: Math.max(0, target.n - have), days: 6 - ((new Date(now).getDay() + 6) % 7) };
}
