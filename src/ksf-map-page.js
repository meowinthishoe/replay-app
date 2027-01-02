// One map on ksf (/surf?ksf-map=surf_x): what a press on a ksf map opens, so nobody has to leave the app for it. My time there
// and on Momentum Mod, the group times, the top 10 with their replays, and Surfport for a map Momentum doesn't have.
import { around, placesThere } from "/__app/both.js";
import { $, ask, button, chip, clock, day, el, fmt, link, many, mapLink, none, toList } from "/__app/kit.js";
import { momentumMaps, nameThere, portLink, portable } from "/__app/ksf-maps-page.js";
import { ksfRecords } from "/__app/pbs.js";
import { groupEnd, groupEnds } from "/surf-ksf.js";
import { secsOf } from "/surf-depth.js";

const map = (new URLSearchParams(location.search).get("ksf-map") || "").toLowerCase(), { app } = document.documentElement.dataset, okay = /^[\w.-]{1,64}$/.test(map);
const row = (name, ...kids) => el("li", "lib-row", el("b", "km-group", name), ...kids);

// b: ?ksf-board= · m: the map in ?ksf-maps=all, or undefined
function about(b, m) {
  const stages = b.linear === false ? b.parts : 0;
  $("km-about").replaceChildren(...[b.tier != null && chip(`t${b.tier}`, "dim"), chip(b.linear ? "linear" : stages ? many(stages, "stage") : "staged", "dim"), m?.bonuses > 0 && chip(many(m.bonuses, "bonus", "bonuses"), "dim"), b.finishers != null && chip(`${fmt(b.finishers)} finished`, "dim"), m?.added > 0 && chip(`added ${day(m.added, false)}`, "dim")].filter(Boolean));
}
function top(b) {
  $("km-top").replaceChildren(...b.rows.slice(0, 10).map((r) => el("li", "lib-row", el("b", "risk-place", r.rank === 1 ? "wr" : `#${r.rank}`), link("lib-map", r.player || "somebody", `/surf?ksf=player&ksf-stats=${encodeURIComponent(r.steam || r.player)}`, `${r.player || "somebody"}'s stats on ksf`), el("span", "lib-time", clock(r.time)),
    el("span", "lib-date", [r.rank > 1 && `+${(r.time - b.rows[0].time).toFixed(3)}`, r.date && day(r.date, false)].filter(Boolean).join(" · ")), el("span", "lib-do", r.file && link("more", "[watch ▶]", `/replay/ksf/${encodeURIComponent(map)}/${encodeURIComponent(r.file)}`, `watch ${r.player || "this"}'s run`)))));
  if (!b.rows.length) $("km-top").replaceChildren(el("li", "surf-none", "nobody has finished it yet"));
}
// k: { wr, r10, fin } · mine: my time there in seconds, and what ksf says it is
function groups(k, mine = null, label = "") {
  const ends = groupEnds(k, mine, label) || [], here = label === "rank 1" ? "wr" : /^rank/.test(label) ? "top 10" : label;
  const all = [["wr", k.wr && clock(k.wr)], ["top 10", k.r10 && clock(k.r10)], ...ends.map((t, i) => [`g${i + 1}`, `≈${around(t)}`]), ends.length && ["g6", `over ${around(ends.at(-1))}`]].filter((x) => x && x[1]);
  $("km-groups").replaceChildren(...all.map(([name, at]) => row(name, el("span", "lib-time", at), name === here && chip(`you: ${clock(mine)}`, "lib-won"))));
  $("km-about-times").hidden = !ends.length;
  if (!all.length) $("km-groups").replaceChildren(el("li", "surf-none", "too few have finished it"));
}
// m: the map in my ksf records, or undefined · there: my time on Momentum with the place it would get here (placesThere), or undefined
function mine(m, there) {
  const secs = secsOf(m?.time), stages = m?.stages || [], bonus = m?.bonus || [];
  $("km-mine").replaceChildren(el("p", "km-chips", m && (secs != null ? chip(`finished: ${m.time}${m.label ? ` (${m.label === "rank 1" ? "wr" : m.label})` : ""}`, "lib-won") : chip("not finished", "dim")),
    there && chip(`momentum: ${clock(there.secs)}${there.place ? ` → ${there.place}` : ""}`, "", "your time on momentum mod, and about what it would be here"),
    stages.length > 0 && chip(`stages: ${stages.filter(Boolean).length} of ${stages.length}`, "dim"), bonus.length > 0 && chip(`bonuses: ${bonus.filter((b) => b[2]).length} of ${bonus.length}`, "dim")));
}

async function show() {
  if (!okay) return void ($("km-note").textContent = "that isn't a map's name");
  $("km-name").textContent = document.title = map;
  const list = ask("/api/surf?ksf-maps=all").catch(none), records = app === "nobody" ? null : ksfRecords(), both = app === "nobody" ? null : ask("/__app/both", { game: "ksf" }).catch(none);
  const web = Object.assign(link("more", "[on ksf.surf ↗]", `https://ksf.surf/maps/${encodeURIComponent(map)}#web`, "its page on ksf.surf, in the browser"), { target: "_blank" });
  $("km-do").replaceChildren(toList(map), web);
  Promise.all([momentumMaps(), portable()]).then(([on, can]) => {
    const name = on && nameThere(on, map);
    if (name) {
      $("km-do").prepend(Object.assign(mapLink(name), { className: "more", textContent: "[its momentum page]" }));
      $("km-do").append(Object.assign(link("more", "[on momentum-mod.org ↗]", `https://dashboard.momentum-mod.org/maps/${encodeURIComponent(name)}`, "its page on momentum mod's website, in the browser"), { target: "_blank" }));
    }
    else if (can?.(map)) $("km-do").prepend(Object.assign(portLink(map), { className: "mm-vs-go" }));
  });
  // (ksf.surf's own page comes without its times now and then, mostly for a map nobody looked at in a while: it has them the
  // next time, or a minute later. After three times it's said, and it goes on by itself for a bit)
  let b, failed;
  for (const [n, wait] of [0, 1500, 4000, 8000, 15000, 25000].entries()) {
    if (wait) await new Promise((r) => setTimeout(r, wait));
    b = await ask(`/api/surf?ksf-board=${encodeURIComponent(map)}`).catch((err) => void (failed = err));
    if (b) break;
    if (n === 2) $("km-note").replaceChildren(`couldn't load its times from ksf right now :( ${failed.message} `, button("more", "[try again]", () => location.reload()));
  }
  if (!b) return;
  const known = { wr: b.rows[0]?.time ?? null, r10: b.rows[9]?.time ?? null, fin: b.finishers };
  $("km-note").textContent = "on ksf";
  $("km").hidden = false;
  about(b);
  top(b);
  groups(known);
  const pic = $("km-picture");
  pic.onload = () => (pic.hidden = false);
  pic.src = `https://ksf.surf/images/${encodeURIComponent(map)}.jpg`;
  // (the rest as it comes: none of it holds up what ksf said)
  list.then((d) => about(b, d?.maps?.find((m) => m.map.toLowerCase() === map)));
  const d = await records, m = d?.maps.find((x) => x.map.toLowerCase() === map);
  if (!m) return;
  mine(m);
  if (secsOf(m.time) != null) groups({ ...known, wr: m.wr ?? known.wr, r10: m.r10 ?? known.r10, fin: m.fin ?? known.fin }, secsOf(m.time), m.label || "");
  const rows = (await both)?.rows, there = rows && placesThere(rows, d, { groupEnd, groupEnds }).find((x) => x.map.toLowerCase() === map);
  if (there) mine(m, there);
}
show();
