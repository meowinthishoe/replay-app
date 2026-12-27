// Every pb of mine on Momentum Mod and ksf with when it was set, for tonight and my year.
import { ask, none, stored } from "/__app/kit.js";

export const SYS = stored("surf-points-system") || stored("surf-points-default") || "mm";
export const SYS_NAMES = { ksf: "ksf v2", ksf1: "ksf v1", mm: "momentum v1", mm2: "momentum v2" }, SYS_NAME = SYS_NAMES[SYS] || "";
// the one that's picked, everywhere in the app (like the press on my stats)
export function pickSys(sys) {
  try {
    sys === (stored("surf-points-default") || "mm") ? localStorage.removeItem("surf-points-system") : localStorage.setItem("surf-points-system", sys);
  } catch {} // (it's only for this page then)
}
// every map with my time on ksf: asked for once a minute at most
let records = null, asked = 0;
export function ksfRecords() {
  if (!records || Date.now() - asked > 60000) {
    asked = Date.now();
    const r = records = ask("/api/surf?ksf-records=").catch(none).then((d) => {
      if (!d?.maps && records === r) records = null;
      return d?.maps ? d : null;
    });
  }
  return records;
}
export async function pbs() {
  const [all, mine, onKsf] = await Promise.all([ask("/api/surf?all=1").catch(none), ask("/api/surf").catch(none), ksfRecords()]);
  const recent = new Map((mine?.momentum?.recent || []).map((r) => [`${r.map} ${r.time}`, r])), rows = all?.momentum?.maps || mine?.momentum?.recent || [];
  const gain = (r) => {
    const x = recent.get(`${r.map} ${r.time}`);
    return (SYS === "ksf" ? x?.pbGain : x?.pbGainBy?.[SYS]?.gain) ?? null;
  };
  // what it gave in each points system: { ksf: 1, mm: 138, … }
  const gains = (r) => {
    const x = recent.get(`${r.map} ${r.time}`);
    return x && { ...Object.fromEntries(Object.entries(x.pbGainBy || {}).map(([sys, g]) => [sys, g?.gain])), ...(typeof x.pbGain === "number" && { ksf: x.pbGain }) };
  };
  // (ksf's times come with its half of my stats: what each map brought in the last day is in the points)
  const changes = new Map((mine?.ksf?.points?.gained?.day?.changes || []).filter((c) => c.mine).map((c) => [c.map, c.points]));
  const ksf = (onKsf?.maps || mine?.ksf?.recent || []).filter((r) => r.time && r.date);
  if (!all && !mine && !onKsf) throw new Error("your pbs couldn't be read");
  return [
    ...rows.filter((r) => r.date).map((r) => ({ game: "momentum", map: r.map, time: r.time, date: r.date, rank: r.rank, group: r.group, gain: gain(r), gains: gains(r) })),
    ...ksf.map((r) => ({ game: "ksf", map: r.map, time: r.time, date: r.date, rank: r.label === "wr" || r.label === "rank 1" ? 1 : Number(/^rank (\d+)$/.exec(r.label || "")?.[1]) || null, group: /^g\d$/.test(r.label || "") ? r.label : null, gain: changes.get(r.map) ?? null })),
  ];
}
