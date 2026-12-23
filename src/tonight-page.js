// Tonight (/surf?tonight): a short list of maps to play, ticked off as they're done, and what was played, as a picture to
// share. What's in both is worked out in src/session.js.
import { isTonight, long, pickFrom, sessions } from "/__app/session.js";
import { recommend as ksfRecommend } from "/surf-ksf.js";
import { stagesLeft } from "/surf-depth.js";

const { app } = document.documentElement.dataset;
const $ = (id) => document.getElementById(id);
const el = (tag, className = "", ...kids) => {
  const n = document.createElement(tag);
  if (className) n.className = className;
  n.append(...kids.filter((k) => k != null && k !== false));
  return n;
};
const ask = async (path, what) => {
  const d = await (await fetch(path, what ? { method: "POST", body: JSON.stringify(what) } : {})).json();
  if (d?.error) throw new Error(d.error);
  return d;
};
const none = () => null;
const stored = (k) => {
  try {
    return localStorage.getItem(k);
  } catch {
    return null;
  }
};
const fmt = (n) => Number(n).toLocaleString("en-US");
const SYS = stored("surf-points-system") || stored("surf-points-default") || "mm", SYS_NAME = { ksf: "ksf v2", ksf1: "ksf v1", mm: "momentum v1" }[SYS] || "";
const NAMES = { momentum: "momentum mod", ksf: "ksf" };
// every map with my time on ksf: the list and what was played both go by it, so it's asked for once a minute at most
let records = null, asked = 0;
function ksfRecords() {
  if (!records || Date.now() - asked > 60000) {
    asked = Date.now();
    const r = records = ask("/api/surf?ksf-records=").catch(none).then((d) => {
      if (!d?.maps && records === r) records = null;
      return d?.maps ? d : null;
    });
  }
  return records;
}
// a row of [buttons], one of them on
function choices(box, options, on, does) {
  box.replaceChildren(...options.map(([k, name]) => {
    const b = Object.assign(el("button", "more", `[${name}]`), { type: "button" });
    b.setAttribute("aria-pressed", String(k === on));
    b.addEventListener("click", () => {
      for (const x of box.children) x.setAttribute("aria-pressed", String(x === b));
      does(k);
    });
    return b;
  }));
}

// ── the list ──
const FROM_KEY = "app-tonight-from";
let list = null, turn = 0, from = ["momentum", "ksf"].find((k) => k === stored(FROM_KEY)) || "both";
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
    const href = x.game === "ksf" ? `/surf/ksf-maps?q=${encodeURIComponent(x.map)}` : `/surf/map/${encodeURIComponent(x.map.toLowerCase())}`;
    return el("li", x.done ? "done" : "", box, el("span", "ton-what", Object.assign(el("a", "lib-map", x.map), { href }), el("small", "", `${x.why} · ${NAMES[x.game]}`)));
  }));
  $("list-note").textContent = !items.length ? "a few maps from your goals, what you've almost finished, where you're closest to a better place, and what's next" : left ? `${left} to go` : "all done, nice";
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
const FROM = {
  async momentum() {
    const goals = goalsOf(), keyOf = (g) => (g.kind === "place" ? `${g.map}:${g.place}` : g.map);
    const [rec, states] = await Promise.all([
      ask("/api/surf?recommend=").catch(none),
      goals.length ? ask(`/api/surf?goals=${encodeURIComponent([...new Set(goals.map(keyOf))].sort().join(","))}`).catch(none) : null,
    ]);
    const todo = goals.filter((g) => {
      const s = states?.goals?.[keyOf(g)];
      return s && !s.missing && !s.error && !(g.kind === "place" ? s.done : s.pb?.secs <= g.secs);
    });
    return {
      goals: todo.map((g) => ({ map: g.map, game: "momentum", why: `your goal: ${g.kind === "place" ? { top10: "top 10", wr: "the wr" }[g.place] || g.place : `under ${g.secs} s`}` })),
      improve: (rec?.improve || []).map((m) => ({ map: m.map, game: "momentum", why: faster(m.gap, m.target?.label || "a better place", m.tier) })),
      next: (rec?.next?.level || []).slice(0, 20).map((m) => ({ map: m.map, game: "momentum", why: `not finished yet, at your level · t${m.tier}` })),
    };
  },
  async ksf() {
    const all = await ksfRecords();
    if (!all?.maps) return {};
    const rec = ksfRecommend(all);
    return {
      almost: rec.almost.slice(0, 20).map((m) => ({ map: m.map, game: "ksf", why: `almost finished: ${stagesLeft(m) ? `${stagesLeft(m)} stage${stagesLeft(m) === 1 ? "" : "s"} left` : "only a full run left"} · t${m.tier}` })),
      // (ksf doesn't say where its groups end: those are estimates)
      improve: [...rec.top, ...rec.groups, ...rec.wr].sort((a, b) => a.of - b.of).slice(0, 20).map((u) => ({ map: u.r.map, game: "ksf", why: faster(u.gap, u.to === "wr" ? "the wr" : u.to, u.r.tier, u.about) })),
      next: rec.next.level.slice(0, 20).map((m) => ({ map: m.map, game: "ksf", why: `not finished yet, at your level · t${m.tier}` })),
    };
  },
};
let making = 0;
async function make() {
  const b = $("list-new"), mine = ++making, games = from === "both" ? ["momentum", "ksf"] : [from];
  b.disabled = true;
  $("list-note").textContent = "picking maps…";
  const kinds = await Promise.all(games.map((g) => FROM[g]().catch(() => ({}))));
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
    return void ($("list-note").textContent = `couldn't find ${from === "both" ? "" : `${NAMES[from]} `}maps for a list right now, try again in a bit`);
  }
  list = { items: made };
  drawList();
  await ask("/__app/tonight", { items: made }).catch(none);
}
// which game's maps: one of them or both. It's remembered, and a list that's there is made again
function drawFrom() {
  choices($("list-from"), [["both", "both"], ["momentum", NAMES.momentum], ["ksf", NAMES.ksf]], from, (k) => {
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

// ── what was played ──
const label = (p) => (p.rank === 1 ? "wr" : p.rank && p.rank <= 10 ? `#${p.rank}` : p.group || (p.rank ? `#${fmt(p.rank)}` : ""));
async function pbs() {
  const [all, mine, onKsf] = await Promise.all([ask("/api/surf?all=1").catch(none), ask("/api/surf").catch(none), ksfRecords()]);
  const recent = new Map((mine?.momentum?.recent || []).map((r) => [`${r.map} ${r.time}`, r])), rows = all?.momentum?.maps || mine?.momentum?.recent || [];
  const gain = (r) => {
    const x = recent.get(`${r.map} ${r.time}`);
    return (SYS === "ksf" ? x?.pbGain : x?.pbGainBy?.[SYS]?.gain) ?? null;
  };
  // (ksf's times come with its half of my stats: what each map brought in the last day is in the points)
  const changes = new Map((mine?.ksf?.points?.gained?.day?.changes || []).filter((c) => c.mine).map((c) => [c.map, c.points]));
  const ksf = (onKsf?.maps || mine?.ksf?.recent || []).filter((r) => r.time && r.date);
  if (!all && !mine && !onKsf) throw new Error("your pbs couldn't be read");
  return [
    ...rows.filter((r) => r.date).map((r) => ({ game: "momentum", map: r.map, time: r.time, date: r.date, rank: r.rank, group: r.group, gain: gain(r) })),
    ...ksf.map((r) => ({ game: "ksf", map: r.map, time: r.time, date: r.date, rank: r.label === "wr" || r.label === "rank 1" ? 1 : Number(/^rank (\d+)$/.exec(r.label || "")?.[1]) || null, group: /^g\d$/.test(r.label || "") ? r.label : null, gain: changes.get(r.map) ?? null })),
  ];
}
const numbers = (s) => [
  [fmt(s.maps.length), s.maps.length === 1 ? "map" : "maps"], [fmt(s.pbs.length), s.pbs.length === 1 ? "new pb" : "new pbs"],
  ...["momentum", "ksf"].filter((g) => s.points[g] != null).map((g) => [`${s.points[g] >= 0 ? "+" : "−"}${fmt(Math.abs(s.points[g]))}`, g === "ksf" ? "ksf points" : `points (${SYS_NAME})`]),
  [long(s.to - s.from), "played"],
];
const when = (s) => new Date(s.from).toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" }).toLowerCase();
function picture(s, name, game) {
  const W = 1200, rows = s.pbs.slice(0, 6), H = 330 + Math.max(1, rows.length) * 52 + 60, c = Object.assign(document.createElement("canvas"), { width: W, height: H }), g = c.getContext("2d");
  const text = (t, x, y, size, colour, weight = 700, align = "left") => {
    g.font = `${weight} ${size}px "JetBrains Mono", monospace`;
    g.fillStyle = colour;
    g.textAlign = align;
    g.fillText(t, x, y);
  };
  const fit = (t, size, width, weight = 700) => {
    g.font = `${weight} ${size}px "JetBrains Mono", monospace`;
    while (t.length > 1 && g.measureText(t).width > width) t = `${t.slice(0, -2)}…`;
    return t;
  };
  g.fillStyle = "#1b1a1b";
  g.fillRect(0, 0, W, H);
  g.fillStyle = "#e889d8";
  g.fillRect(0, 0, W, 8);
  text(fit(name ? `${name}'s surf session` : "surf session", 44, 1080, 800), 60, 92, 44, "#ece5e1", 800);
  text(`${when(s)} · ${NAMES[game]}`, 60, 132, 24, "#a89a95", 500);
  const all = numbers(s), each = (W - 120) / all.length;
  all.forEach(([n, what], i) => {
    text(fit(n, 44, each - 16, 800), 60 + i * each, 218, 44, "#e889d8", 800);
    text(fit(what, 19, each - 16, 500), 60 + i * each, 250, 19, "#a89a95", 500);
  });
  if (!rows.length) text("no new pbs, but the runs count", 60, 334, 24, "#a89a95", 500);
  rows.forEach((p, i) => {
    const y = 334 + i * 52;
    text(fit(p.map, 26, 520), 60, y, 26, "#ece5e1");
    text(p.time, 760, y, 26, "#ece5e1", 500, "right");
    text(label(p), 800, y, 24, p.rank && p.rank <= 10 ? "#e889d8" : "#a89a95");
  });
  if (s.pbs.length > rows.length) text(`and ${s.pbs.length - rows.length} more`, W - 60, H - 30, 20, "#a89a95", 500, "right");
  text("ibemeowing.xyz/surf", 60, H - 30, 20, "#8b7f7b", 500);
  return c;
}
let game = null, drawing = 0; // the game whose session was asked for, or null: momentum's, and ksf's when there's none there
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
  const now = isTonight(s);
  $("was").textContent = now ? "what you played" : "the last time you played";
  $("session-note").textContent = `${when(s)}, on ${NAMES[on]}. ${s.runs ? "from the replays the game saved and your new pbs" : "from your new pbs"}, so time before the first run or on maps you didn't finish isn't in it`;
  await document.fonts.load('700 26px "JetBrains Mono"').catch(none);
  if (mine !== drawing) return;
  const c = picture(s, name, on), note = el("span", "lib-say"), blob = new Promise((r) => c.toBlob(r, "image/png"));
  const b = (text, does) => {
    const x = Object.assign(el("button", "mm-vs-go", text), { type: "button" });
    x.addEventListener("click", does);
    return x;
  };
  c.className = "ton-picture";
  c.setAttribute("role", "img");
  c.setAttribute("aria-label", numbers(s).map((x) => x.join(" ")).join(", "));
  $("session").replaceChildren(c, el("div", "lib-actions",
    b("copy picture", async () => {
      note.textContent = await navigator.clipboard.write([new ClipboardItem({ "image/png": await blob })]).then(() => "copied: paste it anywhere", () => "couldn't copy it, save it instead");
    }),
    b("save picture", async () => {
      const a = Object.assign(document.createElement("a"), { href: URL.createObjectURL(await blob), download: `surf-${on === "ksf" ? "ksf-" : ""}${new Date(s.from).toLocaleDateString("en-CA")}.png` });
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 60000);
    }), note),
    el("p", "surf-all-note", `maps: ${s.maps.slice(0, 20).map((m) => m.map + (m.runs > 1 ? ` (${m.runs} runs)` : "")).join(", ")}${s.maps.length > 20 ? ` and ${s.maps.length - 20} more` : ""}`));
}

const d = await ask("/__app/tonight").catch(() => ({ runs: [] }));
list = d.list || null;
drawFrom();
drawList();
drawSession(d.runs, d.name).catch((err) => ($("session-note").textContent = `couldn't add it up right now :( ${err.message}`));
addEventListener("app-replays", async () => {
  const again = await ask("/__app/tonight").catch(none);
  if (again) drawSession(again.runs, again.name).catch(none);
});
