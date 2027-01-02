// My year (/surf?year): a square for every day, what happened in it, and a picture of it to share. Every run Momentum
// Mod has of mine, the replays in the folder and ksf's pbs; worked out in src/session.js yearOf.
import { $, INK, ask, board, button, choices, clock, el, fmt, many, none, numbersOn, pressOn, sharing, stored } from "/__app/kit.js";
import { pointsIn } from "/__app/pace.js";
import { SYS, SYSTEMS, SYS_NAMES, ksfRecords, nextSys, pickGame, pickSys, sumsFrom, sysSwitch } from "/__app/pbs.js";
import { dayOf, streakOf, yearOf, yearsOf } from "/__app/session.js";
import { yearGain } from "/__app/week.js";

const SHADES = ["#2a2729", "#6b3c63", "#96568a", "#c472b6", "#f0a5e4"], MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const DAY = 86400000, CELL = 14;
// what a square is as bright as: how many pbs I got that day (first times too), or how much I played
const COUNTS = { pbs: (d) => d?.pbs || 0, runs: (d) => (d ? d.runs + (d.ksf || 0) : 0) }, SHOWN = "app-year-shows";
const shades = { pbs: (n) => (!n ? 0 : n < 3 ? 1 : n < 8 ? 2 : n < 16 ? 3 : 4), runs: (n) => (!n ? 0 : n < 3 ? 1 : n < 8 ? 2 : n < 20 ? 3 : 4) };
let by = stored(SHOWN) === "runs" ? "runs" : "pbs";
// (all that's known of ksf is pbs: there's nothing to choose then)
let game = sumsFrom(), sys = SYSTEMS.includes(SYS) ? SYS : "mm";
const shown = () => (game === "ksf" ? "pbs" : by), shadeOf = (d) => SHADES[shades[shown()](COUNTS[shown()](d))];
const said = (d) => (d ? [d.runs && `${many(d.runs, "run")}${d.maps.length ? ` on ${many(d.maps.length, "map")}` : ""}`, d.pbs > (d.runs ? 0 : d.ksf || 0) && many(d.pbs, "pb"), d.ksf && many(d.ksf, "ksf pb")].filter(Boolean).join(", ") : "nothing");
// each day of a year: { key, col (week), row (monday first), date }
function daysOf(year) {
  const first = Date.UTC(year, 0, 1), lead = (new Date(first).getUTCDay() + 6) % 7, out = [];
  for (let t = first; new Date(t).getUTCFullYear() === year; t += DAY) {
    const i = (t - first) / DAY + lead;
    out.push({ key: new Date(t).toISOString().slice(0, 10), col: Math.floor(i / 7), row: i % 7, date: new Date(t) });
  }
  return out;
}
const long = (d) => d.toLocaleDateString("en-US", { timeZone: "UTC", weekday: "long", month: "long", day: "numeric" }).toLowerCase();

function calendar(y, year) {
  const cells = daysOf(year), NS = "http://www.w3.org/2000/svg", W = 30 + (cells.at(-1).col + 1) * CELL, make = (tag, attrs, text = "") => {
    const n = document.createElementNS(NS, tag);
    for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
    n.textContent = text;
    return n;
  };
  const root = make("svg", { viewBox: `0 0 ${W} ${18 + 7 * CELL}`, class: "year-days", role: "img", "aria-label": `the days you played in ${year}: ${y.played}` });
  for (const [r, name] of [[0, "mon"], [2, "wed"], [4, "fri"]]) root.append(make("text", { x: 0, y: 18 + r * CELL + 10 }, name));
  const tip = el("div", "run-tip"), box = el("div", "run-plot year-plot", root, tip);
  tip.hidden = true;
  const now = dayOf(Date.now());
  let at = -1;
  // (the day the pointer is on, or picked with the arrow keys: up and down a day, left and right a week)
  const show = (i) => {
    root.querySelector(".at")?.classList.remove("at");
    at = i;
    const c = cells[i], d = c && y.days[c.key];
    tip.hidden = !c;
    if (!c) return;
    c.cell.classList.add("at");
    tip.replaceChildren(el("b", "", said(d)), el("span", "", long(c.date)), d?.maps.length ? el("span", "", `${d.maps.slice(0, 3).join(", ")}${d.maps.length > 3 ? ` and ${d.maps.length - 3} more` : ""}`) : "");
    const k = root.getBoundingClientRect().width / W, x = (30 + c.col * CELL) * k;
    tip.style.left = `${Math.max(0, Math.min(box.clientWidth - tip.offsetWidth, x - tip.offsetWidth / 2))}px`;
    tip.style.top = `${(18 + (c.row + 1) * CELL) * k + 6}px`;
  };
  cells.forEach((c, i) => {
    if (c.date.getUTCDate() === 1) root.append(make("text", { x: 30 + (c.col + (c.row ? 1 : 0)) * CELL, y: 10 }, MONTHS[c.date.getUTCMonth()]));
    const d = y.days[c.key], cell = make("rect", { x: 30 + c.col * CELL, y: 18 + c.row * CELL, width: CELL - 2, height: CELL - 2, rx: 3, fill: shadeOf(d) });
    if (c.key > now) cell.classList.add("later");
    c.cell = cell;
    cell.addEventListener("pointerenter", () => show(i));
    root.append(cell);
  });
  root.addEventListener("pointerleave", () => show(-1));
  box.tabIndex = 0;
  box.setAttribute("role", "group");
  box.setAttribute("aria-label", `every day of ${year}. arrow keys go through them`);
  tip.setAttribute("role", "status");
  const today = cells.findIndex((c) => c.key === now), first = today < 0 ? cells.length - 1 : today;
  box.addEventListener("keydown", (ev) => {
    const by = { ArrowUp: -1, ArrowDown: 1, ArrowLeft: -7, ArrowRight: 7, Home: -Infinity, End: Infinity, Escape: 0 }[ev.key];
    if (by == null) return;
    ev.preventDefault();
    show(!by ? -1 : Number.isFinite(by) && at < 0 ? first : Math.max(0, Math.min(cells.length - 1, at + by)));
  });
  box.addEventListener("blur", () => show(-1));
  return box;
}
const legend = () => el("p", "year-legend", shown() === "pbs" ? "fewer pbs " : "less ", ...SHADES.map((c) => Object.assign(el("i"), { style: `background: ${c}` })), " more");

// points: { momentum, ksf }: what this year brought, null where it isn't known, and undefined where it isn't asked for
const plus = (n) => (n == null ? "–" : `${n > 0 ? "+" : n < 0 ? "−" : ""}${fmt(Math.abs(n))}`);
const ONLY = { momentum: "momentum mod", ksf: "ksf" };
const facts = (y, points) => [
  ...(game === "ksf" ? [] : [[fmt(y.runs), y.runs === 1 ? "run" : "runs"], [fmt(y.maps), y.maps === 1 ? "map" : "maps"], [fmt(y.firsts), "finished for the first time"], [fmt(y.bests), "new bests"]]),
  ...(y.ksf ? [[fmt(y.ksf), y.ksf === 1 ? "pb on ksf" : "pbs on ksf"]] : []), ...(game === "ksf" ? [[fmt(y.played), y.played === 1 ? "day played" : "days played"]] : []),
  ...(points.momentum !== undefined ? [[plus(points.momentum), `points (${SYS_NAMES[sys]})`]] : []), ...(points.ksf ? [[plus(points.ksf), "ksf points"]] : []),
];
function lines(y) {
  return [
    `you surfed on ${many(y.played, "day")}, up to ${many(y.streak, "day")} in a row${y.month != null ? `, most in ${new Date(2000, y.month).toLocaleDateString("en-US", { month: "long" }).toLowerCase()}` : ""}`,
    y.most && `most played: ${y.most.map}, ${many(y.most.runs, "run")}`,
    y.improved && `biggest improvement: ${y.improved.map}, from ${clock(y.improved.from)} to ${clock(y.improved.to)}`,
  ].filter(Boolean);
}
// (a picture of one game says which, under the name: the rest is that much further down)
const NUMBERS = 178, down = () => (ONLY[game] ? 36 : 0), inPicture = (y, points) => facts(y, points).filter(([, what]) => what !== "finished for the first time");
function picture(y, year, name, points) {
  const W = 1200, H = 520 + lines(y).length * 40, on = board(W, H + down()), { c, g, text, fit } = on, cells = daysOf(year), size = (W - 120) / (cells.at(-1).col + 1);
  text(fit(name ? `${name}'s surf year` : "a year of surf", 44, 860, 800), 60, 92, 44, INK.text, 800);
  text(String(year), W - 60, 92, 44, INK.pink, 800, "right");
  if (ONLY[game]) text(`on ${ONLY[game]}`, 60, 130, 22, INK.muted, 500);
  g.translate(0, down());
  numbersOn(on, inPicture(y, points), NUMBERS, W);
  for (const d of cells) {
    if (d.date.getUTCDate() === 1) text(MONTHS[d.date.getUTCMonth()], 60 + (d.col + (d.row ? 1 : 0)) * size, 268, 17, INK.muted, 500);
    g.fillStyle = shadeOf(y.days[d.key]);
    g.beginPath();
    g.roundRect(60 + d.col * size, 280 + d.row * size, size - 3, size - 3, 4);
    g.fill();
  }
  lines(y).forEach((t, i) => text(fit(t, 24, W - 120, 500), 60, 478 + i * 40, 24, INK.text, 500));
  text("ibemeowing.xyz/surf", 60, H - 26, 20, INK.faint, 500);
  return c;
}

let d = null, theirs = [], mine = null, asked = false, year = null;
// what's added up: the runs on Momentum and ksf's pbs, of the game that's picked
const runsOf = () => (game === "ksf" ? [] : d.runs), ksfOf = () => (game === "momentum" ? [] : theirs);
function pointsOf(year) {
  // (not while my ranks are still being worked out: it would be some of them. a system that isn't there yet is a dash, as long as another one is)
  const of = (p) => yearGain(p, year), known = SYSTEMS.some((s) => of(pointsIn(mine, s)) != null);
  return { ...(game !== "ksf" && known && { momentum: of(pointsIn(mine, sys)) }), ...(game !== "momentum" && { ksf: of(mine?.ksf?.points) }) };
}
function show() {
  const runs = runsOf(), ksf = ksfOf(), y = yearOf(runs, year, ksf), pts = pointsOf(year), swap = () => {
    pickSys((sys = nextSys(sys)));
    show();
  };
  $("year-sys").hidden = pts.momentum === undefined;
  sysSwitch($("year-sys"), sys, swap);
  const kept = "the ksf pbs you still have: ksf only keeps your fastest run on each map";
  $("year-note").textContent = `${game === "ksf" ? kept : `${d.all ? "every run you finished on momentum mod" : "the runs the game saved here (momentum mod's own list couldn't be read right now)"}${ksf.length ? `, and ${kept}` : ""}`}${missing()}`;
  const months = MONTHS.map((m, i) => [m, Object.entries(y.days).filter(([k]) => Number(k.slice(5, 7)) === i + 1).map(([, v]) => v)]).filter(([, v]) => v.length), sum = (v, k) => fmt(v.reduce((t, x) => t + (x[k] || 0), 0));
  const streak = streakOf(new Set([...runs, ...ksf].filter((r) => r.date > 0).map((r) => dayOf(r.date))));
  // (drawn again for the points, or for the other kind of squares: what's open stays open)
  const open = !!$("year").querySelector("details")?.open, cols = [["days", (v) => fmt(v.length)], ...(game === "ksf" ? [] : [["runs", (v) => sum(v, "runs")], ["new bests", (v) => sum(v, "bests")]]), ...(ksf.length ? [["ksf pbs", (v) => sum(v, "ksf")]] : [])];
  const table = el("details", "", el("summary", "", "month by month"), el("table", "lib-table", el("thead", "", el("tr", "", el("th"), ...cols.map(([t]) => el("th", "", t)))),
    el("tbody", "", ...months.map(([m, v]) => el("tr", "", el("td", "", m), ...cols.map(([, of]) => el("td", "", of(v))))))));
  table.open = open;
  const pick = el("div", "surf-sort");
  pick.setAttribute("role", "group");
  pick.setAttribute("aria-label", "brighter with more");
  choices(pick, [["pbs", "by pbs"], ["runs", "by runs"]], by, (k) => {
    by = k;
    try {
      localStorage.setItem(SHOWN, k);
    } catch {}
    show();
  });
  const c = picture(y, year, d.name, pts);
  if (pts.momentum !== undefined) pressOn(c, inPicture(y, pts), NUMBERS + down(), (what) => /^points/.test(what), swap);
  $("year").replaceChildren(game === "ksf" ? "" : pick, calendar(y, year), legend(), year === new Date().getFullYear() && streak.n > 0 ? el("p", "year-line year-streak", `${many(streak.n, "day")} in a row right now${streak.today ? "" : ": play today and it goes on"}`) : "", el("dl", "year-facts", ...facts(y, pts).map(([n, what]) => el("div", "", el("dd", "", n), el("dt", "", what)))), ...lines(y).map((t) => el("p", "year-line", t)), table,
    el("h3", "surf-sub", "a picture of it"), ...sharing(c, `surf-${game === "both" ? "" : `${game}-`}${year}.png`, `${year}: ${facts(y, pts).map((x) => x.join(" ")).join(", ")}`));
}
// (ksf was picked, and there's nothing of it to show)
const missing = () => (asked && !theirs.length && sumsFrom() === "ksf" ? ". your pbs on ksf couldn't be read right now" : "");
function draw() {
  // (without ksf there's nothing to choose. what was picked is kept for when it's there again)
  $("year-game").hidden = !theirs.length;
  game = theirs.length ? sumsFrom() : "momentum";
  pickGame($("year-game"), game, draw);
  const years = yearsOf([...runsOf(), ...ksfOf()]);
  if (!years.length) {
    $("year-sys").hidden = true;
    $("years").replaceChildren();
    $("year").replaceChildren();
    return void ($("year-note").textContent = `nothing yet: the days you play show up here${missing()}`);
  }
  if (!years.includes(year)) year = years[0];
  choices($("years"), years.map((y) => [y, String(y)]), year, (y) => ((year = y), show()));
  show();
}
async function start() {
  // (the points and ksf's times take longer, and it's fine without: the page is drawn again when they're in)
  const more = Promise.all([ksfRecords(), ask("/api/surf").catch(none)]);
  d = await ask("/__app/year");
  await document.fonts.load('700 26px "JetBrains Mono"').catch(none);
  if (sumsFrom() !== "ksf") draw();
  const [records, stats] = await more;
  theirs = (records?.maps || []).filter((m) => m.time && m.date).map((m) => ({ map: m.map, date: m.date }));
  mine = stats;
  asked = true;
  draw();
}
const go = () => start().catch((err) => $("year-note").replaceChildren(`couldn't add it up right now :( ${err.message} `, button("more", "[try again]", go)));
go();
