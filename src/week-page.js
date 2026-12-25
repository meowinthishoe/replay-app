// My week (/surf?my-week): the last seven days next to the seven before, the groups I moved up, my best run, and a picture
// of it to share. Worked out in src/week.js.
import * as ksfSite from "/surf-ksf.js";
import { $, INK, ask, board, button, chip, clock, el, fmt, link, many, mapLink, none, numbersOn, part, sharing, stored } from "/__app/kit.js";
import { onKsf, onMomentum } from "/__app/level.js";
import { SYS, SYS_NAME, ksfRecords } from "/__app/pbs.js";
import { dayOf, streakOf } from "/__app/session.js";
import { KINDS, clean, nameOf, progress } from "/__app/target.js";
import { gains, moved, span, spans } from "/__app/week.js";

const NAMES = { momentum: "momentum mod", ksf: "ksf" }, SHOWN = 8;
const plus = (n) => `${n > 0 ? "+" : n < 0 ? "−" : ""}${fmt(Math.abs(n))}`;
const date = (t) => new Date(t).toLocaleDateString("en-US", { month: "short", day: "numeric" }).toLowerCase();
const onMap = (x) => (x.game === "ksf" ? link("lib-map", x.map, `/surf/ksf-maps?q=${encodeURIComponent(x.map)}`, `${x.map} on ksf`) : mapLink(x.map));

// → [[number, what it is, the week before's]], the ones there's nothing of in both left out
const facts = ({ now, was, points }) => [
  ...["momentum", "ksf"].filter((g) => points[g][0] != null && (points[g][0] || points[g][1])).map((g) => [plus(points[g][0]), g === "ksf" ? "ksf points" : `points (${SYS_NAME})`, points[g][1] == null ? null : plus(points[g][1])]),
  ...[["runs", "run"], ["maps", "map"], ["days", "day played", "days played"], ["pbs", "new pb", "new pbs"], ["firsts", "map for the first time", "maps for the first time"], ["ksf", "pb on ksf", "pbs on ksf"]]
    .filter(([k]) => now[k] || was[k]).map(([k, one, more = `${one}s`]) => [fmt(now[k]), now[k] === 1 ? one : more, fmt(was[k])]),
];
const lines = ({ now, best, ups }) => [
  best && `best run: ${best.map}, ${clock(best.secs)}, ${best.place} on ${NAMES[best.game]}`,
  ups.length && `moved up a group on ${many(ups.length, "map")}`,
  now.improved && `biggest improvement: ${now.improved.map}, from ${clock(now.improved.from)} to ${clock(now.improved.to)}`,
].filter(Boolean);

function picture(w, name) {
  const W = 1200, rows = w.ups.slice(0, 5), top = 300 + lines(w).length * 40, H = top + (rows.length ? rows.length * 46 + 30 : 0) + 60, { c, text, fit } = board(W, H), on = { text, fit };
  text(fit(name ? `${name}'s surf week` : "a week of surf", 44, 760, 800), 60, 92, 44, INK.text, 800);
  text(`${date(w.from)} to ${date(w.to)}`, W - 60, 92, 26, INK.pink, 700, "right");
  numbersOn(on, facts(w).filter(([, what]) => !/first time/.test(what)).slice(0, 5).map(([n, what]) => [n, what.replace(/^points \(.*/, "points")]), 190, W);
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
  const theirs = records?.maps ? onKsf(records, ksfSite) : [], [from, before] = spans(at), now = span(d.runs, theirs, from), was = span(d.runs, theirs, before);
  // (not while my ranks are still being worked out: it would be some of them)
  const pts = mine?.momentum?.points?.partial ? null : mine?.momentum?.points, by = SYS === "ksf" ? pts : pts?.by?.[SYS], k = mine?.ksf?.points;
  const points = Object.fromEntries([["momentum", by], ["ksf", k]].map(([g, p]) => [g, p ? gains({ week: p.gained?.week?.points, history: p.history, total: p.total }, at) : [null, null]]));
  const ups = [["momentum", by], ["ksf", k]].flatMap(([game, p]) => moved(p?.gained?.week?.changes).map((x) => ({ ...x, game }))).sort((a, b) => b.points - a.points);
  // my best run: the pb of this week that's the best for its map
  const [best] = [...onMomentum(all?.momentum?.maps || []).map((r) => ({ ...r, game: "momentum", place: `#${fmt(r.rank)}${/^g\d/.test(r.label) ? ` (${r.label})` : ""}` })), ...theirs.map((r) => ({ ...r, game: "ksf", place: r.label }))]
    .filter((r) => r.date > from.from && r.level != null).sort((a, b) => a.level - b.level);
  const w = { ...from, now, was, points, ups, best: best || null };
  const left = [!d.all && "momentum mod's list of your runs couldn't be read, so it's only what the game saved here", !mine && "your points couldn't be read", !all && "your pbs on momentum mod couldn't be read, so your best run may be missing", mine?.momentum?.points?.partial && "your momentum points are still being worked out", !records && "ksf couldn't be read"].filter(Boolean);
  $("week-note").textContent = `${date(w.from)} to today, next to the week before. ksf only keeps your fastest run on each map, so a pb you've beaten since isn't in the week before${left.length ? `. ${left.join(", ")}` : ""}`;
  const target = targetBox({ runs: d.runs, ksf: theirs, points: { momentum: by, ksf: k } }), streak = streakOf(new Set([...d.runs, ...theirs].filter((r) => r.date > 0).map((r) => dayOf(r.date))));
  if (!facts(w).length) return void $("week").replaceChildren(el("p", "level-say", "nothing in the last two weeks: what you play shows up here"), target);
  await document.fonts.load('700 26px "JetBrains Mono"').catch(none);
  const list = el("ul", "lib-list"), more = button("more", "", none);
  part(list, more, ups, (x) => el("li", "lib-row", onMap(x), chip(`${x.from} → ${x.to}`), chip(`+${fmt(x.points)}`, "lib-won", "points"), el("span", "lib-date", NAMES[x.game])), SHOWN);
  $("week").replaceChildren(
    el("dl", "year-facts week-facts", ...facts(w).map(([n, what, old]) => el("div", "", el("dd", "", n), el("dt", "", what, old != null && Object.assign(el("small", "", `before: ${old}`), { title: "the week before" }))))),
    el("div", "cols side",
      el("section", "", el("h3", "surf-sub", "how it went"), ...[streak.n > 1 && `${many(streak.n, "day")} in a row right now${streak.today ? "" : ": play today and it goes on"}`, ...lines(w)].filter(Boolean).map((t) => el("p", "year-line", t)),
        ...(ups.length ? [el("h3", "surf-sub", "groups you moved up"), list, more] : [])),
      el("section", "", target, el("h3", "surf-sub", "a picture of it"), ...sharing(picture(w, d.name), `surf-week-${new Date(w.to).toLocaleDateString("en-CA")}.png`, `my surf week: ${facts(w).map((x) => `${x[0]} ${x[1]}`).join(", ")}`))));
}
start().catch((err) => ($("week-note").textContent = `couldn't add it up right now :( ${err.message}`));
