// The map of the day (/surf?map-of-the-day): one map for everybody, another one every day (src/day.js), with its record, my
// time and their replays, and the ones of the days before.
import { dayKey, daysBefore, mapOfDay, nextDay } from "/__app/day.js";
import { $, ask, chip, day, el, fmt, link, many, mapLink, none, toList } from "/__app/kit.js";

const BEFORE = 7, date = (key) => new Date(key).toLocaleDateString("en-US", { timeZone: "UTC", weekday: "short", month: "short", day: "numeric" }).toLowerCase();
const about = (m) => [`tier ${m.tier}`, m.stages ? many(m.stages, "stage") : "linear", m.bonuses ? many(m.bonuses, "bonus", "bonuses") : ""].filter(Boolean).join(" · ");
const nobody = document.documentElement.dataset.app === "nobody";

// d: its details · null: they couldn't be looked up · undefined: still being looked up
function draw(m, d) {
  const path = encodeURIComponent(m.map.toLowerCase()), me = nobody ? null : d?.me, picture = d?.image || m.image, wr = d?.wr;
  const row = (name, ...kids) => el("li", "lib-row", el("b", "day-what", name), ...kids);
  $("day").replaceChildren(el("div", "day-map",
    picture && Object.assign(el("img"), { src: picture, alt: "", width: 320, height: 180 }),
    el("div", "", el("h3", "day-name", mapLink(m.map)), el("p", "surf-all-note", `${about(m)} · finished by ${many(d?.total ?? m.finishers, "player")}`), el("p", "app-listed", toList(m.map.toLowerCase())))),
  el("ul", "lib-list",
    d ? row("the wr", wr ? el("span", "lib-time", wr.time) : el("span", "lib-date", "nobody has one yet"), wr && el("span", "lib-date", `by ${wr.by} · ${day(wr.date, false)}`), wr?.replay && el("span", "lib-do", link("more", "[watch ▶]", `/replay/${path}_wr`))) : row("the wr", el("span", "lib-date", d === null ? "couldn't be looked up right now" : "looking it up…")),
    !nobody && d && row("you", me ? el("span", "lib-time", me.time) : el("span", "lib-date", "not finished yet: today is a good day for it"), me && chip(me.rank === 1 ? "wr" : me.rank <= 10 ? `#${me.rank}` : me.group, "", `#${fmt(me.rank)} of ${fmt(me.total)}`),
      me && el("span", "lib-date", [me.wrGap && `${me.wrGap} s behind the wr`, me.next && `${me.next.gap.toFixed(3)} s to ${me.next.label}`].filter(Boolean).join(" · ")), me?.replay && el("span", "lib-do", link("more", "[watch ▶]", `/replay/${path}`)))));
}
async function start() {
  const today = dayKey(), { maps } = await ask("/api/surf?maps=1"), m = mapOfDay(maps, today);
  if (!m) return void ($("day-note").textContent = "there's no map for today: momentum mod's list is empty right now");
  const left = Math.ceil((nextDay() - Date.now()) / 3600000);
  $("day-note").textContent = `${date(today)}, the same map for everybody with the app. the next one is there in ${left === 1 ? "less than an hour" : `${left} hours`}`;
  draw(m);
  $("day-before").replaceChildren(...daysBefore(today, BEFORE).map((k) => ({ k, m: mapOfDay(maps, k) })).filter((x) => x.m).map(({ k, m }) => el("li", "lib-row", el("span", "lib-date day-when", date(k)), mapLink(m.map), el("span", "lib-date", `t${m.tier}`), !nobody && (m.done ? chip(m.group || "finished", "lib-won") : chip("not finished", "dim")), el("span", "lib-do", link("more", "[watch the wr ▶]", `/replay/${encodeURIComponent(m.map.toLowerCase())}_wr`)))));
  const d = await ask(`/api/surf?mappage=${encodeURIComponent(m.map)}`).catch(none);
  draw(m, d || null);
}
start().catch((err) => ($("day-note").textContent = `couldn't look it up right now :( ${err.message}`));
