// The tier planner (/surf?tier-planner): how many maps of every tier I've finished, and what's left, the easiest first.
import { $, ask, button, choices, el, fmt, link, many, mapLink, stored, toList } from "/__app/kit.js";
import { ksfRecords } from "/__app/pbs.js";
import { nextTier, tiers } from "/__app/tiers.js";
import { stagesLeft } from "/surf-depth.js";

const KEY = "app-tiers-game", SHOWN = 15;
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
let turn = 0;
function draw(all, game) {
  const list = tiers(all), next = nextTier(list), total = list.reduce((n, t) => n + t.total, 0), done = list.reduce((n, t) => n + t.done, 0);
  if (!total) return void ($("tiers-note").textContent = "there are no maps to show right now, try again in a bit");
  const easiest = `in every tier the easiest are first${game === "ksf" ? ", by ksf's own rating" : ": the ones most players have finished"}`;
  $("tiers-note").textContent = document.documentElement.dataset.app === "nobody" ? `${many(total, game === "ksf" ? "map" : "ranked map")}. ${easiest}. to see which you've finished, say who you are: press “my stats” on the left`
    : `${fmt(done)} of ${many(total, game === "ksf" ? "map" : "ranked map")} finished. ${next == null ? "that's all of them!" : `tier ${next} is the first with something left. ${easiest}`}`;
  $("tiers").replaceChildren(...list.map((t) => {
    const rows = el("ul", "lib-list"), more = el("button", "more", ""), box = el("details", "tier", el("summary", "", el("b", "", `tier ${t.tier}`), el("span", "tier-bar", Object.assign(el("i"), { style: `width: ${(100 * t.done) / t.total}%` })), el("span", "", t.left.length ? `${fmt(t.done)} of ${fmt(t.total)}, ${fmt(t.left.length)} left` : `all ${fmt(t.total)} done`)), rows, more);
    let shown = 0;
    const show = (n) => {
      rows.append(...t.left.slice(shown, shown + n).map((m) => el("li", "lib-row", game === "ksf" ? link("lib-map", m.map, `/surf/ksf-maps?q=${encodeURIComponent(m.map)}`, `${m.map} on ksf`) : mapLink(m.map), el("span", "lib-date", `${m.about}${m.finishers == null ? "" : ` · finished by ${fmt(m.finishers)}`}${m.rating ? ` · rated ${m.rating}` : ""}`), el("span", "lib-do", toList(m.map.toLowerCase())))));
      shown += n;
      more.hidden = shown >= t.left.length;
      more.textContent = `[${fmt(Math.max(0, t.left.length - shown))} more]`;
    };
    more.type = "button";
    more.hidden = true;
    more.addEventListener("click", () => show(50));
    // (hundreds of rows: made when it's opened)
    box.addEventListener("toggle", () => box.open && !shown && show(SHOWN));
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
