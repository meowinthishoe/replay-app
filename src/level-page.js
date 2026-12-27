// Your level (/surf?my-level): which kinds of maps I'm good at, what holds me back the most, and old pbs that are worse than
// what I usually get these days, on Momentum Mod or ksf. Worked out in src/level.js from my pbs.
import * as ksfSite from "/surf-ksf.js";
import { ksfTime, levelName, lookUp, oldPbs, onKsf, onMomentum, rankAt, strengths } from "/__app/level.js";
import { around, groupAt } from "/__app/both.js";
import { $, ask, button, chip, choices, clock, day, el, fmt, link, many, mapLink, none, stored, toList } from "/__app/kit.js";
import { SYS, ksfRecords } from "/__app/pbs.js";

const KEY = "app-level", SHOWN = 10, LOOKED = 40, HAIR = 0.002, KINDS_MS = 8000; // LOOKED: old pbs whose time to go for is looked up · KINDS_MS: how long the list of maps is waited for
let game = stored(KEY) === "ksf" ? "ksf" : "momentum", turn = 0, shown = SHOWN;

const got = {}, once = (k, load) => (got[k] ??= load().catch((err) => {
  delete got[k];
  throw err;
}));
const FROM = {
  async momentum() {
    const list = ask("/api/surf?maps=1").catch(none), all = await ask("/api/surf?all=1");
    if (!all.momentum?.maps) throw new Error(all.momentum?.error || "your pbs couldn't be read");
    // (it only says which kind of map each is: when it takes long, the rest is shown without)
    const maps = await Promise.race([list, new Promise((ok) => setTimeout(ok, KINDS_MS, "late"))]);
    const rows = onMomentum(all.momentum.maps, maps?.maps), old = oldPbs(rows, SYS);
    // (the time at the place I'd have at my usual level)
    const some = old.rows.filter((r) => r.id != null).slice(0, LOOKED).map((r) => ({ ...r, rank: rankAt(r.to, r.total), from: r.rank }));
    const d = { kinds: maps !== "late" && !!maps, good: strengths(rows, SYS), news: old.news, left: some.length, old: some.map((r) => ({ ...r, place: `about #${fmt(r.rank)} (${groupAt(r.rank, r.total)})`, was: `#${fmt(r.from)} (${r.label})` })) };
    if (maps === "late") {
      d.kindsLate = true;
      list.then((maps) => {
        Object.assign(d, { kindsLate: false, kinds: !!maps, ...(maps && { good: strengths(onMomentum(all.momentum.maps, maps.maps), SYS) }) });
        if (game === "momentum") drawGood(d);
      });
    }
    return d;
  },
  async ksf() {
    const d = await ksfRecords();
    if (!d) throw new Error("your ksf times couldn't be read right now");
    const rows = onKsf(d, ksfSite), old = oldPbs(rows);
    return { kinds: true, good: strengths(rows), news: old.news, old: old.rows.map((r) => ({ ...r, aim: ksfTime(r.m, r.to, ksfSite), place: r.to < 7 ? `about ${levelName(r.to)}` : "", was: r.label })) };
  },
};

// ── what I'm good at ──
const onMap = (map) => (game === "ksf" ? link("lib-map", map, `/surf?ksf-map=${encodeURIComponent(map)}`, `${map} on ksf`) : mapLink(map));
const word = (x) => (x.off == null ? "" : !x.much ? "about as good as the rest" : x.off < 0 ? "better than the rest" : "worse than the rest");
function say(g) {
  const out = [];
  if (g.weak) out.push(el("p", "level-say", "what holds you back the most: ", el("b", "", g.weak.name), g.weak.usual === g.weak.better ? `. you're a bit worse there than on your other maps` : `. you're usually ${g.weak.usual} there, and going by your other maps it'd be ${g.weak.better}`, g.weak.cost > 0 ? `. that's worth about ${many(g.weak.cost, "point")}` : ""));
  if (g.strong) out.push(el("p", "level-say", "what you're best at: ", el("b", "", g.strong.name), `, usually ${g.strong.usual}`));
  if (g.drop) out.push(el("p", "level-say", `the biggest step down is from ${g.drop.from.name} to ${g.drop.to.name}: usually ${g.drop.from.usual}, then ${g.drop.to.usual}`));
  if (!g.weak && !g.strong) out.unshift(el("p", "level-say", "no kind of map stands out: you're about as good on all of them"));
  return out;
}
function drawGood({ good: g, kinds, kindsLate }) {
  if (!g) return $("level").replaceChildren(), ($("level-note").textContent = "not enough maps to say yet: it needs a dozen pbs or so");
  $("level-note").textContent = `usually ${g.usual}, going by ${many(g.n, "map")}${game === "momentum" ? ". beta and unranked maps don't count" : ". where you are in a group is an estimate, ksf doesn't say"}${kinds ? "" : kindsLate ? ". still looking up which kind of map each is…" : ". the list of maps couldn't be read, so linear and staged maps are missing"}`;
  $("level").replaceChildren(...say(g), ...g.groups.flatMap(({ title, items }) => [el("h4", "level-title", title), el("ul", "lib-list", ...items.map((x) => el("li", "lib-row", el("span", "level-name", x.name, x.about && el("small", "", x.about)), chip(x.usual, "", "the middle one of your places there"), word(x) && el("span", x.much ? (x.off < 0 ? "lib-won" : "lib-lost") : "lib-date", word(x)), el("span", "lib-date", many(x.n, "map")))))]));
}
// ── old pbs ──
// (Momentum's: their times to go for are looked up one by one, and shown as they come)
function look(d) {
  if (!d.left || d.looking) return;
  d.looking = true;
  const show = () => {
    d.left = d.old.filter((r) => r.aim === undefined).length;
    if (game === "momentum") drawOld(d);
  };
  show();
  lookUp(d.old, async (rows) => (await ask("/__app/times", { asks: rows.map(({ id, rank }) => ({ id, rank })) })).times, { each: show }).catch(none).finally(() => ((d.looking = false), show()));
}
function drawOld(d) {
  const { old, news, left = 0, looking = false } = d;
  const list = old.filter((r) => r.aim != null && r.aim < r.secs * (1 - HAIR)), points = list.reduce((s, r) => s + r.gain, 0);
  const said = news < 10 ? "this needs at least ten pbs to go by" : !list.length ? left ? "" : "none: your old pbs are as good as what you get these days" : `${many(list.length, "map")} where your pb is over two months old and worse than what you usually get now, ${points > 0 ? `about ${many(points, "point")} in all, ` : ""}the most points first. the times are a guess from your ${many(news, "newest pb")}, on maps of the same tier or close to it`;
  const rest = !left ? [] : looking ? [`looking up the times to go for on momentum: ${old.length - left} of ${old.length} so far…`] : [`${many(left, "time")} to go for ${left === 1 ? "isn't" : "aren't"} looked up yet, momentum is busy right now `, button("more", "[look again]", () => look(d))];
  $("old-note").replaceChildren(...(said ? [said, ...(rest.length ? [". "] : [])] : []), ...rest);
  $("old").replaceChildren(...list.slice(0, shown).map((r) => el("li", "lib-row", onMap(r.map), chip(`t${r.tier}`, "dim"), r.gain > 0 ? chip(`≈ +${fmt(r.gain)}`, "lib-won", "points") : chip("no new points", "dim"),
    el("span", "", `around ${around(r.aim)}`), el("span", "lib-date", [r.place, `your pb is ${clock(r.secs)}, ${r.was}, from ${day(r.date, false)}`].filter(Boolean).join(" · ")), el("span", "lib-do", toList(r.map.toLowerCase())))));
  $("old-more").hidden = list.length <= shown;
  $("old-more").textContent = `[show more · ${fmt(list.length - shown)} left]`;
}
async function draw() {
  const mine = ++turn, on = game;
  try {
    localStorage.setItem(KEY, on);
  } catch {}
  const nobody = document.documentElement.dataset.app === "nobody";
  $("level-note").textContent = nobody ? "say who you are first: press “my stats” on the left" : "looking at your pbs…";
  $("old-note").textContent = "";
  if (nobody) return;
  try {
    const d = await once(on, FROM[on]);
    if (mine !== turn) return;
    drawGood(d);
    drawOld(d);
    if (on === "momentum") look(d);
  } catch (err) {
    if (mine === turn) $("level-note").replaceChildren(`couldn't look at your pbs :( ${err.message} `, button("more", "[try again]", draw));
  }
}
$("old-more").addEventListener("click", async () => ((shown += 25), drawOld(await once(game, FROM[game]))));
choices($("level-game"), [["momentum", "momentum mod"], ["ksf", "ksf"]], game, (k) => {
  game = k;
  shown = SHOWN;
  for (const id of ["level", "old"]) $(id).replaceChildren();
  $("old-more").hidden = true;
  draw();
});
draw();
