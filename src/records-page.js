// How the record came down, and "add to a list", on a map's page (/surf/map/…, the site's): over its top 10. Asked for once it's scrolled to.
import { chart } from "/__app/chart.js";
import { ask, button, chip, clock, day, el, link, many, signed, toList } from "/__app/kit.js";

const SHOWN = 6, DAY = 86400000;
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
    list.replaceChildren(...show.map((r, i) => el("li", "lib-row", el("span", "lib-time", clock(r.time)), link("lib-map", r.name, `/surf?stats=${r.user}&alone`, `${r.name}'s stats`), i === 0 && chip("the wr"),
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
function look() {
  const body = document.querySelector("#surf-map-page .mp-body"), map = /^\/surf\/map\/([\w.-]{1,64})\/?$/i.exec(location.pathname)?.[1];
  if (!map || !body || body.querySelector(".app-records")) return;
  const top = [...body.querySelectorAll(":scope > h2.surf-sub")].find((h) => h.textContent === "top 10");
  if (!top) return;
  const box = el("div", "app-records"), seen = new IntersectionObserver(([e]) => {
    if (!e.isIntersecting) return;
    seen.disconnect();
    load(box, map);
  }, { rootMargin: "200px" });
  top.before(el("h2", "surf-sub", "record history"), box);
  body.prepend(el("p", "app-listed", toList(map.toLowerCase())));
  seen.observe(box);
}
export function records() {
  const page = document.getElementById("surf-map-page");
  if (!page) return false;
  new MutationObserver(look).observe(page, { childList: true, subtree: true });
  look();
  return true;
}
