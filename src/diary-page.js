// The map diary (/surf?diary): my notes on a map with every run of mine there, and how the time came down
// (&map=surf_…). The notes are in the app's settings, and show beside the map's replays too (src/viewer.js).
import { chart } from "/__app/chart.js";
import { $, ask, button, chip, choices, clock, day, el, fmt, link, many, mapLink, signed, trackName, watch } from "/__app/kit.js";

const say = (what) => ask("/__app/diary", what), SHOWN = 60;
const here = (map) => `/surf?diary&map=${encodeURIComponent(map)}`;

// ── every map ──
let maps = [], shown = SHOWN;
function drawMaps() {
  const q = $("diary-q").value.trim().toLowerCase(), list = maps.filter((m) => !q || m.map.includes(q) || m.note.toLowerCase().includes(q));
  $("diary-maps").replaceChildren(...list.slice(0, shown).map((m) => el("li", "lib-row", link("lib-map", m.map, here(m.map), `${m.map}: notes and runs`), m.best != null && el("span", "lib-time", clock(m.best)), m.runs > 0 && el("span", "lib-date", many(m.runs, "run")), el("span", "lib-date", day(m.last, false)), m.note && el("span", "diary-bit", m.note.split("\n")[0]))));
  // (a map without runs yet can have notes too)
  if (/^surf_[\w.-]+$/.test(q) && q.length <= 64 && !maps.some((m) => m.map === q)) $("diary-maps").prepend(el("li", "lib-row", link("lib-map", q, here(q)), el("span", "lib-date", "start its page")));
  $("diary-more").hidden = list.length <= shown;
}
async function all() {
  const d = await say({});
  ({ maps } = d);
  $("diary-note").textContent = maps.length ? `${many(maps.length, "map")}, last played first.${d.all ? "" : " only runs the game saved here: momentum mod's list couldn't be read"} open one for your notes and how your time came down` : "maps you play show up here, with room for notes. type a map's name to start its page";
  drawMaps();
}

// ── one map ──
function notes(d) {
  const box = el("textarea", "diary-text"), said = el("span", "lib-say");
  Object.assign(box, { value: d.note, defaultValue: d.note, maxLength: 4000, rows: 5, placeholder: "what to remember here: where to turn, what line to take, settings…" });
  box.setAttribute("aria-label", `notes on ${d.map}`);
  said.setAttribute("role", "status");
  let timer = 0;
  const save = async () => {
    clearTimeout(timer);
    const { value } = box;
    if (value === box.defaultValue) return;
    try {
      await say({ map: d.map, note: value });
      box.defaultValue = value;
      said.textContent = "saved";
    } catch (err) {
      said.textContent = `couldn't save it :( ${err.message}`;
    }
  };
  box.addEventListener("input", () => {
    said.textContent = "";
    clearTimeout(timer);
    timer = setTimeout(save, 700);
  });
  box.addEventListener("blur", save);
  addEventListener("pagehide", () => box.value !== box.defaultValue && navigator.sendBeacon("/__app/diary", JSON.stringify({ map: d.map, note: box.value })));
  return [box, said];
}
function runsOf(d, track, out) {
  const runs = d.runs.filter((r) => r.track === track).sort((a, b) => a.date - b.date), bests = [];
  for (const r of runs) bests.push(Math.min(bests.at(-1) ?? Infinity, r.time));
  const first = runs[0], top = bests.at(-1), sets = runs.filter((r, i) => r.time < (bests[i - 1] ?? Infinity) - 5e-4);
  const kids = [];
  if (runs.length > 1) kids.push(
    el("p", "surf-all-note", first.time - top > 5e-4 ? `${many(runs.length, "run")}: from ${clock(first.time)} on ${day(first.date, false)} down to ${clock(top)}, ${(first.time - top).toFixed(3)} s faster` : `${many(runs.length, "run")}, and the first is still the fastest`),
    chart({ points: runs.map((r, i) => ({ y: r.time, date: r.date, tip: [clock(r.time), i && r.time < bests[i - 1] - 5e-4 ? `new best, ${signed(r.time - bests[i - 1])}` : i ? `${signed(r.time - bests[i - 1])} vs your best then` : "the first one", day(r.date)] })), line: bests, step: true, text: (v) => (v >= 60 ? clock(v).replace(/\.?0+$/, "") : `${+v.toFixed(2)}`), label: `your times on ${d.map}, the line is your best so far` }));
  const list = el("ul", "lib-list"), more = button("more", "[show every run]", () => rows(true));
  const rows = (every) => {
    const show = every ? runs : sets;
    more.hidden = every || sets.length === runs.length;
    list.replaceChildren(...[...show].reverse().map((r) => {
      const note = el("span", "lib-say");
      return el("li", "lib-row", el("span", "lib-time", clock(r.time)), r.time <= top + 5e-4 ? chip("your best", "lib-won") : sets.includes(r) && chip("best then", "dim"), el("span", "lib-date", day(r.date)), note,
        r.id && el("span", "lib-do", button("more", "[watch ▶]", () => watch([r.id], (t) => (note.textContent = t))), link("more", "[recap]", `/surf?my-replays&recap=${r.id}`)));
    }));
  };
  rows(false);
  out.replaceChildren(...kids, el("h3", "surf-sub", "when it came down"), list, more);
}
async function one(map) {
  const box = $("diary-map");
  $("diary-list").hidden = true;
  box.hidden = false;
  box.replaceChildren(el("p", "surf-all-note", "looking at your runs…"));
  const d = await say({ map }), tracks = [...new Set(d.runs.map((r) => r.track))].sort((a, b) => (b === "main") - (a === "main") || a.localeCompare(b, "en", { numeric: true })), out = el("div"), pick = el("div", "surf-sort");
  document.title = `${map}: diary · surf`;
  pick.setAttribute("role", "group");
  pick.setAttribute("aria-label", "which part of the map");
  if (tracks.length > 1) choices(pick, tracks.map((t) => [t, trackName(t) || "the map"]), tracks[0], (t) => runsOf(d, t, out));
  box.replaceChildren(el("p", "", link("more", "[all maps]", "/surf?diary")), el("h3", "surf-sub diary-name", mapLink(map)), ...notes(d),
    d.best?.runs > 1 && d.best.gap > 0 ? el("p", "surf-all-note", `your best parts add up to ${clock(d.best.total)}, ${d.best.gap.toFixed(3)} s under your fastest saved run. `, link("", "see where", `/surf?faster&map=${encodeURIComponent(map)}`)) : "",
    ...(d.moments?.length ? pinned(d) : []),
    d.runs.length ? el("h3", "surf-sub", "your runs") : el("p", "surf-all-note", "no finished runs here yet"), !d.all && d.runs.length ? el("p", "surf-all-note", "only the ones the game saved here: momentum mod's list couldn't be read right now") : "", pick, out);
  if (tracks.length) runsOf(d, tracks[0], out);
}
// notes at a moment of a replay on this map (src/viewer.js puts them there)
function pinned(d) {
  const list = el("ul", "lib-list"), title = el("h3", "surf-sub", "notes in replays"), draw = (all) => {
    title.hidden = !all.length;
    list.replaceChildren(...all.map((m) => el("li", "lib-row", link("lib-time", clock(m.t), m.href, "opens the replay there"), el("span", "diary-bit diary-moment", m.text), m.run && el("span", "lib-date", `in a ${clock(m.run.time)} run`),
      el("span", "lib-do", button("more", "[remove]", async () => draw((await ask("/__app/moments", { remove: m.id, map: d.map }).catch(() => null))?.moments || all))))));
  };
  draw(d.moments);
  return [title, list];
}

$("diary-q").addEventListener("input", () => ((shown = SHOWN), drawMaps()));
$("diary-form").addEventListener("submit", (ev) => {
  ev.preventDefault();
  $("diary-maps").querySelector("a")?.click();
});
$("diary-more").addEventListener("click", () => ((shown += SHOWN), drawMaps()));
const asked = new URLSearchParams(location.search).get("map")?.toLowerCase();
await (asked ? one(asked) : all()).catch((err) => {
  $("diary-list").hidden = false;
  $("diary-map").hidden = true;
  $("diary-note").textContent = `couldn't look at your runs :( ${err.message}`;
});
