import { depth, secsOf, stagesLeft, bonusLeft } from "/surf-depth.js";
const TOP = [1e4, 7e3, 5e3, 3700, 3e3, 2400, 1900, 1500, 1200, 1e3];
const GROUP = [250, 150, 80, 40, 20, 10];
const CUTS = [[0.84, 0.19, -0.17, 7.4], [1.25, 0.16, -0.14, 6.6], [1.5, 0.22, 0.02, 4.8], [1.92, 0.24, 0.13, 3.4], [2.54, 0.31, 0.2, 1.7], [3.55, 0.63, 0.27, 0.8]];
const usualEnd = (r, [a, b, c]) => a + b * (Math.log(r.fin) - 7) + c * (Math.log(r.r10 / r.wr - 1) + 4);
export function groupEnd(r, g, secs) {
  if (!(r.wr > 0) || !(r.r10 > r.wr) || !(secs > r.r10) || !(r.fin >= 30)) return null;
  const usual = (cut) => usualEnd(r, cut);
  const x = Math.log((secs - r.wr) / (r.r10 - r.wr)), mid = usual(CUTS[g - 1]), s = CUTS[g - 1][3];
  const share = (moved) => 1 / (1 + Math.exp(-s * moved));
  const p = (share(Math.max(-mid, g < 6 ? x - usual(CUTS[g]) : -Infinity)) + share(x - mid)) / 2;
  return Math.min(secs, Math.max(r.r10, r.wr + (r.r10 - r.wr) * Math.exp(mid + Math.log(p / (1 - p)) / s)));
}
export function groupEnds(r, secs = null, label = "") {
  if (!(r?.wr > 0) || !(r.r10 > r.wr) || !(r.fin >= 30)) return null;
  const mine = secs > r.r10 ? label === "no group" ? 7 : Number(/^g([1-6])$/.exec(label || "")?.[1]) || null : null;
  const above = mine > 1 ? mine < 7 && groupEnd(r, mine - 1, secs) || secs : null;
  let last = r.r10;
  return CUTS.slice(0, 5).map((cut, i) => {
    const g = i + 1;
    let at = r.wr + (r.r10 - r.wr) * Math.exp(usualEnd(r, cut));
    if (mine) at = g === mine - 1 ? above : g < mine ? Math.min(at, above) : Math.max(at, secs);
    return last = Math.max(last, at);
  });
}
export function groupSix(r, secs = null, label = "", momentum = null) {
  const five = groupEnds(r, secs, label)?.[4];
  if (five == null) return null;
  const there = (l) => momentum?.rows?.find((x) => x.label === l)?.time, wr = there("wr"), six = there("g6"), mine = secs > r.r10 ? label : "";
  if (!(momentum?.total >= 150 && wr > 0 && six > wr && Math.abs(wr / r.wr - 1) <= 0.15)) return mine === "g6" ? { time: secs, least: true } : null;
  const at = six * r.wr / wr;
  return { time: Math.max(five, mine === "g6" ? Math.max(at, secs) : mine === "no group" ? Math.min(at, secs) : at), least: false };
}
export function nextUp(r) {
  const secs = secsOf(r.time);
  if (!secs || !(r.wr > 0) || !r.label) return null;
  const rank = Number(/^rank (\d+)$/.exec(r.label)?.[1]) || null;
  if (rank === 1) return null;
  const g = rank ? 0 : Number(/^g([1-6])$/.exec(r.label)?.[1]);
  if (!rank && !g) return null;
  const to = rank ? "wr" : g === 1 ? "top 10" : `g${g - 1}`;
  const at = rank ? r.wr : g === 1 ? r.r10 : groupEnd(r, g - 1, secs);
  if (at == null) return null;
  const gap = Math.max(0, secs - at);
  const now = r.points ?? (rank ? TOP[rank - 1] : GROUP[g - 1]);
  return { r, to, at, gap, of: gap / Math.max(1e-3, secs - r.wr), pct: 100 * gap / secs, gain: (rank ? TOP[0] : g === 1 ? TOP[9] : GROUP[g - 2]) - now, about: !rank && g > 1 };
}
export function levelOf(maps) {
  let level = 1;
  for (let t = 1; t <= 8; t++) {
    const all = maps.filter((m) => m.tier === t), done = all.filter((m) => m.time);
    if (done.length >= 3 && done.length >= all.length * 0.4) level = t;
  }
  return level;
}
export function recommend(d) {
  const ups = d.maps.map(nextUp).filter(Boolean);
  const near = (test, by) => ups.filter(test).sort((a, b) => by(a) - by(b) || a.pct - b.pct);
  const level = levelOf(d.maps);
  const next = d.maps.filter((m) => !m.time);
  const pick = (test) => next.filter((m) => m.tier != null && test(m.tier)).sort((a, b) => (b.fin || 0) - (a.fin || 0));
  return { level, top: near((u) => u.to === "top 10", (u) => u.of), groups: near((u) => u.about, (u) => u.of), wr: near((u) => u.to === "wr", (u) => u.pct), next: { level: pick((t) => t === level), easier: pick((t) => t < level), harder: pick((t) => t === level + 1) }, almost: next.filter((m) => m.stages.includes(1)).sort((a, b) => stagesLeft(a) - stagesLeft(b) || (a.tier || 9) - (b.tier || 9)), bonus: d.maps.filter((m) => m.time && bonusLeft(m)).flatMap((m) => m.bonus.filter((b) => !b[2]).map(([num, tier]) => ({ m, num, tier }))).sort((a, b) => (a.tier || 9) - (b.tier || 9) || (b.m.fin || 0) - (a.m.fin || 0)) };
}
export function ksfMore(h) {
  const { el, fmt, chip, row, secs, clock, ksfUrl, ksfPicOf, whoHead, renderMatches, compCard, track } = h;
  const kept = /* @__PURE__ */ new Map();
  const load = (q) => {
    if (!kept.has(q)) kept.set(q, fetch(`/api/surf?ksf-records=${encodeURIComponent(q)}`).then((r) => r.json()).catch(() => ({ error: "couldn't reach the server, try again" })).then((d) => {
      if (!d?.maps) kept.delete(q);
      return d?.maps || d?.error || d?.matches ? d : { error: "the server's answer made no sense, try again in a minute" };
    }));
    return kept.get(q);
  };
  const mapRow = (m, chips, date = "") => {
    const name = el("span", "surf-map", m.map);
    name.title = m.map;
    const li = row({ href: ksfUrl(m.map), image: ksfPicOf(m.map), map: m.map, middle: [name, ...m.tier != null ? [chip(`t${m.tier}`, "dim")] : [], ...chips], date });
    li.querySelector(".surf-mid").classList.add("one-line");
    return li;
  };
  const titled = (node, title) => (node.title = title, node);
  const upRow = (u) => mapRow(u.r, [chip(u.r.time), chip(`${u.r.label} → ${u.to}`, "ksf-up"), titled(chip(u.gap < 5e-4 ? "tied" : `${u.about ? "≈ " : ""}−${secs(u.gap)}`, "ksf-vs-gap you"), `${u.about ? "about " : ""}${clock(u.at)} ${u.to === "wr" ? "is the record" : `gets ${u.to}`}${u.about ? " (estimated: ksf doesn't say where its groups end)" : ""}`), ...u.gain > 0 ? [chip(`+${fmt(u.gain)} points`, "dim")] : []]);
  function part(title, note, list, draw, none = "", at = 6) {
    if (!list.length && !none) return [];
    const ol = el("ol", "surf-list");
    const more = el("button", "more", "[show more]");
    more.type = "button";
    let n = 0;
    const add = () => {
      ol.append(...list.slice(n, n + at).map(draw));
      n += at;
      at = 25;
      more.hidden = n >= list.length;
      more.textContent = `[show more · ${fmt(list.length - n)} left]`;
    };
    add();
    if (!list.length) ol.append(el("li", "surf-none", none));
    more.addEventListener("click", add);
    return [el("h3", "surf-sub", title), el("p", "surf-all-note", note), ol, more];
  }
  function recParts(d, my) {
    const r = recommend(d);
    const known = d.maps.some((m) => m.wr);
    const done = (m) => mapRow(m, [...m.fin ? [titled(chip(`${fmt(m.fin)} finished it`, "dim"), "how many players have finished it")] : [], ...m.wr ? [titled(chip(`wr ${clock(m.wr)}`, "dim"), "the record: a longer one is a longer map")] : [], ...m.rating ? [titled(chip(`★ ${m.rating.toFixed(1)}`, "dim"), "ksf players' rating, out of 5")] : [], ...d.finish?.[m.tier] ? [titled(chip(`+${fmt(d.finish[m.tier])} points`, "dim"), "for finishing it, before any place")] : []]);
    return [...known ? [] : [el("p", "surf-error", "ksf's map list couldn't be read right now, so the times to beat are missing. try again in a minute")], ...part("closest to the top 10", `${my} g1 times with the least in the way of rank 10. the time to beat is ksf's own`, r.top, upRow), ...part("closest to a better group", "the smallest cut first. ksf doesn't say where its groups end, so these are estimates: usually within 1% of the time for g1 to g3, rougher under that", r.groups, upRow), ...part("closest to a record", `${my} top 10 times, and how far off the wr they are`, r.wr, upRow), ...part("almost finished", "maps with stages done that were never finished, the fewest stages left first", r.almost, (m) => mapRow(m, [chip(`${m.stages.length - stagesLeft(m)}/${m.stages.length} stages`), chip(`left: ${m.stages.flatMap((s, i) => s ? [] : [`s${i + 1}`]).join(" ") || "a full run"}`, "dim")])), ...part("maps to play next", `not finished yet, at ${my} level (tier ${r.level}), the ones most players finish first`, r.next.level, done, "every one is done :3"), ...part("easier ones left", `under tier ${r.level}`, r.next.easier, done, "", 4), ...part("a step up", `tier ${r.level + 1}`, r.next.harder, done, "", 4), ...part("bonuses left", `on maps ${my === "my" ? "i've" : "you've"} finished, the easiest first`, r.bonus, ({ m, num, tier }) => mapRow({ ...m, tier: null }, [chip(`bonus ${num}`, "ksf-up"), chip(tier ? `t${tier}` : "no tier", "dim")]))];
  }
  const view = { tracks: "main", ranks: "all" };
  function compParts(d, out, redraw) {
    const data = { maps: d.maps.map((m) => ({ map: m.map, main: [m.tier, 0, m.time ? 1 : 0], stages: m.stages.map((s) => [0, s]), bonus: m.bonus.map(([n, t, s]) => [n, t, 0, s]) })) };
    return [...compCard(data, { view, out, game: "ksf", setView: (v) => (Object.assign(view, v), redraw()), open: out._open ||= /* @__PURE__ */ new Set(), onMap: (map) => window.open(ksfUrl(map), "_blank", "noopener"), mapTitle: "open it on ksf.surf" }), el("p", "surf-all-note comp-note", "tap a tier to see its maps (what's left first). forward only, 66 tick, like ksf's main board")];
  }
  const depthRows = (d) => d.maps.map((m) => {
    const t = secsOf(m.time);
    return { ...m, href: ksfUrl(m.map), done: !!m.time, secs: t, behind: t && m.wr ? Math.max(0, Math.round((t - m.wr) * 1e3) / 1e3) : null, label: m.label === "rank 1" ? "wr" : m.label, type: m.linear ? "linear" : "staged", kind: "" };
  });
  const SUB = { recommend: "what to play next on ksf", completion: "completion on ksf", "in-depth": "every map on ksf" };
  async function show(kind, q, { out, setParam, clear }) {
    const mine = out._req = (out._req || 0) + 1;
    q = String(q || "").trim().slice(0, 200);
    out.hidden = false;
    out.setAttribute("aria-busy", "true");
    out.replaceChildren(el("p", "surf-all-note", q ? "looking you up on ksf…" : "reading my ksf records…"));
    setParam(q);
    const d = await load(q);
    if (mine !== out._req) return;
    out.removeAttribute("aria-busy");
    if (d.error) return out.replaceChildren(el("p", "surf-error", `couldn't load that :( ${d.error}`));
    if (d.matches) return renderMatches(d.matches, out, (id) => show(kind, `momentum:${id}`, { out, setParam, clear }), d.total);
    if (d.player?.steam && /^momentum:/.test(q)) setParam(d.player.steam);
    track(`ksf ${kind.replace("-", " ")}`, d.self ? "mine" : d.player?.name || q);
    const draw = () => {
      const parts = kind === "recommend" ? recParts(d, d.self ? "my" : "your") : kind === "completion" ? compParts(d, out, draw) : depth(h, depthRows(d), { runs: true });
      out.replaceChildren(whoHead(d, SUB[kind], clear), ...parts);
    };
    draw();
  }
  return { show };
}
