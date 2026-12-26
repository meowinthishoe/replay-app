// Before 1.0 (/surf?before-1.0): my Momentum Mod stats kept from before its leaderboards are wiped (src/before.js), making
// such a backup, bringing one up to date or loading one from a file, and the replays that go with it (src/grab-page.js).
import { csv, stamp } from "/__app/csv.js";
import { grabBox } from "/__app/grab-page.js";
import { pointsAt } from "/__app/both.js";
import { $, ask, button, chip, choices, clock, day, el, fmt, many, mapLink, none, part, stored, watch } from "/__app/kit.js";
import { SYS, SYS_NAMES } from "/__app/pbs.js";

const say = (what = {}) => ask("/__app/before", what), SHOWN = 50, NEWEST = 12, nobody = document.documentElement.dataset.app === "nobody";
const SORTS = { rank: (a, b) => (a.rank ?? Infinity) - (b.rank ?? Infinity), points: (a, b) => worth(b) - worth(a), date: (a, b) => (b.date || 0) - (a.date || 0), map: (a, b) => (a.map < b.map ? -1 : 1) };
// the points system that's shown: Momentum's two, and the one that's picked in my stats when that's one of ksf's
const SYSTEMS = [...new Set([SYS, "mm", "mm2"])];
let sys = SYS;
// (a backup from before momentum v2 was in the app doesn't have those: they're worked out from the places that are in it)
const guessed = () => sys === "mm2" && !d.points.mm2;
const worth = (m) => m.points?.[sys] ?? (sys === "mm2" ? pointsAt(m.rank, m.total, "mm2", m) : 0);
const total = () => (guessed() ? d.maps.reduce((t, m) => t + worth(m), 0) : d.points[sys]?.total);
// "momentum stats 2026-12-26 2.json" → "12/26 backup 2"
const short = (y, m, day) => `${Number(m)}/${Number(day)}${Number(y) === new Date().getFullYear() ? "" : `/${y}`}`;
const today = () => new Date().toLocaleDateString("en-CA");
function named(x) {
  const [, y, m, day, , n] = /(\d{4})-(\d\d)-(\d\d)( (\d+))?\.json$/.exec(x.name);
  return `${short(y, m, day)} backup${n ? ` ${n}` : ""}${!x.damaged && x.who.id !== me ? ` (${x.who.alias || "somebody else"})` : ""}`;
}
let list = [], me = null, bin = "", at = null, d = null, sort = "rank", replays = [], sure = false;

const row = (m) => {
  // (the replay of it, when it's on this computer)
  const r = replays.find((x) => x.mine && !x.style && x.track === "main" && x.map === m.map.toLowerCase() && Math.abs(x.time - m.time) < 2e-3), note = el("span", "lib-say");
  note.setAttribute("role", "status");
  return el("li", "lib-row", el("b", "risk-place", m.rank == null ? "–" : m.rank === 1 ? "wr" : `#${fmt(m.rank)}`), mapLink(m.map), m.tier != null && chip(`t${m.tier}`, "dim"), m.status && chip(m.status, "dim"), el("span", "lib-time", clock(m.time)),
    m.group && chip(m.group), el("span", "lib-date", [m.total && `of ${fmt(m.total)}`, m.wrDiff > 0 && `+${m.wrDiff.toFixed(3)} on the wr`, worth(m) > 0 && many(worth(m), "point"), day(m.date, false)].filter(Boolean).join(" · ")), note,
    r && el("span", "lib-do", button("more", "[watch ▶]", () => watch([r.id], (t) => (note.textContent = t)))));
};
function drawMaps() {
  const q = $("before-q").value.trim().toLowerCase(), all = d.maps.filter((m) => m.map.toLowerCase().includes(q)).sort(SORTS[sort]);
  part($("before-maps"), $("before-more"), all, row, SHOWN, 100);
  if (!all.length) $("before-maps").replaceChildren(el("li", "lib-row", `no map for “${q}” in it`));
}
function save(name, text) {
  const a = Object.assign(document.createElement("a"), { href: URL.createObjectURL(new Blob([text], { type: "text/csv" })), download: name });
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}
// the points, and a press for the next system
function pointsTile() {
  const next = SYSTEMS[(SYSTEMS.indexOf(sys) + 1) % SYSTEMS.length], n = total();
  const b = button("mm-pts-switch", "", () => {
    sys = next;
    try {
      // (the one that's picked everywhere, like the same press on my stats)
      sys === (stored("surf-points-default") || "mm") ? localStorage.removeItem("surf-points-system") : localStorage.setItem("surf-points-system", sys);
    } catch {} // (it's only for this page then)
    drawOne();
    $("before-facts").querySelector("button").focus({ preventScroll: true });
  });
  b.append(el("span", "", "points"), " ", el("span", "mm-pts-sys", `${SYS_NAMES[sys]} ⇄`));
  b.title = `in ${SYS_NAMES[sys]}. tap for ${SYS_NAMES[next]}`;
  b.setAttribute("aria-label", `points in ${SYS_NAMES[sys]}. switch to ${SYS_NAMES[next]}`);
  return el("div", "before-points", el("dd", "", n == null ? "–" : `${guessed() ? "≈ " : ""}${fmt(n)}`), el("dt", "", b));
}
function drawOne() {
  const s = d.stats || {}, top = (n) => d.maps.filter((m) => m.rank >= 1 && m.rank <= n).length, on = new Date(d.updated).toLocaleDateString("en-CA");
  $("before-note").textContent = [`${d.who.alias || "somebody"}'s stats as they were ${day(d.updated)}${d.updated !== d.made ? `, first saved ${day(d.made)}` : ""}`, d.pending > 0 && `${fmt(d.pending)} of the places and records were still being worked out, so the points, records and top 10 places can be too low: press “update this backup” in a while`, guessed() && "it's from before momentum v2 was in the app, so those points are worked out from your places on maps, without the ones for stages and bonuses"].filter(Boolean).join(". ");
  $("before-facts").replaceChildren(pointsTile(), ...[
    [d.maps.length, "maps finished"], [s.stagesCompleted, "stages finished"], [s.bonusesCompleted, "bonuses finished"], [top(1), "records"], [top(10), "top 10 places"], [d.runs.length, "runs"], [s.level, "level"], [s.playtimeHours, "hours played"],
  ].filter(([n]) => n != null).map(([n, what]) => el("div", "", el("dd", "", fmt(n)), el("dt", "", what))));
  $("before-files").replaceChildren(
    button("more", "[pbs as a spreadsheet]", () => save(`surf-before-1.0-pbs-${on}.csv`, csv(["map", "tier", "seconds", "time", "rank", "of", "group", "points", "date"], d.maps.map((m) => [m.map, m.tier, m.time, clock(m.time), m.rank, m.total, m.group, worth(m), stamp(m.date)])))),
    button("more", "[every run as a spreadsheet]", () => save(`surf-before-1.0-runs-${on}.csv`, csv(["map", "track", "seconds", "time", "date"], d.runs.map(([, map, track, time, date]) => [map, track, Math.round(time * 1000) / 1000, clock(time), stamp(date)])))),
    button("more", "[open its folder]", () => say({ folder: true }).catch(none)),
    remover());
  drawMaps();
}
const remover = () => button("more", sure ? `[press again to move it to the ${bin}]` : "[delete this backup]", async () => {
  if (!sure) return (sure = true), $("before-files").lastChild.replaceWith(remover()), $("before-files").lastChild.focus();
  await does({ remove: at }, "deleting it…", `it's in the ${bin}`);
});
async function pick(name) {
  at = name;
  sure = false;
  const x = list.find((l) => l.name === name);
  $("before-one").hidden = !x;
  buttons();
  if (!x) return;
  const got = await say({ read: name }).catch((err) => ({ failed: err.message }));
  if (at !== name) return;
  for (const n of $("before-one").children) n.hidden = !!got.failed && n.id !== "before-note";
  if (got.failed) return void ($("before-note").textContent = got.failed);
  d = got;
  drawOne();
}
// a new one, and the one that's shown brought up to date
let busy = false;
function buttons() {
  const x = list.find((l) => l.name === at), mine = x && !x.damaged && x.who.id === me;
  const update = mine && button("mm-vs-go", "update this backup", () => does({ update: at }, "asking momentum mod for your stats… this can take a minute or two", "it's up to date"));
  if (update) update.title = "adds what's new since. nothing that's in it is lost, also when it's gone from momentum mod";
  const now = today(), again = list.some((l) => l.name.includes(now));
  const make = button("mm-vs-go", `make ${again ? "another" : "a"} ${short(...now.split("-"))} backup`, () => does({ make: true }, "asking momentum mod for your stats… this can take a minute or two", "saved on this computer"));
  make.title = "a new one, with your stats as they are now. the others stay as they are";
  const load = button("mm-vs-go", "load a backup", () => does({ load: true }, "pick its file…", "loaded: it's with your backups now"));
  load.title = "one from a file, like from another computer";
  $("before-do").replaceChildren(...[update, make, load].filter(Boolean));
  for (const b of $("before-do").children) b.disabled = busy || (nobody && b !== load);
  if (nobody) $("before-say").textContent = "say who you are to make one: press “my stats” on the left";
}
async function does(what, doing, done) {
  if (busy) return;
  busy = true;
  buttons();
  $("before-say").textContent = doing;
  try {
    const { made, there } = await load(what);
    $("before-say").textContent = what.load && !made ? "" : there ? "that one was with your backups already" : done;
    busy = false;
    await pick(made || (list.some((l) => l.name === at) ? at : list[0]?.name) || null);
  } catch (err) {
    $("before-say").textContent = `couldn't do that :( ${err.message}`;
  }
  busy = false;
  buttons();
}
// the newest ones, and the one that's shown. The rest with a press
let every = false;
function few() {
  const all = [...$("before-which").children], rest = every ? [] : all.filter((b, i) => i >= NEWEST && b.getAttribute("aria-pressed") !== "true");
  for (const b of all) b.hidden = rest.includes(b);
  $("before-rest").hidden = !rest.length;
  $("before-rest").textContent = `[show ${fmt(rest.length)} more]`;
}
$("before-rest").addEventListener("click", () => {
  const next = [...$("before-which").children].find((b) => b.hidden);
  every = true;
  few();
  next?.focus({ preventScroll: true });
});
async function load(what) {
  const got = await say(what);
  ({ list, me, bin } = got);
  const names = list.map((l) => [l.name, named(l)]);
  choices($("before-which"), names, got.made || (list.some((l) => l.name === at) ? at : list[0]?.name), pick);
  $("before-all").hidden = !list.length;
  $("before-count").textContent = `${fmt(list.length)} of the ${fmt(got.limit)} there can be`;
  few();
  return got;
}
choices($("before-sort"), [["rank", "best places"], ["points", "most points"], ["date", "newest"], ["map", "map"]], sort, (k) => ((sort = k), drawMaps()));
$("before-q").addEventListener("input", () => d && drawMaps());
$("before-filters").addEventListener("submit", (ev) => ev.preventDefault());
const look = () => ask("/__app/replays", {}).then((r) => ((replays = r.runs), d && drawMaps()), none);
addEventListener("app-replays", look);
grabBox($("grab"));
load().then(() => pick(list[0]?.name || null), (err) => ($("before-say").textContent = `couldn't look for them :( ${err.message}`));
look();
