// The tier planner (/surf?tier-planner): how many maps of every tier I've finished, and what's left, the easiest first.
import { $, ask, button, choices, el, fmt, link, many, mapLink, part, stored, toList } from "/__app/kit.js";
import { ksfRecords } from "/__app/pbs.js";
import { nextTier, tiers } from "/__app/tiers.js";
import { stagesLeft } from "/surf-depth.js";

const KEY = "app-tiers-game", SHOWN = 20, MORE = 50;
const MAPS = {
  async momentum() {
    return (await ask("/api/surf?maps=1")).maps.filter((m) => m.ranked).map((m) => ({ map: m.map, tier: m.tier, done: m.done, finishers: m.finishers, about: m.stages ? many(m.stages, "stage") : "linear" }));
  },
  async ksf() {
    const d = await ksfRecords();
    if (!d) throw new Error("ksf couldn't be read, or you haven't played there yet");
    return d.maps.map((m) => {
      const left = m.stages?.length ? stagesLeft(m) : 0;
      return { map: m.map, tier: m.tier, done: !!m.time, finishers: m.fin, rating: m.rating, about: m.linear ? "linear" : left && left < m.stages.length ? `${many(left, "stage")} left` : "staged" };
    });
  },
};
let turn = 0, opened = 0; // opened: how many were, so that the last one comes first
function draw(all, game) {
  const list = tiers(all), next = nextTier(list), total = list.reduce((n, t) => n + t.total, 0), done = list.reduce((n, t) => n + t.done, 0);
  if (!total) return void ($("tiers-note").textContent = "there are no maps to show right now, try again in a bit");
  const easiest = `in every tier the easiest are first${game === "ksf" ? ", by ksf's own rating" : ": the ones most players have finished"}`;
  $("tiers-note").textContent = document.documentElement.dataset.app === "nobody" ? `${many(total, game === "ksf" ? "map" : "ranked map")}. ${easiest}. to see which you've finished, say who you are: press “my stats” on the left`
    : `${fmt(done)} of ${many(total, game === "ksf" ? "map" : "ranked map")} finished. ${next == null ? "that's all of them!" : `tier ${next} is the first with something left. ${easiest}`}`;
  $("tiers").replaceChildren(...list.map((t) => {
    const { left } = t, rows = el("ul", "lib-list two"), more = Object.assign(el("button", "more"), { type: "button", hidden: true }), title = el("h3", "tier-title", `tier ${t.tier}`, el("small", "", left.length ? `${many(left.length, "map")} left` : "you've finished every map in it"));
    const box = el("details", "tier", el("summary", "", el("b", "", `tier ${t.tier}`), el("span", "tier-many", left.length ? `${fmt(t.done)} of ${fmt(t.total)}` : `all ${fmt(t.total)} done`), el("span", "tier-bar", Object.assign(el("i"), { style: `width: ${(100 * t.done) / t.total}%` }))), title, rows, more);
    const show = () => part(rows, more, left, (m) => el("li", "lib-row", game === "ksf" ? link("lib-map", m.map, `/surf/ksf-maps?q=${encodeURIComponent(m.map)}`, `${m.map} on ksf`) : mapLink(m.map), el("span", "lib-date", `${m.about}${m.finishers == null ? "" : ` · finished by ${fmt(m.finishers)}`}${m.rating ? ` · rated ${m.rating}` : ""}`), el("span", "lib-do", toList(m.map.toLowerCase()))), SHOWN, MORE);
    // (hundreds of rows: made when it's opened)
    box.addEventListener("toggle", () => {
      if (!box.open) return;
      box.style.setProperty("--at", 100000 - ++opened);
      if (left.length && !rows.children.length) show();
    });
    box.open = t.tier === next;
    return box;
  }));
}
async function show(game) {
  const mine = ++turn;
  $("tiers").replaceChildren();
  $("tiers-note").textContent = "looking at the maps…";
  try {
    const all = await MAPS[game]();
    if (mine === turn) draw(all, game);
  } catch (err) {
    if (mine === turn) $("tiers-note").replaceChildren(`couldn't look at the maps right now :( ${err.message} `, button("more", "[try again]", () => show(game)));
  }
}
const first = stored(KEY) === "ksf" ? "ksf" : "momentum";
choices($("tiers-game"), [["momentum", "momentum mod"], ["ksf", "ksf"]], first, (k) => {
  try {
    localStorage.setItem(KEY, k);
  } catch {}
  show(k);
});
show(first);
