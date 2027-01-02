// ksf's servers right now (/surf?ksf-servers): what each is playing, for how long, who's on, whether I've finished it,
// and my time on Momentum Mod with the group it would get there. One it doesn't have
// can be ported from here. Under them: the maps I've only finished on Momentum Mod.
import { placesThere } from "/__app/both.js";
import { $, ask, chip, choices, clock, el, ksfLink, link, many, none, part, toList } from "/__app/kit.js";
import { portLink, portable } from "/__app/ksf-maps-page.js";
import { ksfRecords } from "/__app/pbs.js";
import { groupEnd, groupEnds } from "/surf-ksf.js";

const { app } = document.documentElement.dataset, EVERY = 60000, SHOWN = 15, LOCKED = /top\s*\d+|expert|veteran/i;
let list = [], friends = [], at = 0, mine = null, momentum = null, todo = [], can = null, drawn = null, show = "all", failed = false;
const left = (s) => (s.left == null ? null : s.left - (Date.now() - at) / 1000);
const timer = (secs) => (secs <= 0 ? "changing map" : secs < 60 ? "under a minute left" : `${Math.floor(secs / 60)} min left`);
const done = (s) => mine?.get(s.map);
const say = (text) => $("servers-note").textContent !== text && ($("servers-note").textContent = text);
const onMomentum = (x) => chip(`momentum: ${clock(x.secs)}${x.place ? ` → ${x.place}` : ""}`, "srv-momentum", !x.place ? "your time on momentum mod. too little is known about this map on ksf to say which group it would be"
  : `your time on momentum mod would be ${x.place} on ksf${/g\d/.test(x.place) ? " (estimated: ksf doesn't say where its groups end)" : ""}`);
const joinLink = (s) => Object.assign(link("mm-vs-go", "join", `steam://connect/${s.address}`, `opens the game and joins ${s.name}`), { target: "_blank", ariaLabel: `join ${s.name}` });
// what I've finished on Momentum Mod and not here, the ones a server is playing right now first
function drawTodo() {
  if (!momentum) return;
  const on = new Map([...list].sort((a, b) => (a.players ?? 0) - (b.players ?? 0)).map((s) => [s.map, s])), at = (x) => on.get(x.map.toLowerCase());
  const rows = [...todo.filter(at), ...todo.filter((x) => !at(x))], now = JSON.stringify(rows.map((x) => [x.map, at(x)?.address]));
  // (only when a server changed its map, and not while somebody is on something in it)
  if (now === drawn || $("todo").contains(document.activeElement)) return;
  drawn = now;
  $("todo-part").hidden = false;
  const n = todo.filter(at).length;
  $("todo-note").textContent = todo.length ? `${many(todo.length, "map")}, with your time on momentum mod and about the group it would get on ksf.${n ? ` ${n} ${n === 1 ? "is" : "are"} on a server right now` : ""}` : "none: every map you've finished on momentum mod that ksf has, you've finished on ksf too";
  part($("todo"), $("todo-more"), rows, (x) => {
    const s = at(x);
    return el("li", "lib-row", ksfLink(x.map), x.tier != null && chip(`t${x.tier}`, "dim"), onMomentum(x), s && chip(`on now: ${s.name}`, "lib-won"), el("span", "lib-do", toList(x.map.toLowerCase()), s && joinLink(s)));
  }, Math.max(SHOWN, $("todo").children.length));
}
function draw() {
  const rows = list.filter((s) => show === "all" || !done(s)).sort((a, b) => (b.players ?? 0) - (a.players ?? 0) || a.name.localeCompare(b.name));
  say(`${many(list.length, "server")}, ${many(list.reduce((n, s) => n + (s.players || 0), 0), "player")} on. ${failed ? `ksf doesn't answer right now, so this is from ${many(Math.max(1, Math.round((Date.now() - at) / 60000)), "minute")} ago` : "looks again every minute"}${show === "all" ? "" : rows.length ? `. ${rows.length} on a map you haven't finished` : ". you've finished every map that's on right now"}`);
  const had = $("servers").contains(document.activeElement) ? document.activeElement.dataset.at : null;
  $("servers").replaceChildren(...rows.map((s) => {
    const t = left(s), rec = done(s), there = momentum?.get(s.map), join = joinLink(s), map = ksfLink(s.map);
    join.dataset.at = s.address;
    map.dataset.at = `${s.address} map`;
    const here = friends.filter((f) => f.address === s.address);
    // (two columns: what doesn't fit goes on under the map, not under the server's name)
    return el("li", "lib-row", el("span", "srv-name", s.name, el("small", "", [s.players != null && many(s.players, "player"), t != null && timer(t), LOCKED.test(s.name) && "high ranks only"].filter(Boolean).join(" · "))),
      el("div", "srv-what", el("div", "", map, s.tier != null && chip(`t${s.tier}`, "dim"), chip(s.kind, "dim")),
        (mine || here.length > 0 || can?.(s.map)) && el("div", "", mine && (rec ? chip(`finished: ${rec.time}`, "lib-won", rec.label || "") : chip("not finished", "dim")),
          there && onMomentum(there), can?.(s.map) && portLink(s.map), here.length > 0 && chip(`★ ${here.map((f) => f.who).join(", ")}`, "srv-friends", `you follow ${here.length > 1 ? "them" : "this player"}`))), el("span", "lib-do", join));
  }));
  if (had) $("servers").querySelector(`[data-at="${had}"]`)?.focus();
  drawTodo();
}
async function look() {
  try {
    ({ servers: list, friends, at } = await ask("/__app/servers"));
    failed = false;
    draw();
    if (!list.length) say("ksf doesn't say which servers it has right now. looks again every minute");
  } catch (err) {
    failed = true;
    if (list.length) draw();
    else say(`ksf didn't answer :( ${err.message}. looks again every minute`);
  }
}
look();
setInterval(() => document.visibilityState === "visible" && (look(), times()), EVERY);
setInterval(() => list.length && document.visibilityState === "visible" && draw(), 15000);
portable().then((f) => ((can = f), f && list.length && draw()));
document.addEventListener("visibilitychange", () => document.visibilityState === "visible" && Date.now() - at > EVERY && look());
// my times on both: looked at again while the page is open (a map can be finished meanwhile), or sooner when they couldn't be read
const AGAIN = 300000;
let both = null, next = 0, tries = 0, reading = false;
async function times() {
  if (app === "nobody" || reading || Date.now() < next) return;
  reading = true;
  both ??= ask("/__app/both", { game: "ksf" }).catch(none);
  const d = await ksfRecords();
  if (d) {
    if (!mine) choices($("servers-show"), [["all", "all"], ["new", "maps i haven't finished"]], show, (k) => ((show = k), draw()));
    mine = new Map(d.maps.filter((m) => m.time).map((m) => [m.map.toLowerCase(), m]));
    if (list.length) draw();
  }
  // (my Momentum times can take longer: what ksf says doesn't wait for them)
  const b = await both;
  if (d && b?.rows) {
    const all = placesThere(b.rows, d, { groupEnd, groupEnds });
    momentum = new Map(all.map((x) => [x.map.toLowerCase(), x]));
    todo = all.filter((x) => !x.done);
    if (list.length) draw();
    else drawTodo();
  }
  both = null;
  tries = d && b?.rows ? 0 : tries + 1;
  next = Date.now() + (tries ? Math.min(AGAIN, 50000 * 2 ** (tries - 1)) : AGAIN);
  reading = false;
}
times();
