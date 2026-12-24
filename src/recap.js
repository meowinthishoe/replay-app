// After a run: where it won or lost time, stage by stage (between checkpoints on a linear map), against my pb and the
// world record. Runs as src/library.js and the "against" job in src/worker.js give them.
const ms = (v) => Math.round(v * 1000) / 1000;

// where the parts of a run begin
export function starts(run) {
  const staged = run.points.some((p) => p.stage > 1);
  return run.points.filter((p, i) => !i || !staged || p.cp === 1).map((p, i) => ({ ...p, key: `${p.stage}/${p.cp}`, label: !i && staged ? `stage ${p.stage}` : p.label }));
}
// each part's time in a run: "stage/checkpoint" → seconds
export function parts(run, at) {
  const reached = new Map(run.points.map((p, i) => [i ? `${p.stage}/${p.cp}` : at[0].key, p.time]));
  return at.map((p, i) => {
    const from = reached.get(p.key), to = i + 1 < at.length ? reached.get(at[i + 1].key) : run.time;
    return from == null || to == null || to < from ? null : ms(to - from);
  });
}
// what each part is called
export function labels(run, at) {
  const linear = !run.points.some((p) => p.stage > 1);
  return at.map((p, i) => (!linear ? p.label : at.length === 1 ? "the whole run" : i + 1 < at.length ? `to ${at[i + 1].label}` : "to the finish"));
}
// run → { rows: [{ label, from, to, secs, pb, wr }], pb, wr, worst }: pb and wr are seconds behind (less than 0: ahead),
// or null when that run doesn't say · worst: the row most time was lost in, and against which of the two
export function recap(run, { pb = null, wr = null } = {}) {
  const at = starts(run);
  if (!at.length) return { rows: [], pb: pb && ms(run.time - pb.time), wr: wr && ms(run.time - wr.time), worst: null };
  const mine = parts(run, at), theirs = { pb: pb && parts(pb, at), wr: wr && parts(wr, at) };
  const names = labels(run, at);
  const rows = at.map((p, i) => ({
    label: names[i], key: p.key,
    from: p.time, to: i + 1 < at.length ? at[i + 1].time : run.time, secs: mine[i],
    ...Object.fromEntries(["pb", "wr"].map((k) => [k, mine[i] == null || theirs[k]?.[i] == null ? null : ms(mine[i] - theirs[k][i])])),
  }));
  // (slower than my pb: what cost it. A new pb: what's left to the record)
  const most = (k) => rows.reduce((a, r, i) => (r[k] > 0 && (a < 0 || r[k] > rows[a][k]) ? i : a), -1);
  const order = pb && run.time > pb.time ? ["pb", "wr"] : ["wr"];
  const vs = order.find((k) => most(k) >= 0);
  return { rows, pb: pb && ms(run.time - pb.time), wr: wr && ms(run.time - wr.time), worst: vs ? { i: most(vs), vs, lost: rows[most(vs)][vs] } : null };
}
