// My week (/surf?my-week): the last seven days next to the seven before, the groups I moved up, my best run, and a picture
// of it to share. Worked out in src/week.js.
import * as ksfSite from "/surf-ksf.js";
import { $, INK, ask, board, button, chip, clock, el, fmt, link, many, mapLink, none, numbersOn, pressOn, sharing, stored } from "/__app/kit.js";
import { onKsf, onMomentum } from "/__app/level.js";
import { pointsIn } from "/__app/pace.js";
import { SYS, SYSTEMS, SYS_NAMES, ksfRecords, nextSys, pickGame, pickSys, sumsFrom, sysSwitch } from "/__app/pbs.js";
import { dayOf, streakOf } from "/__app/session.js";
import { KINDS, clean, nameOf, progress } from "/__app/target.js";
import { dated, gains, moved, span, spans } from "/__app/week.js";

const NAMES = { momentum: "momentum mod", ksf: "ksf" }, SHOWN = 12;
let sys = SYSTEMS.includes(SYS) ? SYS : "mm";
const plus = (n) => `${n > 0 ? "+" : n < 0 ? "−" : ""}${fmt(Math.abs(n))}`;
const date = (t) => new Date(t).toLocaleDateString("en-US", { month: "short", day: "numeric" }).toLowerCase();
const onMap = (x) => (x.game === "ksf" ? link("lib-map", x.map, `/surf?ksf-map=${encodeURIComponent(x.map)}`, `${x.map} on ksf`) : mapLink(x.map));

// → [[number, what it is, the week before's]], the ones there's nothing of in both left out
// (points: { momentum, ksf }: [this week's, the one before's], or null: not that game. a system that isn't known while another one is: a dash)
const facts = ({ now, was, points, known }) => [
  ...["momentum", "ksf"].filter((g) => points[g] && (points[g][0] != null ? points[g][0] || points[g][1] : g === "momentum" && known)).map((g) => [points[g][0] == null ? "–" : plus(points[g][0]), g === "ksf" ? "ksf points" : `points (${SYS_NAMES[sys]})`, points[g][1] == null ? null : plus(points[g][1])]),
  ...[["runs", "run"], ["maps", "map"], ["days", "day played", "days played"], ["pbs", "new pb", "new pbs"], ["firsts", "map finished for the first time", "maps finished for the first time"], ["ksf", "pb on ksf", "pbs on ksf"]]
    .filter(([k]) => now[k] || was[k]).map(([k, one, more = `${one}s`]) => [fmt(now[k]), now[k] === 1 ? one : more, fmt(was[k])]),
];
const lines = ({ now, best, ups }) => [
  best && `best run: ${best.map}, ${clock(best.secs)}, ${best.place} on ${NAMES[best.game]}`,
  ups.length && `moved up a group on ${many(ups.length, "map")}`,
  now.improved && `biggest improvement: ${now.improved.map}, from ${clock(now.improved.from)} to ${clock(now.improved.to)}`,
].filter(Boolean);

// (a picture of one game says which, under the name: the rest is that much further down)
const NUMBERS = 190, down = (w) => (NAMES[w.game] ? 36 : 0), inPicture = (w) => facts(w).filter(([, what]) => !/first time/.test(what)).slice(0, 5);
function picture(w, name) {
  const W = 1200, rows = w.ups.slice(0, 5), top = 300 + lines(w).length * 40, H = top + (rows.length ? rows.length * 46 + 30 : 0) + 60, on = board(W, H + down(w)), { c, g, text, fit } = on;
  text(fit(name ? `${name}'s surf week` : "a week of surf", 44, 760, 800), 60, 92, 44, INK.text, 800);
  text(`${date(w.from)} to ${date(w.to)}`, W - 60, 92, 26, INK.pink, 700, "right");
  if (NAMES[w.game]) text(`on ${NAMES[w.game]}`, 60, 130, 22, INK.muted, 500);
  g.translate(0, down(w));
  numbersOn(on, inPicture(w), NUMBERS, W);
  lines(w).forEach((t, i) => text(fit(t, 24, W - 120, 500), 60, 300 + i * 40, 24, INK.text, 500));
  rows.forEach((x, i) => {
    text(fit(x.map, 24, 560), 60, top + 20 + i * 46, 24, INK.text);
    text(`${x.from} → ${x.to}`, 660, top + 20 + i * 46, 24, INK.pink);
    text(NAMES[x.game], W - 60, top + 20 + i * 46, 20, INK.muted, 500, "right");
  });
  text("ibemeowing.xyz/surf", 60, H - 26, 20, INK.faint, 500);
  return c;
}

// ── the target ── kept by the page (src/backup.js has its name), counted from monday
const TARGET = "app-week-target";
function targetBox(d) {
  const box = el("section", "week-target");
  const keep = (t) => {
    try {
      t ? localStorage.setItem(TARGET, JSON.stringify(t)) : localStorage.removeItem(TARGET);
    } catch {}
    draw(t);
  };
  const form = (was) => {
    const n = Object.assign(el("input", "mm-vs-input"), { type: "number", min: 1, max: 1e6, step: 1, required: true, value: was?.n ?? "", placeholder: "10" }), kind = el("select", "mm-vs-input"), go = Object.assign(el("button", "mm-vs-go", "set it"), { type: "submit" });
    kind.append(...KINDS.map(([k, name]) => new Option(name, k)));
    kind.value = was?.kind || "pbs";
    n.setAttribute("aria-label", "how many");
    kind.setAttribute("aria-label", "of what");
    const f = el("form", "goal-form lib-filters", "this week i want ", n, kind, go, was && button("more", "[never mind]", () => draw(was)));
    f.addEventListener("submit", (ev) => {
      ev.preventDefault();
      const t = clean({ kind: kind.value, n: Number(n.value) });
      if (t) keep(t);
    });
    return f;
  };
  const draw = (t) => {
    if (!t) return box.replaceChildren(el("h3", "surf-sub", "a target for this week"), button("more", "[set one]", () => (box.replaceChildren(el("h3", "surf-sub", "a target for this week"), form(null)), box.querySelector("input").focus())));
    const p = progress(t, d), bar = el("div", "week-bar", Object.assign(el("i"), { style: `width: ${100 * (p?.share || 0)}%` }));
    bar.setAttribute("role", "progressbar");
    bar.setAttribute("aria-label", `${fmt(p?.have || 0)} of ${fmt(t.n)} ${nameOf(t.kind)}`);
    for (const [k, v] of [["min", 0], ["max", t.n], ["now", Math.max(0, Math.min(t.n, p?.have || 0))]]) bar.setAttribute(`aria-value${k}`, String(v));
    box.replaceChildren(el("h3", "surf-sub", "this week's target"), el("p", "week-have", el("b", "", p ? fmt(p.have) : "?"), ` of ${fmt(t.n)} ${nameOf(t.kind)}`), bar,
      el("p", "surf-all-note", !p ? "it can't be told right now: your points couldn't be read" : p.left ? `${fmt(p.left)} to go, ${p.days ? `${many(p.days, "day")} left after today` : "and today is the last day"}. it starts again on monday` : "done! it starts again on monday"),
      el("p", "lib-actions", button("more", "[change it]", () => (box.replaceChildren(el("h3", "surf-sub", "this week's target"), form(t)), box.querySelector("input").focus())), button("more", "[remove it]", () => keep(null))));
  };
  let was = null;
  try {
    was = clean(JSON.parse(stored(TARGET)));
  } catch {}
  draw(was);
  return box;
}

async function start() {
  const at = Date.now(), [d, mine, all, records] = await Promise.all([ask("/__app/year"), ask("/api/surf").catch(none), ask("/api/surf?all=1").catch(none), ksfRecords()]);
  const there = (records?.maps || []).filter((m) => m.time && m.date).map((m) => ({ map: m.map, date: m.date })), [from, before] = spans(at), kp = mine?.ksf?.points, k = kp && { ...kp, dated: dated({ p: kp, rows: there }) };
  // (without ksf there's nothing to choose. what was picked is kept for when it's there again)
  const some = !!(there.length || k);
  // my best run: the pb of this week that's the best for its map
  const bests = [...onMomentum(all?.momentum?.maps || []).map((r) => ({ ...r, game: "momentum", place: `#${fmt(r.rank)}${/^g\d/.test(r.label) ? ` (${r.label})` : ""}` })), ...(records?.maps ? onKsf(records, ksfSite) : []).map((r) => ({ ...r, game: "ksf", place: r.label }))]
    .filter((r) => r.date > from.from && r.level != null).sort((a, b) => a.level - b.level);
  // (the target is about both, whatever is picked)
  const aim = { runs: d.runs, ksf: there, points: { momentum: null, ksf: k } };
  await document.fonts.load('700 26px "JetBrains Mono"').catch(none);
  const swap = () => {
    pickSys((sys = nextSys(sys)));
    draw();
  };
  // (one of momentum mod's points systems, with when my newest pbs brought theirs)
  const momentum = (s) => {
    const p = pointsIn(mine, s);
    return p && { ...p, dated: dated({ recent: mine.momentum?.recent, p, rows: (all?.momentum?.maps || []).filter((m) => m.map && m.date), sys: s }) };
  };
  function draw() {
    const game = some ? sumsFrom() : "momentum", on = (g) => game === "both" || game === g, runs = on("momentum") ? d.runs : [], theirs = on("ksf") ? there : [], now = span(runs, theirs, from), was = span(runs, theirs, before);
    // (not while my ranks are still being worked out: it would be some of them)
    const by = momentum(sys), of = { momentum: by, ksf: k }, games = ["momentum", "ksf"].filter(on);
    const gained = (p) => (p ? gains({ week: p.gained?.week?.points, history: p.history, total: p.total, dated: p.dated }, at) : [null, null]);
    const points = { momentum: null, ksf: null, ...Object.fromEntries(games.map((g) => [g, gained(of[g])])) }, known = on("momentum") && SYSTEMS.some((s) => gained(pointsIn(mine, s))[0] != null);
    const ups = games.flatMap((g) => moved(of[g]?.gained?.week?.changes).map((x) => ({ ...x, game: g }))).sort((a, b) => b.points - a.points);
    const w = { ...from, now, was, points, known, ups, game, best: bests.find((r) => on(r.game)) || null };
    const left = [on("momentum") && !d.all && "momentum mod's list of your runs couldn't be read, so it's only what the game saved here", !mine && "your points couldn't be read", on("momentum") && !all && "your pbs on momentum mod couldn't be read, so your best run may be missing", on("momentum") && mine?.momentum?.points && !by && `your ${known ? `${SYS_NAMES[sys]} ` : "momentum "}points are still being worked out`, !records && (on("ksf") || sumsFrom() === "ksf") && "ksf couldn't be read"].filter(Boolean);
    $("week-note").textContent = `${date(w.from)} to today, next to the week before${on("ksf") ? ". ksf only keeps your fastest run on each map, so a pb you've beaten since isn't in the week before" : ""}${left.length ? `. ${left.join(", ")}` : ""}`;
    aim.points.momentum = by;
    if (!$("week-target").querySelector("form")) $("week-target").replaceChildren(targetBox(aim));
    $("week-game").hidden = !some;
    pickGame($("week-game"), game, () => draw());
    $("week-sys").hidden = !known;
    sysSwitch($("week-sys"), sys, swap);
    if (!facts(w).length) return void $("week").replaceChildren(el("p", "level-say", `nothing${NAMES[game] ? ` on ${NAMES[game]}` : ""} in the last two weeks: what you play shows up here`));
    const streak = streakOf(new Set([...runs, ...theirs].filter((r) => r.date > 0).map((r) => dayOf(r.date)))), c = picture(w, d.name);
    if (known) pressOn(c, inPicture(w), NUMBERS + down(w), (what) => /^points/.test(what), swap);
    $("week").replaceChildren(
      el("dl", "year-facts week-facts", ...facts(w).map(([n, what, old]) => el("div", "", el("dd", "", n), el("dt", "", what, old != null && el("small", "", `week before: ${old}`))))),
      ...[streak.n > 1 && `${many(streak.n, "day")} in a row right now${streak.today ? "" : ": play today and it goes on"}`, ...lines(w)].filter(Boolean).map((t) => el("p", "year-line", t)),
      ...(ups.length ? [el("h3", "surf-sub", "groups you moved up"), el("ul", "lib-list", ...ups.slice(0, SHOWN).map((x) => el("li", "lib-row", onMap(x), chip(`${x.from} → ${x.to}`), chip(`+${fmt(x.points)}`, "lib-won", "points"), el("span", "lib-date", NAMES[x.game])))), ups.length > SHOWN && el("p", "surf-all-note", `and ${ups.length - SHOWN} more`)].filter(Boolean) : []),
      el("h3", "surf-sub", "a picture of it"), ...sharing(c, `surf-week-${game === "both" ? "" : `${game}-`}${new Date(w.to).toLocaleDateString("en-CA")}.png`, `my surf week: ${facts(w).map((x) => `${x[0]} ${x[1]}`).join(", ")}`));
  }
  draw();
}
const go = () => start().catch((err) => $("week-note").replaceChildren(`couldn't add it up right now :( ${err.message} `, button("more", "[try again]", go)));
go();
