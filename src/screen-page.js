// The second screen (/surf?second-screen): the last run, what it lost and what's next, big, updated by itself. Or ksf: the
// map of the server I'm on with my times there, and my new pbs (src/ksf-now.js: ksf doesn't keep other runs). In its own
// window, or in OBS from this computer (src/overlay.js), so it has nothing to press.
import { groupEnd, groupEnds } from "/surf-ksf.js";
import { clock } from "/__app/clock.js";
import { targets } from "/__app/level.js";

const box = document.getElementById("screen"), EVERY = 3000;
const el = (tag, className = "", ...kids) => {
  const n = document.createElement(tag);
  if (className) n.className = className;
  n.append(...kids.filter((k) => k != null && k !== false));
  return n;
};
const signed = (v) => `${v > 0 ? "+" : v < 0 ? "−" : "±"}${Math.abs(v).toFixed(3)}`;
const trackName = (t) => (t === "main" ? "" : ` ${t[0] === "s" ? "stage" : "bonus"} ${t.slice(1)}`);
const many = (n, what) => `${n} ${what}${n === 1 ? "" : "s"}`;
if (location.hostname === "127.0.0.1" || location.hostname === "localhost") document.documentElement.classList.add("obs");

const vs = (v, text) => v != null && el("span", v <= 0 ? "won" : "lost", signed(v), el("small", "", ` ${text}`));
const quiet = (text) => el("p", "quiet", text);
// (a long map name is cut, not the stage after it)
const what = (map, part) => el("span", "what", el("span", "", map), part && el("span", "", part));
const row = (r) => el("li", "", what(r.map, trackName(r.track)), el("b", "", clock(r.time)));

// the next times to go for on this map. mine: { secs, label }, or null: not finished yet
function goFor(game, reach, mine) {
  const all = reach ? targets(game, reach, mine, { groupEnd, groupEnds }) : [];
  if (!all.length) return null;
  return el("ul", "next", ...all.map((t) => el("li", "", el("span", "", t.name, el("small", "", t.about ? " at about " : " at "), clock(t.at)), el("b", "", t.gap == null ? "" : `${t.gap.toFixed(3)} to go`))));
}

// ── ksf ──
const away = (k) => (!k ? "ksf goes by your steam account: say who you are in the app first" : k.error ? (/played on ksf/.test(k.error) ? "no times of yours on ksf yet" : "ksf isn't answering right now, trying again in a bit") : !k.ready ? "looking up your times on ksf…" : null);
function drawKsf(k, parts, list, reach, shows) {
  const { on, last, session: s, stats } = k || {}, say = away(k);
  if (on && shows("run")) {
    const { pb } = on;
    parts.push(el("section", "",
      el("h1", "", on.map, on.tier != null && el("small", "", ` t${on.tier}`)),
      quiet([`on ksf ${on.server}`, on.players != null && many(on.players, "player"), on.left != null && `${on.left || "under 1"} min left`].filter(Boolean).join(" · ")),
      !on.known ? quiet(say) : pb ? el("p", "time", clock(pb.time)) : el("p", "tag", "not finished yet"),
      pb && el("p", "vs", el("span", "", pb.label || "", el("small", "", " your pb")), pb.vsWr > 0 && vs(pb.vsWr, "wr")),
      on.known && goFor("ksf", reach, pb && { secs: pb.time, label: pb.label }),
      on.worst && el("p", "worst", `furthest from the wr on${trackName(on.worst.track)}: `, el("b", "lost", signed(on.worst.vsWr))),
      (on.stages || on.bonuses || pb?.runs) && quiet([on.stages && `${on.stages[0]} of ${many(on.stages[1], "stage")}`, on.bonuses && `${on.bonuses[0]} of ${on.bonuses[1]} bonus${on.bonuses[1] === 1 ? "" : "es"}`].filter(Boolean).join(" and ") + (on.stages || on.bonuses ? " done" : "") + (pb?.runs ? `${on.stages || on.bonuses ? " · " : ""}finished ${pb.runs === 1 ? "once" : `${pb.runs} times`}` : ""))));
  }
  // (not on a server: my newest time is what's big)
  if (last && (!on || last.fresh) && shows("run")) {
    parts.push(el("section", "",
      el("h2", "", last.fresh ? "new pb on ksf" : `your newest pb on ksf, ${new Date(last.date).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" }).toLowerCase()}`),
      el("h1", "", last.map, el("small", "", trackName(last.track))),
      el("p", on ? "time less" : "time", clock(last.time)),
      el("p", "vs", last.label && el("span", "tag", last.label), vs(last.vsPb, "old pb"), last.vsWr > 0 && vs(last.vsWr, "wr"))));
  }
  if (!on && (say || !last) && shows("run")) parts.push(el("section", "", quiet(say || "no times of yours on ksf yet")));
  if (s && shows("session")) list(`this session: ${[s.pbs && many(s.pbs, "map pb"), s.parts && `${s.parts} on stages and bonuses`].filter(Boolean).join(", ")}`, s.bests.map(row));
  if (stats?.points != null && shows("points")) parts.push(el("section", "", quiet(`${stats.points.toLocaleString("en-US")} points${stats.rank ? ` · #${stats.rank.toLocaleString("en-US")}` : ""} on ksf`)));
}

function draw(d) {
  const { last, session, tonight, practice } = d, parts = [], shows = (what) => !d.look?.hide.includes(what);
  if (d.look) dress(d.look);
  if (!shows("next")) d.reach = null;
  const list = (title, rows, always = false) => (rows.length || always) && parts.push(el("section", "", el("h2", "", title), el("ul", "", ...rows)));
  if (d.game === "ksf") drawKsf(d.ksf, parts, list, d.reach, shows);
  else if (!shows("run"));
  else if (!last) parts.push(el("section", "", quiet("your runs show up here as you finish them. the game has to save a replay of them. on a ksf server, your times there do")));
  else {
    parts.push(el("section", "",
      el("h1", "", last.map, el("small", "", trackName(last.track))),
      el("p", "time", clock(last.time)),
      el("p", "vs", (last.isWr || last.isPb) && el("span", "tag", last.isWr ? "the wr!" : "new pb"), vs(last.vsPb, last.isPb ? "old pb" : "pb"), vs(last.vsWr, "wr")),
      // (against my pb, which this run can be)
      last.pb != null && goFor("momentum", d.reach, { secs: last.pb }),
      last.worst && el("p", "worst", `most lost ${/^to /.test(last.worst.label) ? `on the way ${last.worst.label}` : `in ${last.worst.label}`}: `, el("b", "lost", signed(last.worst.lost)), ` vs ${last.worst.vs}`),
      last.best != null && last.best < last.time - 5e-4 && el("p", "quiet", `your best parts add up to ${clock(last.best)}`)));
  }
  // (right under the map. They're mine: not on a stream)
  if (d.note && !inObs) parts.splice(1, 0, el("section", "", el("h2", "", "your notes on it"), el("p", "note", d.note)));
  if (session && shows("session")) list(`this session: ${many(session.runs, "run")} on ${many(session.maps, "map")}${session.bestsN ? `, ${many(session.bestsN, "new best")}` : ""}`, session.bests.map(row), true);
  if (shows("tonight")) list("tonight", tonight.map((x) => el("li", x.done ? "done" : "", el("span", "", x.map), el("span", "", x.done ? "done" : "to go"))));
  if (shows("practice")) list("to practice", practice.map((x) => el("li", "", what(x.map, `, ${x.label}`), el("span", "", `under ${clock(x.goal)}`))));
  box.replaceChildren(...parts);
  fit();
}
// a bit smaller when it doesn't all fit: down to three quarters, or 11px. (In OBS there's no scrolling, so the rest is cut off)
const LEAST = 0.75, SMALLEST = 11;
function fit() {
  const { style } = document.documentElement, set = (v) => style.setProperty("--fit", v), over = () => box.getBoundingClientRect().bottom > innerHeight;
  set(1);
  if (!over()) return;
  let low = Math.min(1, Math.max(LEAST, SMALLEST / parseFloat(getComputedStyle(document.documentElement).fontSize))), high = 1;
  for (let i = 0; i < 5; i++) {
    const mid = (low + high) / 2;
    set(mid);
    if (over()) high = mid;
    else low = mid;
  }
  set(low);
}
addEventListener("resize", fit);
document.fonts.ready.then(fit);
// how it looks in OBS (src/obs.js), from the settings
function dress(look) {
  const { style } = document.documentElement;
  for (const [k, v] of Object.entries({ "--pink": look.accent, "--text": look.text, "--size": look.size / 100, "--back": look.back, "--solid": `${look.solid}%` })) style.setProperty(k, v);
}
let was = "", timer = 0;
const inObs = document.documentElement.classList.contains("obs");
async function look() {
  clearTimeout(timer);
  // (hidden with its keys: nothing is asked for until it's back. OBS knows best itself)
  if (document.hidden && !document.documentElement.classList.contains("obs")) return;
  try {
    const { at, ...d } = await (await fetch("/__app/screen")).json(), now = JSON.stringify(d);
    // (only what's changed is drawn: it's read out, and OBS would flicker)
    if (d.error) throw new Error(d.error);
    if (now !== was) draw(d), (was = now);
  } catch {
    // (what's there stays: it was right a moment ago)
    if (!was) box.replaceChildren(el("section", "", quiet("the app isn't answering, trying again…")));
  }
  clearTimeout(timer);
  timer = setTimeout(look, EVERY);
}
document.addEventListener("visibilitychange", look);
look();
