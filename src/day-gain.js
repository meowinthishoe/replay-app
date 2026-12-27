// The points of the last day in a points system nothing is saved for every hour (momentum v2): the site's code can only take
// them from an estimate of the total at the end of an earlier day. That's up to two days ago ("day" said "in the last 46
// hours"), and what the total grew by since has more in it than my pbs. What each new pb gave is known, though: those, added up.
const DAY = 86400000;

// recent: my newest pbs (/api/surf), newest first · sys: the points system → the day's gain as the site's card shows it, or
// null: not all of the day's pbs are in there, or it isn't known what one gave
export function dayOfPbs(recent, sys, now = Date.now()) {
  const since = now - DAY, mine = (recent || []).filter((r) => r.date >= since);
  // (it has only the newest ones: with one from before the day in it, none of the day's are missing)
  if (mine.length === (recent || []).length) return null;
  const changes = [];
  for (const r of mine) {
    const gain = r.pbGainBy?.[sys]?.gain;
    // (beta and unranked maps give nothing in some)
    if (typeof gain !== "number" && !r.status) return null;
    if (gain) changes.push({ map: r.map, from: r.pbFrom ?? null, to: r.group || (r.rank <= 10 ? `rank ${r.rank}` : "no group"), points: gain, mine: true });
  }
  changes.sort((a, b) => b.points - a.points);
  const points = changes.reduce((s, c) => s + c.points, 0);
  // (no ≈: it's these pbs' points, added up. what the others took isn't known, so there's no
  // "others": src/day-card.js leaves it out)
  return { points, estimate: false, since, mine: points, changes, more: 0, moreUp: 0, moreDown: 0 };
}
// data: an answer with somebody's stats in it. Only days that are estimated are counted like this: a measured one stays
export function withDays(data, now = Date.now()) {
  const m = data?.momentum;
  for (const [sys, p] of Object.entries(m?.points?.by || {})) {
    const day = p?.gained?.day?.estimate && dayOfPbs(m.recent, sys, now);
    if (day) p.gained.day = day;
  }
  return data;
}
