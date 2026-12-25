// The replays in Momentum Mod's folder (/surf?my-replays): watch one, race a few of the same map against each other, and
// see where a run lost its time (&recap=<id>, which the notification after a run opens too). Read by src/library.js.
import { race } from "/__app/viewer.js";
import { $, ask, button, chip, choices, clock, day, el, link, many, mapLink, signed, trackName, watch } from "/__app/kit.js";

const MOST = 6, MORE = 100;

const say = (what) => ask("/__app/replays", what);

// (how it was left, when this is "back" to it. shown: how many rows, 0: as many as fit in the window)
let { q: left = "", who = "mine", sort = "date", shown = 0, y = 0 } = history.state?.lib || {};
let runs = [], ids = new Map(), best = new Map(), me = true;
const picked = new Set();
const query = () => $("lib-q").value.trim().toLowerCase();
const byId = (id) => ids.get(id);
let keeping = 0;
const keep = () => {
  clearTimeout(keeping);
  keeping = setTimeout(() => history.replaceState({ ...history.state, lib: { q: $("lib-q").value, who, sort, shown, y: scrollY } }, ""), 300);
};

// ── the list ──
function visible() {
  const q = query();
  const list = runs.filter((r) => (who === "all" || r.mine) && (!q || r.map.includes(q) || r.player.toLowerCase().includes(q)));
  if (sort === "map") list.sort((a, b) => (a.map < b.map ? -1 : a.map > b.map ? 1 : a.track < b.track ? -1 : a.track > b.track ? 1 : a.time - b.time));
  if (sort === "time") list.sort((a, b) => a.time - b.time);
  return list;
}
// the fastest run on everything there is more than one of
const part = (r) => `${r.map} ${r.track} ${r.style || 0}`;
function fastest() {
  best = new Map();
  for (const list of Map.groupBy(runs.filter((r) => who === "all" || r.mine), part).values()) if (list.length > 1) best.set(part(list[0]), list.reduce((a, b) => (b.time < a.time ? b : a)).id);
}
function row(r) {
  const li = el("li", `lib-row${picked.has(r.id) ? " on" : ""}${r.id === open ? " at" : ""}`), first = byId([...picked][0]), top = best.get(part(r)) === r.id;
  const box = Object.assign(document.createElement("input"), { type: "checkbox", checked: picked.has(r.id) });
  box.setAttribute("aria-label", `race this ${r.map} run, ${clock(r.time)}`);
  // (only runs of the same thing can race)
  box.disabled = !box.checked && !!first && (first.map !== r.map || first.track !== r.track || picked.size >= MOST);
  box.title = box.disabled ? (picked.size >= MOST ? `up to ${MOST} runs` : `pick runs on ${first.map}${first.track === "main" ? "" : ` ${trackName(first.track)}`}`) : "pick it to race it against others on the same map";
  box.addEventListener("change", () => {
    box.checked ? picked.add(r.id) : picked.delete(r.id);
    draw();
  });
  li.dataset.id = r.id;
  const note = el("span", "lib-say"), tell = (t) => (note.textContent = t), about = `the fastest of ${r.mine ? "your" : "these"} runs in the folder`;
  note.setAttribute("role", "status");
  li.append(
    el("label", "lib-pick", box), el("span", "run-name", mapLink(r.map), r.track !== "main" && chip(trackName(r.track), "dim"), !r.mine && chip(r.player || "somebody", "dim")),
    Object.assign(el("span", `lib-time${top ? " lib-won" : ""}`, clock(r.time)), { title: top ? about : "" }), Object.assign(el("span", "lib-date", day(r.date)), { title: day(r.date) }), el("span", "run-best", top && chip("fastest here", "", about)),
    el("span", "lib-do", button("more", "[watch ▶]", () => watch([r.id], tell)), r.mine && !r.style && button("more run-recap", "[recap]", () => showRecap(r.id)), link("more run-diary", "[diary]", `/surf?diary&map=${encodeURIComponent(r.map)}`, "your notes and every run on this map")), note);
  return li;
}
// as many rows as there's room for under the filters, and the rest behind "show more"
function fit() {
  const list = $("lib-list"), end = innerHeight + scrollY - 70, all = [...list.children].map((li) => li.getBoundingClientRect().bottom + scrollY);
  return Math.max(10, all.filter((y) => y <= end).length);
}
function draw() {
  const list = visible(), q = query(), box = $("lib-list");
  // (the keyboard stays where it was: the rows are made again)
  const had = document.activeElement?.closest?.("#lib-list li"), nth = had ? [...had.querySelectorAll("input, a, button")].indexOf(document.activeElement) : -1;
  box.replaceChildren(...list.slice(0, shown || 40).map(row));
  if (!shown && list.length) {
    shown = fit();
    for (const li of [...box.children].slice(shown)) li.remove();
  }
  if (nth >= 0) box.querySelector(`[data-id="${had.dataset.id}"]`)?.querySelectorAll("input, a, button")[nth]?.focus({ preventScroll: true });
  const rest = list.length - box.children.length;
  $("lib-more").hidden = rest <= 0;
  $("lib-more").textContent = `[show ${Math.min(MORE, rest)} more]`;
  for (const [id, key, on] of [["lib-who", "who", who], ["lib-sort", "sort", sort]]) for (const b of $(id).children) for (const a of ["aria-selected", "aria-pressed"]) b.setAttribute(a, String(b.dataset[key] === on));
  $("lib-note").textContent = !list.length ? (q ? `no runs for “${q}”` : "none of the runs in the folder are yours") : `${many(list.length, "run")}${q ? ` for “${q}”` : ""}. tick a few on the same map to race them against each other${me ? "" : ". say who you are in the settings (ctrl+,) to see which ones are yours"}`;
  const bar = $("lib-race");
  bar.hidden = !picked.size;
  if (picked.size) {
    const its = [...picked].filter(byId).sort((a, b) => byId(b).time - byId(a).time), note = el("span", "lib-say"), r = byId(its[0]);
    const go = button("mm-vs-go", its.length > 1 ? `race ${its.length} runs` : "pick one more", () => watch(its, (t) => (note.textContent = t)));
    go.disabled = its.length < 2;
    go.title = "opens the slowest one in 3d, with the others as ghosts";
    note.setAttribute("role", "status");
    bar.replaceChildren(el("span", "", `${r.map}${r.track === "main" ? "" : ` ${trackName(r.track)}`}: ${its.map((id) => clock(byId(id).time)).join(" · ")}`), go, button("more", "[clear]", () => (picked.clear(), draw())), note);
  }
  keep();
}

// ── after a run ──
let open = null; // the run it's about
function mark(id) {
  open = id;
  for (const li of $("lib-list").children) li.classList.toggle("at", li.dataset.id === id);
  history.replaceState(history.state, "", `/surf?my-replays${id ? `&recap=${id}` : ""}`);
}
async function showRecap(id) {
  const box = $("recap"), close = button("more", "[close]", () => {
    box.hidden = true;
    mark(null);
    $("lib-list").querySelector(`[data-id="${id}"] .run-recap`)?.focus({ preventScroll: true });
  });
  mark(id);
  box.hidden = false;
  box.replaceChildren(el("div", "lib-recap-head", el("p", "surf-all-note", "comparing it with your pb and the record…"), close));
  box.scrollIntoView({ block: "nearest" });
  let d;
  try {
    d = await say({ recap: id });
  } catch (err) {
    if (open !== id) return;
    return box.replaceChildren(el("div", "lib-recap-head", el("p", "surf-all-note", `couldn't make its recap :( ${err.message}`), close), button("more", "[try again]", () => showRecap(id)));
  }
  const { run, rows, worst, pb, wr } = d, note = el("span", "lib-say"), tell = (t) => (note.textContent = t);
  const vs = (v, text) => v != null && chip(`${signed(v)} ${text}`, v <= 0 ? "lib-won" : "lib-lost");
  // (the pb and the record go along as ghosts)
  const show = async (more = "") => {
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
  // (closed, or another one's was asked for)
  if (open !== id) return;
  box.replaceChildren(...[
    el("div", "lib-recap-head", el("h3", "surf-sub", `${run.map}${run.track === "main" ? "" : ` ${trackName(run.track)}`}`), el("span", "lib-time", clock(run.time)), d.isWr && chip("the wr!", "lib-won"), !d.isWr && d.isPb && pb && chip("new pb", "lib-won"), vs(d.vsPb, d.isPb ? "vs old pb" : "vs pb"), vs(d.vsWr, "vs wr"), el("span", "lib-date", day(run.date)), close),
    bad ? el("p", "lib-worst", `most time lost ${/^to /.test(bad.label) ? `on the way ${bad.label}` : `in ${bad.label}`}: ${signed(worst.lost)} against ${worst.vs === "pb" ? "your pb" : "the wr"}`) : "",
    table,
    sum?.runs > 1 && sum.total != null && sum.gap > 0 ? el("p", "surf-all-note", `your best on each part, over ${many(sum.runs, "saved run")}, adds up to ${clock(sum.total)}. `, link("", "see where", `/surf?faster&map=${encodeURIComponent(run.map)}`)) : "",
    !wr && !d.isWr ? el("p", "surf-all-note", `the record couldn't be read right now${pb ? "" : ", and there's no pb of yours to compare it with yet"}`) : "",
    el("div", "lib-actions", bad && button("mm-vs-go", `loop ${bad.label.replace(/^to /, "the way to ")}`, () => show(`&a=${round(bad.from)}&b=${round(bad.to)}`)), bad && run.track === "main" && practice, button("mm-vs-go", "watch it", () => show()), note),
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
    return void $("lib-note").replaceChildren(`couldn't look in the folder :( ${err.message} `, button("more", "[try again]", load));
  }
  ({ runs, me } = d);
  ids = new Map(runs.map((r) => [r.id, r]));
  for (const id of picked) if (!byId(id)) picked.delete(id);
  const mine = runs.some((r) => r.mine);
  if (!mine && (!me || !load.done)) who = "all";
  load.done ||= runs.length > 0;
  fastest();
  $("lib-filters").hidden = !runs.length;
  $("lib-who").hidden = !me;
  $("room").hidden = !mine;
  if (runs.length) return draw();
  picked.clear();
  $("lib-race").hidden = $("lib-more").hidden = true;
  $("lib-list").replaceChildren();
  $("lib-note").replaceChildren(d.folder ? `no surf replays in ${d.folder} yet. the ones the game saves show up here by themselves. ` : "momentum mod wasn't found on this computer. ", button("more", "[choose the replays folder]", async () => {
    await say({ folder: true }).catch(() => {});
    load();
  }));
}
// (another list: from its start again, as many as fit)
const again = () => ((shown = 0), draw());
$("lib-q").value = left;
$("lib-q").addEventListener("input", again);
$("lib-filters").addEventListener("submit", (ev) => ev.preventDefault());
$("lib-who").addEventListener("click", (ev) => ev.target.dataset.who && ((who = ev.target.dataset.who), fastest(), again()));
$("lib-sort").addEventListener("click", (ev) => ev.target.dataset.sort && ((sort = ev.target.dataset.sort), again()));
$("lib-more").addEventListener("click", () => {
  const from = shown;
  shown += MORE;
  draw();
  if ($("lib-more").hidden) $("lib-list").children[from]?.querySelector("a")?.focus({ preventScroll: true });
});
addEventListener("app-replays", load);
const asked = new URLSearchParams(location.search).get("recap");
await load();
if (y) scrollTo({ top: y, behavior: "instant" });
addEventListener("scroll", keep, { passive: true });
if (/^[0-9a-f]{16}$/.test(asked || "")) showRecap(asked);
