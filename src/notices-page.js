// The notifications there were (/surf?notifications), with the ones that were kept back (src/notices.js).
import { $, ask, button, chip, choices, day, el, fmt, link, many, part, stored } from "/__app/kit.js";

const SHOWN = 50, MORE = 50, KEPT = "app-notices";
// what they're about, in the order they're in by kind. The third: other kinds that are among these
const KINDS = [
  ["beat", "beat your time"], ["people", "pbs of who you follow", ["beat"]], ["pbs", "your pbs"], ["runs", "your runs", ["pbs"]], ["maps", "new maps"], ["records", "records on maps you watch"],
  ["places", "places you lost"], ["goals", "goals"], ["friends", "who got on ksf"], ["servers", "ksf servers"], ["ports", "maps you ported"], ["streak", "days in a row"], ["other", "other"],
];
const ORDER = new Map(KINDS.map(([k], i) => [k, i]));
const SORTS = [["new", "newest"], ["old", "oldest"], ["kind", "by kind"]];
const fresh = new Set(); // (when the ones came that were new since this page is open: another one doesn't make them old)
const [kind, sort] = (stored(KEPT) || "").split(" ");
const pick = { kind: ORDER.has(kind) ? kind : "all", sort: SORTS.some(([k]) => k === sort) ? sort : "new" };
let all = [], keeps = 200;

const of = (k) => (k === "all" ? all : all.filter((n) => n.kind === k || KINDS[ORDER.get(k)][2]?.includes(n.kind)));
const row = (n) => el("li", `lib-row notice${fresh.has(n.at) ? " on" : ""}`, el("span", "notice-what", n.open ? link("lib-map", n.title, n.open) : el("b", "", n.title), n.body && el("small", "", n.body)), n.quiet && chip("kept back", "dim", "it came in quiet hours, or while a game was open"), el("span", "lib-date", day(n.at)));
// most: how many rows there are at first
function rows(most = SHOWN) {
  const list = [...of(pick.kind)]; // (the newest first, as they're kept)
  if (pick.sort === "old") list.reverse();
  if (pick.sort === "kind") list.sort((a, b) => ORDER.get(a.kind) - ORDER.get(b.kind));
  const news = all.filter((n) => fresh.has(n.at)).length;
  $("notices-note").textContent = all.length ? `${news ? `${many(news, "new one")} since you last looked here. ` : ""}the last ${fmt(keeps)} are kept. how many, which ones you get, and quiet hours, are in the settings` : "nothing yet: every notification you get is kept here, also the ones that came in quiet hours";
  part($("notices"), $("notices-more"), list, row, most, MORE);
}
const picked = (what) => {
  Object.assign(pick, what);
  try {
    localStorage.setItem(KEPT, `${pick.kind} ${pick.sort}`);
  } catch {}
  rows();
};
let drawn = "";
function draw(d) {
  all = d.list.map((n) => (ORDER.has(n.kind) ? n : { ...n, kind: "other" }));
  keeps = d.keeps;
  for (const n of all) if (n.isNew) fresh.add(n.at);
  // (only the kinds there are: the one that was picked can be gone)
  if (pick.kind !== "all" && !of(pick.kind).length) pick.kind = "all";
  const kinds = [["all", `all ${fmt(all.length)}`], ...KINDS.filter(([k]) => of(k).length).map(([k, name]) => [k, `${name} ${fmt(of(k).length)}`])], now = JSON.stringify([kinds, pick.kind]);
  if (now !== drawn) {
    // (the keyboard stays where it was)
    const box = $("notices-kind"), at = [...box.children].indexOf(document.activeElement);
    choices(box, kinds, pick.kind, (k) => picked({ kind: k }));
    if (at >= 0) box.children[Math.min(at, box.children.length - 1)].focus({ preventScroll: true });
  }
  drawn = now;
  $("notices-filters").hidden = !all.length;
  // (as many as there were on the page, when another one comes)
  rows(Math.max(SHOWN, $("notices").children.length));
  $("notices-clear").hidden = !all.length;
}
const look = (what) => ask("/__app/notices", what).then(draw, (err) => $("notices-note").replaceChildren(`couldn't read them :( ${err.message} `, button("more", "[try again]", () => look(what))));
choices($("notices-sort"), SORTS, pick.sort, (k) => picked({ sort: k }));
$("notices-clear").addEventListener("click", () => look({ clear: true }));
addEventListener("app-notices", () => look());
look();
