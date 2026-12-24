// The replays in Momentum Mod's folder (/surf?my-replays): watch one, race a few of the same map against each other, and
// see where a run lost its time (&recap=<id>, which the notification after a run opens too). Read by src/library.js.
import { race } from "/__app/viewer.js";
import { $, ask, button, chip, choices, clock, day, el, link, signed, trackName, watch } from "/__app/kit.js";

const MOST = 6, SHOWN = 100;

const say = (what) => ask("/__app/replays", what);

let runs = [], who = "mine", sort = "date", shown = SHOWN;
const picked = new Set();
const query = () => $("lib-q").value.trim().toLowerCase();
const byId = (id) => runs.find((r) => r.id === id);

// ── the list ──
function visible() {
  const q = query();
  const list = runs.filter((r) => (who === "all" || r.mine) && (!q || r.map.includes(q) || r.player.toLowerCase().includes(q)));
  if (sort === "map") list.sort((a, b) => (a.map < b.map ? -1 : a.map > b.map ? 1 : a.track < b.track ? -1 : a.track > b.track ? 1 : a.time - b.time));
  if (sort === "time") list.sort((a, b) => a.time - b.time);
  return list;
}
function row(r, best) {
  const li = el("li", `lib-row${picked.has(r.id) ? " on" : ""}`), first = byId([...picked][0]);
  const box = Object.assign(document.createElement("input"), { type: "checkbox", checked: picked.has(r.id) });
  box.setAttribute("aria-label", `race this ${r.map} run, ${clock(r.time)}`);
  // (only runs of the same thing can race)
  box.disabled = !box.checked && !!first && (first.map !== r.map || first.track !== r.track || picked.size >= MOST);
  box.title = box.disabled ? (picked.size >= MOST ? `up to ${MOST} runs` : `pick runs on ${first.map}${first.track === "main" ? "" : ` ${trackName(first.track)}`}`) : "pick it to race it against others on the same map";
  box.addEventListener("change", () => {
    box.checked ? picked.add(r.id) : picked.delete(r.id);
    draw();
    $("lib-list").querySelector(`[data-id="${r.id}"] input`)?.focus();
  });
  li.dataset.id = r.id;
  const note = el("span", "lib-say"), tell = (t) => (note.textContent = t);
  const map = Object.assign(el("a", "lib-map", r.map), { href: `/surf/map/${encodeURIComponent(r.map)}`, title: `${r.map}: its page` });
  li.append(...[
    el("label", "lib-pick", box), map, r.track !== "main" && chip(trackName(r.track), "dim"), el("span", "lib-time", clock(r.time)),
    best.get(`${r.map} ${r.track}`) === r.id && Object.assign(chip("fastest here"), { title: `the fastest of ${r.mine ? "your" : "these"} runs in the folder` }), !r.mine && chip(r.player || "somebody", "dim"), el("span", "lib-date", day(r.date)), note,
    el("span", "lib-do", button("more", "[watch ▶]", () => watch([r.id], tell)), r.mine && !r.style && button("more", "[recap]", () => showRecap(r.id)), link("more", "[diary]", `/surf?diary&map=${encodeURIComponent(r.map)}`, "your notes and every run on this map")),
  ].filter(Boolean));
  return li;
}
function draw() {
  const list = visible(), best = new Map(), times = new Map();
  for (const r of runs) if (who === "all" || r.mine) {
    const k = `${r.map} ${r.track}`;
    if (!(times.get(k) <= r.time)) times.set(k, r.time), best.set(k, r.id);
  }
  // (one run alone isn't the fastest of anything)
  for (const k of best.keys()) if (runs.filter((r) => `${r.map} ${r.track}` === k && (who === "all" || r.mine)).length < 2) best.delete(k);
  $("lib-list").replaceChildren(...list.slice(0, shown).map((r) => row(r, best)));
  $("lib-more").hidden = list.length <= shown;
  for (const b of $("lib-who").children) b.setAttribute("aria-selected", String(b.dataset.who === who));
  for (const b of $("lib-sort").children) b.setAttribute("aria-selected", String(b.dataset.sort === sort));
  $("lib-note").textContent = `${list.length.toLocaleString("en-US")} run${list.length === 1 ? "" : "s"}${query() ? ` for “${query()}”` : ""}. tick a few on the same map to race them against each other`;
  const bar = $("lib-race");
  bar.hidden = !picked.size;
  if (picked.size) {
    const ids = [...picked].filter(byId).sort((a, b) => byId(b).time - byId(a).time), note = el("span", "lib-say"), r = byId(ids[0]);
    const go = button("mm-vs-go", ids.length > 1 ? `race ${ids.length} runs` : "pick one more", () => watch(ids, (t) => (note.textContent = t)));
    go.disabled = ids.length < 2;
    go.title = "opens the slowest one in 3d, with the others as ghosts";
    bar.replaceChildren(el("span", "", `${r.map}${r.track === "main" ? "" : ` ${trackName(r.track)}`}: ${ids.map((id) => clock(byId(id).time)).join(" · ")}`), go, button("more", "[clear]", () => (picked.clear(), draw())), note);
  }
}

// ── after a run ──
async function showRecap(id) {
  const box = $("recap");
  box.hidden = false;
  box.replaceChildren(el("p", "surf-all-note", "comparing it with your pb and the record…"));
  const url = new URL(location.href);
  url.searchParams.set("recap", id);
  history.replaceState(history.state, "", url);
  box.scrollIntoView({ block: "nearest" });
  let d;
  try {
    d = await say({ recap: id });
  } catch (err) {
    return box.replaceChildren(el("p", "surf-all-note", `couldn't make its recap :( ${err.message}`));
  }
  const { run, rows, worst, pb, wr } = d, note = el("span", "lib-say"), tell = (t) => (note.textContent = t);
  const close = button("more", "[close]", () => {
    box.hidden = true;
    url.searchParams.delete("recap");
    history.replaceState(history.state, "", url);
  });
  const vs = (v, text) => v != null && chip(`${signed(v)} ${text}`, v <= 0 ? "lib-won" : "lib-lost");
  // (the pb and the record go along as ghosts)
  const open = async (more = "") => {
    tell("opening…");
    try {
      const { runs: files } = await say({ open: [run.id, ...(pb?.id ? [pb.id] : [])] });
      const others = [pb && { hash: pb.hash || files[1]?.hash, time: pb.time, label: d.isPb ? "old pb" : "my pb" }, wr?.hash && { hash: wr.hash, time: wr.time, label: `wr ${wr.player}`.trim() }];
      race(files[0], others.filter((o) => o?.hash && o.hash !== files[0].hash), more);
    } catch (err) {
      tell(`couldn't open it :( ${err.message}`);
    }
  };
  // (a stage to get better at: the list's on "get faster")
  const practice = button("mm-vs-go", "practice this", async () => {
    practice.disabled = true;
    try {
      const said = await ask("/__app/faster", { add: { recap: run.id, i: worst.i } });
      note.replaceChildren(said.already ? "it's on your " : "added to your ", link("", "practice list", "/surf?faster"));
    } catch (err) {
      practice.disabled = false;
      tell(err.message);
    }
  });
  practice.title = "puts it on your practice list, ticked off once you're faster there than your best";
  const bad = worst && rows[worst.i], round = (t) => Math.round(t * 1000) / 1000;
  const table = el("table", "lib-table", el("thead", "", el("tr", "", ...["", "time", pb && (d.isPb ? "vs old pb" : "vs pb"), wr && "vs wr"].filter((x) => x != null && x !== false).map((t) => el("th", "", t)))));
  const cell = (v) => el("td", v == null ? "" : v <= 0 ? "lib-won" : "lib-lost", v == null ? "–" : signed(v));
  table.append(el("tbody", "", ...rows.map((r, i) => el("tr", worst?.i === i ? "worst" : "", el("td", "", r.label), el("td", "", r.secs == null ? "–" : clock(r.secs)), pb && cell(r.pb), wr && cell(r.wr)))));
  const sum = run.track === "main" && (await ask("/__app/faster", { map: run.map }).catch(() => null))?.best;
  box.replaceChildren(...[
    el("div", "lib-recap-head", el("h3", "surf-sub", `${run.map}${run.track === "main" ? "" : ` ${trackName(run.track)}`}`), el("span", "lib-time", clock(run.time)), d.isWr && chip("the wr!", "lib-won"), !d.isWr && d.isPb && pb && chip("new pb", "lib-won"), vs(d.vsPb, d.isPb ? "vs old pb" : "vs pb"), vs(d.vsWr, "vs wr"), el("span", "lib-date", day(run.date)), close),
    bad ? el("p", "lib-worst", `most time lost ${/^to /.test(bad.label) ? `on the way ${bad.label}` : `in ${bad.label}`}: ${signed(worst.lost)} against ${worst.vs === "pb" ? "your pb" : "the wr"}`) : "",
    table,
    sum?.runs > 1 && sum.total != null && sum.gap > 0 ? el("p", "surf-all-note", `your best on each part, over ${sum.runs} saved runs, adds up to ${clock(sum.total)}. `, link("", "see where", `/surf?faster&map=${encodeURIComponent(run.map)}`)) : "",
    !wr && !d.isWr ? el("p", "surf-all-note", `the record couldn't be read right now${pb ? "" : ", and there's no pb of yours to compare it with yet"}`) : "",
    el("div", "lib-actions", bad && button("mm-vs-go", `loop ${bad.label.replace(/^to /, "the way to ")}`, () => open(`&a=${round(bad.from)}&b=${round(bad.to)}`)), bad && run.track === "main" && practice, button("mm-vs-go", "watch it", () => open()), note),
  ].filter(Boolean));
}

// ── making room (src/clean.js) ──
const size = (bytes) => (bytes >= 1e9 ? `${(bytes / 1e9).toFixed(1)} GB` : `${Math.max(bytes ? 1 : 0, Math.round(bytes / 1e6))} MB`);
let days = 90, turn = 0;
async function room(go = false) {
  const mine = ++turn, b = $("room-go");
  b.disabled = true;
  if (go) $("room-note").textContent = "moving them…";
  try {
    const d = await say({ clean: { days, go } });
    if (mine !== turn) return;
    const n = (x) => x.toLocaleString("en-US");
    $("room-note").textContent = [
      d.moved != null && `moved ${n(d.moved)} to the ${d.bin}${d.failed ? `, ${n(d.failed)} couldn't be moved` : ""}. `,
      `momentum mod's folder has ${n(d.all.runs)} replays, ${size(d.all.bytes)}. ${n(d.mine.runs)} are yours, ${size(d.mine.bytes)}. `,
      d.runs ? `${n(d.runs)} of them are slower runs that are older than this and not needed any more: ${size(d.bytes)}` : "nothing of yours that old can go",
    ].filter(Boolean).join("");
    b.textContent = `move ${d.runs ? n(d.runs) : "them"} to the ${d.bin}`;
    b.disabled = !d.runs;
  } catch (err) {
    if (mine === turn) $("room-note").textContent = `couldn't do that :( ${err.message}`;
  }
}
choices($("room-days"), [[30, "older than a month"], [90, "three months"], [365, "a year"]], days, (k) => ((days = k), room()));
$("room").addEventListener("toggle", () => $("room").open && room());
$("room-go").addEventListener("click", () => room(true));

// ── start ──
async function load() {
  let d;
  try {
    d = await say();
  } catch (err) {
    return void ($("lib-note").textContent = `couldn't look in the folder :( ${err.message}`);
  }
  runs = d.runs;
  for (const id of picked) if (!byId(id)) picked.delete(id);
  const mine = runs.some((r) => r.mine);
  if (runs.length && !load.done) {
    if (!mine) who = "all";
    load.done = true;
  }
  $("lib-filters").hidden = !runs.length;
  $("room").hidden = !mine;
  if (runs.length) return draw();
  $("lib-list").replaceChildren();
  $("lib-note").replaceChildren(d.folder ? `no surf replays in ${d.folder} yet. the ones the game saves show up here by themselves. ` : "momentum mod wasn't found on this computer. ", button("more", "[choose the replays folder]", async () => (await say({ folder: true }), load())));
}
$("lib-q").addEventListener("input", () => ((shown = SHOWN), draw()));
$("lib-filters").addEventListener("submit", (ev) => ev.preventDefault());
$("lib-who").addEventListener("click", (ev) => ev.target.dataset.who && ((who = ev.target.dataset.who), draw()));
$("lib-sort").addEventListener("click", (ev) => ev.target.dataset.sort && ((sort = ev.target.dataset.sort), draw()));
$("lib-more").addEventListener("click", () => ((shown += SHOWN), draw()));
addEventListener("app-replays", load);
await load();
const asked = new URLSearchParams(location.search).get("recap");
if (/^[0-9a-f]{16}$/.test(asked || "")) showRecap(asked);
