// The second screen (/surf?second-screen): the last run, what it lost and what's next, big, updated by itself. In its own
// window, or in OBS from this computer (src/overlay.js), so it has nothing to press.
const box = document.getElementById("screen"), EVERY = 3000;
const el = (tag, className = "", ...kids) => {
  const n = document.createElement(tag);
  if (className) n.className = className;
  n.append(...kids.filter((k) => k != null && k !== false));
  return n;
};
const clock = (t) => `${t >= 60 ? `${Math.floor(t / 60)}:` : ""}${(t % 60).toFixed(3).padStart(t >= 60 ? 6 : 1, "0")}`;
const signed = (v) => `${v > 0 ? "+" : v < 0 ? "−" : "±"}${Math.abs(v).toFixed(3)}`;
const trackName = (t) => (t === "main" ? "" : ` ${t[0] === "s" ? "stage" : "bonus"} ${t.slice(1)}`);
const many = (n, what) => `${n} ${what}${n === 1 ? "" : "s"}`;
if (location.hostname === "127.0.0.1" || location.hostname === "localhost") document.documentElement.classList.add("obs");

function draw(d) {
  const { last, session, tonight, practice } = d, parts = [];
  const vs = (v, text) => v != null && el("span", v <= 0 ? "won" : "lost", signed(v), el("small", "", ` ${text}`));
  if (!last) parts.push(el("p", "quiet", "your runs show up here as you finish them. the game has to save a replay of them"));
  else {
    parts.push(el("section", "",
      el("h1", "", last.map, el("small", "", trackName(last.track))),
      el("p", "time", clock(last.time)),
      (last.isWr || last.isPb) && el("p", "tag", last.isWr ? "the wr!" : "new pb"),
      el("p", "vs", vs(last.vsPb, last.isPb ? "old pb" : "pb"), vs(last.vsWr, "wr")),
      last.worst && el("p", "worst", `most lost ${/^to /.test(last.worst.label) ? `on the way ${last.worst.label}` : `in ${last.worst.label}`}: `, el("b", "lost", signed(last.worst.lost)), ` vs ${last.worst.vs}`),
      last.best != null && last.best < last.time - 5e-4 && el("p", "quiet", `your best parts add up to ${clock(last.best)}`)));
  }
  const list = (title, rows, always = false) => (rows.length || always) && parts.push(el("section", "", el("h2", "", title), el("ul", "", ...rows)));
  if (session) list(`this session: ${many(session.runs, "run")} on ${many(session.maps, "map")}${session.bestsN ? `, ${many(session.bestsN, "new best")}` : ""}`, session.bests.map((r) => el("li", "", el("span", "", `${r.map}${trackName(r.track)}`), el("b", "", clock(r.time)))), true);
  list("tonight", tonight.map((x) => el("li", x.done ? "done" : "", el("span", "", x.map), el("span", "", x.done ? "done" : "to go"))));
  list("to practice", practice.map((x) => el("li", "", el("span", "", `${x.map}, ${x.label}`), el("span", "", `under ${clock(x.goal)}`))));
  box.replaceChildren(...parts);
}
let was = "";
async function look() {
  try {
    const { at, ...d } = await (await fetch("/__app/screen")).json(), now = JSON.stringify(d);
    // (only what's changed is drawn: it's read out, and OBS would flicker)
    if (!d.error && now !== was) draw(d), (was = now);
  } catch {}
  setTimeout(look, EVERY);
}
look();
