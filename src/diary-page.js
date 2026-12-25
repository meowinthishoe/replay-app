// The map diary (/surf?diary): my notes on a map with every run of mine there, and how the time came down
// (&map=surf_…). The notes are in the app's settings, and show beside the map's replays too (src/viewer.js).
import { chart } from "/__app/chart.js";
import { csv, stamp } from "/__app/csv.js";
import { $, ask, button, chip, choices, clock, day, el, fmt, link, many, mapLink, none, signed, trackName, watch } from "/__app/kit.js";
import { ksfRecords } from "/__app/pbs.js";
import { secsOf } from "/__app/session.js";

const say = (what) => ask("/__app/diary", what), SHOWN = 60;
const here = (map) => `/surf?diary&map=${encodeURIComponent(map)}`;

// ── every map ──
let maps = [], shown = SHOWN, atLeast = 0, tag = "", order = "last";
const starsOf = (n) => Object.assign(el("span", "diary-stars", "★".repeat(n)), { title: `${n} of 5 stars` });
// the filters by what I think of them, once there's a map with stars or tags
function drawBy() {
  const tags = [...new Set(maps.flatMap((m) => m.tags))].sort(), box = $("diary-by");
  box.hidden = !tags.length && !maps.some((m) => m.stars);
  if (box.hidden) return;
  const pick = (label, options, value, does) => {
    const s = el("select", "mm-vs-input ton-select");
    s.setAttribute("aria-label", label);
    s.append(...options.map(([v, t]) => new Option(t, v)));
    s.value = value;
    s.addEventListener("change", () => (does(s.value), (shown = SHOWN), drawMaps()));
    return s;
  };
  box.replaceChildren(pick("stars", [["0", "any stars"], ...[1, 2, 3, 4, 5].map((n) => [String(n), n === 5 ? "★★★★★" : `${"★".repeat(n)} or more`])], String(atLeast), (v) => (atLeast = Number(v))),
    tags.length > 0 && pick("tag", [["", "any tag"], ...tags.map((t) => [t, t])], tag, (v) => (tag = v)), pick("order", [["last", "last played first"], ["stars", "most stars first"], ["runs", "most runs first"]], order, (v) => (order = v)));
}
function drawMaps() {
  const q = $("diary-q").value.trim().toLowerCase(), list = maps.filter((m) => (!q || m.map.includes(q) || m.note.toLowerCase().includes(q) || m.tags.some((t) => t.includes(q))) && m.stars >= atLeast && (!tag || m.tags.includes(tag)));
  if (order !== "last") list.sort((a, b) => b[order] - a[order]);
  $("diary-maps").replaceChildren(...list.slice(0, shown).map((m) => el("li", "lib-row", link("lib-map", m.map, here(m.map), `${m.map}: notes and runs`), m.best != null && el("span", "lib-time", clock(m.best)), m.runs > 0 && el("span", "lib-date", many(m.runs, "run")), el("span", "lib-date", day(m.last, false)), m.stars > 0 && starsOf(m.stars), ...m.tags.map((t) => chip(t, "dim")), m.note && el("span", "diary-bit", m.note.split("\n")[0]))));
  // (a map without runs yet can have notes too)
  if (/^surf_[\w.-]+$/.test(q) && q.length <= 64 && !maps.some((m) => m.map === q)) $("diary-maps").prepend(el("li", "lib-row", link("lib-map", q, here(q)), el("span", "lib-date", "start its page")));
  $("diary-more").hidden = list.length <= shown;
}
async function all() {
  const d = await say({});
  ({ maps } = d);
  $("diary-note").textContent = maps.length ? `${many(maps.length, "map")}, last played first.${d.all ? "" : " only runs the game saved here: momentum mod's list couldn't be read"} open one for your notes and how your time came down` : "maps you play show up here, with room for notes. type a map's name to start its page";
  drawBy();
  drawMaps();
}

// ── as a spreadsheet ──
function save(name, text) {
  const a = Object.assign(document.createElement("a"), { href: URL.createObjectURL(new Blob([text], { type: "text/csv" })), download: name });
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}
const today = () => new Date().toLocaleDateString("en-CA"), exact = (t) => (t == null ? null : Math.round(t * 1000) / 1000);
const SHEETS = {
  async runs() {
    const { runs, all } = await ask("/__app/year");
    save(`surf-runs-${today()}.csv`, csv(["map", "track", "seconds", "time", "date"], runs.map((r) => [r.map, r.track, exact(r.time), clock(r.time), stamp(r.date)])));
    return `${many(runs.length, "run")}${all ? "" : ", only the ones the game saved here: momentum mod's list couldn't be read"}`;
  },
  async pbs() {
    const [d, there] = await Promise.all([ask("/api/surf?all=1").catch(none), ksfRecords()]), own = d?.momentum?.maps || [], ksf = (there?.maps || []).filter((m) => m.time);
    if (!own.length && !ksf.length) throw new Error("no pbs could be read");
    const row = (game, r, place, of, group) => [game, r.map, r.tier, exact(secsOf(r.time)), r.time, place, of, group, r.points, stamp(r.date)];
    save(`surf-pbs-${today()}.csv`, csv(["game", "map", "tier", "seconds", "time", "rank", "of", "group", "points", "date"], [...own.map((r) => row("momentum", r, r.rank, r.total, r.group)), ...ksf.map((r) => row("ksf", r, r.label === "wr" ? 1 : Number(/^rank (\d+)$/.exec(r.label || "")?.[1]) || null, r.fin, r.label))]));
    return [own.length ? `${many(own.length, "pb")} on momentum mod` : "momentum mod couldn't be read", ksf.length ? `${many(ksf.length, "pb")} on ksf` : "none on ksf"].join(", ");
  },
};
for (const [k, make] of Object.entries(SHEETS)) $(`csv-${k}`).addEventListener("click", async () => {
  $("csv-say").textContent = "putting it together…";
  $("csv-say").textContent = await make().catch((err) => `couldn't make it :( ${err.message}`);
});

// ── one map ──
// stars and tags: what I think of it
function thinks(d) {
  const stars = el("div", "diary-rate"), tags = Object.assign(el("input", "mm-vs-input"), { type: "text", maxLength: 200, spellcheck: false, value: d.tags.join(", "), placeholder: "tags: fun, with friends, hard start…" }), said = el("span", "lib-say");
  let now = d.stars;
  const keep = async (what) => {
    try {
      const x = await say({ map: d.map, ...what });
      said.textContent = "saved";
      return x;
    } catch (err) {
      said.textContent = `couldn't save it :( ${err.message}`;
    }
  };
  stars.setAttribute("role", "group");
  stars.setAttribute("aria-label", "your rating");
  const draw = () => stars.replaceChildren(...[1, 2, 3, 4, 5].map((n) => {
    const b = button("diary-star", n <= now ? "★" : "☆", async () => {
      const x = await keep({ stars: n === now ? 0 : n });
      if (x) (now = x.stars), draw(), stars.children[n - 1].focus();
    });
    b.setAttribute("aria-label", `${many(n, "star")}`);
    b.setAttribute("aria-pressed", String(n === now));
    b.title = n === now ? "press again to take it away" : `${n} of 5`;
    return b;
  }));
  tags.setAttribute("aria-label", "tags, with commas between them");
  tags.addEventListener("change", async () => {
    const x = await keep({ tags: tags.value.split(",") });
    if (x) tags.value = x.tags.join(", ");
  });
  said.setAttribute("role", "status");
  draw();
  return el("div", "lib-filters", stars, tags, said);
}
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
  box.replaceChildren(el("p", "", link("more", "[all maps]", "/surf?diary")), el("h3", "surf-sub diary-name", mapLink(map)), thinks(d), ...notes(d),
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
