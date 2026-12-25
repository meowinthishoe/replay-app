// How the record came down, "what if" (whatif-page.js), a guess for the other game, and "add to a list", on a map's page (/surf/map/…, the site's): over its top 10. Asked for once it's scrolled to.
import { chart } from "/__app/chart.js";
import { around, betterOn, fromKsf, fromMomentum } from "/__app/both.js";
import { ask, button, chip, clock, day, el, fmt, link, many, signed, toList } from "/__app/kit.js";
import { SYS, ksfRecords } from "/__app/pbs.js";
import { friends } from "/__app/friends-page.js";
import { whatIf } from "/__app/whatif-page.js";
import { groupEnd, groupEnds } from "/surf-ksf.js";

const SHOWN = 6, DAY = 86400000;
// (the page is the site's own html: what only it needs is put in from here)
const STYLE = `
html.mp-open main.wrap { max-width: 1180px; }
.app-side { display: grid; gap: 0 32px; align-items: start; }
.app-side > div { min-width: 0; }
.app-side > div > h2 { margin-top: 16px; }
@media (min-width: 900px) { .app-side { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
.app-side :is(.app-records, .friends) { max-width: none; }
.app-side .lib-row { padding: 4px 8px; }
.app-side .lib-row .surf-chip { padding: 1px 7px; }
.app-side .run-plot { margin: 6px 0; }
.app-side .surf-sort { margin-bottom: 6px; }
`;
const stood = (ms) => (ms < 3600000 ? `${Math.max(1, Math.round(ms / 60000))} min` : ms < 2 * DAY ? `${Math.round(ms / 3600000)} h` : many(Math.round(ms / DAY), "day"));

function draw(box, d) {
  const all = d.records, old = [...all].reverse();
  if (!all.length) return box.replaceChildren(el("p", "surf-all-note", "no record on it yet"));
  // (how long my time would have been the record: until the first one that's as fast)
  const past = d.mine != null && all.at(-1).time > d.mine ? old.find((r) => r.time <= d.mine) : null;
  const about = [
    all.length > 1 ? `${many(all.length, "record")}, from ${clock(old[0].time)} on ${day(old[0].date, false)} down to ${clock(all[0].time)}` : `${clock(all[0].time)} has been the only one, since ${day(all[0].date, false)}`,
    past && past.time < d.mine ? `your ${clock(d.mine)} would have been the record until ${day(past.date, false)}` : "",
    d.whole ? "" : "the first hours can be missing: only the 500 fastest runs are looked at",
  ].filter(Boolean).join(". ");
  const list = el("ul", "lib-list"), more = button("more", "", () => rows(true));
  const rows = (every) => {
    const show = every ? all : all.slice(0, SHOWN);
    more.hidden = show.length === all.length;
    more.textContent = `[${all.length - show.length} older ones]`;
    list.replaceChildren(...show.map((r, i) => el("li", "lib-row", el("span", "lib-time", clock(r.time)), link("lib-map", r.name || "somebody", `/surf?stats=${r.user}&alone`, `${r.name || "somebody"}'s stats`), i === 0 && chip("the wr"),
      el("span", "lib-date", `${day(r.date, false)} · ${i === 0 ? `for ${stood(Date.now() - r.date)} now` : `stood ${stood(all[i - 1].date - r.date)}`}${all[i + 1] ? ` · ${signed(r.time - all[i + 1].time)}` : ""}`))));
  };
  rows(false);
  box.replaceChildren(el("p", "surf-all-note", about), all.length > 1 ? chart({
    points: old.map((r, i) => ({ y: r.time, date: r.date, tip: [clock(r.time), `by ${r.name}`, i ? `${signed(r.time - old[i - 1].time)} on the one before` : "the first one", day(r.date)] })),
    line: old.map((r) => r.time), step: true, mark: d.mine != null ? { y: d.mine, label: `your pb ${clock(d.mine)}` } : null, text: (v) => (v >= 60 ? clock(v).replace(/\.?0+$/, "") : `${+v.toFixed(2)}`), label: `the record on ${d.map} over time`,
  }) : "", list, more);
}
async function load(box, map) {
  box.replaceChildren(el("p", "surf-all-note", "looking up the old records…"));
  try {
    draw(box, await ask("/__app/records", { map }));
  } catch {
    box.replaceChildren(el("p", "surf-all-note", "couldn't look up the old records right now. "), button("more", "[try again]", () => load(box, map)));
  }
}
// what I'd likely get on the game where I'm slower or haven't finished it (src/both.js), under the site's own line about my time on ksf
async function guess(box, map) {
  const { rows, finish } = await ask("/__app/both", { game: "momentum", map }), r = rows[0];
  if (!r) return;
  const toKsf = betterOn(r, "momentum"), d = toKsf ? await ksfRecords() : null, x = toKsf ? d && fromMomentum(rows, d, { groupEnd, groupEnds })[0] : fromKsf(rows, SYS, finish)[0], where = toKsf ? "on ksf" : "on momentum";
  const get = x && [x.place, x.gain > 0 && `≈ +${fmt(x.gain)} points`].filter(Boolean).join(", ");
  if (!get) return;
  box.replaceChildren(x.fresh ? `a guess for ${where}: around ${around(x.aim)}, ${get}. ` : `your ${toKsf ? "momentum" : "ksf"} time would be ${get} ${where}. `, link("", "more like this", `/surf?points-plan&on=${toKsf ? "ksf" : "momentum"}`));
  box.hidden = false;
}
// a notification for every new record on it (src/lists.js keeps which maps)
function watchIt(map) {
  let on = false;
  const b = button("more app-watch-it", "", async () => {
    b.disabled = true;
    const d = await ask("/__app/lists", { watch: map, on: !on }).catch((err) => ({ failed: err.message }));
    b.disabled = false;
    if (d.failed) b.textContent = `[couldn't do that: ${d.failed}]`;
    else draw(d.watch.includes(map) || !on);
    b.focus();
  });
  const draw = (is) => {
    on = is;
    b.textContent = on ? "[★ watching for new records]" : "[☆ tell me about new records]";
    b.setAttribute("aria-pressed", String(on));
    b.title = on ? "you're told when somebody sets a new record on this map, on momentum mod or ksf. press to stop" : "a notification when somebody sets a new record on this map, on momentum mod or ksf";
  };
  draw(false);
  ask("/__app/lists").then((d) => draw(d.watch.includes(map)), () => {});
  return b;
}
function look() {
  const body = document.querySelector("#surf-map-page .mp-body"), map = /^\/surf\/map\/([\w.-]{1,64})\/?$/i.exec(location.pathname)?.[1];
  if (!map || !body || body.querySelector(".app-records")) return;
  const top = [...body.querySelectorAll(":scope > h2.surf-sub")].find((h) => h.textContent === "top 10");
  if (!top) return;
  // (once it's scrolled to)
  const reached = (at, then) => {
    const seen = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      seen.disconnect();
      then();
    }, { rootMargin: "200px" });
    seen.observe(at);
  };
  const box = el("div", "app-records"), { following } = document.documentElement.dataset, board = following && following !== "[]" ? friends(map.toLowerCase()) : null;
  // (side by side: the group times with who I follow and "what if", and the top 10 with the records before it)
  const times = [...body.querySelectorAll(":scope > h2.surf-sub")].find((h) => h.textContent === "group times"), part = (h) => {
    const its = [h];
    for (let n = h?.nextElementSibling; n && n.tagName !== "H2"; n = n.nextElementSibling) its.push(n);
    return h ? its : [];
  };
  const mine = el("div", "", ...(board?.all || []), ...whatIf(map.toLowerCase())), old = el("div", "", el("h2", "surf-sub", "record history"), box), first = el("div", "app-side"), second = el("div", "app-side");
  const groups = part(times), board10 = part(top);
  top.before(first, second);
  first.append(...(times ? [el("div", "", ...groups), mine] : [mine]));
  second.append(el("div", "", ...board10), old);
  const other = Object.assign(el("p", "surf-all-note"), { hidden: true });
  body.prepend(el("p", "app-listed", toList(map.toLowerCase()), watchIt(map.toLowerCase())));
  body.querySelector(":scope > .mp-ksf")?.after(other);
  guess(other, map.toLowerCase()).catch(() => {});
  reached(box, () => load(box, map));
  if (board) reached(board.all[0], board.start);
}
export function records() {
  const page = document.getElementById("surf-map-page");
  if (!page) return false;
  document.head.append(el("style", "", STYLE));
  new MutationObserver(look).observe(page, { childList: true, subtree: true });
  look();
  return true;
}
