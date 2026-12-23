export function routeColour(delta) {
  if (!Number.isFinite(delta)) return "#ed9ddd";
  if (delta >= 0.35 - 1e-9) return "#f85149";
  if (delta >= 0.15 - 1e-9) return "#d29922";
  return delta < -5e-3 ? "#56d364" : "#c4d9ff";
}
export function projection(runs, width, height) {
  let left = Infinity, right = -Infinity, top = -Infinity, bottom = Infinity;
  for (const { m } of runs) {
    for (let i = 0; i < m.t.length; i++) {
      left = Math.min(left, m.x[i]);
      right = Math.max(right, m.x[i]);
      bottom = Math.min(bottom, m.y[i]);
      top = Math.max(top, m.y[i]);
    }
  }
  const k = Math.min((width - 24) / Math.max(1, right - left), (height - 24) / Math.max(1, top - bottom));
  return { x: (v) => width / 2 + (v - (left + right) / 2) * k, y: (v) => height / 2 - (v - (bottom + top) / 2) * k };
}
export function trace(run, p, cut, times, emit) {
  const m = run.m;
  let start = 0;
  for (let i = 1; i < m.t.length; i++) {
    if (cut(m, i - 1, i)) {
      start = i;
      continue;
    }
    const x = p.x(m.x[start]), y = p.y(m.y[start]), u = p.x(m.x[i]), v = p.y(m.y[i]);
    if (i + 1 < m.t.length && Math.abs(u - x) + Math.abs(v - y) < 0.55 && m.t[i] - m.t[start] < 0.25 && !cut(m, i, i + 1)) continue;
    emit({ run, x, y, u, v, a: m.t[start], b: m.t[i] }, run.colour || routeColour(times ? m.t[i] - times[i] : NaN));
    start = i;
  }
}
export function nearest(segments, x, y, radius, now) {
  let best = radius * radius, hit = null;
  for (const s of segments) {
    const dx = s.u - s.x, dy = s.v - s.y;
    const f = Math.max(0, Math.min(1, ((x - s.x) * dx + (y - s.y) * dy) / (dx * dx + dy * dy || 1)));
    const d = (s.x + dx * f - x) ** 2 + (s.y + dy * f - y) ** 2;
    if (d > best) continue;
    const time = s.a + (s.b - s.a) * f;
    if (d === best && hit && (hit.run !== s.run || Math.abs(time - now) >= Math.abs(hit.time - now))) continue;
    best = d;
    hit = { run: s.run, time };
  }
  return hit;
}
export function createMiniMap(parent, { move, zones, cutBetween, sample, el, fmt, hudClock, onSeek, redraw }) {
  const box = el("div", "r3-minimap");
  const key = el("div", "r3-mini-key"), plot = el("div", "r3-mini-plot");
  const tip = el("div", "r3-mini-tip");
  tip.hidden = true;
  let large = false;
  const zoom = el("button", "r3-mini-size", "+");
  zoom.type = "button";
  zoom.setAttribute("aria-label", "Enlarge mini-map");
  zoom.setAttribute("aria-pressed", "false");
  zoom.addEventListener("click", () => {
    large = !large;
    zoom.textContent = large ? "−" : "+";
    zoom.setAttribute("aria-pressed", String(large));
    redraw();
  });
  box.append(plot, key, tip);
  parent.append(box);
  let width, height, ratio, projection2d, runs, markers, segments, now, mode, oldWR, oldCmp, oldTable;
  let extraDots = [], extraKey = "";
  function paint(wr, cmp, table, extras) {
    oldWR = wr;
    oldCmp = cmp;
    oldTable = table;
    runs = [{ m: move, label: "Run" }];
    if (wr) runs.push({ m: wr, label: "WR", colour: "#f4cf8a" });
    if (cmp?.move) runs.push({ m: cmp.move, label: cmp.label, colour: "#74e0ce" });
    const extraRuns = extras ? extras.map((r) => ({ m: r.move })) : [];
    const p = projection2d = projection(runs.concat(extraRuns), width, height);
    const base = el("canvas");
    base.width = Math.round(width * ratio);
    base.height = Math.round(height * ratio);
    base.setAttribute("aria-label", "Top-down replay routes. Click or tap a line to seek.");
    const c = base.getContext("2d");
    c.scale(ratio, ratio);
    c.lineJoin = c.lineCap = "round";
    segments = [];
    markers = [];
    for (let j = runs.length - 1; j >= 0; j--) {
      const run = runs[j];
      const parts = [];
      c.globalAlpha = j ? 0.8 : 1;
      c.lineWidth = j ? j === 1 ? 4 : 5 : 2.3;
      c.setLineDash(j ? j === 1 ? [3, 4] : [1, 5] : []);
      let last, ink;
      trace(run, p, cutBetween, j ? null : table, (s, colour) => {
        if (ink !== colour) {
          if (ink) c.stroke();
          c.beginPath();
          c.strokeStyle = ink = colour;
          c.moveTo(s.x, s.y);
        } else if (last !== s.a) c.moveTo(s.x, s.y);
        c.lineTo(s.u, s.v);
        last = s.b;
        parts.push(s);
      });
      if (ink) c.stroke();
      segments = parts.concat(segments);
    }
    c.setLineDash([]);
    c.font = "bold 9px system-ui";
    c.textAlign = "center";
    c.textBaseline = "middle";
    for (const z of zones) {
      const pos = sample(move, z.time).pos;
      const x = p.x(pos[0]), y = p.y(pos[1]);
      const stage = /^stage (\d+)/i.exec(z.label);
      const numbered = stage && !markers.some((m) => m.numbered && Math.hypot(m.x - x, m.y - y) < 12);
      markers.push({ x, y, z, numbered });
      c.beginPath();
      c.arc(x, y, numbered ? 6 : 2.6, 0, Math.PI * 2);
      c.fillStyle = "#211d28";
      c.fill();
      c.strokeStyle = "#fff2ff";
      c.lineWidth = 1.1;
      c.stroke();
      c.fillStyle = "#fff";
      if (numbered) c.fillText(stage[1], x, y + 0.35, 10);
    }
    tip.hidden = true;
    plot.style.width = width + "px";
    plot.style.height = height + "px";
    plot.replaceChildren(base);
    key.replaceChildren();
    extraDots = [];
    for (const r of extras || []) {
      const dot = el("i", "r3-mini-dot r3-mini-extra");
      dot.style.backgroundColor = r.colour;
      plot.append(dot);
      extraDots.push(dot);
    }
    for (const run of runs) {
      const label = el("span", "", run.label);
      run.dot = el("i", run.m === move ? "r3-mini-dot r3-mini-player" : "r3-mini-dot");
      label.style.color = run.dot.style.backgroundColor = run.colour || "#fff";
      key.append(label);
      plot.append(run.dot);
    }
    key.append(zoom);
  }
  function hit(e) {
    const rect = plot.getBoundingClientRect();
    const x = e.clientX - rect.left, y = e.clientY - rect.top;
    let marker, distance = width < 150 ? 9 : 25;
    for (const item of markers) {
      const d = (item.x - x) ** 2 + (item.y - y) ** 2;
      if (d < distance) {
        marker = item.z;
        distance = d;
      }
    }
    return marker ? { run: runs[0], time: marker.time, label: marker.label } : nearest(segments, x, y, e.pointerType === "touch" ? 15 : 7, now);
  }
  plot.addEventListener("pointermove", (e) => {
    if (e.pointerType === "touch") return;
    const at = hit(e);
    tip.hidden = !at;
    plot.style.cursor = at ? "pointer" : "";
    if (!at) return;
    const v = sample(at.run.m, at.time).vel;
    const speed = mode === "xyz" ? Math.hypot(...v) : mode === "z" ? Math.abs(v[2]) : Math.hypot(v[0], v[1]);
    tip.textContent = (at.label || at.run.label) + " · " + hudClock(at.time) + " · " + fmt(speed) + " u/s";
  });
  plot.addEventListener("pointerleave", () => {
    tip.hidden = true;
  });
  plot.addEventListener("click", (e) => {
    const at = hit(e);
    if (at) onSeek(at.time);
  });
  function placeDot(dot, pos) {
    const x = projection2d.x(pos[0]), y = projection2d.y(pos[1]);
    if (Math.abs(x - dot.lastX) < 0.1 && Math.abs(y - dot.lastY) < 0.1) return;
    dot.lastX = x;
    dot.lastY = y;
    dot.style.transform = "translate3d(" + x.toFixed(2) + "px," + y.toFixed(2) + "px,0)";
  }
  return { update(size, t, player, wr, w, cmp, cw, table, speedMode, extras) {
    now = t;
    mode = speedMode;
    const W = Math.round(large ? Math.min(480, size[0] * 0.85, size[1]) : Math.min(248, Math.max(120, size[0] * 0.225), size[0] * 0.4));
    const H = Math.round(large ? Math.min(W, size[1] * 0.76) : Math.min(W * 0.72, size[1] * 0.32));
    const dpr = Math.min(2, devicePixelRatio || 1);
    if (W < 40 || H < 30) return;
    if (width !== W || height !== H || ratio !== dpr || wr !== oldWR || cmp !== oldCmp || table !== oldTable || extras?.key !== extraKey) {
      width = W;
      height = H;
      ratio = dpr;
      extraKey = extras?.key;
      paint(wr, cmp, table, extras?.runs);
    }
    for (let i = 0; i < extraDots.length; i++) {
      const pos = extras.runs[i].pos;
      if (pos) placeDot(extraDots[i], pos);
    }
    for (const run of runs) {
      const pose = run.m === move ? player : run.m === wr ? w : cw;
      const pos = (pose || sample(run.m, t)).pos;
      placeDot(run.dot, pos);
    }
  }, remove: () => box.remove() };
}
