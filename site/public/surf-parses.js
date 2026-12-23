import { readRec } from "/surf-rec.js";
import { moveStats } from "/surf-parse-stats.js";
const STATS = [{ k: "sync", name: "sync", col: "sync", unit: "%", d: 1, sd: 1.65, about: "of the ticks turning in the air, the share with only the matching strafe key held" }, { k: "gain", name: "gain", col: "gain", unit: "%", d: 1, sd: 3.4, about: "speed won in the air, as a share of what perfect strafing would win" }, { k: "swap", name: "swap timing", col: "swap", unit: "%", d: 1, sd: 9, about: "changes of direction where the key changed within 2 ticks (0.03 s) of the mouse" }, { k: "error", name: "strafe angle error", unit: "°", d: 2, sd: 0.085, less: true, about: "how far the view is from the perfect strafe angle on average" }, { k: "angle", name: "strafe angle %", col: "angle", unit: "%", d: 1, sd: 3.7, about: "strafing ticks at an angle that wins at least half of what's possible" }, { k: "board", name: "boarding angle", col: "board", unit: "°", d: 1, sd: 0.69, less: true, about: "how hard ramps are hit on average: 0° is perfectly smooth" }, { k: "slam", name: "slam-free boards", unit: "%", d: 0, sd: 8.2, about: "ramps boarded at less than 5°" }, { k: "kept", name: "speed kept", unit: "%", d: 1, sd: 0.66, about: "speed leaving a ramp against boarding it, height counted in" }, { k: "yaw", name: "yaw speed match", unit: "%", d: 1, sd: 2.8, about: "how close the mouse's turning speed is to the perfect one" }, { k: "dead", name: "dead air ticks", unit: "%", d: 1, sd: 3, less: true, about: "time in the air that wins no speed" }];
const COLS = ["sync", "swap", "angle", "gain", "board"].map((k) => STATS.find((s) => s.k === k));
const GROUPS = [["top 10", 0, 0], ["g1", 0, 2.083], ["g2", 2.083, 4.167], ["g3", 4.167, 8.333], ["g4", 8.333, 16.667], ["g5", 16.667, 33.333], ["g6", 33.333, 66.667], ["no group", 66.667, 100]];
const AT_ONCE = 3;
const FOR_PLAYER = { maps: 5, looks: 10, others: 4 };
const tone = (v) => toneOf(Math.round(v * 10) / 10);
const toneOf = (n) => n >= 100 ? "p100" : n >= 99 ? "p99" : n >= 95 ? "p95" : n >= 75 ? "p75" : n >= 50 ? "p50" : n >= 25 ? "p25" : "p0";
const mean = (a) => a.reduce((s, v) => s + v, 0) / a.length;
const median = (a) => {
  const s = [...a].sort((x, y) => x - y), i = s.length >> 1;
  return s.length % 2 ? s[i] : (s[i - 1] + s[i]) / 2;
};
export const parseAt = (rank, of) => rank === 1 ? 100 : of >= rank ? Math.min(99, Math.floor(100 * (of - rank + 1) / of)) : null;
export function parseOf(label) {
  const rank = label === "wr" ? 1 : Number(/^rank (\d+)$/.exec(label)?.[1]);
  if (rank) return { parse: rank === 1 ? 100 : 99, group: "top 10", wr: rank === 1 };
  const g = GROUPS.find((x) => x[0] === label) || GROUPS.at(-1);
  return { parse: 100 - (g[1] + g[2]) / 2, group: g[0] };
}
export function score(stat, v, all) {
  const a = all.filter((x) => x != null);
  if (v == null || a.length < 3) return null;
  const mid = median(a), m = mean(a), own = a.reduce((s, x) => s + (x - m) ** 2, 0);
  const sd = Math.sqrt((6 * stat.sd ** 2 + own) / (6 + a.length - 1));
  const z = (v - mid) / sd * (stat.less ? -1 : 1);
  return Math.max(1, Math.min(99, Math.round(100 / (1 + Math.exp(-1.702 * z)))));
}
function sections(run) {
  const p = [...run.points, { label: "finish", time: run.time }];
  return p.slice(1).map((x, i) => ({ label: `${p[i].label} → ${x.label}`, secs: x.time - p[i].time })).filter((s) => s.secs > 0);
}
const boards = /* @__PURE__ */ new Map(), reads = /* @__PURE__ */ new Map();
const once = (map, key, get) => {
  if (!map.has(key)) map.set(key, get().catch((err) => {
    map.delete(key);
    throw err;
  }));
  return map.get(key);
};
const api = async (query) => {
  const d = await fetch(`/api/surf?${query}`).then((r) => r.json()).catch(() => ({ error: "couldn't reach the server, try again" }));
  if (d.error) throw new Error(d.error);
  return d;
};
const board = (map) => once(boards, map, () => api(`ksf-board=${encodeURIComponent(map)}`));
const read = (b, row) => once(reads, row.file, async () => {
  const res = await fetch(`/surf-runs/ksf/${b.speed}/${row.file}`);
  if (!res.ok) throw new Error("no replay");
  const { run, move } = readRec(await res.arrayBuffer(), { map: b.map, player: row.player, date: row.date, time: row.time, tickrate: b.tickrate, zone: 0 });
  return { stats: moveStats(move), sections: sections(run) };
});
async function each(list, fn, on) {
  const left = [...list];
  await Promise.all(Array.from({ length: AT_ONCE }, async () => {
    while (left.length && on()) await fn(left.shift());
  }));
}
export function mapParses(h) {
  const { el, fmt, shortDate, clock, track, avatar, renderMatches, openKsf } = h;
  const $ = (id) => document.getElementById(id);
  const note = (text) => el("p", "surf-all-note", text);
  const val = (stat, v) => v == null ? "–" : `${v.toFixed(stat.d)}${stat.unit}`;
  const setParam = (key, value) => {
    try {
      const u = new URL(location.href);
      u.searchParams.delete("ksf-parses");
      u.searchParams.delete("ksf-parses-player");
      if (key) u.searchParams.set(key, value);
      history.replaceState(history.state, "", u.href);
    } catch {
    }
  };
  let mapReq = 0;
  async function showMap(name) {
    const out = $("ksf-parses-map-out");
    name = String(name || "").trim().toLowerCase().replace(/^https?:\/\/ksf\.surf\/maps\/([^/?#]+).*$/, "$1").replace(/\s+/g, "_");
    if (!name) return;
    if (!name.startsWith("surf_")) name = `surf_${name}`;
    const req = ++mapReq, on = () => req === mapReq;
    $("ksf-parses-map").value = name;
    setParam("ksf-parses", name);
    track("ksf map parses", name.slice(0, 40));
    out.hidden = false;
    out.replaceChildren(note("looking up the map on ksf…"));
    let b;
    try {
      b = await board(name);
    } catch (err) {
      if (on()) out.replaceChildren(el("p", "surf-error", `couldn't load ${name} :( ${err.message}`));
      return;
    }
    if (!on()) return;
    const runs = b.rows.map((r) => ({ ...r, parse: parseAt(r.rank, b.finishers) }));
    const withFile = runs.filter((r) => r.file);
    const head = el("div", "kp-head");
    const title = el("a", "kp-map", b.map);
    title.href = `https://ksf.surf/maps/${encodeURIComponent(b.map)}`;
    title.target = "_blank";
    title.rel = "noopener noreferrer";
    const parts = b.parts ? `${b.parts} ${b.linear ? "checkpoint" : "stage"}${b.parts === 1 ? "" : "s"}` : "";
    head.append(title, el("span", "kp-sub", [b.tier && `tier ${b.tier}`, b.linear ? "linear" : "staged", parts, b.finishers && `${fmt(b.finishers)} finishers`, `wr ${clock(runs[0].time)}`].filter(Boolean).join(" · ")));
    const status = note("");
    status.setAttribute("role", "status");
    const box = el("div", "kp-scroll");
    box.tabIndex = 0;
    box.setAttribute("role", "region");
    box.setAttribute("aria-label", `the fastest runs on ${b.map}`);
    const table = el("table", "kp-table");
    box.append(table);
    out.replaceChildren(head, status, box, legend(), note("stats are scored against the other replays here, all of them top runs: 50 is usual for this map, and green or blue isn't bad. hover a number or a column's name for what it means. a run without stats has no replay on ksf"));
    const cols = [{ name: "#", title: "rank", get: (r) => r.rank }, { name: "name", left: true, get: (r) => r.player.toLowerCase() }, { name: "time", get: (r) => r.time }, { name: "date", cls: "kp-date", get: (r) => -(r.date || 0) }, { name: "parse", title: `the share of the map's ${b.finishers ? `${fmt(b.finishers)} ` : ""}finishers this run beats`, get: (r) => -r.parse * 1e6 + r.rank }, { name: "skill", title: `the average score of the run's ${STATS.length} stats: ${STATS.map((s) => s.name).join(", ")}`, get: (r) => -(r.skill ?? -1) }, { name: b.linear ? "checkpoints" : "stages", left: true, title: "each part of the map: 100 is the fastest of these runs, and 10 points come off for each 1% slower", get: (r) => -(r.parts ? mean(r.parts.map((p) => p.score)) : -1) }, ...COLS.map((s) => ({ name: s.col, title: `${s.name}: ${s.about}`, get: (r) => r.read?.stats[s.k] == null ? Infinity : r.read.stats[s.k] * (s.less ? 1 : -1) })), { name: "", title: "replay" }];
    let by = 0, back = false;
    const heads = el("tr");
    cols.forEach((c, i) => {
      const th = el("th", c.left ? "left" : c.cls || "");
      th.scope = "col";
      if (!c.get) th.append(el("span", "sr-only", c.title));
      else {
        const btn = el("button", "", c.name);
        btn.type = "button";
        btn.title = `${c.title ? `${c.title}. ` : ""}click to sort`;
        btn.addEventListener("click", () => {
          back = by === i && !back;
          by = i;
          draw();
        });
        th.append(btn);
      }
      heads.append(th);
    });
    const thead = el("thead"), tbody = el("tbody");
    thead.append(heads);
    table.append(thead, tbody);
    function work() {
      const got = runs.filter((r) => r.read);
      const best = {};
      for (const r of got) for (const s of r.read.sections) best[s.label] = Math.min(best[s.label] ?? Infinity, s.secs);
      for (const r of got) {
        r.scores = Object.fromEntries(STATS.map((s) => [s.k, score(s, r.read.stats[s.k], got.map((x) => x.read.stats[s.k]))]));
        const all = Object.values(r.scores).filter((v) => v != null);
        r.skill = all.length >= 6 ? Math.round(mean(all)) : null;
        r.parts = got.length < 3 ? null : r.read.sections.map((s) => ({ ...s, best: best[s.label], score: Math.max(0, Math.round(100 - 1e3 * (s.secs / best[s.label] - 1))) }));
      }
    }
    const cell = (text, cls = "", title2 = "") => {
      const td = el("td", cls, text);
      if (title2) td.title = title2;
      return td;
    };
    function line(r) {
      const tr = el("tr", r.me ? "me" : "");
      const who = el("td", "left kp-who");
      const name2 = el("button", `kp-name ${tone(r.parse)}`, r.player || "someone");
      name2.type = "button";
      name2.disabled = !r.me && !r.steam;
      name2.title = `${r.me ? "my" : `${r.player}'s`} parses on every map`;
      name2.addEventListener("click", () => {
        showTab("player");
        showPlayer(r.me ? "" : r.steam);
      });
      who.append(name2);
      const wait = r.file && !r.failed && !r.read ? "…" : "–";
      const scored = (n, text = String(n), title2 = "") => n == null ? cell(wait, "dim") : cell(text, tone(n), title2);
      const parts2 = el("td", "left kp-parts");
      if (r.parts) for (const p of r.parts) {
        const s = el("span", `kp-part ${tone(p.score)}`, String(p.score));
        s.title = `${p.label}: ${clock(p.secs)}${p.secs - p.best > 5e-4 ? `, ${(p.secs - p.best).toFixed(3)} s slower than the fastest here` : ", the fastest here"}`;
        parts2.append(s);
      }
      else parts2.append(el("span", "dim", wait));
      const play = el("td", "kp-play");
      if (r.file) {
        const a = el("a", "", "▶ replay");
        a.href = `/replay/ksf/${encodeURIComponent(b.map)}/${r.file}`;
        a.title = `watch ${r.me ? "my" : `${r.player}'s`} run`;
        a.addEventListener("click", (ev) => {
          if (ev.ctrlKey || ev.metaKey || ev.shiftKey) return;
          ev.preventDefault();
          track("ksf replay", b.map);
          openKsf(b.map, r.file, a);
        });
        play.append(a);
      }
      tr.append(cell(String(r.rank), "dim"), who, cell(clock(r.time)), cell(r.date ? shortDate(r.date) : "–", "dim kp-date"), cell(String(r.parse ?? "–"), `b ${tone(r.parse)}`), scored(r.skill), parts2, ...COLS.map((s) => {
        const v = r.read?.stats[s.k], n = r.scores?.[s.k];
        return v == null ? cell(wait, "dim") : cell(val(s, v), n == null ? "" : tone(n), `${s.name}: ${n == null ? "" : `scores ${n}. `}${s.about}`);
      }), play);
      return tr;
    }
    function draw() {
      if (!on()) return;
      work();
      const at = tbody.contains(document.activeElement) ? document.activeElement : null;
      const place = at && [runs.find((r) => r.tr === at.closest("tr")), at.tagName];
      const key = cols[by].get, cmp = (a, c) => a < c ? -1 : a > c ? 1 : 0;
      const list = [...runs].sort((x, y) => cmp(key(x), key(y)) * (back ? -1 : 1) || x.rank - y.rank);
      tbody.replaceChildren(...list.map((r) => r.tr = line(r)));
      if (place?.[0]) place[0].tr.querySelector(place[1])?.focus({ preventScroll: true });
      [...heads.children].forEach((th, i) => i === by ? th.setAttribute("aria-sort", back ? "descending" : "ascending") : th.removeAttribute("aria-sort"));
    }
    let done = 0;
    const say = () => status.textContent = !withFile.length ? "ksf has no replays of these runs, so there are only parses" : done < withFile.length ? `reading replays… ${done} of ${withFile.length}` : `the ${runs.length} fastest runs, ${runs.filter((r) => r.read).length} with a replay${runs.filter((r) => r.read).length < 3 ? " (too few to score)" : ""}. click a name for all their maps`;
    say();
    draw();
    await each(withFile, async (r) => {
      try {
        r.read = await read(b, r);
      } catch {
        r.failed = true;
      }
      done++;
      if (!on()) return;
      say();
      draw();
    }, on);
  }
  function legend() {
    const box = el("div", "kp-legend");
    for (const [name, n] of [["100", 100], ["99", 99], ["95-98", 95], ["75-94", 75], ["50-74", 50], ["25-49", 25], ["0-24", 0]]) box.append(el("span", tone(n), name));
    return box;
  }
  let playerReq = 0;
  async function showPlayer(who) {
    const out = $("ksf-parses-player-out"), req = ++playerReq, on = () => req === playerReq;
    who = String(who || "").trim().slice(0, 200);
    $("ksf-parses-who").value = who;
    setParam("ksf-parses-player", who);
    track("ksf player parses", who ? who.slice(0, 40) : "mine");
    out.hidden = false;
    out.replaceChildren(note("looking up their ksf maps…"));
    let d;
    try {
      d = await api(`ksf-parses=${encodeURIComponent(who)}`);
    } catch (err) {
      if (on()) out.replaceChildren(el("p", "surf-error", `couldn't find them :( ${err.message}`));
      return;
    }
    if (!on()) return;
    if (d.matches) return renderMatches(d.matches, out, (id) => showPlayer(`momentum:${id}`), d.total);
    if (d.player.steam && /^momentum:/.test(who)) setParam("ksf-parses-player", d.player.steam);
    const maps = d.maps.map((m) => ({ ...m, ...parseOf(m.label) }));
    const avg = (list) => list.length ? mean(list.map((m) => m.parse)) : null;
    const head = el("div", "mm-vs-who");
    const name = el(d.player.url ? "a" : "span", "mm-vs-name", d.player.name);
    if (d.player.url) {
      name.href = d.player.url;
      name.target = "_blank";
      name.rel = "noopener noreferrer";
    }
    const text = el("div", "mm-vs-who-text");
    text.append(name, el("span", "mm-vs-sub", d.self ? "that's me :3" : "on ksf"));
    head.append(...d.player.avatar ? [avatar(d.player.avatar, "mm-vs-pic")] : [], text);
    const tiles = el("div", "kp-tiles");
    const tile = (label, n, shown, sub) => {
      const t = el("div", "kp-tile");
      t.append(el("span", "kp-tile-name", label), el("b", n == null ? "dim" : tone(n), shown), el("span", "kp-tile-name", sub));
      tiles.append(t);
    };
    const linear = maps.filter((m) => m.linear), staged = maps.filter((m) => !m.linear), wrs = maps.filter((m) => m.wr).length;
    const count = (n, what) => `${fmt(n)} ${what}${n === 1 ? "" : "s"}`;
    tile("linear maps", avg(linear), avg(linear)?.toFixed(1) ?? "–", count(linear.length, "map"));
    tile("staged maps", avg(staged), avg(staged)?.toFixed(1) ?? "–", count(staged.length, "map"));
    tile("world records", wrs ? 100 : null, fmt(wrs), `of ${count(maps.length, "map")}`);
    const perf = el("div", "kp-panel");
    const all = avg(maps), mid = median(maps.map((m) => m.parse));
    const big = el("div", "kp-big");
    big.append(el("span", "kp-tile-name", "average parse ≈"), el("b", tone(all), all.toFixed(1)));
    const lines = el("div", "kp-lines");
    const stat = (label, n) => {
      const p = el("span", "", `${label}: `), v = el("b", n == null ? "dim" : tone(n), n == null ? "–" : n.toFixed(1));
      p.append(v);
      lines.append(p);
      return v;
    };
    stat("median parse", mid);
    const skill = stat("skill average", null);
    const top = el("div", "kp-top");
    top.append(big, lines);
    const bar = el("div", "kp-bar"), key = el("div", "kp-key");
    for (const [g, from, to] of GROUPS) {
      const n = maps.filter((m) => m.group === g).length;
      if (!n) continue;
      const t = tone(g === "top 10" ? 99 : Math.floor(100 - (from + to) / 2));
      const range = g === "top 10" ? "99-100" : `${Math.ceil(100 - to)}-${Math.floor(100 - from - 0.01)}`;
      const seg = el("span", `kp-seg ${t}`);
      seg.append(el("span", g.length > 2 ? "long" : "", g));
      seg.style.flexGrow = n;
      seg.title = `${g}: ${count(n, "map")}, a parse of ${range}`;
      bar.append(seg);
      const k = el("span", t);
      k.title = seg.title;
      k.append(el("i"), `${g}: `, el("b", "", fmt(n)));
      key.append(k);
    }
    const best = el("div", "kp-best");
    for (const m of [...maps].sort((a, b) => b.parse - a.parse).slice(0, 6)) {
      const b = el("button", "kp-bestmap");
      b.type = "button";
      b.title = `the fastest runs on ${m.map}`;
      b.append(el("span", "kp-bestname", m.map), el("span", "dim", `${m.time} · ${m.label === "rank 1" ? "wr" : m.label}`), el("b", tone(Math.floor(m.parse)), `${m.group === "top 10" ? "" : "≈"}${Math.floor(m.parse)}`));
      b.addEventListener("click", () => {
        showTab("map");
        showMap(m.map);
      });
      best.append(b);
    }
    perf.append(el("h4", "", "performance"), top, bar, key, el("h4", "", "best maps"), best);
    const strong = el("div", "kp-panel");
    const why = note("");
    why.setAttribute("role", "status");
    const rows = el("div", "kp-skills");
    strong.append(el("h4", "", "strengths"), why, rows);
    const cols = el("div", "kp-cols");
    cols.append(perf, strong);
    out.replaceChildren(head, tiles, cols, legend(), note("ksf only says which group a time slower than the top 10 is in, so those parses are the middle of the group (≈), and so are the averages"));
    const can = [...maps.filter((m) => m.group === "top 10"), ...maps.filter((m) => m.group === "g1")].slice(0, FOR_PLAYER.looks);
    const got = Object.fromEntries(STATS.map((s) => [s.k, []]));
    const none = `ksf only has replays of a map's fastest runs, and none of ${d.self ? "mine" : "theirs"} ${can.length ? "turned up in the top 20s looked at" : "are that fast yet"}, so there's nothing to read for this`;
    if (!can.length) return void (why.textContent = none);
    let found = 0;
    const drawSkills = () => {
      const scored = STATS.map((s) => ({ ...s, n: got[s.k].length ? Math.round(mean(got[s.k])) : null })).filter((s) => s.n != null).sort((a, b) => b.n - a.n);
      if (!scored.length) return;
      const avgAll = mean(scored.map((s) => s.n));
      skill.className = tone(avgAll);
      skill.textContent = avgAll.toFixed(1);
      rows.replaceChildren(...scored.map((s, i) => {
        const row = el("div", "kp-skill");
        row.title = `${s.name}: ${s.about}`;
        const label = el("span", "kp-skillname", s.name);
        if (i < 3 && s.n - avgAll >= 5) label.append(el("em", "good", "strength"));
        else if (i >= scored.length - 2 && avgAll - s.n >= 5) label.append(el("em", "bad", "work on"));
        const track2 = el("span", "kp-track"), fill = el("i", tone(s.n));
        fill.style.width = `${s.n}%`;
        track2.append(fill);
        row.append(label, track2, el("b", tone(s.n), String(s.n)));
        return row;
      }));
    };
    why.textContent = "looking for replays…";
    for (const m of can) {
      if (found >= FOR_PLAYER.maps || !on()) break;
      const b = await board(m.map).catch(() => null);
      const me = b?.rows.find((r) => d.self ? r.me : r.steam === d.player.steam);
      if (!me?.file) continue;
      const near = b.rows.filter((r) => r.file && r !== me).sort((x, y) => Math.abs(x.rank - me.rank) - Math.abs(y.rank - me.rank)).slice(0, FOR_PLAYER.others);
      if (near.length < 2) continue;
      why.textContent = `reading replays of ${m.map}…`;
      const [mine, ...others] = await Promise.all([me, ...near].map((r) => read(b, r).catch(() => null)));
      if (!on()) return;
      if (!mine) continue;
      const field = [mine, ...others.filter(Boolean)];
      let any = false;
      for (const s of STATS) {
        const n = score(s, mine.stats[s.k], field.map((x) => x.stats[s.k]));
        if (n != null) got[s.k].push(n), any = true;
      }
      if (any) found++;
      drawSkills();
    }
    if (on()) why.textContent = found ? `from ${count(found, "replay")}, each against other top runs on the same map: 50 is usual for them` : none;
  }
  const tabs = [...document.querySelectorAll("#ksf-parses .surf-tab")];
  function showTab(name, focus = false) {
    for (const t of tabs) {
      const on = t.dataset.tab === name;
      t.setAttribute("aria-selected", String(on));
      t.tabIndex = on ? 0 : -1;
      $(t.getAttribute("aria-controls")).hidden = !on;
      if (on && focus) t.focus();
    }
  }
  let names = null;
  const suggest = () => names ||= api("ksf-maps=1").then((d) => $("ksf-parses-maps").replaceChildren(...d.maps.map((m) => Object.assign(el("option"), { value: m }))), () => names = null);
  return { showMap, showPlayer, showTab, suggest };
}
