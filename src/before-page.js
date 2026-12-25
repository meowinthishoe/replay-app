// Before 1.0 (/surf?before-1.0): my Momentum Mod stats kept from before its leaderboards are wiped (src/before.js), making
// such a backup or bringing one up to date, and the replays that go with it (src/grab-page.js).
import { csv, stamp } from "/__app/csv.js";
import { grabBox } from "/__app/grab-page.js";
import { $, ask, button, chip, choices, clock, day, el, fmt, many, mapLink, none, part, watch } from "/__app/kit.js";
import { SYS, SYS_NAME } from "/__app/pbs.js";

const say = (what = {}) => ask("/__app/before", what), SHOWN = 50, nobody = document.documentElement.dataset.app === "nobody";
const SORTS = { rank: (a, b) => (a.rank ?? Infinity) - (b.rank ?? Infinity), points: (a, b) => worth(b) - worth(a), date: (a, b) => (b.date || 0) - (a.date || 0), map: (a, b) => (a.map < b.map ? -1 : 1) };
const worth = (m) => m.points?.[SYS] ?? 0;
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
function drawOne() {
  const s = d.stats || {}, top = (n) => d.maps.filter((m) => m.rank >= 1 && m.rank <= n).length, on = new Date(d.updated).toLocaleDateString("en-CA");
  $("before-note").textContent = [`${d.who.alias || "somebody"}'s stats as they were ${day(d.updated)}${d.updated !== d.made ? `, first saved ${day(d.made)}` : ""}`, d.pending > 0 && `${fmt(d.pending)} of the places and records were still being worked out, so the points, records and top 10 places can be too low: press “update this backup” in a while`].filter(Boolean).join(". ");
  $("before-facts").replaceChildren(...[
    [d.points[SYS]?.total, `points (${SYS_NAME})`], [d.maps.length, "maps finished"], [s.stagesCompleted, "stages finished"], [s.bonusesCompleted, "bonuses finished"], [top(1), "records"], [top(10), "top 10 places"], [d.runs.length, "runs"], [s.level, "level"], [s.playtimeHours, "hours played"],
  ].filter(([n]) => n != null).map(([n, what]) => el("div", "", el("dd", "", fmt(n)), el("dt", "", what))));
  $("before-files").replaceChildren(
    button("more", "[pbs as a spreadsheet]", () => save(`surf-before-1.0-pbs-${on}.csv`, csv(["map", "tier", "seconds", "time", "rank", "of", "group", "points", "date"], d.maps.map((m) => [m.map, m.tier, m.time, clock(m.time), m.rank, m.total, m.group, m.points?.[SYS], stamp(m.date)])))),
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
  for (const n of $("before-one").children) n.hidden = !!got.failed && !["before-which", "before-note"].includes(n.id);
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
  const make = button("mm-vs-go", list.length ? "make a new one" : "back up my stats", () => does({ make: true }, "asking momentum mod for your stats… this can take a minute or two", "saved on this computer"));
  $("before-do").replaceChildren(...[update, make].filter(Boolean));
  for (const b of $("before-do").children) b.disabled = busy || nobody;
  if (nobody) $("before-say").textContent = "say who you are to make one: press “my stats” on the left";
}
async function does(what, doing, done) {
  if (busy) return;
  busy = true;
  buttons();
  $("before-say").textContent = doing;
  try {
    const { made } = await load(what);
    $("before-say").textContent = done;
    busy = false;
    await pick(made || list[0]?.name || null);
  } catch (err) {
    $("before-say").textContent = `couldn't do that :( ${err.message}`;
  }
  busy = false;
  buttons();
}
async function load(what) {
  const got = await say(what);
  ({ list, me, bin } = got);
  const names = list.map((l) => [l.name, l.name.replace(/^momentum stats |\.json$/g, "")]);
  choices($("before-which"), names, got.made || (list.some((l) => l.name === at) ? at : list[0]?.name), pick);
  $("before-which").hidden = list.length < 2;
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
