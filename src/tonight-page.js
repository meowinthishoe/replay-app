// Tonight (/surf?tonight): a short list of maps to play, ticked off as they're done, and what was played, as a picture to
// share. What's in both is worked out in src/session.js.
import { gainIn, isTonight, long, pickFrom, secsOf, sessions } from "/__app/session.js";
import { groupEnd, groupEnds, recommend as ksfRecommend } from "/surf-ksf.js";
import { stagesLeft } from "/surf-depth.js";
import { $, INK, ask, board, button, choices, el, fmt, none, numbersOn, sharing, stored } from "/__app/kit.js";
import { SYS, SYS_NAMES, ksfRecords, pbs, pickSys } from "/__app/pbs.js";
import { fromKsf, fromMomentum } from "/__app/both.js";
import { random, warmup } from "/__app/random-page.js";
import { forTwo } from "/__app/two.js";

const { app } = document.documentElement.dataset;
const NAMES = { momentum: "momentum mod", ksf: "ksf" };

// ── the list ──
const FROM_KEY = "app-tonight-from";
// (my own lists of maps too, as "list:<id>": src/lists.js)
const lists = (await ask("/__app/lists").catch(none))?.lists?.filter((l) => l.maps.length) || [], listOf = (k) => lists.find((l) => `list:${l.id}` === k);
let list = null, turn = 0, from = ["momentum", "ksf", ...lists.map((l) => `list:${l.id}`)].find((k) => k === stored(FROM_KEY)) || "both";
function drawList() {
  const items = list?.items || [], left = items.filter((x) => !x.done).length;
  $("list").replaceChildren(...items.map((x, i) => {
    const box = Object.assign(document.createElement("input"), { type: "checkbox", checked: x.done, id: `ton-${i}` });
    box.setAttribute("aria-label", `${x.map}: done`);
    box.addEventListener("change", async () => {
      x.done = box.checked;
      drawList();
      $(`ton-${i}`).focus();
      await ask("/__app/tonight", { items, keep: true }).catch(none);
    });
    const href = x.game === "ksf" ? `/surf?ksf-map=${encodeURIComponent(x.map)}` : `/surf/map/${encodeURIComponent(x.map.toLowerCase())}`;
    return el("li", x.done ? "done" : "", box, el("span", "ton-what", Object.assign(el("a", "lib-map", x.map), { href }), el("small", "", `${x.why} · ${NAMES[x.game]}`)));
  }));
  $("list-note").textContent = !items.length ? "a few maps from your goals, what you're faster on in the other game, what you've almost finished, where you're closest to a better place, and what's next" : left ? `${left} to go` : "all done, nice";
  $("list-new").textContent = items.length ? "[another list]" : "[make a list]";
}
const goalsOf = () => {
  try {
    return (JSON.parse(stored("surf-goals") || "{}")[/^\d+$/.test(app) ? app : "me"] || []).filter((g) => g.map);
  } catch {
    return [];
  }
};
const faster = (gap, to, tier, about) => `${gap < 0.0015 ? "a hair" : `${about ? "about " : ""}${gap.toFixed(about ? 1 : 3).replace(/^0\.0$/, "0.1")} s`} faster is ${to} · t${tier}`;
// where the other game has my better time
const both = (game) => ask("/__app/both", { game, sys: SYS }).catch(() => ({ rows: [] }));
const others = (list, game) => list.filter((x) => x.gain > 0).slice(0, 20).map((x) => ({ map: x.map, game, why: `${x.why}${x.tier == null ? "" : ` · t${x.tier}`}` }));
const FROM = {
  async momentum() {
    const goals = goalsOf(), keyOf = (g) => (g.kind === "place" ? `${g.map}:${g.place}` : g.map);
    const [rec, states, times] = await Promise.all([
      ask("/api/surf?recommend=").catch(none),
      goals.length ? ask(`/api/surf?goals=${encodeURIComponent([...new Set(goals.map(keyOf))].sort().join(","))}`).catch(none) : null,
      both("momentum"),
    ]);
    const todo = goals.filter((g) => {
      const s = states?.goals?.[keyOf(g)];
      return s && !s.missing && !s.error && !(g.kind === "place" ? s.done : s.pb?.secs <= g.secs);
    });
    return {
      goals: todo.map((g) => ({ map: g.map, game: "momentum", why: `your goal: ${g.kind === "place" ? { top10: "top 10", wr: "the wr" }[g.place] || g.place : `under ${g.secs} s`}` })),
      other: others(fromKsf(times.rows, SYS, times.finish), "momentum"),
      improve: (rec?.improve || []).map((m) => ({ map: m.map, game: "momentum", why: faster(m.gap, m.target?.label || "a better place", m.tier) })),
      next: (rec?.next?.level || []).slice(0, 20).map((m) => ({ map: m.map, game: "momentum", why: `not finished yet, at your level · t${m.tier}` })),
    };
  },
  async ksf() {
    const [all, times] = await Promise.all([ksfRecords(), both("ksf")]);
    if (!all?.maps) return {};
    const rec = ksfRecommend(all);
    return {
      other: others(fromMomentum(times.rows, all, { groupEnd, groupEnds }), "ksf"),
      almost: rec.almost.slice(0, 20).map((m) => ({ map: m.map, game: "ksf", why: `almost finished: ${stagesLeft(m) ? `${stagesLeft(m)} stage${stagesLeft(m) === 1 ? "" : "s"} left` : "only a full run left"} · t${m.tier}` })),
      // (ksf doesn't say where its groups end: those are estimates)
      improve: [...rec.top, ...rec.groups, ...rec.wr].sort((a, b) => a.of - b.of).slice(0, 20).map((u) => ({ map: u.r.map, game: "ksf", why: faster(u.gap, u.to === "wr" ? "the wr" : u.to, u.r.tier, u.about) })),
      next: rec.next.level.slice(0, 20).map((m) => ({ map: m.map, game: "ksf", why: `not finished yet, at your level · t${m.tier}` })),
    };
  },
};
// ── for two ── with somebody I follow: { key, name, momentum: their id, ksf: their steam }, or null: just me
let withWho = null;
const both2 = (maps) => (maps || []).filter((m) => typeof m.diff === "number").map((m) => ({ map: m.map, tier: m.tier, diff: m.diff, me: secsOf(m.me?.time ?? m.me) })), names = (...lists) => new Set(lists.flat().map((m) => m.map.toLowerCase()));
const TWO = {
  async momentum(p, only) {
    const [d, all] = await Promise.all([ask(`/api/surf?compare=${encodeURIComponent(p.momentum)}`), ask("/api/surf?maps=1")]), v = d.versus;
    return forTwo({ all: all.maps.filter((m) => m.ranked), me: names(v.maps, v.onlyMine), them: names(v.maps, v.onlyTheirs), both: both2(v.maps) }, { name: p.name, game: "momentum", only });
  },
  async ksf(p, only) {
    const [d, all] = await Promise.all([ask(`/api/surf?ksf=${encodeURIComponent(p.ksf)}&vs=1`), ksfRecords()]);
    return forTwo({ all: all.maps.map((m) => ({ map: m.map, tier: m.tier, finishers: m.fin })), me: names(all.maps.filter((m) => m.time)), them: names(d.maps.list), both: both2(d.vs.maps) }, { name: p.name, game: "ksf", only });
  },
};
let making = 0;
async function make() {
  const own = listOf(from), b = $("list-new"), mine = ++making, p = withWho, picked = own ? [own.game] : from === "both" ? ["momentum", "ksf"] : [from], known = (g) => !p || p[g] != null;
  // (with somebody who's only on the other game: that one)
  const games = picked.some(known) || own ? picked.filter(known) : ["momentum", "ksf"].filter(known);
  b.disabled = true;
  $("list-note").textContent = p ? `picking maps for you and ${p.name}… the first time can take a while` : "picking maps…";
  const kinds = await Promise.all(games.map((g) => (p ? TWO[g](p, own && names(own.maps.map((map) => ({ map })))).catch(() => ({})) : own ? { goals: own.maps.map((map) => ({ map, game: g, why: `from “${own.name}”` })) } : FROM[g]().catch(() => ({})))));
  if (mine !== making) return; // (another game was picked meanwhile)
  const made = pickFrom(Object.fromEntries(games.map((g, i) => [g, kinds[i]])), turn++);
  b.disabled = false;
  if (!made.length) {
    // (the list that was there stays, unless it has maps of a game that isn't wanted now)
    if (list?.items?.some((x) => !games.includes(x.game))) {
      list = null;
      ask("/__app/tonight", { items: [] }).catch(none);
    }
    drawList();
    if (p) return void ($("list-note").textContent = games.length ? `couldn't find maps for you and ${p.name} right now` : `${p.name} isn't known on ${NAMES[own.game]}, and that's what “${own.name}” is for`);
    return void ($("list-note").textContent = `couldn't find ${from === "both" ? "" : `${NAMES[from]} `}maps for a list right now, try again in a bit`);
  }
  list = { items: made };
  drawList();
  await ask("/__app/tonight", { items: made }).catch(none);
}
// which game's maps: one of them or both. It's remembered, and a list that's there is made again
function drawFrom() {
  choices($("list-from"), [["both", "both"], ["momentum", NAMES.momentum], ["ksf", NAMES.ksf], ...lists.map((l) => [`list:${l.id}`, l.name])], from, (k) => {
    if (k === from) return;
    from = k;
    turn = 0;
    try {
      localStorage.setItem(FROM_KEY, k);
    } catch {}
    if (list?.items?.length || $("list-new").disabled) make();
  });
}
$("list-new").addEventListener("click", make);
ask("/__app/following").then(({ people }) => {
  const who = people.map((p) => ({ key: p.key, name: p.name, momentum: p.id ?? null, ksf: p.steam ?? null }));
  $("list-with").hidden = !who.length || app === "nobody";
  choices($("list-with"), [["", "just me"], ...who.map((p) => [p.key, `with ${p.name}`])], "", (key) => {
    if (key === (withWho?.key || "")) return;
    withWho = who.find((p) => p.key === key) || null;
    turn = 0;
    make();
  });
}, none);

// ── what was played ──
const label = (p) => (p.rank === 1 ? "wr" : p.rank && p.rank <= 10 ? `#${p.rank}` : p.group || (p.rank ? `#${fmt(p.rank)}` : ""));
// the points system the picture is in: a press on its points is the next one. ksf's own points are only in one
const SYSTEMS = Object.keys(SYS_NAMES);
let sys = SYSTEMS.includes(SYS) ? SYS : "mm";
const nextSys = () => SYSTEMS[(SYSTEMS.indexOf(sys) + 1) % SYSTEMS.length], known = (s) => SYSTEMS.some((k) => gainIn(s, k) != null);
const pointsOf = (s) => {
  if (s.points.ksf != null) return [plus(s.points.ksf), "ksf points"];
  const g = gainIn(s, sys);
  return known(s) ? [g == null ? "–" : plus(g), `points (${SYS_NAMES[sys]})`] : null;
};
const plus = (n) => `${n >= 0 ? "+" : "−"}${fmt(Math.abs(n))}`;
const numbers = (s) => [
  [fmt(s.maps.length), s.maps.length === 1 ? "map" : "maps"], [fmt(s.pbs.length), s.pbs.length === 1 ? "new pb" : "new pbs"],
  ...[pointsOf(s)].filter(Boolean),
  [long(s.to - s.from).replace(/ (h|min)/g, (_, x) => x[0]), "played"], // ("7h 31m": longer is cut off in the picture)
];
const when = (s) => new Date(s.from).toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" }).toLowerCase();
function picture(s, name, game) {
  const W = 1200, rows = s.pbs.slice(0, 6), H = 330 + Math.max(1, rows.length) * 52 + 60, on = board(W, H), { c, text, fit } = on;
  text(fit(name ? `${name}'s surf session` : "surf session", 44, 1080, 800), 60, 92, 44, INK.text, 800);
  text(`${when(s)} · ${NAMES[game]}`, 60, 132, 24, INK.muted, 500);
  numbersOn(on, numbers(s), 218, W);
  if (!rows.length) text("no new pbs, but the runs count", 60, 334, 24, INK.muted, 500);
  rows.forEach((p, i) => {
    const y = 334 + i * 52;
    text(fit(p.map, 26, 520), 60, y, 26, INK.text);
    text(p.time, 760, y, 26, INK.text, 500, "right");
    text(label(p), 800, y, 24, p.rank && p.rank <= 10 ? INK.pink : INK.muted);
  });
  if (s.pbs.length > rows.length) text(`and ${s.pbs.length - rows.length} more`, W - 60, H - 30, 20, INK.muted, 500, "right");
  text("ibemeowing.xyz/surf", 60, H - 30, 20, INK.faint, 500);
  return c;
}
let game = null, drawing = 0, drawn = ""; // the game whose session was asked for, or null: momentum's, and ksf's when there's none there
async function drawSession(runs, name) {
  const both = sessions(runs, await pbs());
  $("session-from").hidden = !(both.momentum && both.ksf);
  const show = () => showSession(both, name).catch(() => ($("session-note").textContent = "couldn't draw it right now :("));
  choices($("session-from"), Object.entries(NAMES), both[game] ? game : "momentum", (k) => {
    game = k;
    show();
  });
  await showSession(both, name);
}
async function showSession(both, name) {
  const mine = ++drawing, on = both[game] ? game : both.momentum ? "momentum" : "ksf", s = both[on];
  if (!s) return void ($("session-note").textContent = "nothing yet: your runs and new pbs show up here");
  // (looked at again and nothing is new: it stays)
  const is = JSON.stringify([on, name, s, sys]);
  if (is === drawn) return;
  const now = isTonight(s);
  $("was").textContent = now ? "what you played" : "the last time you played";
  $("session-note").textContent = `${when(s)}, on ${NAMES[on]}. ${s.runs ? "from the replays the game saved and your new pbs" : "from your new pbs"}, so time before the first run or on maps you didn't finish isn't in it`;
  await document.fonts.load('700 26px "JetBrains Mono"').catch(none);
  if (mine !== drawing) return;
  const c = picture(s, name, on), had = $("session").contains(document.activeElement) && document.activeElement.id === "session-sys";
  let swap = "";
  if (on === "momentum" && known(s)) {
    const next = async () => {
      pickSys((sys = nextSys()));
      await showSession(both, name).catch(none);
    };
    swap = el("p", "", button("mm-pts-switch ton-sys", "", next));
    swap.firstChild.id = "session-sys";
    swap.firstChild.append(el("span", "", "points in"), " ", el("span", "mm-pts-sys", `${SYS_NAMES[sys]} ⇄`));
    swap.firstChild.title = `tap for ${SYS_NAMES[nextSys()]}`;
    swap.firstChild.setAttribute("aria-label", `points in ${SYS_NAMES[sys]}. switch to ${SYS_NAMES[nextSys()]}`);
    // (the number in the picture itself too)
    const onPoints = (ev) => {
      const { left, top, width } = c.getBoundingClientRect(), k = c.width / width, x = (ev.clientX - left) * k, y = (ev.clientY - top) * k, all = numbers(s), each = (c.width - 120) / all.length, i = all.findIndex(([, what]) => /^points/.test(what));
      return y > 160 && y < 270 && x >= 50 + i * each && x < 50 + (i + 1) * each;
    };
    c.addEventListener("mousemove", (ev) => (c.style.cursor = onPoints(ev) ? "pointer" : ""));
    c.addEventListener("click", (ev) => onPoints(ev) && next());
  }
  $("session").replaceChildren(swap, ...sharing(c, `surf-${on === "ksf" ? "ksf-" : ""}${new Date(s.from).toLocaleDateString("en-CA")}.png`, numbers(s).map((x) => x.join(" ")).join(", ")),
    el("p", "surf-all-note", `maps: ${s.maps.slice(0, 20).map((m) => m.map + (m.runs > 1 ? ` (${m.runs} runs)` : "")).join(", ")}${s.maps.length > 20 ? ` and ${s.maps.length - 20} more` : ""}`));
  drawn = is;
  if (had) $("session-sys")?.focus({ preventScroll: true });
}

const d = await ask("/__app/tonight").catch((err) => ({ runs: [], failed: err }));
list = d.list || null;
drawFrom();
drawList();
random(lists);
warmup();
(d.failed ? Promise.reject(d.failed) : drawSession(d.runs, d.name)).catch((err) => ($("session-note").textContent = `couldn't add it up right now :( ${err.message}`));
addEventListener("app-replays", async () => {
  const again = await ask("/__app/tonight").catch(none);
  if (again) drawSession(again.runs, again.name).catch(none);
});
