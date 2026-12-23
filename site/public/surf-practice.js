export function readLoop(params, total) {
  const read = (key) => params.get(key)?.trim() ? Number(params.get(key)) : NaN;
  const a = read("a"), b = read("b");
  return a >= 0 && b - a >= 1e-3 - 1e-9 && b <= total && Number.isFinite(b) ? { a, b } : null;
}
export function withLoop(path, loop) {
  const url = new URL(path, location.origin);
  for (const key of ["a", "b"]) {
    if (loop?.active) url.searchParams.set(key, Math.round(loop[key] * 1e3) / 1e3);
    else url.searchParams.delete(key);
  }
  return url.pathname + url.search + url.hash;
}
export function wrapTime(t, a, b, back = false) {
  if (back) return t < a ? b - (a - t) % (b - a) : t > b ? b : t;
  return t >= b ? a + (t - b) % (b - a) : t < a ? a : t;
}
export function practiceControls({ min = 0, total, clock, time, onChange, buttonClass }) {
  const controls = document.createElement("div");
  controls.className = "practice-controls";
  controls.setAttribute("role", "group");
  controls.setAttribute("aria-label", "Practice loop");
  const band = document.createElement("span");
  band.className = "practice-band";
  band.hidden = true;
  const loop = { a: null, b: null, active: false, controls, band, mark(key) {
    const t = Math.min(total, Math.max(0, Math.round(time() * 1e3) / 1e3));
    if (key === "[") loop.set(t, loop.b > t ? loop.b : null);
    else if (key === "]") loop.set(loop.a != null && loop.a < t ? loop.a : null, t);
    else if (key === "\\") loop.set(null, null);
  }, set(a, b, notify = true) {
    loop.a = Number.isFinite(a) && a >= 0 && a <= total ? a : null;
    loop.b = Number.isFinite(b) && b > 0 && b <= total ? b : null;
    loop.active = loop.a != null && loop.b != null && loop.b - loop.a >= 1e-3 - 1e-9;
    const marked = loop.a != null || loop.b != null;
    band.hidden = !marked;
    clear.disabled = !marked;
    if (marked) {
      band.style.setProperty("--left", ((loop.a ?? loop.b) - min) / (total - min));
      band.style.setProperty("--span", loop.active ? (loop.b - loop.a) / (total - min) : 0);
    }
    for (const [node, v] of [[start, loop.a], [end, loop.b]]) {
      node.setAttribute("aria-pressed", String(v != null));
      node.title = node.getAttribute("aria-label") + (v == null ? "" : " · " + clock(v));
    }
    if (notify) onChange(loop);
  }, wrap(t, back) {
    return loop.active ? wrapTime(t, loop.a, loop.b, back) : t;
  } };
  function button(text, label, key) {
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = text;
    b.className = buttonClass;
    b.title = label;
    b.setAttribute("aria-label", label);
    b.addEventListener("click", () => loop.mark(key));
    controls.append(b);
    return b;
  }
  const start = button("A", "Set loop start ([)", "[");
  const end = button("B", "Set loop end (])", "]");
  const clear = button("×", "Clear loop (\\)", "\\");
  loop.set(null, null, false);
  return loop;
}
