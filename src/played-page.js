// Time played (/surf?time-played): by week or month, and by map, from the runs I finished (src/hours.js), next to what the
// two games say themselves.
import { byMap, over, pieces, sum } from "/__app/hours.js";
import { $, ask, button, choices, el, fmt, many, mapLink, none } from "/__app/kit.js";
import { long } from "/__app/session.js";

const DAY = 86400000, SHOWN = 20, WHEN = [["all", "all of it", Infinity], ["month", "last 30 days", 30 * DAY], ["week", "last 7 days", 7 * DAY]];
const text = (ms) => (ms > 0 ? long(ms) : "–");
// a row of a list: name, a bar for how much it is of the most, and the time
const bar = (name, ms, most, more = "") => el("li", "", el("span", "bar-name", name), el("span", "bar", Object.assign(el("i"), { style: `width: ${most ? (100 * ms) / most : 0}%` })), el("b", "", text(ms)), el("small", "", more));

let list = [], by = "week", when = "all", shown = SHOWN;
function drawOver() {
  const all = over(list, by, 12), most = Math.max(...all.map((x) => x.ms));
  const name = (from) => (by === "month" ? new Date(from).toLocaleDateString("en-US", { month: "short", year: "numeric" }) : `${new Date(from).toLocaleDateString("en-US", { month: "short", day: "numeric" })} on`).toLowerCase();
  $("played-over").replaceChildren(...all.reverse().map((x, i) => bar(i ? name(x.from) : `this ${by}`, x.ms, most, x.days ? many(x.days, "day") : "")));
}
function drawMaps() {
  const from = Date.now() - WHEN.find(([k]) => k === when)[2], maps = byMap(list.filter((p) => p.to >= from));
  $("played-maps").replaceChildren(...maps.slice(0, shown).map((m) => bar(m.map ? mapLink(m.map) : "maps that aren't on momentum any more", m.ms, maps[0].ms)));
  if (!maps.length) $("played-maps").replaceChildren(el("li", "bars-none", "nothing in that time"));
  $("played-more").hidden = maps.length <= shown;
}
async function start() {
  const stats = ask("/api/surf").catch(none), d = await ask("/__app/year");
  list = pieces(d.runs);
  if (!list.length) return void ($("played-note").textContent = "nothing yet: runs you finish count from now on");
  const mine = await stats, said = [mine?.momentum?.stats?.playtimeHours > 0 && `momentum mod says ${many(mine.momentum.stats.playtimeHours, "hour")}`, mine?.ksf?.stats?.playtime && `ksf says ${mine.ksf.stats.playtime}`].filter(Boolean);
  $("played-note").textContent = `the runs you finished on momentum mod, added up${d.all ? "" : " (only the ones the game saved here: its own list couldn't be read right now)"}. runs you didn't finish aren't kept anywhere, so it's less than you've really played${said.length ? `: ${said.join(", ")} in all` : ""}`;
  const now = Date.now(), lately = (days) => sum(list.filter((p) => p.to >= now - days * DAY));
  $("played-facts").replaceChildren(...[[lately(7), "last 7 days"], [lately(30), "last 30 days"], [sum(list), "in all"]].map(([ms, what]) => el("div", "", el("dd", "", text(ms)), el("dt", "", what))), el("div", "", el("dd", "", fmt(byMap(list).length)), el("dt", "", "maps")));
  $("played").hidden = false;
  choices($("played-by"), [["week", "weeks"], ["month", "months"]], by, (k) => ((by = k), drawOver()));
  choices($("played-when"), WHEN, when, (k) => ((when = k), (shown = SHOWN), drawMaps()));
  drawOver();
  drawMaps();
}
$("played-more").addEventListener("click", () => ((shown += 50), drawMaps()));
const go = () => start().catch((err) => $("played-note").replaceChildren(`couldn't add it up right now :( ${err.message} `, button("more", "[try again]", go)));
go();
