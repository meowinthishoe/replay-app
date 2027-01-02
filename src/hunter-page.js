// The bonus hunter (/surf?bonus-hunter): stages and bonuses to finish for momentum v2 points (src/hunter.js).
import { $, ask, chip, choices, el, fmt, many, mapLink, part, toList } from "/__app/kit.js";
import { ORDERS, prey } from "/__app/hunter.js";

const SHOWN = 30, SOON = 4000, AGAIN = 60000; // (ms. AGAIN: the longest it waits after one that failed)
const pick = { kind: "all", sort: "value", tier: Infinity, q: "" };
let rows = [], left = 0, maps = 0;

const row = (x) => {
  const said = el("span", "lib-say");
  said.setAttribute("role", "status");
  return el("li", "lib-row", mapLink(x.map), el("b", "", `${x.kind} ${x.n}`), chip(`t${x.tier}`, "dim", x.kind === "stage" ? "the map's tier" : "the bonus's own tier"), el("span", "lib-won", `≈ +${fmt(x.points)}`),
    el("span", "lib-date", `${x.total ? `finished by ${fmt(x.total)}` : "nobody has finished it yet"} · about #${fmt(x.rank)} for you`), said, el("span", "lib-do", toList(x.map.toLowerCase(), (t) => (said.textContent = t))));
};
function draw() {
  const list = rows.filter((x) => (pick.kind === "all" || x.kind === pick.kind) && x.tier <= pick.tier && x.map.toLowerCase().includes(pick.q)).sort(ORDERS[pick.sort]), sum = list.reduce((t, x) => t + x.points, 0);
  const of = (kind, more) => { const n = list.filter((x) => x.kind === kind).length; return n && many(n, kind, more); };
  $("hunt-note").textContent = [
    list.length ? `${[of("bonus", "bonuses"), of("stage")].filter(Boolean).join(" and ")} left, for about ${fmt(sum)} points in all. they're guesses, from how you usually place on maps of that tier${pick.sort === "value" ? ". best value: the points against how hard it is, going by its tier and how many of the map's finishers have done it" : ""}`
      : rows.length ? "nothing like that is left" : maps ? "you have every stage and ranked bonus of the maps you've finished!" : left ? "" : "finish a ranked map first: its bonuses and stages show up here then",
    left && `still looking at ${many(left, "more map")}…`,
  ].filter(Boolean).join(". ");
  part($("hunt"), $("hunt-more"), list, row, SHOWN, 100);
}
let last = "", wait = SOON;
async function look() {
  const d = await ask("/__app/tracks");
  rows = prey(d.maps, new Set(d.done), d.levels);
  [left, maps] = [d.left, d.maps.length];
  const now = `${rows.length} ${left} ${maps}`;
  if (now !== last) draw(); // (else the list stays where it is)
  last = now;
  wait = SOON;
  if (left) setTimeout(go, SOON);
}
// (no answer: what's there stays, and it asks again by itself, a bit later each time)
const go = () => look().catch((err) => {
  $("hunt-note").textContent = `couldn't look at ${rows.length ? "the rest of your maps" : "your maps"} right now :( ${err.message}. it tries again by itself`;
  last = "";
  setTimeout(go, wait);
  wait = Math.min(AGAIN, wait * 2);
});
choices($("hunt-kind"), [["all", "both"], ["bonus", "bonuses"], ["stage", "stages"]], pick.kind, (k) => ((pick.kind = k), draw()));
choices($("hunt-sort"), [["value", "best value"], ["points", "most points"], ["easy", "easiest"]], pick.sort, (k) => ((pick.sort = k), draw()));
$("hunt-tier").append(new Option("any tier", "Infinity"), ...[1, 2, 3, 4, 5, 6, 7].map((t) => new Option(`tier ${t}`, t)));
$("hunt-tier").addEventListener("change", (ev) => ((pick.tier = Number(ev.target.value)), draw()));
$("hunt-q").addEventListener("input", (ev) => ((pick.q = ev.target.value.trim().toLowerCase()), draw()));
$("hunt-filters").addEventListener("submit", (ev) => ev.preventDefault());
go();
