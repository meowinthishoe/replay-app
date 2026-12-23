window.surfReplay = (h) => {
  const { MOMENTUM_RUN_CDN, clock, el, errText, fmt, framedReplay, remoteIn, runRemote, setText, shareLink, shortDate, signed, svg, track } = h;
  function recent(cache, hash, limit, load) {
    let job = cache.get(hash);
    if (job) cache.delete(hash);
    else job = load().catch((err) => {
      if (cache.get(hash) === job) cache.delete(hash);
      throw err;
    });
    cache.set(hash, job);
    if (cache.size > limit) cache.delete(cache.keys().next().value);
    return job;
  }
  const fileCache = /* @__PURE__ */ new Map();
  const replayFile = (hash) => recent(fileCache, hash, 2, async () => {
    let status = 0;
    for (const path of [`/surf-runs/${hash}.mtv`, `/surf-runs/copy/${hash}.mtv`]) {
      const res = await fetch(path).catch(() => null);
      if (res?.ok) {
        const buf = await res.arrayBuffer();
        if (buf.byteLength > 16 * 1024 * 1024) throw new Error("This replay is too big to play here.");
        return buf;
      }
      status ||= res?.status || 0;
    }
    throw new Error(status === 404 ? "That replay isn't on Momentum's servers anymore." : "couldn't download the replay");
  });
  let worker = null, jobs = /* @__PURE__ */ new Map(), jobId = 0;
  const readHere = async (hash, kind) => {
    const buf = await replayFile(hash);
    if (!worker) {
      worker = new Worker("/surf-mtv-worker.js", { type: "module" });
      worker.onmessage = ({ data }) => {
        const job = jobs.get(data.id);
        if (!job) return;
        jobs.delete(data.id);
        if (data.error) job.reject(new Error(data.error));
        else job.resolve(data.result);
      };
      worker.onerror = () => {
        for (const job of jobs.values()) job.reject(new Error("couldn't read the replay in this browser"));
        jobs.clear();
        worker = null;
      };
    }
    return new Promise((resolve, reject) => {
      const id = ++jobId;
      jobs.set(id, { resolve, reject });
      worker.postMessage({ id, kind, buf });
    });
  };
  const alwaysHere = () => {
    if (typeof location !== "undefined" && /[?&]read=here(?:&|$)/.test(location.search || "")) return true;
    try {
      return JSON.parse(localStorage.getItem("surf-replay-options") || "{}").readHere === true;
    } catch {
      return false;
    }
  };
  const readOrHere = async (hash, kind, ask) => {
    let d;
    try {
      d = alwaysHere() ? { browser: true } : await ask("");
    } catch (err) {
      return readHere(hash, kind).catch(() => {
        throw err;
      });
    }
    if (!d?.browser) return d;
    try {
      return await readHere(hash, kind);
    } catch (err) {
      console.warn("reading the replay here failed, asking the server", err);
      return ask("&server=1");
    }
  };
  const ksfUrl = (map, file) => `https://ksf.surf/replays/${map}/${file}`;
  const ksfRun = (url) => {
    const m = /^https:\/\/ksf\.surf\/replays\/([\w.-]{1,64})\/([\w.-]{1,120}\.rec)$/i.exec(url || "");
    return m ? { map: m[1].toLowerCase(), file: m[2] } : null;
  };
  const replayHash = (url) => h.replayHash(url) || ksfRun(url)?.file || null;
  const ksfAbouts = /* @__PURE__ */ new Map(), ksfKnown = /* @__PURE__ */ new Map(), ksfCache = /* @__PURE__ */ new Map();
  const ksfAbout = (map, file = "") => recent(ksfAbouts, `${map}/${file}`, 8, async () => {
    const d = await fetch(`/api/surf?ksf-replay=${encodeURIComponent(map)}${file ? `&file=${encodeURIComponent(file)}` : ""}`).then((r) => r.json());
    if (!d || d.error || !d.file) throw new Error(d?.error || "couldn't find that replay");
    for (const r of d.top) if (r.file) ksfKnown.set(r.file, { map: d.map, speed: d.speed, tickrate: d.tickrate, zone: 0, ...r });
    ksfKnown.set(d.file, d);
    return d;
  });
  const ksfFile = (d) => `/surf-runs/ksf/${d.speed}/${d.file}`;
  const loadKsf = ({ map, file }) => recent(ksfCache, file, 4, async () => {
    const d = ksfKnown.get(file) || await ksfAbout(map, file);
    const [res, { readRec }] = await Promise.all([fetch(ksfFile(d)), import("/surf-rec.js")]);
    if (!res.ok) throw new Error(res.status === 404 ? "ksf doesn't have that replay any more" : "couldn't download the replay from ksf");
    return readRec(await res.arrayBuffer(), d);
  });
  function ksfView(d, from = null) {
    const place = (r) => r.rank === 1 ? "ksf world record" : r.rank ? `#${r.rank} on ksf` : "ksf replay";
    const first = d.top.find((r) => r.rank === 1);
    const board = d.top.filter((r) => r.file).map((r) => ({ rank: r.rank, alias: r.player, open: () => openKsf(d.map, r.file, from) }));
    const i = board.findIndex((r) => r.rank === d.rank);
    return { map: d.map, title: `${place(d)}${d.player ? ` by ${d.player}` : ""}${d.time && d.rank ? ` · ${clock(d.time)}` : ""}`, ksf: d, wr: !d.zone && first?.file && first.file !== d.file ? ksfUrl(d.map, first.file) : null, share: `/replay/ksf/${encodeURIComponent(d.map)}/${d.file}`, ...i >= 0 && !d.zone ? { board: { list: board, i } } : {} };
  }
  async function openKsf(map, file = "", from = null, more = {}) {
    load3d();
    try {
      const d = await ksfAbout(map, file);
      return openReplay(ksfUrl(d.map, d.file), { ...ksfView(d, from), ...more }, from);
    } catch (err) {
      return openReplay(null, { map, share: `/replay/ksf/${encodeURIComponent(map)}${file ? `/${file}` : ""}`, error: `couldn't open this ksf replay :( ${errText(err)}` }, from);
    }
  }
  const replayCache = /* @__PURE__ */ new Map();
  const loadReplay = (url) => {
    const hash = replayHash(url), ksf = ksfRun(url);
    if (ksf) return loadKsf(ksf).then((d) => d.run);
    return recent(replayCache, hash, 16, () => readOrHere(hash, "splits", (more) => fetch(`/api/surf?replay=${hash}&v=2${more}`).then((res) => res.json())).then((d) => {
      if (!d || d.error || !Array.isArray(d.points)) throw new Error(d?.error || "couldn't read the replay");
      return d;
    }));
  };
  const MOVE_VERSION = 7;
  const MAP_VERSION = 25;
  const PROP_VERSION = 11;
  const moveCache = /* @__PURE__ */ new Map();
  const loadMove = (url) => {
    const hash = replayHash(url), ksf = ksfRun(url);
    return recent(moveCache, hash, 4, () => (ksf ? loadKsf(ksf).then((d) => ({ ...d.move })) : readOrHere(hash, "move", async (more) => {
      for (let attempt = 0; ; attempt++) {
        try {
          const res = await fetch(`/api/surf?replay=${hash}&move=1&v=${MOVE_VERSION}${more}${attempt ? `&retry=${attempt}` : ""}`);
          if (res.status < 500) return await res.json();
        } catch (err) {
          if (attempt >= 2) throw err;
        }
        if (attempt >= 2) throw new Error("the server didn't answer, try again in a moment");
        await new Promise((resolve) => setTimeout(resolve, 1500 * (attempt + 1)));
      }
    })).then((d) => {
      if (!d || d.error || !Array.isArray(d.x) || typeof d.t0 !== "number") throw new Error(d?.error || "couldn't read the movement");
      const n = d.x.length;
      let from = 0;
      for (let i = 1; i < n && d.t0 + i * d.interval < 0; i++) {
        if (Math.hypot(d.x[i] - d.x[i - 1], d.y[i] - d.y[i - 1], d.z[i] - d.z[i - 1]) >= 200) from = i;
      }
      if (from) {
        for (const k of Object.keys(d)) if (Array.isArray(d[k]) && d[k].length === n) d[k] = d[k].slice(from);
        d.t0 += from * d.interval;
      }
      d.t = d.x.map((_, i) => d.t0 + i * d.interval);
      return d;
    }));
  };
  const recentMaps = /* @__PURE__ */ new Map();
  let storeOK = true;
  const touch = matchMedia("(pointer: coarse)").matches;
  const sharp = (navigator.deviceMemory || (touch ? 0 : 8)) >= 4;
  let bc1 = false;
  const plainMaterials = /* @__PURE__ */ new Set();
  const roomy = !touch && (navigator.deviceMemory || 8) >= 8 && !navigator.connection?.saveData;
  const wantsFull = () => {
    if (touch) return false;
    try {
      return JSON.parse(localStorage.getItem("surf-replay-options") || "{}").fullTextures ?? roomy;
    } catch {
      return roomy;
    }
  };
  let fullWait = 9e3;
  const loadMap = (name, hash, part = "mesh", full = false) => {
    const id = `${name}/${hash}`, key = full ? `${part}-full` : part;
    const mapCache = recentMaps.get(id) || /* @__PURE__ */ new Map();
    recentMaps.delete(id);
    recentMaps.set(id, mapCache);
    if (recentMaps.size > (sharp && !touch ? 2 : 1)) recentMaps.delete(recentMaps.keys().next().value);
    if (!mapCache.has(key)) {
      const props = part === "props";
      const base = `/api/surf?map=${encodeURIComponent(name)}&bsp=${encodeURIComponent(hash || "")}${part !== "mesh" ? `&part=${part}` : ""}&v=${props ? PROP_VERSION : MAP_VERSION}`;
      const stored = () => storeOK ? `&s=1${full ? "&hq=4" : part === "materials" && sharp ? !touch && bc1 && !plainMaterials.has(id) ? "&hq=2" : "&hq=1" : ""}` : "";
      const fetchPart = async (suffix) => {
        for (let attempt = 0; ; attempt++) {
          let res = null, err;
          try {
            const viaStore = !!stored();
            try {
              res = await fetch(base + stored() + suffix + (attempt ? `&retry=${attempt}` : ""));
            } catch (e) {
              if (!viaStore) throw e;
              storeOK = false;
              res = await fetch(base + suffix + (attempt ? `&retry=${attempt}` : ""));
            }
            if (res.ok) return res;
            err = new Error((await res.json().catch(() => null))?.error || `couldn't load the map (${res.status})`);
          } catch (e) {
            err = e;
          }
          if (attempt >= 2 || res && res.status < 500) throw err;
          await new Promise((resolve) => setTimeout(resolve, 1500 * (attempt + 1)));
        }
      };
      mapCache.set(key, fetchPart(props ? "&page=0" : "").then(async (res) => {
        const count = Number(res.headers.get("X-Prop-Pages") || 1);
        if (!props || count === 1) return res.arrayBuffer();
        const id2 = res.headers.get("X-Prop-Set");
        if (!id2 || !Number.isSafeInteger(count) || count < 2) throw new Error("Invalid prop page count");
        const pages = await Promise.all([res.arrayBuffer(), ...Array.from({ length: count - 1 }, async (_, i) => {
          const next = await fetchPart(`&page=${i + 1}&set=${encodeURIComponent(id2)}`);
          if (next.headers.get("X-Prop-Set") !== id2 || Number(next.headers.get("X-Prop-Pages")) !== count) {
            throw new Error("Mismatched prop pages");
          }
          return next.arrayBuffer();
        })]);
        const { mergePropPages } = await import("/surf-prop-pages.js");
        return mergePropPages(pages);
      }).catch((err) => {
        mapCache.delete(key);
        throw err;
      }));
    }
    return mapCache.get(key);
  };
  function swapButton(view) {
    const map = view.map;
    if (!view.share || !map || view.ksf) return null;
    const shared = sharedFromPath(view.share.split("?")[0]);
    if (!shared) return null;
    const track2 = shared[1].toLowerCase();
    const toWr = !(track2 === "wr" || track2.endsWith("_wr"));
    const base = track2 === "pb" || track2 === "wr" ? "" : track2.replace(/_wr$/, "");
    const path = shareLink(map, toWr ? base ? `${base}_wr` : "wr" : base);
    if (!path) return null;
    const what = base ? `${base[0] === "s" ? "stage" : "bonus"} ${base.slice(1)}` : "";
    const b = el("a", "rv-share rv-swap", toWr ? what ? `${what} wr →` : "world record →" : "my pb →");
    b.href = path;
    b.title = toWr ? `watch the world record on ${what || "this map"}` : `watch my pb on ${what || "this map"}`;
    b.addEventListener("click", (ev) => {
      if (ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.button) return;
      ev.preventDefault();
      b.textContent = "loading…";
      openShared(path);
    });
    return b;
  }
  function runner(view, run) {
    const u = view.user || {};
    const share = String(view.share || "");
    const id = [u.id, share.match(/[?&]user=(\d{1,12})(?:&|$)/)?.[1]].map((x) => String(x ?? "")).find((x) => /^\d{1,12}$/.test(x)) || null;
    if (view.ksf) return null;
    if (!id && /^my\b/i.test(String(view.title || ""))) return null;
    const name = String(u.alias || "").trim() || String(run.player || "").trim();
    if (!id && !name) return null;
    return { q: id || name, name };
  }
  const statsLink = (who) => `/surf?stats=${encodeURIComponent(who.q)}`;
  function shareButton(path, loop, at = null) {
    const label = at ? "copy link at this moment" : "copy link";
    const b = el("button", "rv-share", label);
    b.type = "button";
    b.title = at ? "a link that opens this replay at the moment it's at now" : `a link that opens this replay: ${location.origin}${path}`;
    b.addEventListener("click", async () => {
      const when = at ? Math.max(0, Math.round(at() * 100) / 100) : null;
      const base = h.practice.withLoop(path, loop);
      const link = location.origin + base + (when != null ? `${base.includes("?") ? "&" : "?"}t=${when}` : "");
      let ok = false;
      try {
        await navigator.clipboard.writeText(link);
        ok = true;
      } catch {
      }
      if (!ok) prompt("copy this link:", link);
      b.textContent = ok ? when != null ? `copied (${clock(when)}) ✓` : "copied ✓" : label;
      setTimeout(() => b.textContent = label, 1600);
    });
    return b;
  }
  function ownerReadSwitch() {
    let pass = null;
    try {
      pass = localStorage.getItem("ownerPass");
    } catch {
    }
    if (!pass) return null;
    const box = el("span", "rv-owner");
    box.hidden = true;
    const pick = el("select", "rv-share rv-owner-read");
    pick.title = "where replays are read, for everyone who opens one (only you see this)";
    for (const [v, label] of [["auto", "read replays: auto"], ["browser", "read replays: everyone's browser (no server)"], ["server", "read replays: the server"]]) {
      const o = el("option", "", label);
      o.value = v;
      pick.append(o);
    }
    const info = el("span", "rv-owner-cpu", "");
    const min = (ms) => (ms / 6e4).toFixed(ms < 6e5 ? 1 : 0);
    const show = (c) => {
      pick.value = c.replayRead;
      info.textContent = `server time today ${min(c.today)} min · last 30 days ${min(c.last30)} of ${min(c.plan)} min · now: ${c.browser ? "browser" : "server"}`;
      info.title = `auto reads replays in the browser past ${min(c.browserBudget)} min a day; background jobs pause past ${min(c.dayBudget)} min a day or ${min(c.monthBudget)} in 30 days (estimates of what Vercel counts)`;
    };
    const api = async (init) => {
      const res = await fetch("/api/stats?cpu=1", { cache: "no-store", ...init, headers: { "Content-Type": "application/json", "x-owner-pass": pass } });
      const d = await res.json().catch(() => ({}));
      if (!res.ok || !d.cpu) throw new Error(d.message || (res.status === 401 ? "log into /dashboard again" : "something went wrong"));
      return d.cpu;
    };
    api().then((c) => {
      show(c);
      box.hidden = false;
    }).catch(() => {
    });
    pick.addEventListener("change", () => {
      info.textContent = "saving…";
      api({ method: "POST", body: JSON.stringify({ replayRead: pick.value }) }).then(show).catch((err) => info.textContent = `couldn't change it: ${err.message}`);
    });
    box.append(pick, " ", info);
    return box;
  }
  let replayView = null;
  function closeReplay(how) {
    if (!replayView) return;
    cancelAnimationFrame(replayView.raf);
    replayView.sleep?.();
    replayView.view3d?.destroy();
    delete window.__REPLAY_FRAMES__;
    if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {
    });
    replayView.overlay.remove();
    document.body.classList.remove("rv-open");
    replayView.inerted?.forEach((n) => n.inert = false);
    const { from, pushed, back } = replayView;
    replayView = null;
    from?.focus?.();
    if (how === "history" || !location.pathname.startsWith("/replay/")) return;
    if (pushed && how !== "switch" && history.state?.replay) history.back();
    else history.replaceState(pushed && how === "switch" ? { replay: true, back } : null, "", back || "/surf");
  }
  function sharedFromPath(path) {
    let rest = path.replace(/^\/replay\//i, "");
    try {
      rest = decodeURIComponent(rest);
    } catch {
    }
    const mm = /^(?:https?:\/+)?(?:[\w-]+\.)*momentum-mod\.org\/+maps\/+([\w.-]{1,64})(?:[/?#].*)?$/i.exec(rest);
    if (mm) return [mm[1], "wr"];
    const wr = /^([\w.-]{1,64})_wr\/?$/i.exec(rest);
    if (wr) return [wr[1], "wr"];
    const trackWr2 = /^([\w.-]{1,64})\/([sb][1-9]\d?)[_/]wr\/?$/i.exec(rest);
    if (trackWr2) return [trackWr2[1], `${trackWr2[2].toLowerCase()}_wr`];
    const m = /^([\w.-]{1,64})(?:\/(pb|wr|[sb][1-9]\d?))?\/?$/i.exec(rest);
    return m ? [m[1], m[2] || "pb"] : null;
  }
  function ksfFromPath(path) {
    let rest = path.replace(/^\/replay\//i, "");
    try {
      rest = decodeURIComponent(rest);
    } catch {
    }
    const m = /^(?:ksf|(?:https?:\/+)?(?:www\.)?ksf\.surf\/+(?:replays|maps))\/+([\w.-]{1,64})(?:\/+([\w.-]{1,120}\.rec))?\/*$/i.exec(rest);
    return m ? [m[1].toLowerCase(), m[2] || ""] : null;
  }
  function openShared(path = location.pathname + location.search) {
    const [pathname, search = ""] = path.split("?");
    const ksf = ksfFromPath(pathname);
    if (ksf) {
      const params2 = new URLSearchParams(search), at = Number(params2.get("t") || NaN);
      return void openKsf(...ksf, null, { startAt: Number.isFinite(at) ? at : null, settings: /^[\w-]{1,4000}$/.test(params2.get("s") || "") ? params2.get("s") : null, loopLink: h.practice.readLoop(params2, Infinity) });
    }
    const shared = sharedFromPath(pathname);
    if (!shared) return;
    const [map, track2] = shared;
    const t = track2.toLowerCase() === "pb" ? "" : track2.toLowerCase();
    const isWr = t === "wr" || /^[sb][1-9]\d?_wr$/.test(t);
    const params = new URLSearchParams(search);
    const here = location.pathname + location.search;
    const startAt = params.has("t") && Number.isFinite(Number(params.get("t"))) ? Number(params.get("t")) : null;
    const loopLink = h.practice.readLoop(params, Infinity);
    const settings = /^[\w-]{1,4000}$/.test(params.get("s") || "") ? params.get("s") : null;
    if (params.has("run")) {
      const rawRun = (params.get("run") || "").trim();
      if (!/^[0-9a-f]{40}$/i.test(rawRun)) {
        openReplay(null, { map, error: "couldn't open this replay :( invalid replay hash (expected 40 hex characters)." }, null);
        return;
      }
      const run = rawRun.toLowerCase();
      const short2 = shareLink(map, t, null, run);
      if (short2 && path === here && here !== short2) history.replaceState(history.state, "", short2);
      load3d();
      fetch(`/api/surf?run=${encodeURIComponent(run)}&map=${encodeURIComponent(map)}`).then((r) => r.json()).then((d) => {
        if (!d || d.error || !d.replay) throw new Error(d?.error || "couldn't find that replay");
        const replayUrl = String(d.replay);
        if (!replayUrl.startsWith(MOMENTUM_RUN_CDN) || replayHash(replayUrl) !== run) {
          throw new Error("replay must be served from Momentum's CDN");
        }
        const finalMap = d.map || map;
        const title = [d.title, d.time].filter(Boolean).join(" · ");
        openReplay(replayUrl, { map: finalMap, title, wr: null, share: shareLink(finalMap, t, null, run), startAt, settings, loopLink }, null);
      }).catch((err) => openReplay(null, { map, share: shareLink(map, t, null, run), error: `couldn't open this replay :( ${errText(err)}` }, null));
      return;
    }
    const user = /^\d{1,12}$/.test(params.get("user") || "") ? params.get("user") : null;
    const short = shareLink(map, t, user);
    if (short && path === here && here !== short) history.replaceState(history.state, "", short);
    fetch(`/api/surf?share=${encodeURIComponent(map)}&track=${encodeURIComponent(track2.toLowerCase())}${user && !isWr ? `&user=${user}` : ""}`).then((r) => r.json()).then((d) => {
      if (!d || d.error || !d.replay) throw new Error(d?.error || "couldn't find that replay");
      openReplay(d.replay, { map: d.map, title: `${d.title} · ${d.time}`, wr: d.wr, share: shareLink(d.map, t, user), user: d.byID ? { id: d.byID, alias: d.by } : null, startAt, settings, loopLink }, null);
    }).catch((err) => openReplay(null, { map, share: shareLink(map, t, user), error: `couldn't open this replay :( ${errText(err)}` }, null));
  }
  function replayKey(ev) {
    if (!replayView) return;
    if (ev.key === "Escape") {
      if (replayView.closeOptions?.() || replayView.exitClean?.() || replayView.exitExpanded?.()) {
        ev.preventDefault();
        return;
      }
      if (document.fullscreenElement || framedReplay) return;
      ev.preventDefault();
      closeReplay();
    } else if (ev.key === " ") {
      ev.stopPropagation();
      if (/^(BUTTON|INPUT|SELECT)$/.test(document.activeElement?.tagName || "")) return;
      ev.preventDefault();
      replayView.toggle?.();
    } else if ((ev.key === "," || ev.key === ".") && !ev.ctrlKey && !ev.metaKey && !ev.altKey && replayView.step) {
      if (/^(TEXTAREA|SELECT)$/.test(document.activeElement?.tagName || "") || document.activeElement?.tagName === "INPUT" && document.activeElement.type !== "range") return;
      ev.preventDefault();
      ev.stopPropagation();
      replayView.step(ev.key === "." ? 1 : -1);
    } else if (["[", "]", "\\"].includes(ev.key) && !ev.ctrlKey && !ev.metaKey && !ev.altKey && !ev.repeat && replayView.mark) {
      if (ev.target?.isContentEditable || /^(TEXTAREA|SELECT)$/.test(ev.target?.tagName) || ev.target?.tagName === "INPUT" && ev.target.type !== "range") return;
      ev.preventDefault();
      ev.stopPropagation();
      if (framedReplay) window.parent.postMessage({ source: "surf-replay-viewer", type: "practice-key", key: ev.key }, location.origin);
      else replayView.mark(ev.key);
    } else if ((ev.key === "ArrowLeft" || ev.key === "ArrowRight") && !ev.ctrlKey && !ev.metaKey && !ev.altKey && replayView.skip) {
      if (/^(TEXTAREA|SELECT)$/.test(document.activeElement?.tagName || "") || document.activeElement?.tagName === "INPUT" && document.activeElement.type !== "range") return;
      ev.preventDefault();
      ev.stopPropagation();
      replayView.skip((ev.key === "ArrowRight" ? 1 : -1) * (ev.shiftKey ? 5 : 1));
    } else if ((ev.key === "f" || ev.key === "F") && !ev.ctrlKey && !ev.metaKey && !ev.altKey && replayView.fullscreen) {
      if (/^(TEXTAREA|SELECT)$/.test(document.activeElement?.tagName || "") || document.activeElement?.tagName === "INPUT" && !/^(range|checkbox)$/.test(document.activeElement.type)) return;
      ev.preventDefault();
      ev.stopPropagation();
      replayView.fullscreen();
    } else if ((ev.key === "x" || ev.key === "X") && !ev.ctrlKey && !ev.metaKey && !ev.altKey && !ev.repeat && replayView.view3d) {
      if (ev.target?.isContentEditable || /^(TEXTAREA|SELECT)$/.test(ev.target?.tagName) || ev.target?.tagName === "INPUT" && !/^(range|checkbox)$/.test(ev.target.type)) return;
      ev.preventDefault();
      ev.stopPropagation();
      replayView.view3d.toggleFly();
    } else if ((ev.key === "h" || ev.key === "H") && !ev.ctrlKey && !ev.metaKey && !ev.altKey && replayView.view3d) {
      if (/^(TEXTAREA|SELECT)$/.test(document.activeElement?.tagName || "") || document.activeElement?.tagName === "INPUT" && !/^(range|checkbox)$/.test(document.activeElement.type)) return;
      ev.preventDefault();
      ev.stopPropagation();
      replayView.view3d.toggleClean();
    }
  }
  let viewer3d = null;
  const load3d = () => viewer3d ||= window.SurfReplay3D ? Promise.resolve() : new Promise((resolve) => {
    const s = document.createElement("script");
    s.src = "/surf-3d.js";
    s.onload = resolve;
    s.onerror = () => {
      viewer3d = null;
      s.remove();
      resolve();
    };
    document.head.append(s);
  });
  async function openReplay(url, view, from) {
    closeReplay("switch");
    if (!view?.resume) track("replay", view?.map || "a run");
    const overlay = el("div", "rv-overlay");
    const box = el("div", "rv");
    box.setAttribute("role", "dialog");
    box.setAttribute("aria-modal", "true");
    box.setAttribute("aria-label", `replay of ${view.map || "a run"}`);
    const x = el("button", "rv-close", "×");
    x.type = "button";
    x.setAttribute("aria-label", "close the replay");
    x.addEventListener("click", closeReplay);
    const body = el("div", "rv-body", "");
    body.append(el("p", "rv-note rv-loading-note", "reading the replay…"));
    box.append(x, body);
    overlay.append(box);
    overlay.addEventListener("click", (ev) => ev.target === overlay && !framedReplay && closeReplay());
    document.body.append(overlay);
    document.body.classList.add("rv-open");
    const inerted = [...document.body.children].filter((n) => n !== overlay && !n.inert);
    inerted.forEach((n) => n.inert = true);
    replayView = { overlay, from, raf: 0, inerted };
    if (view.share && location.pathname + location.search !== view.share) {
      const st = history.state?.replay ? history.state : null;
      const here = location.pathname + location.search + location.hash;
      replayView.back = st?.back || (location.pathname.startsWith("/replay/") ? "/surf" : here);
      replayView.pushed = !!st || !location.pathname.startsWith("/replay/");
      if (replayView.pushed && !st) history.pushState({ replay: true, back: replayView.back }, "", view.share);
      else history.replaceState({ replay: true, back: replayView.back }, "", view.share);
    }
    const mine = replayView;
    if (!framedReplay) x.focus();
    if (!url) {
      const swap = swapButton({ ...view, share: view.share || shareLink(view.map) });
      const toWr = swap && /(?:\/wr|_wr)$/.test(swap.getAttribute("href") || "") && location.pathname === (view.share || shareLink(view.map) || "").split("?")[0];
      return void body.replaceChildren(el("p", "rv-note bad", view.error || "couldn't find that replay"), ...toWr ? [" ", swap] : []);
    }
    let run;
    let wr = null, wrUrl;
    const wrLinkP = view.wr ? Promise.resolve(view.wr) : view.wrOf ? trackWr(...view.wrOf) : Promise.resolve(null);
    const otherWrP = wrLinkP.then((w) => w && w !== url && replayHash(w) !== replayHash(url) ? w : null);
    const moveP = loadMove(url).catch((err) => ({ error: errText(err) || String(err) }));
    const wrMoveP = otherWrP.then((w) => w ? loadMove(w).catch(() => null) : null);
    let move;
    try {
      [run, wr, move, wrUrl] = await Promise.all([loadReplay(url), otherWrP.then((w) => w ? loadReplay(w).catch(() => null) : null), moveP, otherWrP, load3d()]);
    } catch (err) {
      if (replayView !== mine) return;
      body.replaceChildren(el("p", "rv-note bad", `couldn't play this replay :( ${errText(err)}`), downloadNote(url, view.map));
      return;
    }
    if (replayView !== mine) return;
    const k = view.ksf;
    if (!wr && k?.wr && !k.zone && k.rank !== 1) {
      wr = { player: k.wr.name || "", time: k.wr.time, stats: null, points: run.points.slice(1).flatMap((p) => {
        const time = k.wrSplits[run.stages ? p.stage : p.cp];
        return time ? [{ stage: p.stage, cp: p.cp, time, speed: null, stats: null }] : [];
      }) };
    }
    drawReplay(body, run, wr, url, view, mine, move, wrMoveP, replayHash(wrUrl));
  }
  const wrLinks = /* @__PURE__ */ new Map();
  const trackWr = (map, track2 = "main") => {
    const t = !track2 || track2 === "main" ? "wr" : `${track2}_wr`;
    const key = `${String(map).toLowerCase()}/${t}`;
    if (!wrLinks.has(key)) {
      wrLinks.set(key, fetch(`/api/surf?share=${encodeURIComponent(map)}&track=${t}`).then((r) => r.json()).then((d) => d && !d.error && replayHash(d.replay) ? d.replay : null).catch(() => (wrLinks.delete(key), null)));
    }
    return wrLinks.get(key);
  };
  const downloadNote = (url, map = "") => {
    const p = el("p", "rv-note"), ksf = ksfRun(url);
    if (ksf) {
      const there = el("a", "", "watch it in ksf's own viewer");
      there.href = url;
      there.target = "_blank";
      there.rel = "noopener noreferrer";
      p.append(there, ". The map here is Momentum Mod's copy, rebuilt from its file: some textures and models may be missing, and on a few maps ksf has another version, so the run can go through a wall.");
      return p;
    }
    const a = el("a", "", "download the replay");
    a.href = url;
    a.target = "_blank";
    a.rel = "noopener noreferrer";
    a.download = "";
    const game = openInGame(url, map);
    const mapNote = "The map here is rebuilt from its file, so some textures and models may be missing.";
    if (game) p.append(a, " · ", game, el("span", "rv-ingame-tip", mapNote));
    else p.append(a, ` to watch it in game. ${mapNote}`);
    return p;
  };
  const MOMENTUM_APP = 1802710;
  function openInGame(url, map) {
    const hash = replayHash(url);
    if (!hash || !/^[\w.-]{1,64}$/.test(map || "")) return null;
    const file = `${hash}.mtv`;
    const cmd = `map ${map}; mom_replay_play ${file}`;
    const wrap = el("span", "rv-ingame-wrap");
    const save = el("a", "rv-share rv-ingame", "1. save it for the game");
    save.href = `/api/surf?file=${hash}`;
    save.download = file;
    save.title = `saves ${file}: put it in Momentum Mod/momentum/replays`;
    const play = el("button", "rv-share rv-ingame", "2. play it in game");
    play.type = "button";
    play.title = `starts Momentum Mod on ${map} and plays ${file}`;
    const tip = el("span", "rv-ingame-tip", "");
    tip.hidden = true;
    save.addEventListener("click", () => {
      tip.hidden = false;
      tip.textContent = `Move ${file} from your downloads into Momentum Mod/momentum/replays (in Steam: right-click Momentum Mod → Manage → Browse local files), then press 2.`;
    });
    play.addEventListener("click", async () => {
      let copied = false;
      try {
        await navigator.clipboard.writeText(cmd);
        copied = true;
      } catch {
      }
      location.href = `steam://run/${MOMENTUM_APP}//${encodeURIComponent(`+map ${map} +mom_replay_play ${file}`)}/`;
      tip.hidden = false;
      tip.textContent = `Starting Momentum on ${map} (Steam asks first). Already in game? Paste ${copied ? "the copied command" : `"${cmd}"`} into the console (~). If it says the file isn't there, check step 1.`;
    });
    wrap.append("watch it in game: ", save, " ", play, tip);
    return wrap;
  }
  function drawReplay(body, run, wr, url, view, state, move = null, wrMoveP = null, wrHash = null) {
    const pts = run.points.length ? run.points : [{ label: "start", time: 0, speed: null, stats: null }];
    const total = run.time || pts[pts.length - 1].time || 1;
    const wrAt = new Map((wr?.points || []).map((p) => [`${p.stage}/${p.cp}`, p]));
    const rows = pts.map((p, i) => {
      const w = wrAt.get(`${p.stage}/${p.cp}`);
      return { ...p, split: i ? p.time - pts[i - 1].time : null, vs: w && i ? Math.round((p.time - w.time) * 1e3) / 1e3 : null, wrTime: w && i ? w.time : null, wrSpeed: w?.speed ?? null };
    });
    const vsEnd = wr?.time ? Math.round((total - wr.time) * 1e3) / 1e3 : null;
    const compareLinks = /* @__PURE__ */ new Map();
    const map = run.map || view.map || "";
    const track2 = run.trackType === 1 ? `s${run.trackNum || 1}` : run.trackType === 2 ? `b${run.trackNum || 1}` : "main";
    const compareLink = (key) => {
      const cmp = key === "pr" ? "pb" : key;
      if (view.ksf && cmp === "r2") {
        const r = view.ksf.top.find((x) => x.rank === 2);
        return Promise.resolve(r?.file ? { replay: ksfUrl(view.ksf.map, r.file), label: "R2", by: r.player, seconds: r.time } : { error: "ksf has no replay of 2nd place" });
      }
      if (!compareLinks.has(cmp)) {
        compareLinks.set(cmp, fetch(`/api/surf?share=${encodeURIComponent(map)}&track=${track2}&cmp=${encodeURIComponent(cmp)}`).then((r) => r.json()).catch(() => (compareLinks.delete(cmp), { error: "couldn't reach the server" })));
      }
      return compareLinks.get(cmp);
    };
    const loadCompare = async (key, peek = false, entry = null) => {
      try {
        const d = entry || await compareLink(key);
        if (!d || d.error || !replayHash(d.replay)) {
          if (peek) return null;
          throw new Error(d?.error || "not found");
        }
        if (replayHash(d.replay) === replayHash(url)) return { same: true };
        if (peek) return null;
        const [other, otherMove] = await Promise.all([loadReplay(d.replay), loadMove(d.replay)]);
        if (!otherMove || otherMove.error || !otherMove.t) throw new Error(otherMove?.error || "couldn't read its movement");
        const at = new Map((other.points || []).map((p) => [`${p.stage}/${p.cp}`, p]));
        const match = rows.map((r, i) => (i ? at.get(`${r.stage}/${r.cp}`) : null) || null);
        return { hash: replayHash(d.replay), label: key === "pr" ? "PR" : d.label || key.toUpperCase(), name: String(d.by || other.player || "").trim(), time: other.time || d.seconds || null, move: otherMove, anchors: rows.flatMap((r, i) => match[i] ? [[r.time, match[i].time]] : []), zones: rows.map((r, i) => ({ vs: match[i] ? Math.round((r.time - match[i].time) * 1e3) / 1e3 : null, speed: (i ? match[i]?.speed : at.get(`${r.stage}/${r.cp}`)?.speed) ?? null })) };
      } catch (err) {
        return { error: String(errText(err) || err?.message || err).replace(/\.$/, "").slice(0, 80) };
      }
    };
    const head = el("div", "rv-head");
    head.append(el("h2", "rv-map", run.map || view.map || "replay"));
    const player = String(run.player || "").trim();
    const title = player ? String(view.title || "").replace(/\b7656119\d{10}\b/g, player) : view.title;
    const sub = [title, run.tickrate ? `${run.tickrate} tick` : null, run.date ? shortDate(run.date) : null, player && !String(title || "").includes(player) ? `by ${player}` : null].filter(Boolean);
    const subLine = el("p", "rv-sub", sub.join(" · "));
    head.append(subLine);
    const who = runner({ ...view, title }, run);
    let whoButton = null;
    const save = el("a", "rv-share rv-swap", "download ↓");
    save.href = view.ksf ? ksfFile(view.ksf) : url;
    save.target = "_blank";
    save.rel = "noopener noreferrer";
    save.download = "";
    save.title = view.ksf ? "download the replay file from ksf" : "download the replay file, to watch it in the game";
    if (view.ksf?.steam) {
      whoButton = el("a", "rv-share rv-swap", "find their ksf stats ›");
      whoButton.href = `/surf?ksf-stats=${encodeURIComponent(view.ksf.steam)}`;
    }
    if (who) {
      const go = (a) => {
        a.href = statsLink(who);
        a.title = `find ${who.name ? `${who.name}'s` : "their"} stats: level, ranks, pbs and every map they've done`;
        if (framedReplay) a.target = "_top";
        return a;
      };
      const text = subLine.textContent;
      const at = who.name ? text.indexOf(who.name) : -1;
      if (at >= 0) {
        subLine.replaceChildren(text.slice(0, at), go(el("a", "rv-who", who.name)), text.slice(at + who.name.length));
      }
      whoButton = go(el("a", "rv-share rv-swap", "find their stats ›"));
    }
    const has3d = !!(move && !move.error && window.SurfReplay3D);
    const tMin = has3d ? Math.min(0, move.t[0]) : 0;
    const loop = h.practice.practiceControls({ min: tMin, total, clock, time: () => t, buttonClass: "rv-icon", onChange() {
      reflectLoop();
      if (loop.active) {
        seek(loop.a);
        if (play.disabled) playWhenReady = true;
        else if (!playing) setPlaying(true);
      } else if (!playing) show();
    } });
    state.mark = loop.mark;
    if (view.share) head.append(shareButton(view.share, loop), " ", shareButton(view.share, loop, () => t));
    const swap = swapButton(view);
    if (swap) head.append(" ", swap);
    if (whoButton) head.append(" ", whoButton);
    if (!framedReplay) head.append(" ", save);
    const own = ownerReadSwitch();
    if (own) head.append(" ", own);
    if (view.board) {
      const { list, i } = view.board;
      for (const [j, back] of [[i - 1, true], [i + 1, false]]) {
        const r = list[j];
        if (!r) continue;
        const who2 = `${r.rank != null ? `#${r.rank} ` : ""}${r.alias}`;
        const b = el("button", "rv-share rv-board-step", back ? `‹ ${who2}` : `${who2} ›`);
        b.type = "button";
        b.title = `watch ${r.alias}'s run${r.rank != null ? ` (rank ${r.rank})` : ""}`;
        b.addEventListener("click", () => {
          b.textContent = "loading…";
          r.open();
        });
        head.append(" ", b);
      }
    }
    const play = el("button", "rv-play", "▶");
    play.type = "button";
    play.setAttribute("aria-label", "play");
    const bar = el("input", "rv-bar");
    bar.type = "range";
    bar.min = String(Math.round(tMin * 1e3));
    bar.max = String(Math.round(total * 1e3));
    bar.step = "1";
    bar.value = "0";
    bar.setAttribute("aria-label", "run time");
    bar.title = "← → a second back / forward (Shift: 5 s) · space play / pause · , . one tick";
    const now = el("span", "rv-clock", clock(0));
    const end = el("span", "rv-clock-end", ` / ${clock(total)}`);
    const rate = el("select", "rv-rate");
    rate.setAttribute("aria-label", "playback speed");
    for (const r of [...framedReplay ? [] : [-5, -1, -0.25], 0.1, 0.25, 0.5, 1, 2, 4, 5, 8, 10]) {
      const o = el("option", "", r < 0 ? `◀ ${-r}×` : `${r}×`);
      o.value = String(r);
      if (r === 1) o.selected = true;
      rate.append(o);
    }
    const controls = el("div", "rv-controls");
    const time = el("div", "rv-time");
    time.append(now, end);
    const stepper = el("span", "rv-step");
    const stepBack = el("button", "rv-icon rv-step-btn", "‹"), stepNext = el("button", "rv-icon rv-step-btn", "›");
    for (const [b, label] of [[stepBack, "previous tick (,)"], [stepNext, "next tick (.)"]]) {
      b.type = "button";
      b.title = label;
      b.setAttribute("aria-label", label);
      stepper.append(b);
    }
    const barWrap = el("div", "rv-bar-wrap");
    const marks = el("div", "rv-marks");
    marks.setAttribute("aria-hidden", "true");
    for (const r of rows) {
      if (!(r.time > tMin) || r.time >= total || r.label === "start") continue;
      const m = el("span", `rv-mark${/^stage /.test(r.label) ? " rv-mark-stage" : ""}${r.vs == null ? "" : r.vs <= 0 ? " rv-ahead" : " rv-behind"}`);
      m.style.setProperty("--p", String((r.time - tMin) / (total - tMin)));
      marks.append(m);
    }
    const trackBar = el("div", "rv-trackbar");
    trackBar.append(bar, marks, loop.band);
    if (!framedReplay) barWrap.append(loop.controls);
    barWrap.append(trackBar);
    controls.append(play, ...has3d ? [stepper] : [], barWrap, time, rate);
    let playing = false;
    let stage = null, view3d = null, ready = null, view3dError = "";
    const startLabel = run.trackType === 1 ? `Stage ${run.trackNum || 1}` : run.trackType === 2 ? `Bonus ${run.trackNum || 1}` : run.stages ? "Stage 1" : "Linear map";
    if (has3d) {
      let labelIndex = -2, labelLive, labelText;
      stage = el("div", "r3-stage");
      try {
        const pending = /* @__PURE__ */ new Map();
        const fullFirst = wantsFull() && storeOK;
        for (const part of ["mesh", "light", "props", ...fullFirst ? [] : ["proptex", "sky"]]) {
          const job = loadMap(move.map, move.mapHash, part);
          job.catch(() => {
          });
          pending.set(part, job);
        }
        view3d = window.SurfReplay3D.create(stage, { move, isPlaying: () => playing, loop, ghostSource: { hash: replayHash(url), wrHash, replayHash, compareLink, board: () => fetch(`/api/surf?board=${encodeURIComponent(map)}&track=${track2}&page=1`).then((r) => r.json()), load: (key, entry) => loadCompare(key, false, entry), release(hash) {
          if (replayView !== state || !hash || hash === replayHash(url) || hash === wrHash) return;
          for (const cache of [moveCache, replayCache, fileCache]) cache.delete(hash);
        } }, onToggle: () => state.toggle(), onStage: (n) => view.ksf ? Promise.resolve({ wr: view.ksf.stages[n] && `${clock(view.ksf.stages[n].time)}${view.ksf.stages[n].name ? ` (${view.ksf.stages[n].name})` : ""}`, pb: view.ksf.theirs[n] && clock(view.ksf.theirs[n].time) }) : run.trackType || !map ? null : fetch(`/api/surf?share=${encodeURIComponent(map)}&track=s${n}&cmp=times`).then((r) => r.json()).then((d) => d.error ? null : d), onSeek: (to) => seek(Math.max(tMin, Math.min(total, to))), onCompare(key, { peek = false } = {}) {
          loadCompare(key, peek).then((r) => r && replayView === state && view3d?.setCompare(key, r));
        }, onReload() {
          if (replayView !== state || view3d.recording) return;
          const resume = { rate: Number(rate.value), playing: playing || play.disabled && playWhenReady };
          openReplay(url, { ...view, startAt: t, resume }, state.from);
        }, onLost() {
          if (replayView !== state) return;
          const id = `${move.map}/${move.mapHash}`;
          if (!bc1 || !storeOK || plainMaterials.has(id) || view3d.recording) return;
          plainMaterials.add(id);
          recentMaps.get(id)?.delete("materials");
          const resume = { rate: Number(rate.value), playing: playing || play.disabled && playWhenReady };
          openReplay(url, { ...view, startAt: t, resume }, state.from);
        }, linkSettings: view.settings || null, shareLink: view.share || null, onLinkDone() {
          view.settings = null;
        }, wr: null, wrName: wr?.player || "", wrAnchors: rows.filter((r) => r.wrTime != null).map((r) => [r.time, r.wrTime]), zones: rows.map((r) => ({ label: r.label === "start" ? startLabel : r.label.replace(/^\w/, (c) => c.toUpperCase()), time: r.time, speed: r.speed ?? null, split: r.split, vs: r.vs, wrSpeed: r.wrSpeed })), about: { map: run.map || view.map || "", player: String(run.player || "").trim(), time: total, wrTime: wr?.time ?? null, wrName: wr?.player || "", style: run.style || 0, tickrate: run.tickrate || null, track: run.trackType === 1 ? `Stage ${run.trackNum || 1}` : run.trackType === 2 ? `Bonus ${run.trackNum || 1}` : "Main" }, stageLabel: (t2) => {
          const live2 = view3d?.hasGap();
          const time2 = t2 + 1e-6;
          if (labelIndex >= -1 && labelLive === live2 && (labelIndex < 0 || rows[labelIndex].time <= time2) && (labelIndex + 1 >= rows.length || rows[labelIndex + 1].time > time2)) return labelText;
          let at = -1;
          rows.forEach((r2, i) => {
            if (r2.time <= time2) at = i;
          });
          labelLive = live2;
          labelIndex = at;
          const r = rows[Math.max(0, at)];
          const lbl = r ? r.label === "start" ? startLabel : r.label.replace(/^\w/, (c) => c.toUpperCase()) : "";
          const d = live2 ? null : rows.slice(0, at + 1).reverse().find((x) => x.vs != null)?.vs;
          labelText = `${lbl}${d != null ? ` · ${signed(d)} vs wr` : ""}`;
          return labelText;
        } });
        state.view3d = view3d;
        const gear = el("button", "rv-icon rv-options", "Options");
        gear.type = "button";
        gear.setAttribute("aria-controls", view3d.menu.id);
        gear.setAttribute("aria-label", "options");
        gear.setAttribute("aria-expanded", "false");
        const setOptions = (open) => {
          gear.setAttribute("aria-expanded", String(view3d.toggleMenu(open)));
        };
        state.closeOptions = () => {
          if (view3d.menu.hidden) return false;
          setOptions(false);
          gear.focus();
          return true;
        };
        gear.addEventListener("click", (ev) => {
          setOptions(view3d.menu.hidden);
          if (!view3d.menu.hidden && ev.detail === 0) view3d.menu.querySelector("button, input")?.focus();
        });
        state.overlay.addEventListener("pointerdown", (ev) => {
          if (!view3d.menu.hidden && !gear.contains(ev.target) && !view3d.menu.contains(ev.target)) setOptions(false);
        });
        const full = el("button", "rv-icon rv-full", "Expand");
        full.title = "fullscreen (F)";
        full.type = "button";
        const syncFull = () => {
          const expanded = document.fullscreenElement === stage || stage.classList.contains("r3-expanded");
          full.textContent = expanded ? "Exit" : "Expand";
          full.setAttribute("aria-label", expanded ? "exit fullscreen" : "fullscreen");
          const was = state.behind;
          state.behind = expanded;
          if (was && !expanded) state.show?.();
        };
        state.exitExpanded = () => {
          if (!stage.classList.contains("r3-expanded")) return false;
          stage.classList.remove("r3-expanded");
          syncFull();
          full.focus();
          return true;
        };
        syncFull();
        stage.addEventListener("fullscreenchange", syncFull);
        full.addEventListener("click", async () => {
          if (state.exitExpanded()) return;
          if (document.fullscreenElement === stage) {
            await document.exitFullscreen().catch(() => {
            });
            return;
          }
          try {
            if (stage.requestFullscreen) {
              await stage.requestFullscreen();
              return;
            }
          } catch {
          }
          if (replayView === state) {
            stage.classList.add("r3-expanded");
            syncFull();
          }
        });
        state.exitClean = () => view3d.clean ? (view3d.toggleClean(false), true) : false;
        state.fullscreen = () => full.click();
        let rec = null;
        if (view3d.recordable) {
          rec = el("button", "rv-icon rv-rec");
          rec.append(el("span", "rv-rec-label", "Rec"));
          rec.type = "button";
          rec.title = "record a clip (with the HUD as it's shown) and save it as a video";
          rec.setAttribute("aria-label", "record a clip");
          rec.addEventListener("click", () => view3d.recording ? state.finishRecording() : startClip());
          controls.append(rec);
        }
        let recTimer = 0, recFrom = 0;
        const startClip = () => {
          if (play.disabled || !view3d.startRecording()) {
            if (!play.disabled) {
              rec.firstChild.textContent = "can't record";
              setTimeout(() => rec.firstChild.textContent = "Rec", 2e3);
            }
            return;
          }
          if (t >= total - 1e-6) seek(tMin);
          recFrom = t;
          const began = performance.now();
          rec.classList.add("on");
          rec.setAttribute("aria-label", "stop recording and save the clip");
          const tick = () => {
            const sec = Math.floor((performance.now() - began) / 1e3);
            rec.firstChild.textContent = `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, "0")}`;
            if (sec >= 300) state.finishRecording();
          };
          tick();
          recTimer = setInterval(tick, 250);
          if (!playing) setPlaying(true);
        };
        state.finishRecording = async () => {
          clearInterval(recTimer);
          rec.classList.remove("on");
          rec.firstChild.textContent = "saving…";
          const clip = await view3d.stopRecording();
          rec.firstChild.textContent = "Rec";
          rec.setAttribute("aria-label", "record a clip");
          if (!clip || replayView !== state) return;
          const a = el("a");
          a.href = URL.createObjectURL(clip.blob);
          a.download = `${(run.map || view.map || "replay").toLowerCase()}-${clock(Math.max(0, recFrom)).replace(/[:.]/g, "-")}.${clip.ext}`;
          document.body.append(a);
          a.click();
          a.remove();
          setTimeout(() => URL.revokeObjectURL(a.href), 6e4);
        };
        controls.append(gear, full, el("span", "rv-break"));
        if (!framedReplay) dispatchEvent(new CustomEvent("app-replay", { detail: { state, view3d, loop, url, run, total, rate, play, controls, startClip, seek, time: () => t } }));
        stage.append(controls, view3d.menu);
        view3d.setNote("loading the map…");
        const parts = [["light", "setLight"], ["props", "setProps"], ["sky", "setSky"], ["materials", "setMaterials"]];
        let partsDone = 0, hasMesh = false;
        const partNote = () => view3d.setNote(`loading textures, props and lighting… ${partsDone}/${parts.length}`);
        bc1 = view3d.supportsBC1;
        const fullOn = fullFirst && bc1 && !view3d.software && !plainMaterials.has(`${move.map}/${move.mapHash}`);
        const late = [];
        const waitUntil = performance.now() + fullWait;
        const best = async (part) => {
          const usual = () => loadMap(move.map, move.mapHash, part);
          if (!fullOn) return usual();
          const job = loadMap(move.map, move.mapHash, part, true);
          let timer;
          const first = await Promise.race([job.catch(() => null), new Promise((resolve) => timer = setTimeout(resolve, waitUntil - performance.now(), "late"))]);
          clearTimeout(timer);
          if (first && first !== "late") return first;
          if (first === "late") {
            fullWait = 4e3;
            late.push(job);
          }
          return usual();
        };
        for (const part of ["materials", "proptex", "sky"]) if (!pending.has(part)) {
          const job = best(part);
          job.catch(() => {
          });
          pending.set(part, job);
        }
        const mesh = pending.get("mesh").then((buf) => {
          if (replayView !== state) return;
          view3d.setMap(buf);
          hasMesh = true;
          partNote();
        });
        const extra = Promise.allSettled(parts.map(async ([part, setter]) => {
          try {
            const [, data, textures] = await Promise.all([mesh, pending.get(part), part === "props" ? pending.get("proptex").catch(() => null) : null]);
            if (replayView === state) await view3d[setter](data, textures);
          } finally {
            partsDone++;
            if (hasMesh && replayView === state) partNote();
          }
        }));
        const loaded = Promise.all([mesh, extra]).then(() => replayView === state && view3d.idle()).then(() => replayView === state && view3d.warm()).then(() => replayView === state && view3d.setNote("")).catch((err) => replayView === state && view3d.setNote(`couldn't load the map: ${errText(err) || err}`));
        loaded.then(() => late.length && Promise.all(late)).then((got) => got && replayView === state && view3d.offerFull()).catch(() => {
        });
        const ghost = wrMoveP?.then((w) => {
          if (!w || replayView !== state) return;
          view3d.setGhost(w);
          show();
        }).catch(() => {
        });
        ready = Promise.race([Promise.allSettled([loaded, ghost]), new Promise((resolve) => setTimeout(resolve, 6e4))]);
      } catch (err) {
        stage = null;
        view3d = null;
        view3dError = err?.message || String(err);
      }
    }
    const live = el("div", "rv-live");
    const liveCell = (label) => {
      const c = el("div", "rv-live-cell");
      const v = el("span", "rv-live-val", "–");
      c.append(el("span", "rv-live-label", label), v);
      live.append(c);
      return v;
    };
    const livePart = liveCell("at");
    const liveSpeed = liveCell(view3d ? "speed (u/s)" : "checkpoint speed (u/s)");
    const liveVs = wr ? liveCell(`vs wr${wr.player ? ` (${wr.player})` : ""}`) : null;
    const W = matchMedia("(max-width: 520px)").matches ? 420 : 640;
    const H = 150;
    const P = { l: 34, r: 8, t: 10, b: 18 };
    const span = Math.max(total, wr?.time || 0);
    const curve = (m, upTo) => {
      if (!m || m.error || !Array.isArray(m.vx) || !Array.isArray(m.t)) return [];
      const out = [];
      const step = Math.max(1, Math.floor(m.vx.length / 600));
      for (let i = 0; i < m.vx.length; i += step) {
        if (m.t[i] < 0 || m.t[i] > upTo + 1e-6) continue;
        out.push([m.t[i], Math.hypot(m.vx[i], m.vy[i]) || 0]);
      }
      return out;
    };
    const myCurve = curve(move, total);
    const speeds = [...rows.map((r) => r.speed), ...(wr?.points || []).map((p) => p.speed), ...myCurve.map((p) => p[1]), run.stats?.maxSpeed, wr?.stats?.maxSpeed].filter((v) => typeof v === "number" && isFinite(v));
    const top = Math.max(500, Math.ceil(Math.max(0, ...speeds) / 500) * 500);
    const X = (t2) => P.l + Math.max(0, Math.min(t2, span)) / span * (W - P.l - P.r);
    const Y = (v) => H - P.b - Math.min(v, top) / top * (H - P.t - P.b);
    const graph = svg("svg", { viewBox: `0 0 ${W} ${H}`, class: "rv-graph", role: "img", "aria-label": myCurve.length ? "speed over the run" : "speed at each checkpoint over the run" });
    const graphBand = svg("rect", { y: P.t, height: H - P.b - P.t, class: "rv-loop-band" });
    graph.append(graphBand);
    function reflectLoop() {
      graphBand.setAttribute("x", X(loop.a ?? loop.b ?? 0));
      graphBand.setAttribute("width", loop.active ? Math.max(1, X(loop.b) - X(loop.a)) : 0);
      view.loopLink = loop.active ? { a: loop.a, b: loop.b } : null;
      if (view.share && !framedReplay && replayView === state) {
        const link = h.practice.withLoop(view.share, loop);
        if (link !== location.pathname + location.search) history.replaceState(history.state, "", link);
      }
    }
    for (let v = 0; v <= top; v += top / 2) {
      graph.append(svg("line", { x1: P.l, x2: W - P.r, y1: Y(v), y2: Y(v), class: "rv-grid" }));
      const t2 = svg("text", { x: P.l - 4, y: Y(v) + 3, class: "rv-axis", "text-anchor": "end" });
      t2.textContent = v >= 1e3 ? `${v / 1e3}k` : String(v);
      graph.append(t2);
    }
    const polyline = (pts2, cls) => {
      if (pts2.length < 2) return null;
      const l = svg("polyline", { points: pts2.map(([t2, v]) => `${X(t2).toFixed(1)},${Y(v).toFixed(1)}`).join(" "), class: cls });
      graph.append(l);
      return l;
    };
    const checkpoints = (list) => list.filter((r) => typeof r.speed === "number").map((r) => [r.time, r.speed]);
    const wrSlot = svg("g");
    graph.append(wrSlot);
    if (wr) {
      const l = polyline(checkpoints(wr.points || []), "rv-line-wr");
      if (l) wrSlot.append(l);
    }
    polyline(myCurve.length ? myCurve : checkpoints(rows), "rv-line");
    let wrMove = null;
    if (myCurve.length && wr) {
      wrMoveP?.then((w) => {
        const pts2 = curve(w, wr.time || span);
        if (pts2.length < 2 || replayView !== state) return;
        wrMove = w;
        const l = polyline(pts2, "rv-line-wr");
        wrSlot.replaceChildren(l);
      }).catch(() => {
      });
    }
    const dots = rows.map((r) => {
      if (typeof r.speed !== "number") return null;
      const c = svg("circle", { cx: X(r.time), cy: Y(myCurve.length && view3d ? view3d.speedAt(r.time) : r.speed), r: 3.5, class: "rv-dot" });
      const t2 = svg("title");
      t2.textContent = `${r.label} · ${clock(r.time)} · ${r.speed} u/s`;
      c.append(t2);
      graph.append(c);
      return c;
    });
    const endTick = svg("line", { x1: X(total), x2: X(total), y1: P.t, y2: H - P.b, class: "rv-end" });
    const head2 = svg("line", { x1: P.l, x2: P.l, y1: P.t - 4, y2: H - P.b, class: "rv-head-line" });
    graph.append(endTick, head2);
    const tEnd = svg("text", { x: X(total), y: H - 4, class: "rv-axis", "text-anchor": "end" });
    tEnd.textContent = clock(total);
    graph.append(tEnd);
    const timeAt = (ev) => {
      const r = graph.getBoundingClientRect();
      return ((ev.clientX - r.left) / r.width * W - P.l) / (W - P.l - P.r) * span;
    };
    graph.addEventListener("click", (ev) => seek(Math.max(tMin, Math.min(total, timeAt(ev)))));
    if (myCurve.length && view3d) {
      const hoverLine = svg("line", { y1: P.t, y2: H - P.b, class: "rv-hover-line" });
      const hoverText = svg("text", { y: P.t + 8, class: "rv-hover-text" });
      const hover = svg("g", { class: "rv-hover" });
      hover.append(hoverLine, hoverText);
      hover.style.display = "none";
      graph.append(hover);
      const wrSpeedAt = (at) => {
        if (!wrMove || at < 0 || at > (wr?.time ?? 0)) return null;
        const i = Math.round((at - wrMove.t0) / wrMove.interval);
        return i >= 0 && i < wrMove.vx.length ? Math.hypot(wrMove.vx[i], wrMove.vy[i]) : null;
      };
      graph.addEventListener("pointermove", (ev) => {
        const at = timeAt(ev);
        if (!(at >= 0 && at <= total) || replayView !== state) return void (hover.style.display = "none");
        const x = X(at);
        hoverLine.setAttribute("x1", x);
        hoverLine.setAttribute("x2", x);
        const ws = wrSpeedAt(at);
        hoverText.textContent = `${clock(at)} · ${fmt(Math.round(view3d.speedAt(at)))} u/s${ws != null ? ` · wr ${fmt(Math.round(ws))}` : ""}`;
        const right = x > W * 0.6;
        hoverText.setAttribute("x", right ? x - 5 : x + 5);
        hoverText.setAttribute("text-anchor", right ? "end" : "start");
        hover.style.display = "";
      });
      graph.addEventListener("pointerleave", () => hover.style.display = "none");
    }
    const table = el("table", "rv-table");
    const thead = el("tr");
    for (const h2 of ["", "time", "split", "speed", ...wr ? ["vs wr"] : [], "jumps", "strafes"]) thead.append(el("th", "", h2));
    table.append(el("thead"));
    table.tHead.append(thead);
    const tbody = el("tbody");
    const vsBefore = (i) => i === 0 ? 0 : rows[i].vs;
    const splitCell = (split, d) => {
      const td = el("td", "rv-dim", split != null ? `+${split.toFixed(3)}` : "");
      if (split == null || d == null || !isFinite(d)) return td;
      const v = Math.round(d * 1e3) / 1e3;
      const b = el("span", `rv-split-vs ${v <= 0 ? "ahead" : "behind"}`, signed(v));
      b.title = `this split ${v < 0 ? "gained" : v > 0 ? "lost" : "tied"}${v ? ` ${Math.abs(v).toFixed(3)} s` : ""} against the wr's`;
      td.append(" ", b);
      return td;
    };
    const trs = rows.map((r, i) => {
      const tr = el("tr");
      tr.append(el("td", "rv-cp", r.label), el("td", "", clock(r.time)), splitCell(r.split, i && r.vs != null && vsBefore(i - 1) != null ? r.vs - vsBefore(i - 1) : null), el("td", "", r.speed != null ? String(r.speed) : "–"), ...wr ? [el("td", r.vs == null ? "rv-dim" : r.vs <= 0 ? "rv-ahead" : "rv-behind", r.vs == null ? "" : signed(r.vs))] : [], el("td", "rv-dim", r.stats?.jumps != null ? String(r.stats.jumps) : ""), el("td", "rv-dim", r.stats?.strafes != null ? String(r.stats.strafes) : ""));
      if (!i || /^stage /i.test(r.label)) {
        const stop = rows.slice(i + 1).find((z) => /^stage /i.test(z.label))?.time ?? total;
        const b = el("button", "rv-stage-loop", "Loop");
        b.type = "button";
        b.title = "Loop this stage";
        b.setAttribute("aria-label", "Loop " + (!i ? startLabel : r.label));
        b.addEventListener("click", (e) => {
          e.stopPropagation();
          loop.set(Math.max(0, r.time), stop);
          (stage || controls).scrollIntoView({ block: "nearest" });
        });
        if (stop > r.time) tr.firstChild.append(" ", b);
      }
      tr.addEventListener("click", () => seek(r.time));
      tbody.append(tr);
      return tr;
    });
    const fin = el("tr", "rv-finish");
    fin.append(el("td", "rv-cp", "finish"), el("td", "", clock(total)), splitCell(rows.length > 1 || rows[0].time ? total - rows[rows.length - 1].time : null, rows.length > 1 && vsEnd != null && vsBefore(rows.length - 1) != null ? vsEnd - vsBefore(rows.length - 1) : null), el("td", "", run.stats?.maxSpeed != null ? `${run.stats.maxSpeed} max` : ""), ...wr ? [el("td", vsEnd == null ? "rv-dim" : vsEnd <= 0 ? "rv-ahead" : "rv-behind", signed(vsEnd))] : [], el("td", "rv-dim", run.stats?.jumps != null ? String(run.stats.jumps) : ""), el("td", "rv-dim", run.stats?.strafes != null ? String(run.stats.strafes) : ""));
    fin.addEventListener("click", () => seek(total));
    tbody.append(fin);
    table.append(tbody);
    const tableBox = el("div", "rv-table-box");
    tableBox.append(table);
    const totals = [run.stats?.maxSpeed != null ? `top speed ${fmt(run.stats.maxSpeed)} u/s` : null, run.stats?.distance != null ? `${fmt(run.stats.distance)} units travelled` : null, run.stats?.jumps != null ? `${fmt(run.stats.jumps)} jumps` : null, run.stats?.strafes != null ? `${fmt(run.stats.strafes)} strafes` : null].filter(Boolean);
    const retryButton = () => {
      const b = el("button", "rv-share rv-retry", "try again");
      b.type = "button";
      b.addEventListener("click", () => openReplay(url, view, state.from));
      return b;
    };
    const noteFor3d = (text) => {
      const p = el("p", "rv-note bad", text + " ");
      p.append(retryButton());
      return p;
    };
    const moveNote = move?.error ? noteFor3d(`couldn't read the movement in this replay (${move.error}), so it's the splits only.`) : !has3d && move && !window.SurfReplay3D ? noteFor3d("the 3D view didn't load, so it's the splits only.") : stage === null && has3d ? noteFor3d(`couldn't start the 3D view${view3dError ? ` (${view3dError})` : ""}, so it's the splits only.`) : null;
    body.replaceChildren(head, ...stage ? [stage] : [controls], ...moveNote ? [moveNote] : [], live, graph, tableBox, ...totals.length ? [el("p", "rv-totals", totals.join(" · "))] : [], downloadNote(url, run.map || view.map));
    if (stage) body.closest(".rv")?.classList.add("rv-wide", "rv-has-3d");
    if (view.loopLink && view.loopLink.b <= total && !framedReplay) {
      loop.set(view.loopLink.a, view.loopLink.b, false);
      reflectLoop();
    }
    let t = Number.isFinite(view.startAt) ? Math.max(tMin, Math.min(total, view.startAt)) : tMin;
    if (loop.active && (t < loop.a || t >= loop.b)) t = loop.a;
    let last = 0;
    let shown = {};
    let spokenSecond = null;
    const report = () => {
      if (!framedReplay || replayView !== state) return;
      window.parent.postMessage({ source: "surf-replay-viewer", type: "replay-state", t, playing, ready: !play.disabled, seq: remoteIn.seq, at: performance.timeOrigin + (playing ? Math.min(last, performance.now()) : performance.now()) }, location.origin);
    };
    state.report = report;
    let barPx = 0, barShown = NaN, headShown = NaN;
    new ResizeObserver((e) => barPx = e[e.length - 1].contentRect.width).observe(bar);
    const barRange = Math.max(1, Number(bar.max) - Number(bar.min));
    let readoutAt = -Infinity;
    const show = (frameMs) => {
      report();
      if (playing || !view3d?.preview) view3d?.draw(t, frameMs);
      else view3d.preview(t, frameMs);
      if (playing && Number.isFinite(frameMs) && t < total && frameMs - readoutAt < 9.5) return;
      readoutAt = playing && Number.isFinite(frameMs) ? frameMs : -Infinity;
      setText(now, clock(t));
      const second = playing ? Math.floor(t) : null;
      if (second === null || second !== spokenSecond) bar.setAttribute("aria-valuetext", playing ? clock(second) : now.textContent);
      spokenSecond = second;
      const ms = Math.round(t * 1e3);
      if (!playing || !barPx || !(Math.abs(ms - barShown) * barPx < barRange / 2)) {
        bar.value = String(ms);
        barShown = ms;
      }
      if (playing && state.behind) return;
      const hx = X(t);
      if (!playing || !(Math.abs(hx - headShown) < 0.4)) {
        head2.setAttribute("x1", hx);
        head2.setAttribute("x2", hx);
        headShown = hx;
      }
      let at = shown.at ?? -1;
      while (at >= 0 && rows[at].time > t + 1e-6) at--;
      while (at + 1 < rows.length && rows[at + 1].time <= t + 1e-6) at++;
      const done = t >= total - 1e-6;
      const r = rows[Math.max(0, at)];
      const speedText = view3d ? fmt(Math.round(view3d.speedAt(t))) : r?.speed != null ? String(r.speed) : "–";
      setText(liveSpeed, speedText);
      const liveGap = liveVs && view3d?.hasGap() ? view3d.gapAt(t) : void 0;
      if (liveGap !== void 0) {
        const shownGap = liveGap == null ? null : done ? Math.round(liveGap * 1e3) / 1e3 : Math.round(liveGap * 100) / 100;
        const text = shownGap == null ? "–" : done ? signed(shownGap) : signed(shownGap).slice(0, -1);
        const cls = `rv-live-val ${shownGap == null ? "" : shownGap <= 0 ? "rv-ahead" : "rv-behind"}`;
        setText(liveVs, text);
        if (liveVs.className !== cls) liveVs.className = cls;
      }
      if (shown.at === at && shown.done === done) return;
      shown = { at, done };
      rows.forEach((r2, i) => {
        trs[i].classList.toggle("done", i <= at);
        trs[i].classList.toggle("now", false);
        dots[i]?.classList.toggle("done", i <= at);
      });
      fin.classList.toggle("done", done);
      if (done) fin.classList.add("now");
      else {
        fin.classList.remove("now");
        if (at >= 0) trs[at].classList.add("now");
      }
      const ownTrack = at === 0 && rows.length <= 2 && (run.trackType === 1 || run.trackType === 2) && run.trackNum ? `${run.trackType === 1 ? "stage" : "bonus"} ${run.trackNum}` : null;
      livePart.textContent = done ? "finish" : ownTrack || r?.label || "start";
      if (liveVs && liveGap === void 0) {
        const d = done ? vsEnd : [...rows.slice(0, at + 1)].reverse().find((x) => x.vs != null)?.vs ?? null;
        liveVs.textContent = d == null ? "–" : signed(d);
        liveVs.className = `rv-live-val ${d == null ? "" : d <= 0 ? "rv-ahead" : "rv-behind"}`;
      }
    };
    state.show = show;
    const frame = (frameMs) => {
      if (!playing || replayView !== state) return;
      const nowMs = Number.isFinite(frameMs) ? frameMs : performance.now();
      const speed = Number(rate.value);
      const next = t + Math.min(250, Math.max(0, nowMs - last)) / 1e3 * speed;
      t = loop.active ? loop.wrap(next, speed < 0) : Math.max(tMin, Math.min(total, next));
      last = Math.max(nowMs, last);
      if (speed < 0 && !loop.active && t <= tMin) {
        if (view3d?.recording) state.finishRecording();
        return setPlaying(false);
      }
      if (t >= total && speed > 0) {
        if (view3d?.repeat && !framedReplay) {
          show(nowMs);
          clearTimeout(repeatTimer);
          repeatTimer = setTimeout(() => {
            if (!playing || replayView !== state) return;
            if (t >= total) t = tMin;
            last = performance.now();
            state.raf = requestAnimationFrame(frame);
          }, 1e3);
          return;
        }
        if (view3d?.recording) setTimeout(() => replayView === state && view3d.recording && state.finishRecording(), 1200);
        return setPlaying(false);
      }
      show(nowMs);
      state.raf = requestAnimationFrame(frame);
    };
    let repeatTimer = 0;
    let awake = null, asking = false;
    async function keepAwake() {
      const want = () => playing && replayView === state && !document.hidden;
      if (!want()) {
        awake?.release().catch(() => {
        });
        awake = null;
      } else if ((!awake || awake.released) && !asking && navigator.wakeLock) {
        asking = true;
        awake = await navigator.wakeLock.request("screen").catch(() => null);
        asking = false;
        if (!want()) keepAwake();
      }
    }
    const seen = () => replayView === state ? keepAwake() : document.removeEventListener("visibilitychange", seen);
    document.addEventListener("visibilitychange", seen);
    state.sleep = () => {
      document.removeEventListener("visibilitychange", seen);
      clearTimeout(repeatTimer);
      playing = false;
      keepAwake();
    };
    function setPlaying(on) {
      if (playing !== on) view3d?.resetPlayback();
      playing = on;
      clearTimeout(repeatTimer);
      keepAwake();
      view3d?.wake();
      play.textContent = on ? "❚❚" : "▶";
      play.setAttribute("aria-label", on ? "pause" : "play");
      cancelAnimationFrame(state.raf);
      if (on) {
        const back = Number(rate.value) < 0;
        if (loop.active && (t < loop.a || t >= loop.b)) t = back ? loop.b - 1e-3 : loop.a;
        else if (back && t <= tMin) t = total;
        else if (!back && t >= total) t = tMin;
        last = performance.now();
        state.raf = requestAnimationFrame(frame);
        report();
      } else show();
    }
    function seek(to, frameMs) {
      t = to;
      if (playing) {
        last = performance.now();
        readoutAt = -Infinity;
        setText(now, clock(t));
      } else show(frameMs);
    }
    let playWhenReady = view.resume ? !!view.resume.playing : loop.active;
    state.toggle = () => !play.disabled && setPlaying(!playing);
    state.step = (dir) => {
      if (!has3d) return;
      setPlaying(false);
      const T = move.t;
      let lo = 0, hi = T.length - 1;
      while (lo < hi) {
        const mid = lo + hi >> 1;
        if (T[mid] > t + 1e-6) hi = mid;
        else lo = mid + 1;
      }
      let i = dir > 0 ? lo : lo - 1;
      while (dir < 0 && i > 0 && T[i] >= t - 1e-6) i--;
      i = Math.max(0, Math.min(T.length - 1, i));
      seek(Math.max(tMin, Math.min(total, T[i])));
    };
    state.skip = (by) => seek(Math.max(tMin, Math.min(total, t + by)));
    stepBack.addEventListener("click", () => state.step(-1));
    stepNext.addEventListener("click", () => state.step(1));
    let remoteFrame = 0;
    state.remote = { loop(a, b) {
      loop.set(a, b, false);
      reflectLoop();
      if (!playing) show();
    }, seek: (to) => {
      t = Math.max(tMin, Math.min(total, to));
      if (playing) {
        last = performance.now();
        readoutAt = -Infinity;
        return;
      }
      if (remoteFrame) return;
      remoteFrame = requestAnimationFrame((frameMs) => {
        remoteFrame = 0;
        if (replayView === state && !playing) seek(t, frameMs);
      });
    }, play: () => play.disabled ? playWhenReady = true : setPlaying(true), pause: () => {
      playWhenReady = false;
      setPlaying(false);
    }, rate: (r) => {
      if (!(r > 0 && r <= 16 || !framedReplay && r < 0 && r >= -16)) return;
      let o = [...rate.options].find((x) => Number(x.value) === r);
      if (!o) {
        o = el("option", "", `${r}×`);
        o.value = String(r);
        rate.append(o);
      }
      rate.value = o.value;
    } };
    if (move && !move.error && Array.isArray(move.t)) {
      let frames;
      Object.defineProperty(window, "__REPLAY_FRAMES__", { configurable: true, get() {
        if (frames) return frames;
        frames = [];
        for (let i = 0; i < move.t.length; i++) {
          if (move.t[i] < 0) continue;
          frames.push({ t: move.t[i], x: move.x[i], y: move.y[i], z: move.z[i], vx: move.vx[i], vy: move.vy[i], vz: move.vz[i], yaw: move.yaw[i] ?? 0, pitch: move.pitch[i] ?? 0, keys: move.keys?.[i] ?? null });
        }
        return frames;
      } });
    }
    play.disabled = !!ready;
    if (view.resume) state.remote.rate(view.resume.rate);
    for (const type of ["replay-rate", "replay-loop", "replay-seek", "replay-play", "replay-pause"]) {
      if (remoteIn.pending[type]) runRemote(type, remoteIn.pending[type], state.remote);
    }
    remoteIn.pending = {};
    report();
    play.addEventListener("click", state.toggle);
    if (!ready && playWhenReady) setPlaying(true);
    if (ready) {
      play.classList.add("rv-loading");
      play.setAttribute("aria-label", "loading the map");
      ready.then(() => {
        if (replayView !== state) return;
        view3d?.allowPreview();
        play.disabled = false;
        play.classList.remove("rv-loading");
        play.setAttribute("aria-label", "play");
        const controls2 = play.closest(".rv-controls");
        if (innerHeight <= 500 && !document.documentElement.classList.contains("rv-embed") && controls2?.getBoundingClientRect().bottom > innerHeight) controls2.scrollIntoView({ block: "nearest", behavior: "instant" });
        if (playWhenReady) setPlaying(true);
        else report();
      });
    }
    bar.addEventListener("input", () => seek(Number(bar.value) / 1e3));
    bar.addEventListener("keydown", (ev) => {
      if (ev.key !== "ArrowLeft" && ev.key !== "ArrowRight") return;
      ev.preventDefault();
      const step = ev.shiftKey ? 5 : 1;
      seek(Math.max(tMin, Math.min(total, t + (ev.key === "ArrowRight" ? step : -step))));
    });
    show();
  }
  return { openReplay, openShared, openKsf, closeReplay, replayKey, view: () => replayView };
};
