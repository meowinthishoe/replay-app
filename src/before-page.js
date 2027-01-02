// Before 1.0 (/surf?before-1.0): my Momentum Mod stats kept from before its leaderboards are wiped (src/before.js), making
// such a backup, bringing one up to date or loading one from a file, and the replays that go with it (src/grab-page.js).
import { csv, stamp } from "/__app/csv.js";
import { grabBox } from "/__app/grab-page.js";
import { versus } from "/__app/versus-page.js";
import { guessed as isGuessed, totalOf, worthOf } from "/__app/versus.js";
import { $, INK, ask, board, button, chip, choices, clock, day, el, fmt, many, mapLink, none, numbersOn, part, sharing, watch } from "/__app/kit.js";
import { SYS, SYS_NAMES, pickSys } from "/__app/pbs.js";

const say = (what = {}) => ask("/__app/before", what), SHOWN = 50, NEWEST = 12, nobody = document.documentElement.dataset.app === "nobody";
const SORTS = { rank: (a, b) => (a.rank ?? Infinity) - (b.rank ?? Infinity), points: (a, b) => worth(b) - worth(a), date: (a, b) => (b.date || 0) - (a.date || 0), map: (a, b) => (a.map < b.map ? -1 : 1) };
// the points system that's shown: Momentum's two, and the one that's picked in my stats when that's one of ksf's
const SYSTEMS = [...new Set([SYS, "mm", "mm2"])];
let sys = SYS;
const guessed = () => isGuessed(d, sys), worth = (m) => worthOf(m, sys), total = () => totalOf(d, sys);
// "momentum stats 2026-12-26 2.json" → "12/26 backup 2"
const short = (y, m, day) => `${Number(m)}/${Number(day)}${Number(y) === new Date().getFullYear() ? "" : `/${y}`}`;
const today = () => new Date().toLocaleDateString("en-CA");
function named(x) {
  const [, y, m, day, , n] = /(\d{4})-(\d\d)-(\d\d)( (\d+))?\.json$/.exec(x.name);
  return `${short(y, m, day)} backup${n ? ` ${n}` : ""}${!x.damaged && x.who.id !== me ? ` (${x.who.alias || "somebody else"})` : ""}`;
}
let list = [], me = null, bin = "", at = null, d = null, sort = "rank", replays = [], sure = false, other = "", vs = null; // other: which one it's compared with ("now": me right now), vs: that one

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
function pointsTile(text = "", more = "") {
  const next = SYSTEMS[(SYSTEMS.indexOf(sys) + 1) % SYSTEMS.length], n = text ? null : total();
  const b = button("mm-pts-switch", "", () => {
    sys = next;
    pickSys(sys);
    vs ? drawVs() : drawOne();
    $(vs ? "before-vs" : "before-facts").querySelector(".mm-pts-switch").focus({ preventScroll: true });
  });
  b.append(el("span", "", `${more}points`), " ", el("span", "mm-pts-sys", `${SYS_NAMES[sys]} ⇄`));
  b.title = `in ${SYS_NAMES[sys]}. tap for ${SYS_NAMES[next]}`;
  b.setAttribute("aria-label", `points in ${SYS_NAMES[sys]}. switch to ${SYS_NAMES[next]}`);
  return el("div", "before-points", el("dd", "", text ? text : n == null ? "–" : `${guessed() ? "≈ " : ""}${fmt(n)}`), el("dt", "", b));
}
// a picture of what's in it, to share
function picture() {
  const W = 1200, H = 640, on = board(W, H), { c, text, fit } = on, year = new Date(d.updated).getFullYear(), s = d.stats || {}, n = total();
  text(fit(d.who.alias ? `${d.who.alias} before 1.0` : "before 1.0", 44, 760, 800), 60, 92, 44, INK.text, 800);
  text(`${day(d.updated, false).replace(/, \d+$/, "")}, ${year}`, W - 60, 92, 32, INK.pink, 800, "right");
  const facts = [[n == null ? null : `${guessed() ? "≈" : ""}${fmt(n)}`, SYS_NAMES[sys]], [fmt(d.maps.length), "maps"], [s.stagesCompleted && fmt(s.stagesCompleted), "stages"], [fmt(d.runs.length), "runs"], [s.playtimeHours && fmt(s.playtimeHours), "hours"]].filter(([x]) => x != null && x !== 0);
  numbersOn(on, facts, 184, W);
  text("best places", 60, 288, 22, INK.muted, 600);
  const best = [...d.maps].filter((m) => m.rank != null).sort(SORTS.rank).slice(0, 7);
  best.forEach((m, i) => {
    const y = 330 + i * 37;
    text(m.rank === 1 ? "wr" : `#${fmt(m.rank)}`, 60, y, 24, INK.pink, 800);
    text(fit(m.map, 24, 520), 170, y, 24, INK.text, 700);
    text(clock(m.time), 860, y, 24, INK.text, 700, "right");
    text(fit([m.total && `of ${fmt(m.total)}`, m.tier != null && `tier ${m.tier}`].filter(Boolean).join(" · "), 20, 240, 500), 890, y, 20, INK.muted, 500);
  });
  text("ibemeowing.xyz/surf", 60, H - 26, 20, INK.faint, 500);
  return sharing(c, `surf-before-1.0-${new Date(d.updated).toLocaleDateString("en-CA")}.png`, `${d.who.alias || "somebody"} before 1.0: ${facts.map((x) => x.join(" ")).join(", ")}`);
}
const drawPicture = async () => {
  if (!$("before-picture").open) return;
  await document.fonts.load('700 26px "JetBrains Mono"').catch(none);
  $("before-picture").lastElementChild.replaceChildren(...picture());
};
// ── two of them next to each other ── the older one first
const nameOf = (name) => (name === "now" ? "right now" : `the ${named(list.find((x) => x.name === name))}`);
function drawVs() {
  const [a, b] = [[d, at], [vs, other]].sort(([x], [y]) => x.updated - y.updated);
  versus($("before-vs"), a[0], b[0], { names: [nameOf(a[1]), nameOf(b[1])], sys, switcher: pointsTile, whose: a[0].who.id !== b[0].who.id ? `they aren't the same player's: ${a[0].who.alias || "somebody"}'s and ${b[0].who.alias || "somebody"}'s` : null });
}
function withList() {
  const box = $("before-with"), mine = list.find((l) => l.name === at), fits = list.filter((l) => l.name !== at && !l.damaged);
  if (other !== "now" && !fits.some((l) => l.name === other)) other = "";
  box.replaceChildren(new Option("nothing", ""), ...(nobody || mine?.who?.id !== me ? [] : [new Option("you right now", "now")]), ...fits.map((l) => new Option(named(l), l.name)));
  box.value = other;
  if (box.value !== other) box.value = other = "";
  box.parentElement.hidden = !mine || mine.damaged || box.options.length < 2;
}
async function against() {
  const one = at, two = other;
  vs = null;
  $("before-vs").hidden = !two;
  $("before-one").hidden = !!two || !list.some((l) => l.name === at);
  if (!two) return void $("before-vs").replaceChildren();
  $("before-vs").replaceChildren(el("p", "surf-all-note", two === "now" ? "asking momentum mod for your stats… this can take a minute or two" : "reading it…"));
  const got = await say(two === "now" ? { now: true } : { read: two }).catch((err) => ({ failed: err.message }));
  if (at !== one || other !== two) return;
  if (got.failed) return void $("before-vs").replaceChildren(el("p", "surf-all-note", `couldn't compare them :( ${got.failed}`));
  vs = got;
  drawVs();
}
$("before-with").addEventListener("change", (ev) => ((other = ev.target.value), against()));
$("before-picture").addEventListener("toggle", drawPicture);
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
  drawPicture();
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
  withList();
  $("before-vs").hidden = true;
  if (!x) return;
  const got = await say({ read: name }).catch((err) => ({ failed: err.message }));
  if (at !== name) return;
  for (const n of $("before-one").children) n.hidden = !!got.failed && n.id !== "before-note";
  if (got.failed) return void ($("before-note").textContent = got.failed);
  d = got;
  drawOne();
  against();
}
// a new one, and the one that's shown brought up to date
let busy = false;
const SLOW = 90000; // ms until it says why it takes so long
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
  const slow = !what.load && setTimeout(() => ($("before-say").textContent = "still at it: momentum mod only answers so many questions a minute, and this has a few hundred. you can leave this page, it goes on"), SLOW);
  try {
    const { made, there } = await load(what).finally(() => clearTimeout(slow));
    $("before-say").textContent = (what.load || what.wait) && !made ? "" : there ? "that one was with your backups already" : done;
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
  choices($("before-auto"), [["week", "every week"], ["month", "every month"], ["off", "never"]], got.auto, (k) => say({ auto: k }).catch((err) => ($("before-say").textContent = `couldn't change that :( ${err.message}`)));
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
// (one that was started before this page was opened: it says so, and shows it once it's there)
const start = () => load().then(async ({ doing }) => {
  $("before-say").textContent = "";
  await pick(list[0]?.name || null);
  if (doing) await does({ wait: true }, `${doing.what === "auto" ? "one is being made by itself" : doing.update ? "a backup is still being updated" : "a backup is still being made"}: asking momentum mod for your stats… this can take a minute or two`, doing.update ? "it's up to date" : "saved on this computer");
}, (err) => $("before-say").replaceChildren(`couldn't look for them :( ${err.message} `, button("more", "[try again]", start)));
start();
look();
