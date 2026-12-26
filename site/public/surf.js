(() => {
  const $ = (id) => document.getElementById(id);
  const errText = (err) => /failed to fetch|load failed|networkerror|network error/i.test(err?.message || "") ? "check your connection and try again" : err instanceof SyntaxError ? "try again in a bit" : err?.message || "";
  const track = (kind, name) => window.trackEvent ? window.trackEvent(kind, name) : (window.trackQueue ||= []).push([kind, name]);
  const framedReplay = window.parent !== window && location.pathname.startsWith("/replay/");
  {
    const up = $("surf-up");
    const sync = () => {
      if (up) up.hidden = /^\/surf\/?$/.test(location.pathname) && !new URLSearchParams(location.search).has("alone");
    };
    for (const k of ["pushState", "replaceState"]) {
      const orig = history[k];
      history[k] = function(...args) {
        const r = orig.apply(this, args);
        sync();
        return r;
      };
    }
    addEventListener("popstate", sync);
    sync();
  }
  if (framedReplay) {
    document.documentElement.classList.add("rv-embed");
    const style = document.createElement("style");
    style.id = "rv-embed-style";
    style.textContent = `
      html.rv-embed,
      html.rv-embed body {
        margin: 0 !important;
        padding: 0 !important;
        width: 100% !important;
        height: 100% !important;
        min-height: 0 !important;
        overflow: hidden !important;
        background: #070a0f !important;
      }
      html.rv-embed body > :not(.rv-overlay) {
        display: none !important;
      }
      html.rv-embed .rv-overlay {
        position: fixed !important;
        inset: 0 !important;
        width: 100% !important;
        height: 100% !important;
        padding: 0 !important;
        margin: 0 !important;
        overflow: hidden !important;
        background: #070a0f !important;
        display: flex !important;
        align-items: stretch !important;
        justify-content: stretch !important;
      }
      html.rv-embed .rv {
        position: relative !important;
        width: 100% !important;
        max-width: none !important;
        height: 100% !important;
        max-height: none !important;
        margin: 0 !important;
        padding: 0 !important;
        border: 0 !important;
        border-radius: 0 !important;
        box-shadow: none !important;
        overflow: hidden !important;
        background: #070a0f !important;
        display: flex !important;
        flex-direction: column !important;
      }
      html.rv-embed .rv-close,
      html.rv-embed .rv-head,
      html.rv-embed .rv-table-box,
      html.rv-embed .rv-totals,
      html.rv-embed .rv-body > .rv-note:not(.bad):not(.rv-loading-note) {
        display: none !important;
      }
      html.rv-embed .rv.rv-has-3d .rv-live,
      html.rv-embed .rv.rv-has-3d .rv-graph {
        display: none !important;
      }
      html.rv-embed .rv-body {
        flex: 1 1 0% !important;
        min-height: 0 !important;
        width: 100% !important;
        height: 100% !important;
        margin: 0 !important;
        padding: 0 !important;
        overflow: hidden !important;
        display: flex !important;
        flex-direction: column !important;
        gap: 0 !important;
      }
      html.rv-embed .rv-body > .rv-note.rv-loading-note,
      html.rv-embed .rv-body > .rv-note.bad {
        margin: auto !important;
        padding: 12px 16px !important;
        text-align: center !important;
        max-width: 100% !important;
        flex: 0 0 auto !important;
      }
      html.rv-embed .r3-stage {
        position: relative !important;
        flex: 1 1 0% !important;
        min-height: 0 !important;
        width: 100% !important;
        height: 100% !important;
        margin: 0 !important;
        padding: 0 !important;
        border: 0 !important;
        border-radius: 0 !important;
        overflow: hidden !important;
        display: flex !important;
        flex-direction: column !important;
        background: #070a0f !important;
      }
      html.rv-embed .r3-scene {
        position: relative !important;
        flex: 1 1 0% !important;
        min-height: 0 !important;
        width: 100% !important;
        height: auto !important;
        aspect-ratio: auto !important;
        margin: 0 !important;
        padding: 0 !important;
        border: 0 !important;
        border-radius: 0 !important;
        overflow: hidden !important;
      }
      html.rv-embed .r3-canvas {
        width: 100% !important;
        height: 100% !important;
        display: block !important;
      }
      /* (the page caps the picture at 67% of the window's height, which in a frame left a gap under the controls) */
      html.rv-embed .r3-scene {
        max-height: none !important;
      }
      /* the controls in two tidy rows: the timeline and time on top; play, ‹ ›, speed, record, then
         options / expand on the right below. One row once the frame is wide enough for it all. */
      html.rv-embed .rv-controls {
        flex: 0 0 auto !important;
        display: flex !important;
        flex-direction: row !important;
        flex-wrap: wrap !important;
        align-items: center !important;
        gap: 4px 6px !important;
        width: 100% !important;
        margin: 0 !important;
        padding: 4px 8px 6px !important;
        box-sizing: border-box !important;
        background: #141112 !important;
        border-top: 1px solid rgba(255, 255, 255, 0.08) !important;
        overflow: visible !important;
      }
      html.rv-embed .rv-controls > * {
        grid-column: auto !important;
        grid-row: auto !important;
        margin: 0 !important;
      }
      html.rv-embed .rv-bar-wrap {
        order: 1 !important;
        flex: 1 1 0% !important;
        min-width: 80px !important;
        width: auto !important;
      }
      html.rv-embed .rv-bar {
        height: 28px !important;
        min-height: 0 !important;
      }
      html.rv-embed .rv-time {
        order: 2 !important;
        flex: 0 0 auto !important;
        font-size: 11px !important;
        white-space: nowrap !important;
      }
      html.rv-embed .rv-break {
        display: block !important;
        order: 3 !important;
        flex: 0 0 100% !important;
        height: 0 !important;
      }
      html.rv-embed .rv-play {
        order: 4 !important;
        flex: 0 0 auto !important;
        width: 30px !important;
        height: 30px !important;
        min-width: 30px !important;
        min-height: 30px !important;
        padding: 0 !important;
        font-size: 12px !important;
        line-height: 1 !important;
        display: inline-flex !important;
        align-items: center !important;
        justify-content: center !important;
      }
      html.rv-embed .rv-step { order: 5 !important; flex: 0 0 auto !important; display: flex !important; gap: 4px !important; }
      html.rv-embed .rv-rate { order: 6 !important; }
      html.rv-embed .rv-rec { order: 7 !important; }
      html.rv-embed .rv-options { order: 8 !important; margin-left: auto !important; }
      html.rv-embed .rv-full { order: 9 !important; }
      html.rv-embed .rv-rate,
      html.rv-embed .rv-icon {
        flex: 0 0 auto !important;
        height: 30px !important;
        min-height: 30px !important;
        min-width: 30px !important;
        padding: 0 8px !important;
        font-size: 11px !important;
        line-height: 28px !important;
        white-space: nowrap !important;
        box-sizing: border-box !important;
      }
      html.rv-embed .rv-rate {
        width: auto !important;
        padding: 0 4px !important;
        appearance: auto !important;
        -webkit-appearance: auto !important;
      }
      html.rv-embed .rv-step-btn {
        font-size: 15px !important;
        padding: 0 6px !important;
      }
      html.rv-embed .rv-rec .rv-rec-label {
        display: inline !important;
      }
      /* where Options and Expand are icons (style.css), their words stay hidden here too: the 11px
         above brought them back, spilling out of the 44px buttons */
      @media (max-width: 400px), (max-width: 820px) and (max-height: 500px) {
        html.rv-embed :is(.rv-options, .rv-full) { font-size: 0 !important; padding: 0 !important; }
      }
      /* fingers: bigger targets */
      @media (pointer: coarse) {
        html.rv-embed .rv-play,
        html.rv-embed .rv-rate,
        html.rv-embed .rv-icon {
          height: 40px !important;
          min-height: 40px !important;
          min-width: 40px !important;
        }
        html.rv-embed .rv-play { width: 40px !important; }
      }
      @media (min-width: 720px) {
        html.rv-embed .rv-controls { flex-wrap: nowrap !important; }
        html.rv-embed .rv-break { display: none !important; }
        html.rv-embed .rv-play { order: 0 !important; }
        html.rv-embed .rv-step { order: 1 !important; }
        html.rv-embed .rv-bar-wrap { order: 2 !important; }
        html.rv-embed .rv-time { order: 3 !important; }
      }
      /* narrow (phones): the speed menu moves up next to the time, and Rec is just its dot */
      @media (max-width: 420px) {
        html.rv-embed .rv-clock-end { display: none !important; }
        html.rv-embed .rv-rate { order: 2 !important; }
        html.rv-embed .rv-rec:not(.on) .rv-rec-label { display: none !important; }
        html.rv-embed .rv-rec { justify-content: center !important; padding: 0 !important; }
        html.rv-embed :is(.rv-options, .rv-full) { padding: 0 6px !important; }
      }
      /* options float over the top right of the picture, clear of the controls */
      html.rv-embed .r3-menu {
        position: absolute !important;
        top: 8px !important;
        right: 8px !important;
        bottom: auto !important;
        left: auto !important;
        width: min(260px, calc(100% - 16px)) !important;
        max-height: calc(100% - 100px) !important;
        overflow-y: auto !important;
        display: block !important;
        z-index: 3 !important;
        border: 1px solid #574856 !important;
        border-radius: 8px !important;
        box-shadow: 0 4px 20px #0006 !important;
      }
      html.rv-embed .r3-menu[hidden] {
        display: none !important;
      }
      html.rv-embed .r3-page:not([hidden]) {
        display: block !important;
      }
      html.rv-embed .rv:not(.rv-has-3d) .rv-body {
        padding: 8px !important;
        gap: 6px !important;
      }
      html.rv-embed .rv:not(.rv-has-3d) .rv-live {
        flex: 0 0 auto !important;
        margin: 0 !important;
      }
      html.rv-embed .rv:not(.rv-has-3d) .rv-graph {
        flex: 1 1 0% !important;
        min-height: 0 !important;
        width: 100% !important;
        height: auto !important;
        max-height: 100% !important;
      }
    `;
    document.head.append(style);
  }
  const el = (tag, cls, text) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  };
  const numberFormat = new Intl.NumberFormat("en-US");
  const fmt = (n) => typeof n === "number" ? numberFormat.format(n) : "–";
  const points = (n) => `${fmt(n)} point${n === 1 ? "" : "s"}`;
  const TIE_NOTE = " · the same time now: whoever set it first ranks higher, so it takes 0.001 s";
  const shortDate = (ms) => new Date(ms).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }).toLowerCase();
  const rowDate = (ms) => new Date(ms).getFullYear() === (/* @__PURE__ */ new Date()).getFullYear() ? new Date(ms).toLocaleDateString("en-US", { month: "short", day: "numeric" }).toLowerCase() : shortDate(ms);
  function ago(ms) {
    const s = Math.max(0, (Date.now() - ms) / 1e3);
    const unit = (n, w) => `${n} ${w}${n === 1 ? "" : "s"} ago`;
    if (s < 60) return "just now";
    if (s < 3600) return unit(Math.floor(s / 60), "minute");
    if (s < 86400) return unit(Math.floor(s / 3600), "hour");
    if (s < 86400 * 30) return unit(Math.floor(s / 86400), "day");
    if (s < 86400 * 365) return unit(Math.floor(s / (86400 * 30)), "month");
    return unit(Math.floor(s / (86400 * 365)), "year");
  }
  function lastPlayed(ms) {
    const day = (t) => new Date(t).setHours(0, 0, 0, 0);
    const d = Math.round((day(Date.now()) - day(ms)) / 864e5);
    return d <= 0 ? "today" : d === 1 ? "yesterday" : ago(ms);
  }
  const ksfPic = (map) => /^surf_[\w.-]+$/i.test(map || "") ? `https://ksf.surf/images/${encodeURIComponent(map)}.jpg` : null;
  const PICTURES_KEY = "surf-pictures";
  let myPictures = {};
  try {
    myPictures = JSON.parse(localStorage.getItem(PICTURES_KEY) || "{}") || {};
  } catch {
  }
  const myPic = (map) => myPictures[String(map || "").toLowerCase()] || null;
  const thumbsNear = "IntersectionObserver" in window && new IntersectionObserver((entries) => {
    for (const e of entries) {
      if (!e.isIntersecting) continue;
      thumbsNear.unobserve(e.target);
      e.target._show?.();
    }
  }, { rootMargin: "300px 0px" });
  function loadThumb(box) {
    const srcs = [...new Set([myPic(box.dataset.map), ...box._srcs].filter(Boolean))];
    box.querySelector("img")?.remove();
    box.classList.remove("loaded");
    box._show = null;
    if (!srcs.length) return;
    const img = el("img");
    img.alt = "";
    img.loading = "lazy";
    img.decoding = "async";
    img.referrerPolicy = "no-referrer";
    img.onload = () => box.classList.add("loaded");
    img.onerror = () => srcs.length ? img.src = srcs.shift() : img.remove();
    box.querySelector(".surf-thumb-text").after(img);
    const show = () => {
      box._show = null;
      img.src = srcs.shift();
    };
    if (!thumbsNear) return show();
    box._show = show;
    thumbsNear.unobserve(box);
    thumbsNear.observe(box);
  }
  const momentumSmall = (u) => /^https:\/\/cdn\.momentum-mod\.org\/.+-medium\.jpg$/i.test(u || "") ? u.replace(/-medium\.jpg$/i, "-small.jpg") : null;
  const isKsfPic = (u) => /^https:\/\/ksf\.surf\//i.test(u || "");
  const ksfSmall = (u) => isKsfPic(u) ? `/_vercel/image?url=${encodeURIComponent(u)}&w=256&q=75` : null;
  function thumb(src, map, alt) {
    const box = el("div", "surf-thumb");
    box.dataset.map = map || "";
    const list = isKsfPic(src) && alt ? [momentumSmall(alt), alt, src, ksfPic(map)] : [momentumSmall(src), src, momentumSmall(alt), alt, ksfPic(map)];
    box._srcs = list.flatMap((u) => [ksfSmall(u), u]);
    box.append(el("span", "surf-thumb-text", (map || "").replace(/^surf_/, "")));
    loadThumb(box);
    return box;
  }
  function setMyPictures(next) {
    const was = myPictures;
    myPictures = next && typeof next === "object" ? next : {};
    for (const box of document.querySelectorAll(".surf-thumb[data-map]")) {
      const m = box.dataset.map.toLowerCase();
      if (was[m] !== myPictures[m]) loadThumb(box);
    }
    try {
      localStorage.setItem(PICTURES_KEY, JSON.stringify(myPictures));
    } catch {
    }
  }
  function row({ href, image, altImage, map, middle, date, dateTitle }) {
    const li = el("li", "surf-item");
    const a = el(href ? "a" : "div", "surf-row");
    if (href) {
      a.href = href;
      a.target = "_blank";
      a.rel = "noopener";
      a.dataset.label = map || "";
    }
    const mid = el("div", "surf-mid");
    mid.append(...middle);
    const when = el("span", "surf-date", date);
    if (dateTitle) when.title = dateTitle;
    a.append(thumb(image, map, altImage), mid, when);
    li.append(a);
    return li;
  }
  const chip = (text, extra = "") => el("span", `surf-chip ${extra}`.trim(), text);
  const W = (who) => !who ? { my: "my", i: "i", ive: "i've", ksf: "" } : who.you ? { my: "your", i: "you", ive: "you've" } : { my: "their", i: "they", ive: "they've" };
  const groupLevel = (label) => {
    const l = label || "";
    if (/^(wr|top 10|rank \d)/.test(l)) return 1;
    const g = l.match(/^(?:g|group )(\d)/);
    if (g) return Math.min(7, 1 + Number(g[1]));
    return l === "no group" ? 8 : 0;
  };
  const groupChip = (label) => {
    const lv = groupLevel(label);
    return chip(label, lv ? `lv lv${lv} grp` : "");
  };
  const topLevel = (p) => [0.5, 2, 5, 10, 20, 35, 60].findIndex((cut) => p <= cut) + 1 || 8;
  function stat(label, value, small) {
    const box = el("div", "ksf-num");
    box.append(el("span", "ksf-num-label", label));
    const v = el("span", "ksf-num-value", value);
    if (small) v.append(el("span", "ksf-num-of", small));
    box.append(v);
    return box;
  }
  const timeStat = (box, minutes) => (window.timeToggle?.(box.querySelector(".ksf-num-value"), minutes), box);
  function playedStat(box, firstMs, firstTitle) {
    if (!firstMs) return box;
    const label = box.querySelector(".ksf-num-label");
    const value = box.querySelector(".ksf-num-value");
    const last = { label: label.textContent, value: [...value.childNodes], title: box.title, className: box.className };
    const first = { label: "first played", value: [shortDate(firstMs)], title: `${firstTitle} · ${ago(firstMs)}`, className: "ksf-num" };
    let flipped = false;
    const show = () => {
      const v = flipped ? first : last;
      label.textContent = v.label;
      value.replaceChildren(...v.value);
      box.className = v.className;
      box.title = v.title ? `${v.title} · tap for ${flipped ? last.label : "first played"}` : `tap for first played`;
      value.setAttribute("aria-pressed", String(flipped));
    };
    value.classList.add("time-toggle");
    value.setAttribute("role", "button");
    value.tabIndex = 0;
    const flip = () => (flipped = !flipped, show());
    value.addEventListener("click", flip);
    value.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        flip();
      }
    });
    show();
    return box;
  }
  function completionBar(name, b, title = `${fmt(b.done)} of ${fmt(b.total)} ${name}`) {
    const line = el("div", "ksf-bar-row");
    const track2 = el("div", "ksf-bar");
    const fill = el("div", `ksf-bar-fill ksf-bar-${name}`);
    const pct2 = Math.min(100, Math.max(0, b.percent));
    fill.style.width = `${pct2}%`;
    const label = el("span", "ksf-bar-name", name);
    if (pct2 < 12) label.style.left = `calc(${pct2}% + 6px)`;
    track2.append(fill, label, el("span", "ksf-bar-pct", `${b.percent}%`));
    track2.title = title;
    line.append(el("span", "ksf-bar-n", fmt(b.done)), track2, el("span", "ksf-bar-n", fmt(b.total)));
    return line;
  }
  const MM_BAR_KINDS = { all: null, ranked: 0, unranked: 1, beta: 2 };
  const MM_BAR_KEY = "surf-mm-bars";
  let mmBarsAsked = false;
  function loadMomentumBars() {
    if (mmBarsAsked) return;
    mmBarsAsked = true;
    fillCompletionBars($("momentum-bars"), null);
  }
  function theirBars(ctx, id) {
    if (ctx.bars?.id !== id) {
      const box = el("div", "ksf-bars mm-bars");
      box.hidden = true;
      ctx.bars = { id, box };
      fillCompletionBars(box, id);
    }
    return ctx.bars.box;
  }
  let mmBarsKind = (() => {
    try {
      const v = localStorage.getItem(MM_BAR_KEY);
      return v in MM_BAR_KINDS ? v : "all";
    } catch {
      return "all";
    }
  })();
  async function fillCompletionBars(box, id, tries = 4) {
    const theirs = id != null;
    let d;
    try {
      d = await fetch(`/api/surf?completion=${id == null ? "" : encodeURIComponent(String(id))}`).then((r) => r.json());
    } catch {
    }
    if (!Array.isArray(d?.maps) || d.error) {
      if (tries > 0) setTimeout(() => (!theirs || box.isConnected) && fillCompletionBars(box, id, tries - 1), 35e3);
      return;
    }
    const by = [0, 1, 2].map(() => ({ maps: [0, 0], stages: [0, 0], bonuses: [0, 0] }));
    const add = (name, kind, done) => {
      const o = by[kind]?.[name];
      if (!o) return;
      o[0] += done ? 1 : 0;
      o[1]++;
    };
    for (const m of d.maps) {
      const of2 = (kind) => m.main?.[1] ?? kind;
      if (m.main) add("maps", m.main[1], m.main[2]);
      for (const [kind, done] of m.stages || []) add("stages", of2(kind), done);
      for (const [, , kind, done] of m.bonus || []) add("bonuses", of2(kind), done);
    }
    const sum = (kinds2) => Object.fromEntries(["maps", "stages", "bonuses"].map((name) => [name, kinds2.reduce(([dn, tt], k) => [dn + by[k][name][0], tt + by[k][name][1]], [0, 0])]));
    const of = (kind) => sum(MM_BAR_KINDS[kind] == null ? [0, 1, 2] : [MM_BAR_KINDS[kind]]);
    const kinds = Object.keys(MM_BAR_KINDS).filter((k) => Object.values(of(k)).some(([, total]) => total));
    if (!kinds.length) return;
    if (!kinds.includes(mmBarsKind)) mmBarsKind = "all";
    const pick = el("div", "surf-sort mm-bars-pick");
    pick.setAttribute("role", "group");
    pick.setAttribute("aria-label", "which maps the completion bars count");
    const rows = el("div", "mm-bars-rows");
    const draw = () => {
      const bars = Object.entries(of(mmBarsKind)).filter(([, [, total]]) => total).map(([name, [done, total]]) => {
        const b = { done, total, percent: (Math.floor(done / total * 1e4) / 100).toFixed(2) };
        const title = `${fmt(done)} of ${fmt(total)} ${name} on momentum mod${mmBarsKind === "all" ? "" : ` (${mmBarsKind} maps only)`}` + (d.complete === false ? `
(some of ${theirs ? "their" : "my"} runs didn't load, so it may be a little low)` : "") + `
the completion tab ${theirs ? "has" : "below has"} them map by map`;
        return completionBar(name, b, title);
      });
      rows.replaceChildren(...bars);
      for (const btn of pick.children) btn.setAttribute("aria-pressed", String(btn.dataset.kind === mmBarsKind));
    };
    for (const k of kinds) {
      const btn = el("button", "more", k === "all" ? "all maps" : k);
      btn.type = "button";
      btn.dataset.kind = k;
      btn.addEventListener("click", () => {
        mmBarsKind = k;
        try {
          localStorage.setItem(MM_BAR_KEY, k);
        } catch {
        }
        draw();
      });
      pick.append(btn);
    }
    draw();
    box.replaceChildren(...kinds.length > 1 ? [pick] : [], rows);
    box.hidden = false;
  }
  function ksfNumbers(s, w = W(null)) {
    const r = (x) => x && x.rank != null ? [`#${fmt(x.rank)}`, ` /${fmt(x.of)}`] : ["–"];
    return [stat("global rank", ...r(s.globalRank)), stat("country rank", ...r(s.countryRank)), stat("points", fmt(s.points)), timeStat(stat("total playtime", s.playtime || "–")), playedStat(stat("last online", s.lastOnline || "–"), s.firstPlayed, `${w.my} oldest time still on ksf (ksf doesn't show when someone first played, so it may be a bit earlier)`), ...s.title ? [stat("rank title", s.title)] : []];
  }
  const ksfBars = (s) => Object.entries(s.completion || {}).filter(([, b]) => b).map(([name, b]) => completionBar(name, b));
  function ksfCounts(s) {
    const titles = { wr: "world records", cp: "stage world records", b: "bonus world records", top: "top 10s" };
    return Object.entries(s.counts || {}).filter(([, v]) => typeof v === "number" && v > 0).map(([k, v]) => {
      const c = el("div", "ksf-count");
      c.title = titles[k] || k;
      c.append(el("span", "ksf-count-label", k), el("span", "ksf-count-value", fmt(v)));
      return c;
    });
  }
  function renderStats(s) {
    if (!s) return;
    $("ksf-numbers").replaceChildren(...ksfNumbers(s));
    $("ksf-bars").replaceChildren(...ksfBars(s));
    const counts = ksfCounts(s);
    $("ksf-counts").hidden = !counts.length;
    $("ksf-counts").replaceChildren(...counts);
    $("ksf-stats").hidden = false;
  }
  function renderKsf(k) {
    setSummary("ksf", k && !k.error ? ksfSummary(k.stats) : null);
    if (!k || k.error) {
      $("ksf").hidden = !k;
      $("ksf-error").hidden = false;
      $("ksf-error").textContent = `couldn't load ksf right now :( ${k?.error || ""}`;
      if (k) track("load failed", `ksf: ${String(k.error).slice(0, 60)}`);
      if (k) ksfToLinked();
      $("ksf").querySelectorAll(".surf-block > .surf-sub").forEach((h) => h.hidden = true);
      return;
    }
    renderStats(k.stats);
    renderPlaces(k.places, $("ksf-places"), k.points, () => loadAll().then((d) => d?.ksf?.maps || Promise.reject()), true);
    pointsChart(ksfChart, k.points, "ksf");
    shown.ksf = new Set((k.recent || []).map((r) => r.map));
    const recent = k.recentPbs ? allRowsKsf({ maps: k.recent || [] }) : (k.recent || []).map((r) => row({ href: r.url, image: r.image, altImage: r.altImage, map: r.map, middle: [el("span", "surf-map", r.map), groupChip(r.label), ...r.zone ? [chip(r.zone, "dim")] : []], date: r.date ? shortDate(r.date) : "", dateTitle: r.date ? ago(r.date) : "" }));
    $("ksf-recent").replaceChildren(...recent.length ? recent : [el("li", "surf-none", "nothing yet")]);
    const best = k.bestPbs ? allRowsKsf({ maps: k.best || [] }) : (k.best || []).map((r) => row({ href: r.url, image: r.image, altImage: r.altImage, map: r.map, middle: [el("span", "surf-map", r.map), groupChip(r.label), ...r.points != null ? [chip(`${fmt(r.points)} points`)] : [], ...r.replay ? [ksfReplayChip(r)] : []], date: r.date ? shortDate(r.date) : "", dateTitle: r.date ? ago(r.date) : "" }));
    $("ksf-best").replaceChildren(...best.length ? best : [el("li", "surf-none", "nothing yet")]);
    parsesPicks(k.recent);
    $("ksf").hidden = false;
    ksfToLinked();
  }
  function ksfToLinked() {
    if (!ksfLinked) return;
    const box = $(ksfLinked === "parses" ? "ksf-parses" : "ksf-tools");
    ksfLinked = null;
    requestAnimationFrame(() => box.scrollIntoView({ block: "start" }));
  }
  const ksfUrl = (map) => `https://ksf.surf/maps/${encodeURIComponent(map)}`;
  const ksfPicOf = (map) => `https://ksf.surf/images/${encodeURIComponent(map)}.jpg`;
  const ksfFull = (r) => ({ ...r, url: r.url || ksfUrl(r.map), image: r.image || ksfPicOf(r.map) });
  function ksfWhoHead(d, sub, onClear) {
    const p = d.player || {};
    const head = el("div", "mm-vs-who");
    const name = el(p.url ? "a" : "span", "mm-vs-name", p.name || "someone");
    if (p.url) {
      name.href = p.url;
      name.target = "_blank";
      name.rel = "noopener noreferrer";
      name.title = "their profile on ksf.surf";
    }
    const text = el("div", "mm-vs-who-text");
    text.append(name, el("span", "mm-vs-sub", d.self ? "that's me :3" : sub));
    const clear = el("button", "more", "[clear]");
    clear.type = "button";
    clear.addEventListener("click", onClear);
    head.append(...p.avatar ? [avatar(p.avatar, "mm-vs-pic")] : [], text, clear);
    return head;
  }
  function ksfStatsParts(d, w) {
    w = { ...w, ksf: d.self ? "" : d.player?.steam ?? null };
    const parts = [];
    const all = (d.maps?.list || []).map(ksfFull);
    if (d.stats) {
      const panel = el("div", "ksf-stats");
      const nums = el("div", "ksf-numbers");
      nums.append(...ksfNumbers(d.stats, w));
      const side = el("div", "ksf-side");
      const bars = el("div", "ksf-bars");
      bars.append(...ksfBars(d.stats));
      const counts = el("div", "ksf-counts");
      const c = ksfCounts(d.stats);
      counts.hidden = !c.length;
      counts.append(...c);
      side.append(bars, counts);
      const places = el("div", "mm-places");
      panel.append(nums, side, places);
      renderPlaces(d.places, places, null, all.length ? () => Promise.resolve(all) : null, true);
      parts.push(panel);
    }
    const list = (rows) => {
      const ol = el("ol", "surf-list");
      ol.append(...rows.length ? allRowsKsf({ maps: rows.map(ksfFull) }, w) : [el("li", "surf-none", "nothing yet")]);
      return ol;
    };
    parts.push(el("h3", "surf-sub", "best records"), list(d.best || []));
    parts.push(el("h3", "surf-sub", "recently played"), list(d.recent || []));
    if (all.length > (d.recent || []).length) {
      const btn = el("button", "more", `[show all ${fmt(all.length)} maps ${w.ive} completed]`);
      btn.type = "button";
      const box = el("div", "surf-all");
      box.hidden = true;
      const ol = el("ol", "surf-list");
      let shownN = 0;
      const more = el("button", "more", "[show more]");
      more.type = "button";
      const fill = () => {
        ol.append(...allRowsKsf({ maps: all.slice(shownN, shownN + 25) }, w));
        shownN = Math.min(all.length, shownN + 25);
        more.hidden = shownN >= all.length;
        more.textContent = `[show more · ${fmt(all.length - shownN)} left]`;
      };
      more.addEventListener("click", fill);
      box.append(el("p", "surf-all-note", `all ${fmt(all.length)} maps ${w.ive} completed${d.maps.of ? ` (of ${fmt(d.maps.of)})` : ""}, newest first`), ol, more);
      btn.addEventListener("click", () => {
        if (!shownN) fill();
        box.hidden = !box.hidden;
        btn.textContent = box.hidden ? `[show all ${fmt(all.length)} maps ${w.ive} completed]` : "[hide]";
      });
      parts.push(btn, box);
    }
    return parts;
  }
  const newestButton = (b, oldest) => {
    b.textContent = oldest ? "oldest" : "newest";
    b.title = oldest ? "oldest first; click again for newest first" : "newest first; click again for oldest first";
  };
  const KSF_VS_SORTS = [["close", "closest"], ["them", "you're furthest ahead"], ["me", "i'm furthest ahead"], ["new", "newest"]];
  function ksfVsParts(d) {
    const v = d.vs;
    if (!v || v.error) return [el("p", "surf-error", `couldn't line up our maps right now :( ${v?.error || ""}`)];
    const tiles = el("div", "ksf-numbers ksf-vs-tiles");
    tiles.append(stat("maps we've both done", fmt(v.both)), stat("you're faster on", fmt(v.theyWin)), stat("i'm faster on", fmt(v.iWin)), stat("only you've done", fmt(v.onlyThem)), stat("only i've done", fmt(v.onlyMe)));
    const parts = [tiles];
    if (v.both) {
      const split = el("div", "ksf-vs-split");
      const pct2 = Math.round(v.theyWin / v.both * 100);
      const a = el("div", "ksf-vs-split-you");
      a.style.width = `${pct2}%`;
      split.append(a);
      split.title = `you're faster on ${pct2}% of the maps we've both done`;
      const lab = el("div", "ksf-vs-split-labels");
      lab.append(el("span", "", `you ${pct2}%`), el("span", "", `me ${v.theyWin + v.iWin === v.both ? 100 - pct2 : Math.round(v.iWin / v.both * 100)}%`));
      parts.push(split, lab);
    }
    if (!v.maps?.length) return [...parts, el("p", "surf-all-note", "no maps we've both finished yet")];
    let sort = "close";
    let n = 25;
    const ol = el("ol", "surf-list ksf-vs-list");
    const more = el("button", "more", "[show more]");
    more.type = "button";
    const pick = el("div", "surf-sort");
    pick.setAttribute("role", "group");
    pick.setAttribute("aria-label", "sort the maps");
    const sorted = () => {
      const m = v.maps.slice();
      if (sort === "them") m.sort((a, b) => b.diff - a.diff);
      else if (sort === "me") m.sort((a, b) => a.diff - b.diff);
      else if (sort === "new" || sort === "old") {
        const at = (x) => Math.max(x.them.date || 0, x.me.date || 0);
        m.sort((a, b) => sort === "new" ? at(b) - at(a) : (at(a) || 1e15) - (at(b) || 1e15));
      }
      return m;
    };
    const draw = () => {
      const m = sorted();
      ol.replaceChildren(...m.slice(0, n).map(ksfVsRow));
      more.hidden = n >= m.length;
      more.textContent = `[show more · ${fmt(m.length - n)} left]`;
      for (const b of pick.children) b.setAttribute("aria-pressed", String(b.dataset.sort === (sort === "old" ? "new" : sort)));
      newestButton(pick.querySelector('[data-sort="new"]'), sort === "old");
    };
    for (const [k, label] of KSF_VS_SORTS) {
      const b = el("button", "more", label);
      b.type = "button";
      b.dataset.sort = k;
      b.addEventListener("click", () => {
        sort = k === "new" && sort === "new" ? "old" : k;
        n = 25;
        draw();
      });
      pick.append(b);
    }
    more.addEventListener("click", () => {
      n += 25;
      draw();
    });
    draw();
    const note = v.maps.length < v.both ? ` (the ${fmt(v.maps.length)} closest)` : "";
    parts.push(el("h3", "surf-sub", "map by map"), el("p", "surf-all-note", `every map we've both finished${note}: your time, mine and the gap`), pick, ol, more);
    return parts;
  }
  function ksfVsRow(x) {
    const name = el("span", "surf-map", x.map);
    name.title = x.map;
    const time = (who, r, win) => {
      const c = chip("", `ksf-vs-t${win ? " win" : ""}`);
      c.append(el("span", "ksf-vs-who", who), ` ${r.time}`);
      if (r.label) c.title = `${who === "you" ? "your" : "my"} ${r.time}: ${r.label}${r.date ? ` · ${shortDate(r.date)}` : ""}`;
      return c;
    };
    const gap = chip(x.diff ? `${x.diff > 0 ? "you" : "me"} by ${secs(Math.abs(x.diff))}` : "tied", `ksf-vs-gap ${x.diff > 0 ? "you" : x.diff < 0 ? "me" : ""}`);
    const li = row({ href: ksfUrl(x.map), image: ksfPicOf(x.map), map: x.map, middle: [name, ...x.tier != null ? [chip(`t${x.tier}`, "dim")] : [], time("you", x.them, x.diff > 0), time("me", x.me, x.diff < 0), gap], date: "" });
    li.querySelector(".surf-mid").classList.add("one-line");
    return li;
  }
  function ksfTool(kind) {
    const form = $(`ksf-${kind}-form`);
    const input = $(`ksf-${kind}-input`);
    const out = $(`ksf-${kind}-out`);
    const param = `ksf-${kind}`;
    let req = 0;
    const setParam = (q) => {
      try {
        const u = new URL(location.href);
        if (q) u.searchParams.set(param, q);
        else u.searchParams.delete(param);
        history.replaceState(history.state, "", u.href);
      } catch {
      }
    };
    const clear = () => {
      req++;
      out.hidden = true;
      out.replaceChildren();
      setParam("");
      input.value = "";
      input.focus();
    };
    async function run(q) {
      q = String(q || "").trim().slice(0, 200);
      if (!q) return;
      const mine = ++req;
      out.hidden = false;
      out.replaceChildren(el("p", "surf-all-note", "looking you up on ksf…"));
      setParam(q);
      track(`ksf ${kind}`, q.slice(0, 40));
      let d;
      try {
        d = await fetch(`/api/surf?ksf=${encodeURIComponent(q)}${kind === "compare" ? "&vs=1" : ""}`).then((r) => r.json());
      } catch {
        d = { error: "couldn't reach the server, try again" };
      }
      if (mine !== req) return;
      if (!d || d.error) return out.replaceChildren(el("p", "surf-error", `couldn't find you :( ${d?.error || ""}`));
      if (d.matches) return renderMatches(d.matches, out, (id) => run(`momentum:${id}`), d.total);
      if (d.player?.steam && /^momentum:/.test(q)) setParam(d.player.steam);
      const w = W({ you: true });
      if (kind === "compare" && d.self) return out.replaceChildren(ksfWhoHead(d, "", clear), el("p", "surf-all-note", "that's me! nothing to compare :3"));
      out.replaceChildren(ksfWhoHead(d, kind === "compare" ? "you vs me on ksf" : "your ksf stats", clear), ...kind === "compare" ? ksfVsParts(d) : ksfStatsParts(d, w));
    }
    form.addEventListener("submit", (ev) => {
      ev.preventDefault();
      run(input.value);
    });
    return { run, input };
  }
  const ksfTabs = [...document.querySelectorAll("#ksf-tools .surf-tab")];
  function showKsfTool(name, focus = false) {
    for (const t of ksfTabs) {
      const on = t.dataset.tab === name;
      t.setAttribute("aria-selected", String(on));
      t.tabIndex = on ? 0 : -1;
      $(t.getAttribute("aria-controls")).hidden = !on;
      if (on && focus) t.focus();
    }
  }
  ksfTabs.forEach((t, i) => {
    t.addEventListener("click", () => showKsfTool(t.dataset.tab));
    t.addEventListener("keydown", (ev) => {
      const step = { ArrowRight: 1, ArrowLeft: -1 }[ev.key];
      if (!step) return;
      ev.preventDefault();
      showKsfTool(ksfTabs[(i + step + ksfTabs.length) % ksfTabs.length].dataset.tab, true);
    });
  });
  const ksfTools = { stats: ksfTool("stats"), compare: ksfTool("compare") };
  const ksfFailed = (out, retry) => (err) => {
    console.error(err);
    retry();
    out.hidden = false;
    out.removeAttribute("aria-busy");
    out.replaceChildren(el("p", "surf-error", "couldn't load this part :( check the connection and try again"));
  };
  let ksfMoreLoad = null;
  for (const kind of ["recommend", "completion", "in-depth"]) {
    const input = $(`ksf-${kind}-input`), out = $(`ksf-${kind}-out`), param = `ksf-${kind}`;
    const setParam = (q) => {
      try {
        const u = new URL(location.href);
        if (q == null) u.searchParams.delete(param);
        else u.searchParams.set(param, q);
        history.replaceState(history.state, "", u.pathname + u.search.replace(/=(?=&|$)/g, "") + u.hash);
      } catch {
      }
    };
    const clear = () => {
      out._req = (out._req || 0) + 1;
      out.hidden = true;
      out.replaceChildren();
      setParam(null);
      input.value = "";
      input.focus();
    };
    const run = (q) => (ksfMoreLoad ||= import("/surf-ksf.js").then((m) => m.ksfMore({ el, fmt, chip, row, secs, clock, stat, shortDate, ksfUrl, ksfPicOf, whoHead: ksfWhoHead, renderMatches, compCard, track }))).then((m) => m.show(kind, q, { out, setParam, clear })).catch(ksfFailed(out, () => ksfMoreLoad = null));
    $(`ksf-${kind}-form`).addEventListener("submit", (ev) => {
      ev.preventDefault();
      run(input.value);
    });
    ksfTools[kind] = { run, input };
  }
  let ksfLinked = null;
  try {
    const params = new URL(location.href).searchParams;
    for (const kind of Object.keys(ksfTools)) {
      const q = params.get(`ksf-${kind}`);
      if (q == null) continue;
      showKsfTool(kind);
      ksfLinked = kind;
      ksfTools[kind].input.value = q;
      if (q) setTimeout(() => ksfTools[kind].run(q));
      break;
    }
  } catch {
  }
  let parsesLoad = null;
  const parses = (use) => (parsesLoad ||= import("/surf-parses.js").then((m) => m.mapParses({ el, fmt, shortDate, clock, track, avatar, renderMatches, openKsf }))).then(use, () => {
    parsesLoad = null;
    const out = $(`ksf-parses-${$("tool-ksf-parses-map").hidden ? "player" : "map"}-out`);
    out.hidden = false;
    out.replaceChildren(el("p", "surf-error", "couldn't load this part :( check the connection and try again"));
  });
  const parsesTabs = [...document.querySelectorAll("#ksf-parses .surf-tab")];
  parsesTabs.forEach((t, i) => {
    t.addEventListener("click", () => parses((p) => p.showTab(t.dataset.tab)));
    t.addEventListener("keydown", (ev) => {
      if (ev.key !== "ArrowRight" && ev.key !== "ArrowLeft") return;
      ev.preventDefault();
      parses((p) => p.showTab(parsesTabs[1 - i].dataset.tab, true));
    });
  });
  $("ksf-parses-map").addEventListener("focus", () => parses((p) => p.suggest()));
  $("ksf-parses-map-form").addEventListener("submit", (ev) => {
    ev.preventDefault();
    parses((p) => p.showMap($("ksf-parses-map").value));
  });
  $("ksf-parses-player-form").addEventListener("submit", (ev) => {
    ev.preventDefault();
    parses((p) => p.showPlayer($("ksf-parses-who").value));
  });
  function parsesPicks(recent) {
    const picks = [...new Set((recent || []).map((r) => r.map))].slice(0, 5);
    const box = $("ksf-parses-picks");
    box.hidden = !picks.length;
    box.replaceChildren("my last ones: ", ...picks.map((map) => {
      const b = el("button", "more", `[${map.replace(/^surf_/, "")}]`);
      b.type = "button";
      b.addEventListener("click", () => parses((p) => p.showMap(map)));
      return b;
    }));
  }
  try {
    const params = new URL(location.href).searchParams;
    const map = params.get("ksf-parses"), who = params.get("ksf-parses-player");
    if (map || who != null) {
      ksfLinked = "parses";
      setTimeout(() => parses((p) => map ? p.showMap(map) : (p.showTab("player"), p.showPlayer(who))));
    }
  } catch {
  }
  function groupTitle(group, range) {
    if (group === "top 10") return "top 10: above the groups";
    if (!range) return "";
    if (group === "no group") return `slower than rank ${fmt(range[0] - 1)}, so no group`;
    const i = Number(group.slice(1));
    if (!(i >= 1 && i <= 6)) return "";
    return `group ${i}: ranks ${fmt(range[0])}-${fmt(range[1])}`;
  }
  document.addEventListener("click", () => document.querySelectorAll(".surf-item.show-status").forEach((x) => x.classList.remove("show-status")));
  const PTS_SYSTEMS = { ksf: { name: "ksf v2", long: "ksf v2: ksf.surf's points since dec 2026", how: "flat points for the rank or group (wr 10,000, rank 2 7,000, 3 5,000, 4 3,700, 5 3,000, 6 2,400, 7 1,900, 8 1,500, 9 1,200, 10 1,000; g1 250, g2 150, g3 80, g4 40, g5 20, g6 10), plus points for finishing the map, its stages and bonuses, and 1,500 for each stage wr and 2,000 for each bonus wr. beta and unranked maps count too", place: "the flat points ksf gives" }, ksf1: { name: "ksf v1", long: "ksf v1: ksf.surf's points before dec 2026", how: "a share of each map's ksf wr points for the rank or group, plus points for finishing the map, its stages and bonuses. beta and unranked maps count too", place: "a share of the map's ksf wr points" }, mm: { name: "momentum v1", long: "momentum v1: momentum mod's own rank xp (from its code; the game doesn't give it out yet)", how: "every finish gets 50,000 / (rank + 49), plus for the top 10 3,000 (wr), 2,250, 2,041, 1,830, 1,710, 1,590, 1,515, 1,440, 1,365, 1,290 (rank 10), or 600 / 390 / 211 / 90 for momentum's 4 xp groups (sized from the finishers), plus points for each bonus by how hard it is (ksf's bonus tiers: y 2,000, x 700, s 250, a 100, b 50, c 25, d 12, e 5, f 2). no points for finishing or stages. beta and unranked maps count too (momentum's own leaves them and the bonuses out)", place: "momentum's points for the top 10 or its xp group" }, mm2: { name: "momentum v2", long: "momentum v2: the rank points momentum mod is working on (from its code; not in the game yet, and the numbers can still change)", how: "the wr gets about 264 × 1.293 for each tier over t1 × finishers^0.34 (a t1 map 1,000 have finished: 2,770, a t5: 7,740), and everyone after it a share of that by their rank: about 70% for rank 2, 30% for rank 10, 7% for rank 100, nothing for the last place. finishing gives a tenth of the 264 part on top (t1 26, t5 74, t10 267). your places on a map's stages count the same way, all of them together for half as much as the map, and its ranked bonuses for a quarter. beta and unranked maps give nothing, like it'll be in the game", place: "momentum's points for the rank" } };
  const PTS_ORDER = Object.keys(PTS_SYSTEMS);
  const PTS_KEY = "surf-points-system";
  const PTS_SITE_KEY = "surf-points-default";
  const stored = (k) => {
    try {
      const v = localStorage.getItem(k);
      return v in PTS_SYSTEMS ? v : null;
    } catch {
      return null;
    }
  };
  let ptsSite = stored(PTS_SITE_KEY) || "mm";
  let ptsSys = stored(PTS_KEY) || ptsSite;
  const ptsDefault = () => ptsSys === PTS_ORDER[0];
  const ptsOf = (r) => ptsDefault() ? r?.points ?? null : r?.pointsBy?.[ptsSys] ?? null;
  const MM_GROUP_OF = { 600: 1, 390: 2, 211: 3, 90: 4 };
  function partsOf(r) {
    const p = r?.pointsParts;
    const n = ptsOf(r);
    if (ptsDefault()) return p || null;
    if (ptsSys === "mm2") return n == null ? null : r.mm2Parts || null;
    if (n == null || !p) return null;
    if (ptsSys === "ksf1") return { ...p, wrcp: 0, wrcpCount: 0, wrb: 0, wrbCount: 0, place: n - p.finish - p.stages - p.bonuses };
    const formula = r.rank >= 1 ? Math.ceil(5e4 / (r.rank + 49)) : 0;
    const place = n - formula - (p.bonuses || 0);
    return { finish: 0, formula, place, xpGroup: r.rank <= 10 ? 0 : MM_GROUP_OF[place] ?? null, stages: 0, stageCount: 0, bonuses: p.bonuses || 0, bonusCount: p.bonusCount || 0, wrcp: 0, wrcpCount: 0, wrb: 0, wrbCount: 0 };
  }
  const sysPts = (pts) => {
    if (!pts || ptsDefault()) return pts;
    const b = pts.by?.[ptsSys];
    return { ...pts, total: b?.total ?? null, gained: b?.gained ?? null, history: b?.history ?? null, estUntil: b?.estUntil ?? null, partial: pts.partial || !!b?.partial };
  };
  const byVal = (o, key) => o == null ? null : ptsDefault() ? o[key] ?? null : o[`${key}By`]?.[ptsSys] ?? null;
  const inSys = () => PTS_SYSTEMS[ptsSys].long;
  const activityNote = (rows) => (rows || []).some((r) => pbGainOf(r)?.estimate && pbGainOf(r).gain) ? ` · ≈+40: about how many points the pb added (estimated)` : "";
  const pbGainOf = (r) => ptsDefault() ? r.pbGain != null ? { gain: r.pbGain, estimate: !!r.pbGainEstimate } : null : r.pbGainBy?.[ptsSys] || null;
  const ptsRedraws = /* @__PURE__ */ new Map();
  function setPtsSys(sys) {
    if (!(sys in PTS_SYSTEMS) || sys === ptsSys) return;
    ptsSys = sys;
    try {
      sys === ptsSite ? localStorage.removeItem(PTS_KEY) : localStorage.setItem(PTS_KEY, sys);
    } catch {
    }
    track("surf", `points ${sys}`);
    redrawPoints();
  }
  function setPtsSite(sys) {
    if (!(sys in PTS_SYSTEMS)) return;
    ptsSite = sys;
    try {
      localStorage.setItem(PTS_SITE_KEY, sys);
    } catch {
    }
    const own = stored(PTS_KEY);
    if (own === sys) {
      try {
        localStorage.removeItem(PTS_KEY);
      } catch {
      }
    }
    if (own && own !== sys) return;
    if (ptsSys === sys) return;
    ptsSys = sys;
    redrawPoints();
  }
  function redrawPoints() {
    for (const redraw of ptsRedraws.values()) {
      try {
        redraw();
      } catch {
      }
    }
  }
  function ptsSwitch(where = "momentum") {
    const next = PTS_ORDER[(PTS_ORDER.indexOf(ptsSys) + 1) % PTS_ORDER.length];
    const b = el("button", "mm-place-name mm-pts-switch");
    b.type = "button";
    b.dataset.where = where;
    b.append(el("span", "", "points"), " ", el("span", "mm-pts-sys", `${PTS_SYSTEMS[ptsSys].name} ⇄`));
    b.title = `${PTS_SYSTEMS[ptsSys].long}. tap for ${PTS_SYSTEMS[next].long}`;
    b.setAttribute("aria-label", `points ${PTS_SYSTEMS[ptsSys].long}. switch to ${PTS_SYSTEMS[next].name}`);
    b.addEventListener("click", (e) => {
      e.stopPropagation();
      setPtsSys(next);
      requestAnimationFrame(() => document.querySelector(`.mm-pts-switch[data-where="${where}"]`)?.focus({ preventScroll: true }));
    });
    return b;
  }
  function ptsPicker(where) {
    const box = el("div", "surf-sort pts-picker");
    box.setAttribute("role", "group");
    box.setAttribute("aria-label", "points system");
    box.append(el("span", "pts-picker-label", "points in"));
    for (const k of PTS_ORDER) {
      const b = el("button", "more", PTS_SYSTEMS[k].name);
      b.type = "button";
      b.title = PTS_SYSTEMS[k].long;
      b.setAttribute("aria-pressed", String(k === ptsSys));
      b.addEventListener("click", () => {
        setPtsSys(k);
        requestAnimationFrame(() => document.querySelector(`.pts-picker[data-where="${where}"] [aria-pressed="true"]`)?.focus({ preventScroll: true }));
      });
      box.append(b);
    }
    box.dataset.where = where;
    return box;
  }
  const signedPts = (n) => `${n < 0 ? "−" : "+"}${fmt(Math.abs(n))}`;
  const SMALL_LOSS = 2;
  const PAGE_MAPS = 25;
  function pagedList(items, size = PAGE_MAPS) {
    const ul = el("ul", "mm-gc-list");
    if (items.length <= size) {
      ul.append(...items);
      return [ul];
    }
    const pages = Math.ceil(items.length / size);
    let page = 0;
    const nav = el("div", "mm-gc-pager");
    const btn = (text, label, to) => {
      const b = el("button", "more", text);
      b.type = "button";
      b.setAttribute("aria-label", label);
      b.addEventListener("click", () => show(to()));
      return b;
    };
    const first = btn("[«]", "first page", () => 0);
    const prev = btn("[‹ prev]", "previous page", () => page - 1);
    const next = btn("[next ›]", "next page", () => page + 1);
    const last = btn("[»]", "last page", () => pages - 1);
    first.title = "first page";
    last.title = "last page";
    const num = el("input", "mm-gc-page-num");
    num.type = "number";
    num.min = "1";
    num.max = String(pages);
    num.inputMode = "numeric";
    num.setAttribute("aria-label", `page (1 to ${pages})`);
    const go = () => {
      const n = Math.round(Number(num.value));
      if (num.value !== "" && Number.isFinite(n)) show(n - 1);
      else num.value = String(page + 1);
    };
    num.addEventListener("change", go);
    num.addEventListener("keydown", (ev) => {
      if (ev.key === "Enter") {
        ev.preventDefault();
        go();
      }
    });
    num.addEventListener("focus", () => num.select());
    const at = el("span", "mm-gc-page");
    at.append("page ", num, ` of ${fmt(pages)}`);
    const range = el("span", "mm-gc-range");
    range.setAttribute("aria-live", "polite");
    const show = (p) => {
      page = Math.max(0, Math.min(pages - 1, p));
      const from = page * size;
      ul.replaceChildren(...items.slice(from, from + size));
      num.value = String(page + 1);
      range.textContent = `maps ${fmt(from + 1)}–${fmt(Math.min(from + size, items.length))} of ${fmt(items.length)}`;
      const had = document.activeElement;
      first.disabled = prev.disabled = page === 0;
      next.disabled = last.disabled = page === pages - 1;
      if (had?.disabled) (had === first || had === prev ? next : prev).focus({ preventScroll: true });
      if (menu?.box.contains(ul)) {
        placeMenu();
        const head = ul.previousElementSibling || ul;
        if (head.offsetTop < menu.box.scrollTop) menu.box.scrollTop = head.offsetTop - 8;
      }
    };
    const row2 = el("div", "mm-gc-pager-row");
    row2.append(el("span", "mm-gc-pager-side"), at, el("span", "mm-gc-pager-side"));
    row2.firstChild.append(first, prev);
    row2.lastChild.append(next, last);
    nav.append(row2, range);
    show(0);
    return [ul, nav];
  }
  const placeShort = (p) => !p || p === "no group" ? "no group" : p;
  function gainCard(box, name, span, g, ksf = false) {
    const n = g?.points ?? null;
    const head = el("div", "mm-gc-head");
    const big = el("span", `mm-gc-total ${n > 0 ? "up" : n < 0 ? "down" : ""}`.trim(), n == null ? "–" : `${g.estimate && n ? "≈" : ""}${signedPts(n)}`);
    head.append(big, el("span", "mm-gc-span", `points in ${span}`));
    const parts = [head];
    if (n == null) {
      parts.push(el("p", "mm-gc-note", "nothing saved from that far back yet"));
      return box.replaceChildren(...parts);
    }
    const mapName = (map, short = false) => {
      const text = short ? map.replace(/^surf_/, "") : map;
      const a = /^[\w.-]{1,64}$/.test(map) ? mapPageLink(map, text) : el("span", "", text);
      a.classList.add("mm-gc-name");
      if (!short) a.title = `${map}: its page here`;
      return a;
    };
    if (g.mine == null) {
      if (g.estimate && g.since && !ksf) parts.push(el("p", "mm-gc-note", "estimated: a map counts from the first time i finished it, so a faster time on one i'd finished before then isn't in the number"));
      else if (g.estimate) parts.push(el("p", "mm-gc-note", `estimated from the maps i pb'd then: each counts all the points it gives now, and ${ksf ? "stages, bonuses and " : ""}other players' runs aren't in it`));
      else parts.push(el("p", "mm-gc-note", "can't split this map by map yet (each map's points aren't saved from that far back), so here are the maps i pb'd in that time, each at the points it gives now"));
      const pbs = g.pbs;
      if (pbs?.list?.length) {
        const items = pbs.list.map((c) => {
          const li = el("li", "mm-gc-map up");
          const what = el("span", "mm-gc-what");
          if (c.to && c.to !== "no group") what.append(el("span", "mm-gc-move", c.to));
          li.append(mapName(c.map), what, el("span", "mm-gc-pts", fmt(c.points)));
          return li;
        });
        if (pbs.more) {
          const li = el("li", "mm-gc-rest up");
          const top = el("div", "mm-gc-rest-top");
          top.append(el("span", "mm-gc-name", `${fmt(pbs.more)} more map${pbs.more === 1 ? "" : "s"}`), el("span", "mm-gc-what", ""), el("span", "mm-gc-pts", fmt(pbs.morePoints)));
          li.append(top);
          items.push(li);
        }
        const n2 = pbs.list.length + (pbs.more || 0);
        const h = el("div", "mm-gc-section up");
        h.append(el("span", "", `maps i pb'd: ${fmt(n2)}`), el("span", "mm-gc-section-what", "points each gives now"));
        parts.push(h, ...pagedList(items));
      } else if (g.pbs) parts.push(el("p", "mm-gc-note", "no new pbs in that time"));
      return box.replaceChildren(...parts);
    }
    const from = el("p", "mm-gc-from");
    const bit = (v, label) => {
      const b = el("span", `mm-gc-from-part ${v > 0 ? "up" : v < 0 ? "down" : ""}`.trim());
      b.append(el("b", "", signedPts(v)), ` ${label}`);
      return b;
    };
    from.append(bit(g.mine, "from my pbs"), el("span", "mm-gc-dot", "·"), bit(g.others, ksf ? "from stages, bonuses & other players" : "from other players & tier changes"));
    parts.push(from);
    if (g.reset) {
      const maps = g.resets || (g.changes || []).filter((c) => c.reset && c.was);
      const one = maps.length === 1 && maps[0].was === -g.reset;
      const note = el("p", "mm-gc-note", `not counted: the ${fmt(-g.reset)} points my old ${one ? "pb" : "pbs"} had on `);
      if (one) note.append(mapName(maps[0].map), ` before it left ${maps[0].reset === "unranked" ? "its unranked leaderboard" : "beta"} (momentum reset its leaderboard, and my new time counts from scratch)`);
      else {
        note.append("maps that left beta or their unranked leaderboard since (momentum reset their leaderboards, and my new times count from scratch)");
        maps.forEach((m, i) => note.append(i ? ", " : ": ", mapName(m.map), ` ${fmt(m.was)}`));
        if (maps.length && maps.reduce((s, m) => s + m.was, 0) < -g.reset) note.append(" and others");
      }
      parts.push(note);
    }
    if (g.start && g.since) {
      const h = Math.round((Date.now() - g.since) / (60 * 60 * 1e3));
      const ago2 = h < 48 ? `${h} hours` : `${Math.round(h / 24)} days`;
      parts.push(el("p", "mm-gc-note", `${ksf ? "stages, bonuses & other players' runs" : "other players' runs & tier changes"} since ${ago2} ago (the closest save to the start)`));
    }
    const list = g.changes || [];
    const ups = list.filter((c) => c.points > 0);
    const downs = list.filter((c) => c.points < 0);
    const unlisted = g.points - list.reduce((s, c) => s + c.points, 0);
    const moreUp = g.moreUp ?? (g.more ? Math.max(0, unlisted) : 0);
    const moreDown = g.moreDown ?? (g.more ? Math.min(0, unlisted) : 0);
    const line = (c) => {
      const li = el("li", `mm-gc-map ${c.points > 0 ? "up" : "down"}`);
      const nameCell = mapName(c.map);
      const what = el("span", "mm-gc-what");
      if (c.mine) what.append(el("span", "mm-gc-pb", c.from == null ? "first finish" : "pb"));
      if (c.reset) {
        const k = el("span", "mm-gc-move", `${c.reset} → ${c.now || "ranked"}`);
        k.title = `the map left ${c.reset === "unranked" ? "its unranked leaderboard" : "beta"} and momentum reset its leaderboard: my new pb counts from scratch, and my ${c.reset} pb's ${c.was != null ? `${fmt(c.was)} ` : ""}points aren't counted as lost (the run is kept on the map's popup)`;
        what.append(k);
      }
      if (c.from != null && c.to != null && c.from !== c.to) what.append(el("span", "mm-gc-move", `${placeShort(c.from)} → ${placeShort(c.to)}`));
      else if (c.from == null && c.to != null && c.to !== "no group") what.append(el("span", "mm-gc-move", c.to));
      li.append(nameCell, what, el("span", "mm-gc-pts", signedPts(c.points)));
      return li;
    };
    const restLine = (cls, label, what, pts, maps = [], left = 0) => {
      const li = el("li", `mm-gc-rest ${cls}`);
      const top = el("div", "mm-gc-rest-top");
      top.append(el("span", "mm-gc-name", label), el("span", "mm-gc-what", what), el("span", "mm-gc-pts", signedPts(pts)));
      li.append(top);
      if (maps.length || left) {
        const names = el("div", "mm-gc-rest-names");
        maps.forEach((m, i) => names.append(...i ? [", "] : [], mapName(m, true)));
        if (left) names.append(`${maps.length ? ", " : ""}${fmt(left)} more`);
        li.append(names);
      }
      return li;
    };
    const section = (title, total, cls, items) => {
      const h = el("div", `mm-gc-section ${cls}`);
      h.append(el("span", "", title), el("span", "mm-gc-section-pts", signedPts(total)));
      return [h, ...pagedList(items)];
    };
    const upMore = moreUp;
    if (ups.length || upMore) {
      const items = ups.map(line);
      if (upMore) items.push(restLine("up", "other maps", "", upMore));
      parts.push(...section(upMore ? "gained" : `gained on ${fmt(ups.length)} map${ups.length === 1 ? "" : "s"}`, ups.reduce((s, c) => s + c.points, 0) + upMore, "up", items));
    }
    const small = (c) => c.points >= -SMALL_LOSS && !c.mine && (c.from == null || c.from === c.to);
    const bigDowns = downs.filter((c) => !small(c));
    const smallDowns = downs.filter(small);
    const restN = smallDowns.length + (moreDown ? g.more || 0 : 0);
    const restPts = smallDowns.reduce((s, c) => s + c.points, 0) + moreDown;
    const downTotal = downs.reduce((s, c) => s + c.points, 0) + moreDown;
    const downMaps = downs.length + (moreDown ? g.more || 0 : 0);
    if (downMaps) {
      const items = bigDowns.map(line);
      if (restN) {
        const left = restN - smallDowns.length;
        items.push(restLine("down", `${bigDowns.length ? "small losses on " : ""}${fmt(restN)} map${restN === 1 ? "" : "s"}`, `−${SMALL_LOSS} or less each`, restPts, smallDowns.map((c) => c.map), left));
      }
      parts.push(...section(`lost on ${fmt(downMaps)} map${downMaps === 1 ? "" : "s"}`, downTotal, "down", items));
    }
    if (!ups.length && !downs.length && !g.more) parts.push(el("p", "mm-gc-note", "no map's points changed"));
    box.replaceChildren(...parts);
  }
  function gainTile(c, fill, label) {
    let pinned = false;
    const open2 = () => {
      if (menu?.from === c) return;
      closeMenu();
      pinned = false;
      const box = el("div", "mm-times mm-gain-card");
      box.setAttribute("role", "group");
      box.setAttribute("aria-label", label);
      box.id = "mm-gain-card";
      fill(box);
      box.addEventListener("pointerleave", (ev) => ev.pointerType === "mouse" && !pinned && leave());
      box.addEventListener("click", () => {
        pinned = true;
      });
      document.body.append(box);
      menu = { from: c, box };
      c.setAttribute("aria-describedby", box.id);
      c.classList.add("open");
      placeMenu();
    };
    const close = () => {
      pinned = false;
      clearTimeout(leaving);
      if (menu?.from === c) closeMenu();
    };
    let leaving = 0;
    const leave = () => {
      clearTimeout(leaving);
      leaving = setTimeout(() => !pinned && menu?.from === c && !menu.box.matches(":hover") && !c.matches(":hover") && close(), 200);
    };
    c.tabIndex = 0;
    c.setAttribute("role", "button");
    c.setAttribute("aria-label", label);
    c.classList.add("mm-gain-tile");
    c.addEventListener("pointerenter", (ev) => ev.pointerType === "mouse" && open2());
    c.addEventListener("pointerleave", (ev) => ev.pointerType === "mouse" && !pinned && leave());
    c.addEventListener("click", () => {
      if (menu?.from === c && pinned) return close();
      open2();
      pinned = true;
    });
    c.addEventListener("focus", () => c.matches(":focus-visible") && open2());
    c.addEventListener("blur", (ev) => !pinned && !menu?.box.contains(ev.relatedTarget) && close());
    c.addEventListener("keydown", (ev) => {
      if (ev.key === "Enter" || ev.key === " ") {
        ev.preventDefault();
        c.click();
      }
      const first = menu?.from === c && menu.box.querySelector("a[href]");
      if (ev.key === "Tab" && !ev.shiftKey && first) {
        ev.preventDefault();
        first.focus();
      }
    });
  }
  const POINT_PERIODS = { day: "the last 24 hours", week: "the last 7 days", month: "the last 30 days", year: "the last 365 days" };
  const KSF_TITLES = [[0, "rookie"], [1e3, "beginner"], [2500, "casual"], [4e3, "skilled"], [6e3, "proficient"], [9e3, "adept"], [13e3, "accomplished"], [27500, "experienced", 1500], [5e4, "seasoned", 750], [72500, "exceptional", 500], [104e3, "hotshot", 350], [134e3, "expert", 200], [23e4, "pro", 100], [372e3, "veteran", 50], [645e3, "elite", 25], [1e6, "master", 10]];
  function ksfTitleAt(total) {
    const n = Math.max(0, total || 0);
    let i = 0;
    while (i + 1 < KSF_TITLES.length && n >= KSF_TITLES[i + 1][0]) i++;
    return [i, KSF_TITLES[i], KSF_TITLES[i + 1] || null];
  }
  function ksfTitleCell(total, partial, ksf = false) {
    const n = Math.max(0, total || 0);
    const [, [, name], next] = ksfTitleAt(n);
    const c = el("div", "mm-place mm-place-title");
    c.tabIndex = 0;
    c.setAttribute("role", "button");
    c.setAttribute("aria-haspopup", "true");
    c.setAttribute("aria-expanded", "false");
    c.title = `ksf rank: ${name}` + (next ? ` · ${fmt(next[0] - n)} points to ${next[1]}` : "") + " (tap for every rank)";
    const open2 = () => openMenu(c, async () => null, "ksf rank titles", (box) => fillTitles(box, n, partial, ksf));
    c.addEventListener("click", open2);
    c.addEventListener("keydown", (ev) => {
      if (ev.key === "Enter" || ev.key === " ") {
        ev.preventDefault();
        open2();
      }
    });
    const v = el("span", "mm-place-value", name);
    c.append(el("span", "mm-place-label", next ? `${fmt(next[0] - n)} to ${next[1]}` : "ksf rank"), v);
    return c;
  }
  function fillTitles(box, n, partial, ksf = false) {
    const [at, [from, name], next] = ksfTitleAt(n);
    const sys = ksf ? { name: "ksf" } : PTS_SYSTEMS[ptsSys];
    const head = el("div", "mm-rank-head");
    head.append(el("span", "mm-rank-name", name), el("span", "mm-rank-pts", `${fmt(n)} ${sys.name} points${partial ? " so far" : ""}`));
    const bar = el("div", "mm-xp-bar mm-rank-bar");
    const fill = el("div", "mm-xp-fill");
    fill.style.width = `${next ? Math.min(100, Math.max(0, (n - from) / (next[0] - from) * 100)) : 100}%`;
    bar.append(fill);
    const to = el("p", "mm-rank-to", next ? `${fmt(next[0] - n)} to ${next[1]}` : "the highest rank");
    const list = el("ol", "mm-rank-list");
    KSF_TITLES.forEach(([pts, title, top], i) => {
      const li = el("li", `mm-rank${i < at ? " done" : i === at ? " now" : ""}`);
      li.append(el("span", "mm-rank-title", title), el("span", "mm-rank-top", top ? `top ${fmt(top)}` : ""), el("span", "mm-rank-at", fmt(pts)));
      if (top) li.title = `ksf gives ${title} by leaderboard place (its top ${fmt(top)}); ${fmt(pts)} is about the points that place has`;
      list.append(li);
    });
    const foot = el("p", "mm-rank-foot", !ksf && /^mm/.test(ptsSys) ? `ksf's cutoffs on ${sys.name} points (they run bigger than ksf's, so you land higher than in ksf v2)` : `ksf's cutoffs on ${sys.name} points`);
    box.replaceChildren(el("p", "mm-times-note", "ksf rank title"), head, bar, to, list, foot);
  }
  function pointsRow(pts, ksf = false) {
    if (!ksf) pts = sysPts(pts);
    const line = el("div", "mm-place-row mm-points");
    line.append(ksf ? el("span", "mm-place-name", "points") : ptsSwitch());
    const cells = el("div", "mm-place-cells mm-place-points");
    for (let [name, span] of Object.entries(POINT_PERIODS)) {
      const g = pts.gained?.[name];
      if (name === "day" && g?.since && !g.start) {
        const h = Math.round((Date.now() - g.since) / (60 * 60 * 1e3));
        if (h !== 24) span = h <= 1 ? "the last hour" : `the last ${h} hours`;
      }
      const n = g?.points ?? null;
      const c = el("div", `mm-place${n ? "" : " zero"}`);
      const sign = n > 0 ? "+" : n < 0 ? "−" : "";
      gainTile(c, (box) => gainCard(box, name, span, g, ksf), `${name}: ${n == null ? `points in ${span}: none saved yet` : `${signedPts(n)} points in ${span}${g.mine != null ? `: ${signedPts(g.mine)} from my pbs, ${signedPts(g.others)} from ${ksf ? "stages, bonuses and " : ""}other players` : ""}`}`);
      const v = el("span", "mm-place-value", n == null ? "–" : `${sign}${fmt(Math.abs(n))}`);
      if (g?.estimate && n) v.prepend(el("span", "mm-place-approx", "≈"));
      c.append(el("span", "mm-place-label", name), v);
      cells.append(c);
    }
    if (pts.total != null) cells.append(ksfTitleCell(pts.total, pts.partial, ksf));
    const t = el("div", `mm-place mm-place-total${pts.total ? "" : " zero"}`);
    if (ksf) t.title = "my points on ksf.surf";
    else t.title = `${PTS_SYSTEMS[ptsSys].long}, worked out from momentum ranks: ${PTS_SYSTEMS[ptsSys].how}` + (pts.partial ? pts.from < pts.of ? `. only ${fmt(pts.from)} of ${fmt(pts.of)} maps are ranked so far, so it's still going up` : `. ${ptsSys === "mm2" ? "places on stages and bonuses" : "stage and bonus wrs"} are still being checked, so it can still go up` : "") + (pts.by ? `

in each system: ${PTS_ORDER.map((k) => `${PTS_SYSTEMS[k].name} ${pts.by[k]?.total == null ? "–" : fmt(pts.by[k].total)}`).join(" · ")}` : "");
    t.append(el("span", "mm-place-label", pts.partial ? "so far" : "total"), el("span", "mm-place-value", pts.total == null ? "–" : fmt(pts.total)));
    line.append(cells, t);
    const est = Object.keys(POINT_PERIODS).some((name) => pts.gained?.[name]?.estimate && pts.gained[name].points);
    return est ? [line, el("p", "mm-approx-note", "≈ estimated from my pb dates (from before the totals were saved). tap a box for how")] : line;
  }
  function placeCard(box, what, test, load, ksf, who = null) {
    box.replaceChildren(el("p", "mm-gc-note", "loading the maps…"));
    const ptsOf2 = (r) => (ksf ? r.points : r.pointsBy?.[ptsSys] ?? r.points) ?? null;
    const done = (parts) => {
      if (menu?.box !== box) return;
      box.replaceChildren(...parts);
      placeMenu();
    };
    load().then((all) => {
      const maps = (Array.isArray(all) ? all : []).map((r) => {
        if (!ksf) return r;
        const rank = /^rank (\d+)$/.exec(r.label || "");
        return { ...r, rank: rank ? Number(rank[1]) : null, group: r.label };
      }).filter(test).sort((a, b) => (ptsOf2(b) ?? -Infinity) - (ptsOf2(a) ?? -Infinity) || (a.rank ?? Infinity) - (b.rank ?? Infinity) || a.map.localeCompare(b.map));
      const head = el("div", "mm-gc-head");
      head.append(el("span", "mm-gc-total", fmt(maps.length)), el("span", "mm-gc-span", `map${maps.length === 1 ? "" : "s"} ${what}`));
      if (!maps.length) return done([head, el("p", "mm-gc-note", "none right now (the count may be from a moment ago)")]);
      const items = maps.map((r) => {
        const li = el("li", "mm-gc-map");
        const name = /^[\w.-]{1,64}$/.test(r.map) ? mapPageLink(r.map, r.map, who) : el("span", "", r.map);
        name.classList.add("mm-gc-name");
        if (name.tagName === "A") name.title = `${r.map}: its page here`;
        const info = el("span", "mm-gc-what");
        if (r.tier != null) info.append(el("span", "mm-gc-tier", `t${r.tier}`));
        if (r.rank != null) {
          const rk = el("span", "mm-gc-rank", r.rank === 1 ? "wr" : `#${fmt(r.rank)}`);
          if (r.total) rk.append(el("span", "mm-gc-of", `/${fmt(r.total)}`));
          info.append(rk);
        }
        const pts = ptsOf2(r);
        li.append(name, info, el("span", "mm-gc-pts", pts == null ? "–" : fmt(pts)));
        return li;
      });
      const h = el("div", "mm-gc-section");
      h.append(el("span", "", ksf ? "tier · rank" : "tier · rank / finishers"), el("span", "mm-gc-section-what", ksf ? "ksf points" : `${PTS_SYSTEMS[ptsSys].name} points`));
      done([head, h, ...pagedList(items)]);
    }).catch(() => done([el("p", "mm-gc-note", "couldn't load the maps right now :(")]));
  }
  function renderPlaces(p, box, pts = null, load = null, ksf = false, who = null) {
    box.hidden = !p;
    if (!p) return;
    const row2 = (name, labels, counts, tip, test) => {
      const line = el("div", "mm-place-row");
      line.append(el("span", "mm-place-name", name));
      const cells = el("div", `mm-place-cells mm-place-${name}`);
      counts.forEach((n, i) => {
        const c = el("div", `mm-place${n ? "" : " zero"}`);
        const label = `${tip(i)}: ${fmt(n)} map${n === 1 ? "" : "s"}`;
        const where = i || name !== "ranks" ? `${name === "ranks" ? "at" : "in"} ${tip(i)}` : "with the world record";
        if (n && load) gainTile(c, (b) => placeCard(b, where, (r) => test(r, i), load, ksf, who), `${labels[i]}: ${fmt(n)} map${n === 1 ? "" : "s"} ${where}. show them`);
        else c.title = label;
        c.append(el("span", "mm-place-label", labels[i]), " ", el("span", "mm-place-value", fmt(n)));
        cells.append(c);
      });
      const total = counts.reduce((a, b) => a + b, 0);
      const t = el("div", `mm-place mm-place-total${total ? "" : " zero"}`);
      t.append(el("span", "mm-place-label", "total"), el("span", "mm-place-value", fmt(total)));
      line.append(cells, t);
      return line;
    };
    const any = (counts) => (counts || []).some((n) => n > 0);
    const rows = [(pts?.total != null || pts?.by) && pointsRow(pts, ksf), any(p.ranks) && row2("ranks", p.ranks.map((_, i) => i ? String(i + 1) : "wr"), p.ranks, (i) => i ? `rank ${i + 1}` : "world record", (r, i) => r.rank === i + 1), any(p.groups) && row2("groups", p.groups.map((_, i) => `g${i + 1}`), p.groups, (i) => `group ${i + 1}`, (r, i) => r.group === `g${i + 1}`)].flat().filter(Boolean);
    box.replaceChildren(...rows);
    box.hidden = !rows.length;
  }
  const CHART_RANGES = [["7", "7 days", 7], ["30", "30 days", 30], ["90", "90 days", 90], ["all", "all", Infinity]];
  const CHART_DAY = 864e5;
  const newChart = (id) => ({ id, list: [], range: "30", width: 0, parts: null });
  const mmChart = newChart("momentum-chart");
  const ksfChart = newChart("ksf-chart");
  const dayTime = (d) => Date.parse(`${d}T00:00:00Z`);
  const dayText = (d, year = d.slice(0, 4) !== String((/* @__PURE__ */ new Date()).getUTCFullYear())) => new Date(dayTime(d)).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC", ...year ? { year: "numeric" } : {} }).toLowerCase();
  function pointsChart(chart, pts, title) {
    const box = $(chart.id);
    const list = (Array.isArray(pts?.history) ? pts.history : []).filter((x) => Array.isArray(x) && /^\d{4}-\d{2}-\d{2}$/.test(x[0]) && Number.isFinite(x[1]));
    box.hidden = !list.length;
    if (!list.length) return;
    if (!chart.parts) {
      const head = el("div", "mm-chart-head");
      const ranges = el("div", "surf-sort mm-chart-ranges");
      ranges.setAttribute("role", "group");
      ranges.setAttribute("aria-label", "how far back the points chart goes");
      for (const [k, text] of CHART_RANGES) {
        const b = el("button", "more", text);
        b.type = "button";
        b.dataset.range = k;
        b.addEventListener("click", () => {
          chart.range = k;
          drawChart(chart);
        });
        ranges.append(b);
      }
      const name = el("span", "mm-place-name", "points over time");
      head.append(name, ranges);
      const read = el("p", "mm-chart-read");
      read.setAttribute("aria-live", "polite");
      const plot = el("div", "mm-chart-plot");
      box.append(head, read, plot);
      chart.parts = { ranges, read, plot, name };
      new ResizeObserver(() => plot.clientWidth !== chart.width && drawChart(chart)).observe(plot);
    }
    chart.list = list;
    chart.est = pts.estUntil || null;
    chart.parts.name.textContent = `points over time (${title})`;
    drawChart(chart);
  }
  function drawChart(chart) {
    const { ranges, read, plot } = chart.parts;
    const all = chart.list;
    const last = all[all.length - 1];
    const startOf = (n) => {
      if (n === Infinity) return 0;
      const day = new Date(dayTime(last[0]) - n * CHART_DAY).toISOString().slice(0, 10);
      const from = all.findIndex(([d]) => d >= day);
      return all[from][0] === day ? from : Math.max(0, from - 1);
    };
    const starts = CHART_RANGES.map(([, , n]) => startOf(n));
    const offered = CHART_RANGES.filter((r, i) => i === 0 || starts[i] < starts[i - 1]).map(([k]) => k);
    if (!offered.includes(chart.range)) chart.range = offered[offered.length - 1];
    ranges.hidden = all.length < 2 || offered.length < 2;
    for (const b of ranges.children) {
      b.hidden = !offered.includes(b.dataset.range);
      b.setAttribute("aria-pressed", String(b.dataset.range === chart.range));
    }
    chart.width = plot.clientWidth;
    if (all.length < 2) {
      read.textContent = "not enough days saved yet: my total is saved once a day, so the line starts tomorrow";
      plot.replaceChildren();
      return;
    }
    const list = all.slice(starts[CHART_RANGES.findIndex(([k]) => k === chart.range)]);
    const [first] = list;
    const vals = list.map(([, v]) => v);
    const lo = Math.min(...vals);
    const hi = Math.max(...vals);
    const show = (i) => {
      const k = i ?? list.length - 1;
      const [d, v] = list[k];
      read.replaceChildren(el("b", "", `${fmt(v)} points`), ` on ${dayText(d)}`, k ? ` · ${signedPts(v - first[1])} since ${dayText(first[0])}` : " · the first day here", ...chart.est && d <= chart.est ? [el("span", "mm-chart-est", " (estimated from my finish dates)")] : []);
      if (!marker) return;
      marker.style.display = i == null ? "none" : "";
      if (i == null) return;
      marker.firstChild.setAttribute("x1", xs[k]);
      marker.firstChild.setAttribute("x2", xs[k]);
      marker.lastChild.setAttribute("cx", xs[k]);
      marker.lastChild.setAttribute("cy", ys[k]);
    };
    let marker = null;
    const xs = [];
    const ys = [];
    const w = chart.width;
    if (!w) {
      show(null);
      return;
    }
    const step = (() => {
      const raw = Math.max(hi - lo, 4) / 3;
      const mag = 10 ** Math.floor(Math.log10(raw));
      return [1, 2, 5, 10].map((m) => m * mag).find((s) => s >= raw);
    })();
    const y0 = Math.max(0, Math.floor((hi === lo ? lo - step : lo) / step) * step);
    const y1 = Math.max(y0 + step, Math.ceil((hi === lo ? hi + step : hi) / step) * step);
    const ticks = [];
    for (let v = y0; v <= y1 + step / 2; v += step) ticks.push(v);
    const h = w < 480 ? 120 : 140;
    const P = { l: 10 + 6.1 * Math.max(...ticks.map((v) => fmt(v).length)), r: 6, t: 8, b: 20 };
    const t0 = dayTime(first[0]);
    const t1 = dayTime(list[list.length - 1][0]);
    const X = (d) => P.l + (dayTime(d) - t0) / (t1 - t0) * (w - P.l - P.r);
    const Y = (v) => P.t + (1 - (v - y0) / (y1 - y0)) * (h - P.t - P.b);
    const g = svg("svg", { viewBox: `0 0 ${w} ${h}`, width: w, height: h, class: "mm-chart-svg", role: "img", tabindex: "0", "aria-label": `my points from ${dayText(first[0], true)} to ${dayText(last[0], true)}: ${fmt(first[1])} to ${fmt(last[1])} (${signedPts(last[1] - first[1])}), lowest ${fmt(lo)}, highest ${fmt(hi)}, ${fmt(list.length)} days saved. the left and right arrow keys go through the days` });
    for (const v of ticks) {
      g.append(svg("line", { x1: P.l, x2: w - P.r, y1: Y(v), y2: Y(v), class: "mm-chart-grid" }));
      const t = svg("text", { x: P.l - 6, y: Y(v) + 3.5, class: "mm-chart-axis", "text-anchor": "end" });
      t.textContent = fmt(v);
      g.append(t);
    }
    const xLabel = (d, anchor) => {
      const t = svg("text", { x: X(d), y: h - 5, class: "mm-chart-axis", "text-anchor": anchor });
      t.textContent = dayText(d);
      g.append(t);
    };
    xLabel(first[0], "start");
    xLabel(last[0], "end");
    if (w >= 420 && t1 - t0 >= 4 * CHART_DAY) xLabel(new Date((t0 + t1) / 2).toISOString().slice(0, 10), "middle");
    list.forEach(([d, v]) => (xs.push(+X(d).toFixed(1)), ys.push(+Y(v).toFixed(1))));
    const line = xs.map((x, i) => `${x},${ys[i]}`).join(" ");
    const lastEst = chart.est ? list.reduce((k, [d], i) => d <= chart.est ? i : k, -1) : -1;
    const part = (from, to) => xs.slice(from, to + 1).map((x, i) => `${x},${ys[from + i]}`).join(" ");
    g.append(svg("polygon", { points: `${xs[0]},${Y(y0)} ${line} ${xs[xs.length - 1]},${Y(y0)}`, class: "mm-chart-area" }), ...lastEst >= 0 ? [svg("polyline", { points: part(0, Math.min(lastEst + 1, xs.length - 1)), class: "mm-chart-line est" })] : [], ...lastEst + 1 < xs.length - 1 || lastEst < 0 ? [svg("polyline", { points: lastEst >= 0 ? part(lastEst + 1, xs.length - 1) : line, class: "mm-chart-line" })] : [], svg("circle", { cx: xs[xs.length - 1], cy: ys[ys.length - 1], r: 3, class: "mm-chart-dot" }));
    marker = svg("g", { class: "mm-chart-hover" });
    marker.append(svg("line", { y1: P.t, y2: h - P.b }), svg("circle", { r: 4, class: "mm-chart-dot" }));
    g.append(marker);
    let at = null;
    const pick = (i) => i !== at && show(at = i);
    const nearest = (ev) => {
      const r = g.getBoundingClientRect();
      const x = (ev.clientX - r.left) * w / r.width;
      return xs.reduce((best, px, i) => Math.abs(px - x) < Math.abs(xs[best] - x) ? i : best, 0);
    };
    g.addEventListener("pointermove", (ev) => pick(nearest(ev)));
    g.addEventListener("pointerdown", (ev) => pick(nearest(ev)));
    g.addEventListener("pointerleave", (ev) => ev.pointerType === "mouse" && document.activeElement !== g && pick(null));
    g.addEventListener("focus", () => at == null && pick(list.length - 1));
    g.addEventListener("blur", () => pick(null));
    g.addEventListener("keydown", (ev) => {
      const k = at ?? list.length - 1;
      const to = { ArrowLeft: k - 1, ArrowRight: k + 1, Home: 0, End: list.length - 1 }[ev.key];
      if (to == null) return;
      ev.preventDefault();
      pick(Math.max(0, Math.min(list.length - 1, to)));
    });
    plot.replaceChildren(g);
    show(null);
  }
  const SORTS = { top: "best top %", group: "best groups", rank: "best ranks", tierHigh: "highest tier maps", tierLow: "lowest tier maps", pointsHigh: "highest points maps", pointsLow: "lowest points maps" };
  const FLIPS = { tier: { high: "tierHigh", low: "tierLow", what: "tier" }, points: { high: "pointsHigh", low: "pointsLow", what: "points" } };
  const nextSort = (button, current) => {
    const f = FLIPS[button];
    return !f ? button : current === f.high ? f.low : f.high;
  };
  const sortButton = (b, sort) => {
    const f = FLIPS[b.dataset.sort];
    b.setAttribute("aria-pressed", String(f ? sort === f.high || sort === f.low : b.dataset.sort === sort));
    if (f) {
      const low = sort === f.low;
      b.textContent = `${low ? "lowest" : "highest"} ${f.what}`;
      b.title = `${low ? "lowest" : "highest"} ${f.what} first; click again for ${low ? "highest" : "lowest"} ${f.what} first`;
    }
  };
  const BEST_SORT_KEY = "surf-best-sort";
  let bestSort = "top";
  let bestSortPicked = false;
  try {
    if (SORTS[localStorage.getItem(BEST_SORT_KEY)]) bestSort = localStorage.getItem(BEST_SORT_KEY);
  } catch {
  }
  function setBestSortDefault(sort) {
    if (!SORTS[sort]) return;
    try {
      localStorage.setItem(BEST_SORT_KEY, sort);
    } catch {
    }
    if (bestSortPicked || sort === bestSort) return;
    bestSort = sort;
    showBest();
  }
  let lastMomentum = null;
  const bestKey = (sort) => /^points/.test(sort) && !ptsDefault() ? `${sort}:${ptsSys}` : sort;
  function showBest() {
    const m = lastMomentum;
    if (!m) return;
    const list = m.bestBy?.[bestKey(bestSort)] || m.best || [];
    const best = list.map((r) => momentumRow(r));
    $("momentum-best").replaceChildren(...best);
    $("momentum-best-title").hidden = $("momentum-best-note").hidden = $("momentum-best-sort").hidden = !best.length;
    document.querySelectorAll("#momentum-best-sort [data-sort]").forEach((b) => {
      sortButton(b, bestSort);
      if (FLIPS[b.dataset.sort]) b.hidden = !m.bestBy?.[FLIPS[b.dataset.sort].high];
    });
    const what = m.bestBy?.[bestKey(bestSort)] ? SORTS[bestSort] : SORTS.top;
    $("momentum-best-note").textContent = m.pending > 0 ? `my ${what} so far: ${m.bestFrom} of ${m.bestOf} surf maps ranked, ${m.bestFrom < m.bestOf ? "the rest are being filled in" : "still checking the last ones"} (${rankEta(m)}, keep this page open)…` : m.saving ? `my ${what} across all ${m.bestFrom} surf maps i've completed` : `my ${what} out of the last ${m.bestFrom} surf maps i got a pb on`;
  }
  document.querySelectorAll("#momentum-best-sort [data-sort]").forEach((b) => b.addEventListener("click", () => {
    bestSort = nextSort(b.dataset.sort, bestSort);
    bestSortPicked = true;
    showBest();
  }));
  function momentumRow(r, who = null, { activity = false } = {}) {
    const middle = [el("span", "surf-map", r.map)];
    if (r.mode) middle.push(chip(r.mode, "dim"));
    if (r.tier != null) middle.push(chip(`t${r.tier}`, "dim"));
    if (r.kept) {
      const k = chip("kept", "dim");
      k.title = `from ${r.status === "unranked" ? "its unranked leaderboard" : "its beta"}, before momentum reset the leaderboard (beta maps get wiped when they're approved). kept here with its points and replay until there's a new pb on it`;
      middle.push(k);
    }
    if (r.time) middle.push(r.mapID != null ? timesChip(r, who) : chip(r.time));
    if (r.rank != null) {
      const c = chip(r.rank === 1 ? "wr" : `rank ${fmt(r.rank)}`);
      if (r.total) c.append(el("span", "surf-chip-of", ` /${fmt(r.total)}`));
      middle.push(c);
    }
    if (r.top != null && r.rank !== 1) middle.push(chip(`top ${r.top}%`, `lv lv${topLevel(r.top)} pct`));
    if (r.group && r.group !== "wr") {
      const g = r.kept || r.mapID == null ? groupChip(r.group) : groupTimesChip(r.group, r.map, { momentum: { time: r.time, label: r.group } }, W(who));
      g.title = [groupTitle(r.group, r.groupRange), r.kept || r.mapID == null ? "" : g.title].filter(Boolean).join(" · ");
      middle.push(g);
    }
    const pts = ptsOf(r);
    if (pts != null) {
      const p = chip(activity ? `worth ${fmt(pts)}` : `${fmt(pts)} points`, "mm-pts");
      p.title = `points this map gives${activity ? " in total (not what the pb added)" : ""}, in ${PTS_SYSTEMS[ptsSys].long}: ${PTS_SYSTEMS[ptsSys].how}`;
      const pg = activity ? pbGainOf(r) : null;
      if (pg) {
        const est = pg.estimate;
        const gain = pg.gain;
        p.append(el("span", "mm-gain-sep", "·"), el("span", `mm-gain${gain ? "" : " dim"}`, `${est && gain ? "≈" : ""}${signedPts(gain)}`));
        const how = est ? r.pbFrom ? ` (estimated: my previous pb would be ${r.pbFrom === "wr" || r.pbFrom.startsWith("rank") ? "at " : "in "}${r.pbFrom} on today's leaderboard)` : " (my first finish on this map)" : ": the map's points just after it minus just before";
        p.title = (gain ? `this pb ${gain > 0 ? "added" : "came with"} ${signedPts(gain)} points${how}` : `this pb added no points: ${/^mm/.test(ptsSys) ? "momentum's points only change when the rank does" : "points only change when the rank moves into a better group (or the top 10)"}${est ? how : ""}`) + `

worth ${fmt(pts)}: ${p.title}`;
      }
      middle.push(p);
    }
    const li = row({ href: r.url, image: r.image, map: r.map, middle, date: r.date ? rowDate(r.date) : "", dateTitle: r.date ? `${shortDate(r.date)} · ${ago(r.date)}` : "" });
    const status = r.status === "beta" ? "beta" : r.status === "unranked" ? "unranked" : "ranked";
    li.querySelector(".surf-mid").classList.add("one-line");
    const box = li.querySelector(".surf-thumb");
    box.append(el("span", "surf-status", status));
    const name = li.querySelector(".surf-map");
    const ownPage = (!who || who.id != null) && /^[\w.-]{1,64}$/.test(r.map || "");
    if (ownPage) nameToMapPage(name, r.map, who?.id != null ? { id: who.id, alias: who.alias } : null);
    for (const t of ownPage ? [box] : [box, name]) {
      t.classList.add("surf-status-tap");
      t.title = `${r.map} · ${status === "beta" ? "beta: map is still in public testing" : status === "unranked" ? "unranked leaderboard" : "ranked map"}`;
      t.addEventListener("click", (ev) => {
        ev.preventDefault();
        ev.stopPropagation();
        const on = !li.classList.contains("show-status");
        document.querySelectorAll(".surf-item.show-status").forEach((x) => x.classList.remove("show-status"));
        li.classList.toggle("show-status", on);
        if (r.mapID != null) {
          if (on) openMenu(li.querySelector(".surf-map"), r.mapID, `${W(who).my} stats on ${r.map}`, (box2, d) => fillStats(box2, d, r, status, who), who);
          else closeMenu();
        }
      });
    }
    return li;
  }
  const runsCache = /* @__PURE__ */ new Map();
  const loadRuns = (mapID, who) => {
    const id = who ? `${mapID}:${who.id}` : String(mapID);
    if (!runsCache.has(id)) {
      runsCache.set(id, fetch(`/api/surf?runs=${encodeURIComponent(mapID)}${who ? `&user=${encodeURIComponent(who.id)}` : ""}`).then((res) => res.json()).then((d) => {
        if (!d || d.error || !Array.isArray(d.runs)) throw new Error(d?.error || "no runs");
        if (d.incomplete) runsCache.delete(id);
        return d;
      }).catch((err) => {
        runsCache.delete(id);
        throw err;
      }));
    }
    return runsCache.get(id);
  };
  let menu = null;
  function closeMenu() {
    if (!menu) return;
    menu.from.setAttribute("aria-expanded", "false");
    menu.from.classList.remove("open");
    if (menu.box.id === "mm-gain-card") menu.from.removeAttribute("aria-describedby");
    menu.box.remove();
    menu = null;
  }
  function placeMenu() {
    if (!menu) return;
    const r = menu.from.getBoundingClientRect();
    const box = menu.box;
    box.style.maxHeight = "";
    const w = box.offsetWidth;
    let h = box.offsetHeight;
    const left = Math.max(8, Math.min(r.left, innerWidth - w - 8));
    const below = r.bottom + 6;
    const roomBelow = innerHeight - 8 - below;
    const roomAbove = r.top - 6 - 8;
    const up = h > roomBelow && (h <= roomAbove || roomAbove > roomBelow);
    const room = up ? roomAbove : roomBelow;
    if (h > room && room > 80) {
      box.style.maxHeight = `${room}px`;
      box.style.overflowY = "auto";
      h = room;
    }
    box.style.left = `${left}px`;
    box.style.top = `${up ? r.top - 6 - h : below}px`;
  }
  addEventListener("scroll", (ev) => !(ev.target instanceof Node && menu?.box.contains(ev.target)) && closeMenu(), { passive: true, capture: true });
  addEventListener("resize", closeMenu);
  document.addEventListener("keydown", (ev) => {
    if (ev.key === "Escape" && menu) {
      const from = menu.from;
      ev.preventDefault();
      closeMenu();
      from.focus();
    }
    if (ev.key === "Tab" && menu?.box.contains(document.activeElement)) {
      const all = [...menu.box.querySelectorAll("button:not(:disabled), a[href], input")];
      if (document.activeElement === (ev.shiftKey ? all[0] : all[all.length - 1])) {
        const from = menu.from;
        closeMenu();
        from.focus({ preventScroll: true });
        if (ev.shiftKey) ev.preventDefault();
      }
    }
  });
  document.addEventListener("click", (ev) => {
    if (menu && !menu.box.contains(ev.target) && !menu.from.contains(ev.target)) closeMenu();
  });
  function replayLink(url, label = "replay", view = null) {
    const wrap = el("span", "mm-replay-wrap");
    if (view && replayHash(url)) {
      const play = el("button", "mm-replay mm-replay-play", "▶");
      play.type = "button";
      play.title = "play this run's splits here";
      play.setAttribute("aria-label", `play the replay${view.title ? ` (${view.title})` : ""}`);
      play.addEventListener("click", (ev) => {
        ev.preventDefault();
        ev.stopPropagation();
        const back = menu?.box.contains(play) ? menu.from : play;
        closeMenu();
        openReplay(url, view, back);
      });
      wrap.append(play);
    }
    const a = el("a", "mm-replay");
    const arrow = el("span", "", "↓");
    arrow.setAttribute("aria-hidden", "true");
    a.append(arrow, label ? ` ${label}` : "");
    a.setAttribute("aria-label", `download ${label || "replay"}`);
    a.href = url;
    a.target = "_blank";
    a.rel = "noopener noreferrer";
    a.download = "";
    a.title = "download this run's replay file (watch it in game)";
    a.addEventListener("click", (ev) => ev.stopPropagation());
    wrap.append(a);
    return wrap;
  }
  const replayHash = (url) => /\/runs\/([0-9a-f]{40})(?:[?#]|$)/i.exec(url || "")?.[1]?.toLowerCase() || null;
  const loadScript = (src) => new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = src;
    s.onload = resolve;
    s.onerror = () => {
      s.remove();
      reject(new Error(`couldn't load ${src}`));
    };
    document.head.append(s);
  });
  let replayMod = null;
  let replayLoad = null;
  const loadReplayViewer = () => replayLoad ||= Promise.all([loadScript("/surf-replay.js"), import("/surf-practice.js")]).then(([, practice]) => replayMod = window.surfReplay({ practice, MOMENTUM_RUN_CDN, clock, el, errText, fmt, framedReplay, remoteIn, replayHash, runRemote, setText, shareLink, shortDate, signed, svg, track }), (err) => {
    replayLoad = null;
    throw err;
  });
  const openView = () => replayMod?.view() || null;
  const viewerFailed = () => alert("couldn't load the replay viewer :( check the connection and try again");
  function openReplay(...args) {
    return loadReplayViewer().then((m) => m.openReplay(...args), viewerFailed);
  }
  function openKsf(...args) {
    return loadReplayViewer().then((m) => m.openKsf(...args), viewerFailed);
  }
  function openShared(path = location.pathname + location.search) {
    if (!/^\/replay\//i.test(path)) return;
    loadReplayViewer().then((m) => m.openShared(path), viewerFailed);
  }
  const closeReplay = (how) => replayMod?.closeReplay(how);
  const replayKey = (ev) => replayMod?.replayKey(ev);
  const clock = (t) => {
    if (typeof t !== "number" || !isFinite(t)) return "–";
    if (t < 0) return `−${(-t).toFixed(3)}`;
    const m = Math.floor(t / 60);
    const sec = (t - m * 60).toFixed(3);
    return m ? `${m}:${sec.padStart(6, "0")}` : sec;
  };
  const signed = (d) => d == null ? "" : `${d > 0 ? "+" : d < 0 ? "−" : "±"}${Math.abs(d).toFixed(3)}`;
  const setText = (node, text) => {
    const only = node.firstChild;
    if (text && only && only === node.lastChild && only.nodeType === 3) {
      if (only.data !== text) only.data = text;
    } else if (node.textContent !== text) node.textContent = text;
  };
  const SVGNS = "http://www.w3.org/2000/svg";
  const svg = (tag, attrs = {}) => {
    const n = document.createElementNS(SVGNS, tag);
    for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
    return n;
  };
  const MOMENTUM_RUN_CDN = "https://cdn.momentum-mod.org/runs/";
  const shareLink = (map, track2 = "", user = null, run = null) => {
    if (!/^[\w.-]{1,64}$/.test(map || "")) return null;
    const t = String(track2 || "").toLowerCase();
    const isWr = t === "wr" || /^[sb][1-9]\d?_wr$/.test(t);
    const suffix = t === "wr" ? "_wr" : /^[sb][1-9]\d?_wr$/.test(t) ? `/${t.slice(0, -3)}/wr` : t && t !== "pb" ? `/${t}` : "";
    const cleanRun = /^[0-9a-f]{40}$/i.test(String(run ?? "")) ? String(run).toLowerCase() : null;
    const query = cleanRun ? `?run=${cleanRun}` : !isWr && /^\d{1,12}$/.test(String(user ?? "")) ? `?user=${user}` : "";
    return `/replay/${map.toLowerCase()}${suffix}${query}`;
  };
  addEventListener("popstate", () => {
    if (!location.pathname.startsWith("/replay/")) closeReplay("history");
    else if (!openView()) openShared();
  });
  openShared();
  addEventListener("keydown", (ev) => replayKey(ev), true);
  const remoteIn = { pending: {}, seq: 0 };
  const runRemote = (type, d, remote) => {
    if (type === "replay-seek" && Number.isFinite(Number(d.time))) remote.seek(Number(d.time));
    else if (type === "replay-loop") remote.loop(d.a, d.b);
    else if (type === "replay-rate") remote.rate(Number(d.rate));
    else if (type === "replay-play") remote.play();
    else if (type === "replay-pause") remote.pause();
  };
  window.__REPLAY_MESSAGE_SYNC__ = true;
  addEventListener("message", (e) => {
    if (window.parent === window || e.source !== window.parent || e.origin !== location.origin) return;
    const d = e.data;
    if (!d || d.source !== "surf-replay-analyzer" || typeof d.type !== "string") return;
    if (Number.isFinite(d.seq)) remoteIn.seq = d.seq;
    const view = openView();
    const remote = view?.remote;
    if (remote) {
      runRemote(d.type, d, remote);
      return view.report?.();
    }
    if (d.type === "replay-play") delete remoteIn.pending["replay-pause"];
    if (d.type === "replay-pause") delete remoteIn.pending["replay-play"];
    remoteIn.pending[d.type] = d;
  });
  const BONUS_LETTER_NAMES = { Y: "insane", X: "extreme", S: "very high", A: "high", B: "moderate", C: "mild", D: "easy", E: "very easy", F: "beginner", "?": "not tiered yet" };
  function bonusTierChip(tier, letter, points2 = null) {
    const known = letter && letter !== "?";
    const c = chip([tier ? `t${tier}` : "", known ? `${letter} tier` : ""].filter(Boolean).join(" · ") || "no tier yet", "dim");
    if (letter) c.title = `ksf bonus tier ${letter} (${BONUS_LETTER_NAMES[letter] || ""}), from hard.surf's bonus list or ksf's own tier for it (momentum's when it isn't on ksf)${points2 != null ? `: ${fmt(points2)} points` : ""}`;
    return c;
  }
  function tracksBlock(d, who, r = null) {
    const done = d.tracks || [];
    const order2 = { main: 0, stage: 1, bonus: 2 };
    const t = [...done, ...(d.missing || []).map((x) => ({ ...x, missing: true }))].sort((a, b) => (order2[a.kind] ?? 3) - (order2[b.kind] ?? 3) || a.num - b.num);
    if (!t.length) return null;
    const box = el("div", "mm-tracks");
    const count2 = (k) => done.filter((x) => x.kind === k).length;
    const head = [];
    if (d.stageCount) head.push(`${count2("stage")}/${d.stageCount} stages`);
    if (d.bonusCount) head.push(`${count2("bonus")}/${d.bonusCount} bonuses`);
    box.append(el("p", "mm-tracks-head", `${W(who).my} pbs${head.length ? ` · ${head.join(" · ")}` : ""}`));
    const list = el("ul", "mm-tracks-list");
    for (const x of t) {
      const li = el("li", `mm-track ${x.kind}`);
      const name = x.kind === "main" ? "main" : `${x.kind === "stage" ? "s" : "b"}${x.num}`;
      const n = el("span", "mm-track-name", name);
      n.title = x.kind === "main" ? "the whole map" : `${x.kind} ${x.num}${x.tier != null ? ` (tier ${x.tier})` : ""}`;
      const tier = x.kind === "bonus" ? [" ", bonusTierChip(x.tier, x.letter, x.points)] : [];
      if (x.missing) {
        li.classList.add("missing");
        const none = el("span", "mm-track-rank", "not finished");
        if (x.total) none.title = `${fmt(x.total)} player${x.total === 1 ? " has" : "s have"} finished it`;
        none.append(...tier);
        li.append(n, el("span", "mm-track-time", "–"), none, el("span"), el("span"));
        list.append(li);
        continue;
      }
      const rank = el("span", "mm-track-rank", x.rank === 1 ? "wr" : `#${fmt(x.rank)}`);
      rank.append(el("span", "surf-chip-of", ` /${fmt(x.total)}`));
      if (x.top != null) rank.title = `top ${x.top}%`;
      rank.append(...tier);
      let g = el("span");
      if (x.group && x.group !== "wr") {
        g = groupChip(x.group);
        g.title = groupTitle(x.group, x.groupRange);
      }
      const view = { map: r?.map, title: `${who ? `${who.alias}'s` : "my"} ${x.kind === "main" ? "pb" : `${x.kind} ${x.num} pb`}`, wr: x.kind === "main" && d.wr && !d.wr.mine ? d.wr.replay : null, wrOf: x.kind === "main" || !r?.map ? null : [r.map, `${x.kind[0]}${x.num}`], share: !r?.map || who && !who.id ? null : shareLink(r.map, x.kind === "main" ? "" : `${x.kind[0]}${x.num}`, who?.id), user: who };
      li.append(n, el("span", "mm-track-time", x.time), rank, g, x.replay ? replayLink(x.replay, "", view) : el("span"));
      list.append(li);
    }
    box.append(list);
    return box;
  }
  const timeMs = (t) => {
    const m = /^(?:(\d+):)?(\d+)\.(\d{1,3})$/.exec(String(t || ""));
    return m ? (Number(m[1] || 0) * 60 + Number(m[2])) * 1e3 + Number(m[3].padEnd(3, "0")) : null;
  };
  const runTime = (ms) => {
    const m = Math.floor(ms / 6e4);
    const s = (ms % 6e4 / 1e3).toFixed(3);
    return m ? `${m}:${s.padStart(6, "0")}` : s;
  };
  const plusTime = (ms) => `+${runTime(ms)}`;
  function fillMenu(box, d, r, who = null) {
    const n = d.finishes;
    const wrMs = timeMs(d.wr?.time);
    const behind2 = (t) => {
      const ms = timeMs(t);
      const gap = el("span", "mm-time-gap");
      if (wrMs != null && ms != null && ms > wrMs) {
        gap.textContent = plusTime(ms - wrMs);
        gap.title = "behind the world record";
      }
      return gap;
    };
    const runs = d.runs;
    box.replaceChildren(el("p", "mm-times-note", !n ? "no full-map finishes found" : n <= runs.length ? `${r.map} · all ${fmt(n)} finish${n === 1 ? "" : "es"}` : `${r.map} · ${runs.length} fastest of ${fmt(n)}${d.partial ? "+" : ""}`));
    const main = (d.tracks || []).find((x) => x.kind === "main");
    const list = el("ol", "mm-times-list");
    let replayShown = false;
    const pbView = { map: r.map, title: `${who ? `${who.alias}'s` : "my"} pb`, wr: d.wr && !d.wr.mine ? d.wr.replay : null, share: who && !who.id ? null : shareLink(r.map, "", who?.id), user: who };
    for (const x of runs) {
      const item = el("li", `mm-time${x.pb ? " pb" : ""}`);
      item.title = x.pb ? `${W(who).my} fastest run` : x.diff ? `+${x.diff} behind ${W(who).my} fastest` : "";
      const when = el("span", "mm-time-date", x.date ? shortDate(x.date) : "–");
      if (x.date) when.title = ago(x.date);
      if (x.beta) {
        when.append(" · beta");
        item.classList.add("beta");
        item.title += `${item.title ? " · " : ""}from the map's beta, before it was approved${d.approved ? ` (${shortDate(d.approved)})` : ""} and its leaderboard reset: it doesn't count for points now`;
      }
      const time = el("span", "mm-time-time", x.time);
      if (main?.replay && !replayShown && x.time === main.time) {
        time.prepend(replayLink(main.replay, "", pbView), " ");
        item.title += `${item.title ? " · " : ""}the one on the leaderboard now`;
        replayShown = true;
      }
      item.append(when, behind2(x.time), time);
      list.append(item);
    }
    if (main && !replayShown) {
      const item = el("li", `mm-time${runs.length ? "" : " pb"} lb`);
      item.title = "the pb on the leaderboard now";
      const time = el("span", "mm-time-time", main.time);
      if (main.replay) time.prepend(replayLink(main.replay, "", pbView), " ");
      item.append(el("span", "mm-time-date", `${W(who).my} current pb${main.rank ? ` · #${fmt(main.rank)}` : ""}`), behind2(main.time), time);
      list.append(item);
    }
    if (d.kept) {
      const k = d.kept;
      const item = el("li", `mm-time kept${main ? "" : " pb"}`);
      item.title = `${W(who).my} pb from before momentum reset this map's leaderboard${k.wiped ? ` (noticed ${shortDate(k.wiped)})` : ""}: kept here${main ? "" : ", with its points, until there's a new pb"}`;
      const time = el("span", "mm-time-time", k.time);
      if (k.replay) time.prepend(replayLink(k.replay, "", { map: r.map, title: `${who ? `${who.alias}'s` : "my"} ${k.status || "beta"} pb (kept)`, wr: d.wr && !d.wr.mine ? d.wr.replay : null, share: null, user: who }), " ");
      const label = `${k.status || "beta"} pb, kept${k.rank ? ` · #${fmt(k.rank)}${k.total ? `/${fmt(k.total)}` : ""}` : ""}${k.group && k.group !== "wr" && k.group !== "top 10" ? ` · ${k.group}` : ""}`;
      item.append(el("span", "mm-time-date", label), el("span", "mm-time-gap"), time);
      list.append(item);
    }
    if (d.wr && !d.wr.mine) {
      const item = el("li", "mm-time wr");
      const by = el("span", "mm-time-date", d.wr.by ? "wr · " : "wr");
      by.title = d.wr.by ? `world record by ${d.wr.by}` : "world record";
      if (d.wr.by) by.append(whoLink(d.wr.byID, d.wr.by));
      const time = el("span", "mm-time-time");
      time.append(whoLink(d.wr.byID, d.wr.by, d.wr.time));
      if (d.wr.replay) time.prepend(replayLink(d.wr.replay, "", { map: r.map, title: `world record${d.wr.by ? ` by ${d.wr.by}` : ""}`, share: shareLink(r.map, "wr"), user: { id: d.wr.byID, alias: d.wr.by } }), " ");
      item.append(by, el("span", "mm-time-gap"), time);
      list.append(item);
    }
    if (list.children.length) box.append(list);
    if (!who && !r.onMapPage && /^[\w.-]{1,64}$/.test(r.map || "")) {
      const more = el("p", "mm-times-note mp-menu-link");
      more.append(mapPageLink(r.map));
      box.append(more);
    }
  }
  async function openMenu(from, mapID, label, fill, who = null) {
    const was = menu?.from === from;
    closeMenu();
    if (was) return;
    const byKeyboard = from.matches(":focus-visible");
    const box = el("div", "mm-times");
    box.setAttribute("role", "dialog");
    box.setAttribute("aria-label", label);
    box.append(el("p", "mm-times-note", "loading…"));
    const rgb = getComputedStyle(from).getPropertyValue("--pct-rgb").trim();
    if (rgb) box.style.setProperty("--pct-rgb", rgb);
    document.body.append(box);
    menu = { from, box };
    from.setAttribute("aria-expanded", "true");
    from.classList.add("open");
    placeMenu();
    track("map times", String(label || mapID).replace(/^(my )?times on /, "").slice(0, 80));
    try {
      const d = await (typeof mapID === "function" ? mapID() : loadRuns(mapID, who));
      if (menu?.box !== box) return;
      fill(box, d);
    } catch {
      if (menu?.box !== box) return;
      box.firstChild.textContent = "couldn't load this right now :(";
    }
    placeMenu();
    if (byKeyboard && menu?.box === box && document.activeElement === from) box.querySelector("button, a[href]")?.focus({ preventScroll: true });
  }
  function pointsRows(r, who) {
    const p = partsOf(r);
    const n = ptsOf(r);
    const sys = PTS_SYSTEMS[ptsSys];
    const w = W(who);
    if (!p || n == null) return [];
    const s = (k, one, many) => `${fmt(k)} ${k === 1 ? one : many}`;
    const bonusPts = p.bonusCount ? [[`points for ${s(p.bonusCount, "bonus", "bonuses")}`, fmt(p.bonuses), "by each bonus's ksf tier (y 2,000, x 700, s 250, a 100, b 50, c 25, d 12, e 5, f 2, ? 0 while a new bonus is unranked for its first week)"]] : [];
    if (ptsSys === "mm") {
      const place2 = r.rank === 1 ? "the wr" : r.rank <= 10 ? `rank ${r.rank}` : p.xpGroup ? `xp group ${p.xpGroup}` : "no xp group";
      return [["points for the rank", fmt(p.formula), `50,000 / (rank + 49), rounded up: every ranked finish gets some (momentum's rank xp)`], [`points for ${place2}`, fmt(p.place), p.place ? `${sys.place} (3,000 down to 1,290 for the top 10; 600 / 390 / 211 / 90 for xp groups 1-4, sized from the map's finishers)` : "slower than momentum's last xp group, so nothing extra"], ...bonusPts, ["points in total", fmt(n), `everything this map gives ${w.my} points in ${sys.long}`]];
    }
    if (ptsSys === "mm2") {
      const t = `t${r.tier ?? "?"}`;
      return [["points for finishing", fmt(p.finish), `what completing a ${t} map gives, whatever the time`], [`points for ${r.rank === 1 ? "the wr" : `rank ${fmt(r.rank)}`}`, fmt(p.place), `${w.my} share of what this map's wr gives, which goes by its tier (${t}) and how many have finished it${r.total ? ` (${fmt(r.total)})` : ""}. the last place gets nothing`], ...p.stageCount ? [[`points for ${s(p.stageCount, "stage", "stages")}`, fmt(p.stages), "by the place on each stage. all of a map's stages together are worth half as much as the map"]] : [], ...p.bonusCount ? [[`points for ${s(p.bonusCount, "bonus", "bonuses")}`, fmt(p.bonuses), "by the place on each ranked bonus and its tier. all of a map's bonuses together are worth about a quarter as much as a map"]] : [], ["points in total", fmt(n), `everything this map gives ${w.my} points in ${sys.long}`]];
    }
    const place = r.rank === 1 ? "the wr" : r.rank >= 1 && r.rank <= 10 ? `rank ${r.rank}` : r.group && r.group !== "no group" ? r.group : "no group";
    return [["points for finishing", fmt(p.finish), `what completing a t${r.tier ?? "?"} map gives, whatever the time`], [`points for ${place}`, fmt(p.place), place === "no group" ? "slower than the last group, so nothing for the rank" : `${sys.place} for ${w.my} ${/^g\d/.test(place) ? "group" : "place"}`], ...p.stageCount ? [[`points for ${s(p.stageCount, "stage", "stages")}`, fmt(p.stages), `each stage pb gives the map's tier (t${r.tier ?? "?"})`]] : [], ...bonusPts, ...p.wrcpCount ? [[`points for ${s(p.wrcpCount, "stage wr", "stage wrs")}`, fmt(p.wrcp), `1,500 for each stage ${w.i} hold the wr on (ksf v2's wrcp)`]] : [], ...p.wrbCount ? [[`points for ${s(p.wrbCount, "bonus wr", "bonus wrs")}`, fmt(p.wrb), `2,000 for each bonus ${w.i} hold the wr on (ksf v2's wrb)`]] : [], ["points in total", fmt(n), `everything this map gives ${w.my} points in ${sys.long}`]];
  }
  function fillStats(box, d, r, status, who = null) {
    const n = d.finishes;
    const rows = [["completions", n ? `${fmt(n)}${d.partial ? "+" : ""}` : "none yet", "full-map finishes, every one counted (not just pbs)"], ...d.stages ? [["stage finishes", fmt(d.stages), "single-stage runs"]] : [], ...d.bonuses ? [["bonus finishes", fmt(d.bonuses), "bonus runs"]] : [], ...d.firstFinish ? [["first completion", shortDate(d.firstFinish), ago(d.firstFinish)]] : [], ...d.lastFinish && n > 1 ? [["last completion", shortDate(d.lastFinish), ago(d.lastFinish)]] : [], ["map", status, status === "beta" ? "still in public testing" : status === "unranked" ? "unranked leaderboard" : "ranked map"], ...pointsRows(r, who)];
    const list = el("ul", "mm-times-list");
    for (const [k, v, tip] of rows) {
      const item = el("li", `mm-time${k === "completions" || k === "points in total" ? " pb" : ""}${k === "points for finishing" || k === "points for the rank" || k === "points (momentum v1)" ? " mm-points-first" : ""}`);
      item.title = tip;
      item.append(el("span", "mm-time-date", k), el("span", "mm-time-time", v));
      list.append(item);
    }
    box.replaceChildren(el("p", "mm-times-note", who ? `${r.map} · ${who.alias}` : r.map), list);
    const tracks = tracksBlock(d, who, r);
    if (tracks) {
      box.classList.add("wide");
      box.append(tracks);
    }
  }
  function timesChip(r, who = null) {
    return menuChip(r.time, `${W(who).my} times on this map (and replays)`, (c) => openMenu(c, r.mapID, `${W(who).my} times on ${r.map}`, (box, d) => fillMenu(box, d, r, who), who));
  }
  function ksfTimesChip(r, w = W(null)) {
    return menuChip(r.time, `${w.my} time on this map, and the world record`, (c) => openMenu(c, async () => r, `${w.my} times on ${r.map}`, (box) => {
      fillKsfMenu(box, r, w);
      if (w.ksf == null || !(r.stages?.length || r.bonus?.length)) return;
      const show = (zones) => {
        if (menu?.box !== box) return;
        fillKsfMenu(box, r, w, zones);
        placeMenu();
      };
      loadKsfZones(w.ksf).then((d) => show(d.maps[r.map] || []), () => show(false));
    }));
  }
  const ksfZonesOf = /* @__PURE__ */ new Map();
  function loadKsfZones(who) {
    if (!ksfZonesOf.has(who)) {
      const p = fetch(`/api/surf?ksf-zones=${encodeURIComponent(who)}`).then((x) => x.json()).then((d) => d?.maps && !Array.isArray(d.maps) ? d : Promise.reject(new Error("no times")));
      p.catch(() => ksfZonesOf.delete(who));
      ksfZonesOf.set(who, p);
    }
    return ksfZonesOf.get(who);
  }
  function fillKsfMenu(box, r, w = W(null), zones = null) {
    const n = r.finishes;
    box.replaceChildren(el("p", "mm-times-note", `${r.map}${n ? ` · ${fmt(n)} finish${n === 1 ? "" : "es"}` : ""}`));
    const list = el("ol", "mm-times-list");
    const pb = el("li", "mm-time pb");
    pb.title = `${w.my} fastest run`;
    const when = el("span", "mm-time-date", r.date ? shortDate(r.date) : `${w.my} pb`);
    if (r.date) when.title = ago(r.date);
    const gap = el("span", "mm-time-gap", r.wrDiff ? `+${r.wrDiff}` : "");
    if (r.wrDiff) gap.title = "behind the world record";
    pb.append(when, gap, el("span", "mm-time-time", r.time));
    list.append(pb);
    const wr = timeMs(r.time) != null && timeMs(r.wrDiff) != null ? timeMs(r.time) - timeMs(r.wrDiff) : null;
    if (wr != null && wr > 0) {
      const item = el("li", "mm-time wr");
      item.title = "world record";
      item.append(el("span", "mm-time-date", "wr"), el("span", "mm-time-gap"), el("span", "mm-time-time", runTime(wr)));
      list.append(item);
    } else if (/^rank 1$/.test(r.label || "")) {
      pb.title = `${w.my} fastest run: the world record`;
    }
    box.append(list);
    const block = ksfZonesBlock(r, w, zones);
    if (block) {
      box.classList.add("wide");
      box.append(block);
    }
  }
  function ksfZonesBlock(r, w, zones) {
    const stages = r.stages || [];
    const bonus = r.bonus || [];
    if (!stages.length && !bonus.length) return null;
    const times = new Map((zones || []).map((z) => [z[0], z]));
    const box = el("div", "mm-tracks");
    const list = el("ul", "mm-tracks-list");
    const count2 = { stage: 0, bonus: 0 };
    const add = (kind, num, done, extra = []) => {
      const z = times.get(kind === "stage" ? num : num + 30);
      if (done || z) count2[kind]++;
      const li = el("li", `mm-track ksf-zone ${kind}${done || z ? "" : " missing"}`);
      const name = el("span", "mm-track-name", `${kind[0]}${num}`);
      name.title = `${kind} ${num}`;
      const what = el("span", "mm-track-rank", z?.[3] ? z[3] === 1 ? "wr" : `#${fmt(z[3])}` : done || z ? "finished" : "not finished");
      if (z?.[3] && z[4]) what.append(el("span", "surf-chip-of", ` /${fmt(z[4])}`));
      what.append(...extra);
      const gap = el("span", "mm-time-gap", z?.[2] ? `+${z[2]}` : "");
      if (z?.[2]) gap.title = "behind the record";
      if (z?.[5]) li.title = `${shortDate(z[5])} · ${ago(z[5])}`;
      li.append(name, el("span", "mm-track-time", z ? z[1] : "–"), what, gap);
      list.append(li);
    };
    stages.forEach((done, i) => add("stage", i + 1, done));
    for (const [num, tier, done, letter] of bonus) add("bonus", num, done, [" ", bonusTierChip(tier, letter)]);
    const head = [];
    if (stages.length) head.push(`${count2.stage}/${stages.length} stages`);
    if (bonus.length) head.push(`${count2.bonus}/${bonus.length} bonuses`);
    box.append(el("p", "mm-tracks-head", `${w.my} pbs · ${head.join(" · ")}`), list);
    if (!zones && w.ksf != null) box.append(el("p", "mm-tracks-head mm-tracks-note", zones === false ? "couldn't load the times on them right now :(" : "loading the times…"));
    return box;
  }
  function menuChip(text, title, onOpen, cls = "") {
    const c = chip(text, `mm-times-btn${cls ? ` ${cls}` : ""}`);
    c.tabIndex = 0;
    c.setAttribute("role", "button");
    c.setAttribute("aria-haspopup", "true");
    c.setAttribute("aria-expanded", "false");
    c.title = title;
    const open2 = () => onOpen(c);
    c.addEventListener("click", (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      document.querySelectorAll(".surf-item.show-status").forEach((x) => x.classList.remove("show-status"));
      open2();
    });
    c.addEventListener("keydown", (ev) => {
      if (ev.key === "Enter" || ev.key === " ") {
        ev.preventDefault();
        ev.stopPropagation();
        open2();
      }
    });
    return c;
  }
  const groupTimesOf = /* @__PURE__ */ new Map();
  function loadGroupTimes(map) {
    if (!groupTimesOf.has(map)) {
      const p = Promise.all([fetch(`/api/surf?groups=${encodeURIComponent(map)}`).then((x) => x.json()), import("/surf-ksf.js")]).then(([d, { groupEnds, groupSix }]) => {
        if (!d?.momentum && !d?.ksf) throw new Error(d?.error || "no times");
        if (d.incomplete) groupTimesOf.delete(map);
        return { ...d, groupEnds, groupSix };
      });
      p.catch(() => groupTimesOf.delete(map));
      groupTimesOf.set(map, p);
    }
    return groupTimesOf.get(map);
  }
  function groupTable(d, mine, w) {
    const sides = [];
    const secsAt = (x) => (timeMs(x?.time) ?? NaN) / 1e3;
    if (d.momentum) {
      const at = secsAt(mine.momentum), rows = d.momentum.rows;
      sides.push({ name: "momentum", at, cells: new Map(rows.map((r) => [r.label, r])), in: rows.find((r) => r.time != null && at < r.time + 5e-4)?.label });
    }
    if (d.ksf) {
      const at = secsAt(mine.ksf), label = mine.ksf?.label || "", { wr, r10 } = d.ksf;
      const cells = /* @__PURE__ */ new Map([["wr", { time: wr }], ["top 10", { time: r10 }]]);
      (d.groupEnds(d.ksf, at, label) || []).forEach((time, i) => cells.set(`g${i + 1}`, { time, about: true }));
      const six = d.groupSix?.(d.ksf, at, label, d.momentum);
      if (six) cells.set("g6", { ...six, about: true, loose: true });
      sides.push({ name: "ksf", at, cells, in: label === "rank 1" ? "wr" : /^rank /.test(label) ? "top 10" : label });
    }
    const table = el("table", "gt");
    const head = el("tr");
    head.append(el("td"));
    for (const s of sides) head.append(Object.assign(el("th", "", s.name), { scope: "col" }));
    table.append(head);
    const mineIs = (s) => `${{ my: "me", your: "you" }[w.my] || "them"}: ${clock(s.at)}`;
    const rough = (t) => {
      const n = Math.max(1, Math.round(t * 10));
      return n >= 600 ? `${Math.floor(n / 600)}:${(n % 600 / 10).toFixed(1).padStart(4, "0")}` : (n / 10).toFixed(1);
    };
    const show = (c) => c.least ? `≥ ${rough(c.time - 0.05)}` : c.about ? `≈${rough(c.time)}` : clock(c.time);
    for (const label of ["wr", "top 10", "g1", "g2", "g3", "g4", "g5", "g6"]) {
      if (!sides.some((s) => s.cells.has(label) || s.name === "ksf" && label === "g6" && sides.length === 1)) continue;
      const tr = el("tr");
      const th = el("th");
      th.scope = "row";
      th.append(groupChip(label));
      tr.append(th);
      for (const s of sides) {
        const c = s.cells.get(label);
        const td = el("td");
        if (c?.time == null) {
          td.append(el("span", "gt-none", "–"));
          if (s.in === label) {
            td.classList.add("gt-mine");
            td.append(el("span", "gt-gap", mineIs(s)));
          }
          td.title = s.name === "ksf" ? "ksf doesn't say where this group ends, and too few have finished this map on momentum mod to guess it from" : c ? "couldn't load this time right now" : "this leaderboard is too small for this group";
        } else {
          td.append(el("span", "gt-time", show(c)));
          const gap = s.at - c.time;
          const here = s.in === label;
          if (here) td.classList.add("gt-mine");
          if (here) td.append(el("span", "gt-gap", mineIs(s)));
          else if (gap > -5e-4) td.append(el("span", "gt-gap", c.about ? `≈ −${rough(gap)}${gap < 59.95 ? " s" : ""}` : `−${secs(Math.max(1e-3, gap))}`));
          td.title = (c.rank ? `rank ${fmt(c.rank)} of ${fmt(d.momentum.total)}: ` : "") + (label === "wr" ? "the world record" : label === "top 10" ? "the slowest time in the top 10" : `the slowest time in ${label}`) + (c.least ? ": at least this, as this time is in it. ksf doesn't say where its groups end" : c.about ? ` (${c.loose ? "a rough guess" : "estimated"}: ksf doesn't say where its groups end)` : "") + (!here && gap > -5e-4 ? ` · ${w.my} ${clock(s.at)} has to get this much faster` : "");
        }
        tr.append(td);
      }
      table.append(tr);
    }
    const past = (s) => Number.isFinite(s.at) && !s.cells.has(s.in) && !/^g[1-6]$/.test(s.in || "");
    if (sides.some(past)) {
      const tr = el("tr");
      const th = el("th");
      th.scope = "row";
      th.append(groupChip("no group"));
      tr.append(th);
      for (const s of sides) {
        const td = el("td", past(s) ? "gt-mine" : "");
        if (past(s)) td.append(el("span", "gt-gap", mineIs(s)));
        tr.append(td);
      }
      table.append(tr);
    }
    const out = el("div", "gt-box");
    const notes = [d.ksf ? "the slowest time in each group right now. ≈: estimated, ksf only says its record and top 10 (g6 is a rough guess from momentum mod)" : "the slowest time in each group right now"];
    if (!d.incomplete && !d.ksf) notes.push("not on ksf");
    if (!d.incomplete && !d.momentum) notes.push("not on momentum mod");
    out.append(table, el("p", "gt-note", notes.join(" · ")));
    return out;
  }
  function showGroupTimes(d, known, w, draw) {
    draw(groupTable(d, known, w));
    if (w.my !== "my" || known.momentum && known.ksf) return;
    loadAll().then((all) => {
      const of = (list, map) => map && (list || []).find((r) => r.map === map);
      const mm = known.momentum || of(all.momentum?.maps, d.momentum?.map), ksf = known.ksf || of(all.ksf?.maps, d.ksf?.map);
      if (mm !== known.momentum || ksf !== known.ksf) draw(groupTable(d, { momentum: mm, ksf }, w));
    });
  }
  function groupTimesChip(text, map, known = {}, w = W(null)) {
    const lv = groupLevel(text);
    return menuChip(text, `the time for each group on ${map}`, (c) => openMenu(c, () => loadGroupTimes(map), `group times on ${map}`, (box, d) => showGroupTimes(d, { momentum: known.momentum || null, ksf: known.ksf || null }, w, (table) => {
      if (menu?.box !== box) return;
      box.replaceChildren(el("p", "mm-times-note", `${map} · group times`), table);
      placeMenu();
    })), lv && text !== "groups" ? `lv lv${lv} grp` : "");
  }
  function levelStat(st) {
    const box = stat("level", fmt(st.level));
    const x = st.xp;
    if (x && x.need > 0) {
      box.classList.add("mm-level");
      const bar = el("div", "mm-xp-bar");
      const fill = el("div", "mm-xp-fill");
      fill.style.width = `${Math.min(100, Math.max(0, x.into / x.need * 100))}%`;
      bar.append(fill);
      const txt = el("span", "mm-xp-text", `${fmt(x.into)} / ${fmt(x.need)} xp`);
      box.append(bar, txt);
      box.title = `${fmt(x.need - x.into)} xp to level ${fmt(st.level + 1)} · ${fmt(x.total)} xp in total`;
    }
    return box;
  }
  const TOP_CYCLE = [10, 20, 5, 1];
  const shareOf = (r) => r.rank && r.total ? r.rank / r.total : Infinity;
  const wrFirst = (a, b) => (b.rank === 1) - (a.rank === 1) || (a.rank === 1 && b.rank === 1 ? b.total - a.total : 0);
  const byShare = (a, b) => wrFirst(a, b) || shareOf(a) - shareOf(b);
  const groupKey = (g) => g === "wr" ? 0 : g === "top 10" ? 1 : /^g\d$/.test(g || "") ? 1 + Number(g[1]) : g === "no group" ? 8 : 9;
  const TOP_LIST_WHAT = { top: "best first", group: "best group first", rank: "best rank first", tierHigh: "highest tier first", tierLow: "lowest tier first", pointsHigh: "most points first", pointsLow: "fewest points first" };
  const TOP_LIST_SORTS = { top: byShare, group: (a, b) => groupKey(a.group) - groupKey(b.group) || byShare(a, b), rank: (a, b) => (a.rank ?? Infinity) - (b.rank ?? Infinity) || byShare(a, b), tierHigh: (a, b) => (b.tier ?? -Infinity) - (a.tier ?? -Infinity) || byShare(a, b), tierLow: (a, b) => (a.tier ?? Infinity) - (b.tier ?? Infinity) || byShare(a, b), pointsHigh: (a, b) => (ptsOf(b) ?? -Infinity) - (ptsOf(a) ?? -Infinity) || byShare(a, b), pointsLow: (a, b) => (ptsOf(a) ?? Infinity) - (ptsOf(b) ?? Infinity) || byShare(a, b) };
  let myTopCut = 10;
  function topStats(st, { maps = null, who = null, panel = null } = {}) {
    const tops = st.tops || (st.top10 != null ? { 10: st.top10 } : null);
    if (!tops) return [];
    const cuts = TOP_CYCLE.filter((p) => tops[p] != null && (p >= 10 || tops[p] > 0));
    if (!cuts.length) return [];
    const w = W(who);
    let cut = Number(panel?.dataset.cut || myTopCut);
    if (!cuts.includes(cut)) cut = cuts[0];
    const canList = !!(maps && panel);
    const box = el("div", "ksf-num mm-top");
    const label = el("span", "ksf-num-label");
    const value = el("span", "ksf-num-value");
    const num = el("span");
    value.append(num);
    box.append(label, value);
    const caret = canList ? el("button", "mm-top-list", "▾") : null;
    if (caret) {
      caret.type = "button";
      value.append(caret);
    }
    let sorts = canList ? panel.querySelector(".surf-sort") : null;
    if (canList && !sorts) {
      sorts = el("div", "surf-sort");
      sorts.setAttribute("role", "group");
      sorts.setAttribute("aria-label", `sort ${w.my} top % maps by`);
      for (const [k, text] of [["top", "top %"], ["group", "best group"], ["rank", "best rank"], ["tier", "highest tier"], ["points", "highest points"]]) {
        const b = el("button", "more", text);
        b.type = "button";
        b.dataset.sort = k;
        sorts.append(b);
      }
      panel.querySelector(".surf-scroll").before(sorts);
    }
    const fill = () => {
      const n = tops[cut];
      const sort = TOP_LIST_SORTS[panel.dataset.sort] ? panel.dataset.sort : "top";
      const picked = maps.filter((r) => r.rank === 1 || (r.top ?? Infinity) <= cut).sort(TOP_LIST_SORTS[sort]);
      const rows = picked.map((r) => momentumRow(r, who));
      const list = panel.querySelector(".surf-list");
      const scroller = list.parentElement;
      list.replaceChildren(...rows.length ? rows : [el("li", "surf-none", "none yet")]);
      panel.querySelector(".surf-all-note").textContent = `${w.my} ${fmt(n)} map${n === 1 ? "" : "s"} in the top ${cut}% of ${n === 1 ? "its" : "their"} leaderboard (world records count in every one), ${TOP_LIST_WHAT[sort]}` + (rows.length < n ? ` (${fmt(rows.length)} shown)` : "");
      sorts.hidden = rows.length < 2;
      sorts.querySelectorAll("[data-sort]").forEach((b) => sortButton(b, sort));
      scroller.scrollTop = 0;
      scroller.classList.toggle("scrolls", scroller.scrollHeight > scroller.clientHeight + 1);
      scroller.classList.remove("at-end");
    };
    const setOpen = (on) => {
      panel.hidden = !on;
      panel.dataset.open = on ? "1" : "";
      caret.setAttribute("aria-expanded", String(on));
      caret.classList.toggle("open", on);
      if (on) fill();
    };
    const draw = () => {
      label.textContent = `top ${cut}% maps`;
      num.textContent = fmt(tops[cut]);
      const next = cuts[(cuts.indexOf(cut) + 1) % cuts.length];
      box.title = cuts.length > 1 ? `tap the number for top ${next}%` : "";
      if (caret) {
        caret.title = `${panel.dataset.open ? "hide" : "list"} ${w.my} top ${cut}% maps`;
        caret.setAttribute("aria-label", caret.title);
        if (panel.dataset.open) fill();
      }
    };
    if (cuts.length > 1) {
      num.classList.add("mm-top-tap");
      num.tabIndex = 0;
      num.setAttribute("role", "button");
      const cycle = () => {
        cut = cuts[(cuts.indexOf(cut) + 1) % cuts.length];
        myTopCut = cut;
        if (panel) panel.dataset.cut = String(cut);
        draw();
      };
      num.addEventListener("click", cycle);
      num.addEventListener("keydown", (ev) => {
        if (ev.key === "Enter" || ev.key === " ") {
          ev.preventDefault();
          cycle();
        }
      });
    }
    if (caret) {
      sorts.querySelectorAll("[data-sort]").forEach((b) => b.onclick = () => {
        panel.dataset.sort = nextSort(b.dataset.sort, panel.dataset.sort || "top");
        fill();
      });
      caret.addEventListener("click", () => {
        setOpen(!panel.dataset.open);
        draw();
      });
      panel.querySelector(".mm-top-hide").onclick = () => {
        setOpen(false);
        draw();
      };
      wireScroller(panel);
      setOpen(!!panel.dataset.open);
    }
    draw();
    return [box];
  }
  function topPanel() {
    const panel = el("div", "mm-top-maps");
    panel.hidden = true;
    const head = el("div", "mm-top-head");
    const hideBtn = el("button", "more mm-top-hide", "[hide]");
    hideBtn.type = "button";
    head.append(el("p", "surf-all-note"), hideBtn);
    const scroller = el("div", "surf-scroll");
    scroller.append(el("ol", "surf-list"));
    panel.append(head, scroller);
    return panel;
  }
  const doneKind = { me: 0, them: 0 };
  function doneStat(st, { who = null, bonuses = null } = {}) {
    const k = who ? "them" : "me";
    const kinds = [["maps completed", st.mapsCompleted]];
    if (st.bonusesCompleted != null) kinds.push(["bonuses completed", st.bonusesCompleted]);
    if (st.stagesCompleted != null) kinds.push(["stages completed", st.stagesCompleted]);
    const box = stat("", "");
    const label = box.querySelector(".ksf-num-label");
    const value = box.querySelector(".ksf-num-value");
    const num = el("span");
    value.append(num);
    const caret = bonuses && st.bonusesCompleted ? el("button", "mm-top-list", "▾") : null;
    if (caret) {
      caret.type = "button";
      value.append(caret);
    }
    const onBonuses = () => kinds[doneKind[k] % kinds.length][0] === "bonuses completed";
    const draw = () => {
      const i = doneKind[k] % kinds.length;
      label.textContent = kinds[i][0];
      num.textContent = fmt(kinds[i][1]);
      box.title = kinds.length > 1 ? `tap the number for ${kinds[(i + 1) % kinds.length][0]}` : "";
      if (caret) {
        const open2 = bonuses.isOpen();
        caret.hidden = !onBonuses();
        caret.classList.toggle("open", open2);
        caret.setAttribute("aria-expanded", String(open2));
        caret.title = `${open2 ? "hide" : "list"} ${W(who).my} bonuses`;
        caret.setAttribute("aria-label", caret.title);
      }
    };
    if (kinds.length > 1) {
      num.classList.add("mm-top-tap");
      num.tabIndex = 0;
      num.setAttribute("role", "button");
      const next = () => {
        doneKind[k] = (doneKind[k] + 1) % kinds.length;
        if (caret && !onBonuses() && bonuses.isOpen()) bonuses.close();
        draw();
      };
      num.addEventListener("click", next);
      num.addEventListener("keydown", (ev) => {
        if (ev.key === "Enter" || ev.key === " ") {
          ev.preventDefault();
          next();
        }
      });
    }
    if (caret) {
      bonuses.onClose = draw;
      caret.addEventListener("click", async () => {
        if (bonuses.isOpen()) return bonuses.close();
        caret.textContent = "…";
        await bonuses.open();
        caret.textContent = "▾";
        draw();
      });
    }
    draw();
    return box;
  }
  function wireScroller(panel) {
    if (panel.dataset.wired) return;
    panel.dataset.wired = "1";
    const scroller = panel.querySelector(".surf-scroll");
    scroller.addEventListener("scroll", () => scroller.classList.toggle("at-end", scroller.scrollTop + scroller.clientHeight >= scroller.scrollHeight - 2), { passive: true });
  }
  const BONUS_SORTS = { newest: { what: "newest pb first", by: (a, b) => (b.date || 0) - (a.date || 0) }, oldest: { what: "oldest pb first", by: (a, b) => (a.date || 1e15) - (b.date || 1e15) }, tierHigh: { what: "highest tier first", by: (a, b) => (b.tier ?? -1) - (a.tier ?? -1) || (ptsOf(b) ?? -1) - (ptsOf(a) ?? -1) }, tierLow: { what: "lowest tier first", by: (a, b) => (a.tier ?? 99) - (b.tier ?? 99) || (ptsOf(a) ?? 1e9) - (ptsOf(b) ?? 1e9) }, pointsHigh: { what: "most points first", by: (a, b) => (ptsOf(b) ?? -1) - (ptsOf(a) ?? -1) || (b.tier ?? -1) - (a.tier ?? -1) }, pointsLow: { what: "fewest points first", by: (a, b) => (ptsOf(a) ?? 1e9) - (ptsOf(b) ?? 1e9) || (a.tier ?? 99) - (b.tier ?? 99) } };
  function bonusView(who, load, withHide = false) {
    const w = W(who);
    const box = el("div", "surf-all mm-bonus-view");
    box.hidden = true;
    const head = el("div", "mm-top-head");
    const note = el("p", "surf-all-note");
    head.append(note);
    const sorts = el("div", "surf-sort");
    sorts.setAttribute("role", "group");
    sorts.setAttribute("aria-label", `sort ${w.my} bonuses by`);
    const scroller = el("div", "surf-scroll");
    const list = el("ol", "surf-list mm-bonus-list");
    scroller.append(list);
    box.append(head, sorts, scroller);
    scroller.addEventListener("scroll", () => scroller.classList.toggle("at-end", scroller.scrollTop + scroller.clientHeight >= scroller.scrollHeight - 2), { passive: true });
    let bonuses = null;
    let sort = "newest";
    const view = { box, onClose: null };
    if (withHide) {
      const hide = el("button", "more mm-top-hide", "[hide]");
      hide.type = "button";
      hide.addEventListener("click", () => view.close());
      head.append(hide);
    }
    const draw = () => {
      const n = bonuses.length;
      note.textContent = n ? `all ${fmt(n)} bonus${n === 1 ? "" : "es"} ${w.ive} completed, ${BONUS_SORTS[sort].what} · tap a time for its rank and replay` : `no bonuses ${w.ive} completed yet`;
      list.replaceChildren(...n ? [...bonuses].sort(BONUS_SORTS[sort].by).map((b) => bonusRow(b, who)) : [el("li", "surf-none", "nothing yet")]);
      sorts.hidden = n < 2;
      sorts.querySelectorAll("[data-sort]").forEach((b) => sortButton(b, sort === "oldest" ? "newest" : sort));
      newestButton(sorts.querySelector('[data-sort="newest"]'), sort === "oldest");
      scroller.scrollTop = 0;
      scroller.classList.toggle("scrolls", scroller.scrollHeight > scroller.clientHeight + 1);
      scroller.classList.remove("at-end");
    };
    for (const [k, text] of [["newest", "newest"], ["tier", "highest tier"], ["points", "highest points"]]) {
      const b = el("button", "more", text);
      b.type = "button";
      b.dataset.sort = k;
      b.addEventListener("click", () => {
        sort = k === "newest" ? sort === "newest" ? "oldest" : "newest" : nextSort(k, sort);
        draw();
      });
      sorts.append(b);
    }
    view.isOpen = () => !box.hidden;
    view.open = async () => {
      if (!bonuses) {
        let d = null;
        try {
          d = await load();
        } catch {
        }
        if (!Array.isArray(d?.bonuses)) return false;
        bonuses = d.bonuses;
      }
      box.hidden = false;
      draw();
      return true;
    };
    view.close = () => {
      box.hidden = true;
      view.onClose?.();
    };
    return view;
  }
  function allBonuses(who, load) {
    const label = `[show all bonuses ${W(who).ive} completed]`;
    const wrap = el("div", "mm-bonus-all");
    const btn = el("button", "more", label);
    btn.type = "button";
    const view = bonusView(who, load);
    btn.addEventListener("click", async () => {
      if (view.isOpen()) {
        view.close();
        btn.textContent = label;
        return;
      }
      btn.textContent = "[loading…]";
      btn.disabled = true;
      const ok = await view.open();
      btn.disabled = false;
      btn.textContent = ok ? "[hide]" : "[couldn't load them right now, try again]";
    });
    wrap.append(btn, view.box);
    return wrap;
  }
  function bonusRow(b, who = null) {
    const name = el("span", "surf-map", b.map);
    const r = { map: b.map, mapID: b.mapID };
    const time = menuChip(b.time, `${W(who).my} bonus ${b.num} pb: rank and replay`, (c) => openMenu(c, b.mapID, `${W(who).my} times on ${b.map} b${b.num}`, (box, d) => fillBonusMenu(box, d, b, who), who));
    const middle = [name, chip(`b${b.num}`), ...b.tier != null ? [chip(`t${b.tier}`, "dim")] : [], time];
    if (b.letter) {
      const t = chip(`${b.letter} tier`, "dim");
      t.title = `ksf bonus tier ${b.letter} (${BONUS_LETTER_NAMES[b.letter] || ""}), from hard.surf's bonus list or ksf's own tier for it (momentum's when it isn't on ksf)`;
      middle.push(t);
    }
    if (b.points != null) {
      const p = chip(`${fmt(b.points)} points`, "mm-pts");
      p.title = "points this bonus gives, like ksf's bonus tiers";
      middle.push(p);
    }
    const li = row({ href: b.url, image: b.image, map: b.map, middle, date: b.date ? rowDate(b.date) : "", dateTitle: b.date ? `${shortDate(b.date)} · ${ago(b.date)}` : "" });
    li.querySelector(".surf-mid").classList.add("one-line");
    for (const t of [li.querySelector(".surf-thumb"), name]) {
      t.classList.add("surf-status-tap");
      t.title = `${W(who).my} pbs on ${b.map}, with replays`;
      t.addEventListener("click", (ev) => {
        ev.preventDefault();
        ev.stopPropagation();
        openMenu(name, b.mapID, `${W(who).my} pbs on ${b.map}`, (box, d) => {
          box.replaceChildren(el("p", "mm-times-note", who ? `${b.map} · ${who.alias}` : b.map));
          const tracks = tracksBlock(d, who, r);
          if (tracks) {
            box.classList.add("wide");
            box.append(tracks);
          }
        }, who);
      });
    }
    return li;
  }
  function fillBonusMenu(box, d, b, who) {
    box.replaceChildren(el("p", "mm-times-note", `${b.map} · bonus ${b.num}${who ? ` · ${who.alias}` : ""}`));
    const mine = (d.tracks || []).filter((x) => x.kind === "bonus" && x.num === b.num);
    if (!mine.length) {
      box.append(el("p", "mm-times-note", "no rank found for it right now"));
      return;
    }
    box.classList.add("wide");
    box.append(tracksBlock({ ...d, tracks: mine, missing: [], stageCount: 0, bonusCount: 0 }, who, { map: b.map, mapID: b.mapID }));
  }
  const momentumNumbers = (st, top) => [levelStat(st), doneStat(st, top || {}), stat("personal bests", fmt(st.pbs)), stat("runs submitted", fmt(st.runsSubmitted)), stat("total jumps", fmt(st.totalJumps)), stat("total strafes", fmt(st.totalStrafes)), ...topStats(st, top), ...st.playtimeHours != null ? [timeStat(stat("play time", `${fmt(st.playtimeHours)}`, " hours"), st.playtimeHours * 60)] : [], ...(st.playingNow ? [Object.assign(stat("last played", "playing now"), { className: "ksf-num mm-playing", title: "in momentum mod right now (from steam)" })] : st.lastPlayed ? [stat("last played", lastPlayed(st.lastPlayed))] : []).map((b) => playedStat(b, st.firstPlayed, "when the momentum mod account was made, the first time the game was opened")), ...st.achievements ? [stat("achievements", fmt(st.achievements.got), ` /${fmt(st.achievements.of)}`)] : []];
  let myBonuses = null;
  const loadMyBonuses = () => loadAll().then((d) => {
    if (!Array.isArray(d?.momentum?.bonuses)) allData = null;
    return d?.momentum;
  });
  const lateNote = (who) => el("p", "surf-all-note mm-late", `momentum mod is too busy to send all of ${W(who).my} maps right now. trying again by itself (keep this open)…`);
  function renderMomentum(m) {
    setSummary("momentum", m && !m.error ? momentumSummary(m) : null);
    if (!m || m.error) {
      $("momentum").hidden = !m;
      $("momentum-error").hidden = false;
      $("momentum-error").textContent = `couldn't load momentum mod right now :( ${m?.error || ""}`;
      if (m) track("load failed", `momentum: ${String(m.error).slice(0, 60)}`);
      $("momentum").querySelectorAll(".surf-sub").forEach((h) => h.hidden = true);
      return;
    }
    const st = m.stats;
    if (st) {
      if (st.bonusesCompleted && !myBonuses) {
        myBonuses = bonusView(null, loadMyBonuses, true);
        $("momentum-top-maps").after(myBonuses.box);
        $("momentum-all").after(allBonuses(null, loadMyBonuses));
      }
      $("momentum-numbers").replaceChildren(...momentumNumbers(st, { maps: m.topMaps, panel: $("momentum-top-maps"), bonuses: myBonuses }));
      $("momentum-stats").hidden = false;
      loadMomentumBars();
    }
    document.querySelector("#momentum .mm-late")?.remove();
    if (m.late) $("momentum-stats").after(lateNote(null));
    lastMomentum = m;
    drawMomentumPoints();
    keepFilling(m);
    myGoals(m);
    loadCloseCalls(m);
    shown.momentum = new Set((m.recent || []).map((r) => r.map));
    const recent = (m.recent || []).map((r) => r.map);
    $("momentum-recent-title").hidden = false;
    $("momentum-recent-note").hidden = !recent.length;
    ptsRedraws.set("momentum", () => {
      if (lastMomentum !== m) return;
      setSummary("momentum", momentumSummary(m));
      drawMomentumPoints();
    });
    $("momentum-all-btn").hidden = !recent.length;
    $("momentum").hidden = false;
  }
  function drawMomentumPoints() {
    const m = lastMomentum;
    renderPlaces(m.places, $("momentum-places"), m.points, () => loadAll().then((d) => d?.momentum?.maps || Promise.reject()));
    pointsChart(mmChart, sysPts(m.points), PTS_SYSTEMS[ptsSys].name);
    showBest();
    const recent = (m.recent || []).map((r) => momentumRow(r, null, { activity: true }));
    $("momentum-recent").replaceChildren(...recent.length ? recent : [el("li", "surf-none", "nothing yet")]);
    $("momentum-recent-note").textContent = `the last ${recent.length} maps i got a new pb on${activityNote(m.recent)}`;
  }
  const FILL_MS = 5e3;
  let fillTimer = null;
  let lastKsf = null;
  function refreshStats({ ksf, momentum: m }) {
    lastKsf = ksf;
    const mine = m && !m.error && m.saving;
    if (!mine && !ksf) return;
    fetch(`/api/surf?step=1&both=1&t=${Math.floor(Date.now() / 1e4)}`).then((r) => r.json()).then((d) => {
      drawKsf(d?.ksf, ksf);
      const fresh = d?.momentum;
      if (!mine || !fresh || fresh.error || lastMomentum !== m) return;
      if (JSON.stringify(fresh) !== JSON.stringify(m)) renderMomentum(fresh);
    }).catch(() => {
    });
  }
  function drawKsf(k, was) {
    if (!k || k.error || lastKsf !== was || JSON.stringify(k) === JSON.stringify(was)) return;
    lastKsf = k;
    renderKsf(k);
  }
  function keepFilling(m) {
    clearTimeout(fillTimer);
    if (!(m.pending > 0 || m.wrPending > 0 || m.placesPending > 0)) return;
    fillTimer = setTimeout(async () => {
      if (document.hidden) return keepFilling(m);
      try {
        const d = await fetch(`/api/surf?step=1&t=${Math.floor(Date.now() / FILL_MS)}`).then((r) => r.json());
        if (d.momentum && !d.momentum.error) renderMomentum(d.momentum);
        else keepFilling(m);
      } catch {
        keepFilling(m);
      }
    }, FILL_MS);
  }
  const vsOut = $("mm-vs-out");
  const vsInput = $("mm-vs-input");
  const vsForm = $("mm-vs-form");
  const vsWith = $("mm-vs-with");
  let vsReq = 0;
  let vsTimer = null;
  let vsWho = null;
  const vsPeople = el("div", "mm-vs-people");
  const vsRecentBox = el("div", "mm-vs-recent");
  vsRecentBox.hidden = true;
  const vsTwoBtn = el("button", "more mm-vs-two");
  vsTwoBtn.type = "button";
  vsTwoBtn.setAttribute("aria-controls", "mm-vs-with");
  vsPeople.append(vsRecentBox, vsTwoBtn);
  vsForm.after(vsPeople);
  const vsOther = () => vsWith.hidden ? "" : vsWith.value.trim().slice(0, 200);
  function setTwo(open2, focus = false) {
    vsWith.hidden = !open2;
    $("mm-vs-and").hidden = !open2;
    vsForm.classList.toggle("two", open2);
    if (!open2) vsWith.value = "";
    vsInput.placeholder = open2 ? "first player" : "name, link or steam id";
    vsTwoBtn.textContent = open2 ? "[compare with me instead]" : "[compare two other players]";
    vsTwoBtn.title = open2 ? "close the second box: the first player against me" : "put in two players (neither of them me) and compare them with each other";
    vsTwoBtn.setAttribute("aria-expanded", String(open2));
    if (focus) (open2 ? vsWith : vsInput).focus();
  }
  setTwo(false);
  vsTwoBtn.addEventListener("click", () => {
    const open2 = vsWith.hidden;
    const two = !!vsWho?.with;
    setTwo(open2, true);
    if (!open2 && two && vsInput.value.trim()) runCompare(vsInput.value, "");
  });
  function setVsParam(q, w = "") {
    try {
      const u = new URL(location.href);
      u.searchParams.delete("vs");
      if (q) u.searchParams.set("compare", q);
      else u.searchParams.delete("compare");
      if (q && w) u.searchParams.set("with", w);
      else u.searchParams.delete("with");
      history.replaceState(null, "", u.href.replace(/([?&]compare)=(?=&|$)/, "$1"));
    } catch {
    }
  }
  function clearCompare() {
    vsReq++;
    clearTimeout(vsTimer);
    clearTimeout(vsCtx.timer);
    clearTimeout(vsCtx2.timer);
    vsCtx.side = null;
    vsWho = null;
    vsOut.hidden = true;
    vsOut.replaceChildren();
    try {
      const u = new URL(location.href);
      u.searchParams.delete("vs");
      u.searchParams.delete("with");
      u.searchParams.set("compare", "");
      history.replaceState(null, "", u.href.replace(/([?&]compare)=(?=&|$)/, "$1"));
    } catch {
    }
  }
  async function runCompare(q, w = vsOther()) {
    q = String(q || "").trim().slice(0, 200);
    w = String(w || "").trim().slice(0, 200);
    if (!q) return;
    const req = ++vsReq;
    clearTimeout(vsTimer);
    clearTimeout(vsCtx.timer);
    clearTimeout(vsCtx2.timer);
    vsOut.hidden = false;
    vsOut.replaceChildren(el("p", "surf-all-note", "looking them up…"));
    setVsParam(q, w);
    let d;
    try {
      track("compare", w ? `${q} vs ${w}` : q);
      d = await fetch(`/api/surf?compare=${encodeURIComponent(q)}${w ? `&with=${encodeURIComponent(w)}` : ""}`).then((r) => r.json());
    } catch {
      d = { error: "couldn't reach the server, try again" };
    }
    if (req !== vsReq) return;
    if (!d || d.error) {
      vsOut.replaceChildren(el("p", "surf-error", `couldn't compare :( ${d?.error || ""}`));
      return;
    }
    if (d.matches) {
      if (d.which === "with") {
        renderMatches(d.matches, vsOut, (id) => (vsWith.value = id, runCompare(q, id)), d.total);
        const note = vsOut.querySelector(".surf-all-note");
        if (note) note.textContent = `second player: ${note.textContent}`;
        return;
      }
      return renderMatches(d.matches, vsOut, (id) => runCompare(id, w), d.total);
    }
    if (w && !d.vs) {
      if (d.swapped) vsInput.value = w;
      setTwo(false);
      setVsParam(d.swapped ? w : q);
    }
    renderCompare(d);
  }
  const avatar = (src, cls) => {
    const img = el("img", cls);
    img.alt = "";
    img.loading = "lazy";
    img.referrerPolicy = "no-referrer";
    img.onerror = () => img.remove();
    if (src) img.src = src;
    return img;
  };
  function renderMatches(list, out = vsOut, pick = runCompare, total = list.length) {
    const box = el("div", "mm-vs-matches");
    if (list.length > 12) box.classList.add("many");
    const joined = (t) => t ? `joined ${new Date(t).toLocaleDateString("en-US", { month: "short", year: "numeric" }).toLowerCase()}` : "";
    const buttons = list.map((u) => {
      const b = el("button", "mm-vs-match");
      b.type = "button";
      const text = el("span", "mm-vs-match-text");
      const top = el("span", "mm-vs-match-top");
      top.append(el("span", "mm-vs-match-name", u.alias), el("span", "mm-vs-match-id", `#${u.id}`));
      const sub = [u.country ? u.country.toLowerCase() : "", joined(u.joined)].filter(Boolean).join(" · ");
      text.append(top);
      if (sub) text.append(el("span", "mm-vs-match-sub", sub));
      if (u.how && u.how !== "name" && u.how !== "name has it") text.append(el("span", "mm-vs-match-how", u.how));
      b.append(avatar(u.avatar, "mm-vs-match-pic"), text);
      b.title = `${u.alias} · momentum mod #${u.id}${sub ? ` · ${sub}` : ""}${u.how ? ` · matched by ${u.how}` : ""}`;
      b.dataset.find = `${u.alias} ${u.id} ${u.country || ""}`.toLowerCase();
      b.addEventListener("click", () => pick(String(u.id)));
      return b;
    });
    box.append(...buttons);
    const n = list.length;
    const note = el("p", "surf-all-note", n === 2 && list.some((u) => /^(momentum id|steam id32)/.test(u.how || "")) ? "that number is a momentum id and a steam id32, which one?" : `${total > n ? `${fmt(total)} players match (showing ${fmt(n)})` : `${fmt(n)} players match`}, which one?${total > n ? " a steam link or steam id finds someone exactly" : ""}`);
    const parts = [note];
    if (n > 12) {
      const filter = el("input", "mm-vs-input mm-vs-match-filter");
      filter.type = "search";
      filter.placeholder = "narrow down: name, #id or country";
      filter.setAttribute("aria-label", "narrow down the players: name, momentum id or country");
      filter.addEventListener("input", () => {
        const q = filter.value.trim().toLowerCase().replace(/^#/, "");
        for (const b of buttons) b.hidden = !!q && !b.dataset.find.includes(q);
      });
      parts.push(filter);
    }
    parts.push(box);
    out.replaceChildren(...parts);
  }
  function renderCompare(d) {
    const u = d.user;
    const other = !d.self && d.vs ? d.vs : null;
    const n = vsNames(u, other);
    vsWho = { id: u.id, alias: u.alias, with: other };
    if (!d.self) addRecent([u, ...other ? [other] : []]);
    const head = el("div", "mm-vs-who");
    const profile = (p, cls, text = p.alias) => {
      const a = el(p.url ? "a" : "span", cls, text);
      if (p.url) {
        a.href = p.url;
        a.target = "_blank";
        a.rel = "noopener noreferrer";
        a.title = `${p.alias}'s momentum mod profile`;
      }
      return a;
    };
    const name = profile(u, "mm-vs-name");
    const who = el("div", "mm-vs-who-text");
    const sub = el("span", "mm-vs-sub", d.self ? "that's me :3" : other ? "vs " : `vs me${u.country ? ` · ${u.country.toLowerCase()}` : ""}`);
    if (other) sub.append(profile(other, "mm-vs-sub-name"));
    who.append(name, sub);
    const clear = el("button", "more", "[clear]");
    clear.type = "button";
    clear.addEventListener("click", () => {
      clearCompare();
      vsInput.value = "";
      vsInput.focus();
    });
    head.append(avatar(u.avatar, "mm-vs-pic"), who, ...followButton(d), clear);
    const parts = [head];
    vsCtx.side = null;
    vsCtx.sideRows = null;
    let side = null;
    if (d.mine && !d.self) {
      side = sideBySide(d.mine, u, n);
      parts.push(side.box);
      vsCtx.side = side.draw;
      vsCtx.sideRows = side.rows;
    }
    if (d.versus && !d.self) parts.push(renderVersus(d.versus, u, n));
    const them = el("div", "mm-vs-them");
    parts.push(them);
    const them2 = other ? el("div", "mm-vs-them mm-vs-them2") : null;
    if (them2) parts.push(them2);
    if (d.momentum && !d.momentum.error) {
      const load = allLoader(u);
      parts.push(theirAll(u, void 0, load), allBonuses({ id: u.id, alias: u.alias }, load));
      vsCtx.loadAll = load;
    } else vsCtx.loadAll = null;
    vsCtx.bonuses = null;
    vsOut.replaceChildren(...parts);
    vsCtx.sort = "top";
    vsCtx.named = !!other;
    fillThem(them, d.momentum, u);
    if (them2) fillSecond(them2, other, d.mine || { stats: {} }, side);
  }
  function allLoader(u) {
    let p = null;
    const ask = (more = "") => {
      const mine = p = fetch(`/api/surf?compare=${encodeURIComponent(String(u.id))}&all=1${more}`).then((r) => r.json()).then((x) => {
        if (!x?.momentum?.maps) throw new Error(x?.momentum?.error || "no maps");
        return x.momentum;
      }).catch((err) => {
        if (p === mine) p = null;
        throw err;
      });
      return mine;
    };
    let askedFor = null;
    return async (m = null) => {
      const d = await (p || ask());
      if (!m || askedFor === m || !behind(d.maps, m)) return d;
      askedFor = m;
      return ask(asNow()).catch(() => (p = Promise.resolve(d), d));
    };
  }
  function behind(maps, m) {
    if (!Array.isArray(maps) || !m?.places) return false;
    const n = (is) => maps.filter(is).length;
    if ((m.places.ranks || []).some((c, i) => c !== n((r) => r.rank === i + 1))) return true;
    if ((m.places.groups || []).some((c, i) => c !== n((r) => r.group === `g${i + 1}`))) return true;
    const times = new Set(maps.map((r) => `${r.map} ${r.time}`));
    return (m.recent || []).some((r) => !times.has(`${r.map} ${r.time}`));
  }
  const asNow = () => `&again=1&t=${Math.floor(Date.now() / 6e4)}`;
  function theirAll(u, who = { id: u.id, alias: u.alias }, load = null) {
    const w = W(who);
    const label = `[show all maps ${w.ive} completed]`;
    const wrap = el("div", "mm-vs-all");
    const btn = el("button", "more", label);
    btn.type = "button";
    const box = el("div", "surf-all");
    box.hidden = true;
    const note = el("p", "surf-all-note");
    const scroller = el("div", "surf-scroll");
    const list = el("ol", "surf-list");
    scroller.append(list);
    box.append(note, scroller);
    scroller.addEventListener("scroll", () => scroller.classList.toggle("at-end", scroller.scrollTop + scroller.clientHeight >= scroller.scrollHeight - 2), { passive: true });
    let filled = false;
    btn.addEventListener("click", async () => {
      if (!box.hidden) {
        box.hidden = true;
        btn.textContent = label;
        return;
      }
      if (!filled) {
        btn.textContent = "[loading…]";
        btn.disabled = true;
        let d = null;
        try {
          d = load ? await load() : (await fetch(`/api/surf?compare=${encodeURIComponent(String(u.id))}&all=1`).then((r) => r.json()))?.momentum;
        } catch {
        }
        btn.disabled = false;
        if (!d || d.error || !d.maps) {
          btn.textContent = "[couldn't load them right now, try again]";
          return;
        }
        list.replaceChildren(...d.maps.length ? d.maps.map((r) => momentumRow(r, who)) : [el("li", "surf-none", "nothing yet")]);
        note.textContent = d.total == null ? `${w.my} last ${fmt(d.maps.length)} completed surf maps (newest pb first)` : `all ${fmt(d.maps.length)} surf maps ${w.ive} completed (newest pb first)`;
        filled = true;
      }
      box.hidden = false;
      scroller.scrollTop = 0;
      scroller.classList.toggle("scrolls", scroller.scrollHeight > scroller.clientHeight + 1);
      scroller.classList.remove("at-end");
      btn.textContent = "[hide]";
    });
    wrap.append(btn, box);
    return wrap;
  }
  const vsCtx = { sort: "top", req: () => vsReq, timer: null, you: false, side: null, sideRows: null };
  const etaMins = (m) => (m?.pending || 0) / 75 + (m?.wrPending || 0) / 130;
  const fillEta = (m) => `about ${Math.max(1, Math.ceil(etaMins(m)))} min`;
  function rankEta(m) {
    return fillEta({ pending: m?.pending });
  }
  function fillThem(box, m, u, ctx = vsCtx) {
    const who = { id: u.id, alias: u.alias, you: ctx.you };
    const w = W(who);
    ctx.side?.(m);
    ctx.onFill?.(m);
    if (!m || m.error) {
      box.replaceChildren(el("p", "surf-error", `couldn't load ${w.my} stats :( ${m?.error || ""}`));
      return;
    }
    const card = el("div", "ksf-stats mm-stats");
    const nums = el("div", "ksf-numbers");
    const tops = topPanel();
    if (ctx.loadAll && !ctx.bonuses && m.stats?.bonusesCompleted) ctx.bonuses = bonusView(who, ctx.loadAll, true);
    if (m.stats) nums.append(...momentumNumbers(m.stats, { maps: m.topMaps, who, panel: tops, bonuses: ctx.bonuses }));
    const places = el("div", "mm-places");
    card.append(nums, theirBars(ctx, u.id), tops, ...ctx.bonuses ? [ctx.bonuses.box] : [], places);
    renderPlaces(m.places, places, m.points, ctx.loadAll && (() => ctx.loadAll(m).then((x) => x.maps)), false, who);
    const nodes = [...ctx.you ? [] : [el("h3", "surf-sub", `${u.alias}'s stats`)], card, ...m.late ? [lateNote(who)] : []];
    if ((m.bestBy?.top || m.best || []).length) {
      const note = el("p", "surf-all-note");
      const list = el("ol", "surf-list");
      const sorts = el("div", "surf-sort");
      sorts.setAttribute("role", "group");
      sorts.setAttribute("aria-label", `sort ${w.my} best records by`);
      const draw = () => {
        const sort = m.bestBy?.[bestKey(ctx.sort)] ? ctx.sort : "top";
        list.replaceChildren(...(m.bestBy?.[bestKey(sort)] || m.best || []).map((r) => momentumRow(r, who)));
        sorts.querySelectorAll("button").forEach((b) => sortButton(b, sort));
        const what = SORTS[sort];
        note.textContent = m.pending > 0 ? `${w.my} ${what} so far: ${m.bestFrom} of ${m.bestOf} surf maps ranked, ${m.bestFrom < m.bestOf ? "the rest are being filled in" : "still checking the last ones"} (${rankEta(m)}, keep this open)…` : m.saving ? `${w.my} ${what} across all ${m.bestFrom} surf maps ${w.ive} completed` : `${w.my} ${what} out of the last ${m.bestFrom} surf maps ${w.i} got a pb on`;
      };
      for (const [k, label] of Object.entries({ top: "top %", group: "best group", rank: "best rank", tier: "highest tier", points: "highest points" })) {
        if (!m.bestBy?.[FLIPS[k]?.high || k] && k !== "top") continue;
        const b = el("button", "more", label);
        b.type = "button";
        b.dataset.sort = k;
        b.addEventListener("click", () => {
          ctx.sort = nextSort(k, m.bestBy?.[bestKey(ctx.sort)] ? ctx.sort : "top");
          draw();
        });
        sorts.append(b);
      }
      draw();
      nodes.push(el("h3", "surf-sub", ctx.you ? "best records" : ctx.named ? `${u.alias}'s best records` : "their best records"), note, sorts, list);
    }
    const recent = (m.recent || []).map((r) => momentumRow(r, who, { activity: true }));
    if (recent.length) {
      const list = el("ol", "surf-list");
      list.append(...recent);
      nodes.push(el("h3", "surf-sub", ctx.you ? "activity" : ctx.named ? `${u.alias}'s activity` : "their activity"), el("p", "surf-all-note", `the last ${recent.length} maps ${w.i} got a new pb on${activityNote(m.recent)}`), list);
    }
    box.replaceChildren(...nodes);
    const shownReq = ctx.req();
    ptsRedraws.set(ctx, () => shownReq === ctx.req() && box.isConnected && fillThem(box, m, u, ctx));
    clearTimeout(ctx.timer);
    if (m.pending > 0 || m.wrPending > 0 || m.placesPending > 0) {
      const req = ctx.req();
      ctx.timer = setTimeout(async function step() {
        if (req !== ctx.req()) return;
        if (document.hidden) return ctx.timer = setTimeout(step, FILL_MS);
        try {
          const s = await fetch(`/api/surf?compare=${encodeURIComponent(String(u.id))}&step=1&t=${Math.floor(Date.now() / FILL_MS)}`).then((r) => r.json());
          if (req !== ctx.req()) return;
          if (s.momentum && !s.momentum.error) return fillThem(box, s.momentum, u, ctx);
        } catch {
        }
        ctx.timer = setTimeout(step, FILL_MS);
      }, (ctx.filling === u.id ? FILL_MS : 500) + (ctx.offset || 0));
      ctx.offset = 0;
      ctx.filling = u.id;
    }
  }
  const vsCtx2 = { sort: "top", req: () => vsReq, timer: null, you: false, named: true, offset: FILL_MS / 2 };
  async function fillSecond(box, p, base, side) {
    const req = vsReq;
    side?.loading(true);
    box.replaceChildren(el("h3", "surf-sub", `${p.alias}'s stats`), el("p", "surf-all-note", `loading ${p.alias}'s stats…`));
    vsCtx2.sort = "top";
    vsCtx2.offset = FILL_MS / 2;
    vsCtx2.bonuses = null;
    vsCtx2.loadAll = allLoader(p);
    vsCtx2.side = (m2) => {
      if (!side || !m2 || m2.error) return;
      const stats = { ...base.stats };
      for (const [k, v] of Object.entries(m2.stats || {})) if (v != null) stats[k] = v;
      side.setMine({ ...base, ...m2, stats });
    };
    let m;
    try {
      m = (await fetch(`/api/surf?compare=${encodeURIComponent(String(p.id))}&solo=1`).then((r) => r.json()))?.momentum;
    } catch {
    }
    if (req !== vsReq) return;
    side?.loading(false);
    fillThem(box, m || { error: "couldn't reach the server, try again" }, p, vsCtx2);
  }
  const sumOf = (xs) => Array.isArray(xs) ? xs.reduce((a, b) => a + (Number(b) || 0), 0) : null;
  const SIDE_ROWS = [{ label: "level", get: (x) => x.stats?.level }, { label: "points", title: 'points worked out from momentum ranks (tap "points" on the stats to switch between ksf v2, ksf v1, momentum v1 and momentum v2)', get: (x) => sysPts(x.points)?.total }, { label: "maps", title: "surf maps completed", get: (x) => x.stats?.mapsCompleted }, { label: "bonuses", title: "bonuses completed", get: (x) => x.stats?.bonusesCompleted }, { label: "stages", title: "stages completed", get: (x) => x.stats?.stagesCompleted }, { label: "wrs", title: "world records", get: (x) => x.places?.ranks?.[0] }, { label: "top 10s", title: "maps in the top 10 (world records included)", get: (x) => sumOf(x.places?.ranks) }, { label: "top 1%", title: "maps in the top 1% of their leaderboard", get: (x) => x.stats?.tops?.[1] }, { label: "top 10%", title: "maps in the top 10% of their leaderboard", get: (x) => x.stats?.tops?.[10] }, ...[1, 2, 3, 4, 5, 6].map((g) => ({ label: `g${g}`, title: `maps in group ${g}`, get: (x) => x.places?.groups?.[g - 1] }))];
  const shortName = (alias) => alias.length > 16 ? `${alias.slice(0, 15)}…` : alias;
  function vsNames(u, other = null) {
    const b = shortName(u.alias);
    if (!other) return { two: false, a: "me", b, aTag: "me", bTag: "them", aID: null, my: "my", im: "i'm", ive: "i've", i: "i", hasnt: "i haven't", lead: "me", bLead: "them" };
    const a = shortName(other.alias);
    const tag = (s) => s.length > 9 ? `${s.slice(0, 8)}…` : s;
    return { two: true, a, b, aTag: tag(a), bTag: tag(b), aID: other.id, my: `${a}'s`, im: `${a}'s`, ive: `${a} has`, i: a, hasnt: `${a} hasn't`, lead: a, bLead: b };
  }
  function sideBySide(mine, u, n = vsNames(u)) {
    const short = n.b;
    const box = el("div", "mm-vs-sbs");
    const grid = el("div", "mm-vs-sbs-grid");
    const note = el("p", "surf-all-note");
    box.append(el("h3", "surf-sub", "stats side by side"), grid, note);
    const head = () => {
      const h = el("div", "mm-vs-sbs-head");
      h.append(el("span", "me", n.a), el("span", "them", short));
      h.setAttribute("aria-hidden", "true");
      return h;
    };
    let shown2 = [];
    let last;
    let loading = false;
    const draw = (them) => {
      last = them;
      const rows = [];
      shown2 = [];
      let ahead = 0;
      let behind2 = 0;
      let even = 0;
      for (const r of SIDE_ROWS) {
        const a = them && !them.error ? r.get(mine) : null;
        const b = them && !them.error ? r.get(them) : null;
        if (typeof a !== "number" || typeof b !== "number" || !a && !b) continue;
        const win = a > b ? "me" : b > a ? "them" : "even";
        shown2.push({ label: r.label, a, b, win });
        if (win === "me") ahead++;
        else if (win === "them") behind2++;
        else even++;
        const line = el("div", `mm-vs-stat ${win}`);
        const label = el("span", "mm-vs-stat-label", r.label);
        if (r.title) label.title = r.title;
        line.append(el("span", `mm-vs-stat-v me${win === "me" ? " win" : ""}`, fmt(a)), label, el("span", `mm-vs-stat-v them${win === "them" ? " win" : ""}`, fmt(b)));
        line.setAttribute("role", "listitem");
        line.setAttribute("aria-label", `${r.title || r.label}: ${n.a} ${fmt(a)}, ${u.alias} ${fmt(b)}`);
        rows.push(line);
      }
      box.hidden = !rows.length;
      const half = rows.length > 6 ? Math.ceil(rows.length / 2) : rows.length;
      const cols = [rows.slice(0, half), rows.slice(half)].filter((c) => c.length).map((c) => {
        const col = el("div", "mm-vs-sbs-col");
        col.setAttribute("role", "list");
        col.append(head(), ...c);
        return col;
      });
      grid.replaceChildren(...cols);
      const count2 = ahead + behind2 + even;
      const so = [them?.points?.partial && `${short}'s`, mine.points?.partial && n.my].filter(Boolean);
      const left = [them?.points?.partial && them, mine.points?.partial && mine].filter((x) => x && x.pending != null);
      const eta = left.length ? ` (${fillEta(left.reduce((a, x) => etaMins(x) > etaMins(a) ? x : a))}, keep this open)` : "";
      const none = n.two && !mine.places && !mine.points;
      const uncounted = n.two && them && !them.error && mine.stats?.bonusesCompleted == null && typeof them.stats?.bonusesCompleted === "number";
      note.textContent = `${n.im} ahead on ${fmt(ahead)} of ${fmt(count2)}, ${short} on ${fmt(behind2)}${even ? `, ${fmt(even)} even` : ""}` + (so.length ? ` · ${so.join(" and ")} ranks are still being filled in${eta}, so points, top %s and groups are so far` : "") + (none ? loading ? ` · looking up ${n.my} ranks now (keep this open): points, wrs, top 10s, top %s and groups show up here once the first maps are ranked` : ` · ${n.my} ranks aren't saved here yet, so points, wrs, top 10s, top %s and groups are left out` : "") + (uncounted ? ` · ${n.my} bonuses and stages couldn't all be counted, so they're left out too` : "");
    };
    box.hidden = true;
    const redraw = () => last !== void 0 && draw(last);
    return { box, draw, rows: () => shown2, setMine: (m) => (mine = m, redraw()), loading: (on) => (loading = on, redraw()) };
  }
  const vsSorts = (n) => ({ close: ["closest", (a, b) => Math.abs(a.diff) - Math.abs(b.diff)], mine: [n.two ? `${n.a}'s biggest leads` : "my biggest leads", (a, b) => a.diff - b.diff], theirs: [n.two ? `${n.b}'s biggest leads` : "their biggest leads", (a, b) => b.diff - a.diff], pct: ["biggest % gap", (a, b) => b.pct - a.pct || Math.abs(b.diff) - Math.abs(a.diff)] });
  const tierOr = (m, none) => m.tier == null ? none : m.tier;
  const vsLabel = (m) => m.track ? `${m.map} ${m.track}` : m.map;
  const byLabel = (a, b) => a.map.localeCompare(b.map) || vsLabel(a).localeCompare(vsLabel(b), "en", { numeric: true });
  const ONLY_SORTS = { newest: ["newest", (a, b) => (b.date || 0) - (a.date || 0)], oldest: ["", (a, b) => (a.date || 1e15) - (b.date || 1e15)], low: ["lowest tier", (a, b) => tierOr(a, 99) - tierOr(b, 99) || byLabel(a, b)], high: ["highest tier", (a, b) => tierOr(b, -1) - tierOr(a, -1) || byLabel(a, b)] };
  const KIND_WORDS = { main: ["surf map", "surf maps"], bonus: ["bonus", "bonuses"], stage: ["stage", "stages"] };
  const kindWord = (kind, count2) => KIND_WORDS[kind][count2 === 1 ? 0 : 1];
  const timeSecs = (t) => String(t || "").split(":").reduce((s, p) => s * 60 + Number(p), 0);
  const longClock = (s) => {
    const ms = Math.round(s * 1e3);
    const h = Math.floor(ms / 36e5);
    const m = Math.floor(ms % 36e5 / 6e4);
    const rest = (ms % 6e4 / 1e3).toFixed(3);
    return h ? `${h}:${String(m).padStart(2, "0")}:${rest.padStart(6, "0")}` : m ? `${m}:${rest.padStart(6, "0")}` : rest;
  };
  function tierLine(maps, n) {
    const by = /* @__PURE__ */ new Map();
    for (const m of maps) {
      if (m.tier == null) continue;
      const t = by.get(m.tier) || { me: 0, them: 0, tie: 0 };
      t[m.ahead === "me" ? "me" : m.ahead === "them" ? "them" : "tie"]++;
      by.set(m.tier, t);
    }
    if (!by.size) return null;
    const lead = (t) => t.me > t.them ? "me" : t.them > t.me ? "them" : "even";
    const score = (lead2, me2, them) => lead2 === "them" ? `${them}–${me2}` : `${me2}–${them}`;
    const said = (l) => l === "me" ? n.lead : l === "them" ? n.bLead : l;
    const runs = [];
    for (const k of [...by.keys()].sort((a, b) => a - b)) {
      const t = by.get(k);
      const l = lead(t);
      const last = runs.at(-1);
      const detail = t.me || t.them ? `t${k}: ${l === "them" ? n.b : said(l)} ${score(l, t.me, t.them)}${t.tie ? `, ${t.tie} tied` : ""}` : `t${k}: all ${t.tie} tied`;
      if (last && last.lead === l) {
        last.to = k;
        last.me += t.me;
        last.them += t.them;
        last.details.push(detail);
      } else runs.push({ from: k, to: k, lead: l, me: t.me, them: t.them, details: [detail] });
    }
    const p = el("p", "surf-all-note mm-vs-tiers");
    p.append("by tier: ");
    runs.forEach((r, i) => {
      if (i) p.append(" · ");
      const s = el("span", `mm-vs-tier ${r.lead}`);
      const won = r.me || r.them;
      s.append(`t${r.from}${r.to !== r.from ? `–t${r.to}` : ""} `, el("b", null, won ? said(r.lead) : "tied"), won ? ` ${score(r.lead, r.me, r.them)}` : "");
      s.title = r.details.join("\n");
      p.append(s);
    });
    return p;
  }
  const LATELY_DAYS = 30;
  function latelyLine(maps, n, pick) {
    const since = Date.now() - LATELY_DAYS * 864e5;
    const took = { me: [], them: [] };
    let any = false;
    for (const m of maps) {
      if ((m.me.date || 0) >= since || (m.them.date || 0) >= since) any = true;
      if (m.ahead === "tie") continue;
      const [win, lose] = m.ahead === "me" ? [m.me, m.them] : [m.them, m.me];
      if (win.date >= since && lose.date && win.date > lose.date) took[m.ahead].push(m);
    }
    if (!any) return null;
    const p = el("p", "surf-all-note mm-vs-lately");
    p.title = `pbs from the last ${LATELY_DAYS} days that are now the faster time, set after the other pb: that's when the map changed hands (or, as the time before isn't known, when a lead got bigger). press a map to see it below`;
    p.append(`lately (${LATELY_DAYS} days): `);
    if (!took.me.length && !took.them.length) {
      p.append("no maps changed hands");
      return p;
    }
    const names = (who, list) => {
      const span = el("span", `mm-vs-lately-maps ${who}`);
      const sorted = [...list].sort((x, y) => who === "me" ? y.me.date - x.me.date : y.them.date - x.them.date);
      const draw = (all) => {
        const shown2 = all || sorted.length <= 4 ? sorted : sorted.slice(0, 3);
        const parts = shown2.map((m) => {
          const b = el("button", "mm-vs-lately-map", vsLabel(m));
          b.type = "button";
          const d = who === "me" ? m.me.date : m.them.date;
          b.title = `${vsLabel(m)}: ${who === "me" ? n.my : `${n.b}'s`} pb on ${shortDate(d)} (${ago(d)}). press to see it in the list`;
          b.addEventListener("click", () => pick(m));
          return b;
        });
        const nodes = [];
        parts.forEach((b, i) => nodes.push(...i ? [i === parts.length - 1 && shown2.length === sorted.length ? " and " : ", "] : [], b));
        if (shown2.length < sorted.length) {
          const more = el("button", "mm-vs-lately-map more-maps", `${sorted.length - shown2.length} more`);
          more.type = "button";
          more.title = "show them all";
          more.addEventListener("click", () => {
            draw(true);
            span.querySelector("button")?.focus();
          });
          nodes.push(" and ", more);
        }
        span.replaceChildren(...nodes);
      };
      draw(false);
      return span;
    };
    const lines = [];
    if (took.them.length) lines.push([el("b", "them", n.b), " took ", names("them", took.them), ` from ${n.two ? n.a : "me"}`]);
    if (took.me.length) lines.push([el("b", "me", n.i), " took ", names("me", took.me), ...n.two ? [` from ${n.b}`] : []]);
    lines.forEach((l, i) => p.append(...i ? [", "] : [], ...l));
    return p;
  }
  function renderVersus(v, u, n = vsNames(u)) {
    const box = el("div", "mm-vs-box");
    const head = el("div", "surf-pic-head");
    head.append(el("h3", "surf-sub", "head to head"));
    box.append(head);
    if (v.error) {
      box.append(el("p", "surf-error", `couldn't line up ${n.two ? "their" : "our"} maps :( ${v.error}`));
      return box;
    }
    const body = el("div", "mm-vs-body");
    const both = (c) => c?.mine > 0 && c?.theirs > 0;
    const kinds = [["main", "main", v.shared], ...["bonus", "stage"].filter((k) => both(v.kinds?.[k])).map((k) => [k, KIND_WORDS[k][1], v.kinds[k].shared])];
    const got = { main: v };
    let kind = "main";
    const sw = el("div", "surf-sort mm-vs-kinds");
    sw.setAttribute("role", "group");
    sw.setAttribute("aria-label", "line up maps, bonuses or stages");
    const show = async (k) => {
      kind = k;
      sw.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.kind === k)));
      if (got[k]) return body.replaceChildren(...versusBody(got[k], u, n, k));
      body.replaceChildren(el("p", "surf-all-note", `lining up ${n.two ? "their" : "our"} ${KIND_WORDS[k][1]}…`));
      const req = vsReq;
      let d;
      try {
        const who = (x2) => encodeURIComponent(x2.url || String(x2.id));
        d = await fetch(`/api/surf?compare=${who(u)}${n.two ? `&with=${who(vsWho.with)}` : ""}&kind=${k}`).then((r) => r.json());
      } catch {
        d = { error: "couldn't reach the server, try again" };
      }
      if (req !== vsReq || kind !== k) return;
      const x = d?.versus;
      if (!x || x.error || d.error) {
        const again = el("button", "more", "[try again]");
        again.type = "button";
        again.addEventListener("click", () => show(k));
        body.replaceChildren(el("p", "surf-error", `couldn't line up the ${KIND_WORDS[k][1]} :( ${x?.error || d?.error || ""}`), again);
        return;
      }
      got[k] = x;
      body.replaceChildren(...versusBody(x, u, n, k));
    };
    for (const [k, label, count2] of kinds) {
      const b = el("button", "more", label);
      b.type = "button";
      b.dataset.kind = k;
      b.title = `${KIND_WORDS[k][1]} ${n.two ? "both of them have" : "we've both"} finished`;
      b.append(el("span", "mm-vs-n", fmt(count2)));
      b.addEventListener("click", () => show(k));
      sw.append(b);
    }
    sw.hidden = kinds.length < 2;
    box.append(sw, body);
    show("main");
    const other = n.two ? vsWho?.with || null : null;
    const slug = fileSlug(other ? `${other.alias}-vs-${u.alias}` : u.alias, String(u.id));
    head.append(pictureActs((opts) => {
      const k = got[kind] ? kind : "main";
      return compareCard({ v: got[k], kind: k, u, other, n, side: vsCtx.sideRows?.() || [], ...opts });
    }, `surf-compare-${slug}.png`, `${other ? other.alias : "me"} vs ${u.alias}`));
    return box;
  }
  function versusBody(v, u, n, kind = "main") {
    const out = [];
    const short = n.b;
    const many = KIND_WORDS[kind][1];
    const counts = { both: v.shared || 0, me: Math.max(0, v.mine - v.shared), them: Math.max(0, v.theirs - v.shared) };
    const hasOnly = Array.isArray(v.onlyMine) && Array.isArray(v.onlyTheirs);
    const lists = { both: v.maps || [], me: v.onlyMine || [], them: v.onlyTheirs || [] };
    const ours = n.two ? `${fmt(v.mine)} for ${n.a}, ${fmt(v.theirs)} for ${short}` : `${fmt(v.mine)} for me, ${fmt(v.theirs)} for them`;
    let view = counts.both ? "both" : lists.me.length ? "me" : "them";
    let tier = "all";
    const find = el("input", "mm-vs-input mm-vs-find");
    const scroller = el("div", "surf-scroll");
    const pick = (m) => {
      view = "both";
      tier = "all";
      find.value = vsLabel(m);
      fillTiers();
      draw();
      scroller.scrollIntoView({ block: "nearest", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
    };
    if (!v.shared) {
      out.push(el("p", "surf-all-note", `no ${many} ${n.two ? "they've" : "we've"} both finished yet (${ours})`));
      if (!hasOnly || !lists.me.length && !lists.them.length) return out;
    } else {
      const score = el("div", "mm-vs-score");
      const side = (count2, label, cls) => {
        const s = el("div", `mm-vs-side ${cls}`);
        s.append(el("span", "mm-vs-count", fmt(count2)), el("span", "mm-vs-label", label));
        return s;
      };
      const bar = el("div", "mm-vs-bar");
      const total = v.ahead + v.behind + v.tied || 1;
      for (const [count2, cls, tip] of [[v.ahead, "me", `${n.im} faster on ${fmt(v.ahead)}`], [v.tied, "tie", `tied on ${fmt(v.tied)}`], [v.behind, "them", `${u.alias} is faster on ${fmt(v.behind)}`]]) {
        if (!count2) continue;
        const f = el("div", `mm-vs-fill ${cls}`);
        f.style.flexGrow = String(count2 / total);
        f.title = tip;
        bar.append(f);
      }
      score.append(side(v.ahead, `${n.a} faster`, "me"), bar, side(v.behind, `${short} faster`, "them"));
      out.push(score, el("p", "surf-all-note", `${fmt(v.shared)} ${kindWord(kind, v.shared)} ${n.two ? "both of them have" : "we've both"} finished${v.tied ? `, ${fmt(v.tied)} tied` : ""} (${ours})`));
      const tiers = tierLine(lists.both, n);
      if (tiers) out.push(tiers);
      const lately = latelyLine(lists.both, n, pick);
      if (lately) out.push(lately);
    }
    const views = el("div", "surf-sort mm-vs-views");
    views.setAttribute("role", "group");
    views.setAttribute("aria-label", `which ${many}`);
    for (const [k, label, tip] of [["both", n.two ? "both" : "both of us", `${many} ${n.two ? "both of them have" : "we've both"} finished`], ["me", `only ${n.a}`, `${many} ${n.ive} finished that ${u.alias} hasn't`], ["them", `only ${n.two ? short : "them"}`, `${many} ${u.alias} has finished that ${n.hasnt}`]]) {
      const b = el("button", "more", label);
      b.type = "button";
      b.dataset.view = k;
      b.title = tip;
      b.append(el("span", "mm-vs-n", fmt(counts[k])));
      b.disabled = !lists[k].length;
      b.addEventListener("click", () => {
        view = k;
        fillTiers();
        draw();
      });
      views.append(b);
    }
    views.hidden = !hasOnly;
    const filter = el("div", "mm-vs-filter");
    find.type = "search";
    find.placeholder = kind === "main" ? "filter by map name" : `filter by map name or ${kind === "bonus" ? "b1, b2…" : "s1, s2…"}`;
    find.setAttribute("aria-label", `filter the ${many} by name`);
    find.autocomplete = "off";
    find.spellcheck = false;
    const tierBox = el("div", "surf-sort mm-vs-tier-pick");
    tierBox.setAttribute("role", "group");
    tierBox.setAttribute("aria-label", `only ${many} of tier`);
    filter.append(find, tierBox);
    const fillTiers = () => {
      const have = [...new Set(lists[view].map((m) => m.tier == null ? "none" : String(m.tier)))].sort((a, b) => (a === "none") - (b === "none") || a - b);
      if (!have.includes(tier)) tier = "all";
      tierBox.replaceChildren(...["all", ...have].map((k) => {
        const b = el("button", "more", k === "all" ? "all tiers" : k === "none" ? "no tier" : `t${k}`);
        b.type = "button";
        b.dataset.tier = k;
        b.addEventListener("click", () => {
          tier = k;
          draw();
        });
        return b;
      }));
      tierBox.hidden = have.length < 2;
    };
    find.addEventListener("input", () => draw());
    const sortGroup = (sorts, label, get, set) => {
      const g = el("div", "surf-sort");
      g.setAttribute("role", "group");
      g.setAttribute("aria-label", label);
      for (const [k, [text]] of Object.entries(sorts)) {
        if (!text) continue;
        const b = el("button", "more", text);
        b.type = "button";
        b.dataset.sort = k;
        b.addEventListener("click", () => {
          set(k === "newest" && get() === k ? "oldest" : k);
          draw();
        });
        g.append(b);
      }
      g.mark = () => g.querySelectorAll("button").forEach((b) => {
        const oldest = b.dataset.sort === "newest" && get() === "oldest";
        b.setAttribute("aria-pressed", String(oldest || b.dataset.sort === get()));
        if (b.dataset.sort === "newest") newestButton(b, oldest);
      });
      return g;
    };
    const VS_SORTS = vsSorts(n);
    let sortBoth = "close";
    let sortOnly = "newest";
    const sortsBoth = sortGroup(VS_SORTS, `sort ${many} by`, () => sortBoth, (k) => sortBoth = k);
    const sortsOnly = sortGroup(ONLY_SORTS, `sort ${many} by`, () => sortOnly, (k) => sortOnly = k);
    const note = el("p", "surf-all-note mm-vs-list-note");
    const list = el("ol", "surf-list");
    scroller.append(list);
    scroller.addEventListener("scroll", () => scroller.classList.toggle("at-end", scroller.scrollTop + scroller.clientHeight >= scroller.scrollHeight - 2), { passive: true });
    const draw = () => {
      const all = lists[view];
      const q = find.value.trim().toLowerCase();
      const shown2 = all.filter((m) => (tier === "all" || (m.tier == null ? "none" : String(m.tier)) === tier) && (!q || vsLabel(m).toLowerCase().includes(q) || mapNames.mapHas(m.map, q)));
      const both = view === "both";
      const [sorts, sort] = both ? [VS_SORTS, sortBoth] : [ONLY_SORTS, sortOnly];
      list.replaceChildren(...shown2.length ? [...shown2].sort(sorts[sort][1]).map((m) => both ? versusRow(m, n, u) : onlyRow(m, view === "me", n, u)) : [el("li", "surf-none", `no ${many} match`)]);
      views.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.view === view)));
      tierBox.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.tier === tier)));
      sortsBoth.hidden = !both;
      sortsOnly.hidden = both;
      (both ? sortsBoth : sortsOnly).mark();
      const filtered = shown2.length !== all.length;
      const match = filtered ? `${fmt(shown2.length)} of ${fmt(all.length)} match` : "";
      if (both) {
        const me2 = shown2.reduce((s, m) => s + timeSecs(m.me.time), 0);
        const them = shown2.reduce((s, m) => s + timeSecs(m.them.time), 0);
        const gap = Math.abs(them - me2);
        const by = gap < 60 ? `${gap.toFixed(3)} s` : longClock(gap);
        const who = gap < 5e-4 ? "dead even" : me2 < them ? `${n.im} ${by} faster` : `${short}'s ${by} faster`;
        note.textContent = shown2.length ? `${match ? `${match} · ` : ""}${filtered ? "these" : `all ${fmt(shown2.length)}`} added up: ${n.a} ${longClock(me2)} · ${n.two ? short : "them"} ${longClock(them)}, ${who}` : match;
      } else {
        const count2 = counts[view];
        const what = view === "me" ? `${kindWord(kind, count2)} ${n.ive} finished that ${short} hasn't` : `${kindWord(kind, count2)} ${short} has finished that ${n.hasnt}`;
        const cut = all.length < count2 ? ` (the newest ${fmt(all.length)} are here)` : "";
        note.textContent = `${fmt(count2)} ${what}${cut}${match ? ` · ${match}` : ""}`;
      }
      note.hidden = !note.textContent;
      scroller.scrollTop = 0;
      scroller.classList.remove("at-end");
      requestAnimationFrame(() => scroller.classList.toggle("scrolls", scroller.scrollHeight > scroller.clientHeight + 1));
    };
    out.push(views, filter, sortsBoth, sortsOnly, note, scroller);
    fillTiers();
    draw();
    return out;
  }
  function vsTime(m, x, mine, win, n, u) {
    const name = vsLabel(m);
    const whose = mine ? n.my : `${u.alias}'s`;
    const userID = mine ? n.aID : u.id;
    const c = chip("", `mm-vs-time${win ? " win" : ""}`);
    c.append(el("span", "mm-vs-time-who", mine ? n.aTag : n.bTag), x.time);
    c.title = `${mine ? n.my : `${n.b}'s`} best time on ${name}: ${x.time}${x.rank ? ` · rank ${fmt(x.rank)}${x.total ? ` /${fmt(x.total)}` : ""}` : ""}${x.date ? ` · ${shortDate(x.date)}` : ""}`;
    c.classList.add("mm-vs-play");
    c.tabIndex = 0;
    c.setAttribute("role", "button");
    c.setAttribute("aria-label", `watch ${whose} replay on ${name}`);
    c.title += " · click to watch the replay";
    const share = shareLink(m.map, m.track || "", userID);
    const view = { map: m.map, title: `${whose} ${m.track ? `${m.track[0] === "b" ? "bonus" : "stage"} ${m.track.slice(1)} ` : ""}pb`, wr: null, wrOf: [m.map, m.track || "main"], share, user: userID ? { id: userID, alias: mine ? n.a : u.alias } : null };
    const open2 = async (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      closeMenu();
      if (x.replay) return openReplay(x.replay, { ...view, title: `${view.title} · ${x.time}` }, c);
      try {
        const d = await fetch(`/api/surf?share=${encodeURIComponent(m.map)}&track=${m.track || "pb"}${userID != null ? `&user=${userID}` : ""}`).then((r) => r.json());
        if (!d || d.error || !d.replay) throw new Error(d?.error || "couldn't find that replay");
        openReplay(d.replay, { ...view, title: `${d.title} · ${d.time}`, wr: d.wr, wrOf: null }, c);
      } catch (err) {
        openReplay(null, { ...view, error: `couldn't open this replay :( ${errText(err)}` }, c);
      }
    };
    c.addEventListener("click", open2);
    c.addEventListener("keydown", (ev) => (ev.key === "Enter" || ev.key === " ") && open2(ev));
    return c;
  }
  const vsMapName = (m) => {
    const s = el("span", "surf-map", vsLabel(m));
    if (/^[\w.-]{1,64}$/.test(m.map) && !/^map \d+$/.test(m.map)) nameToMapPage(s, m.map);
    return s;
  };
  function analyzeBoth(m, n, u) {
    if (!/^[\w.-]{1,64}$/.test(m.map) || /^map \d+$/.test(m.map)) return null;
    const ref = shareLink(m.map, m.track || "", n.aID);
    const path = `/replayanalyzer/${m.map.toLowerCase()}${m.track ? `/${m.track}` : ""}?user=${encodeURIComponent(u.id)}&ref=${encodeURIComponent(ref)}`;
    const a = el("a", "more rec-act mm-vs-both", "▶ both");
    a.href = path;
    a.title = `${vsLabel(m)}: ${u.alias}'s pb and ${n.my} side by side in the replay analyzer, and where ${u.alias}'s gains or loses time`;
    a.setAttribute("aria-label", `watch ${u.alias}'s pb and ${n.my} side by side on ${vsLabel(m)} (replay analyzer)`);
    a.addEventListener("click", (ev) => {
      ev.stopPropagation();
      if (ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.button || soloTool) return;
      ev.preventDefault();
      openInAnalyzer(path);
    });
    return a;
  }
  function openInAnalyzer(path) {
    const tab = $("tool-analyzer");
    const frame = tab.querySelector("iframe.replay-analyzer-frame");
    const u = new URL(path, location.origin);
    u.searchParams.set("embed", "1");
    frame.src = u.pathname + u.search;
    const own = tab.querySelector("a.replay-analyzer-open");
    if (own) own.href = path;
    showTool("analyzer", { focus: true, remember: false });
    requestAnimationFrame(() => $("surf-tools").scrollIntoView({ block: "start" }));
  }
  function versusRow(m, n, u) {
    const gap = Math.abs(m.diff).toFixed(3);
    const d = chip(m.ahead === "tie" ? "tied" : "", `mm-vs-diff ${m.ahead}`);
    if (m.ahead !== "tie") d.append(el("span", "mm-vs-diff-who", m.ahead === "me" ? n.a : n.b), el("span", null, ` by ${gap}`));
    d.title = m.ahead === "tie" ? "same time" : `${m.pct}% faster`;
    const li = row({ href: m.url, image: m.image, map: m.map, middle: [vsMapName(m), ...m.tier != null ? [chip(`t${m.tier}`, "dim")] : [], vsTime(m, m.me, true, m.ahead === "me", n, u), vsTime(m, m.them, false, m.ahead === "them", n, u), d], date: "" });
    const both = analyzeBoth(m, n, u);
    if (both) {
      const acts = li.querySelector(".surf-date");
      acts.classList.add("rec-acts");
      acts.append(both);
    }
    return li;
  }
  function onlyRow(m, mine, n, u) {
    return row({ href: /^map \d+$/.test(m.map) ? null : `https://dashboard.momentum-mod.org/maps/${encodeURIComponent(m.map)}`, image: m.image, map: m.map, middle: [vsMapName(m), ...m.tier != null ? [chip(`t${m.tier}`, "dim")] : [], vsTime(m, { time: m.time, date: m.date }, mine, true, n, u)], date: m.date ? rowDate(m.date) : "", dateTitle: m.date ? `${mine ? n.my : `${n.b}'s`} pb: ${shortDate(m.date)} · ${ago(m.date)}` : "" });
  }
  const RECENT_KEY = "surf-compare-recent";
  const RECENT_MAX = 6;
  const cleanPlayer = (x) => x && Number.isInteger(x.id) && x.id >= 0 && typeof x.alias === "string" && x.alias ? { id: x.id, alias: x.alias.slice(0, 64), avatar: typeof x.avatar === "string" && /^https:\/\//.test(x.avatar) ? x.avatar : null } : null;
  const readRecent = () => {
    try {
      const x = JSON.parse(localStorage.getItem(RECENT_KEY) || "[]");
      return (Array.isArray(x) ? x : []).map(cleanPlayer).filter(Boolean).slice(0, RECENT_MAX);
    } catch {
      return [];
    }
  };
  let vsRecent = readRecent();
  const saveRecent = () => {
    try {
      if (vsRecent.length) localStorage.setItem(RECENT_KEY, JSON.stringify(vsRecent));
      else localStorage.removeItem(RECENT_KEY);
    } catch {
    }
  };
  function addRecent(players) {
    const add = players.map(cleanPlayer).filter(Boolean);
    if (!add.length) return;
    vsRecent = [...add, ...vsRecent.filter((p) => !add.some((x) => x.id === p.id))].slice(0, RECENT_MAX);
    saveRecent();
    drawRecent();
  }
  function drawRecent() {
    const list = vsRecent.filter((p) => p.id !== me?.id);
    const focused = vsRecentBox.contains(document.activeElement);
    vsRecentBox.hidden = !list.length;
    if (!list.length) {
      vsRecentBox.replaceChildren();
      if (focused) vsInput.focus();
      return;
    }
    const chips = list.map((p) => {
      const b = el("button", "mm-vs-recent-btn");
      b.type = "button";
      b.title = `compare ${p.alias} (momentum mod #${p.id})`;
      if (p.avatar) b.append(avatar(p.avatar, "mm-me-pic"));
      b.append(el("span", "mm-me-name", p.alias));
      b.addEventListener("click", () => {
        vsInput.value = String(p.id);
        runCompare(String(p.id));
      });
      return b;
    });
    const clear = el("button", "more", "[clear]");
    clear.type = "button";
    clear.title = "forget the players compared lately (they're only kept in this browser)";
    clear.setAttribute("aria-label", "forget the players compared lately");
    clear.addEventListener("click", () => {
      vsRecent = [];
      saveRecent();
      drawRecent();
    });
    const label = el("span", "mm-vs-recent-label", "recent:");
    label.title = "players compared lately in this browser";
    vsRecentBox.replaceChildren(label, ...chips, clear);
    vsRecentBox.setAttribute("role", "group");
    vsRecentBox.setAttribute("aria-label", "players compared lately");
  }
  window.addEventListener("storage", (ev) => {
    if (ev.key !== RECENT_KEY) return;
    vsRecent = readRecent();
    drawRecent();
  });
  vsForm.addEventListener("submit", (ev) => {
    ev.preventDefault();
    if (!vsInput.value.trim() && vsOther()) return vsInput.focus();
    runCompare(vsInput.value);
  });
  let jumpToCompare = false;
  try {
    const params = new URL(location.href).searchParams;
    const q = params.get("compare") || params.get("vs");
    const w = q && params.get("with") || "";
    jumpToCompare = params.has("compare") || params.has("vs") || location.hash === "#compare";
    if (w) {
      setTwo(true);
      vsWith.value = w;
    }
    if (q) {
      vsInput.value = q;
      runCompare(q, w);
    }
  } catch {
  }
  const pbOut = $("mm-pb-out");
  const pbInput = $("mm-pb-input");
  let pbReq = 0;
  const pbCtx = { sort: "top", req: () => pbReq, timer: null, you: true };
  let pbGoals = null;
  function setPbParams(q, map) {
    try {
      const u = new URL(location.href);
      u.searchParams.delete("pb");
      u.searchParams.delete("find-your-stats");
      if (q != null) {
        if (q) u.searchParams.set("stats", q);
        else u.searchParams.delete("stats");
      }
      if (map) u.searchParams.set("map", map);
      else u.searchParams.delete("map");
      history.replaceState(null, "", u.href);
    } catch {
    }
  }
  function clearPb() {
    pbReq++;
    pbGoals = null;
    clearTimeout(pbCtx.timer);
    closeMenu();
    pbOut.hidden = true;
    pbOut.replaceChildren();
    setPbParams("", "");
  }
  async function runPb(q, map = "") {
    q = String(q || "").trim().slice(0, 200);
    if (!q) return;
    const req = ++pbReq;
    pbGoals = null;
    clearTimeout(pbCtx.timer);
    pbOut.hidden = false;
    pbOut.replaceChildren(el("p", "surf-all-note", "looking you up…"));
    setPbParams(q, map);
    let d;
    try {
      d = await fetch(`/api/surf?compare=${encodeURIComponent(q)}&solo=1`).then((r) => r.json());
    } catch {
      d = { error: "couldn't reach the server, try again" };
    }
    if (req !== pbReq) return;
    if (!d || d.error) {
      pbOut.replaceChildren(el("p", "surf-error", `couldn't find you :( ${d?.error || ""}`));
      return;
    }
    if (d.matches) return renderMatches(d.matches, pbOut, (id) => runPb(id, map), d.total);
    track("find your stats", d.self ? "mine" : d.user?.alias || q);
    renderPb(d, map);
  }
  let mapNames = { otherName: () => null, toMomentum: (n) => n, typedName: (t) => String(t || "").trim().toLowerCase(), mapHas: (map, q) => map.toLowerCase().includes(q) };
  import("/port/map-names.js").then((m) => mapNames = m, () => {
  });
  const mapKey = (s) => mapNames.typedName(s).replace(/^surf_/, "");
  function fitMaps(maps, k) {
    const exact = [], starts = [], has = [];
    for (const r of maps) {
      const n = mapKey(r.map), other = mapNames.otherName(n);
      if (n === k || other === k) exact.push(r);
      else if (n.startsWith(k)) starts.push(r);
      else if (n.includes(k) || other?.includes(k)) has.push(r);
    }
    starts.sort((a, b) => mapKey(a.map).localeCompare(mapKey(b.map)));
    return [...exact.sort((a, b) => (mapKey(b.map) === k) - (mapKey(a.map) === k)), ...starts, ...has];
  }
  function nameWithMatch(name, k) {
    const span = el("span", "mm-find-name");
    const at = name.toLowerCase().indexOf(k, name.toLowerCase().startsWith("surf_") && !k.startsWith("surf_") ? 5 : 0);
    if (k && at >= 0) span.append(name.slice(0, at), el("b", "", name.slice(at, at + k.length)), name.slice(at + k.length));
    else span.textContent = k && mapNames.otherName(name) ? `${name} (${mapNames.otherName(name)} on ksf)` : name;
    return span;
  }
  function renderPb(d, wanted) {
    const u = d.user;
    const who = { id: u.id, alias: u.alias, you: true };
    const head = el("div", "mm-vs-who");
    const name = el(u.url ? "a" : "span", "mm-vs-name", u.alias);
    if (u.url) {
      name.href = u.url;
      name.target = "_blank";
      name.rel = "noopener noreferrer";
      name.title = "your momentum mod profile";
    }
    const text = el("div", "mm-vs-who-text");
    text.append(name, el("span", "mm-vs-sub", [d.self ? "that's me :3" : "your stats", u.country?.toLowerCase()].filter(Boolean).join(" · ")));
    const clear = el("button", "more", "[clear]");
    clear.type = "button";
    clear.addEventListener("click", () => {
      clearPb();
      pbInput.value = "";
      pbInput.focus();
    });
    head.append(avatar(u.avatar, "mm-vs-pic"), text, ...meButton(d), ...followButton(d), clear);
    const stats = el("div", "mm-vs-them");
    const goals = el("div", "surf-goals");
    goals.hidden = true;
    pbGoals = goalsBox(who, goals);
    const close = el("div", "surf-block mm-close");
    close.hidden = true;
    let closeFor = null;
    const shownReq = pbReq;
    pbCtx.onFill = (m) => {
      if (pbGoals?.who.id === u.id) pbGoals.update(m);
      if (closeFor || !m || m.error || m.pending > 0 || pbReq !== shownReq) return;
      closeFor = u.id;
      fetch(`/api/surf?closecalls=1&user=${encodeURIComponent(u.id)}`).then((r) => r.json()).then((d2) => {
        const list = Array.isArray(d2?.maps) ? d2.maps : [];
        if (!list.length || !close.isConnected) return;
        const ol = el("ol", "surf-list");
        const draw = () => ol.replaceChildren(...list.map((r) => closeCallRow(r, who)));
        draw();
        ptsRedraws.set("pbclosecalls", () => close.isConnected && draw());
        close.replaceChildren(el("h3", "surf-sub", "close calls"), el("p", "surf-all-note", "your maps where you're closest to the next group or rank: how much faster you'd need to be and the points it'd give, easiest first"), ol);
        close.hidden = false;
      }).catch(() => {
      });
    };
    const parts = [head, goals, stats, close];
    pbCtx.loadAll = null;
    if (d.momentum && !d.momentum.error) {
      const loadAll2 = allLoader(u);
      pbCtx.loadAll = loadAll2;
      parts.push(el("h3", "surf-sub", "search your maps"), el("p", "surf-all-note", "start typing a map's name (like surr for surf_surreal) and pick it to see your stats, pbs and replays on it"), mapFinder({ load: () => loadAll2().then((m) => m.maps), who, wanted, onSearch: (v) => setPbParams(null, v) }), theirAll(u, who, loadAll2), allBonuses(who, loadAll2));
    }
    parts.splice(1, 0, pbMore(u));
    const ksf = el("div", "surf-block pb-ksf");
    parts.push(ksf);
    pbKsf(ksf, u, pbReq);
    pbShownId = u.id;
    pbPageTitle = { h: d.self ? "my surf stats" : `${u.alias}'s surf stats`, t: `${u.alias} · surf` };
    if (soloTool === "stats") {
      document.querySelector("main .title").textContent = pbPageTitle.h;
      document.title = pbPageTitle.t;
    }
    pbOut.replaceChildren(...parts);
    pbCtx.bonuses = null;
    pbCtx.sort = "top";
    fillThem(stats, d.momentum, u, pbCtx);
    pbGoalsShow();
  }
  const statsPage = (id) => `/surf?stats=${encodeURIComponent(String(id))}&alone`;
  function whoLink(id, name, what = name) {
    if (id == null || !name) return what;
    const a = el("a", "who-link");
    a.append(what);
    a.href = statsPage(id);
    a.title = `${name}'s stats: level, ranks, pbs and every map they've done`;
    return a;
  }
  let pbShownId = null;
  let pbPageTitle = null;
  function pbMore(u) {
    const line = el("p", "surf-all-note pb-more");
    const id = String(u.id);
    const go = (text, title, param, run, tab, input) => {
      if (soloTool) {
        const a = el("a", "more", text);
        a.href = `/surf?${param}=${encodeURIComponent(id)}&alone`;
        a.title = title;
        return a;
      }
      const b = el("button", "more", text);
      b.type = "button";
      b.title = title;
      b.addEventListener("click", () => {
        input.value = id;
        jumpToTool(tab);
        run(id);
      });
      return b;
    };
    line.append("more for you: ", go("[recommend]", `maps ${u.alias} could get a better group on, and maps to play next`, "recommend", (q) => runRec(q), "recommend", recInput), " ", go("[completion]", `how many surf maps, stages and bonuses ${u.alias} has finished, tier by tier`, "completion", (q) => runComp(q), "completion", compInput), " ", go("[in depth]", `every surf map with ${u.alias}'s time, place, stages and bonuses on it`, "in-depth", (q) => runDepth(q), "depth", dpInput), " ", go("[compare with me]", `${u.alias}'s stats next to mine`, "compare", (q) => runCompare(q), "compare", vsInput));
    if (soloTool !== "stats") {
      const page = el("a", "more", "[open as a page ↗]");
      page.href = statsPage(id);
      page.target = "_blank";
      page.rel = "noopener";
      page.title = `${u.alias}'s stats on a page of their own: everything here, with their ksf stats`;
      line.append(" ", page);
    }
    return line;
  }
  function pbKsf(box, u, req) {
    box.append(el("h3", "surf-sub", "ksf"), el("p", "surf-all-note", "looking you up on ksf…"));
    fetch(`/api/surf?ksf=momentum:${encodeURIComponent(u.id)}`).then((r) => r.json()).catch(() => ({ error: "couldn't reach the server" })).then((d) => {
      if (req !== pbReq || !box.isConnected) return;
      if (!d || d.error || d.matches) {
        box.replaceChildren(el("h3", "surf-sub", "ksf"), el("p", "surf-all-note", /hasn't played/.test(d?.error || "") ? "you haven't played on ksf yet" : "couldn't load your ksf stats right now :("));
        return;
      }
      const note = el("p", "surf-all-note");
      note.append(`your ksf stats${d.player?.name ? ` as ${d.player.name}` : ""}`);
      if (d.player?.url) {
        const a = el("a", "", "ksf.surf profile");
        a.href = d.player.url;
        a.target = "_blank";
        a.rel = "noopener noreferrer";
        note.append(" · ", a);
      }
      box.replaceChildren(el("h3", "surf-sub", "ksf"), note, ...ksfStatsParts(d, W({ you: true })));
    });
  }
  const SUGGEST = 8;
  let finderIds = 0;
  function mapFinder({ load, who = null, wanted = "", onSearch = null, placeholder }) {
    const w = W(who);
    const id = `mm-find-${++finderIds}`;
    const wrap = el("div", "mm-find");
    const field = el("div", "mm-find-field");
    const input = el("input", "mm-vs-input mm-find-input");
    input.type = "search";
    input.maxLength = 64;
    input.spellcheck = false;
    input.autocomplete = "off";
    input.placeholder = placeholder || "search a map (e.g. surr)";
    input.setAttribute("aria-label", `search ${w.my} maps`);
    input.setAttribute("role", "combobox");
    input.setAttribute("aria-autocomplete", "list");
    input.setAttribute("aria-expanded", "false");
    input.setAttribute("aria-controls", `${id}-list`);
    const sug = el("ul", "mm-find-sug");
    sug.id = `${id}-list`;
    sug.setAttribute("role", "listbox");
    sug.hidden = true;
    field.append(input, sug);
    const result = el("div", "mm-find-result");
    wrap.append(field, result);
    let maps = null;
    let loading = null;
    const ensure = () => maps ? Promise.resolve(maps) : loading ||= load().then((m) => maps = Array.isArray(m) ? m : []).catch(() => {
      loading = null;
      return null;
    });
    const fits = (k) => k ? fitMaps(maps, k) : maps.slice();
    let items = [];
    let active = -1;
    function hideSug() {
      sug.hidden = true;
      active = -1;
      input.setAttribute("aria-expanded", "false");
      input.removeAttribute("aria-activedescendant");
    }
    function setActive(i) {
      active = i;
      sug.querySelectorAll(".mm-find-opt").forEach((o, j) => o.setAttribute("aria-selected", String(j === i)));
      if (i >= 0) input.setAttribute("aria-activedescendant", `${id}-o${i}`);
      else input.removeAttribute("aria-activedescendant");
    }
    function suggest() {
      const k = mapKey(input.value);
      if (!maps || !k) return hideSug();
      items = fits(k).slice(0, SUGGEST);
      if (!items.length) {
        sug.replaceChildren(el("li", "mm-find-none", `${w.i} haven't completed a map like that`));
      } else {
        sug.replaceChildren(...items.map((r, i) => {
          const o = el("li", "mm-find-opt");
          o.id = `${id}-o${i}`;
          o.setAttribute("role", "option");
          o.setAttribute("aria-selected", "false");
          const side = el("span", "mm-find-meta", [r.tier != null ? `t${r.tier}` : "", r.time].filter(Boolean).join(" · "));
          o.append(nameWithMatch(r.map, k), side);
          o.addEventListener("mousedown", (ev) => {
            ev.preventDefault();
            pick(r);
          });
          return o;
        }));
      }
      sug.hidden = false;
      input.setAttribute("aria-expanded", "true");
      setActive(items.length ? 0 : -1);
    }
    function pick(r) {
      input.value = r.map;
      hideSug();
      onSearch?.(r.map);
      const info = el("div", "mm-find-info");
      const stats = el("div", "mm-times mm-find-box");
      const times = el("div", "mm-times mm-find-box");
      stats.append(el("p", "mm-times-note", "loading…"));
      info.append(times, stats);
      const rowList = el("ol", "surf-list");
      rowList.append(momentumRow(r, who));
      const close = el("button", "more mm-find-close", "[close]");
      close.type = "button";
      close.addEventListener("click", () => {
        result.replaceChildren();
        input.focus();
      });
      result.replaceChildren(rowList, info, close);
      const status = r.status === "beta" ? "beta" : r.status === "unranked" ? "unranked" : "ranked";
      loadRuns(r.mapID, who).then((d) => {
        if (!result.contains(info)) return;
        fillMenu(times, d, r, who);
        fillStats(stats, d, r, status, who);
      }).catch(() => {
        if (result.contains(info)) stats.firstChild.textContent = "couldn't load this map right now :(";
      });
    }
    input.addEventListener("focus", () => {
      if (!maps) {
        input.placeholder = `loading ${w.my} maps…`;
        ensure().then((m) => {
          input.placeholder = m ? placeholder || "search a map (e.g. surr)" : "couldn't load the maps, try again";
          if (m && document.activeElement === input) suggest();
        });
      } else suggest();
    });
    input.addEventListener("input", () => {
      ensure().then(suggest);
      onSearch?.(input.value.trim());
    });
    input.addEventListener("blur", () => setTimeout(hideSug, 100));
    input.addEventListener("keydown", (ev) => {
      if (ev.key === "Escape") {
        if (!sug.hidden) {
          ev.preventDefault();
          ev.stopPropagation();
          hideSug();
        }
        return;
      }
      if (ev.key === "ArrowDown" || ev.key === "ArrowUp") {
        if (sug.hidden) suggest();
        if (!items.length) return;
        ev.preventDefault();
        const n = items.length;
        setActive(ev.key === "ArrowDown" ? (active + 1) % n : (active - 1 + n) % n);
        return;
      }
      if (ev.key === "Enter" || ev.key === "Tab" && !sug.hidden && active >= 0 && input.value) {
        ev.preventDefault();
        if (!sug.hidden && items[active]) return pick(items[active]);
        const k = mapKey(input.value);
        const first = maps && k ? fits(k)[0] : null;
        if (first) pick(first);
      }
    });
    input.value = wanted || "";
    if (mapKey(wanted)) {
      ensure().then(() => {
        const k = mapKey(wanted);
        const hits = maps ? fits(k) : [];
        if (hits.length && (hits.length === 1 || [mapKey(hits[0].map), mapNames.otherName(mapKey(hits[0].map))].includes(k))) {
          pick(hits[0]);
          requestAnimationFrame(() => wrap.scrollIntoView({ block: "start" }));
        }
      });
    }
    return wrap;
  }
  const myFind = $("mm-find");
  if (myFind) myFind.append(mapFinder({ load: () => loadAll().then((d) => {
    if (!d?.momentum?.maps) throw new Error("no maps");
    return d.momentum.maps;
  }) }));
  const rfForm = $("rf-form");
  const rfMap = $("rf-map");
  const rfWho = $("rf-who");
  const rfOut = $("rf-out");
  const rfSug = $("rf-map-list");
  const rf = { map: "", player: "", track: "main", page: 1, req: 0 };
  let rfMaps = null;
  let rfMapsP = null;
  const rfLoadMaps = () => rfMaps ? Promise.resolve(rfMaps) : rfMapsP ||= fetch("/api/surf?boards=1").then((r) => r.json()).then((d) => {
    if (!Array.isArray(d?.maps)) throw new Error(d?.error || "no maps");
    return rfMaps = d.maps;
  }).catch(() => {
    rfMapsP = null;
    return null;
  });
  function rfSetParams() {
    try {
      const u = new URL(location.href);
      for (const k of ["replay-finder", "player", "track", "page"]) u.searchParams.delete(k);
      if (rf.map) {
        u.searchParams.set("replay-finder", rf.map);
        if (rf.player) u.searchParams.set("player", rf.player);
        if (rf.track !== "main") u.searchParams.set("track", rf.track);
        if (rf.page > 1 && !rf.player) u.searchParams.set("page", String(rf.page));
      }
      history.replaceState(history.state, "", u.pathname + u.search.replace(/=(?=&|$)/g, "") + u.hash);
    } catch {
    }
  }
  const rfLink = () => {
    if (!rf.map) return `${location.origin}/surf?replay-finder`;
    const q = new URLSearchParams({ "replay-finder": rf.map });
    if (rf.player) q.set("player", rf.player);
    if (rf.track !== "main") q.set("track", rf.track);
    if (rf.page > 1 && !rf.player) q.set("page", String(rf.page));
    return `${location.origin}/surf?${q}`;
  };
  let rfItems = [];
  let rfActive = -1;
  function rfHideSug() {
    rfSug.hidden = true;
    rfActive = -1;
    rfMap.setAttribute("aria-expanded", "false");
    rfMap.removeAttribute("aria-activedescendant");
  }
  function rfSetActive(i) {
    rfActive = i;
    rfSug.querySelectorAll(".mm-find-opt").forEach((o, j) => o.setAttribute("aria-selected", String(j === i)));
    if (i >= 0) rfMap.setAttribute("aria-activedescendant", `rf-o${i}`);
    else rfMap.removeAttribute("aria-activedescendant");
  }
  const rfFits = (k) => fitMaps(rfMaps || [], k);
  function rfSuggest() {
    const k = mapKey(rfMap.value);
    if (!rfMaps || !k || document.activeElement !== rfMap) return rfHideSug();
    rfItems = rfFits(k).slice(0, SUGGEST);
    if (!rfItems.length) {
      rfSug.replaceChildren(el("li", "mm-find-none", "no surf map on momentum like that (press find to try it anyway)"));
    } else {
      rfSug.replaceChildren(...rfItems.map((r, i) => {
        const o = el("li", "mm-find-opt");
        o.id = `rf-o${i}`;
        o.setAttribute("role", "option");
        o.setAttribute("aria-selected", "false");
        o.append(nameWithMatch(r.map, k));
        o.addEventListener("mousedown", (ev) => {
          ev.preventDefault();
          rfPick(r.map);
        });
        return o;
      }));
    }
    rfSug.hidden = false;
    rfMap.setAttribute("aria-expanded", "true");
    rfSetActive(rfItems.length ? 0 : -1);
  }
  function rfPick(map) {
    rfMap.value = map;
    rfHideSug();
    rfRun({ map, player: rfWho.value.trim(), track: "main", page: 1 });
  }
  rfMap.addEventListener("focus", () => {
    if (rfMaps) return rfSuggest();
    rfMap.placeholder = "loading the maps…";
    rfLoadMaps().then(() => {
      rfMap.placeholder = "map (e.g. surf_ethereal)";
      rfSuggest();
    });
  });
  rfMap.addEventListener("input", () => rfLoadMaps().then(rfSuggest));
  rfMap.addEventListener("blur", () => setTimeout(rfHideSug, 100));
  rfMap.addEventListener("keydown", (ev) => {
    if (ev.key === "Escape" && !rfSug.hidden) {
      ev.preventDefault();
      ev.stopPropagation();
      return rfHideSug();
    }
    if ((ev.key === "ArrowDown" || ev.key === "ArrowUp") && rfItems.length) {
      if (rfSug.hidden) return rfSuggest();
      ev.preventDefault();
      const n = rfItems.length;
      rfSetActive(ev.key === "ArrowDown" ? (rfActive + 1) % n : (rfActive - 1 + n) % n);
      return;
    }
    if ((ev.key === "Enter" || ev.key === "Tab") && !rfSug.hidden && rfItems[rfActive] && mapKey(rfMap.value)) {
      rfMap.value = rfItems[rfActive].map;
      rfHideSug();
      if (ev.key === "Enter") {
        ev.preventDefault();
        rfRun({ map: rfMap.value, player: rfWho.value.trim(), track: "main", page: 1 });
      }
    }
  });
  rfForm.addEventListener("submit", (ev) => {
    ev.preventDefault();
    const map = rfMap.value.trim();
    if (!map) return rfMap.focus();
    rfHideSug();
    const k = mapKey(map);
    const fit = rfFits(k)[0]?.map || mapNames.typedName(map);
    rfMap.value = fit;
    rfRun({ map: fit, player: rfWho.value.trim(), track: fit === rf.map ? rf.track : "main", page: 1 });
  });
  const trackName = (t) => t.kind === "main" ? "main" : `${t.kind} ${t.num}`;
  async function rfRun({ map, player = "", track: trk = "main", page = 1 }) {
    Object.assign(rf, { map, player, track: trk, page });
    const req = ++rf.req;
    rfSetParams();
    rfOut.hidden = false;
    rfOut.setAttribute("aria-busy", "true");
    const loading = rfOut.querySelector(".rf-status");
    if (loading) loading.textContent = "loading…";
    else rfOut.replaceChildren(el("p", "surf-all-note rf-status", player ? `looking for ${player}'s run…` : "loading the leaderboard…"));
    const q = new URLSearchParams({ board: map, track: trk, page: String(page) });
    if (player) q.set("find", player);
    let d;
    try {
      d = await fetch(`/api/surf?${q}`).then((r) => r.json());
    } catch {
      d = { error: "couldn't reach the server, try again" };
    }
    if (req !== rf.req) return;
    rfOut.removeAttribute("aria-busy");
    if (!d || d.error) {
      const busy = /\b429\b/.test(d?.error || "");
      rfOut.replaceChildren(el("p", "surf-error", busy ? "momentum mod is busy right now :( try again in a minute" : `couldn't load that :( ${d?.error || ""}`));
      return;
    }
    track("replay finder", d.map);
    rf.map = d.map;
    rf.track = d.track;
    if (document.activeElement !== rfMap || mapKey(rfMap.value) === mapKey(map)) rfMap.value = d.map;
    rfSetParams();
    rfRender(d);
  }
  function rfRender(d) {
    const here = d.tracks.find((t) => t.track === d.track) || { kind: "main", num: 1 };
    const head = el("div", "rf-head");
    const pic = el("img", "rf-pic");
    pic.alt = "";
    pic.loading = "lazy";
    pic.referrerPolicy = "no-referrer";
    pic.onerror = () => pic.remove();
    if (d.image) pic.src = d.image;
    const text = el("div", "rf-head-text");
    const name = el("a", "mm-vs-name", d.map);
    name.href = `https://dashboard.momentum-mod.org/maps/${encodeURIComponent(d.map)}`;
    name.target = "_blank";
    name.rel = "noopener noreferrer";
    name.title = "the map on momentum mod";
    const sub = [d.tier != null ? `t${d.tier}` : null, d.beta ? "beta" : null, d.total != null ? `${fmt(d.total)} ${d.total === 1 ? "run" : "runs"}` : null];
    const subLine = el("span", "mm-vs-sub", sub.filter(Boolean).join(" · "));
    if (/^[\w.-]{1,64}$/.test(d.map || "")) subLine.append(subLine.textContent ? " · " : "", mapPageLink(d.map));
    if (here.kind === "main") {
      const ksf = el("a", "", "▶ ksf's top 10");
      ksf.href = `/replay/ksf/${encodeURIComponent(d.map)}`;
      ksf.title = "watch the fastest run on ksf, then the others in its top 10";
      ksf.addEventListener("click", (ev) => {
        if (ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.button) return;
        ev.preventDefault();
        openKsf(d.map, "", ksf);
      });
      subLine.append(" · ", ksf);
    }
    text.append(name, subLine);
    head.append(...d.image ? [pic] : [], text);
    if (d.tracks.length > 1) {
      const sel = el("select", "rf-track");
      sel.setAttribute("aria-label", "track");
      for (const t of d.tracks) {
        const o = el("option", "", `${trackName(t)} (${fmt(t.total)})`);
        o.value = t.track;
        o.selected = t.track === d.track;
        sel.append(o);
      }
      sel.addEventListener("change", () => rfRun({ map: d.map, player: rf.player, track: sel.value, page: 1 }));
      head.append(sel);
    }
    const parts = [head];
    if (d.find) {
      const who = (d.players || []).map((u) => u.alias).filter(Boolean);
      const what = here.kind === "main" ? d.map : `${trackName(here)} of ${d.map}`;
      if (!d.entries.length) {
        const none = who.length === 1 ? `${who[0]} hasn't finished ${what}` : `no one called ${d.find} has finished ${what}`;
        parts.push(el("p", "surf-all-note rf-status", `${none} (or their run isn't on momentum's leaderboard)`));
      } else {
        parts.push(el("p", "surf-all-note rf-status", d.entries.length > 1 ? `${d.entries.length} players called ${d.find} have a run here: press one to watch it` : "press it to watch the run"));
      }
    } else {
      parts.push(el("p", "surf-all-note rf-status", d.entries.length ? "press a run to watch it" : "no runs on this track yet"));
    }
    const list = el("ol", "rf-board");
    const board = [];
    for (const e of d.entries) list.append(rfRow(e, d, here, board));
    if (d.entries.length) parts.push(list);
    if (d.find) {
      const all = el("button", "more rf-all", "[show the whole leaderboard]");
      all.type = "button";
      all.addEventListener("click", () => {
        rfWho.value = "";
        rfRun({ map: d.map, player: "", track: d.track, page: 1 });
      });
      parts.push(all);
    } else if (d.pages > 1) parts.push(rfPager(d));
    rfOut.replaceChildren(...parts);
  }
  function rfRow(e, d, here, board = null) {
    const li = el("li", "rf-run");
    if (e.rank === 1) li.classList.add("wr");
    if (e.rank === 10) li.classList.add("top10");
    const b = el("button", "rf-play");
    b.type = "button";
    const pic = e.user.avatar ? avatar(e.user.avatar, "rf-avatar") : el("span", "rf-avatar");
    const shown2 = [e.rank != null ? String(e.rank) : "–", e.user.alias, e.rank === 1 ? "wr" : e.gap || "", e.time || "–"];
    b.append(el("span", "rf-rank", shown2[0]), " ", pic, el("span", "rf-name", shown2[1]), " ", el("span", "rf-gap", shown2[2]), " ", el("span", "rf-time", shown2[3]));
    if (e.date) b.title = `set ${shortDate(e.date)}`;
    const trackKey = d.track === "main" ? "" : d.track;
    const isWr = e.rank === 1;
    const label = here.kind === "main" ? isWr ? `world record by ${e.user.alias}` : `${e.user.alias}'s pb` : isWr ? `${trackName(here)} wr by ${e.user.alias}` : `${e.user.alias}'s ${trackName(here)} pb`;
    const share = isWr ? shareLink(d.map, trackKey ? `${trackKey}_wr` : "wr") : shareLink(d.map, trackKey, e.user.id);
    const view = { map: d.map, title: `${label} · ${e.time}`, wr: !isWr ? d.wr?.replay || null : null, share, user: e.user };
    const what = here.kind === "main" ? isWr ? "the world record" : "this pb" : isWr ? `the ${trackName(here)} wr` : `this ${trackName(here)} pb`;
    b.setAttribute("aria-label", `${shown2.filter(Boolean).join(" ")}: watch ${what}`);
    if (e.replay && replayHash(e.replay)) {
      b.addEventListener("click", () => openReplay(e.replay, view, b));
      if (board) {
        view.board = { list: board, i: board.length };
        board.push({ rank: e.rank, alias: e.user.alias, open: () => openReplay(e.replay, view, b) });
      }
    } else {
      b.addEventListener("click", () => openShared(share));
    }
    li.append(b);
    if (e.replay) {
      const a = el("a", "rf-file", "↓");
      a.href = e.replay;
      a.target = "_blank";
      a.rel = "noopener noreferrer";
      a.download = "";
      a.title = "download this run's replay file (watch it in game)";
      a.setAttribute("aria-label", `download ${label}'s replay file`);
      li.append(a);
    }
    return li;
  }
  function rfPager(d) {
    const nav = el("div", "rf-pager");
    nav.setAttribute("role", "navigation");
    nav.setAttribute("aria-label", "leaderboard pages");
    const go = (p) => {
      p = Math.min(d.pages, Math.max(1, Math.floor(p) || 1));
      if (p !== d.page) rfRun({ map: d.map, player: "", track: d.track, page: p });
    };
    const btn = (text, label, to, off) => {
      const b = el("button", "rf-page-btn", text);
      b.type = "button";
      b.setAttribute("aria-label", label);
      b.disabled = off;
      b.addEventListener("click", () => go(to));
      return b;
    };
    const input = el("input", "rf-page");
    input.type = "number";
    input.min = "1";
    input.max = String(d.pages);
    input.value = String(d.page);
    input.setAttribute("aria-label", `page (1 to ${d.pages})`);
    input.addEventListener("change", () => go(Number(input.value)));
    input.addEventListener("keydown", (ev) => {
      if (ev.key === "Enter") {
        ev.preventDefault();
        go(Number(input.value));
      }
    });
    nav.append(btn("«", "first page", 1, d.page <= 1), btn("‹", "previous page", d.page - 1, d.page <= 1), input, el("span", "rf-pages", `/ ${fmt(d.pages)}`), btn("›", "next page", d.page + 1, d.page >= d.pages), btn("»", "last page", d.pages, d.page >= d.pages));
    return nav;
  }
  let jumpToReplays = false;
  try {
    const params = new URL(location.href).searchParams;
    jumpToReplays = params.has("replay-finder") || location.hash === "#replay-finder";
    const map = (params.get("replay-finder") || "").trim();
    if (map) {
      rfMap.value = map;
      rfWho.value = (params.get("player") || "").trim();
      rfRun({ map, player: rfWho.value, track: /^(main|[sb][1-9]\d?)$/i.test(params.get("track") || "") ? params.get("track").toLowerCase() : "main", page: Number(params.get("page")) || 1 });
    }
  } catch {
  }
  const recOut = $("mm-rec-out");
  const recInput = $("mm-rec-input");
  let recReq = 0;
  let recTimer = null;
  let recWho = "";
  const recPick = { improve: "easy", next: "level", more: false, mm: "climb", cut: 1, mmMore: false };
  let recClimb = null;
  let recMmRedraw = null;
  function setRecParam(q) {
    try {
      const u = new URL(location.href);
      u.searchParams.set("recommend", q || "");
      history.replaceState(history.state, "", u.pathname + u.search.replace(/=(?=&|$)/g, "") + u.hash);
    } catch {
    }
  }
  function clearRec() {
    recReq++;
    recWho = "";
    clearTimeout(recTimer);
    recOut.hidden = true;
    recOut.replaceChildren();
    setRecParam("");
  }
  async function runRec(q, { step = false } = {}) {
    q = String(q || "").trim().slice(0, 200);
    const req = step ? recReq : ++recReq;
    clearTimeout(recTimer);
    if (!step) {
      recWho = "";
      recAsked = true;
      recOut.hidden = false;
      recOut.replaceChildren(el("p", "surf-all-note", `looking at ${q ? "your" : "my"} maps… (the first look can take up to half a minute)`));
      setRecParam(q);
    }
    let d;
    try {
      d = await fetch(`/api/surf?recommend=${encodeURIComponent(q)}${step ? `&step=1&t=${Math.floor(Date.now() / FILL_MS)}` : ""}`).then((r) => r.json());
    } catch {
      d = { error: "couldn't reach the server, try again" };
    }
    if (req !== recReq) return;
    if (!d || d.error) {
      if (step) return void (recTimer = setTimeout(() => runRec(q, { step: true }), FILL_MS));
      const busy = /\b429\b/.test(d?.error || "");
      recOut.replaceChildren(el("p", "surf-error", busy ? "momentum mod is busy right now :( try again in a minute" : `couldn't find you :( ${d?.error || ""}`));
      return;
    }
    if (d.matches) return renderMatches(d.matches, recOut, (id) => runRec(id), d.total);
    if (!step) track("recommend", d.user?.alias || q || "mine");
    recWho = String(d.user.id);
    renderRec(d);
    if (d.pending > 0) {
      const next = () => {
        if (req !== recReq) return;
        if (document.hidden) return void (recTimer = setTimeout(next, FILL_MS));
        runRec(recWho, { step: true });
      };
      recTimer = setTimeout(next, FILL_MS);
    }
  }
  function openInFinder(map, player = "", track2 = "main") {
    rfMap.value = map;
    rfWho.value = player;
    if (soloTool) location.href = `/surf/replays/${encodeURIComponent(map)}${player ? `/${encodeURIComponent(player)}` : ""}?alone${track2 !== "main" ? `&track=${track2}` : ""}`;
    else {
      jumpToTool("replays");
      rfRun({ map, player, track: track2 });
    }
  }
  const secs = (s) => {
    const c = Math.round(s * 100);
    return c >= 6e3 ? `${Math.floor(c / 6e3)}:${String(Math.floor(c % 6e3 / 100)).padStart(2, "0")}.${String(c % 100).padStart(2, "0")}` : `${s < 10 ? s.toFixed(3) : (c / 100).toFixed(2)} s`;
  };
  function rowButton(text, title, onClick) {
    const b = el("button", "more rec-act", text);
    b.type = "button";
    b.title = title;
    b.addEventListener("click", (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      onClick();
    });
    return b;
  }
  function rowLink(text, title, href) {
    const a = el("a", "more rec-act", text);
    a.href = href;
    a.title = title;
    a.addEventListener("click", (ev) => ev.stopPropagation());
    return a;
  }
  function recImproveRow(r, who) {
    const whose = !who ? "my" : who.you ? "your" : "their";
    const middle = [el("span", "surf-map", r.map)];
    if (r.tier != null) middle.push(chip(`t${r.tier}`, "dim"));
    const now = groupChip(r.rank <= 10 ? `rank ${r.rank}` : r.group);
    now.title = `now: rank ${fmt(r.rank)} of ${fmt(r.total)} (${r.time})${r.groupRange ? ` · ${groupTitle(r.group, r.groupRange)}` : ""}`;
    const to = groupChip(r.target.label);
    to.title = `rank ${fmt(r.target.rank)}${r.target.time ? `: ${r.target.time}${r.target.by ? ` by ${r.target.by}` : ""}` : ""}`;
    middle.push(now, el("span", "rec-arrow", "→"), to);
    if (r.gap != null) {
      const g = chip(r.tied ? `tied: ${secs(r.gap)} to pass` : `${secs(r.gap)} faster`, "rec-gap");
      g.title = `beat ${r.target.time} (rank ${fmt(r.target.rank)}${r.target.by ? `, ${r.target.by}` : ""}): ${secs(r.gap)} faster than ${whose} pb of ${r.time}${r.tied ? TIE_NOTE : ""}`;
      middle.push(g);
    }
    const gain = byVal(r, "gain");
    if (gain != null) {
      const p = chip(gain ? `+${points(gain)}` : "+<1 point", "mm-pts");
      p.title = `${gain ? "points" : "less than a point"} this would add, in ${inSys()}`;
      middle.push(p);
    }
    const li = row({ href: r.url, image: r.image, map: r.map, middle, date: "" });
    const acts = li.querySelector(".surf-date");
    acts.classList.add("rec-acts");
    if (r.target.byID != null) {
      acts.append(rowButton(`watch #${r.target.rank}`, `watch the rank ${r.target.rank} run in the replay finder`, () => openInFinder(r.map, String(r.target.byID))));
      const ref = `/replay/${encodeURIComponent(r.map)}?user=${encodeURIComponent(r.target.byID)}`;
      acts.append(rowLink("analyze", `see where ${whose} pb loses time against the rank ${r.target.rank} run (replay analyzer)`, `/replayanalyzer/${encodeURIComponent(r.map)}?${who ? `user=${encodeURIComponent(who.id)}&` : ""}ref=${encodeURIComponent(ref)}`));
    }
    return li;
  }
  function recNextRow(r, who) {
    const middle = [el("span", "surf-map", r.map), chip(`t${r.tier}`, "dim")];
    if (r.finishers != null) {
      const f = chip(`${fmt(r.finishers)} finished`, "dim");
      f.title = `${fmt(r.finishers)} players have finished it`;
      middle.push(f);
    }
    if (r.likely?.group) {
      const g = groupChip(r.likely.group);
      g.textContent = `likely ${r.likely.group}`;
      g.title = `going by how ${who.you ? "you" : "they"} usually place on t${r.tier} maps (around top ${r.likely.top}%)`;
      middle.push(g);
    }
    const total = byVal(r, "points");
    if (total != null) {
      const p = chip(`≈ +${fmt(total)} points`, "mm-pts");
      const finish = byVal(r, "finish") || 0;
      const place = byVal(r.likely, "points") || 0;
      p.title = `${finish ? `${fmt(finish)} for finishing it + about ` : "about "}${fmt(place)} for ${r.likely?.group || "the group"} (in ${inSys()})`;
      middle.push(p);
    }
    const li = row({ href: r.url, image: r.image, map: r.map, middle, date: "" });
    const acts = li.querySelector(".surf-date");
    acts.classList.add("rec-acts");
    acts.append(rowLink("watch wr", `watch the world record on ${r.map}`, `/replay/${encodeURIComponent(r.map)}_wr`), rowButton("runs", `see ${r.map}'s leaderboard in the replay finder`, () => openInFinder(r.map)));
    return li;
  }
  const mmSys = () => ptsSys === "mm2" ? "mm2" : "mm";
  const mmName = () => PTS_SYSTEMS[mmSys()].name;
  function recClimbRow(r, st, who) {
    const whose = who.you ? "your" : "their";
    const middle = [el("span", "surf-map", r.map)];
    if (r.tier != null) middle.push(chip(`t${r.tier}`, "dim"));
    if (r.status) middle.push(chip(r.status, "dim"));
    const now = chip(`rank ${fmt(r.rank)}`);
    now.append(el("span", "surf-chip-of", ` /${fmt(r.total)}`));
    now.title = `now: rank ${fmt(r.rank)} of ${fmt(r.total)} (${r.time}), ${points(r.points)} in ${mmName()}`;
    const to = chip(st.rank === 1 ? "wr" : `rank ${fmt(st.rank)}${st.more ? "+" : ""}`, "rec-gap");
    to.title = `rank ${fmt(st.rank)}: ${st.time}${st.by ? ` by ${st.by}` : ""}${st.more ? ` (and maybe higher: only the ${fmt(r.rank - st.rank)} runs above ${whose} pb were looked at)` : ""}`;
    const g = chip(`${secs(st.gap)} faster`, "rec-gap");
    g.title = `beat ${st.time} (rank ${fmt(st.rank)}${st.by ? `, ${st.by}` : ""}): ${secs(st.gap)} faster than ${whose} pb of ${r.time}, ${st.cut}% of it or less`;
    const p = chip(`+${points(st.gain)}${st.more ? "+" : ""}`, "mm-pts");
    p.title = `${mmName()} points this would add: ${fmt(r.points)} → ${fmt(r.points + st.gain)}`;
    middle.push(now, el("span", "rec-arrow", "→"), to, g, p);
    const li = row({ href: r.url, image: r.image, map: r.map, middle, date: "" });
    const acts = li.querySelector(".surf-date");
    acts.classList.add("rec-acts");
    if (st.byID != null) {
      acts.append(rowButton(`watch #${st.rank}`, `watch the rank ${st.rank} run in the replay finder`, () => openInFinder(r.map, String(st.byID))));
      const ref = `/replay/${encodeURIComponent(r.map)}?user=${encodeURIComponent(st.byID)}`;
      acts.append(rowLink("analyze", `see where ${whose} pb loses time against the rank ${st.rank} run (replay analyzer)`, `/replayanalyzer/${encodeURIComponent(r.map)}?user=${encodeURIComponent(who.id)}&ref=${encodeURIComponent(ref)}`));
    }
    return li;
  }
  function recMmNewRow(r, who) {
    const middle = [el("span", "surf-map", r.map), chip(`t${r.tier}`, "dim")];
    if (r.status === "beta") {
      const b = chip("beta", "dim");
      b.title = "in public testing: its tier is what its maker suggested, and it could still change or be reset";
      middle.push(b);
    }
    if (r.finishers != null) {
      const f = chip(`${fmt(r.finishers)} finished`, "dim");
      f.title = `${fmt(r.finishers)} players have finished it: ${mmSys() === "mm2" ? "the more, the more the map is worth" : "the fewer, the more points each place is worth"}`;
      middle.push(f);
    }
    if (r.likely?.rank) {
      const c = chip(`likely rank ${fmt(r.likely.rank)}`);
      c.title = `going by how ${who.you ? "you" : "they"} usually place on t${r.tier} maps (around top ${r.likely.top}%)${r.likely.group ? `: ${r.likely.group}` : ""}`;
      middle.push(c);
    }
    const p = chip(`≈ +${points(r.pointsBy?.[mmSys()] ?? 0)}`, "mm-pts");
    p.title = `about this many ${mmName()} points for finishing it there (more if you place better)`;
    middle.push(p);
    const li = row({ href: r.url, image: r.image, map: r.map, middle, date: "" });
    const acts = li.querySelector(".surf-date");
    acts.classList.add("rec-acts");
    acts.append(rowLink("watch wr", `watch the world record on ${r.map}`, `/replay/${encodeURIComponent(r.map)}_wr`), rowButton("runs", `see ${r.map}'s leaderboard in the replay finder`, () => openInFinder(r.map)));
    return li;
  }
  function recMmPart(d, who) {
    const s = d.skill || {};
    const lv = s.level || 1;
    const up = s.strong ? 2 : 1;
    const MM_SHOWN = 8;
    const note = el("p", "surf-all-note");
    const list = el("ol", "surf-list");
    const sum = el("p", "surf-all-note rec-mm-sum");
    const more = el("button", "more rec-more");
    more.type = "button";
    more.addEventListener("click", () => (recPick.mmMore = !recPick.mmMore, draw()));
    const picks = el("div", "rec-mm-picks");
    const sys = mmSys();
    const v2 = sys === "mm2";
    const fresh = (v2 ? d.mm2New : d.mmNew) || { level: [], harder: [], beta: [] };
    const pick = () => recPick.mm === "beta" && !fresh.beta?.length ? "climb" : recPick.mm;
    const show = (rows, total, what) => {
      const shown2 = recPick.mmMore ? rows : rows.slice(0, MM_SHOWN);
      list.replaceChildren(...shown2);
      more.hidden = rows.length <= MM_SHOWN;
      more.textContent = recPick.mmMore ? "[show fewer]" : `[show ${rows.length - MM_SHOWN} more]`;
      sum.hidden = !rows.length || !what;
      sum.textContent = rows.length ? `${what} ${fmt(rows.length)}: about +${points(total)}` : "";
    };
    const tabs = recSorts("more momentum points from", [["climb", "climb on maps you've finished", "your maps where a bit more speed climbs the most places"], ["level", `new maps (${tierSpan(1, lv)})`, "maps you haven't finished at your level, the most points first"], ...fresh.harder?.length ? [["harder", `new maps, a step up (${tierSpan(lv + 1, lv + up)})`, "a bit harder than you usually play, the most points first"]] : [], ...fresh.beta?.length ? [["beta", `beta maps (${tierSpan(1, lv + up)})`, "maps still in public testing that you haven't finished: few players have, so they're worth the most points"]] : []], pick(), (k) => (recPick.mm = k, recPick.mmMore = false, draw()));
    const cuts = el("div");
    const draw = () => {
      if (pick() !== "climb") {
        cuts.replaceChildren();
        const rows2 = fresh[pick()] || [];
        note.textContent = pick() === "beta" ? "beta maps (still in public testing) you haven't finished, by the momentum v1 points you'd likely get. hardly anyone has finished most of them yet, so even a middling run is often worth 1,000+. their tiers are what their makers suggested" : v2 ? "maps you haven't finished, by the momentum v2 points you'd likely get. a harder map is worth more (each tier about 29% more than the one before), and so is one more players have finished" : "maps you haven't finished, by the momentum v1 points you'd likely get. the fewer players have finished a map, the more each place is worth: a map 50 players finished gives about 1,000 for a middling run, one 4,000 finished about 25";
        show(rows2.length ? rows2.map((r) => recMmNewRow(r, who)) : [el("li", "surf-none", "you've finished all of these :o")], rows2.reduce((t, r) => t + (r.pointsBy?.[sys] || 0), 0), rows2.length ? "finishing all" : "");
        return;
      }
      const c = recClimb?.who === who.id && recClimb.sys === sys ? recClimb : null;
      const cutList = c?.d?.cuts || [0.5, 1, 2, 5];
      if (!cutList.includes(recPick.cut)) recPick.cut = 1;
      cuts.replaceChildren(recSorts("how much faster than your pb", cutList.map((x) => [x, `${x}% faster`, `cut up to ${x}% off your pb (${x}% of a 1:00 run is ${secs(60 * x / 100)})`]), recPick.cut, (k) => (recPick.cut = k, draw())));
      note.textContent = v2 ? `momentum v2 gives points for every place you climb, the most near the top, and more on harder maps and ones many have finished. these are your maps where cutting ${recPick.cut}% off your pb climbs the most points` : `momentum v1 gives points for every place you climb, not only for a better group (about 50,000 ÷ (rank + 49), plus extra for the top 10 and its 4 xp groups). these are your maps where cutting ${recPick.cut}% off your pb climbs the most points`;
      if (d.pending > 0) return show([el("li", "surf-none", "waiting for your ranks to fill in first…")], 0, "");
      if (!c?.d) return show([el("li", "surf-none", "looking at the runs above yours… (can take half a minute)")], 0, "");
      if (c.d.error) return show([el("li", "surf-error", /\b429\b/.test(c.d.error) ? "momentum mod is busy right now :( try again in a minute" : `couldn't look :( ${c.d.error}`)], 0, "");
      const i = cutList.indexOf(recPick.cut);
      const rows = (c.d.climb || []).map((r) => ({ r, st: r.steps?.[i] })).filter((x) => x.st && x.st.gain > 0).sort((a, b) => b.st.gain - a.st.gain || a.st.gap - b.st.gap);
      show(rows.length ? rows.map((x) => recClimbRow(x.r, x.st, who)) : [el("li", "surf-none", `cutting ${recPick.cut}% doesn't climb a place anywhere yet: try more`)], rows.reduce((t, x) => t + x.st.gain, 0), rows.length ? "doing all" : "");
    };
    draw();
    recMmRedraw = () => list.isConnected && draw();
    if (!(d.pending > 0) && (recClimb?.who !== who.id || recClimb.sys !== sys || recClimb.d?.error)) {
      const asked = who.id;
      recClimb = { who: asked, sys, d: null };
      fetch(`/api/surf?recommend=${encodeURIComponent(asked)}&mm=${v2 ? 2 : 1}`).then((r) => r.json()).catch(() => ({ error: "couldn't reach the server, try again" })).then((res) => {
        if (recClimb?.who !== asked || recClimb.sys !== sys) return;
        recClimb = { who: asked, sys, d: res && typeof res === "object" ? res : { error: "no answer" } };
        recMmRedraw?.();
      });
    }
    picks.append(tabs, cuts);
    return [el("h3", "surf-sub", "more momentum points"), note, picks, list, more, sum];
  }
  function recSorts(label, options, current, onPick) {
    const box = el("div", "surf-sort");
    box.setAttribute("role", "group");
    box.setAttribute("aria-label", label);
    for (const [k, text, title] of options) {
      const b = el("button", "more", text);
      b.type = "button";
      b.title = title;
      b.setAttribute("aria-pressed", String(k === current));
      b.addEventListener("click", () => {
        box.querySelectorAll("button").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
        onPick(k);
      });
      box.append(b);
    }
    return box;
  }
  const tierSpan = (a, b) => a === b ? `t${a}` : `t${a}-t${b}`;
  function renderRec(d) {
    const u = d.user;
    const who = { id: u.id, alias: u.alias, you: true };
    const s = d.skill || {};
    const head = el("div", "mm-vs-who");
    const name = el(u.url ? "a" : "span", "mm-vs-name", u.alias);
    if (u.url) {
      name.href = u.url;
      name.target = "_blank";
      name.rel = "noopener noreferrer";
      name.title = "your momentum mod profile";
    }
    const text = el("div", "mm-vs-who-text");
    text.append(name, el("span", "mm-vs-sub", [d.self ? "that's me :3" : "recommendations for you", u.country?.toLowerCase()].filter(Boolean).join(" · ")));
    const clear = el("button", "more", "[clear]");
    clear.type = "button";
    clear.addEventListener("click", () => {
      clearRec();
      recInput.value = "";
      recInput.focus();
    });
    head.append(avatar(u.avatar, "mm-vs-pic"), text, ...meButton(d), clear);
    const level = s.level;
    const about = !level ? "you haven't finished a ranked surf map on momentum yet, so these start with the easy, popular ones" : `you've finished ${fmt(s.completed)} surf maps, a fair few of them up to t${level}${s.hardest > level ? ` (hardest: t${s.hardest})` : ""}` + (s.form != null ? `, usually around top ${s.form}% on t${Math.max(1, level - 1)}+ maps` : "") + (s.strong ? `. that's strong, so "a step up" goes two tiers higher` : "");
    const ptsLine = el("div", "rec-pts");
    const drawPtsLine = () => ptsLine.replaceChildren(ptsPicker("recommend"));
    drawPtsLine();
    const parts = [head, el("p", "surf-all-note rec-about", about), ptsLine];
    let mmPart = recMmPart(d, who), mmFor = mmSys();
    parts.push(...mmPart);
    const drawMm = () => {
      if (mmFor === mmSys()) return;
      mmFor = mmSys();
      const was = mmPart;
      mmPart = recMmPart(d, who);
      was[0].before(...mmPart);
      was.forEach((x) => x.remove());
    };
    const imp = d.improve || [];
    const impList = el("ol", "surf-list");
    const impNote = el("p", "surf-all-note");
    const IMP_SHOWN = 8;
    const effort = (r) => r.effort ?? Infinity;
    const impMore = el("button", "more rec-more");
    impMore.type = "button";
    impMore.addEventListener("click", () => {
      recPick.more = !recPick.more;
      drawImp();
    });
    const drawImp = () => {
      const by = recPick.improve;
      const list = by === "points" ? [...imp].sort((a, b) => (byVal(b, "gain") ?? -1) - (byVal(a, "gain") ?? -1) || effort(a) - effort(b)) : by === "group" ? [...imp].sort((a, b) => groupLevel(a.target.label) - groupLevel(b.target.label) || effort(a) - effort(b)) : [...imp].sort((a, b) => effort(a) - effort(b));
      impNote.textContent = (by === "points" ? `the most points you could get from moving up one place (in ${PTS_SYSTEMS[ptsSys].name})` : by === "group" ? "the best group (or rank) you could move up to first, easiest first in each" : "where you're closest to the next group or rank: the least time to cut for how good the runs around yours are (a hundredth in g2 is harder than in g6)") + (d.pending > 0 ? `. from ${fmt(d.ranked)} of ${fmt(d.of)} maps ranked so far, ${d.ranked < d.of ? "the rest are being filled in" : "still checking the last ones"} (keep this open)…` : d.ranked ? `, out of the ${fmt(d.ranked)} maps you've finished` : "");
      const shown2 = recPick.more ? list : list.slice(0, IMP_SHOWN);
      impList.replaceChildren(...list.length ? shown2.map((r) => recImproveRow(r, who)) : [el("li", "surf-none", d.pending > 0 ? "nothing yet, still filling in your ranks…" : "nothing to move up on yet")]);
      impMore.hidden = list.length <= IMP_SHOWN;
      impMore.textContent = recPick.more ? "[show fewer]" : `[show ${list.length - IMP_SHOWN} more]`;
    };
    const impSorts = recSorts("sort maps to improve by", [["easy", "easiest", "the least time to cut first, for how close to the top you already are"], ["points", "most points", "the most points first, in the points system picked above"], ["group", "best group", "the best group (or rank) you could move up to first"]], recPick.improve, (k) => {
      recPick.improve = k;
      drawImp();
    });
    drawImp();
    parts.push(el("h3", "surf-sub", "easy improvements"), impNote, ...imp.length > 1 ? [impSorts] : [], impList, impMore);
    const n = d.next || {};
    const lv = level || 1;
    const low = lv >= 3 ? lv - 1 : lv;
    const up = s.strong ? 2 : 1;
    const opts = [...n.easier?.length ? [["easier", `easier (${tierSpan(1, low - 1)})`, "easier maps you skipped: quick points"]] : [], ["level", `your level (${tierSpan(low, lv)})`, "maps around your level, most finished first"], ...n.harder?.length ? [["harder", `a step up (${tierSpan(lv + 1, lv + up)})`, "a bit harder than you usually play, most finished first"]] : []];
    if (!opts.some(([k]) => k === recPick.next)) recPick.next = "level";
    const nextList = el("ol", "surf-list");
    const nextNote = el("p", "surf-all-note");
    const notes = { level: "ranked maps around your level you haven't finished yet, the ones most players finished first", easier: "easier maps you skipped: quick points for finishing them", harder: "a bit harder than you usually play, the ones most players finished first" };
    const drawNext = () => {
      const list = n[recPick.next] || [];
      nextNote.textContent = `${notes[recPick.next]}${n.left != null ? ` (${fmt(n.left)} ranked maps left to finish)` : ""}`;
      nextList.replaceChildren(...list.length ? list.map((r) => recNextRow(r, who)) : [el("li", "surf-none", "you've finished all of these :o")]);
    };
    drawNext();
    ptsRedraws.set("recommend", () => impList.isConnected && (drawPtsLine(), drawMm(), drawImp(), drawNext()));
    parts.push(el("h3", "surf-sub", "maps to play next"), nextNote, ...opts.length > 1 ? [recSorts("pick which maps to play next", opts, recPick.next, (k) => (recPick.next = k, drawNext()))] : [], nextList);
    recOut.replaceChildren(...parts);
  }
  $("mm-rec-form").addEventListener("submit", (ev) => {
    ev.preventDefault();
    runRec(recInput.value);
  });
  const REC_SETTINGS_KEY = "surf-recommend-settings";
  let recSettings = { autoShow: false };
  let recAsked = false;
  try {
    Object.assign(recSettings, JSON.parse(localStorage.getItem(REC_SETTINGS_KEY) || "{}"));
  } catch {
  }
  function recAuto() {
    if (recSettings.autoShow === true && !recAsked && !recInput.value.trim()) runRec("");
  }
  function setRecSettings(r) {
    if (!r) return;
    recSettings = { autoShow: r.autoShow === true };
    try {
      localStorage.setItem(REC_SETTINGS_KEY, JSON.stringify(recSettings));
    } catch {
    }
    if (tool === "recommend") recAuto();
  }
  let jumpToRec = false;
  try {
    const params = new URL(location.href).searchParams;
    jumpToRec = params.has("recommend") || location.hash === "#recommend";
    const q = params.get("recommend");
    if (q) {
      recInput.value = q;
      runRec(q);
    }
  } catch {
  }
  const compOut = $("mm-comp-out");
  const compInput = $("mm-comp-input");
  let compReq = 0;
  let compWho = "";
  let compData = null;
  let compLoading = false;
  const COMP_SETTINGS_KEY = "surf-completion-settings";
  let compSettings = { ranks: "all", tracks: "main", autoShow: false, hidden: false };
  try {
    Object.assign(compSettings, JSON.parse(localStorage.getItem(COMP_SETTINGS_KEY) || "{}"));
  } catch {
  }
  const compView = { tracks: compSettings.tracks === "bonus" ? "bonus" : "main", ranks: ["ranked", "unranked", "beta"].includes(compSettings.ranks) ? compSettings.ranks : "all" };
  let compTouched = false;
  let compUserHid = false;
  $("mm-comp-title").hidden = !!compSettings.hidden;
  const KINDS = ["ranked", "unranked", "beta"];
  const compGo = $("mm-comp-form").querySelector(".mm-vs-go");
  let compShown = null;
  const compOpen = /* @__PURE__ */ new Set();
  function setCompParam(q) {
    try {
      const u = new URL(location.href);
      if (!u.searchParams.has("completion") && !q) return;
      u.searchParams.set("completion", q || "");
      history.replaceState(history.state, "", u.pathname + u.search.replace(/=(?=&|$)/g, "") + u.hash);
    } catch {
    }
  }
  function compButton() {
    const same = compShown != null && compInput.value.trim() === compShown;
    compGo.textContent = same ? "hide" : "show";
  }
  compInput.addEventListener("input", compButton);
  function hideComp() {
    compUserHid = true;
    compReq++;
    compLoading = false;
    compData = null;
    compShown = null;
    compWho = "";
    compOut.hidden = true;
    compOut.replaceChildren();
    compOut.removeAttribute("aria-busy");
    setCompParam("");
    compButton();
  }
  async function runComp(q = "", { auto = false } = {}) {
    q = String(q || "").trim().slice(0, 200);
    if (!auto) compUserHid = false;
    const req = ++compReq;
    compLoading = true;
    compShown = q;
    compButton();
    compWho = "";
    compOpen.clear();
    compOut.hidden = false;
    compOut.setAttribute("aria-busy", "true");
    compOut.replaceChildren(el("p", "surf-all-note", q ? "counting their maps…" : "counting my maps…"));
    if (q || new URL(location.href).searchParams.has("completion")) setCompParam(q);
    let d;
    try {
      d = await fetch(`/api/surf?completion=${encodeURIComponent(q)}`).then((r) => r.json());
    } catch {
      d = { error: "couldn't reach the server, try again" };
    }
    if (req !== compReq) return;
    compLoading = false;
    compOut.removeAttribute("aria-busy");
    if (!d || d.error) {
      compData = null;
      compShown = null;
      compButton();
      const busy = /\b429\b/.test(d?.error || "");
      compOut.replaceChildren(el("p", "surf-error", busy ? "momentum mod is busy right now :( try again in a minute" : `couldn't load that :( ${d?.error || ""}`));
      return;
    }
    if (d.matches) {
      compShown = null;
      compButton();
      return renderMatches(d.matches, compOut, (id) => (compInput.value = id, runComp(id)), d.total);
    }
    track("completion", d.self ? auto ? "mine (shown on opening)" : "mine" : d.user?.alias || q);
    compData = d;
    compWho = String(d.user.id);
    renderComp();
  }
  const pct = (done, total) => total ? `${(done / total * 100).toFixed(1)}%` : "–";
  function compBar(done, total, key, prev) {
    const bar = el("span", "comp-bar");
    const fill = el("i");
    const to = total ? `${Math.min(100, done / total * 100)}%` : "0%";
    bar.dataset.key = key;
    fill.style.width = prev.get(key) ?? "0%";
    requestAnimationFrame(() => requestAnimationFrame(() => fill.style.width = to));
    bar.append(fill);
    bar.setAttribute("aria-hidden", "true");
    return bar;
  }
  function compTracks(d, kind) {
    const out = [];
    for (const m of d.maps) {
      if (kind === "main" && m.main) out.push({ map: m.map, num: 1, tier: m.main[0], kind: KINDS[m.main[1]], done: !!m.main[2] });
      if (kind === "stages") m.stages.forEach(([k, dn], i) => out.push({ map: m.map, num: i + 1, tier: null, kind: KINDS[k], done: !!dn }));
      if (kind === "bonus") for (const [n, t, k, dn] of m.bonus) out.push({ map: m.map, num: n, tier: t, kind: KINDS[k], done: !!dn });
    }
    return out;
  }
  const count = (list) => ({ done: list.filter((t) => t.done).length, total: list.length });
  function compSorts(label, opts, on, pick) {
    const box = el("div", "surf-sort comp-sort");
    box.setAttribute("role", "group");
    box.setAttribute("aria-label", label);
    box.append(el("span", "comp-sort-label", label));
    for (const [k, text] of opts) {
      const b = el("button", "more", text);
      b.type = "button";
      b.setAttribute("aria-pressed", String(k === on));
      b.addEventListener("click", () => pick(k));
      box.append(b);
    }
    return box;
  }
  function renderComp() {
    const d = compData;
    if (!d) return;
    const u = d.user;
    const head = el("div", "mm-vs-who");
    const name = el(u.url ? "a" : "span", "mm-vs-name", u.alias);
    if (u.url) {
      name.href = u.url;
      name.target = "_blank";
      name.rel = "noopener noreferrer";
      name.title = d.self ? "my momentum mod profile" : "their momentum mod profile";
    }
    const who = el("div", "mm-vs-who-text");
    who.append(name, el("span", "mm-vs-sub", d.self ? "that's me :3" : `momentum mod${u.country ? ` · ${u.country.toLowerCase()}` : ""}`));
    head.append(avatar(u.avatar, "mm-vs-pic"), who, ...meButton(d));
    if (!d.self) {
      const back = el("button", "more", "[show mine]");
      back.type = "button";
      back.addEventListener("click", () => {
        compInput.value = "";
        runComp("");
      });
      head.append(back);
    }
    const hide = el("button", "more", "[hide]");
    hide.type = "button";
    hide.addEventListener("click", () => {
      hideComp();
      compGo.focus();
    });
    head.append(hide);
    const parts = compCard(d, { view: compView, out: compOut, game: "momentum mod", kinds: true, setView, open: compOpen, mapTitle: "open it in the replay finder", onMap: (map, num, done) => openInFinder(map, done ? String(d.user.id) : "", num ? `b${num}` : "main") });
    if (!d.complete) parts.push(el("p", "surf-all-note", "they have more pbs than can be counted at once, so some might be missing"));
    parts.push(el("p", "surf-all-note comp-note", "tap a tier to see its maps (what's left first). normal style only. beta maps are the ones in public testing; their tiers are what their makers suggested"));
    compOut.replaceChildren(head, ...parts);
  }
  function compCard(d, { view: compView2, out, game, kinds = false, setView: setView2, open: compOpen2, onMap, mapTitle }) {
    const prev = new Map([...out.querySelectorAll(".comp-bar")].map((b) => [b.dataset.key, b.firstChild.style.width]));
    const tracks = { main: compTracks(d, "main"), stages: compTracks(d, "stages"), bonus: compTracks(d, "bonus") };
    const rankOk = (t) => compView2.ranks === "all" || t.kind === compView2.ranks;
    const which = compView2.ranks === "all" ? "" : ` ${compView2.ranks}`;
    const controls = el("div", "comp-controls");
    controls.append(compSorts("tier view", [["main", "main"], ["bonus", "bonus"]], compView2.tracks, (k) => setView2({ tracks: k })));
    if (kinds) controls.append(compSorts("ranks", [["all", "all"], ["ranked", "ranked"], ["unranked", "unranked"], ["beta", "beta"]], compView2.ranks, (k) => setView2({ ranks: k })));
    const card = el("div", "comp-card");
    const big = count(tracks[compView2.tracks].filter(rankOk));
    const top = el("div", "comp-top");
    const title = el("div", "comp-title");
    title.append(el("span", "comp-mode", "surf"), el("span", "comp-mode-sub", game));
    const total = el("div", "comp-total");
    total.append(el("span", "comp-big", pct(big.done, big.total)), el("span", "comp-of", `${fmt(big.done)} / ${fmt(big.total)}${which} ${compView2.tracks}`));
    top.append(title, total);
    card.append(top);
    const rows = el("div", "comp-rows");
    for (const kind of ["main", "stages", "bonus"]) {
      const all = count(tracks[kind].filter(rankOk));
      const row2 = el("div", "comp-row");
      const n = el("span", "comp-count");
      n.append(el("b", "", fmt(all.done)), `/${fmt(all.total)}`);
      const split = [];
      for (const k of compView2.ranks === "all" ? KINDS : ["all", ...KINDS.filter((x) => x !== compView2.ranks)]) {
        const c = count(k === "all" ? tracks[kind] : tracks[kind].filter((t) => t.kind === k));
        if (c.total || k === "ranked" || k === "all") split.push(`${k} ${fmt(c.done)}/${fmt(c.total)} (${pct(c.done, c.total)})`);
      }
      const splitEl = el("span", "comp-split");
      if (kinds) split.forEach((t, i) => splitEl.append(...i ? [" · "] : [], el("span", "", t)));
      row2.append(el("span", "comp-label", kind), compBar(all.done, all.total, kind, prev), n, el("span", "comp-pct", pct(all.done, all.total)), splitEl);
      row2.setAttribute("aria-label", `${kind}${which}: ${all.done} of ${all.total} (${pct(all.done, all.total)})${kinds ? `. ${split.join(", ")}` : ""}`);
      rows.append(row2);
    }
    card.append(rows);
    const shown2 = tracks[compView2.tracks].filter(rankOk);
    const byTier = /* @__PURE__ */ new Map();
    for (const t of shown2) {
      const k = t.tier == null ? "none" : t.tier;
      if (!byTier.has(k)) byTier.set(k, []);
      byTier.get(k).push(t);
    }
    const keys = [...byTier.keys()].sort((a, b) => a === "none" ? 1 : b === "none" ? -1 : a - b);
    const tiersHead = el("p", "comp-tiers-head");
    tiersHead.append(`${compView2.tracks} by tier${kinds ? " · " : ""}`, ...kinds ? [el("span", "comp-accent", compView2.ranks)] : []);
    card.append(tiersHead);
    const tiers = el("div", "comp-tiers");
    if (!keys.length) tiers.append(el("p", "surf-none", `no${which} ${compView2.tracks === "main" ? "maps" : "bonuses"}`));
    for (const k of keys) {
      const list = byTier.get(k);
      const c = count(list);
      const label = k === "none" ? "no tier" : `tier ${k}`;
      const id = `${compView2.tracks}-${compView2.ranks}-${k}`;
      const b = el("button", "comp-tier");
      b.type = "button";
      b.setAttribute("aria-expanded", String(compOpen2.has(id)));
      b.title = `show the ${compView2.tracks === "main" ? "maps" : "bonuses"} in ${label}`;
      const n = el("span", "comp-count");
      n.append(el("b", "", fmt(c.done)), `/${fmt(c.total)}`);
      if (c.done === c.total) b.classList.add("full");
      b.append(el("span", "comp-label", label), compBar(c.done, c.total, `tier-${k}`, prev), n);
      const maps = el("ul", "comp-maps");
      maps.hidden = !compOpen2.has(id);
      const sorted = [...list].sort((a, z) => a.done - z.done || a.map.localeCompare(z.map) || a.num - z.num);
      const fill = () => {
        if (maps.childElementCount) return;
        for (const t of sorted) {
          const li = el("li");
          const name = compView2.tracks === "bonus" ? `${t.map} b${t.num}` : t.map;
          const a = el("button", `comp-map${t.done ? " done" : ""}`, `${t.done ? "✓ " : ""}${name}`);
          a.type = "button";
          a.title = `${t.done ? "finished" : "not finished yet"}${t.kind === "ranked" ? "" : ` · ${t.kind}`}${t.kind === "beta" ? " (tier suggested by its maker)" : ""} · ${mapTitle}`;
          a.addEventListener("click", () => onMap(t.map, compView2.tracks === "bonus" ? t.num : 0, t.done));
          li.append(a);
          maps.append(li);
        }
      };
      if (!maps.hidden) fill();
      b.addEventListener("click", () => {
        const open2 = maps.hidden;
        maps.hidden = !open2;
        b.setAttribute("aria-expanded", String(open2));
        if (open2) {
          compOpen2.add(id);
          fill();
        } else compOpen2.delete(id);
      });
      tiers.append(b, maps);
    }
    card.append(tiers);
    return [controls, card];
  }
  function compAuto() {
    if (compSettings.autoShow && !compSettings.hidden && !compData && !compLoading && !compUserHid) runComp(compInput.value, { auto: true });
  }
  function setCompSettings(c) {
    if (!c) return;
    compSettings = { ...compSettings, ...c };
    try {
      localStorage.setItem(COMP_SETTINGS_KEY, JSON.stringify(compSettings));
    } catch {
    }
    $("mm-comp-title").hidden = !!compSettings.hidden;
    if (compSettings.hidden && soloTool === "completion") return location.replace("/surf");
    if (compSettings.hidden && tool === "completion") showTool("find", { remember: false });
    if (!compTouched) {
      compView.ranks = compSettings.ranks;
      compView.tracks = compSettings.tracks;
      renderComp();
    }
    if (tool === "completion") compAuto();
  }
  function setView(v) {
    compTouched = true;
    Object.assign(compView, v);
    const focused = document.activeElement?.closest?.(".comp-sort") ? document.activeElement.textContent : null;
    renderComp();
    if (focused) [...compOut.querySelectorAll(".comp-sort .more")].find((b) => b.textContent === focused)?.focus();
  }
  $("mm-comp-form").addEventListener("submit", (ev) => {
    ev.preventDefault();
    if (compShown != null && compInput.value.trim() === compShown) hideComp();
    else runComp(compInput.value);
  });
  let jumpToComp = false;
  try {
    const params = new URL(location.href).searchParams;
    jumpToComp = params.has("completion") || location.hash === "#completion";
    const q = params.get("completion");
    if (q) {
      compInput.value = q;
      runComp(q);
    }
  } catch {
  }
  const dpOut = $("mm-depth-out");
  const dpInput = $("mm-depth-input");
  let dpReq = 0;
  let dpWho = "";
  function setDepthParam(q) {
    try {
      const u = new URL(location.href);
      if (q == null) u.searchParams.delete("in-depth");
      else u.searchParams.set("in-depth", q);
      history.replaceState(history.state, "", u.pathname + u.search.replace(/=(?=&|$)/g, "") + u.hash);
    } catch {
    }
  }
  function hideDepth() {
    dpReq++;
    dpWho = "";
    dpOut.hidden = true;
    dpOut.removeAttribute("aria-busy");
    dpOut.replaceChildren();
    dpInput.value = "";
    setDepthParam(soloTool === "depth" ? "" : null);
    dpInput.focus();
  }
  async function runDepth(q = "") {
    q = String(q || "").trim().slice(0, 200);
    const req = ++dpReq;
    dpWho = "";
    dpOut.hidden = false;
    dpOut.setAttribute("aria-busy", "true");
    const wait = el("p", "surf-all-note", q ? "going through their maps…" : "going through my maps…");
    dpOut.replaceChildren(wait);
    setDepthParam(q);
    const fail = (text2) => {
      dpOut.removeAttribute("aria-busy");
      dpOut.replaceChildren(el("p", "surf-error", text2));
    };
    let mod, d;
    try {
      [mod, d] = await Promise.all([import("/surf-depth.js"), fetch(`/api/surf?completion=${encodeURIComponent(q)}`).then((r) => r.json())]);
    } catch (err) {
      console.error(err);
      if (req === dpReq) fail("couldn't load that :( check the connection and try again");
      return;
    }
    if (req !== dpReq) return;
    if (!d || d.error) return fail(/\b429\b/.test(d?.error || "") ? "momentum mod is busy right now :( try again in a minute" : `couldn't load that :( ${d?.error || ""}`);
    if (d.matches) {
      dpOut.removeAttribute("aria-busy");
      return renderMatches(d.matches, dpOut, (id) => (dpInput.value = id, runDepth(id)), d.total);
    }
    track("in depth", d.self ? "mine" : d.user?.alias || q);
    dpWho = String(d.user.id);
    const u = d.user;
    const head = el("div", "mm-vs-who");
    const name = el(u.url ? "a" : "span", "mm-vs-name", u.alias);
    if (u.url) Object.assign(name, { href: u.url, target: "_blank", rel: "noopener noreferrer", title: d.self ? "my momentum mod profile" : "their momentum mod profile" });
    const text = el("div", "mm-vs-who-text");
    text.append(name, el("span", "mm-vs-sub", d.self ? "that's me :3" : `momentum mod${u.country ? ` · ${u.country.toLowerCase()}` : ""}`));
    const hide = el("button", "more", "[hide]");
    hide.type = "button";
    hide.addEventListener("click", hideDepth);
    head.append(avatar(u.avatar, "mm-vs-pic"), text, ...meButton(d), hide);
    let m;
    const state = {};
    let ranks = "all";
    try {
      const saved = localStorage.getItem("surf-depth-ranks");
      if (KINDS.includes(saved)) ranks = saved;
    } catch {
    }
    const draw = () => {
      const rows = mod.ofRanks(mod.momentumRows(d, m?.maps, { points: ptsOf, href: (map) => mpPath(map, d.self ? null : u.id) }), ranks);
      const picked = new Set(rows.map((r) => r.map));
      const waiting = m ? m.maps.filter((r) => !r.rank && picked.has(r.map)).length : 0;
      const notes = [...m === void 0 ? ["loading the times and places…"] : m ? [] : ["the times and places couldn't be loaded right now, so this only says what's finished"], ...waiting ? [`${fmt(waiting)} ${waiting === 1 ? "map has" : "maps have"} no place yet: they're still being looked up`] : [], ...d.complete ? [] : ["there are more pbs than can be counted at once, so some might be missing"]].map((t) => el("p", "surf-all-note", t));
      const pts = el("div", "comp-controls");
      pts.append(ptsPicker("depth"), compSorts("maps", [["all", "all"], ...KINDS.map((k) => [k, k])], ranks, (k) => {
        ranks = k;
        state.page = 0;
        try {
          localStorage.setItem("surf-depth-ranks", k);
        } catch {
        }
        draw();
        dpOut.querySelector('.comp-sort [aria-pressed="true"]')?.focus();
      }));
      dpOut.replaceChildren(head, pts, ...notes, ...mod.depth({ el, fmt, shortDate, stat, secs }, rows, { state, points: "points for maps", open: (r, a) => openMapPage(r.map, { from: a, player: d.self ? null : u.id }) }));
    };
    ptsRedraws.set("depth", () => req === dpReq && head.isConnected && draw());
    draw();
    m = await allLoader(u)().catch(() => null);
    if (req !== dpReq) return;
    dpOut.removeAttribute("aria-busy");
    draw();
  }
  $("mm-depth-form").addEventListener("submit", (ev) => {
    ev.preventDefault();
    runDepth(dpInput.value);
  });
  let jumpToDepth = false;
  try {
    const q = new URL(location.href).searchParams.get("in-depth");
    jumpToDepth = q != null || location.hash === "#in-depth";
    if (q) {
      dpInput.value = q;
      setTimeout(() => runDepth(q));
    }
  } catch {
  }
  const mpSection = el("section", "mp");
  mpSection.id = "surf-map-page";
  mpSection.hidden = true;
  $("surf-subtitle").after(mpSection);
  let mp = null;
  let mpReq = 0;
  let mpBack = { scroll: 0, from: null };
  const mpPath = (map, player = null) => `/surf/map/${String(map).toLowerCase()}${player != null ? `?player=${encodeURIComponent(String(player))}` : ""}`;
  const playerOfSearch = (search = location.search) => {
    const v = new URLSearchParams(search).get("player");
    return /^\d{1,9}$/.test(v || "") ? v : null;
  };
  function mapOfPath(path = location.pathname) {
    const m = /^\/surf\/+maps?\/+([^/]+)\/*$/i.exec(path);
    if (!m) return null;
    try {
      return decodeURIComponent(m[1]).trim() || null;
    } catch {
      return m[1];
    }
  }
  function openMapPage(map, { how = "push", from = null, player = null } = {}) {
    map = String(map || "").trim().toLowerCase();
    player = /^\d{1,9}$/.test(String(player ?? "")) ? String(player) : null;
    closeMenu();
    if (!mp) mpBack = { scroll: scrollY, from };
    const req = ++mpReq;
    mp = { map, req, player };
    const ok = /^[\w.-]{1,64}$/.test(map);
    const path = ok ? mpPath(map, player) : null;
    if (path && location.pathname + location.search !== path) {
      if (how === "push") history.pushState({ mapPage: true, ...mapsShown() && { fromMaps: true } }, "", path);
      else if (how === "replace" || how === "load") history.replaceState(history.state, "", path);
    }
    hideMaps();
    document.documentElement.classList.add("mp-open");
    mpSection.hidden = false;
    document.title = `${map || "map"} · surf`;
    track("map page", map);
    const title = el("h1", "title mp-title", map);
    title.tabIndex = -1;
    const sub = el("p", "subtitle mp-sub");
    const toMaps = !!history.state?.fromMaps;
    const back = el("a", "", toMaps ? "← back to all maps" : "← back to /surf");
    back.href = toMaps ? "/surf/maps" : "/surf";
    back.addEventListener("click", (ev) => {
      if (ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.button) return;
      ev.preventDefault();
      leaveMapPage();
    });
    sub.append("a surf map on momentum mod · ", back);
    if (!toMaps) sub.append(" · ", mapsLink("all surf maps"));
    const body = el("div", "mp-body");
    body.append(el("p", "surf-all-note surf-wait", `loading ${map}…`));
    mpSection.replaceChildren(title, sub, body);
    if (how !== "load") {
      scrollTo(0, 0);
      title.focus({ preventScroll: true });
    }
    if (!ok) return mpMissing(body, map);
    fetch(`/api/surf?mappage=${encodeURIComponent(map)}${player != null ? `&player=${player}` : ""}`).then((r) => r.json()).then((d) => {
      if (mp?.req !== req) return;
      if (d?.notFound) return mpMissing(body, map);
      if (!d || d.error || !d.map) throw new Error(d?.error || "");
      if (d.map.toLowerCase() !== map) {
        mp.map = d.map.toLowerCase();
        if (mapOfPath()) history.replaceState(history.state, "", mpPath(d.map, player));
        document.title = `${d.map} · surf`;
      }
      renderMapPage(d, title, body);
    }).catch((err) => {
      if (mp?.req !== req) return;
      const busy = /\b429\b/.test(err?.message || "");
      const again = el("button", "more", "[try again]");
      again.type = "button";
      again.addEventListener("click", () => openMapPage(map, { how: "history", player }));
      body.replaceChildren(el("p", "surf-error", busy ? "momentum mod is busy right now :( try again in a minute" : `couldn't load this map right now :( ${errText(err)}`), again);
    });
  }
  function leaveMapPage() {
    if (history.state?.mapPage) return history.back();
    history.pushState(null, "", "/surf");
    closeMapPage();
  }
  function closeMapPage({ restore = true } = {}) {
    if (!mp) return;
    mp = null;
    mpReq++;
    document.documentElement.classList.remove("mp-open");
    mpSection.hidden = true;
    mpSection.replaceChildren();
    document.title = "surf";
    loadMyStats();
    if (!restore) return;
    const { scroll, from } = mpBack;
    requestAnimationFrame(() => {
      scrollTo(0, scroll);
      if (from?.isConnected) from.focus({ preventScroll: true });
    });
  }
  addEventListener("popstate", () => {
    const map = mapOfPath();
    if (map) {
      const player = playerOfSearch();
      if (mp?.map !== map.toLowerCase() || mp?.player !== player) openMapPage(map, { how: "history", player });
    } else if (mp) closeMapPage();
  });
  function mpMissing(body, map) {
    document.title = "map not found · surf";
    const sub = mpSection.querySelector(".mp-sub");
    sub?.firstChild?.nodeType === 3 && sub.firstChild.remove();
    const finder = el("a", "", "look for it in the replay finder");
    finder.href = "/surf/replays";
    const note = el("p", "surf-all-note");
    note.append(finder, " (every surf map on momentum pops up as you type)");
    body.replaceChildren(el("p", "surf-error mp-missing", `couldn't find that map :( momentum mod has no surf map called ${map || "that"}`), note);
  }
  function nameToMapPage(node, map, player = null) {
    node.classList.add("mp-name");
    node.title = `${map}: its page here, with the leaderboard, ${player ? `${player.alias || "their"}'s` : "my"} pb and replays`;
    node.addEventListener("click", (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      document.querySelectorAll(".surf-item.show-status").forEach((x) => x.classList.remove("show-status"));
      if (ev.ctrlKey || ev.metaKey || ev.shiftKey) return void open(mpPath(map, player?.id), "_blank", "noopener");
      openMapPage(map, { player: player?.id ?? null });
    });
    node.addEventListener("auxclick", (ev) => {
      if (ev.button !== 1) return;
      ev.preventDefault();
      ev.stopPropagation();
      open(mpPath(map, player?.id), "_blank", "noopener");
    });
  }
  function mapPageLink(map, text = "map page →", player = null) {
    const a = el("a", "more mp-link", text);
    a.href = mpPath(map, player?.id ?? null);
    a.title = `everything about ${map} on one page: its leaderboard, ${player ? `${player.alias || "their"}'s` : "my"} pb, replays`;
    a.addEventListener("click", (ev) => {
      if (ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.button) return;
      ev.preventDefault();
      openMapPage(map, { from: menu?.box.contains(a) ? menu.from : a, player: player?.id ?? null });
    });
    return a;
  }
  function mpAct(text, title, href) {
    const a = el("a", "mp-act", text);
    a.href = href;
    a.title = title;
    return a;
  }
  function renderMapPage(d, title, body) {
    const req = mp?.req;
    ptsRedraws.set("mappage", () => mp?.req === req && body.isConnected && renderMapPage(d, title, body));
    title.textContent = d.map;
    const me2 = d.me;
    const parts = [];
    const them = d.player?.id != null ? d.player : null;
    const whose = them ? `${them.alias || "their"}'s` : "my";
    const who = them ? { id: them.id, alias: them.alias } : null;
    const head = el("div", "mp-head");
    const pic = thumb(d.image, d.map);
    pic.classList.add("mp-pic");
    const info = el("div", "mp-info");
    const chips = el("div", "mp-chips");
    chips.append(chip(d.tier != null ? `t${d.tier}` : "no tier yet", "dim"));
    if (d.type) {
      const k = chip(d.type, "dim");
      k.title = d.type === "linear" ? "one run from start to end" : "split into stages, each also run on its own";
      chips.append(k);
    }
    if (d.stages) chips.append(chip(`${d.stages} stage${d.stages === 1 ? "" : "s"}`, "dim"));
    chips.append(chip(d.bonuses ? `${d.bonuses} bonus${d.bonuses === 1 ? "" : "es"}` : "no bonuses", "dim"));
    if (d.total != null) chips.append(chip(`${fmt(d.total)} finished`, "dim"));
    if (d.status) {
      const s = chip(d.status);
      s.title = d.status === "beta" ? "still in public testing" : "unranked leaderboard";
      chips.append(s);
    }
    info.append(chips);
    if (d.authors?.length) {
      const by = el("p", "mp-by", "by ");
      d.authors.forEach((name, i) => by.append(i ? ", " : "", whoLink(d.authorIDs?.[i], name)));
      info.append(by);
    }
    if (d.wr) {
      const wr = el("div", "mp-wr");
      wr.append(el("span", "mp-wr-label", "world record"), whoLink(d.wr.byID, d.wr.by, el("span", "mp-wr-time", d.wr.time)));
      if (d.wr.by) wr.append(whoLink(d.wr.byID, d.wr.by, el("span", "mp-wr-by", d.wr.mine ? `${d.wr.by} (${them ? "them" : "me :3"})` : d.wr.by)));
      if (d.wr.date) {
        const when = el("span", "mp-wr-date", rowDate(d.wr.date));
        when.title = `${shortDate(d.wr.date)} · ${ago(d.wr.date)}`;
        wr.append(when);
      }
      if (d.wr.replay) wr.append(replayLink(d.wr.replay, "", { map: d.map, title: `world record${d.wr.by ? ` by ${d.wr.by}` : ""} · ${d.wr.time}`, share: shareLink(d.map, "wr"), user: { id: d.wr.byID, alias: d.wr.by } }));
      info.append(wr);
    }
    const acts = el("div", "mp-acts");
    const finder = mpAct("full leaderboard", `every run on ${d.map} in the replay finder`, `/surf/replays/${encodeURIComponent(d.map)}`);
    finder.addEventListener("click", (ev) => {
      if (ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.button) return;
      ev.preventDefault();
      mpToFinder(d.map);
    });
    const mm = mpAct("momentum mod ↗", `${d.map} on momentum mod's site`, d.url);
    mm.target = "_blank";
    mm.rel = "noopener noreferrer";
    const copy = el("button", "mp-act", "copy link");
    copy.type = "button";
    copy.title = `a link to this page: ${location.origin}${mpPath(d.map, them?.id)}`;
    copy.addEventListener("click", async () => {
      const link = location.origin + mpPath(d.map, them?.id);
      let ok = false;
      try {
        await navigator.clipboard.writeText(link);
        ok = true;
      } catch {
      }
      if (!ok) prompt("copy this link:", link);
      copy.textContent = ok ? "copied ✓" : "copy link";
      setTimeout(() => copy.textContent = "copy link", 1600);
    });
    acts.append(finder, mm, copy);
    info.append(acts);
    head.append(pic, info);
    parts.push(head);
    if (d.incomplete) {
      const note = el("p", "surf-error mp-partial", "some of this couldn't load right now (momentum mod didn't answer everything) ");
      const again = el("button", "more", "[try again]");
      again.type = "button";
      again.addEventListener("click", () => openMapPage(d.map.toLowerCase(), { how: "history", player: d.player?.id ?? null }));
      note.append(again);
      parts.push(note);
    }
    const pbHead = el("div", "surf-pic-head");
    pbHead.append(el("h2", "surf-sub", `${whose} pb`));
    if (them) {
      const mine = el("a", "more mp-mine", "[see mine]");
      mine.href = mpPath(d.map);
      mine.title = `my pb on ${d.map}`;
      mine.addEventListener("click", (ev) => {
        if (ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.button) return;
        ev.preventDefault();
        openMapPage(d.map);
      });
      pbHead.append(mine);
    }
    parts.push(pbHead);
    const runs = d.runs && Array.isArray(d.runs.runs) ? d.runs : null;
    if (!them && runs && !runs.incomplete && d.mapID != null) runsCache.set(String(d.mapID), Promise.resolve(runs));
    const r = { map: d.map, mapID: d.mapID, tier: d.tier, rank: me2?.rank, group: me2?.group, points: me2?.points, pointsParts: me2?.pointsParts, pointsBy: me2?.pointsBy, mm2Parts: me2?.mm2Parts, total: me2?.total, onMapPage: true };
    const status = d.status || "ranked";
    if (!runs) parts.push(el("p", "surf-error", `couldn't load ${them ? "their" : "my"} runs on it right now :( try again in a bit`));
    else if (!me2) {
      parts.push(el("p", "surf-all-note mp-none", runs.incomplete ? `couldn't tell if ${them ? "they've" : "i've"} finished it: not all ${them ? "their" : "my"} runs on it loaded` : them ? `${them.alias || "they"} hasn't finished it yet` : "not finished yet"));
      if (runs.tracks?.length || runs.missing?.length) {
        const stats = el("div", "mm-times mm-find-box mp-box");
        fillStats(stats, runs, r, status, who);
        parts.push(stats);
      }
    } else {
      const tiles = el("div", "ksf-numbers mp-tiles");
      const pb = stat(them ? "their pb" : "my pb", me2.time);
      pb.classList.add("mp-pb");
      const rank = stat("rank", me2.rank === 1 ? "wr" : `#${fmt(me2.rank)}`, me2.total ? ` /${fmt(me2.total)}` : "");
      const group = stat("group", me2.group || "–");
      group.title = me2.group ? groupTitle(me2.group, me2.groupRange) || me2.group : "";
      tiles.append(pb, rank, group);
      if (me2.top != null) tiles.append(stat("top", `${me2.top}%`));
      if (ptsOf(me2) != null) {
        const p = partsOf(me2);
        const pts = stat("points", fmt(ptsOf(me2)));
        pts.title = PTS_SYSTEMS[ptsSys].long + (!p ? "" : ptsSys === "mm" ? `: ${fmt(p.formula)} for the rank + ${fmt(p.place)} for the ${me2.rank <= 10 ? "top 10" : "xp group"}${p.bonusCount ? ` + ${fmt(p.bonuses)} for ${p.bonusCount} bonus${p.bonusCount === 1 ? "" : "es"}` : ""}` : `: ${fmt(p.finish)} for finishing + ${fmt(p.place)} for the ${me2.rank <= 10 || ptsSys === "mm2" ? "rank" : "group"}${p.stageCount ? ` + ${fmt(p.stages)} for ${p.stageCount} stage${p.stageCount === 1 ? "" : "s"}` : ""}${p.bonusCount ? ` + ${fmt(p.bonuses)} for ${p.bonusCount} bonus${p.bonusCount === 1 ? "" : "es"}` : ""}${p.wrcpCount ? ` + ${fmt(p.wrcp)} for ${p.wrcpCount} stage wr${p.wrcpCount === 1 ? "" : "s"}` : ""}${p.wrbCount ? ` + ${fmt(p.wrb)} for ${p.wrbCount} bonus wr${p.wrbCount === 1 ? "" : "s"}` : ""}`) + `
(tap "points" on /surf's momentum stats to switch between ksf v2, ksf v1, momentum v1 and momentum v2)`;
        tiles.append(pts);
      }
      tiles.append(stat("behind the wr", me2.rank === 1 ? them ? "it's theirs" : "it's mine :3" : me2.wrGap ? `+${me2.wrGap}` : "–"));
      if (me2.date) {
        const set = stat("set", rowDate(me2.date));
        set.title = `${shortDate(me2.date)} · ${ago(me2.date)}`;
        tiles.append(set);
      }
      parts.push(tiles);
      if (!them) pbHead.append(pictureActs((opts) => pbCard({ d, pb: me2, pics: cardPics(d.image, d.map), accent: getComputedStyle(tiles).getPropertyValue("--pct-rgb").trim() || CARD_INK.pink, ...opts }), `surf-${fileSlug(d.map, "map")}-pb.png`, `my pb on ${d.map}`));
      const line = el("div", "mp-line");
      if (me2.replay) line.append(replayLink(me2.replay, `${whose} pb's replay`, { map: d.map, title: `${whose} pb · ${me2.time}`, wr: d.wr && !d.wr.mine ? d.wr.replay : null, share: them ? shareLink(d.map, "", them.id) : shareLink(d.map), user: them || null }));
      if (me2.rank !== 1 && !them) {
        const a = el("a", "more mp-line-act", "analyze it vs the wr");
        a.href = `/replayanalyzer/${encodeURIComponent(d.map)}`;
        a.title = "where my pb gains and loses time against the world record (replay analyzer)";
        line.append(a);
      }
      if (line.children.length) parts.push(line);
      const n = me2.next;
      if (n) {
        const next = el("div", "mp-line mp-next");
        const now = groupChip(me2.rank <= 10 ? `rank ${me2.rank}` : me2.group);
        now.title = `now: rank ${fmt(me2.rank)} of ${fmt(me2.total)} (${me2.time})`;
        const to = groupChip(n.label);
        to.title = `rank ${fmt(n.rank)}${n.time ? `: ${n.time}${n.by ? ` by ${n.by}` : ""}` : ""}`;
        next.append(el("span", "mp-next-label", "next"), now, el("span", "rec-arrow", "→"), to);
        if (n.gap != null) {
          const g = chip(n.tied ? `tied: ${secs(n.gap)} to pass` : `${secs(n.gap)} faster`, "rec-gap");
          g.title = `beat ${n.time} (rank ${fmt(n.rank)}${n.by ? `, ${n.by}` : ""}): ${secs(n.gap)} faster than ${them ? "their" : "my"} pb of ${me2.time}${n.tied ? TIE_NOTE : ""}`;
          next.append(g);
        }
        const gain = byVal(n, "gain");
        if (gain) {
          const p = chip(`+${points(gain)}`, "mm-pts");
          p.title = `points this would add, in ${inSys()}`;
          next.append(p);
        }
        if (n.byID != null) {
          const ref = shareLink(d.map, "", n.byID);
          const watch = el("button", "more mp-line-act", `watch #${fmt(n.rank)}`);
          watch.type = "button";
          watch.title = `watch the rank ${fmt(n.rank)} run${n.by ? ` (${n.by})` : ""}`;
          watch.addEventListener("click", () => openShared(ref));
          const vs = el("a", "more mp-line-act", `analyze vs #${fmt(n.rank)}`);
          vs.href = `/replayanalyzer/${encodeURIComponent(d.map)}?ref=${encodeURIComponent(ref)}`;
          vs.title = `where my pb loses time against the rank ${fmt(n.rank)} run (replay analyzer)`;
          next.append(watch, ...them ? [] : [vs]);
        }
        parts.push(next);
      }
      const boxes = el("div", "mm-find-info mp-boxes");
      const times = el("div", "mm-times mm-find-box");
      const stats = el("div", "mm-times mm-find-box");
      fillMenu(times, runs, r, who);
      fillStats(stats, runs, r, status, who);
      boxes.append(times, stats);
      parts.push(boxes);
    }
    const onKsf = el("div", "mp-line mp-ksf");
    onKsf.append(el("span", "surf-wait", "looking it up on ksf…"));
    if (parts.at(-1).classList.contains("mp-boxes")) parts.splice(-1, 0, onKsf);
    else parts.push(onKsf);
    mpOnKsf(d, them).then((line) => onKsf.replaceChildren(...line), () => onKsf.replaceChildren(el("span", "", "couldn't look it up on ksf right now")));
    if (d.total !== 0) {
      const groups = el("div", "mp-groups");
      groups.append(el("p", "surf-all-note surf-wait", "loading the group times…"));
      parts.push(el("h2", "surf-sub", "group times"), groups);
      loadGroupTimes(d.map).then((g) => showGroupTimes(g, { momentum: me2 ? { time: me2.time, label: me2.group } : null, ksf: null }, W(who), (table) => groups.replaceChildren(table)), () => groups.replaceChildren(el("p", "surf-error", "couldn't load the group times right now :( try again in a bit")));
    }
    parts.push(el("h2", "surf-sub", "top 10"));
    if (!d.top?.length) parts.push(el("p", "surf-all-note", d.total === 0 ? "no runs on it yet" : "couldn't load the leaderboard right now :("));
    else {
      const list = el("ol", "rf-board mp-top");
      const board = [];
      const fake = { map: d.map, track: "main", wr: d.wr };
      for (const e of d.top) {
        const li = rfRow(e, fake, { kind: "main", num: 1 }, board);
        if (e.mine) {
          li.classList.add("mine");
          li.querySelector(".rf-play").title = `${whose} pb${e.date ? ` · set ${shortDate(e.date)}` : ""}`;
        }
        list.append(li);
      }
      parts.push(el("p", "surf-all-note rf-status", "press a run to watch it"), list);
      if (d.total > d.top.length) {
        const all = el("a", "more mp-all", `[the whole leaderboard: ${fmt(d.total)} runs]`);
        all.href = `/surf/replays/${encodeURIComponent(d.map)}`;
        all.addEventListener("click", (ev) => {
          if (ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.button) return;
          ev.preventDefault();
          mpToFinder(d.map);
        });
        parts.push(all);
      }
    }
    body.replaceChildren(...parts);
  }
  async function mpOnKsf(d, them) {
    const [list, { toKsf }] = await Promise.all([loadMaps(MBS.ksf), import("/port/map-names.js")]);
    const key = d.map.toLowerCase();
    const m = list.maps.find((x) => x.key === toKsf(key)) || list.maps.find((x) => x.key === key);
    if (!m) return [el("span", "", "this map isn't on ksf")];
    const link = el("a", "more mp-line-act", "ksf ↗");
    link.href = ksfUrl(m.map);
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.title = `${m.map} on ksf.surf`;
    if (them) return [el("span", "", "this map is on ksf too"), link];
    const label = el("span", "mp-next-label", "on ksf");
    if (list.mineError) return [label, el("span", "", "couldn't read my time there right now"), link];
    const r = m.mine;
    if (!r?.time) return [label, el("span", "", "not finished there yet"), link];
    const line = [label, ksfTimesChip(r), ...r.label ? [groupChip(r.label === "rank 1" ? "wr" : r.label)] : []];
    const here = timeMs(d.me?.time), there = timeMs(r.time), wrs = [timeMs(d.wr?.time), timeMs(m.wr)];
    if (here != null && there != null) {
      const other = wrs[0] > 0 && wrs[1] > 0 && Math.abs(wrs[0] / wrs[1] - 1) > 0.15;
      const off = there - here;
      const text = el("span", "", other ? "the records are too far apart to compare the two" : !off ? "the same time as on momentum" : `${secs(Math.abs(off) / 1e3)} ${off > 0 ? "slower" : "faster"} than on momentum`);
      text.title = `${r.time} on ksf, ${d.me.time} on momentum${other ? ` (the records are ${m.wr} and ${d.wr.time})` : ""}`;
      line.push(text);
    }
    return [...line, link];
  }
  function mpToFinder(map) {
    history.replaceState(null, "", "/surf");
    closeMapPage({ restore: false });
    if ($("momentum").hidden) jumpToReplays = true;
    openInFinder(map);
  }
  const MB_CHUNK = 50;
  const MB_NEW = 8;
  const mbOne = (g) => {
    const section = el("section", "mb");
    section.id = g.id;
    section.hidden = true;
    mpSection.after(section);
    return { ...g, section, answer: null, built: false, scroll: 0, view: { tier: "all", kind: "all", mine: "all", sort: "name", q: "", shown: MB_CHUNK } };
  };
  const MBS = { momentum: mbOne({ id: "surf-maps", path: "/surf/maps", api: "/api/surf?maps=1", title: "maps", on: "momentum mod" }), ksf: mbOne({ id: "surf-ksf-maps", path: "/surf/ksf-maps", api: "/api/surf?ksf-maps=all", title: "ksf maps", on: "ksf" }) };
  let mb = MBS.momentum;
  const mapsOfPath = (path = location.pathname) => /^\/surf\/+maps?\/*$/i.test(path) ? MBS.momentum : /^\/surf\/+ksf-maps?\/*$/i.test(path) ? MBS.ksf : null;
  let mbBack = { scroll: 0, from: null };
  addEventListener("scroll", () => mapsShown() && (mb.scroll = scrollY), { passive: true });
  function mapsShown() {
    return document.documentElement.classList.contains("mb-open");
  }
  function hideMaps() {
    document.documentElement.classList.remove("mb-open");
    for (const id of ["surf-maps", "surf-ksf-maps"]) if ($(id)) $(id).hidden = true;
  }
  function mapsLink(text, cls = "", g = MBS.momentum) {
    const a = el("a", cls, text);
    a.href = g.path;
    a.title = `every surf map on ${g.on}: tiers, how many finished them, which ones i've finished`;
    a.addEventListener("click", (ev) => {
      if (ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.button) return;
      ev.preventDefault();
      openMaps({ from: a, g });
    });
    return a;
  }
  function loadMaps(g = MBS.momentum) {
    g.answer ||= fetch(g.api).then((r) => r.json()).then((d) => {
      if (!d || d.error || !Array.isArray(d.maps)) throw new Error(d?.error || "");
      for (const m of d.maps) m.key = m.map.toLowerCase();
      return d;
    });
    g.answer.catch(() => g.answer = null);
    return g.answer;
  }
  function openMaps({ how = "push", from = null, g = MBS.momentum } = {}) {
    closeMenu();
    const fromStats = !mp && !mapsShown();
    if (how === "push" && fromStats) mbBack = { scroll: scrollY, from };
    if (how === "push") history.pushState(fromStats ? { mapsView: true } : null, "", mbPathNow(g));
    else if (location.pathname !== g.path) history.replaceState(history.state, "", g.path + location.search + location.hash);
    if (mp) closeMapPage({ restore: false });
    const { scroll } = g;
    hideMaps();
    mb = g;
    document.documentElement.classList.add("mb-open");
    g.section.hidden = false;
    document.title = `${g.title} · surf`;
    if (how !== "history") track("map browser", `${g === MBS.ksf ? "ksf: " : ""}${how === "load" ? "opened on it" : "opened"}`);
    if (!g.built) buildMaps(g);
    if (how === "push") {
      scrollTo(0, 0);
      g.section.querySelector(".mb-title")?.focus({ preventScroll: true });
    } else if (how === "history") {
      requestAnimationFrame(() => scrollTo(0, scroll));
    }
  }
  function leaveMaps() {
    if (history.state?.mapsView) return history.back();
    history.pushState(null, "", "/surf");
    closeMaps();
  }
  function closeMaps({ restore = true } = {}) {
    if (!mapsShown()) return;
    hideMaps();
    document.title = "surf";
    loadMyStats();
    if (!restore) return;
    const { scroll, from } = mbBack;
    requestAnimationFrame(() => {
      scrollTo(0, scroll);
      if (from?.isConnected) from.focus({ preventScroll: true });
    });
  }
  addEventListener("popstate", () => {
    const g = mapsOfPath();
    if (g) {
      if (!mapsShown() || mb !== g) openMaps({ how: "history", g });
    } else if (mapsShown()) closeMaps();
    if (mp && history.state?.randomMap && !mpSection.querySelector(".mb-rand-strip")) randomStrip(history.state.randomMap);
  });
  function buildMaps(g) {
    g.built = true;
    if (mapsOfPath() === g) g.view.q = mbKey(new URLSearchParams(location.search).get("q"));
    const title = el("h1", "title mb-title", g.title);
    title.tabIndex = -1;
    const sub = el("p", "subtitle mb-sub");
    const back = el("a", "", "← back to /surf");
    back.href = "/surf";
    back.addEventListener("click", (ev) => {
      if (ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.button) return;
      ev.preventDefault();
      leaveMaps();
    });
    const other = g === MBS.ksf ? MBS.momentum : MBS.ksf;
    sub.append(`every surf map on ${g.on} · `, mapsLink(`${other.on}'s maps`, "", other), " · ", back);
    const body = el("div", "mb-body");
    body.append(el("p", "surf-all-note surf-wait", "loading every surf map…"));
    g.section.replaceChildren(title, sub, body);
    loadMaps(g).then((d) => renderMaps(d, body, g)).catch((err) => {
      const busy = /\b429\b/.test(err?.message || "");
      const again = el("button", "more", "[try again]");
      again.type = "button";
      again.addEventListener("click", () => {
        body.replaceChildren(el("p", "surf-all-note surf-wait", "loading every surf map…"));
        loadMaps(g).then((d) => renderMaps(d, body, g), () => body.replaceChildren(el("p", "surf-error", "still couldn't load them :( try again in a bit"), again));
      });
      body.replaceChildren(el("p", "surf-error", busy ? `${g.on} is busy right now :( try again in a minute` : `couldn't load the maps right now :( ${errText(err)}`), again);
    });
  }
  function toMapPage(a, map) {
    a.href = mpPath(map);
    a.dataset.label = map;
    a.addEventListener("click", (ev) => {
      if (ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.button) return;
      ev.preventDefault();
      openMapPage(map, { from: a });
    });
  }
  const mbMine = (m) => {
    const c = m.group ? groupChip(m.group) : chip("", "mb-done");
    c.textContent = `✓ ${m.group || "finished"}`;
    c.title = m.group ? `i've finished it: ${m.group}` : "i've finished it";
    return c;
  };
  const addedTitle = (m, g = MBS.momentum) => m.added ? `added to ${g === MBS.ksf ? "ksf" : "momentum"} ${shortDate(m.added)} · ${ago(m.added)}` : "";
  function mbRow(m, g) {
    const ksf = g === MBS.ksf;
    const middle = [el("span", "surf-map", m.map), chip(m.tier != null ? `t${m.tier}` : "no tier", "dim")];
    const kind = chip(m.type === "staged" ? m.stages ? `${m.stages} stages` : "staged" : "linear", "dim");
    kind.title = m.type === "staged" ? "split into stages, each also run on its own" : "one run from start to end";
    middle.push(kind);
    if (m.bonuses) middle.push(chip(`${m.bonuses} bonus${m.bonuses === 1 ? "" : "es"}`, "dim"));
    if (m.finishers != null) {
      const f = chip(`${fmt(m.finishers)} finished`, "dim");
      f.title = `${fmt(m.finishers)} player${m.finishers === 1 ? " has" : "s have"} finished it`;
      middle.push(f);
    }
    if (m.beta) {
      const b = chip("beta");
      b.title = "still being tested on momentum (not on its public map list yet)";
      middle.push(b);
    } else if (!ksf && !m.ranked) {
      const u = chip("unranked");
      u.title = "unranked leaderboard";
      middle.push(u);
    }
    if (ksf && m.wr) {
      const w = chip(`▶ wr ${m.wr}`, "ksf-replay");
      w.tabIndex = 0;
      w.setAttribute("role", "link");
      w.title = `watch the fastest run on ${m.map}`;
      const watch = (ev) => {
        ev.preventDefault();
        ev.stopPropagation();
        if (ev.ctrlKey || ev.metaKey) window.open(`/replay/ksf/${encodeURIComponent(m.map)}`, "_blank", "noopener");
        else openKsf(m.map, "", w);
        track("ksf replay", m.map);
      };
      w.addEventListener("click", watch);
      w.addEventListener("keydown", (ev) => ev.key === "Enter" && watch(ev));
      middle.push(w);
    }
    if (ksf && m.mine) middle.push(ksfTimesChip(m.mine), ...m.mine.label ? [groupChip(m.mine.label)] : []);
    else if (m.done) middle.push(mbMine(m));
    if (m.finishers !== 0) middle.push(groupTimesChip("groups", m.map, ksf && m.mine ? { ksf: m.mine } : {}));
    if (ksf) return row({ href: ksfUrl(m.map), image: ksfPicOf(m.map), map: m.map, middle, date: m.added ? rowDate(m.added) : "", dateTitle: addedTitle(m, g) });
    const li = row({ href: mpPath(m.map), image: m.image, map: m.map, middle, date: m.added ? rowDate(m.added) : "", dateTitle: addedTitle(m) });
    const a = li.querySelector(".surf-row");
    a.removeAttribute("target");
    a.removeAttribute("rel");
    a.title = `${m.map}: its page here, with the leaderboard, my pb and replays`;
    toMapPage(a, m.map);
    return li;
  }
  function mbTile(m, g) {
    const ksf = g === MBS.ksf;
    const li = el("li");
    const a = el("a", "mb-tile");
    a.title = `${m.map}: its page ${ksf ? "on ksf.surf" : "here"}${m.added ? ` · ${addedTitle(m, g)}` : ""}`;
    if (ksf) Object.assign(a, { href: ksfUrl(m.map), target: "_blank", rel: "noopener noreferrer" });
    else toMapPage(a, m.map);
    const text = el("span", "mb-tile-text");
    const meta = el("span", "mb-tile-meta", [m.added ? rowDate(m.added) : null, m.tier != null ? `t${m.tier}` : null].filter(Boolean).join(" · "));
    const mine = m.done ? mbMine(ksf ? { group: m.mine?.label } : m) : el("span", "mb-tile-todo", "not finished yet");
    text.append(el("span", "surf-map mb-tile-name", m.map), meta, mine);
    a.append(thumb(ksf ? ksfPicOf(m.map) : m.image, m.map), text);
    li.append(a);
    return li;
  }
  const mbKey = (q) => String(q || "").trim().toLowerCase().replace(/\s+/g, "_").slice(0, 64);
  const MB_FLIPS = { tierLow: ["tierHigh", "lowest tier", "highest tier"], played: ["playedLeast", "most played", "least played"], newest: ["newestOld", "newest", "oldest"] };
  const mbPathNow = (g) => g.path + (g.view.q ? `?q=${encodeURIComponent(g.view.q)}` : "");
  function renderMaps(d, body, g) {
    const mbView = g.view;
    const all = d.maps;
    const parts = [];
    const mineOk = !d.mineError;
    if (isOwner && mineOk && g === MBS.momentum) {
      const line = el("div", "mb-rand");
      const lv = d.level || 1;
      line.append(randomButton(), el("span", "surf-all-note", `a ranked map at my level (${tierSpan(Math.max(1, lv - 1), lv)}) i haven't finished yet. its page has the wr ▶ to learn the route`));
      parts.push(line);
    }
    const now = Date.now();
    const month = (m) => now - m.added < 31 * 864e5;
    const newest = [...all].filter((m) => m.added && !m.beta).sort((a, b) => b.added - a.added).slice(0, MB_NEW);
    if (newest.length) {
      const strip = el("ol", "mb-new");
      strip.setAttribute("aria-label", "newest maps");
      strip.append(...newest.map((m) => mbTile(m, g)));
      parts.push(el("h2", "surf-sub", newest.every(month) ? "new this month" : "newest maps"), strip);
    }
    parts.push(el("h2", "surf-sub", "all maps"));
    const search = el("input", "mm-vs-input mb-search");
    search.type = "search";
    search.maxLength = 64;
    search.spellcheck = false;
    search.autocomplete = "off";
    search.placeholder = "search maps (like kraken)";
    search.setAttribute("aria-label", "search maps by name");
    search.value = mbView.q;
    let typing = 0;
    search.addEventListener("input", () => {
      clearTimeout(typing);
      typing = setTimeout(() => {
        mbView.q = mbKey(search.value);
        if (mapsShown() && mb === g) history.replaceState(history.state, "", mbPathNow(g));
        draw();
      }, 120);
    });
    parts.push(search);
    const group = (label, key, options) => {
      const box = el("div", "surf-sort mb-group");
      box.setAttribute("role", "group");
      box.setAttribute("aria-label", label);
      box.append(el("span", "mb-label", label));
      for (const [k, text, title] of options) {
        const b = el("button", "more", text);
        b.type = "button";
        if (title) b.title = title;
        b.dataset.key = k;
        b.setAttribute("aria-pressed", String(mbView[key] === k));
        b.addEventListener("click", () => {
          mbView[key] = key === "sort" && MB_FLIPS[k] && mbView.sort === k ? MB_FLIPS[k][0] : k;
          for (const x of box.querySelectorAll("button")) x.setAttribute("aria-pressed", String(x.dataset.key === mbView[key]));
          if (key === "sort") flipButtons();
          draw();
        });
        box.append(b);
      }
      return box;
    };
    const tiers = [...new Set(all.map((m) => m.tier).filter((t) => t != null))].sort((a, b) => a - b);
    const filters = el("div", "mb-filters");
    const betas = all.filter((m) => m.beta).length;
    filters.append(group("tier", "tier", [["all", "all"], ...tiers.map((t) => [String(t), `t${t}`])]), group("kind", "kind", [["all", "all"], ["linear", "linear", "one run from start to end"], ["staged", "staged", "split into stages, each also run on its own"], ...betas ? [["beta", "beta", "maps still being tested on momentum that i've finished"]] : []]));
    if (mineOk) filters.append(group("mine", "mine", [["all", "all"], ["done", "finished by me"], ["todo", "not finished"]]));
    const sorts = group("sort", "sort", [["name", "name"], ["tierLow", "lowest tier"], ["played", "most played"], ["newest", "newest"]]);
    const flipButtons = () => {
      for (const [k, [other, text, otherText]] of Object.entries(MB_FLIPS)) {
        const b = sorts.querySelector(`[data-key="${k}"]`), flipped = mbView.sort === other;
        b.textContent = flipped ? otherText : text;
        b.title = `${flipped ? otherText : text} first; click again for ${flipped ? text : otherText} first`;
        b.setAttribute("aria-pressed", String(flipped || mbView.sort === k));
      }
    };
    flipButtons();
    filters.append(sorts);
    parts.push(filters);
    const note = el("p", "surf-all-note mb-count");
    note.setAttribute("aria-live", "polite");
    const list = el("ol", "surf-list mb-list");
    const more = el("button", "more mb-more");
    more.type = "button";
    more.addEventListener("click", () => {
      mbView.shown += MB_CHUNK;
      draw(true);
    });
    const pickBox = el("div", "mb-pick");
    const pickBtn = el("button", "more", "[random map]");
    pickBtn.type = "button";
    pickBtn.title = "picks one of the maps below (the search and filters count)";
    const picked = el("ol", "surf-list mb-picked");
    picked.setAttribute("aria-live", "polite");
    picked.setAttribute("aria-label", "random map");
    picked.hidden = true;
    let had = /* @__PURE__ */ new Set();
    pickBtn.addEventListener("click", () => {
      let left = shown2.filter((m2) => !had.has(m2.key));
      if (!left.length) {
        const last = [...had].at(-1);
        had = /* @__PURE__ */ new Set();
        left = shown2.filter((m2) => m2.key !== last);
      }
      const m = left[Math.floor(Math.random() * left.length)];
      if (!m) return;
      had.add(m.key);
      picked.replaceChildren(mbRow(m, g));
      picked.hidden = false;
      pickBtn.textContent = "[another one]";
      track("random map", m.map);
    });
    pickBox.append(pickBtn, picked);
    parts.push(note, pickBox, list, more);
    const byName = (a, b) => a.key.localeCompare(b.key);
    const ORDERS = { name: byName, tierLow: (a, b) => (a.tier ?? 99) - (b.tier ?? 99) || byName(a, b), tierHigh: (a, b) => (b.tier ?? -1) - (a.tier ?? -1) || byName(a, b), played: (a, b) => (b.finishers ?? -1) - (a.finishers ?? -1) || byName(a, b), playedLeast: (a, b) => (a.finishers ?? 1e12) - (b.finishers ?? 1e12) || byName(a, b), newest: (a, b) => (b.added || 0) - (a.added || 0) || byName(a, b), newestOld: (a, b) => (a.added || 1e15) - (b.added || 1e15) || byName(a, b) };
    const doneAll = all.filter((m) => m.done).length;
    let shown2 = [];
    function draw(append = false) {
      if (!append) {
        mbView.shown = MB_CHUNK;
        const { tier, kind, mine, q } = mbView;
        shown2 = all.filter((m) => (tier === "all" || String(m.tier) === tier) && (kind === "all" || (kind === "beta" ? m.beta : m.type === kind)) && (mine === "all" || !mineOk || (mine === "done" ? m.done : !m.done)) && (!q || mapNames.mapHas(m.key, q))).sort(ORDERS[mbView.sort] || byName);
        had.clear();
        picked.replaceChildren();
        picked.hidden = true;
        pickBtn.textContent = "[random map]";
        pickBox.hidden = shown2.length < 2;
        const filtered = shown2.length !== all.length;
        const doneHere = shown2.filter((m) => m.done).length;
        note.textContent = !mineOk ? `${filtered ? `${fmt(shown2.length)} of ` : ""}${fmt(all.length)} maps (couldn't load which ones i've finished right now)` : filtered ? `${fmt(shown2.length)} of ${fmt(all.length)} maps · ${fmt(doneHere)} of them finished by me` : `${fmt(all.length - betas)} maps${betas ? ` + ${fmt(betas)} beta` : ""} · ${fmt(doneAll)} finished by me`;
        if (!shown2.length) {
          const clear = el("button", "more", "[clear the search and filters]");
          clear.type = "button";
          clear.addEventListener("click", () => {
            Object.assign(mbView, { tier: "all", kind: "all", mine: "all", q: "" });
            search.value = "";
            filters.querySelectorAll(".mb-group:not(:last-child) button").forEach((x) => x.setAttribute("aria-pressed", String(x.dataset.key === "all")));
            draw();
          });
          const none = el("li", "surf-none", "no maps like that ");
          none.append(clear);
          list.replaceChildren(none);
        } else list.replaceChildren();
      }
      const from = list.querySelectorAll(".surf-item").length;
      list.append(...shown2.slice(from, mbView.shown).map((m) => mbRow(m, g)));
      const left = shown2.length - Math.min(shown2.length, mbView.shown);
      more.hidden = left <= 0;
      more.textContent = `[show more · ${fmt(left)} left]`;
    }
    draw();
    body.replaceChildren(...parts);
  }
  const isOwner = (() => {
    try {
      return document.documentElement.dataset.app !== "nobody" || /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
    } catch {
      return false;
    }
  })();
  const rolled = /* @__PURE__ */ new Set();
  function pickRandom(d) {
    const lv = d.level || 1;
    const open2 = d.maps.filter((m) => m.ranked && !m.done && m.tier != null);
    for (const [lo, hi] of [[lv - 1, lv], [lv - 2, lv + 1], [1, 99]]) {
      const fits = open2.filter((m2) => m2.tier >= lo && m2.tier <= hi);
      if (!fits.length) continue;
      let fresh = fits.filter((m2) => !rolled.has(m2.key) && m2.key !== mp?.map);
      if (!fresh.length) {
        fits.forEach((m2) => rolled.delete(m2.key));
        fresh = fits.filter((m2) => m2.key !== mp?.map);
        if (!fresh.length) fresh = fits;
      }
      const m = fresh[Math.floor(Math.random() * fresh.length)];
      rolled.add(m.key);
      const tiers = fits.map((x) => x.tier);
      return { map: m.map, range: tierSpan(Math.min(...tiers), Math.max(...tiers)) };
    }
    return null;
  }
  function randomButton(text = "[random map for me]", how = "push") {
    const b = el("button", "more mb-rand-btn", text);
    b.type = "button";
    b.title = "a ranked map at my level i haven't finished yet, on its page";
    b.addEventListener("click", () => {
      if (b.disabled) return;
      b.disabled = true;
      b.textContent = "[picking one…]";
      const done = (label = text) => {
        b.disabled = false;
        b.textContent = label;
      };
      loadMaps().then((d) => {
        if (d.mineError) throw new Error("mine");
        const pick = pickRandom(d);
        if (!pick) return done("[i've finished every ranked map :o]");
        done();
        track("random map", pick.map);
        openMapPage(pick.map, { how, from: how === "push" ? b : null });
        history.replaceState({ ...history.state, randomMap: pick.range }, "");
        randomStrip(pick.range);
      }).catch(() => {
        done("[couldn't pick one :( try again]");
        setTimeout(() => b.isConnected && !b.disabled && (b.textContent = text), 2500);
      });
    });
    return b;
  }
  function randomStrip(range) {
    if (!mp || !isOwner) return;
    mpSection.querySelector(".mb-rand-strip")?.remove();
    const box = el("div", "mb-rand-strip");
    box.append(el("span", "", `a random ${typeof range === "string" ? `${range} ` : ""}map i haven't finished yet: press ▶ by the world record to learn the route`), randomButton("[another one]", "replace"));
    mpSection.querySelector(".mp-sub")?.after(box);
  }
  {
    const links = $("mb-links");
    const all = mapsLink("[all surf maps]", "more");
    all.title = "every surf map on momentum mod, with the ones i've finished, new maps, filters and a search";
    links.append(all);
    if (isOwner) links.append(randomButton());
    $("ksf-mb-links").append(mapsLink("[all ksf maps]", "more", MBS.ksf));
  }
  const ME_KEY = "surf-me";
  const cleanMe = (x) => x && Number.isInteger(x.id) && x.id >= 0 && typeof x.alias === "string" && x.alias ? { id: x.id, alias: x.alias.slice(0, 64), avatar: typeof x.avatar === "string" && /^https:\/\//.test(x.avatar) ? x.avatar : null } : null;
  let me = null;
  const readMe = () => {
    try {
      me = cleanMe(JSON.parse(localStorage.getItem(ME_KEY) || "null"));
    } catch {
      me = null;
    }
  };
  readMe();
  const meRows = [];
  function setMe(who) {
    me = cleanMe(who);
    try {
      if (me) localStorage.setItem(ME_KEY, JSON.stringify(me));
      else localStorage.removeItem(ME_KEY);
    } catch {
    }
    drawMe();
  }
  function drawMe() {
    document.querySelectorAll(".mm-me-btn").forEach(meButtonState);
    meRows.forEach((draw) => draw());
  }
  window.addEventListener("storage", (ev) => {
    if (ev.key !== ME_KEY) return;
    readMe();
    drawMe();
  });
  function meButton(d) {
    const u = d?.user;
    if (!u || !Number.isInteger(u.id)) return [];
    if (d.self) return [];
    if (me?.id === u.id && (me.alias !== u.alias || me.avatar !== (u.avatar || null))) setMe(u);
    const b = el("button", "more mm-me-btn");
    b.type = "button";
    b.dataset.id = String(u.id);
    b._who = { id: u.id, alias: u.alias, avatar: u.avatar };
    b.addEventListener("click", () => {
      const was = me?.id === u.id;
      setMe(was ? null : b._who);
      if (!was && !(soloTool === "stats" && pbShownId === u.id)) window.open(statsPage(u.id), "_blank", "noopener");
    });
    meButtonState(b);
    return [b];
  }
  function meButtonState(b) {
    const on = me?.id === Number(b.dataset.id);
    const name = b._who.alias;
    const tick = el("span", "mm-me-tick", "✓ ");
    tick.setAttribute("aria-hidden", "true");
    b.replaceChildren("[", ...on ? [tick] : [], "that's me]");
    b.setAttribute("aria-pressed", String(on));
    b.title = on ? `remembered as you in this browser, so the player boxes here offer "use ${name}". press again to forget` : `remember ${name} as you, in this browser only: the player boxes here then fill you in with one tap, and your stats open on a page of their own`;
  }
  function meRow(form, input, out, run, into = null) {
    const row2 = el("div", "mm-me");
    row2.hidden = true;
    if (into) into.prepend(row2);
    else form.after(row2);
    let drawn = "";
    const draw = () => {
      const show = !!me && !out.querySelector('.mm-me-btn[aria-pressed="true"]');
      const focused = row2.contains(document.activeElement) && document.activeElement.matches(":focus-visible");
      row2.hidden = !show;
      if (!show) {
        if (focused) (out.querySelector(".mm-me-btn") || input).focus();
        return;
      }
      const key = JSON.stringify(me);
      if (key === drawn) return;
      drawn = key;
      const id = String(me.id);
      const use = el("button", "mm-me-use");
      use.type = "button";
      use.title = `look up ${me.alias} (remembered as you in this browser)`;
      if (me.avatar) use.append(avatar(me.avatar, "mm-me-pic"));
      use.append(el("span", "mm-me-name", `use ${me.alias}`));
      use.addEventListener("click", () => {
        input.value = id;
        run(id);
      });
      const forget = el("button", "more", "[forget]");
      forget.type = "button";
      forget.title = `stop remembering ${me.alias} in this browser`;
      forget.setAttribute("aria-label", `forget ${me.alias}`);
      forget.addEventListener("click", () => setMe(null));
      row2.replaceChildren(use, forget);
    };
    meRows.push(draw);
    new MutationObserver(draw).observe(out, { childList: true });
    draw();
  }
  meRow($("mm-pb-form"), pbInput, pbOut, (id) => runPb(id));
  meRow($("mm-rec-form"), recInput, recOut, (id) => runRec(id));
  meRow($("mm-comp-form"), compInput, compOut, (id) => runComp(id));
  meRow($("mm-depth-form"), dpInput, dpOut, (id) => runDepth(id));
  meRow($("mm-vs-form"), vsInput, vsOut, (id) => runCompare(id), vsPeople);
  meRows.push(drawRecent);
  drawRecent();
  const FOLLOW_KEY = "surf-following";
  const FOLLOW_CUT_KEY = "surf-following-cut";
  const FOLLOW_MAX = 30;
  const cleanFollow = (x) => {
    const w = cleanMe(x);
    return w && { ...w, seen: Number.isFinite(x.seen) ? x.seen : Date.now() };
  };
  const readFollowing = () => {
    try {
      const list = JSON.parse(localStorage.getItem(FOLLOW_KEY) || "[]");
      const out = [];
      for (const x of Array.isArray(list) ? list : []) {
        const f = cleanFollow(x);
        if (f && !out.some((o) => o.id === f.id)) out.push(f);
      }
      return out.slice(0, FOLLOW_MAX);
    } catch {
      return [];
    }
  };
  let following = readFollowing();
  const saveFollowing = () => {
    try {
      if (following.length) localStorage.setItem(FOLLOW_KEY, JSON.stringify(following));
      else localStorage.removeItem(FOLLOW_KEY);
    } catch {
    }
  };
  const isFollowed = (id) => following.some((f) => f.id === id);
  let followAnswer = null;
  let followCut = {};
  let followAsked = false;
  function setFollow(who, on) {
    const w = cleanMe(who);
    if (!w) return;
    const was = following.find((f) => f.id === w.id);
    following = following.filter((f) => f.id !== w.id);
    if (on) following.push({ ...w, seen: was?.seen ?? Date.now() });
    saveFollowing();
    followChanged();
  }
  function followChanged() {
    document.querySelectorAll(".mm-follow-btn").forEach(followButtonState);
    drawFollowing();
  }
  window.addEventListener("storage", (ev) => {
    if (ev.key !== FOLLOW_KEY) return;
    following = readFollowing();
    followChanged();
  });
  function followButton(d) {
    const u = d?.user;
    if (!u || !Number.isInteger(u.id) || d.self) return [];
    const f = following.find((x) => x.id === u.id);
    const now = cleanMe(u);
    if (f && now && (f.alias !== now.alias || f.avatar !== now.avatar)) {
      Object.assign(f, now);
      saveFollowing();
      drawFollowing();
    }
    const b = el("button", "more mm-follow-btn");
    b.type = "button";
    b.dataset.id = String(u.id);
    b._who = { id: u.id, alias: u.alias, avatar: u.avatar };
    b.setAttribute("aria-label", `follow ${u.alias}`);
    b.addEventListener("click", () => {
      const on = isFollowed(u.id);
      if (!on && following.length >= FOLLOW_MAX) {
        b._full = true;
        followButtonState(b);
        clearTimeout(b._fullTimer);
        b._fullTimer = setTimeout(() => {
          b._full = false;
          followButtonState(b);
        }, 2500);
        return;
      }
      setFollow(b._who, !on);
    });
    followButtonState(b);
    return [b];
  }
  function followButtonState(b) {
    const on = isFollowed(Number(b.dataset.id));
    const star = el("span", "mm-follow-star", on ? "★" : "☆");
    star.setAttribute("aria-hidden", "true");
    b.replaceChildren("[", star, b._full && !on ? ` you follow ${FOLLOW_MAX} already]` : on ? " following]" : " follow]");
    b.setAttribute("aria-pressed", String(on));
    const name = b._who.alias;
    b.title = on ? `you follow ${name}: their new pbs show up under “following”. press again to unfollow` : `follow ${name}: their new pbs, on momentum mod and ksf, show up under “following”` + (following.length >= FOLLOW_MAX ? `. you follow ${FOLLOW_MAX} players already: unfollow someone first` : "");
  }
  function compareWith(f) {
    vsInput.value = String(f.id);
    jumpToTool("compare");
    runCompare(String(f.id));
  }
  function loadFollowing() {
    if (followAsked || !following.length || soloTool || framedReplay) return;
    followAsked = true;
    let cut = {};
    try {
      cut = JSON.parse(sessionStorage.getItem(FOLLOW_CUT_KEY) || "{}") || {};
    } catch {
    }
    followCut = Object.fromEntries(following.map((f) => [f.id, Math.min(f.seen, Number.isFinite(cut[f.id]) ? cut[f.id] : Infinity)]));
    try {
      sessionStorage.setItem(FOLLOW_CUT_KEY, JSON.stringify(followCut));
    } catch {
    }
    drawFollowing();
    const ids = following.map((f) => f.id).sort((a, b) => a - b);
    fetch(`/api/surf?recent=${ids.join(",")}${me ? `&vs=${me.id}` : ""}`).then((r) => r.json()).then((d) => {
      if (!Array.isArray(d?.players)) throw new Error(d?.error || "no players");
      followAnswer = d;
      following = readFollowing();
      for (const f of following) {
        const p = d.players.find((x) => x.id === f.id);
        const newest = Math.max(0, ...(p?.pbs || []).map((x) => x.date || 0));
        if (newest > f.seen) f.seen = newest;
      }
      saveFollowing();
    }).catch(() => followAnswer = { players: [], failed: true }).finally(drawFollowing);
  }
  function followPb(x, { lead = false, isNew = false, whose, who = null }) {
    const li = el("li", `surf-follow-pb${lead ? " lead" : ""}${isNew ? " new" : ""}`);
    const okMap = /^[\w.-]{1,64}$/.test(x.map || "");
    const map = okMap ? mapPageLink(x.map, x.map, who) : el("span", "", x.map || "a map");
    map.classList.add("surf-follow-map");
    map.classList.remove("more", "mp-link");
    let pic = thumb(x.image, x.map);
    if (okMap) {
      const a = mapPageLink(x.map, "", who);
      a.className = "surf-follow-pic-link";
      a.tabIndex = -1;
      a.setAttribute("aria-hidden", "true");
      a.append(pic);
      pic = a;
    }
    const place = x.rank === 1 ? chip("wr", "surf-follow-wr") : x.rank ? chip(`#${fmt(x.rank)}`, "dim") : null;
    if (place && lead && x.rank > 1 && x.total) place.append(el("span", "surf-chip-of", ` /${fmt(x.total)}`));
    if (place) place.title = x.rank === 1 ? "the world record" : `rank ${fmt(x.rank)}${x.total ? ` of ${fmt(x.total)}` : ""} on ${x.map}`;
    const time = el("span", "surf-follow-time", x.time);
    let vs = null;
    if (x.vs && typeof x.vs.diff === "number") {
      const d = x.vs.diff;
      vs = d > 0 ? chip(`beat ${whose} time by ${secs(d)}`, "surf-follow-beat") : d < 0 ? chip(`${secs(-d)} behind ${whose} time`, "dim surf-follow-behind") : chip(`tied ${whose} time`, "dim");
      vs.title = `${x.time} vs ${whose} ${x.vs.time}`;
    }
    const when = x.date ? el("span", "surf-follow-when", ago(x.date)) : null;
    if (when) when.title = shortDate(x.date);
    const body = el("div", "surf-follow-body");
    if (lead) {
      const top = el("div", "surf-follow-line");
      top.append(map, ...x.tier != null ? [chip(`t${x.tier}`, "dim")] : [], ...x.status === "beta" ? [chip("beta", "dim")] : []);
      const mid = el("div", "surf-follow-line");
      mid.append(time, ...place ? [place] : []);
      const low = el("div", "surf-follow-line");
      low.append(...vs ? [vs] : [], ...when ? [when] : []);
      body.append(top, mid, ...low.childNodes.length ? [low] : []);
    } else {
      const line = el("div", "surf-follow-line");
      line.append(map, time, ...place ? [place] : [], ...when ? [when] : []);
      if (vs) li.title = vs.textContent;
      body.append(line);
    }
    li.append(pic, body);
    return li;
  }
  const followNewest = (p) => Math.max(0, ...(p?.pbs || []).map((x) => x.date || 0));
  const FOLLOW_ROWS = 3;
  function drawFollowing() {
    const box = $("surf-follow");
    if (!following.length) {
      const had = box.contains(document.activeElement);
      box.hidden = true;
      box.replaceChildren();
      if (had) $("surf-tools").querySelector('.surf-tab[aria-selected="true"]')?.focus();
      return;
    }
    const focused = box.contains(document.activeElement) && document.activeElement.dataset.follow;
    const focusedAt = [...box.querySelectorAll(".surf-follow-who")].findIndex((li) => li.contains(document.activeElement));
    const whose = followAnswer?.vs === "you" ? "your" : "my";
    let fresh = 0;
    const cards = following.map((f, i) => {
      const p = followAnswer?.players?.find((x) => x.id === f.id);
      const cut = followCut[f.id] ?? f.seen;
      const news = (p?.pbs || []).filter((x) => x.date && x.date > cut);
      fresh += news.length;
      const li = el("li", `surf-follow-who${news.length ? " has-new" : ""}`);
      li.dataset.id = String(f.id);
      const top = el("div", "surf-follow-top");
      const name = el("button", "surf-follow-name");
      name.type = "button";
      name.dataset.follow = String(f.id);
      if (f.avatar) name.append(avatar(f.avatar, "surf-follow-pic"));
      name.append(el("span", "surf-follow-alias", f.alias));
      name.title = `compare ${f.alias} with me`;
      name.addEventListener("click", () => compareWith(f));
      top.append(name);
      if (news.length) top.append(chip(`${news.length} new`, "surf-follow-count"));
      const un = el("button", "more surf-follow-un");
      un.type = "button";
      un.dataset.follow = `un${f.id}`;
      un.append(el("span", "mm-follow-star", "★"), el("span", "surf-follow-un-text", " unfollow"));
      un.setAttribute("aria-label", `unfollow ${f.alias}`);
      un.title = `stop following ${f.alias} in this browser`;
      un.addEventListener("click", () => setFollow(f, false));
      top.append(un);
      li.append(top);
      const list2 = el("ul", "surf-follow-pbs");
      const note = (text) => list2.append(el("li", "surf-follow-note", text));
      if (!followAnswer) note(followAsked ? "checking for new pbs…" : "followed just now: their new pbs show up here when you come back");
      else if (followAnswer.failed) note("couldn't check for new pbs right now :(");
      else if (!p) note("followed just now: their new pbs show up here when you come back");
      else if (!p.pbs) note("couldn't check their pbs right now :(");
      else if (!p.pbs.length) note("no surf pbs yet");
      else {
        const shownPbs = news.length ? news : [p.pbs[0]];
        list2.append(...shownPbs.map((x, k) => followPb(x, { lead: k === 0, isNew: !!news.length, whose, who: f })));
        const earlier = p.pbs.filter((x) => !shownPbs.includes(x)).slice(0, Math.max(0, FOLLOW_ROWS - shownPbs.length));
        if (earlier.length) {
          list2.append(el("li", "surf-follow-earlier", news.length ? "before that" : "earlier"));
          list2.append(...earlier.map((x) => followPb(x, { whose, who: f })));
        }
      }
      li.append(list2);
      const acts = el("div", "surf-follow-acts");
      const cmp = el("button", "surf-follow-act", "compare");
      cmp.type = "button";
      cmp.title = `compare ${f.alias} with me`;
      cmp.addEventListener("click", () => compareWith(f));
      const stats = el("a", "surf-follow-act", "their stats ↗");
      stats.href = statsPage(f.id);
      stats.target = "_blank";
      stats.rel = "noopener";
      stats.title = `${f.alias}'s stats (find your stats), in a new tab`;
      stats.setAttribute("aria-label", `${f.alias}'s stats, opens in a new tab`);
      acts.append(cmp, stats);
      li.append(acts);
      return { li, at: news.length ? 2e15 + followNewest(p) : followNewest(p), i };
    });
    if (followAnswer) cards.sort((a, b) => b.at - a.at || a.i - b.i);
    const players = cards.map((c) => c.li);
    const head = el("div", "surf-follow-head");
    head.append(el("h3", "surf-sub", "following"));
    head.append(el("span", "surf-follow-n", `${following.length} player${following.length === 1 ? "" : "s"}`));
    if (fresh) {
      head.append(el("span", "surf-follow-fresh", `${fresh} new since your last visit`));
      const seen = el("button", "more surf-follow-seen", "[mark as seen]");
      seen.type = "button";
      seen.title = "stop showing these as new";
      seen.addEventListener("click", () => {
        for (const f of following) followCut[f.id] = Math.max(followCut[f.id] ?? 0, f.seen);
        try {
          sessionStorage.setItem(FOLLOW_CUT_KEY, JSON.stringify(followCut));
        } catch {
        }
        drawFollowing();
        $("surf-follow").querySelector(".surf-follow-name")?.focus();
      });
      head.append(seen);
    }
    const list = el("ul", "surf-follow-list");
    list.append(...players);
    box.replaceChildren(head, list);
    box.hidden = false;
    if (focused) {
      const again = box.querySelector(`[data-follow="${focused}"]`);
      if (again) again.focus();
      else box.querySelector(`.surf-follow-who:nth-child(${Math.min(Math.max(1, focusedAt + 1), following.length)}) .surf-follow-name`)?.focus();
    }
  }
  const GOALS_KEY = "surf-goals";
  const GOALS_MAX = 12;
  const GOAL_MAPS_MAX = 6;
  const GOAL_KINDS = [["place", "a place on a map"], ["time", "a time on a map"], ["points", "a points total"], ["maps", "a number of maps"]];
  const GOAL_PLACES = [["g1", "g1"], ["g2", "g2"], ["g3", "g3"], ["g4", "g4"], ["g5", "g5"], ["g6", "g6"], ["top10", "top 10"], ["wr", "the wr"]];
  const placeName = (p) => GOAL_PLACES.find(([k]) => k === p)?.[1] || p;
  const ownerBrowser = () => {
    try {
      return document.documentElement.dataset.app !== "nobody";
    } catch {
      return false;
    }
  };
  const cleanGoal = (g) => {
    if (!g || typeof g !== "object" || !GOAL_KINDS.some(([k]) => k === g.kind) || typeof g.id !== "string") return null;
    const out = { id: g.id.slice(0, 40), kind: g.kind, made: Number.isFinite(g.made) ? g.made : Date.now() };
    if (g.kind === "place" || g.kind === "time") {
      if (!/^[a-z0-9_.-]{1,64}$/.test(g.map || "")) return null;
      out.map = g.map;
    }
    if (g.kind === "place" && !GOAL_PLACES.some(([k]) => k === g.place)) return null;
    if (g.kind === "place") out.place = g.place;
    if (g.kind === "time" && !(g.secs > 0 && g.secs < 36e3)) return null;
    if (g.kind === "time") out.secs = Math.round(g.secs * 1e3) / 1e3;
    if ((g.kind === "points" || g.kind === "maps") && !(Number.isInteger(g.value) && g.value > 0 && g.value < 1e7)) return null;
    if (g.kind === "points" || g.kind === "maps") out.value = g.value;
    return out;
  };
  const allGoals = () => {
    try {
      const v = JSON.parse(localStorage.getItem(GOALS_KEY) || "{}");
      return v && typeof v === "object" && !Array.isArray(v) ? v : {};
    } catch {
      return {};
    }
  };
  const readGoals = (key) => Array.isArray(allGoals()[key]) ? allGoals()[key].map(cleanGoal).filter(Boolean).slice(0, GOALS_MAX) : [];
  const writeGoals = (key, list) => {
    const all = allGoals();
    if (list.length) all[key] = list;
    else delete all[key];
    try {
      localStorage.setItem(GOALS_KEY, JSON.stringify(all));
    } catch {
    }
  };
  const goalKey = (g) => g.kind === "place" ? `${g.map}:${g.place}` : g.map;
  const shortClock = (t) => clock(t).replace(/\.000$/, "");
  const readClock = (v) => {
    const m = /^(?:(\d+):)?(\d+(?:\.\d{1,3})?)$/.exec(String(v || "").trim());
    if (!m || m[1] && Number(m[2]) >= 60) return null;
    return Number(m[1] || 0) * 60 + Number(m[2]);
  };
  const goalMapNames = /* @__PURE__ */ new Set();
  let goalList = null;
  function goalMaps(m) {
    if (!goalList) {
      goalList = el("datalist");
      goalList.id = "surf-goal-maps";
      document.body.append(goalList);
    }
    const add = (name) => {
      const n = String(name || "").toLowerCase();
      if (!/^[\w.-]{1,64}$/.test(n) || goalMapNames.has(n)) return;
      goalMapNames.add(n);
      const o = el("option");
      o.value = n;
      goalList.append(o);
    };
    for (const r of [...Object.values(m?.bestBy || {}).flat(), ...m?.recent || [], ...m?.topMaps || []]) add(r.map);
    rfLoadMaps().then((maps) => (maps || []).forEach((x) => add(x.map)));
  }
  function goalsBox(who, box) {
    const key = who ? String(who.id) : /^\d+$/.test(document.documentElement.dataset.app) ? document.documentElement.dataset.app : "me";
    const w = W(who);
    const answers = /* @__PURE__ */ new Map();
    let m = null;
    let adding = false;
    let goals = readGoals(key);
    function ask() {
      const keys = [...new Set(goals.filter((g) => g.map).map(goalKey))].filter((k) => !answers.has(k) || answers.get(k)?.retry).sort();
      if (!keys.length) return;
      keys.forEach((k) => answers.set(k, null));
      fetch(`/api/surf?goals=${encodeURIComponent(keys.join(","))}${who ? `&user=${encodeURIComponent(who.id)}` : ""}`).then((r) => r.json()).then((d) => {
        if (!d?.goals) throw new Error(d?.error || "no goals");
        keys.forEach((k) => answers.set(k, d.goals[k] || { error: true }));
      }).catch(() => keys.forEach((k) => answers.set(k, { error: true, retry: true }))).finally(draw);
    }
    function state(g) {
      const pts = sysPts(m?.points);
      const st = m?.stats;
      if (g.kind === "points" || g.kind === "maps") {
        const n = g.kind === "points" ? pts?.total : st?.mapsCompleted;
        if (typeof n !== "number") return { done: false, progress: null, left: "…", sub: m ? "not known right now" : "" };
        const done2 = n >= g.value;
        const what = g.kind === "points" ? "points" : "maps";
        return { done: done2, progress: Math.min(1, n / g.value), left: done2 ? "done" : `${fmt(g.value - n)} ${what} to go`, sub: g.kind === "points" ? `${w.my} points (${PTS_SYSTEMS[ptsSys].name}): ${fmt(n)}${pts.partial ? " so far (still being filled in)" : ""}` : `${w.ive} finished ${fmt(n)} surf maps` };
      }
      const a = answers.get(goalKey(g));
      if (!a) return { done: false, progress: null, left: "…", sub: "checking…" };
      if (a.missing) return { done: false, progress: 0, left: "", sub: `couldn't find ${g.map} on momentum mod` };
      if (a.error) return { done: false, progress: null, left: "", sub: "couldn't check it right now :(" };
      const pb = a.pb;
      const wr = timeSecs(a.wr || "") || null;
      const near = (t2) => pb && t2 != null && wr != null && pb.secs > wr ? Math.max(0, Math.min(1, 1 - (pb.secs - t2) / (pb.secs - wr))) : pb && t2 ? Math.min(1, t2 / pb.secs) : 0;
      const mine = pb ? `${w.my} pb ${pb.time} (${pb.rank === 1 ? "the wr" : `rank ${fmt(pb.rank)}${a.total ? ` of ${fmt(a.total)}` : ""}${pb.group && pb.group !== "wr" && pb.group !== "top 10" ? `, ${pb.group}` : ""}`})` : "not finished yet";
      if (g.kind === "time") {
        const done2 = !!pb && pb.secs <= g.secs;
        return { done: done2, progress: done2 ? 1 : near(g.secs), left: done2 ? "done" : pb ? `${secs(Math.round((pb.secs - g.secs) * 1e3) / 1e3)} faster` : "not finished yet", sub: `${mine}${a.wr ? ` · wr ${a.wr}` : ""}` };
      }
      const t = a.target;
      const done = !!a.done;
      const gap = pb && t?.secs != null ? Math.round((pb.secs - t.secs) * 1e3) / 1e3 : null;
      const gain = byVal(a, "gain");
      const left = done ? "done" : [gap > 0 ? `${secs(gap)} faster` : !pb ? "not finished yet" : "", gain ? `+${points(gain)}` : ""].filter(Boolean).join(" · ");
      const needs = t && !done ? ` · ${placeName(t.place)} needs ${t.time ? `${t.time} or faster` : "a faster time"} (rank ${fmt(t.rank)})` : "";
      return { done, progress: done ? 1 : near(t?.secs ?? null), left, sub: `${mine}${needs}` };
    }
    function goalName(g, done) {
      const name = el("span", "goal-name");
      if (done) {
        const tick = el("span", "goal-tick", "✓ ");
        tick.setAttribute("aria-hidden", "true");
        name.append(tick);
      }
      const map = () => {
        const a = mapPageLink(g.map, g.map, who);
        a.classList.remove("more", "mp-link");
        a.classList.add("goal-map");
        return a;
      };
      if (g.kind === "place") name.append(`${placeName(g.place)} on `, map());
      else if (g.kind === "time") name.append(`under ${shortClock(g.secs)} on `, map());
      else if (g.kind === "points") name.append(`reach ${fmt(g.value)} points`);
      else name.append(`finish ${fmt(g.value)} maps`);
      return name;
    }
    const goalText = (g) => g.kind === "place" ? `${placeName(g.place)} on ${g.map}` : g.kind === "time" ? `under ${shortClock(g.secs)} on ${g.map}` : g.kind === "points" ? `reach ${fmt(g.value)} points` : `finish ${fmt(g.value)} maps`;
    function remove(g) {
      const i = goals.findIndex((x) => x.id === g.id);
      goals = goals.filter((x) => x.id !== g.id);
      writeGoals(key, goals);
      draw();
      const left = box.querySelectorAll(".goal-x");
      (left[Math.min(i, left.length - 1)] || box.querySelector(".goal-add"))?.focus();
    }
    const form = el("form", "goal-form");
    form.hidden = true;
    form.noValidate = true;
    const kind = el("select", "mm-vs-input goal-kind");
    kind.setAttribute("aria-label", "kind of goal");
    for (const [k, text] of GOAL_KINDS) {
      const o = el("option", "", text);
      o.value = k;
      kind.append(o);
    }
    const mapIn = el("input", "mm-vs-input goal-map-in");
    mapIn.type = "text";
    mapIn.maxLength = 64;
    mapIn.spellcheck = false;
    mapIn.autocomplete = "off";
    mapIn.placeholder = "map (e.g. surf_utopia)";
    mapIn.setAttribute("aria-label", "map");
    mapIn.setAttribute("list", "surf-goal-maps");
    const place = el("select", "mm-vs-input goal-place");
    place.setAttribute("aria-label", "place");
    for (const [k, text] of GOAL_PLACES) {
      const o = el("option", "", text);
      o.value = k;
      place.append(o);
    }
    place.value = "g2";
    const value = el("input", "mm-vs-input goal-value");
    value.type = "text";
    value.maxLength = 12;
    value.autocomplete = "off";
    const go = el("button", "mm-vs-go", "add");
    go.type = "submit";
    const cancel = el("button", "more goal-cancel", "[cancel]");
    cancel.type = "button";
    const err = el("p", "surf-error goal-err");
    err.hidden = true;
    err.setAttribute("role", "alert");
    form.append(kind, mapIn, place, value, go, cancel, err);
    const fields = () => {
      const k = kind.value;
      mapIn.hidden = k !== "place" && k !== "time";
      place.hidden = k !== "place";
      value.hidden = k === "place";
      value.inputMode = k === "time" ? "decimal" : "numeric";
      value.placeholder = k === "time" ? "time (e.g. 1:30)" : k === "points" ? "points (e.g. 3,000)" : "maps (e.g. 200)";
      value.setAttribute("aria-label", k === "time" ? "time to beat (minutes:seconds)" : k === "points" ? "points to reach" : "maps to finish");
      err.hidden = true;
    };
    kind.addEventListener("change", fields);
    fields();
    cancel.addEventListener("click", () => {
      adding = false;
      draw();
      box.querySelector(".goal-add")?.focus();
    });
    form.addEventListener("submit", (ev) => {
      ev.preventDefault();
      const fail = (text, field) => {
        err.textContent = text;
        err.hidden = false;
        field?.focus();
      };
      const g = { id: `g${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`, kind: kind.value, made: Date.now() };
      if (g.kind === "place" || g.kind === "time") {
        let n = mapNames.typedName(mapIn.value);
        if (!/^[\w.-]{1,64}$/.test(n)) return fail("put in a map's name, like surf_utopia", mapIn);
        if (!goalMapNames.has(n) && !n.startsWith("surf_")) n = `surf_${n}`;
        if (!goalMapNames.has(n)) n = mapNames.toMomentum(n);
        g.map = n;
        if (goals.filter((x) => x.map).length >= GOAL_MAPS_MAX && !goals.some((x) => x.map === n)) return fail(`up to ${GOAL_MAPS_MAX} goals on maps: clear one first`, mapIn);
      }
      if (g.kind === "place") g.place = place.value;
      if (g.kind === "time") {
        g.secs = readClock(value.value);
        if (!g.secs) return fail("put in a time like 1:30 or 45.5", value);
      }
      if (g.kind === "points" || g.kind === "maps") {
        g.value = Number(value.value.replace(/[,\s_]/g, ""));
        if (!Number.isInteger(g.value) || g.value <= 0 || g.value >= 1e7) return fail(`put in a number of ${g.kind}, like ${g.kind === "points" ? "3000" : "200"}`, value);
      }
      const clean = cleanGoal(g);
      if (!clean) return fail("that goal doesn't look right", kind);
      if (goals.some((x) => goalText(x) === goalText(clean))) return fail(`${w.i} already have that one`, kind);
      if (goals.length >= GOALS_MAX) return fail(`up to ${GOALS_MAX} goals: clear one first`, kind);
      goals = [...goals, clean];
      writeGoals(key, goals);
      adding = false;
      mapIn.value = value.value = "";
      ask();
      draw();
      box.querySelector(".goal-add")?.focus();
    });
    const content = el("div", "goal-content");
    box.replaceChildren(content, form);
    function draw() {
      goals = readGoals(key);
      const head = el("div", "goal-head");
      head.append(el("h3", "surf-sub", "goals"));
      const add = el("button", "more goal-add", adding ? "[adding…]" : "[+ add a goal]");
      add.type = "button";
      add.disabled = adding;
      add.addEventListener("click", () => {
        adding = true;
        goalMaps(m || (who ? null : lastMomentum));
        draw();
        kind.focus();
      });
      head.append(add);
      const states = goals.map((g) => [g, state(g)]);
      const doneN = states.filter(([, s]) => s.done).length;
      if (doneN > 1) {
        const clearDone = el("button", "more goal-clear-done", `[clear ${doneN} done]`);
        clearDone.type = "button";
        clearDone.addEventListener("click", () => {
          const ids = new Set(states.filter(([, s]) => s.done).map(([g]) => g.id));
          goals = goals.filter((g) => !ids.has(g.id));
          writeGoals(key, goals);
          draw();
          box.querySelector(".goal-add")?.focus();
        });
        head.append(clearDone);
      }
      const parts = [head];
      if (!goals.length && !adding) parts.push(el("p", "surf-all-note goal-none", `set ${who ? "yourself" : "myself"} a target: a group, the top 10 or a time on a map, a points total or a number of maps. kept on this computer only`));
      if (goals.length) {
        const list = el("ol", "goal-list");
        for (const [g, s] of states) {
          const li = el("li", `goal${s.done ? " done" : ""}`);
          const top = el("div", "goal-top");
          const left = el("span", "goal-left", s.left);
          const x = el("button", "more goal-x", s.done ? "[clear]" : "✕");
          x.type = "button";
          x.setAttribute("aria-label", `${s.done ? "clear the done goal" : "remove the goal"}: ${goalText(g)}`);
          x.title = s.done ? "done: clear it" : "remove this goal";
          x.addEventListener("click", () => remove(g));
          top.append(goalName(g, s.done), left, x);
          const bar = el("span", "comp-bar goal-bar");
          const fill = el("i");
          fill.style.width = `${Math.round((s.progress ?? 0) * 1e3) / 10}%`;
          bar.append(fill);
          bar.setAttribute("role", "progressbar");
          bar.setAttribute("aria-label", goalText(g));
          bar.setAttribute("aria-valuemin", "0");
          bar.setAttribute("aria-valuemax", "100");
          if (s.progress != null) bar.setAttribute("aria-valuenow", String(Math.round(s.progress * 100)));
          li.append(top, bar);
          if (s.sub) li.append(el("p", "goal-sub", s.sub));
          list.append(li);
        }
        parts.push(list);
      }
      form.hidden = !adding;
      content.replaceChildren(...parts);
    }
    return { who, box, update(next) {
      if (next && !next.error) m = next;
      if (box.hidden) return;
      ask();
      draw();
    }, redraw() {
      if (!box.hidden && box.isConnected) draw();
    } };
  }
  let ownGoals = null;
  ptsRedraws.set("goals", () => {
    ownGoals?.redraw();
    pbGoals?.redraw();
  });
  function myGoals(m) {
    if (!ownerBrowser()) return;
    ownGoals ||= goalsBox(null, $("momentum-goals"));
    $("momentum-goals").hidden = false;
    ownGoals.update(m);
  }
  function pbGoalsShow() {
    if (!pbGoals?.box.isConnected || !pbGoals.box.hidden) return;
    pbGoals.box.hidden = false;
    pbGoals.update(null);
  }
  let closeAsked = false;
  function closeCallRow(r, who = null) {
    const li = recImproveRow(r, who);
    const a = li.querySelector(".surf-row");
    if (a.tagName === "A" && /^[\w.-]{1,64}$/.test(r.map || "")) {
      a.href = mpPath(r.map, who?.id ?? null);
      a.removeAttribute("target");
      a.removeAttribute("rel");
      a.title = `${r.map}: its page here, with ${who ? "your" : "my"} pb, the leaderboard and replays`;
      a.addEventListener("click", (ev) => {
        if (ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.button) return;
        ev.preventDefault();
        openMapPage(r.map, { from: a, player: who?.id ?? null });
      });
    }
    return li;
  }
  function loadCloseCalls(m) {
    if (closeAsked || !m?.saving) return;
    closeAsked = true;
    fetch("/api/surf?closecalls=1").then((r) => r.json()).then((d) => {
      const list = Array.isArray(d?.maps) ? d.maps : [];
      if (!list.length) return;
      const draw = () => $("momentum-close-list").replaceChildren(...list.map((r) => closeCallRow(r)));
      draw();
      ptsRedraws.set("closecalls", draw);
      $("momentum-close-note").textContent = "my maps where i'm closest to the next group or rank: how much faster i'd need to be and the points it'd give, easiest first";
      $("momentum-close-block").hidden = false;
    }).catch(() => {
    });
  }
  const TOOLS = { find: "search-my-maps", compare: "compare", stats: "find-your-stats", recommend: "recommend", completion: "completion", depth: "in-depth", replays: "replay-finder", analyzer: "replay-analyzer" };
  const TOOL_KEY = "surf-tool";
  const toolTabs = [...document.querySelectorAll("#surf-tools .surf-tab")];
  let tool = "find";
  let toolShown = null;
  function showTool(name, { focus = false, remember = true } = {}) {
    if (!TOOLS[name]) return;
    if (name === "completion" && compSettings.hidden) name = "find";
    tool = name;
    for (const t of toolTabs) {
      const on = t.dataset.tab === name;
      t.setAttribute("aria-selected", String(on));
      t.tabIndex = on ? 0 : -1;
      $(t.getAttribute("aria-controls")).hidden = !on;
      if (on && focus) t.focus();
    }
    const frame = name === "analyzer" && $("tool-analyzer").querySelector("iframe[data-src]");
    if (frame && !frame.getAttribute("src")) frame.src = frame.dataset.src;
    if (name === "completion") compAuto();
    if (name === "recommend") recAuto();
    if (remember) try {
      localStorage.setItem(TOOL_KEY, name);
    } catch {
    }
    toolShown?.(name);
  }
  try {
    if (TOOLS[localStorage.getItem(TOOL_KEY)]) showTool(localStorage.getItem(TOOL_KEY), { remember: false });
  } catch {
  }
  toolTabs.forEach((t, i) => {
    t.addEventListener("click", () => showTool(t.dataset.tab));
    t.addEventListener("keydown", (ev) => {
      const shown2 = toolTabs.filter((x) => !x.hidden);
      const n = shown2.length;
      const at = shown2.indexOf(t);
      const j = { ArrowRight: at + 1, ArrowLeft: at - 1 + n, Home: 0, End: n - 1 }[ev.key];
      if (j == null) return;
      ev.preventDefault();
      showTool(shown2[j % n].dataset.tab, { focus: true });
    });
  });
  const toolLink = (name = tool) => name === "replays" ? rfLink() : name === "recommend" && recWho ? `${location.origin}/surf?recommend=${encodeURIComponent(recWho)}` : name === "completion" && compWho ? `${location.origin}/surf?completion=${encodeURIComponent(compWho)}` : name === "depth" && dpWho ? `${location.origin}/surf?in-depth=${encodeURIComponent(dpWho)}` : name === "compare" && vsWho ? `${location.origin}/surf?compare=${vsWho.id}${vsWho.with ? `&with=${vsWho.with.id}` : ""}` : name === "stats" && pbShownId != null ? `${location.origin}/surf?stats=${encodeURIComponent(String(pbShownId))}` : `${location.origin}/surf?${TOOLS[name]}`;
  const aloneLink = (name = tool) => {
    const u = new URL(toolLink(name));
    u.searchParams.set("alone", "");
    return u.pathname + u.search.replace(/=(?=&|$)/g, "");
  };
  {
    const b = $("surf-tools-link");
    const link = () => soloTool ? location.origin + aloneLink() : toolLink();
    b.addEventListener("pointerenter", () => b.title = `copy a link straight to this tab: ${link()}`);
    b.addEventListener("click", async () => {
      let ok = false;
      try {
        await navigator.clipboard.writeText(link());
        ok = true;
      } catch {
      }
      if (!ok) prompt("copy this link:", link());
      b.textContent = ok ? "copied ✓" : "copy link";
      setTimeout(() => b.textContent = "copy link", 1600);
    });
  }
  for (const name of Object.keys(TOOLS)) {
    if (name === "analyzer") continue;
    const a = el("a", "replay-analyzer-open", "open on its own page →");
    a.href = aloneLink(name);
    const fresh = () => a.href = aloneLink(name);
    a.addEventListener("pointerenter", fresh);
    a.addEventListener("focus", fresh);
    a.addEventListener("click", fresh);
    const p = el("p", "surf-all-note surf-alone-link");
    p.append(a);
    $(`tool-${name}`).append(p);
  }
  let soloTool = (() => {
    try {
      const params = new URL(location.href).searchParams;
      if (!params.has("alone") || framedReplay) return null;
      return Object.keys(TOOLS).find((k) => params.has(TOOLS[k]) || k === "stats" && (params.has("stats") || params.has("pb"))) || null;
    } catch {
      return null;
    }
  })();
  if (soloTool === "analyzer") location.replace("/replayanalyzer");
  else if (soloTool === "completion" && compSettings.hidden) location.replace("/surf");
  else if (soloTool) {
    document.documentElement.classList.add("surf-alone");
    const sub = $("surf-subtitle");
    sub.replaceChildren("surf tools · ");
    const all = el("a", "", "see all of /surf");
    sub.append(all);
    sub.after($("surf-tools"));
    let first = true;
    toolShown = (name) => {
      soloTool = name;
      const label = $(toolTabs.find((t) => t.dataset.tab === name).id).textContent;
      const own = name === "stats" && pbPageTitle;
      document.querySelector("main .title").textContent = own ? own.h : label;
      document.title = own ? own.t : `${label} · surf`;
      all.href = toolLink(name).replace(location.origin, "");
      if (!first) try {
        history.replaceState(history.state, "", aloneLink(name));
      } catch {
      }
      first = false;
    };
    showTool(soloTool, { remember: false });
  }
  if (soloTool && myFind) {
    const note = $("tool-find").querySelector(".surf-all-note");
    const mineBox = myFind.firstElementChild;
    const whose = el("p", "surf-all-note mm-find-whose");
    note.after(whose);
    let showMine = false;
    let theirs = null;
    const drawWhose = () => {
      const yours = !!me && !showMine;
      if (yours && theirs?.id !== me.id) {
        const who = { id: me.id, alias: me.alias, you: true };
        const load = allLoader(who);
        theirs = { id: me.id, box: mapFinder({ load: () => load().then((m) => m.maps), who }) };
      }
      const box = yours ? theirs.box : mineBox;
      if (myFind.firstElementChild !== box) {
        const typing = myFind.contains(document.activeElement);
        myFind.replaceChildren(box);
        if (typing) box.querySelector("input")?.focus();
      }
      note.textContent = `start typing a map's name (like surr for surf_surreal) and pick it to see ${yours ? "your" : "my"} stats, pbs and replays on it`;
      whose.hidden = !me;
      if (!me) return;
      const b = el("button", "more", yours ? "[search mine instead]" : `[search yours (${me.alias})]`);
      b.type = "button";
      b.addEventListener("click", () => {
        showMine = !showMine;
        drawWhose();
        whose.querySelector("button")?.focus();
      });
      whose.replaceChildren(yours ? `your maps, as ${me.alias} (remembered as you in this browser) · ` : "my maps · ", b);
    };
    meRows.push(drawWhose);
    drawWhose();
  }
  function jumpToTool(name, input) {
    showTool(name, { remember: false });
    requestAnimationFrame(() => {
      $("surf-tools").scrollIntoView({ block: "start" });
      if (input && !input.value) input.focus({ preventScroll: true });
    });
  }
  let jumpToAnalyzer = false;
  try {
    jumpToAnalyzer = new URL(location.href).searchParams.has("replay-analyzer") || location.hash === "#replay-analyzer";
  } catch {
  }
  $("mm-pb-form").addEventListener("submit", (ev) => {
    ev.preventDefault();
    runPb(pbInput.value);
  });
  let jumpToPb = false;
  let jumpToFind = false;
  try {
    const params = new URL(location.href).searchParams;
    const q = params.get("stats") || params.get("pb");
    jumpToPb = params.has("find-your-stats") || params.has("stats") || params.has("pb") || location.hash === "#stats";
    jumpToFind = params.has("search-my-maps") || location.hash === "#search-my-maps";
    if (q) {
      pbInput.value = q;
      runPb(q, params.get("map") || "");
    }
  } catch {
  }
  function showCompareBox() {
    if ($("momentum").hidden) return;
    if (jumpToFind) jumpToTool("find", $("mm-find").querySelector("input"));
    else if (jumpToPb) jumpToTool("stats", pbInput);
    else if (jumpToRec) jumpToTool("recommend", recInput);
    else if (jumpToComp) jumpToTool("completion");
    else if (jumpToDepth) jumpToTool("depth", dpInput);
    else if (jumpToCompare) jumpToTool("compare", vsInput);
    else if (jumpToReplays) jumpToTool("replays", rfMap);
    else if (jumpToAnalyzer) jumpToTool("analyzer");
    jumpToFind = jumpToPb = jumpToCompare = jumpToReplays = jumpToAnalyzer = jumpToRec = jumpToComp = jumpToDepth = false;
  }
  let cardsLoad = null;
  const loadCards = () => cardsLoad ||= loadScript("/surf-cards.js").then(() => window.surfCards({ CARD_INK, KIND_WORDS, PTS_SYSTEMS, fmt, kindWord, ptsOf, shortDate, vsLabel, $ptsSys: () => ptsSys }), (err) => {
    cardsLoad = null;
    throw err;
  });
  const compareCard = (o) => loadCards().then((m) => m.compareCard(o));
  const pbCard = (o) => loadCards().then((m) => m.pbCard(o));
  const CARD_INK = { text: "#ece5e1", soft: "#c9bfba", muted: "#9b8d88", faint: "#7a6e6a", site: "#8d807c", gold: "#f0be5a", pink: "232, 137, 216", blue: "111, 182, 232" };
  function fileSlug(s, fallback = "") {
    const t = String(s || "").toLowerCase().normalize("NFKD").replace(/[^\w.-]+/g, "-").replace(/-{2,}/g, "-").replace(/^[-.]+|[-.]+$/g, "").slice(0, 60);
    return t || fallback;
  }
  function cardPics(src, map) {
    const wide = (u) => isKsfPic(u) ? `/_vercel/image?url=${encodeURIComponent(u)}&w=640&q=75` : u;
    return [...new Set([myPic(map), wide(src), wide(ksfPic(map))].filter(Boolean))];
  }
  function pngOf(canvas) {
    return new Promise((resolve, reject) => {
      try {
        canvas.toBlob((b) => b ? resolve(b) : reject(new Error("no picture")), "image/png");
      } catch (err) {
        reject(err);
      }
    });
  }
  async function cardPng(make) {
    try {
      return await pngOf(await make({ picture: true }));
    } catch {
      return pngOf(await make({ picture: false }));
    }
  }
  function canCopyPicture() {
    return typeof ClipboardItem === "function" && typeof navigator.clipboard?.write === "function";
  }
  function canSharePicture(file) {
    try {
      return matchMedia("(pointer: coarse)").matches && !!navigator.canShare?.({ files: [file] });
    } catch {
      return false;
    }
  }
  function downloadPicture(blob, name) {
    const url = URL.createObjectURL(blob);
    const a = el("a");
    a.href = url;
    a.download = name;
    a.hidden = true;
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 3e4);
  }
  function pictureActs(make, name, what) {
    const box = el("span", "surf-pic-acts");
    const status = el("span", "sr-only");
    status.setAttribute("role", "status");
    const timers = /* @__PURE__ */ new Map();
    const say = (b, text, back, heard = text) => {
      b.textContent = text;
      status.textContent = heard;
      clearTimeout(timers.get(b));
      if (back) timers.set(b, setTimeout(() => b.textContent = back, 2200));
    };
    const busy = (b, on) => on ? b.setAttribute("aria-disabled", "true") : b.removeAttribute("aria-disabled");
    const SAVE = "[save picture]";
    const save = el("button", "more surf-pic-btn", SAVE);
    save.type = "button";
    save.title = `${what} as a picture to share (1200×630 png)`;
    let ready = null;
    const share = async (file) => {
      try {
        await navigator.share({ files: [file], title: what });
        ready = null;
        say(save, "[shared ✓]", SAVE, "shared");
      } catch (err) {
        if (err?.name === "AbortError") {
          ready = null;
          return say(save, SAVE, null, "");
        }
        if (err?.name === "NotAllowedError" && ready !== file) {
          ready = file;
          return say(save, "[tap again to share]", null, "the picture is ready: press again to share it");
        }
        ready = null;
        downloadPicture(file, file.name);
        say(save, "[saved ✓]", SAVE, `saved ${file.name}`);
      }
    };
    save.addEventListener("click", async () => {
      if (save.hasAttribute("aria-disabled")) return;
      if (ready) return share(ready);
      busy(save, true);
      say(save, "[making it…]", null, "making the picture…");
      try {
        const blob = await cardPng(make);
        const file = new File([blob], name, { type: "image/png" });
        track("save picture", name.replace(/\.png$/, ""));
        busy(save, false);
        if (canSharePicture(file)) return share(file);
        downloadPicture(blob, name);
        say(save, "[saved ✓]", SAVE, `saved ${name}`);
      } catch {
        busy(save, false);
        say(save, "[couldn't make it :( try again]", SAVE, "couldn't make the picture, try again");
      }
    });
    box.append(save);
    if (canCopyPicture()) {
      const COPY = "[copy picture]";
      const copy = el("button", "more surf-pic-btn", COPY);
      copy.type = "button";
      copy.title = `copy ${what} as a picture, to paste somewhere`;
      copy.addEventListener("click", async () => {
        if (copy.hasAttribute("aria-disabled")) return;
        busy(copy, true);
        say(copy, "[copying…]", null, "copying the picture…");
        try {
          await navigator.clipboard.write([new ClipboardItem({ "image/png": cardPng(make) })]);
          track("copy picture", name.replace(/\.png$/, ""));
          say(copy, "[copied ✓]", COPY, "copied the picture");
        } catch {
          say(copy, "[couldn't copy it :(]", COPY, "couldn't copy the picture");
        }
        busy(copy, false);
      });
      box.append(copy);
    }
    box.append(status);
    return box;
  }
  const KEYS_OFF_KEY = "surf-keys-off";
  let keysOff = false;
  try {
    keysOff = localStorage.getItem(KEYS_OFF_KEY) === "1";
  } catch {
  }
  let keysHelp = null;
  const typingIn = (n) => n instanceof Element && (n.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(n.tagName));
  const shownTabs = () => toolTabs.filter((t) => !t.hidden);
  const toolsShown = () => !mp && !mapsShown() && $("surf-tools").getClientRects().length > 0;
  const toolBox = (name) => ({ find: $("mm-find").querySelector("input"), compare: vsInput, stats: pbInput, recommend: recInput, completion: $("mm-comp-input"), depth: dpInput, replays: rfMap })[name] || null;
  const randomShown = () => [...document.querySelectorAll(".mb-rand-btn")].find((b) => b.getClientRects().length && !b.disabled) || null;
  function markKeys() {
    shownTabs().forEach((t, i) => keysOff || i > 8 ? t.removeAttribute("aria-keyshortcuts") : t.setAttribute("aria-keyshortcuts", String(i + 1)));
    toolTabs.filter((t) => t.hidden).forEach((t) => t.removeAttribute("aria-keyshortcuts"));
    for (const [sel, key] of [['a[href="/surf/maps"]', "M"], [".mb-rand-btn", "R"]]) {
      document.querySelectorAll(sel).forEach((n) => keysOff ? n.removeAttribute("aria-keyshortcuts") : n.setAttribute("aria-keyshortcuts", key));
    }
  }
  function openKeysHelp(from = document.activeElement) {
    if (keysHelp || framedReplay) return;
    const overlay = el("div", "keys-overlay");
    const box = el("div", "keys-box");
    box.setAttribute("role", "dialog");
    box.setAttribute("aria-modal", "true");
    box.setAttribute("aria-labelledby", "keys-title");
    box.tabIndex = -1;
    const title = el("h2", "keys-title", "keyboard shortcuts");
    title.id = "keys-title";
    const x = el("button", "rv-close keys-close", "×");
    x.type = "button";
    x.setAttribute("aria-label", "close");
    x.addEventListener("click", () => closeKeysHelp());
    const key = (k, what, label) => {
      const li = el("li");
      const kb = el("kbd", "", k);
      if (label) kb.setAttribute("aria-label", label);
      li.append(kb, el("span", "", what));
      return li;
    };
    const tools = el("ul", "keys-list");
    shownTabs().forEach((t, i) => tools.append(key(String(i + 1), t.textContent)));
    const page = el("ul", "keys-list");
    page.append(key("/", "type in the open tool (or search all maps)", "slash"), key("m", "all surf maps"), ...isOwner ? [key("r", "random map for me")] : [], key("esc", "back to /surf from a map or all maps", "escape"), key("?", "this list", "question mark"));
    const cols = el("div", "keys-cols");
    const col = (head, list) => {
      const c = el("div", "keys-col");
      c.append(el("h3", "keys-sub", head), list);
      return c;
    };
    cols.append(col("tools (on /surf)", tools), col("anywhere here", page));
    const also = el("p", "keys-note", "they do nothing while you're typing in a box. replays have their own: space play / pause, ← → a second (shift: 5), , . a tick, f fullscreen, h hide the controls. the music: space pauses it, - / + volume.");
    const toggle = el("button", "more keys-toggle");
    toggle.type = "button";
    const drawToggle = () => {
      toggle.textContent = keysOff ? "[turn them back on]" : "[turn them off]";
      toggle.setAttribute("aria-pressed", String(keysOff));
      toggle.title = keysOff ? "the shortcuts are off in this browser" : "turn the shortcuts off in this browser (this list stays here)";
      box.classList.toggle("off", keysOff);
    };
    toggle.addEventListener("click", () => {
      keysOff = !keysOff;
      try {
        if (keysOff) localStorage.setItem(KEYS_OFF_KEY, "1");
        else localStorage.removeItem(KEYS_OFF_KEY);
      } catch {
      }
      drawToggle();
      markKeys();
    });
    drawToggle();
    const offNote = el("p", "keys-note keys-off-note", "the shortcuts are off in this browser.");
    box.append(x, title, offNote, cols, also, toggle);
    overlay.append(box);
    overlay.addEventListener("click", (ev) => ev.target === overlay && closeKeysHelp());
    overlay.addEventListener("keydown", (ev) => {
      if (ev.key === "Escape" || ev.key === "?" && !ev.ctrlKey && !ev.metaKey && !ev.altKey) {
        ev.preventDefault();
        ev.stopPropagation();
        closeKeysHelp();
      }
    });
    document.body.append(overlay);
    const inerted = [...document.body.children].filter((n) => n !== overlay && !n.inert);
    inerted.forEach((n) => n.inert = true);
    keysHelp = { overlay, from, inerted };
    x.focus();
  }
  function closeKeysHelp() {
    if (!keysHelp) return;
    const { overlay, from, inerted } = keysHelp;
    keysHelp = null;
    overlay.remove();
    inerted.forEach((n) => n.inert = false);
    if (from?.isConnected && from !== document.body) from.focus({ preventScroll: true });
  }
  if (!framedReplay) {
    const line = el("p", "surf-keys");
    const open2 = el("button", "more", "[keyboard shortcuts]");
    open2.type = "button";
    open2.addEventListener("click", () => openKeysHelp(open2));
    line.append(open2);
    document.querySelector("main .site-links")?.before(line);
    markKeys();
    new MutationObserver(markKeys).observe($("mm-comp-title"), { attributes: true, attributeFilter: ["hidden"] });
    for (const s of [mpSection, MBS.momentum.section, MBS.ksf.section]) new MutationObserver(markKeys).observe(s, { childList: true, subtree: true });
    document.addEventListener("keydown", (ev) => {
      if (keysHelp && ev.key === "Escape") {
        ev.preventDefault();
        return closeKeysHelp();
      }
      if (keysOff || keysHelp || ev.ctrlKey || ev.metaKey || ev.altKey || ev.isComposing || ev.repeat) return;
      if (openView() || menu || typingIn(ev.target) || typingIn(document.activeElement)) return;
      if (document.querySelector("dialog[open], [role=dialog]:not([hidden]), [aria-modal=true]")) return;
      const k = ev.key;
      if (/^[1-9]$/.test(k)) {
        const tab = shownTabs()[Number(k) - 1];
        if (!tab || !toolsShown()) return;
        ev.preventDefault();
        showTool(tab.dataset.tab);
        const r = $("surf-tools").getBoundingClientRect();
        if (r.top < 0 || r.top > innerHeight - 200) $("surf-tools").scrollIntoView({ block: "start" });
        (toolBox(tab.dataset.tab) || tab).focus({ preventScroll: true });
      } else if (k === "/") {
        const input = mapsShown() ? mb.section.querySelector(".mb-search") : !mp && $("surf-tools").getClientRects().length ? toolBox(tool) : null;
        if (!input?.getClientRects().length) return;
        ev.preventDefault();
        const r = input.getBoundingClientRect();
        if (r.top < 0 || r.bottom > innerHeight) input.scrollIntoView({ block: "center" });
        input.focus({ preventScroll: true });
      } else if ((k === "m" || k === "M") && !ev.shiftKey) {
        if (soloTool || mapsShown()) return;
        ev.preventDefault();
        const from = document.activeElement;
        openMaps({ from: from && from !== document.body && !mpSection.contains(from) ? from : null });
        markKeys();
      } else if ((k === "r" || k === "R") && !ev.shiftKey) {
        const b = randomShown();
        if (!b) return;
        ev.preventDefault();
        b.click();
      } else if (k === "Escape") {
        if (ev.defaultPrevented) return;
        if (mp) {
          ev.preventDefault();
          leaveMapPage();
        } else if (mapsShown()) {
          ev.preventDefault();
          leaveMaps();
        }
      } else if (k === "?") {
        ev.preventDefault();
        openKeysHelp();
      }
    });
  }
  let allData = null;
  let allFor = null;
  const loadAll = () => {
    const m = lastMomentum;
    const now = m && JSON.stringify([m.places, (m.recent || []).map((r) => [r.map, r.time])]);
    if (now !== allFor) allData = null;
    allFor = now;
    const ask = (more = "") => fetch(`/api/surf?all=1${more}`).then((r) => r.json()).catch(() => ({}));
    return allData ||= ask().then(async (d) => {
      if (!behind(d?.momentum?.maps, m)) return d;
      const newer = await ask(asNow());
      return newer?.momentum?.maps ? newer : d;
    }).then((d) => {
      if ((!d?.ksf?.maps || !d?.momentum?.maps) && allFor === now) allData = null;
      return d || {};
    });
  };
  function ksfRow(r, w) {
    const name = el("span", "surf-map", r.map);
    name.title = r.map;
    const li = row({ href: r.url, image: r.image, altImage: r.altImage, map: r.map, middle: [name, ...r.tier != null ? [chip(`t${r.tier}`, "dim")] : [], ...r.time ? [ksfTimesChip(r, w)] : [], ...r.label ? [groupTimesChip(r.label, r.map, { ksf: r }, w)] : [], ...r.points != null ? [chip(`${fmt(r.points)} points`)] : [], ...r.replay ? [ksfReplayChip(r, w)] : []], date: r.date ? rowDate(r.date) : "", dateTitle: r.date ? `${shortDate(r.date)} · ${ago(r.date)}` : "" });
    li.querySelector(".surf-mid").classList.add("one-line");
    return li;
  }
  function ksfReplayChip(r, w = W(null)) {
    const c = chip("▶ replay", "ksf-replay");
    c.tabIndex = 0;
    c.setAttribute("role", "link");
    c.title = `watch ${w.my} run on ${r.map}`;
    const open2 = (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      const file = /\/replays\/[^/]+\/([\w.-]+\.rec)$/.exec(r.replay)?.[1];
      if (!file) window.open(r.replay, "_blank", "noopener");
      else if (ev.ctrlKey || ev.metaKey) window.open(`/replay/ksf/${encodeURIComponent(r.map)}/${file}`, "_blank", "noopener");
      else openKsf(r.map, file, c);
      track("ksf replay", r.map);
    };
    c.addEventListener("click", open2);
    c.addEventListener("keydown", (ev) => {
      if (ev.key === "Enter") open2(ev);
    });
    return c;
  }
  function allRowsKsf(k, w) {
    return k.maps.map((r) => ksfRow(r, w));
  }
  function allRowsMomentum(m) {
    return m.maps.map((r) => momentumRow(r));
  }
  const shown = { ksf: /* @__PURE__ */ new Set(), momentum: /* @__PURE__ */ new Set() };
  function setupAll(name, key, makeRows, note) {
    const btn = $(`${name}-all-btn`);
    const box = $(`${name}-all`);
    const list = $(`${name}-all-list`);
    const scroller = list.parentElement;
    let filled = false;
    scroller.addEventListener("scroll", () => scroller.classList.toggle("at-end", scroller.scrollTop + scroller.clientHeight >= scroller.scrollHeight - 2), { passive: true });
    btn.addEventListener("click", async () => {
      if (!box.hidden) {
        box.hidden = true;
        btn.textContent = "[show all maps i've completed]";
        return;
      }
      if (!filled) {
        btn.textContent = "[loading…]";
        btn.disabled = true;
        const d = (await loadAll())[key];
        btn.disabled = false;
        if (!d || d.error || !d.maps) {
          btn.textContent = "[couldn't load them right now, try again]";
          allData = null;
          return;
        }
        const rest = { ...d, maps: d.maps.filter((r) => !shown[name].has(r.map)) };
        list.replaceChildren(...rest.maps.length ? makeRows(rest) : [el("li", "surf-none", "nothing else yet")]);
        $(`${name}-all-note`).textContent = note(d, [...shown[name]].filter((m) => d.maps.some((r) => r.map === m)).length);
        filled = true;
      }
      box.hidden = false;
      scroller.scrollTop = 0;
      scroller.classList.toggle("scrolls", scroller.scrollHeight > scroller.clientHeight + 1);
      scroller.classList.remove("at-end");
      btn.textContent = "[hide]";
    });
  }
  const andAbove = (n) => n ? `, minus the ${n} above` : "";
  setupAll("ksf", "ksf", allRowsKsf, (d, n) => d.maps.length < d.total ? `my last ${d.maps.length} of ${d.total} completed maps${andAbove(n)}, newest first` : `all ${d.total} maps i've completed (of ${fmt(d.of)})${andAbove(n)}, newest first`);
  setupAll("momentum", "momentum", allRowsMomentum, (d, n) => d.total == null ? `my last ${d.maps.length} completed surf maps${andAbove(n)} (newest pb first)` : `all ${d.maps.length} surf maps i've completed${andAbove(n)} (newest pb first)`);
  const summary = { momentum: null, ksf: null };
  function momentumSummary(m) {
    const st = m.stats || {};
    const pts = m.points;
    return [st.level != null && `level ${fmt(st.level)}`, st.mapsCompleted != null && `${fmt(st.mapsCompleted)} maps`, sysPts(pts)?.total != null && `${fmt(sysPts(pts).total)} points${pts.partial ? " so far" : ""}`].filter(Boolean);
  }
  function ksfSummary(s) {
    return [s?.globalRank?.rank != null && `#${fmt(s.globalRank.rank)}`, typeof s?.points === "number" && `${fmt(s.points)} points`, typeof s?.completion?.maps?.done === "number" && `${fmt(s.completion.maps.done)} maps`].filter(Boolean);
  }
  function setSummary(game, parts) {
    summary[game] = parts?.length ? parts : null;
    drawSummary();
  }
  function drawSummary() {
    const box = $("surf-summary");
    const halves = order.filter((g) => summary[g] && !hiddenGames.includes(g)).map((g) => {
      const b = el("button", `surf-summary-half surf-summary-${g}`);
      b.type = "button";
      b.append(el("span", "surf-summary-game", g === "momentum" ? "momentum" : NAMES[g]));
      for (const text of summary[g]) {
        const v = el("span", "surf-summary-v");
        v.append(el("span", "surf-summary-sep", "· "), el("b", "", text));
        b.append(v);
      }
      b.title = `go to my ${NAMES[g]} stats`;
      b.addEventListener("click", () => {
        const section = $(g);
        const heading = section.querySelector(".heading");
        section.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" });
        if (heading) {
          heading.tabIndex = -1;
          heading.focus({ preventScroll: true });
        }
      });
      return b;
    });
    box.replaceChildren(...halves);
    box.hidden = !halves.length || !!soloTool;
  }
  const ORDER_KEY = "surf-first";
  const NAMES = { momentum: "momentum mod", ksf: "ksf" };
  const HIDDEN_KEY = "surf-hidden";
  let order = ["momentum", "ksf"];
  let hiddenGames = [];
  function drawOrder() {
    const now = [...document.querySelectorAll("main > .surf-section")].map((s) => s.id);
    if (now.join() !== order.join()) $("surf-loading").after(...order.map($));
    order.forEach((g) => $(g).classList.toggle("off", hiddenGames.includes(g)));
    const shown2 = order.filter((g) => !hiddenGames.includes(g)).map((g) => NAMES[g]);
    if (!soloTool) $("surf-subtitle").textContent = shown2.length ? `my stats from ${shown2.join(" and ")} :3` : "nothing to show here right now :3";
    drawSummary();
  }
  function setOrder(first, hidden) {
    if (NAMES[first]) order = [first, first === "ksf" ? "momentum" : "ksf"];
    if (Array.isArray(hidden)) hiddenGames = hidden.filter((g) => NAMES[g]);
    drawOrder();
  }
  try {
    setOrder(localStorage.getItem(ORDER_KEY), JSON.parse(localStorage.getItem(HIDDEN_KEY) || "null"));
  } catch {
  }
  const LISTS_KEY = "surf-lists-first";
  function setListsFirst(lists) {
    if (!lists || typeof lists !== "object") return;
    for (const g of Object.keys(NAMES)) {
      if (g === "momentum") continue;
      const best = $(`${g}-best-block`);
      const recent = $(`${g}-recent-block`);
      const [first, second] = lists[g] === "activity" ? [recent, best] : [best, recent];
      if (first.nextElementSibling !== second) first.after(second);
    }
  }
  try {
    setListsFirst(JSON.parse(localStorage.getItem(LISTS_KEY) || "null"));
  } catch {
  }
  const LAYOUT_KEY = "surf-layout";
  const SECTION_BLOCKS = { best: "momentum-best-block", close: "momentum-close-block", activity: "momentum-recent-block" };
  function setLayout(layout) {
    if (!layout || typeof layout !== "object") return;
    const blocks = (Array.isArray(layout.sections) ? layout.sections : []).map((k) => SECTION_BLOCKS[k] && $(SECTION_BLOCKS[k])).filter(Boolean);
    for (let i = 1; i < blocks.length; i++) if (blocks[i - 1].nextElementSibling !== blocks[i]) blocks[i - 1].after(blocks[i]);
    const order2 = Array.isArray(layout.tools) ? layout.tools : [];
    const at = (t) => order2.includes(t.dataset.tab) ? order2.indexOf(t.dataset.tab) : order2.length;
    toolTabs.sort((a, b) => at(a) - at(b));
    toolTabs[0].parentElement.append(...toolTabs);
    markKeys();
    let picked = null;
    try {
      picked = localStorage.getItem(TOOL_KEY);
    } catch {
    }
    const linked = soloTool || Object.values(TOOLS).some((n) => new URL(location.href).searchParams.has(n)) || /^#\w/.test(location.hash);
    if (!TOOLS[picked] && !linked) showTool(toolTabs.find((t) => !t.hidden)?.dataset.tab || "find", { remember: false });
  }
  try {
    setLayout(JSON.parse(localStorage.getItem(LAYOUT_KEY) || "null"));
  } catch {
  }
  const COLORS_KEY = "surf-colors";
  const RGB = { pink: "232, 137, 216", purple: "167, 125, 255", blue: "100, 160, 255", mint: "90, 215, 170", gold: "240, 190, 90", red: "240, 100, 110", orange: "250, 150, 80", lime: "170, 220, 90", cyan: "80, 210, 235", silver: "195, 200, 215" };
  const COLOR_LISTS = { "momentum-recent": ["momentum-recent", "momentum-all-list"], "momentum-best": ["momentum-best", "momentum-top-list"], "ksf-recent": ["ksf-recent", "ksf-all-list"], "ksf-best": ["ksf-best"] };
  function setColors(colors) {
    if (!colors || typeof colors !== "object") return;
    for (const [slot, ids] of Object.entries(COLOR_LISTS)) {
      const c = colors[slot] || {};
      for (const id of ids) {
        const list = $(id);
        if (!list) continue;
        if (RGB[c.group]) list.style.setProperty("--grp-rgb", RGB[c.group]);
        if (RGB[c.top]) list.style.setProperty("--pct-rgb", RGB[c.top]);
      }
    }
  }
  try {
    setColors(JSON.parse(localStorage.getItem(COLORS_KEY) || "null"));
  } catch {
  }
  let statsAsked = false;
  function loadMyStats() {
    if (statsAsked || soloTool || framedReplay) return;
    statsAsked = true;
    loadFollowing();
    let age = 0;
    fetch("/api/surf").then((r) => {
      age = Number(r.headers.get("age")) || 0;
      return r.json();
    }).then((d) => {
      if (!d?.ksf && !d?.momentum) throw new Error(d?.error || "no stats");
      $("surf-loading").hidden = true;
      renderKsf(d.ksf);
      renderMomentum(d.momentum);
      refreshStats(d);
      showCompareBox();
      if (age > 300) setTimeout(() => {
        fetch("/api/surf", { cache: "no-cache" }).then((r) => r.json()).then((f) => {
          drawKsf(f?.ksf, d.ksf);
          if (f?.momentum && !f.momentum.error && lastMomentum === d.momentum && JSON.stringify(f.momentum) !== JSON.stringify(d.momentum)) {
            renderMomentum(f.momentum);
          }
        }).catch(() => {
        });
      }, 15e3);
    }).catch((err) => {
      track("load failed", `surf stats: ${String(err?.message || err).slice(0, 60)}`);
      $("surf-loading").textContent = "couldn't load surf stats right now :(";
      $("surf-loading").classList.add("failed");
    });
  }
  if (!framedReplay) {
    fetch("/api/songs?surf=1").then((r) => r.json()).then((d) => {
      setOrder(d.surfFirst, d.surfHidden || []);
      setColors(d.surfColors);
      setBestSortDefault(d.surfBestSort);
      setPtsSite(d.surfPoints);
      setListsFirst(d.surfListsFirst);
      setLayout(d.surfLayout);
      setRecSettings(d.surfRecommend);
      setCompSettings(d.surfCompletion);
      setMyPictures(d.surfPictures);
      try {
        localStorage.setItem(ORDER_KEY, d.surfFirst);
        localStorage.setItem(HIDDEN_KEY, JSON.stringify(d.surfHidden || []));
        if (d.surfColors) localStorage.setItem(COLORS_KEY, JSON.stringify(d.surfColors));
        if (d.surfListsFirst) localStorage.setItem(LISTS_KEY, JSON.stringify(d.surfListsFirst));
        if (d.surfLayout) localStorage.setItem(LAYOUT_KEY, JSON.stringify(d.surfLayout));
      } catch {
      }
    }).catch(() => {
    });
    if (soloTool) {
      const input = { find: $("mm-find").querySelector("input"), compare: vsInput, stats: pbInput, recommend: recInput, replays: rfMap }[soloTool];
      if (input && !input.value) input.focus({ preventScroll: true });
    } else {
      let map = mapOfPath();
      if (!map) {
        try {
          const q = new URL(location.href).searchParams;
          map = q.get("map-page") || (q.has("stats") || q.has("pb") || q.has("find-your-stats") ? null : q.get("map"));
        } catch {
        }
      }
      if (map?.trim()) {
        openMapPage(map, { how: "load", player: playerOfSearch() });
        if (history.state?.randomMap) randomStrip(history.state.randomMap);
      } else if (mapsOfPath()) openMaps({ how: "load", g: mapsOfPath() });
      else loadMyStats();
    }
  }
})();
