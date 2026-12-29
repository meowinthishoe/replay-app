// The map of the day (/surf?map-of-the-day): one map for everybody, another one every day (src/day.js), with its record, my
// time and their replays, and the ones of the days before.
import { dayKey, daysBefore, mapOfDay, nextDay } from "/__app/day.js";
import { $, ask, button, chip, day, el, fmt, link, many, mapLink, none, toList } from "/__app/kit.js";

const BEFORE = 7, date = (key) => new Date(key).toLocaleDateString("en-US", { timeZone: "UTC", weekday: "short", month: "short", day: "numeric" }).toLowerCase();
const about = (m) => [`tier ${m.tier}`, m.stages ? many(m.stages, "stage") : "linear", m.bonuses ? many(m.bonuses, "bonus", "bonuses") : ""].filter(Boolean).join(" · ");
const nobody = document.documentElement.dataset.app === "nobody";

// d: its details · null: they couldn't be looked up · undefined: still being looked up
function draw(m, d) {
  const path = encodeURIComponent(m.map.toLowerCase()), picture = d?.image || m.image, wr = d?.wr;
  const row = (name, ...kids) => el("li", "lib-row", el("b", "day-what", name), ...kids);
  $("day").replaceChildren(el("div", "day-map",
    picture && Object.assign(el("img"), { src: picture, alt: "", width: 320, height: 180, onerror: (ev) => ev.target.remove() }),
    el("div", "", el("h3", "day-name", mapLink(m.map)), el("p", "surf-all-note", `${about(m)} · finished by ${many(d?.total ?? m.finishers, "player")}`), el("p", "app-listed", toList(m.map.toLowerCase())))),
  el("ul", "lib-list",
    d ? row("the wr", wr ? el("span", "lib-time", wr.time) : el("span", "lib-date", "nobody has one yet"), wr && el("span", "lib-date", `by ${wr.by} · ${day(wr.date, false)}`), wr?.replay && el("span", "lib-do", link("more", "[watch ▶]", `/replay/${path}_wr`))) : row("the wr", el("span", "lib-date", d === null ? "couldn't be looked up right now" : "looking it up…")),
    !nobody && row("you", ...mine(m, d))));
}
// my time there (whether I've finished it is known before that is)
function mine(m, d) {
  const me = d?.me, text = (t) => el("span", "lib-date", t);
  if (d === undefined) return [text("looking it up…")];
  if (!me) return [text(m.done && d === null ? "you've finished it" : "not finished yet: today is a good day for it")];
  return [el("span", "lib-time", me.time), me.rank && chip(me.rank === 1 ? "wr" : me.group && me.rank > 10 ? me.group : `#${fmt(me.rank)}`, "", `#${fmt(me.rank)} of ${fmt(me.total)}`),
    text([me.wrGap && `${me.wrGap} s behind the wr`, me.next && `${me.next.gap.toFixed(3)} s to ${me.next.label}`].filter(Boolean).join(" · ")), me.replay && el("span", "lib-do", link("more", "[watch ▶]", `/replay/${encodeURIComponent(m.map.toLowerCase())}`))];
}

let on = null, zone = "UTC", nth = 0; // the day that's shown, and where it starts (the settings) · which time it's being drawn
function sayDay() {
  const left = Math.ceil((nextDay(Date.now(), zone) - Date.now()) / 3600000);
  const text = `${date(on)}, the same map that day for everybody with the app. the next one is there in ${left <= 1 ? "less than an hour" : `${left} hours`}`;
  if ($("day-note").textContent !== text) $("day-note").textContent = text;
}
async function show() {
  // (another time zone or another pick can come while this one is still being looked up: then that one is drawn, not this)
  const mine = ++nth, [{ maps }, now] = await Promise.all([ask("/api/surf?maps=1"), ask("/__app/day")]), { rules } = now;
  if (mine !== nth) return;
  zone = now.zone;
  const today = dayKey(Date.now(), zone), m = mapOfDay(maps, today, rules);
  if (!m) return void ($("day-note").textContent = "there's no map for today: momentum mod's list is empty right now");
  on = today;
  sayDay();
  draw(m);
  $("day-before").replaceChildren(...daysBefore(today, BEFORE).map((k) => ({ k, m: mapOfDay(maps, k, rules) })).filter((x) => x.m).map(({ k, m }) => el("li", "lib-row", el("span", "lib-date day-when", date(k)), mapLink(m.map), el("span", "lib-date", `t${m.tier}`), !nobody && (m.done ? chip(m.group || "finished", "lib-won") : chip("not finished", "dim")), el("span", "lib-do", link("more", "[watch the wr ▶]", `/replay/${encodeURIComponent(m.map.toLowerCase())}_wr`, `watch the wr on ${m.map}`)))));
  const d = await ask(`/api/surf?mappage=${encodeURIComponent(m.map)}`).catch(none);
  if (mine === nth) draw(m, d || null);
}
const start = () => show().catch((err) => $("day-note").replaceChildren(`couldn't look it up right now :( ${err.message}`, button("more", "[try again]", () => {
  $("day-note").textContent = "looking it up…";
  start();
})));
start();
// (left open: the hours go down, and the next day has another map)
const again = () => on && document.visibilityState === "visible" && (on === dayKey(Date.now(), zone) ? sayDay() : start());
setInterval(again, 60000);
document.addEventListener("visibilitychange", again);
addEventListener("app-day", start); // (another time zone was picked)
