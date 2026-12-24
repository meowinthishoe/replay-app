// A line through runs, oldest to newest, for "get faster" and the map diary. Every run has the same room (they come in
// bunches: by the calendar they'd be on top of each other), and the dates are written underneath.
import { el } from "/__app/kit.js";

const NS = "http://www.w3.org/2000/svg", W = 760, H = 230, L = 62, R = 14, T = 14, B = 26;
const svg = (tag, attrs = {}, ...kids) => {
  const n = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
  n.append(...kids);
  return n;
};
// round numbers from low to high, about `n` of them
export function ticks(low, high, n = 4) {
  const raw = (high - low) / n || 1, ten = 10 ** Math.floor(Math.log10(raw)), step = [1, 2, 5, 10].map((k) => k * ten).find((s) => s >= raw * 0.999), out = [];
  for (let v = Math.ceil(low / step - 1e-9) * step; v <= high + step * 1e-6; v += step) out.push(Math.round(v * 1e6) / 1e6);
  return out;
}

// points: [{ y, date, tip: [the number, then what it's about] }] · line: a value for each of them (null: none yet)
// mark: { y, label }: a level line of its own, left out when it's too far off to see the rest
// step: the line stays level until it changes · text(v): how a value is written on the side · label: what it shows
export function chart({ points, line, step = false, mark = null, text, label }) {
  const its = [...points.map((p) => p.y), ...line.filter((v) => v != null)], span = Math.max(...its) - Math.min(...its);
  if (mark && (mark.y > Math.max(...its) + span || mark.y < Math.min(...its) - span)) mark = null;
  const ys = mark ? [...its, mark.y] : its, low = Math.min(...ys), high = Math.max(...ys), room = (high - low || Math.abs(high) * 0.02 || 1) * 0.08;
  const [y0, y1] = [low - room, high + room], n = points.length;
  const x = (i) => (n === 1 ? (L + W - R) / 2 : L + 8 + (i / (n - 1)) * (W - R - L - 16)), y = (v) => T + (1 - (v - y0) / (y1 - y0)) * (H - T - B);
  const root = svg("svg", { viewBox: `0 0 ${W} ${H}`, class: "run-chart", role: "img", "aria-label": label });
  for (const v of ticks(y0, y1)) root.append(svg("line", { class: "grid", x1: L, x2: W - R, y1: y(v), y2: y(v) }), svg("text", { class: "axis", x: L - 8, y: y(v) + 4, "text-anchor": "end" }, text(v)));
  // (a date where the month or the day changes, as many as there's room for)
  const days = points.map((p) => new Date(p.date)), far = n > 1 && days.at(-1) - days[0] > 120 * 86400000;
  const word = (d) => d.toLocaleDateString("en-US", far ? { month: "short", year: "2-digit" } : { month: "short", day: "numeric" }).toLowerCase();
  let last = null, until = -Infinity;
  days.forEach((d, i) => {
    const w = word(d);
    if (w === last || x(i) < until || (x(i) > W - R - 40 && i)) return;
    last = w;
    until = x(i) + 84;
    root.append(svg("text", { class: "axis", x: i ? x(i) : Math.min(x(i), L), y: H - 6, "text-anchor": i ? "middle" : "start" }, w));
  });
  const small = n > 90 ? 2.2 : 3.2;
  points.forEach((p, i) => root.append(svg("circle", { class: "dot", cx: x(i), cy: y(p.y), r: small })));
  let d = "", was = null;
  line.forEach((v, i) => {
    if (v == null) return;
    d += was == null ? `M${x(i)} ${y(v)}` : step ? `H${x(i)}V${y(v)}` : `L${x(i)} ${y(v)}`;
    was = v;
  });
  if (d) root.append(svg("path", { class: "line", d }));
  if (mark) root.append(svg("line", { class: "mark", x1: L, x2: W - R, y1: y(mark.y), y2: y(mark.y) }), svg("text", { class: "axis", x: W - R, y: y(mark.y) - 5, "text-anchor": "end" }, mark.label));
  const hair = svg("line", { class: "hair", y1: T, y2: H - B, visibility: "hidden" }), ring = svg("circle", { class: "ring", r: 5, visibility: "hidden" });
  root.append(hair, ring);

  // the run nearest to the pointer, or picked with the arrow keys
  const tip = el("div", "run-tip"), box = el("div", "run-plot", root, tip);
  tip.hidden = true;
  let at = -1;
  const show = (i) => {
    at = i;
    const p = points[i], on = !!p;
    tip.hidden = !on;
    for (const e of [hair, ring]) e.setAttribute("visibility", on ? "visible" : "hidden");
    if (!on) return;
    hair.setAttribute("x1", x(i));
    hair.setAttribute("x2", x(i));
    ring.setAttribute("cx", x(i));
    ring.setAttribute("cy", y(p.y));
    const [first, ...rest] = p.tip;
    tip.replaceChildren(el("b", "", first), ...rest.map((t) => el("span", "", t)));
    const wide = box.clientWidth, px = (x(i) / W) * wide;
    tip.style.left = `${Math.max(0, Math.min(wide - tip.offsetWidth, px + (px > wide / 2 ? -tip.offsetWidth - 12 : 12)))}px`;
    tip.style.top = `${Math.max(0, (y(p.y) / H) * box.clientHeight - tip.offsetHeight / 2)}px`;
  };
  root.addEventListener("pointermove", (ev) => {
    const r = root.getBoundingClientRect(), px = ((ev.clientX - r.left) / r.width) * W;
    show(n === 1 ? 0 : Math.max(0, Math.min(n - 1, Math.round(((px - L - 8) / (W - R - L - 16)) * (n - 1)))));
  });
  root.addEventListener("pointerleave", () => show(-1));
  box.tabIndex = 0;
  box.setAttribute("role", "group");
  box.setAttribute("aria-label", `${label}. arrow keys go through the runs`);
  tip.setAttribute("role", "status");
  box.addEventListener("keydown", (ev) => {
    const to = { ArrowLeft: at < 0 ? n - 1 : at - 1, ArrowRight: at + 1, Home: 0, End: n - 1, Escape: -1 }[ev.key];
    if (to == null) return;
    ev.preventDefault();
    show(to < 0 && ev.key !== "Escape" ? 0 : Math.min(n - 1, to));
  });
  box.addEventListener("blur", () => show(-1));
  return box;
}
