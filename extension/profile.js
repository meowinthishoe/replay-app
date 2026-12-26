// A player's surf points on their profile on Momentum Mod's dashboard, laid out like ksf's player page: points, completion,
// places and groups, the best and newest records. ibemeowing.xyz works them out from Momentum's leaderboards (background.js asks it).
(() => {
  // the same ones as on the site, and the same one first
  const SYSTEMS = { mm: "momentum v1", ksf: "ksf v2", ksf1: "ksf v1" };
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
  const signed = (n) => (n > 0 ? `+${num(n)}` : n < 0 ? `−${num(-n)}` : "0");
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
  const fact = (name, value, title) => {
    const n = el("div", "surf-fact", el("span", null, name), el("b", null, value));
    if (title) n.title = title;
    return n;
  };
  const table = (rows) => el("dl", "surf-counts", ...rows.map(([name, n]) => el("div", n ? "" : "surf-none", el("dt", null, name), el("dd", null, num(n)))));
  function row(r, id, points, extra) {
    const map = el("a", "surf-map", r.map), pic = el("span", "surf-pic");
    map.href = `/maps/${encodeURIComponent(r.map)}`;
    if (/^https:\/\/cdn\.momentum-mod\.org\/img\/[\w./-]+$/.test(r.image)) pic.style.backgroundImage = `url("${r.image}")`;
    const watch = el("button", "surf-watch");
    watch.type = "button";
    watch.title = "watch the replay";
    watch.setAttribute("aria-label", `watch the replay on ${r.map}`);
    watch.innerHTML = '<svg viewBox="0 0 10 10" aria-hidden="true"><path d="M1.5 0v10L10 5z"/></svg>';
    // (page.js knows how to open one)
    watch.addEventListener("click", () => document.dispatchEvent(new CustomEvent("surf-watch", { detail: JSON.stringify({ map: r.map, mapID: r.mapID, user: Number(id) }) })));
    const place = r.rank ? `#${num(r.rank)}` : "", tag = r.rank && r.rank <= 10 ? "top 10" : r.group;
    return el("li", null, pic, map, watch, el("span", "surf-time", r.time || ""), el("span", "surf-tag", [tag, place].filter(Boolean).join(" · ")), el("span", "surf-tag", `${num(points)} points`), el("span", "surf-when", extra || (r.date ? ago(r.date) : "")));
  }
  const list = (name, rows) => el("section", "surf-list", el("h4", null, name), rows.length ? el("ul", null, ...rows) : el("p", "surf-note", "nothing here"));
  // (every map, stage and bonus with a leaderboard, like the site: ranked, unranked and beta)
  function bars(done) {
    const by = { maps: [0, 0], stages: [0, 0], bonuses: [0, 0] }, add = (k, yes) => ((by[k][0] += yes ? 1 : 0), by[k][1]++);
    for (const m of done.maps) {
      if (m.main) add("maps", m.main[2]);
      for (const s of m.stages || []) add("stages", s[1]);
      for (const b of m.bonus || []) add("bonuses", b[3]);
    }
    return Object.entries(by).filter(([, [, of]]) => of).map(([name, [n, of]]) => {
      const share = (100 * n) / of, bar = el("div", "surf-bar", el("i"), el("span", null, name), el("span", null, `${share.toFixed(2)}%`));
      bar.firstChild.style.width = `${share}%`;
      return el("div", "surf-bars", el("span", null, num(n)), bar, el("span", null, num(of)));
    });
  }

  function draw(box, id, { stats, completion, note }) {
    const { momentum: m } = stats, s = m.stats || {}, sys = system(), pts = m.points?.by?.[sys] || m.points || {}, of = (r) => r.pointsBy?.[sys] ?? r.points;
    const pick = el("select");
    pick.setAttribute("aria-label", "which points");
    for (const [key, name] of Object.entries(SYSTEMS)) pick.append(new Option(name, key, false, key === sys));
    pick.addEventListener("change", () => {
      try {
        localStorage.setItem(SYSTEM, pick.value);
      } catch {}
      draw(box, id, { stats, completion, note });
      box.querySelector("select").focus();
    });
    const site = el("a", null, "more on ibemeowing.xyz");
    Object.assign(site, { href: `https://www.ibemeowing.xyz/surf?stats=${id}`, target: "_blank", rel: "noopener" });
    const gained = (name, key) => {
      const g = pts.gained?.[key];
      return g && fact(name, `${g.estimate && g.points ? "~" : ""}${signed(g.points)}`, g.estimate ? "an estimate, from the dates of the records" : "");
    };
    const { ranks = [], groups = [] } = m.places || {}, sum = (a) => a.reduce((x, y) => x + y, 0);
    const best = m.bestBy?.[sys === "ksf" ? "pointsHigh" : `pointsHigh:${sys}`] || m.best || [];
    const parts = [
      el("header", null, el("h3", null, "Surf"), pick, site),
      note && el("p", "surf-note", note),
      el("div", "surf-top",
        el("div", "surf-facts",
          fact("points", num(pts.total)), gained("today", "day"), gained("this week", "week"), gained("this month", "month"),
          s.playtimeHours != null ? fact("playtime", `${num(s.playtimeHours)}h`) : null, s.lastPlayed ? fact("last run", ago(s.lastPlayed)) : null),
        el("div", "surf-done", ...(completion?.maps ? bars(completion) : [el("p", "surf-note", completion?.error ? "couldn't load the completion" : "loading the completion…")]))),
      el("div", "surf-main",
        table([...ranks.map((n, i) => [`rank ${i + 1}`, n]), ["total", sum(ranks)]]), table([...groups.map((n, i) => [`group ${i + 1}`, n]), ["total", sum(groups)]]),
        list("best records", best.map((r) => row(r, id, of(r))))),
      list("newest records", (m.recent || []).map((r) => row(r, id, of(r)))),
    ];
    box.replaceChildren(...parts.filter(Boolean));
  }
  const say = (box, text, ...more) => box.replaceChildren(el("header", null, el("h3", null, "Surf")), el("p", "surf-note", text, ...more));

  async function fill(box, id) {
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
    const waiting = () => stats.momentum.pending > 0 && `${num(stats.momentum.pending)} maps are still being ranked, so the points are too low for now`;
    const show = () => draw(box, id, { stats, completion, note: waiting() });
    show();
    rest.then((d) => {
      completion = d;
      if (box.isConnected) show();
    });
    for (let i = 0; i < STEPS && (stats.momentum.pending > 0 || stats.late); i++) {
      await new Promise((r) => setTimeout(r, STEP));
      if (!box.isConnected) return;
      if (document.hidden) continue;
      const more = await ask("more", id);
      if (!box.isConnected) return;
      if (more.error || !more.momentum || more.momentum.error) continue;
      stats = more;
      kept.set(`stats ${id}`, { at: Date.now(), data: stats });
      show();
    }
  }

  // ── where it goes: under the card with the name and the level ──
  function put() {
    const id = /^\/profile\/(\d{1,12})\/?$/.exec(location.pathname)?.[1], there = document.querySelector(".surf-profile");
    if (there?.dataset.user === id && id) return;
    there?.remove();
    let card = id && document.querySelector("m-user-profile m-level-indicator");
    while (card && !card.parentElement?.querySelector("m-follow")) card = card.parentElement;
    if (!card) return;
    const box = el("section", "surf-profile");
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
