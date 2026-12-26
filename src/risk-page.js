// Places at risk (/surf?at-risk): my top 10 places, the ones where somebody is closest behind me first (src/ahead.js), and
// the groups I'm about to drop out of.
import { groupAt, ksfPoints, pointsAt } from "/__app/both.js";
import { $, ask, chip, choices, clock, day, el, fmt, link, many, mapLink, stored, toList } from "/__app/kit.js";
import { SYS, ksfRecords } from "/__app/pbs.js";
import { secsOf } from "/surf-depth.js";
import { groupEnds } from "/surf-ksf.js";

const NAMES = { momentum: "momentum mod", ksf: "ksf" }, KEY = "app-risk-game", SHOWN = 30, CLOSE = 0.005, NEW = 14 * 86400000;
const GROUPS = 15, NEAR = { momentum: 0.05, ksf: 0.01 }; // close to the end of a group: places left for my rank, or off my time
let game = stored(KEY) === "ksf" ? "ksf" : "momentum", turn = 0, shown = SHOWN, groupsShown = GROUPS, d = null;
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
// ── groups ── momentum: src/worker.js atRisk · ksf doesn't say where they end, so there it's how far my time is from about there
const below = (g) => (g === "g6" ? "no group" : `g${Number(g[1]) + 1}`);
const onKsf = (all) => all.flatMap((m) => {
  const g = /^g([1-5])$/.exec(m.label || "")?.[1], secs = secsOf(m.time), end = g && groupEnds(m, secs, m.label)?.[g - 1];
  return end ? [{ map: m.map, tier: m.tier, time: secs, group: m.label, end, off: Math.max(0, end - secs) / secs, loss: ksfPoints(m.label) - ksfPoints(below(m.label)) }] : [];
}).sort((a, b) => a.off - b.off);
const onMomentum = (all) => all.map((r) => ({ ...r, group: groupAt(r.rank, r.total), off: r.room / r.rank, loss: pointsAt(r.rank, r.total, SYS, r) - pointsAt(r.end + 1, r.total, SYS, r) }));
function groupRow(r) {
  const at = encodeURIComponent(r.map.toLowerCase()), ksf = game === "ksf", edge = r.end - r.time;
  return el("li", "lib-row", el("b", "risk-place", r.group), ksf ? link("lib-map", r.map, `/surf/ksf-maps?q=${at}`, `${r.map} on ksf`) : mapLink(r.map), r.tier != null && chip(`t${r.tier}`, "dim"), el("span", "lib-time", clock(r.time)),
    el("b", r.off <= NEAR[game] ? "lib-lost" : "", ksf ? (edge < 0.05 ? "right at the end of it" : `≈ ${edge.toFixed(1)} s left`) : r.room ? `${many(r.room, "place")} left` : "the last place in it"),
    el("span", "lib-date", ksf ? `then it's ${below(r.group)}` : `you're #${fmt(r.rank)}, ${below(r.group)} from #${fmt(r.end + 1)} on`), r.loss > 0 && chip(`−${many(r.loss, "point")}`, "dim", `what dropping to ${below(r.group)} costs`), el("span", "lib-do", toList(r.map.toLowerCase())));
}
function drawGroups(rows) {
  const close = rows.filter((r) => r.off <= NEAR[game]).length;
  $("groups-note").textContent = !rows.length ? `no maps in a group on ${NAMES[game]} yet` : game === "ksf"
    ? `ksf doesn't say where its groups end, so this is an estimate: how much slower you could be and still be in it, for how long the map is. ${close ? `on ${many(close, "map")} it's within 1%` : "none of them is within 1%"}`
    : `how many people can still pass you before you drop a group, the closest first for how high you are. ${close ? `${many(close, "map")} could go soon` : "none of them is close"}${d.pending ? ". your ranks are still being worked out, so there can be more" : ""}`;
  $("groups").replaceChildren(...rows.slice(0, groupsShown).map(groupRow));
  $("groups-more").hidden = rows.length <= groupsShown;
  $("groups-more").onclick = () => ((groupsShown += 30), drawGroups(rows));
}
async function groups(mine) {
  const all = game === "ksf" ? (await ksfRecords())?.maps : d.groups;
  if (mine !== turn) return;
  if (all) return drawGroups(game === "ksf" ? onKsf(all) : onMomentum(all));
  $("groups-note").textContent = "your groups couldn't be read right now, try again in a bit";
}
async function look(again = false) {
  const mine = ++turn, on = game;
  $("risk-again").hidden = true;
  if (!again) for (const id of ["risk", "groups"]) $(id).replaceChildren();
  $("groups-more").hidden = true;
  $("groups-note").textContent = "";
  $("risk-more").hidden = true;
  if (document.documentElement.dataset.app === "nobody") return void ($("risk-note").textContent = "say who you are first: press “my stats” on the left");
  $("risk-note").textContent = `looking at who's behind you on ${NAMES[on]}…`;
  // (ksf's groups are in my times there: they don't wait for everybody's top 10)
  if (on === "ksf") groups(mine);
  try {
    const got = await ask("/__app/risk", { game: on, again });
    if (mine !== turn) return;
    d = got;
    draw();
    if (on === "momentum") groups(mine);
  } catch (err) {
    if (mine !== turn) return;
    $("risk-note").textContent = `couldn't look :( ${err.message}`;
    if (on === "momentum") $("groups-note").textContent = "your groups couldn't be read right now, try again in a bit";
  }
  $("risk-again").hidden = false;
}
choices($("risk-game"), [["momentum", NAMES.momentum], ["ksf", NAMES.ksf]], game, (k) => {
  game = k;
  try {
    localStorage.setItem(KEY, k);
  } catch {}
  shown = SHOWN;
  groupsShown = GROUPS;
  look();
});
$("risk-more").addEventListener("click", () => ((shown += SHOWN), draw()));
$("risk-again").addEventListener("click", () => look(true));
look();
