// ksf's servers right now (/surf?ksf-servers): what each is playing, for how long, who's on, whether I've finished it.
import { $, ask, chip, choices, el, link, many } from "/__app/kit.js";
import { ksfRecords } from "/__app/pbs.js";

const { app } = document.documentElement.dataset, EVERY = 60000, LOCKED = /top\s*\d+|expert|veteran/i;
let list = [], friends = [], at = 0, mine = null, show = "all";
const left = (s) => (s.left == null ? null : s.left - (Date.now() - at) / 1000);
const timer = (secs) => (secs <= 0 ? "changing map" : secs < 60 ? "under a minute left" : `${Math.floor(secs / 60)} min left`);
const done = (s) => mine?.get(s.map);
function draw() {
  const rows = list.filter((s) => show === "all" || !done(s)).sort((a, b) => (b.players ?? 0) - (a.players ?? 0) || a.name.localeCompare(b.name));
  $("servers-note").textContent = `${many(list.length, "server")}, ${many(list.reduce((n, s) => n + (s.players || 0), 0), "player")} on. looks again every minute${show === "all" ? "" : `. ${rows.length} on a map you haven't finished`}`;
  const had = document.activeElement?.dataset?.at;
  $("servers").replaceChildren(...rows.map((s) => {
    const t = left(s), rec = done(s), join = link("mm-vs-go", "join", `steam://connect/${s.address}`, `opens the game and joins ${s.name}`);
    join.target = "_blank";
    join.dataset.at = s.address;
    join.setAttribute("aria-label", `join ${s.name}`);
    const here = friends.filter((f) => f.address === s.address);
    return el("li", "lib-row", el("span", "srv-name", s.name, el("small", "", [s.players != null && many(s.players, "player"), t != null && timer(t), LOCKED.test(s.name) && "high ranks only"].filter(Boolean).join(" · "))), link("lib-map", s.map, `/surf/ksf-maps?q=${encodeURIComponent(s.map)}`, `${s.map} on ksf`), s.tier != null && chip(`t${s.tier}`, "dim"), chip(s.kind, "dim"),
      mine && (rec ? chip(`finished: ${rec.time}`, "lib-won", rec.label || "") : chip("not finished", "dim")),
      here.length > 0 && chip(`★ ${here.map((f) => f.who).join(", ")}`, "srv-friends", `you follow ${here.length > 1 ? "them" : "this player"}`), el("span", "lib-do", join));
  }));
  if (had) $("servers").querySelector(`[data-at="${had}"]`)?.focus();
}
async function look() {
  try {
    ({ servers: list, friends, at } = await ask("/__app/servers"));
    draw();
    if (!list.length) $("servers-note").textContent = "ksf doesn't say which servers it has right now";
  } catch (err) {
    if (!list.length) $("servers-note").textContent = `ksf didn't answer :( ${err.message}`;
  }
}
await look();
setInterval(() => document.visibilityState === "visible" && look(), EVERY);
setInterval(() => list.length && document.visibilityState === "visible" && draw(), 15000);
document.addEventListener("visibilitychange", () => document.visibilityState === "visible" && Date.now() - at > EVERY && look());
if (app !== "nobody") {
  const d = await ksfRecords();
  if (d) {
    mine = new Map(d.maps.filter((m) => m.time).map((m) => [m.map.toLowerCase(), m]));
    choices($("servers-show"), [["all", "all"], ["new", "maps i haven't finished"]], show, (k) => ((show = k), draw()));
    if (list.length) draw();
  }
}
