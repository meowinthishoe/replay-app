// Get faster (/surf?faster): stages to practice, the best time my stages add up to and what it would be worth, how fast I
// leave the start next to the record, how clean my runs are over time, and
// what goes wrong in most of them, and my best stages as one ghost. All from the replays the game saved (src/mine.js).
import { chart } from "/__app/chart.js";
import { groupAt, pointsAt } from "/__app/both.js";
import { SYS } from "/__app/pbs.js";
import { race } from "/__app/viewer.js";
import { $, ask, button, chip, choices, clock, day, el, fmt, many, mapLink, none, signed, watch } from "/__app/kit.js";

const say = (what) => ask("/__app/faster", what);
const round = (t) => Math.round(t * 1000) / 1000;
const mean = (a) => a.reduce((s, v) => s + v, 0) / a.length;
let d = null;
const was = {}; // each part of the answer as it was drawn (load)

// ── the practice list ──
const RACE = [["wr", "the wr", "the record on this map"], ["near", "just ahead of me", "a run a few places above yours that's faster here than you've been"], ["next", "next group up", "the slowest run of the next group up (in the top 10: the place above yours)"]];
let chasing = null; // the one a ghost is being looked for
function ghosts(x) {
  const on = x.ghost?.kind || "wr", box = el("div", "surf-sort fast-ghosts", el("span", "lib-date", "race")), note = el("span", "lib-say");
  box.setAttribute("role", "group");
  box.setAttribute("aria-label", `who to race in ${x.label} on ${x.map}`);
  note.setAttribute("role", "status");
  const find = async (which) => {
    if (chasing) return void (note.textContent = "one moment, still looking for the last one…");
    chasing = x.id;
    note.textContent = which === "wr" ? "" : "looking for one…";
    try {
      await say({ ghost: { id: x.id, which } });
    } catch (err) {
      note.textContent = `couldn't find one :( ${err.message}`;
      return;
    } finally {
      chasing = null;
      was.practice = null; // (drawn again when it's the same one too, or it'd be looking forever)
    }
    load();
  };
  for (const [k, name, title] of RACE) {
    const b = button("more", `[${name}]`, () => find(k));
    b.title = title;
    b.setAttribute("aria-pressed", String(k === on));
    box.append(b);
  }
  if (x.ghost) note.append(`${x.ghost.label}, ${clock(x.ghost.time)}${x.ghost.secs == null ? "" : `, ${clock(x.ghost.secs)} here`}${x.ghost.slower ? ". nobody close to you is faster here than you've been, this one comes closest" : ""}`, x.passed ? ". you've passed them! " : "", x.passed ? button("more", "[find the next one]", () => find(on)) : "");
  box.append(note);
  return box;
}
function drawPractice() {
  const left = d.practice.filter((x) => !x.done).length;
  $("practice-note").textContent = document.documentElement.dataset.app === "nobody" ? "say who you are first: press “my stats” on the left" : d.practice.length ? (left ? `${left} to go. each is ticked off by itself once a full run is faster there than your best was` : "all done, nice") : "stages to get better at. “practice this” in a run's recap, or below, puts one here";
  $("practice").replaceChildren(...d.practice.map((x) => {
    const note = el("span", "lib-say"), tell = (t) => (note.textContent = t);
    const go = !x.done && button("mm-vs-go", "practice ▶", () => watch([x.run], tell, { ghosts: [x.ghost || x.wr], more: `&a=${round(x.a)}&b=${round(x.b)}` }));
    if (go) {
      go.disabled = !x.there;
      go.title = x.there ? `loops this part of your run in 3d${x.ghost ? `, with ${x.ghost.label} as a ghost` : x.wr ? ", with the record as a ghost" : ""}` : "that run isn't in the game's folder any more";
    }
    const how = x.done ? `done ${day(x.done.at, false)}: ${clock(x.done.secs)} (${signed(x.done.secs - x.goal)})` : `under ${clock(x.goal)}${x.tries ? ` · ${many(x.tries, "try", "tries")}, closest ${clock(x.closest)} (${signed(x.closest - x.goal)})` : " · no runs since"}`;
    return el("li", `lib-row${x.done ? " fast-done" : ""}`, el("span", "fast-tick", x.done ? "✓" : "○"), mapLink(x.map), chip(x.label, "dim"), el("span", "lib-date", how), note,
      el("span", "lib-do", go, button("more", "[remove]", async () => {
        try {
          await say({ remove: x.id });
          load();
        } catch (err) {
          tell(`couldn't remove it :( ${err.message}`);
        }
      })), !x.done && ghosts(x));
  }));
}

// ── best possible times ──
let shown = 12, order = "points";
const wanted = new URLSearchParams(location.search).get("map")?.toLowerCase();
const open = new Set(wanted ? [wanted] : []), boxes = new Map(); // boxes: each part of a map, as it was drawn: "map runs total" → its box
// what each of them would get on Momentum's leaderboard, looked up a few at a time: "map time pb" → src/worth.js place(), null: it isn't on it
const AT_ONCE = 8, PRICED = 40;
const worth = new Map(), worthKey = (b) => `${b.map} ${b.total} ${b.pb.time}`;
let pricing = null; // pricing: how many there are to look up, while it's at it
// → { rank, group, gain, already: a faster time of mine is on the leaderboard }, or null: not known
function valued(b) {
  const d = worth.get(worthKey(b));
  if (!d) return null;
  const { rank, total, mine } = d;
  return { rank, group: groupAt(rank, total), already: !!mine && mine.time <= b.total + 5e-4, gain: Math.max(0, pointsAt(rank, total, SYS, d) - (mine ? pointsAt(mine.rank, total, SYS, d) : 0)), from: mine && mine.rank !== rank ? mine.rank : null };
}
async function price() {
  if (pricing != null) return;
  const missed = new Set(), next = () => d.bests.filter((b) => b.gap > 0).slice(0, PRICED).filter((b) => !worth.has(worthKey(b)) && !missed.has(b.map)); // missed: no answer, asked again the next time
  for (let todo = next(); todo.length; todo = next()) {
    pricing = todo.length;
    drawBests();
    const some = todo.slice(0, AT_ONCE), got = await say({ worth: some.map((b) => b.map) }).catch(() => null);
    for (const b of some) got ? worth.set(worthKey(b), got[b.map] ?? null) : missed.add(b.map);
  }
  if (pricing == null) return;
  pricing = null;
  drawBests();
}
function worthText(b) {
  const w = valued(b);
  if (!w) return [];
  if (w.already) return [chip("your leaderboard pb is faster", "dim", "that run has no replay in the game's folder")];
  return [chip(w.gain > 0 ? `+${many(w.gain, "point")}` : "no new points", w.gain > 0 ? "lib-won" : "dim"), el("span", "lib-date", `about #${fmt(w.rank)}${w.rank > 1 ? ` (${w.group})` : ""}${w.from ? `, from #${fmt(w.from)}` : ""}`)];
}
function drawBests() {
  const { bests } = d, priced = pricing == null;
  $("best-note").textContent = bests.length
    ? `your fastest go at each part, out of all your saved runs, added up, and what that time would get you on momentum mod. on linear maps it's a bit optimistic: a fast part can leave you slower for the next one${priced ? "" : `. looking up what they're worth, ${many(pricing, "map")} to go…`}`
    : "your fastest go at each stage, added up. it needs two full runs on the same map that the game saved a replay of";
  $("best-order").hidden = bests.length < 2;
  // (in one go once they're all in, and not under somebody's cursor with every answer)
  const gain = (b) => (order === "points" && priced ? valued(b)?.already ? -1 : valued(b)?.gain ?? -1 : 0);
  const list = [...bests].sort((a, b) => (b.map === wanted) - (a.map === wanted) || gain(b) - gain(a));
  $("bests-more").hidden = list.length <= shown;
  $("bests").replaceChildren(...list.slice(0, shown).map((b) => {
    const key = `${b.map} ${b.runs} ${b.total}`, li = el("li", "lib-row fast-best"), box = boxes.get(key) || boxes.set(key, el("div", "fast-parts")).get(key), more = button("more", "", () => {
      open.has(b.map) ? open.delete(b.map) : open.add(b.map);
      show();
    });
    const show = () => {
      const on = open.has(b.map);
      more.textContent = on ? "[hide]" : "[each part]";
      more.setAttribute("aria-expanded", String(on));
      more.setAttribute("aria-label", `${b.map}: each part`);
      box.hidden = !on;
      if (on && !box.childElementCount) parts(b.map, box);
    };
    li.append(mapLink(b.map), ...worthText(b), el("span", "", "pb ", el("b", "lib-time", clock(b.pb.time))), el("span", "", "best possible ", el("b", "lib-time", clock(b.total))),
      el("span", "lib-date", b.gap > 0 ? `${b.gap.toFixed(3)} s to win${b.worst ? `, ${b.worst.lost.toFixed(3)} of it ${/^to /.test(b.worst.label) ? `on the way ${b.worst.label}` : `in ${b.worst.label}`}` : ""} · ${many(b.runs, "run")}` : `your pb has every best part · ${many(b.runs, "run")}`),
      el("span", "lib-do", more), box);
    show();
    return li;
  }));
}
async function parts(map, box) {
  box.replaceChildren(el("p", "surf-all-note", "one moment…"));
  try {
    const { best: b } = await say({ map });
    if (!b) return box.replaceChildren(el("p", "surf-all-note", "its runs aren't in the folder any more"));
    const alone = b.rows.some((r) => r.alone != null), usual = b.rows.some((r) => r.usual != null), note = el("span", "lib-say"), tell = (t) => (note.textContent = t);
    note.setAttribute("role", "status");
    const table = el("table", "lib-table", el("thead", "", el("tr", "", ...["", "your best", usual && "usually", "in your pb", "to win", alone && "that stage alone", ""].filter((x) => x !== false).map((t) => el("th", "", t)))),
      el("tbody", "", ...b.rows.map((r, i) => el("tr", i === b.worst ? "worst" : "", el("td", "", r.label), el("td", "", r.secs == null ? "–" : clock(r.secs)), usual && el("td", "", r.usual == null ? "–" : clock(r.usual)), el("td", "", r.pb == null ? "–" : clock(r.pb)), el("td", r.lost > 0 ? "lib-lost" : "", r.lost == null ? "–" : r.lost > 0 ? r.lost.toFixed(3) : "0"), alone && el("td", "", r.alone == null ? "–" : clock(r.alone)),
        el("td", "", r.lost > 0 && Object.assign(button("more", "[practice]", async (ev) => {
          ev.target.disabled = true;
          note.textContent = "adding it…";
          try {
            const said = await say({ add: { map, i } });
            note.textContent = `${r.label}: ${said.already ? "it's on the list already" : "added to the list"}`;
            load();
          } catch (err) {
            note.textContent = err.message;
          }
        }), { ariaLabel: `practice ${r.label}` }))))));
    // (my pb in 3d, with the best stages of every run put together as a ghost, or that on its own)
    const joined = async (alone) => {
      for (const x of [race3d, look]) x.disabled = true;
      tell("putting your best stages together…");
      try {
        const g = await say({ join: map });
        if (alone) race({ hash: g.hash, map: g.map }, []);
        else await watch([g.pb], tell, { ghosts: [{ hash: g.hash, time: g.time, label: "my best stages" }] });
      } catch (err) {
        tell(`couldn't do it :( ${err.message}`);
      }
      for (const x of [race3d, look]) x.disabled = false;
    };
    const race3d = button("mm-vs-go", "race your best stages ▶", () => joined(false)), look = button("more", "[watch them on their own]", () => joined(true));
    race3d.title = "your pb in 3d, with your best go at each stage as one ghost. it jumps a little where two runs meet";
    const far = b.shaky == null ? null : b.rows[b.shaky], where = far && (/^to /.test(far.label) ? `on the way ${far.label}` : `in ${far.label}`);
    box.replaceChildren(table, usual ? el("p", "surf-all-note", `usually is the middle one of your last ${many(Math.min(20, b.runs), "saved run")}${b.usual == null ? "" : `: ${clock(b.usual)} for the whole map`}.${far ? ` you're the furthest off your best ${where}: ${signed(far.usual - far.secs)} most of the time` : ""}`) : "", el("div", "lib-actions", b.gap > 0 && race3d, b.gap > 0 && look, note));
  } catch (err) {
    box.replaceChildren(el("p", "surf-all-note", `couldn't work it out right now :( ${err.message} `, button("more", "[try again]", () => parts(map, box))));
  }
}
$("bests-more").addEventListener("click", () => ((shown += 24), drawBests()));
choices($("best-order"), [["points", "most points"], ["time", "most time"]], order, (k) => ((order = k), drawBests()));

// ── my starts ──
const records = new Map(), STARTS = 60, AT_A_TIME = 10; // map → the record's start (src/speed.js), null: there's none to go by
let startsShown = 8, asking = 0;
async function lookAtStarts() {
  if (asking) return;
  const missed = new Set(), next = () => d.starts.slice(0, STARTS).filter((s) => !records.has(s.map) && !missed.has(s.map));
  for (let todo = next(); todo.length; todo = next()) {
    asking = todo.length;
    drawStarts();
    const some = todo.slice(0, AT_A_TIME), got = await say({ starts: some.map((s) => s.map) }).catch(() => null);
    for (const s of some) got ? records.set(s.map, got[s.map] ?? null) : missed.add(s.map);
  }
  asking = 0;
  drawStarts();
}
// (the last played first until all the records are in)
function drawStarts() {
  const { starts } = d, known = starts.filter((s) => records.get(s.map)?.speed), behind = (s) => (records.get(s.map).mine ? 0 : records.get(s.map).speed - s.usual);
  const list = asking ? known : known.sort((a, b) => behind(b) - behind(a)), off = list.map(behind).sort((a, b) => a - b), mid = off[off.length >> 1];
  $("starts-note").textContent = !starts.length ? "how fast you leave the start next to the record. it needs full runs that the game saved a replay of"
    : `how fast you go when you leave the start, next to the record, the worst ones first. it's usually easier to fix than a ramp, and you have that speed on the first one.${asking ? ` looking at the records, ${many(asking, "map")} to go…` : !list.length ? " the records couldn't be read right now" : list.length > 2 ? ` on most maps you're ${mid > 0 ? `about ${mid} u/s slower than the record` : "as fast as the record"}` : ""}`;
  $("starts-more").hidden = list.length <= startsShown;
  $("starts").replaceChildren(...list.slice(0, startsShown).map((s) => {
    const wr = records.get(s.map), by = behind(s), note = el("span", "lib-say"), go = button("more", "[practice ▶]", () => watch([s.pb.id], (t) => (note.textContent = t), { ghosts: [wr.mine ? null : { hash: wr.hash, time: wr.time, label: `wr ${wr.by}` }], more: "&a=0&b=4" }));
    go.title = "loops the first four seconds of your pb in 3d, with the record as a ghost";
    note.setAttribute("role", "status");
    return el("li", "lib-row fast-best fast-start", mapLink(s.map), el("b", by > 5 ? "lib-lost" : "", wr.mine ? "it's your record" : by > 0 ? `−${by} u/s` : by ? `+${-by} u/s` : "as fast"), el("span", "", s.runs > 2 ? "usually " : "", el("b", "lib-time", `${s.usual} u/s`)), el("span", "", "the wr ", el("b", "lib-time", `${wr.speed}`)),
      el("span", "lib-date", `${s.pb.speed} in your pb${s.runs > 1 ? `, your best was ${s.best} · ${many(s.runs, "run")}` : ""}`), note, el("span", "lib-do", go));
  }));
}
$("starts-more").addEventListener("click", () => ((startsShown += 24), drawStarts()));

// ── am I getting better? ──
const MOVES = {
  sync: { name: "sync", unit: "%", about: "how much of your turning in the air has only the right strafe key held" },
  gain: { name: "gain", unit: "%", about: "how much of the speed perfect strafing would win you get" },
  swap: { name: "clean key swaps", unit: "%", about: "changes of direction where the key and the mouse change together (within 2 ticks)" },
  angle: { name: "good strafe angle", unit: "%", about: "strafing at an angle that wins at least half of what's possible" },
  board: { name: "boarding angle", unit: "°", less: true, about: "how steeply you land on ramps. lower is better" },
};
const AROUND = 10; // runs in the line's average
let kind = "sync";
const drawn = (k, v) => `${v.toFixed(1)}${MOVES[k].unit}`;
function drawMoves() {
  const { moves, left } = d.study, going = left ? ` looking at your runs: ${fmt(left)} to go…` : "";
  $("moves-note").textContent = moves.length < 2 ? going.trim() || "this needs a few full runs that the game saved a replay of" : `${MOVES[kind].about}. each dot is a run, the line is the average of the last ${AROUND}. maps differ a lot, so look at the line and not at one run.${going}`;
  const used = moves.length >= 2;
  for (const id of ["moves", "moves-chart"]) $(id).hidden = !used;
  $("moves-table").hidden = !used;
  if (!used) return;
  $("moves").replaceChildren(...Object.entries(MOVES).map(([k, m]) => {
    const all = moves.map((r) => r[k]).filter((v) => v != null), size = Math.max(1, Math.min(20, all.length >> 1)), now = all.slice(-size), before = all.slice(-size * 2, -size);
    if (!now.length) return "";
    // (one run that has this number: nothing to put it next to)
    const some = before.length > 0, by = some ? mean(now) - mean(before) : 0, same = Math.abs(by) < 0.05, good = by > 0 !== !!m.less;
    const b = button("fast-stat", "", () => ((kind = k), drawMoves(), $("moves").querySelector('[aria-pressed="true"]').focus()));
    b.append(el("span", "", m.name), el("b", "", drawn(k, mean(now))), el("small", same ? "" : good ? "lib-won" : "lib-lost", !some ? "only one run so far" : same ? "same as before" : `${by > 0 ? "+" : "−"}${Math.abs(by).toFixed(1)} ${good ? "better" : "worse"}`));
    b.setAttribute("aria-pressed", String(k === kind));
    if (some) b.title = `the last ${many(size, "run")} against the ${size} before`;
    return b;
  }).filter(Boolean));
  const of = moves.filter((r) => r[kind] != null);
  $("moves-chart").replaceChildren(...(of.length ? [chart({
    points: of.map((r) => ({ y: r[kind], date: r.date, tip: [drawn(kind, r[kind]), `${r.map} ${clock(r.time)}`, day(r.date)] })),
    line: of.map((_, i) => (i < Math.min(AROUND, of.length) - 1 && i < 2 ? null : mean(of.slice(Math.max(0, i - AROUND + 1), i + 1).map((r) => r[kind])))),
    text: (v) => `${+v.toFixed(1)}${MOVES[kind].unit}`, label: `${MOVES[kind].name}, ${many(of.length, "run")} from oldest to newest`,
  })] : []));
  const months = Map.groupBy(moves, (r) => new Date(r.date).toLocaleDateString("en-US", { month: "short", year: "numeric" }).toLowerCase());
  $("moves-table").replaceChildren(el("summary", "", "month by month"), el("table", "lib-table", el("thead", "", el("tr", "", ...["", "runs", ...Object.values(MOVES).map((m) => m.name)].map((t) => el("th", "", t)))),
    el("tbody", "", ...[...months].reverse().map(([m, rs]) => el("tr", "", el("td", "", m), el("td", "", fmt(rs.length)), ...Object.keys(MOVES).map((k) => {
      const v = rs.map((r) => r[k]).filter((x) => x != null);
      return el("td", "", v.length ? drawn(k, mean(v)) : "–");
    }))))));
}

// ── what keeps coming back ──
const HABITS = {
  climb: ["you lose speed riding up ramps", "aim flatter along the ramp, and come off it as soon as it stops pushing you"],
  landing: ["you lose speed landing on ramps", "come in along the ramp's slope, and board higher up when you can"],
  hit: ["you clip walls and edges", "leave a bit more room there: a slightly wider line costs less than the hit"],
  steer: ["you turn too much in the air", "one smooth turn to where you're going, without coming back"],
  line: ["you're far off the record's line", "race the record as a ghost, and copy where it leaves each ramp"],
  "key:ws": ["you hold w or s in the air", "it costs you strafe speed: only a or d once you've left the ramp"],
  "key:overlap": ["you hold a and d together", "they cancel out: let go of one before you press the other"],
  "key:noKey": ["you turn without a strafe key", "press the key on the side you're turning to, from the start of the turn"],
  "key:wrongKey": ["you strafe against your turn", "change the key together with the mouse, not after it"],
  "key:ground": ["you spend time on the ground", "jump the moment you land, or surf over it"],
};
function drawHabits() {
  const { habits, looked, left } = d.study;
  $("habits-note").textContent = looked ? `from your last ${many(looked, "run")}, each against its map's record.${left ? " still looking…" : ""}${habits.length ? "" : " nothing that comes back: every run had something else"}` : left ? "looking at your runs…" : "what costs you time in most of your runs. it needs full runs that the game saved a replay of, on maps with a record";
  $("habits").replaceChildren(...habits.filter((h) => HABITS[h.kind]).slice(0, 6).map((h) => {
    const [what, fix] = HABITS[h.kind], key = h.kind.startsWith("key:"), note = el("span", "lib-say"), { worst } = h;
    return el("li", "", el("div", "fast-habit", el("b", "", what), el("span", "lib-date", `in ${h.runs} of ${looked} runs · ${key ? `${h.secs.toFixed(1)} s in all` : `cost about ${h.secs.toFixed(1)} s, ${many(h.n, "time")}`}`)),
      el("div", "fast-share", Object.assign(el("i"), { style: `width: ${(100 * h.runs) / looked}%` })), el("p", "", `${fix}.`),
      el("p", "lib-date", `worst: ${worst.map} at ${clock(worst.at)} `, button("more", "[see it ▶]", () => watch([worst.id], (t) => (note.textContent = t), { more: `&t=${round(Math.max(0, worst.at - 1))}` })), " ", note));
  }));
}

// ── start ──
let timer = 0;
async function load() {
  clearTimeout(timer);
  try {
    d = await say();
  } catch (err) {
    if (!d) $("practice-note").textContent = `couldn't look at your runs :( ${err.message}. it tries again by itself`;
    return void (timer = setTimeout(load, 10000));
  }
  // (each part only when it has changed: while the runs are looked at, this comes by every few seconds)
  for (const [k, what, draw] of [["practice", d.practice, drawPractice], ["bests", d.bests, () => (drawBests(), price())], ["starts", d.starts, () => (drawStarts(), lookAtStarts())], ["study", d.study, () => (drawMoves(), drawHabits())]]) {
    const now = JSON.stringify(what);
    if (was[k] !== now) draw(), (was[k] = now);
  }
  if (d.study.left) timer = setTimeout(load, 3000);
}
addEventListener("app-replays", load);
await load();
if (wanted) $("best").scrollIntoView();
