// My year (/surf?year): a square for every day, what happened in it, and a picture of it to share. Every run Momentum
// Mod has of mine, the replays in the folder and ksf's pbs; worked out in src/session.js yearOf.
import { $, INK, ask, board, choices, clock, el, fmt, many, none, numbersOn, sharing, stored } from "/__app/kit.js";
import { SYS, SYS_NAME, ksfRecords } from "/__app/pbs.js";
import { dayOf, streakOf, yearOf, yearsOf } from "/__app/session.js";

const SHADES = ["#2a2729", "#6b3c63", "#96568a", "#c472b6", "#f0a5e4"], MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const DAY = 86400000, CELL = 14;
// what a square is as bright as: how many pbs I got that day (first times too), or how much I played
const COUNTS = { pbs: (d) => d?.pbs || 0, runs: (d) => (d ? d.runs + (d.ksf || 0) : 0) }, SHOWN = "app-year-shows";
const shades = { pbs: (n) => (!n ? 0 : n < 3 ? 1 : n < 8 ? 2 : n < 16 ? 3 : 4), runs: (n) => (!n ? 0 : n < 3 ? 1 : n < 8 ? 2 : n < 20 ? 3 : 4) };
let by = stored(SHOWN) === "runs" ? "runs" : "pbs";
const shadeOf = (d) => SHADES[shades[by](COUNTS[by](d))];
const said = (d) => (d ? [d.runs && `${many(d.runs, "run")}${d.maps.length ? ` on ${many(d.maps.length, "map")}` : ""}`, d.pbs && many(d.pbs, "pb"), d.ksf && many(d.ksf, "ksf pb")].filter(Boolean).join(", ") : "nothing");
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
const legend = () => el("p", "year-legend", by === "pbs" ? "fewer pbs " : "less ", ...SHADES.map((c) => Object.assign(el("i"), { style: `background: ${c}` })), " more");

function facts(y, points) {
  return [
    [fmt(y.runs), y.runs === 1 ? "run" : "runs"], [fmt(y.maps), y.maps === 1 ? "map" : "maps"], [fmt(y.firsts), "finished for the first time"], [fmt(y.bests), "new bests"],
    ...(y.ksf ? [[fmt(y.ksf), "pbs on ksf"]] : []), ...(points ? [[`${points > 0 ? "+" : "−"}${fmt(Math.abs(points))}`, `points (${SYS_NAME})`]] : []),
  ];
}
function lines(y) {
  return [
    `you surfed on ${many(y.played, "day")}, up to ${many(y.streak, "day")} in a row${y.month != null ? `, most in ${new Date(2000, y.month).toLocaleDateString("en-US", { month: "long" }).toLowerCase()}` : ""}`,
    y.most && `most played: ${y.most.map}, ${many(y.most.runs, "run")}`,
    y.improved && `biggest improvement: ${y.improved.map}, from ${clock(y.improved.from)} to ${clock(y.improved.to)}`,
  ].filter(Boolean);
}
function picture(y, year, name, points) {
  const W = 1200, H = 640, on = board(W, H), { c, g, text, fit } = on, cells = daysOf(year), size = (W - 120) / (cells.at(-1).col + 1);
  text(fit(name ? `${name}'s surf year` : "a year of surf", 44, 860, 800), 60, 92, 44, INK.text, 800);
  text(String(year), W - 60, 92, 44, INK.pink, 800, "right");
  numbersOn(on, facts(y, points).filter(([, what]) => what !== "finished for the first time").slice(0, 5), 178, W);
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

let d = null, ksf = [], points = null;
async function show(year) {
  const y = yearOf(d.runs, year, ksf), pts = year === new Date().getFullYear() ? points : null;
  $("year-note").textContent = `${y.played ? "" : `nothing in ${year} yet. `}${d.all ? "every run you finished on momentum mod" : "the runs the game saved here (momentum mod's own list couldn't be read right now)"}${ksf.length ? ", and the ksf pbs you still have: ksf only keeps your fastest run on each map" : ""}`;
  const months = MONTHS.map((m, i) => [m, Object.entries(y.days).filter(([k]) => Number(k.slice(5, 7)) === i + 1).map(([, v]) => v)]).filter(([, v]) => v.length), sum = (v, k) => fmt(v.reduce((t, x) => t + (x[k] || 0), 0));
  const streak = streakOf(new Set([...d.runs, ...ksf].filter((r) => r.date > 0).map((r) => dayOf(r.date))));
  // (drawn again for the points, or for the other kind of squares: what's open stays open)
  const open = !!$("year").querySelector("details")?.open, big = !!$("year").querySelector(".ton-picture.big");
  const table = el("details", "", el("summary", "", "month by month"), el("table", "lib-table", el("thead", "", el("tr", "", ...["", "days", "runs", "new bests", ksf.length && "ksf pbs"].filter((x) => x !== 0).map((t) => el("th", "", t)))),
    el("tbody", "", ...months.map(([m, v]) => el("tr", "", el("td", "", m), el("td", "", fmt(v.length)), el("td", "", sum(v, "runs")), el("td", "", sum(v, "bests")), ksf.length > 0 && el("td", "", sum(v, "ksf")))))));
  table.open = open;
  $("year").replaceChildren(calendar(y, year),
    el("div", "year-under", el("p", "year-line year-streak", year === new Date().getFullYear() && streak.n > 0 && `${many(streak.n, "day")} in a row right now${streak.today ? "" : ": play today and it goes on"}`), legend()),
    el("dl", "year-facts", ...facts(y, pts).map(([n, what]) => el("div", "", el("dd", "", n), el("dt", "", what)))),
    el("div", "cols side", el("section", "", el("h3", "surf-sub", "how it went"), ...lines(y).map((t) => el("p", "year-line", t)), months.length > 0 && table),
      el("section", "", el("h3", "surf-sub", "a picture of it"), ...sharing(picture(y, year, d.name, pts), `surf-${year}.png`, `${year}: ${facts(y, pts).map((x) => x.join(" ")).join(", ")}`))));
  if (big) $("year").querySelector(".ton-picture + .lib-actions .more").click();
}
async function start() {
  // (the points and ksf's times take longer, and it's fine without: the page is drawn again when they're in)
  const more = Promise.all([ksfRecords(), ask("/api/surf").catch(none)]);
  d = await ask("/__app/year");
  await document.fonts.load('700 26px "JetBrains Mono"').catch(none);
  let year = null;
  const draw = () => {
    const years = yearsOf([...d.runs, ...ksf]);
    if (!years.length) return void ($("year-note").textContent = "nothing yet: the days you play show up here");
    year ??= years[0];
    choices($("years"), years.map((y) => [y, String(y)]), year, (y) => show((year = y)));
    choices($("year-by"), [["pbs", "by pbs"], ["runs", "by runs"]], by, (k) => {
      by = k;
      try {
        localStorage.setItem(SHOWN, k);
      } catch {}
      show(year);
    });
    $("year-by").hidden = false;
    show(year);
  };
  draw();
  const [records, mine] = await more, pts = mine?.momentum?.points, its = SYS === "ksf" ? pts : pts?.by?.[SYS];
  ksf = (records?.maps || []).filter((m) => m.time && m.date).map((m) => ({ map: m.map, date: m.date }));
  // (not while my ranks are still being worked out: it would be some of them)
  points = pts?.partial ? null : its?.gained?.year?.points || null;
  if (ksf.length || points) draw();
}
start().catch((err) => ($("year-note").textContent = `couldn't add it up right now :( ${err.message}`));
