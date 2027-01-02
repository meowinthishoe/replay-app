// A challenge with a friend (/surf?challenge): the week's three maps, who's ahead, and the weeks before (src/challenge.js).
import { $, ask, button, chip, choices, clock, el, many, mapLink, none, signed, stored } from "/__app/kit.js";
import { LEVELS, score, winner } from "/__app/challenge.js";

const KEY = "app-challenge", KEPT = 6, BACK = 4;
let kept = { friends: [], at: null, level: "normal" }, people = [], turn = 0;
try {
  const k = JSON.parse(stored(KEY));
  kept = { friends: (Array.isArray(k?.friends) ? k.friends : []).filter((p) => Number.isInteger(p?.id) && typeof p.name === "string").slice(0, KEPT), at: Number.isInteger(k?.at) ? k.at : null, level: LEVELS[k?.level] ? k.level : "normal" };
} catch {} // (damaged: as if there was nothing)
const save = () => {
  try {
    localStorage.setItem(KEY, JSON.stringify(kept));
  } catch {}
};
const say = (...what) => $("chal-note").replaceChildren(...what);
const all = () => [...people, ...kept.friends.filter((f) => !people.some((p) => p.id === f.id))], them = () => all().find((p) => p.id === kept.at);
// (the days as they are in utc, where a week starts and ends: the same for both players)
const on = (t) => new Date(t).toLocaleDateString("en-US", { timeZone: "UTC", month: "short", day: "numeric" }).toLowerCase();
function until(to) {
  const h = Math.max(1, Math.round((to - Date.now()) / 3600000));
  return h < 48 ? many(h, "hour") : many(Math.floor(h / 24), "day");
}
const result = (s, name) => (!s.played ? "nobody has finished one yet" : s.me === s.them ? `${s.me}–${s.them}, a tie` : s.me > s.them ? `${s.me}–${s.them}, you're ahead` : `${s.me}–${s.them}, ${name} is ahead`);
function row(r, name) {
  const w = winner(r), time = (x) => (x ? `${clock(x.time)} (${many(x.runs, "run")})` : "no run yet");
  return el("li", "lib-row", mapLink(r.map), chip(`t${r.tier}`, "dim"), el("span", `chal-time${w === "me" ? " lib-won" : ""}`, `you: ${time(r.me)}`), el("span", `chal-time${w === "them" ? " lib-lost" : ""}`, `${name}: ${time(r.them)}`),
    r.me && r.them && el("b", w === "them" ? "lib-lost" : "lib-won", signed(r.me.time - r.them.time)));
}
async function show() {
  const p = them(), { level } = kept;
  if (!p) return;
  const mine = ++turn;
  if (!$("chal").children.length) say("looking at the week's times…");
  const d = await ask("/__app/challenge", { id: p.id, level }).catch((err) => ({ failed: err.message }));
  if (mine !== turn) return;
  if (d.failed) return say(`couldn't look at the times right now :( ${d.failed} `, button("more", "[try again]", show));
  const maps = d.rows.map((r) => `${r.map} (t${r.tier})`).join(", "), copied = el("span", "lib-say"), old = el("div"), s = score(d.rows);
  copied.setAttribute("role", "status");
  say(`you against ${p.name}, ${on(d.week.from)} to ${on(d.week.to - 1)}: ${until(d.week.to)} left`);
  const earlier = button("more", `[the last ${BACK} weeks]`, async () => {
    earlier.disabled = true;
    const weeks = await Promise.all(Array.from({ length: BACK }, (_, i) => ask("/__app/challenge", { id: p.id, level, back: i + 1 }).catch(none)));
    if (mine !== turn) return;
    earlier.disabled = false;
    if (weeks.some((w) => !w)) return void old.replaceChildren(el("p", "surf-all-note", "couldn't look at all of them right now, try again in a bit"));
    earlier.hidden = true;
    const scores = weeks.map((w) => score(w.rows)), won = (f) => scores.filter((x) => x.played && f(x)).length;
    old.replaceChildren(el("p", "surf-all-note", `weeks won: you ${won((x) => x.me > x.them)}, ${p.name} ${won((x) => x.them > x.me)}`), ...weeks.map((w, i) => el("details", "", el("summary", "", `${on(w.week.from)}: ${scores[i].played ? `${scores[i].me}–${scores[i].them}${scores[i].me > scores[i].them ? ", you won" : scores[i].me < scores[i].them ? `, ${p.name} won` : ", a tie"}` : "nobody played"}`), el("ul", "lib-list", ...w.rows.map((r) => row(r, p.name))))));
  });
  $("chal").replaceChildren(el("p", "chal-score", result(s, p.name)), el("ul", "lib-list", ...d.rows.map((r) => row(r, p.name))),
    el("div", "lib-actions", button("mm-vs-go", "copy the maps for them", async () => {
      copied.textContent = await navigator.clipboard.writeText(`surf challenge until ${on(d.week.to - 1)}: ${maps}. the fastest time set this week wins each map`).then(() => "copied: send it to them", () => "couldn't copy it");
    }), button("more", "[look again]", show), earlier, copied), old);
}
function draw() {
  choices($("chal-who"), all().map((p) => [p.id, p.name]), kept.at, (id) => against(all().find((p) => p.id === id)));
  if (!them() && !turn) say(all().length ? "pick who it's against" : "the players you follow show up here. or put anyone in");
}
function against({ id, name }) {
  if (!people.some((p) => p.id === id)) kept.friends = [{ id, name }, ...kept.friends.filter((f) => f.id !== id)].slice(0, KEPT);
  kept.at = id;
  save();
  $("chal").replaceChildren();
  draw();
  show();
}
$("chal-form").addEventListener("submit", async (ev) => {
  ev.preventDefault();
  const q = $("chal-q").value.trim();
  if (!q) return $("chal-q").focus();
  const mine = ++turn;
  $("chal").replaceChildren();
  say(`looking for ${q}…`);
  const d = await ask("/__app/challenge", { find: q }).catch((err) => ({ failed: err.message }));
  if (mine !== turn) return;
  if (d.failed) return say(`couldn't find them: ${d.failed}`);
  if (d.matches) {
    say(`${many(d.matches.length, "player")} called that${d.matches.length > 11 ? ", the first 12" : ""}. which one?`);
    return $("chal").replaceChildren(el("div", "lib-actions", ...d.matches.map((m) => Object.assign(button("mm-vs-go", m.alias, () => against({ id: m.id, name: m.alias })), { title: m.about }))));
  }
  $("chal-q").value = "";
  against({ id: d.me.id, name: d.me.alias });
});
choices($("chal-level"), Object.entries(LEVELS).map(([k, tiers]) => [k, `${k}: ${tiers.map((t) => `t${t}`).join(" ")}`]), kept.level, (k) => {
  kept.level = k;
  save();
  $("chal").replaceChildren();
  show();
});
addEventListener("app-replays", () => them() && show());
people = ((await ask("/__app/following").catch(none))?.people || []).filter((p) => Number.isInteger(p.id)).map((p) => ({ id: p.id, name: p.name }));
draw();
// (somebody was looked for while the list came in: that goes on)
if (!turn) show();
