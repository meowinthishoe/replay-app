// Since last time (/surf?since): what happened while the app was away (src/since.js). Each part is asked for on its own,
// so the quick ones don't wait for my places on every map.
import { $, ask, button, chip, day, el, fmt, link, many, mapLink, part } from "/__app/kit.js";

const NAMES = { momentum: "momentum mod", ksf: "ksf" };
const say = (what) => ask("/__app/since", { part: what });
const onMap = (game, map) => (game === "ksf" ? link("lib-map", map, `/surf?ksf-map=${encodeURIComponent(map)}`, `${map} on ksf`) : mapLink(map));
const MOST = { places: 12, people: 5, maps: 5, goals: 5 }, shown = {}; // rows before "show more" · what each part shows now
// note: what's said above the list, or [text, a link or button after it] · list: its rows
const quiet = (id, note, ...list) => {
  $(`${id}-note`).replaceChildren(...[note].flat().flatMap((x, i) => (i ? [" ", x] : [x])));
  // (a part that's looked at again and is the same stays as it is, unfolded or not)
  const now = list.map((n) => n.outerHTML).join("");
  if (shown[id] === now) return;
  shown[id] = now;
  if ($(`${id}-more`)) part($(id), $(`${id}-more`), list, (n) => n, MOST[id]);
  else $(id).replaceChildren(...list);
};

const AGAIN = 5000, TIMES = 5; // my places on a game are still being looked up: asked for again, that often
async function places(times = TIMES) {
  const d = await say("places");
  drawPlaces(d);
  if (!d.late) return;
  // (what's there is shown meanwhile)
  const note = $("places-note");
  if (!times) return void note.append(". the rest is taking too long right now ", button("more", "[try again]", () => go("places")));
  note.append(d.games.length ? ". still looking up the rest…" : "");
  await new Promise((ok) => setTimeout(ok, AGAIN));
  return places(times - 1);
}
function drawPlaces(d) {
  if (!d.games.length && d.late) return quiet("places", "your places are taking a while to look up");
  if (!d.games.length) return quiet("places", d.failed ? "couldn't look at your places right now, try again in a bit" : "your places are written down now: the next time you're here, this says which ones you lost");
  const lost = d.games.flatMap((g) => g.lost.map((l) => ({ ...l, game: g.game }))), more = d.games.reduce((n, g) => n + g.more, 0);
  const passed = d.games.filter((g) => g.places > 0).map((g) => `passed ${many(g.places, "time")} on ${many(g.maps, "map")} (${NAMES[g.game]})`).join(", ");
  quiet("places", `${lost.length ? "a better place, a group or the record that's gone" : "no record, top 10 place or group lost"}${passed ? `. you were ${passed}` : ""}. compared with ${day(d.from)}`,
    ...lost.map((l) => el("li", "lib-row", onMap(l.game, l.map), chip(l.before), el("span", "lib-date", "→"), chip(l.now, "dim lib-lost"), el("span", "lib-date", NAMES[l.game]))), ...(more ? [el("li", "lib-row lib-date", `and ${many(more, "more map")}`)] : []));
}

const following = (text) => link("more", text, "/surf?following");
function drawPeople(d) {
  if (!d.follows) return quiet("people", ["you don't follow anyone yet", following("[follow someone]")]);
  if (!d.pbs.length) return quiet("people", d.checking ? "looking…" : d.at == null ? "from now on, new pbs of the players you follow are here" : "no new pbs of the players you follow");
  const all = d.pbs.length + d.more;
  quiet("people", [`${many(all, "new pb")}${d.beaten ? `, ${all === 1 ? "and it beats" : d.beaten === 1 ? "one of them beats" : `${d.beaten} of them beat`} your time` : ""}`, following(d.more ? `[${d.more} more under following]` : "[following]")],
    ...d.pbs.map((r) => el("li", "lib-row", el("span", "since-who", r.name), onMap(r.game, r.map), el("span", "lib-time", r.time), r.rank === 1 ? chip("wr") : r.rank ? chip(`#${fmt(r.rank)}`, "dim") : r.group && chip(r.group, "dim"),
      r.diff > 0 && el("span", "lib-lost", `${r.diff.toFixed(3)} s faster than you`), el("span", "lib-date", `${NAMES[r.game]} · ${day(r.date)}`))));
}
const people = async () => {
  const d = await say("people");
  $("since-when").textContent = d.at == null ? "this fills up from now on: what happens while you're away is here the next time you open the app" : `you were last here ${day(d.at)}`;
  drawPeople(d);
};

async function maps() {
  const { maps: list } = await say("maps");
  quiet("maps", list.length ? "nobody has been at these for long, so it's a good time for a high place" : "no new maps on momentum mod",
    ...list.map((m) => el("li", "lib-row", mapLink(m.map), m.tier && chip(`t${m.tier}`), el("span", "lib-date", [m.stages ? many(m.stages, "stage") : "linear", !m.ranked && "unranked"].filter(Boolean).join(" · ")))));
}

async function goals() {
  const d = await say("goals");
  quiet("goals", d.goals.length ? "the closest first" : d.any ? "none left to do, or they couldn't be looked at right now" : ["you have no goals yet", link("more", "[set one under your stats]", "/surf")],
    ...d.goals.map((g) => el("li", "lib-row", g.map ? link("lib-map", g.text, `/surf/map/${encodeURIComponent(g.map)}`) : el("span", "lib-map", g.text), g.left && el("span", "lib-date", g.left))));
}

const PARTS = { places, people, maps, goals };
// (my places can take a minute, the first time: an empty part looks broken)
const go = (id) => {
  $(`${id}-note`).textContent = "looking…";
  return PARTS[id]().catch((err) => quiet(id, [`couldn't look right now :( ${err.message}`, button("more", "[try again]", () => go(id))]));
};
for (const id of Object.keys(PARTS)) go(id);
addEventListener("app-following", () => people().catch(() => {}));
