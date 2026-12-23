import { mapHas } from "./port/map-names.js";
export const PLACES = ["wr", "top 10", "g1", "g2", "g3", "g4", "g5", "g6", "no group"];
export const placeOf = (label) => !label ? null : label === "wr" || label === "rank 1" ? "wr" : /^(rank \d+|top 10)$/.test(label) ? "top 10" : PLACES.includes(label) ? label : null;
export const orderOf = (label) => {
  const p = PLACES.indexOf(placeOf(label));
  return p < 0 ? null : p * 20 + (p === 1 ? Number(/\d+$/.exec(label)[0]) : 0);
};
export const secsOf = (time) => typeof time === "string" && /^[\d:.]+$/.test(time) ? time.split(":").reduce((t, x) => t * 60 + Number(x), 0) : null;
const left = (list) => list.filter((x) => !x).length;
export const stagesLeft = (r) => left(r.stages);
export const bonusLeft = (r) => left(r.bonus.map((b) => b[2]));
export const median = (list) => {
  const s = list.filter((x) => x != null).sort((a, b) => a - b), i = s.length >> 1;
  return s.length ? s.length % 2 ? s[i] : (s[i - 1] + s[i]) / 2 : null;
};
export const behindPct = (r) => r.behind != null && r.secs > r.behind ? 100 * r.behind / (r.secs - r.behind) : null;
const SHOW = [["all", "every map", () => true], ["done", "finished", (r) => r.done], ["left", "not finished", (r) => !r.done], ["stages", "stages left", (r) => stagesLeft(r) > 0], ["bonus", "bonuses left", (r) => bonusLeft(r) > 0], ["full", "100% done", (r) => r.done && !stagesLeft(r) && !bonusLeft(r)]];
const SORTS = { map: { val: (r) => r.map }, tier: { val: (r) => r.tier }, time: { val: (r) => r.secs }, behind: { val: behindPct }, place: { val: (r) => orderOf(r.label) }, points: { val: (r) => r.points, down: true }, runs: { val: (r) => r.runs, down: true }, date: { val: (r) => r.date, down: true }, zones: { val: (r) => r.stages.length + r.bonus.length ? stagesLeft(r) + bonusLeft(r) : null, down: true } };
export const ofRanks = (rows, ranks) => ranks === "all" ? rows : rows.filter((r) => (r.kind || "ranked") === ranks);
export function pick(rows, { q = "", show = "all", tier = "all", place = "all", type = "all", sort = "date", down = true } = {}) {
  const words = q.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const test = SHOW.find((s) => s[0] === show)[2];
  const val = SORTS[sort].val;
  return rows.filter((r) => words.every((w) => mapHas(r.map, w)) && test(r) && (tier === "all" || String(r.tier ?? "none") === tier) && (place === "all" || r.done && (placeOf(r.label) || "none") === place) && (type === "all" || r.type === type)).sort((a, b) => {
    const x = val(a), y = val(b);
    if (x == null || y == null) return (x == null) - (y == null) || !a.done - !b.done || a.map.localeCompare(b.map);
    return (typeof x === "string" ? x.localeCompare(y) : x - y) * (down ? -1 : 1) || !a.done - !b.done || a.map.localeCompare(b.map);
  });
}
const zonesOf = /* @__PURE__ */ new WeakMap();
export const zoneBonus = ([num, tier, , letter]) => ({ text: `bonus ${num}`, tier: letter && letter !== "?" ? letter : tier != null ? `t${tier}` : null });
let tip = null, tipOn = null;
function hideTip() {
  tipOn?.classList.remove("at");
  tipOn = null;
  if (tip) tip.hidden = true;
}
function showTip(el, box, { text, tier }) {
  if (box === tipOn) return;
  hideTip();
  if (!tip) {
    tip = el("div", "dp-tip");
    tip.setAttribute("aria-hidden", "true");
    addEventListener("scroll", hideTip, { capture: true, passive: true });
    addEventListener("pointerdown", hideTip, { capture: true, passive: true });
  }
  if (!tip.isConnected) document.body.append(tip);
  tip.replaceChildren(text);
  if (tier) {
    const b = el("b", "", tier);
    b.dataset.tier = tier;
    tip.append(b);
  }
  tip.hidden = false;
  tipOn = box;
  box.classList.add("at");
  const at = box.getBoundingClientRect(), w = tip.offsetWidth, h = tip.offsetHeight;
  tip.style.left = `${Math.max(4, Math.min(document.documentElement.clientWidth - w - 4, at.left + at.width / 2 - w / 2))}px`;
  tip.style.top = `${at.top - h - 6 < 4 ? at.bottom + 6 : at.top - h - 6}px`;
}
const SIZES = [50, 100];
const SIZE_KEY = "surf-depth-page";
const savedSize = () => {
  try {
    const n = Number(localStorage.getItem(SIZE_KEY));
    return SIZES.includes(n) ? n : SIZES[0];
  } catch {
    return SIZES[0];
  }
};
export function depth(h, rows, o = {}) {
  const { el, fmt, shortDate, stat, secs } = h;
  const done = rows.filter((r) => r.done);
  const sum = (list2) => list2.reduce((a, b) => a + b, 0);
  const share = (n, of) => `${fmt(n)} / ${fmt(of)}`;
  const zones = (list2, of) => share(sum(rows.map((r) => list2(r).filter(Boolean).length)), sum(rows.map(of)));
  const mid = median(done.map(behindPct));
  const tiles = el("div", "ksf-numbers dp-tiles");
  tiles.append(stat("maps finished", share(done.length, rows.length)), stat("stages", zones((r) => r.stages, (r) => r.stages.length)), stat("bonuses", zones((r) => r.bonus.map((b) => b[2]), (r) => r.bonus.length)), stat("100% done", fmt(done.filter((r) => !stagesLeft(r) && !bonusLeft(r)).length)), ...mid == null ? [] : [stat("usual gap to wr", `${mid.toFixed(1)}%`)], ...done.some((r) => r.points) ? [stat(o.points || "points for places", fmt(sum(done.map((r) => r.points || 0))))] : []);
  const f = o.state || {};
  if (!f.show) Object.assign(f, { q: "", show: done.length ? "done" : "all", tier: "all", place: "all", type: "all", sort: "date", down: true });
  if (f.show === "done" && !done.length) Object.assign(f, { show: "all", none: true });
  else if (f.none && done.length) Object.assign(f, { show: "done", none: false });
  if (f.page == null) f.page = 0;
  let size = savedSize();
  const tiers = [...new Set(rows.map((r) => r.tier))].sort((a, b) => (a == null) - (b == null) || a - b);
  if (!tiers.some((t) => String(t ?? "none") === f.tier)) f.tier = "all";
  const grid = el("table", "kp-table dp-grid");
  const cell = (list2, set, text) => {
    const td = el("td");
    if (!list2.length) return td.append(el("span", "dp-none", "·")), td;
    const b = el("button", "dp-cell", fmt(list2.length));
    b.type = "button";
    b.title = `show ${text}`;
    b.addEventListener("click", () => {
      Object.assign(f, { q: "", show: "all", tier: "all", place: "all", type: "all", was: null, none: false }, set);
      f.page = 0;
      sync();
      box.scrollIntoView({ block: "nearest" });
    });
    td.append(b);
    return td;
  };
  const headRow = el("tr");
  headRow.append(...["tier", "maps", "done", ...PLACES, "left"].map((t, i) => {
    const th = el("th", i ? "" : "left", t);
    th.scope = "col";
    return th;
  }));
  const thead = el("thead");
  thead.append(headRow);
  const body = el("tbody");
  for (const t of [...tiers, "all"]) {
    const all2 = t === "all" ? rows : rows.filter((r) => r.tier === t);
    const is = all2.filter((r) => r.done);
    const name = t === "all" ? "all" : t == null ? "none" : `t${t}`;
    const set = { tier: t === "all" ? "all" : String(t ?? "none") };
    const th = el("th", "left", name);
    th.scope = "row";
    const pct = el("td", is.length === all2.length ? "b dp-full" : "", all2.length ? `${Math.floor(100 * is.length / all2.length)}%` : "–");
    const tr = el("tr", t === "all" ? "dp-sum" : "");
    tr.append(th, cell(all2, set, `the ${name} maps`), pct, ...PLACES.map((p) => cell(is.filter((r) => placeOf(r.label) === p), { ...set, show: "done", place: p }, `the ${name} maps with ${p}`)), cell(all2.filter((r) => !r.done), { ...set, show: "left" }, `the ${name} maps that aren't finished`));
    body.append(tr);
  }
  grid.append(thead, body);
  const gridBox = scroller(grid, "places by tier");
  const search = el("input", "mm-vs-input");
  search.type = "search";
  search.placeholder = "map";
  search.maxLength = 64;
  search.spellcheck = false;
  search.setAttribute("aria-label", "search the maps");
  search.addEventListener("input", () => {
    f.q = search.value;
    f.page = 0;
    draw();
  });
  const choices = (k, label, opts) => {
    const s = el("select", "mm-vs-input");
    s.setAttribute("aria-label", label);
    s.append(...opts.map(([v, text]) => new Option(text, v)));
    s.addEventListener("change", () => {
      f[k] = s.value;
      if (k === "show") Object.assign(f, { was: null, none: false });
      f.page = 0;
      draw();
    });
    s.dataset.k = k;
    return s;
  };
  const kinds = [...new Set(rows.map((r) => r.type).filter(Boolean))];
  const form = el("div", "goal-form dp-form");
  form.append(search, choices("show", "which maps", SHOW.map(([v, text]) => [v, text])), choices("tier", "tier", [["all", "any tier"], ...tiers.map((t) => [String(t ?? "none"), t == null ? "no tier" : `tier ${t}`])]), choices("place", "place", [["all", "any place"], ...PLACES.map((p) => [p, p])]), ...kinds.length > 1 ? [choices("type", "kind of map", [["all", "any kind"], ...kinds.map((k) => [k, k])])] : []);
  const count = el("p", "surf-all-note dp-count");
  count.setAttribute("role", "status");
  const COLS = [["map", "map", "left"], ["tier", "tier"], ["time", "time"], ["behind", "behind wr"], ["place", "place"], ["points", "points"], ...o.runs ? [["runs", "runs", "", "how many times the map was finished"]] : [], ["date", "date"], ["zones", "stages / bonuses", "left", "stages on top, bonuses under them: filled in is done"]];
  const table = el("table", "kp-table dp-table");
  const hrow = el("tr");
  const heads = COLS.map(([k, text, cls, title]) => {
    const th = el("th", cls || "");
    th.scope = "col";
    const b = el("button", "", text);
    b.type = "button";
    b.title = `${title ? `${title}. ` : ""}sort by this`;
    b.addEventListener("click", () => {
      if (f.sort === k) f.down = !f.down;
      else Object.assign(f, { sort: k, down: !!SORTS[k].down });
      f.page = 0;
      draw();
    });
    th.append(b);
    hrow.append(th);
    return [k, th];
  });
  const head = el("thead");
  head.append(hrow);
  const list = el("tbody");
  table.append(head, list);
  const box = scroller(table, "every map");
  let pages = 1;
  const press = (text, label, act) => {
    const b = el("button", "more", text);
    b.type = "button";
    if (label) b.title = label, b.setAttribute("aria-label", label);
    b.addEventListener("click", act);
    return b;
  };
  const pagers = [false, true].map((under) => {
    const to = (n) => () => {
      f.page = n();
      draw();
      if (under) top.scrollIntoView({ block: "start" });
    };
    const nav = el("nav", "dp-pager"), num = el("input", "mm-gc-page-num"), of = el("span");
    nav.setAttribute("aria-label", "pages of maps");
    Object.assign(num, { type: "number", min: "1", inputMode: "numeric" });
    num.setAttribute("aria-label", "page");
    num.addEventListener("change", () => to(() => num.value.trim() && Number.isFinite(Number(num.value)) ? Math.round(Number(num.value)) - 1 : f.page)());
    const back = [press("[«]", "first page", to(() => 0)), press("[‹ prev]", "previous page", to(() => f.page - 1))];
    const on = [press("[next ›]", "next page", to(() => f.page + 1)), press("[»]", "last page", to(() => pages - 1))];
    const at = el("span", "mm-gc-page", "page ");
    at.append(num, of);
    nav.append(...back, at, ...on);
    return { nav, show() {
      nav.hidden = pages < 2;
      num.value = f.page + 1;
      num.max = pages;
      of.textContent = ` of ${fmt(pages)}`;
      for (const b of back) b.disabled = f.page < 1;
      for (const b of on) b.disabled = f.page >= pages - 1;
    } };
  });
  const per = el("span", "dp-per");
  const sizes = SIZES.map((n) => press(String(n), `${n} maps on a page`, () => {
    f.page = Math.floor(f.page * size / n);
    size = n;
    try {
      localStorage.setItem(SIZE_KEY, n);
    } catch {
    }
    draw();
  }));
  per.append(...sizes, " per page");
  const all = press("", "", () => {
    Object.assign(f, f.was ? { show: f.was, was: null } : { show: "all", was: "done" }, { page: 0 });
    sync();
  });
  const top = el("div", "dp-bar"), foot = el("div", "dp-bar");
  top.append(count, all, pagers[0].nav);
  foot.append(pagers[1].nav, per);
  const strip = (r) => {
    const td = el("td", "left");
    if (!r.stages.length && !r.bonus.length) return td;
    const say = [r.stages.length && `${r.stages.length - stagesLeft(r)} of ${r.stages.length} stages`, r.bonus.length && `${r.bonus.length - bonusLeft(r)} of ${r.bonus.length} bonuses`].filter(Boolean).join(", ");
    const missing = [...r.stages.flatMap((d, i) => d ? [] : [`s${i + 1}`]), ...r.bonus.flatMap(([n, t, d]) => d ? [] : [`b${n}${t != null ? ` (t${t})` : ""}`])];
    const z = el("span", "dp-zones");
    z.setAttribute("role", "img");
    z.setAttribute("aria-label", `${say}${missing.length ? `, left: ${missing.join(", ")}` : ""}`);
    zonesOf.set(z, r);
    for (const part of [r.stages, r.bonus.map((b) => b[2])]) {
      if (!part.length) continue;
      const line2 = el("span", "dp-line");
      line2.append(...part.map((d) => el("i", d ? "on" : "")));
      z.append(line2);
    }
    td.append(z);
    return td;
  };
  const point = (ev) => {
    const z = ev.target.closest?.(".dp-zones");
    if (!z) return hideTip();
    const lines = [...z.children];
    const near = (nodes, at, from, to) => nodes.reduce((best, n) => {
      const b = n.getBoundingClientRect(), d = Math.max(b[from] - at, at - b[to], 0);
      return !best || d < best[1] ? [n, d] : best;
    }, null)[0];
    const row = near(lines, ev.clientY, "top", "bottom"), box2 = near([...row.children], ev.clientX, "left", "right");
    const i = [...row.children].indexOf(box2), r = zonesOf.get(z);
    showTip(el, box2, r.stages.length && row === lines[0] ? { text: `stage ${i + 1}` } : zoneBonus(r.bonus[i]));
  };
  list.addEventListener("pointermove", point);
  list.addEventListener("click", point);
  list.addEventListener("pointerleave", hideTip);
  const line = (r) => {
    const tr = el("tr", r.done ? "" : "dp-left");
    const name = el("td", "left");
    const a = el("a", "dp-map", r.map);
    a.href = r.href;
    a.title = r.map;
    if (o.open) a.addEventListener("click", (ev) => {
      if (ev.ctrlKey || ev.metaKey || ev.shiftKey || ev.button) return;
      ev.preventDefault();
      o.open(r, a);
    });
    else {
      a.target = "_blank";
      a.rel = "noopener noreferrer";
    }
    name.append(a, ...r.kind ? [el("span", "dp-kind", ` ${r.kind}`)] : []);
    const pct = behindPct(r);
    const behind = el("td", "", r.behind == null ? "" : r.behind > 0 ? `+${secs(r.behind).replace(/ s$/, "")}` : "–");
    if (pct) behind.append(el("span", "dp-pct", ` ${pct < 10 ? pct.toFixed(1) : Math.round(pct)}%`));
    const place = el("td", placeOf(r.label) === "wr" || placeOf(r.label) === "top 10" ? "dp-top" : "", placeOf(r.label) === "wr" ? "wr" : r.label || "");
    if (r.rank && r.total) place.append(el("span", "dp-pct", ` ${fmt(r.rank)}/${fmt(r.total)}`));
    tr.append(name, el("td", "", r.tier == null ? "" : `t${r.tier}`), el("td", r.done ? "b" : "", r.time || (r.done ? "✓" : "–")), behind, place, el("td", "", r.points ? fmt(r.points) : ""), ...o.runs ? [el("td", "", r.runs ? fmt(r.runs) : "")] : [], el("td", "", r.date ? shortDate(r.date) : ""), strip(r));
    return tr;
  };
  function draw() {
    hideTip();
    const got = pick(rows, f);
    pages = Math.max(1, Math.ceil(got.length / size));
    f.page = Math.max(0, Math.min(pages - 1, f.page));
    const from = f.page * size, page = got.slice(from, from + size);
    list.replaceChildren(...page.map(line));
    const pts = sum(got.map((r) => r.points || 0));
    count.textContent = got.length ? `${pages > 1 ? `${fmt(from + 1)} – ${fmt(from + page.length)} of ` : ""}${fmt(got.length)} ${got.length === 1 ? "map" : "maps"}${pts ? ` · ${fmt(pts)} points` : ""}` : "no maps like that";
    box.hidden = !got.length;
    for (const p of pagers) p.show();
    per.hidden = got.length <= SIZES[0];
    sizes.forEach((b, i) => b.setAttribute("aria-pressed", String(SIZES[i] === size)));
    const every = f.show === "done" ? pick(rows, { ...f, show: "all" }).length : 0;
    all.hidden = !f.was && every <= got.length;
    all.textContent = f.was ? "[only the finished ones]" : `[load all ${fmt(every)} maps]`;
    for (const [k, th] of heads) f.sort === k ? th.setAttribute("aria-sort", f.down ? "descending" : "ascending") : th.removeAttribute("aria-sort");
  }
  function sync() {
    search.value = f.q;
    for (const s of form.querySelectorAll("select")) s.value = f[s.dataset.k];
    draw();
  }
  sync();
  return [tiles, el("h3", "surf-sub", "places by tier"), el("p", "surf-all-note", "press a number to see its maps below"), gridBox, el("h3", "surf-sub", "every map"), form, top, box, foot];
  function scroller(inner, label) {
    const s = el("div", "kp-scroll dp-scroll");
    s.tabIndex = 0;
    s.setAttribute("role", "region");
    s.setAttribute("aria-label", label);
    s.append(inner);
    return s;
  }
}
export function momentumRows(completion, maps, { points, href }) {
  const best = /* @__PURE__ */ new Map();
  for (const m of maps || []) if (!best.has(m.map)) best.set(m.map, m);
  return completion.maps.filter((m) => m.main).map((m) => {
    const r = best.get(m.map);
    const wr = r?.rank === 1;
    return { map: m.map, href: href(m.map), tier: m.main[0], done: !!(m.main[2] || r), time: r?.time ?? null, secs: secsOf(r?.time), behind: wr ? 0 : secsOf(r?.wrDiff), label: !r?.rank ? null : wr ? "wr" : r.rank <= 10 ? `rank ${r.rank}` : r.group || null, rank: r?.rank ?? null, total: r?.total ?? null, points: r ? points(r) : null, runs: null, date: r?.date ?? null, type: m.stages.length ? "staged" : "linear", kind: ["", "unranked", "beta"][m.main[1]] || "", stages: m.stages.map((s) => s[1]), bonus: m.bonus.map(([n, t, , d, letter]) => [n, t, d, letter]) };
  });
}
