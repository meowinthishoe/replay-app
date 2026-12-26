// A player's surf points on their profile on Momentum Mod's dashboard, laid out like ksf's player page: points, completion,
// places and groups, the best and newest records. ibemeowing.xyz works them out from Momentum's leaderboards (background.js asks it).
// And their activity by map, with the times, in place of the dashboard's list, where every line says "achieved a personal best!".
(() => {
  // the same ones as on the site, and the same one first
  const SYSTEMS = { mm: "momentum v1", ksf: "ksf v2", ksf1: "ksf v1", mm2: "momentum v2" };
  const SYSTEM = "surf-points-system";
  const STEP = 10000, STEPS = 30; // while a player's ranks are still being worked out: how often to ask for more, and how many times
  const KEEP = 5 * 60000;

  const el = (tag, cls, ...inside) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    n.append(...inside.filter((x) => x != null));
    return n;
  };
  const num = (n) => (Number.isFinite(n) ? Math.round(n).toLocaleString("en-US") : "–");
  function ago(at) {
    const m = Math.floor((Date.now() - at) / 60000), h = Math.floor(m / 60), d = Math.floor(h / 24), of = (n, what) => `${n} ${what}${n === 1 ? "" : "s"} ago`;
    if (m < 1) return "just now";
    if (d > 30) return new Date(at).toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" }).toLowerCase();
    return d ? of(d, "day") : h ? of(h, "hour") : of(m, "minute");
  }
  const kept = new Map(); // what was answered in the last minutes: "stats 60819" → { at, data }
  async function ask(what, id) {
    const key = `${what} ${id}`, was = kept.get(key);
    if (was && Date.now() - was.at < KEEP) return was.data;
    let data;
    try {
      data = await chrome.runtime.sendMessage({ what, id });
    } catch {
      data = { error: "the extension was updated: reload the page" };
    }
    data ||= { error: "no answer" };
    if (!data.error && what !== "more") kept.set(key, { at: Date.now(), data });
    return data;
  }

  // ── the parts ──
  const system = () => {
    try {
      const s = localStorage.getItem(SYSTEM);
      if (Object.hasOwn(SYSTEMS, s)) return s;
    } catch {}
    return "mm";
  };
  const fact = (name, value, { title, cls } = {}) => {
    const n = el("div", cls, el("span", null, name), el("b", null, value));
    if (title) n.title = title;
    return n;
  };
  // (page.js knows how to open one. track: { gamemode, trackType, trackNum, style }, without it the whole map)
  const watch = (id, map, mapID, track) => document.dispatchEvent(new CustomEvent("surf-watch", { detail: JSON.stringify({ map, mapID, user: Number(id), ...track }) }));
  // a map's picture, which plays the replay
  function picture(image, map, play) {
    const b = el("button", "surf-pic");
    if (/^https:\/\/cdn\.momentum-mod\.org\/img\/[\w./-]+$/.test(image)) b.style.backgroundImage = `url("${image}")`;
    b.type = "button";
    if (!play) b.disabled = true;
    else {
      b.title = "watch the replay";
      b.setAttribute("aria-label", `watch the replay on ${map}`);
      b.innerHTML = PLAY;
      b.addEventListener("click", play);
    }
    return b;
  }
  const mapLink = (map) => Object.assign(el("a", null, map), { href: `/maps/${encodeURIComponent(map)}` });
  const PLAY = '<svg viewBox="0 0 10 10" aria-hidden="true"><path d="M1.5 0v10L10 5z"/></svg>';
  function row(r, id, points) {
    const about = [r.tier ? `tier ${r.tier}` : null, r.status, r.date ? ago(r.date) : null].filter(Boolean).join(" · ");
    const group = r.rank === 1 ? "wr" : r.rank && r.rank <= 10 ? "top 10" : /^g[1-6]$/.test(r.group) ? r.group : null;
    const tag = el("span", "surf-tag", group || "–");
    if (group) tag.dataset.group = group;
    else tag.title = "no group";
    return el("li", null, picture(r.image, r.map, () => watch(id, r.map, r.mapID)),
      el("div", "surf-map", mapLink(r.map), el("small", null, about)),
      el("span", "surf-time", r.time || ""),
      tag,
      el("span", "surf-place", r.rank ? `#${num(r.rank)}` : "–", r.total ? el("small", null, `of ${num(r.total)}`) : null),
      el("span", "surf-points", num(points), el("small", null, "points")));
  }
  // (every map, stage and bonus with a leaderboard, like the site: ranked, unranked and beta)
  function bars(done) {
    const by = { maps: [0, 0], stages: [0, 0], bonuses: [0, 0] }, add = (k, yes) => ((by[k][0] += yes ? 1 : 0), by[k][1]++);
    for (const m of done.maps) {
      if (m.main) add("maps", m.main[2]);
      for (const s of m.stages || []) add("stages", s[1]);
      for (const b of m.bonus || []) add("bonuses", b[3]);
    }
    return Object.entries(by).filter(([, [, of]]) => of).map(([name, [n, of]]) => {
      const share = (100 * n) / of, fill = el("i");
      fill.style.width = `${share}%`;
      return el("div", "surf-bar", el("span", null, name), el("span", null, el("b", null, num(n)), ` / ${num(of)}`), el("span", null, `${share.toFixed(1)}%`), el("div", null, fill));
    });
  }
  // how many records are the best there is, in the top 10 and in each group
  function places({ ranks = [], groups = [] } = {}) {
    const top = ranks.reduce((x, y) => x + y, 0), which = ranks.map((n, i) => n && `${num(n)} × rank ${i + 1}`).filter(Boolean).join(", ");
    return [["wr", ranks[0] || 0, "world records"], ["top 10", top, which || "places 1 to 10"], ...groups.map((n, i) => [`g${i + 1}`, n, `group ${i + 1}`])].map(([name, n, title]) => {
      const tile = fact(name, num(n), { title, cls: n ? "" : "surf-none" });
      tile.dataset.group = name;
      return tile;
    });
  }

  function draw(box, id, { stats, completion, note }) {
    const { momentum: m } = stats, s = m.stats || {}, has = m.points?.by || {}, sys = has[system()] ? system() : "mm", pts = has[sys] || m.points || {}, of = (r) => r.pointsBy?.[sys] ?? r.points;
    const pick = el("select");
    pick.setAttribute("aria-label", "which points");
    for (const [key, name] of Object.entries(SYSTEMS)) if (has[key] || key === "mm") pick.append(new Option(name, key, false, key === sys));
    const again = (focus) => {
      draw(box, id, { stats, completion, note });
      box.querySelector(focus)?.focus();
    };
    pick.addEventListener("change", () => {
      try {
        localStorage.setItem(SYSTEM, pick.value);
      } catch {}
      // (momentum v2's: the places on the stages can still have to be looked up)
      if (looking(m)) fill(box, id).then(() => box.querySelector("select")?.focus());
      else again("select");
    });
    const site = el("a", null, "more on ibemeowing.xyz");
    Object.assign(site, { href: `https://www.ibemeowing.xyz/surf?stats=${id}`, target: "_blank", rel: "noopener" });
    const gained = (name, key) => {
      const g = pts.gained?.[key];
      return g && fact(name, g.points < 0 ? `−${num(-g.points)}` : num(g.points), { cls: g.points > 0 ? "surf-up" : g.points < 0 ? "surf-down" : "", title: g.estimate ? "about: worked out from the dates of the records" : "" });
    };
    const lists = { best: m.bestBy?.[sys === "ksf" ? "pointsHigh" : `pointsHigh:${sys}`] || m.best || [], newest: m.recent || [] }, shown = box.dataset.list === "newest" ? "newest" : "best";
    const tabs = Object.keys(lists).map((name) => {
      const b = el("button", null, `${name} records`);
      b.type = "button";
      b.setAttribute("aria-pressed", String(name === shown));
      b.addEventListener("click", () => {
        box.dataset.list = name;
        again(".surf-tabs [aria-pressed=true]");
      });
      return b;
    });
    box.replaceChildren(
      el("header", null, el("h3", null, "Surf"), site, pick),
      el("div", "surf-body", ...[
        note && el("p", "surf-note", note),
        el("div", "surf-top",
          el("div", "surf-total", el("span", null, "points"), el("b", null, num(pts.total)),
            el("div", "surf-gains", gained("today", "day"), gained("this week", "week"), gained("this month", "month"))),
          el("div", "surf-done", ...(completion?.maps ? bars(completion) : [el("p", "surf-note", completion?.error ? "couldn't load the completion" : "loading the completion…")]))),
        el("div", "surf-places", ...places(m.places)),
        el("div", "surf-tabs", ...tabs,
          el("span", null, [s.playtimeHours != null ? `${num(s.playtimeHours)} hours played` : null, s.lastPlayed ? `last run ${ago(s.lastPlayed)}` : null].filter(Boolean).join(" · "))),
        lists[shown].length ? el("ul", null, ...lists[shown].map((r) => row(r, id, of(r)))) : el("p", "surf-note", "nothing here"),
      ].filter(Boolean)));
  }
  const say = (box, text, ...more) => box.replaceChildren(el("header", null, el("h3", null, "Surf")), el("div", "surf-body", el("p", "surf-note", text, ...more)));

  const looking = (m) => system() === "mm2" && !!m.points?.by?.mm2 && m.placesPending > 0;
  const turns = new WeakMap(); // (only the newest one keeps asking)
  async function fill(box, id) {
    const turn = {};
    turns.set(box, turn);
    say(box, "working out the points… the first time for a player can take a while");
    const rest = ask("completion", id);
    let stats = await ask("stats", id), completion = null;
    if (!box.isConnected) return;
    if (stats.error || stats.momentum?.error || !stats.momentum) {
      const again = el("button", "surf-again", "try again");
      again.type = "button";
      again.addEventListener("click", () => fill(box, id));
      return say(box, `couldn't load the points: ${stats.error || stats.momentum?.error || "no answer"} `, again);
    }
    if (!stats.momentum.bestOf && !stats.momentum.pending && !stats.late) return say(box, "no surf records yet");
    const waiting = () => stats.momentum.pending > 0 && `${num(stats.momentum.pending)} maps are still being ranked, so the points are too low for now`
      || looking(stats.momentum) && `the places on ${num(stats.momentum.placesPending)} stages and bonuses are still being looked up, so the points are too low for now`;
    const show = () => draw(box, id, { stats, completion, note: waiting() });
    show();
    rest.then((d) => {
      completion = d;
      if (box.isConnected) show();
    });
    for (let i = 0; i < STEPS && (stats.momentum.pending > 0 || stats.late || looking(stats.momentum)); i++) {
      await new Promise((r) => setTimeout(r, STEP));
      if (!box.isConnected || turns.get(box) !== turn) return;
      if (document.hidden) continue;
      const more = await ask("more", id);
      if (!box.isConnected) return;
      if (more.error || !more.momentum || more.momentum.error) continue;
      stats = more;
      kept.set(`stats ${id}`, { at: Date.now(), data: stats });
      show();
    }
  }

  // ── the activity ──
  const API = "https://api.momentum-mod.org/v1", PAGE = 100;
  const PB = 4, WR = 5, NEW_MAP = 2;
  const SHOW = { all: () => true, pbs: (a) => a.type === PB, wrs: (a) => a.type === WR, maps: (a) => a.type === NEW_MAP };
  const STYLES = { 1: "half-sideways", 2: "half-sideways", 3: "sideways", 4: "w-only", 5: "a/d-only", 6: "s-only", 7: "backwards", 8: "pro", 9: "teleport", 10: "low gravity" };
  const SAME = 5000, SITTING = 12 * 3600000; // a run and its activity are written down within this. Longer apart, a map is listed again
  async function momentum(path) {
    for (let tries = 0; ; tries++) {
      const res = await fetch(`${API}/${path}`, { signal: AbortSignal.timeout(20000) });
      if (res.ok) return res.json();
      if (res.status !== 429 || tries > 1) throw new Error(`momentum mod answered ${res.status}`);
      await new Promise((r) => setTimeout(r, 3000 * (tries + 1)));
    }
  }
  function clock(secs) {
    const ms = Math.round(secs * 1000), h = Math.floor(ms / 3600000), m = Math.floor(ms / 60000) % 60, s = ((ms % 60000) / 1000).toFixed(3);
    return h ? `${h}:${String(m).padStart(2, "0")}:${s.padStart(6, "0")}` : m ? `${m}:${s.padStart(6, "0")}` : s;
  }
  // what a player did, as far back as was asked for
  class Activity {
    constructor(id) {
      Object.assign(this, { id, at: Date.now(), list: [], maps: new Map(), pages: 0, more: true, pbs: true });
    }
    learn(runs) {
      for (const r of runs) {
        if (!r.map) continue;
        if (!this.maps.has(r.mapID)) this.maps.set(r.mapID, { name: r.map.name, image: r.map.thumbnail?.small, runs: new Map() });
        this.maps.get(r.mapID).runs.set(r.id, { ...r, at: Date.parse(r.createdAt) });
      }
    }
    async next() {
      const skip = this.pages * PAGE, runs = `runs?userID=${this.id}&isPB=true&expand=map&take=${PAGE}`;
      const [acts, pbs] = await Promise.all([momentum(`users/${this.id}/activities?take=${PAGE}&skip=${skip}`), this.pbs ? momentum(`${runs}&skip=${skip}`) : { data: [] }]);
      this.learn(pbs.data);
      const found = acts.data.map((a) => ({ ...a, at: Date.parse(a.createdAt) }));
      // (runs on beta maps are only given out when the map is asked for)
      const unknown = [...new Set(found.filter((a) => [PB, WR, NEW_MAP].includes(a.type) && !this.maps.has(a.data)).map((a) => a.data))];
      const look = async () => {
        for (let map; (map = unknown.pop()) != null; ) {
          try {
            if (found.some((a) => a.data === map && a.type !== NEW_MAP)) this.learn((await momentum(`${runs}&mapID=${map}`)).data);
            if (!this.maps.has(map)) {
              const m = await momentum(`maps/${map}`);
              this.maps.set(map, { name: m.name, image: m.thumbnail?.small, runs: new Map() });
            }
          } catch {} // (a private one)
        }
      };
      await Promise.all([look(), look(), look()]);
      this.pages++;
      this.pbs = pbs.data.length === PAGE;
      this.more = acts.data.length === PAGE;
      this.list.push(...found);
    }
    // one entry for each time a map was played
    entries(show) {
      const out = [];
      for (const a of this.list.filter(SHOW[show])) {
        const last = out.at(-1), run = a.type === PB || a.type === WR;
        if (run && last?.run && last.map === a.data && last.from - a.at < SITTING) {
          last.acts.push(a);
          last.from = a.at;
        } else out.push({ run, map: a.data, type: a.type, acts: [a], at: a.at, from: a.at });
      }
      return out;
    }
  }
  function entry(e, activity) {
    const map = activity.maps.get(e.map), when = el("span", "surf-when", ago(e.at));
    if (!e.run) {
      const said = { 1: "uploaded a map", 2: "new map", 7: "joined momentum mod" }[e.type];
      if (!said) return null;
      const known = e.type === NEW_MAP && map;
      return el("li", null, picture(known?.image), el("div", "surf-map", known ? mapLink(map.name) : said, known ? el("small", null, said) : null), when);
    }
    const wrs = e.acts.filter((a) => a.type === WR).length, pbs = e.acts.length - wrs, many = (n, what) => n && `${num(n)} ${what}${n === 1 ? "" : "s"}`;
    // (only the ones that are still their best: there are no replays of the others)
    const runs = [...(map?.runs.values() || [])].map((r) => ({ ...r, act: e.acts.find((a) => Math.abs(a.at - r.at) < SAME) })).filter((r) => r.act)
      .sort((a, b) => a.trackType - b.trackType || a.trackNum - b.trackNum || a.style - b.style);
    const play = (r) => () => watch(activity.id, map.name, e.map, { gamemode: r.gamemode, trackType: r.trackType, trackNum: r.trackNum, style: r.style });
    const times = runs.map((r) => {
      const named = (names) => [names[r.trackType], STYLES[r.style]].filter(Boolean).join(", ");
      const b = el("button", r.act.type === WR ? "surf-wr" : null, el("span", null, named(["map", `s${r.trackNum}`, `b${r.trackNum}`])), clock(r.time));
      b.type = "button";
      b.title = `${named(["the whole map", `stage ${r.trackNum}`, `bonus ${r.trackNum}`])}${r.act.type === WR ? ", a world record then" : ""}: watch the replay`;
      b.addEventListener("click", play(r));
      return b;
    });
    return el("li", null, picture(map?.image, map?.name, runs.length ? play(runs[0]) : null),
      el("div", "surf-map", map ? mapLink(map.name) : "a private map", el("small", null, [many(wrs, "world record"), many(pbs, "personal best")].filter(Boolean).join(", ") + (runs.length || !map ? "" : ", beaten since"))),
      when, times.length ? el("div", "surf-times", ...times) : null);
  }
  const activities = new Map();
  async function drawActivity(theirs, id) {
    let activity = activities.get(id);
    if (!activity || Date.now() - activity.at > KEEP) {
      activity = new Activity(id);
      try {
        await activity.next();
      } catch {
        return; // (theirs stays)
      }
      activities.set(id, activity);
    }
    const column = theirs.parentElement;
    if (!theirs.isConnected || !activity.list.length || column.querySelector(".surf-activity")) return;
    const list = el("ul"), pick = el("select"), older = el("button", "surf-again", "show older"), note = el("p", "surf-note"), scroll = el("div", "surf-body", list, note, older);
    pick.setAttribute("aria-label", "which activity");
    pick.append(new Option("All", "all"), new Option("PBs only", "pbs"), new Option("WRs only", "wrs"), new Option("Maps only", "maps"));
    older.type = "button";
    const show = () => {
      const items = activity.entries(pick.value).map((e) => entry(e, activity)).filter(Boolean);
      list.replaceChildren(...items);
      note.textContent = items.length ? "" : `none in the last ${num(activity.list.length)}`;
      note.hidden = !!items.length;
      older.hidden = !activity.more;
    };
    let busy = false;
    const next = async () => {
      if (busy || !activity.more) return;
      busy = true;
      older.textContent = "loading…";
      try {
        await activity.next();
        older.textContent = "show older";
      } catch {
        older.textContent = "couldn't load more. try again";
      }
      busy = false;
      show();
    };
    pick.addEventListener("change", show);
    older.addEventListener("click", next);
    scroll.addEventListener("scroll", () => older.textContent === "show older" && scroll.scrollHeight - scroll.scrollTop - scroll.clientHeight < 300 && next());
    show();
    const card = el("section", "surf-card surf-activity", el("header", null, el("h3", null, "Activity"), pick), scroll);
    card.dataset.user = id;
    card.setAttribute("aria-label", "activity by map");
    column.classList.add("surf-column");
    theirs.after(card);
  }
  let drawing = null; // the list that's being looked up: { theirs, id }
  function putActivity(id) {
    const theirs = id && document.querySelector("m-user-profile m-activity"), there = document.querySelector(".surf-activity");
    if (there && there.dataset.user !== id) {
      there.parentElement.classList.remove("surf-column");
      there.remove();
    }
    if (!theirs || (drawing?.theirs === theirs && drawing.id === id)) return;
    drawing = { theirs, id };
    drawActivity(theirs, id);
  }

  // ── where it goes: under the card with the name and the level ──
  function put() {
    const id = /^\/profile\/(\d{1,12})\/?$/.exec(location.pathname)?.[1], there = document.querySelector(".surf-profile");
    putActivity(id);
    if (there?.dataset.user === id && id) return;
    there?.remove();
    let card = id && document.querySelector("m-user-profile m-level-indicator");
    while (card && !card.parentElement?.querySelector("m-follow")) card = card.parentElement;
    if (!card) return;
    const box = el("section", "surf-card surf-profile");
    box.dataset.user = id;
    box.setAttribute("aria-label", "surf points and records");
    card.after(box);
    fill(box, id);
  }
  let waiting = false;
  new MutationObserver(() => {
    if (waiting) return;
    waiting = true;
    requestAnimationFrame(() => {
      waiting = false;
      put();
    });
  }).observe(document, { childList: true, subtree: true });
  put();
})();
