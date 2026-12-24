// Places at risk (/surf?at-risk): my top 10 places, the ones where somebody is closest behind me first (src/ahead.js).
import { $, ask, button, chip, choices, clock, day, el, link, many, mapLink, toList } from "/__app/kit.js";

const NAMES = { momentum: "momentum mod", ksf: "ksf" }, SHOWN = 30, CLOSE = 0.005, NEW = 14 * 86400000;
let game = "momentum", turn = 0, shown = SHOWN, d = null;
const share = (r) => (r.behind ? (r.behind.time - r.time) / r.time : Infinity);

function row(r) {
  const b = r.behind, gap = b && b.time - r.time, at = encodeURIComponent(r.map.toLowerCase());
  const theirs = !b ? null : game === "ksf" ? b.file && `/replay/ksf/${at}/${encodeURIComponent(b.file)}` : b.id != null && `/replay/${at}?user=${b.id}`;
  return el("li", "lib-row", el("b", "risk-place", r.rank === 1 ? "wr" : `#${r.rank}`), game === "ksf" ? link("lib-map", r.map, `/surf/ksf-maps?q=${at}`, `${r.map} on ksf`) : mapLink(r.map), r.tier != null && chip(`t${r.tier}`, "dim"), el("span", "lib-time", clock(r.time)),
    b ? el("b", share(r) <= CLOSE ? "lib-lost" : "", gap < 0.0005 ? "tied" : `${gap.toFixed(3)} s`) : "",
    el("span", "lib-date", b ? `${b.name} is behind you with ${clock(b.time)}${b.date ? `, since ${day(b.date, false)}` : ""}` : r.past ? "ksf only shows the top 10, so not who's 11th" : "nobody is behind you"),
    b?.date && Date.now() - b.date < NEW && chip("new", "lib-lost", "they set it in the last two weeks"),
    el("span", "lib-do", theirs && link("more", "[watch theirs ▶]", theirs), toList(r.map.toLowerCase())));
}
function draw() {
  const { rows, failed, pending } = d, close = rows.filter((r) => share(r) <= CLOSE).length;
  $("risk-note").textContent = !rows.length ? (failed ? "the leaderboards couldn't be read right now, try again in a bit" : `no top 10 places on ${NAMES[game]} yet. once you have one, this shows who's right behind you`)
    : `${many(rows.length, "place")} in the top 10 on ${NAMES[game]}. ${close ? `on ${close} of them somebody is within half a percent of your time` : "nobody is within half a percent of your time"}. the closest are first, for how long the map is${failed ? `. ${many(failed, "map")} couldn't be read` : ""}. looked ${day(d.at)}`;
  if (pending) $("risk-note").append(". your ranks are still being worked out, so there can be more: look again later");
  $("risk").replaceChildren(...rows.slice(0, shown).map(row));
  $("risk-more").hidden = rows.length <= shown;
}
async function look(again = false) {
  const mine = ++turn, on = game;
  $("risk-again").hidden = true;
  if (!again) $("risk").replaceChildren();
  $("risk-more").hidden = true;
  $("risk-note").textContent = `looking at who's behind you on ${NAMES[on]}…`;
  try {
    const got = await ask("/__app/risk", { game: on, again });
    if (mine !== turn) return;
    d = got;
    draw();
  } catch (err) {
    if (mine !== turn) return;
    $("risk-note").textContent = `couldn't look :( ${err.message}`;
  }
  $("risk-again").hidden = false;
}
choices($("risk-game"), [["momentum", NAMES.momentum], ["ksf", NAMES.ksf]], game, (k) => {
  game = k;
  shown = SHOWN;
  look();
});
$("risk-more").addEventListener("click", () => ((shown += SHOWN), draw()));
$("risk-again").addEventListener("click", () => look(true));
look();
