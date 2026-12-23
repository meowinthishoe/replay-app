import { formatTime, formatDelta, BIG_LOSS } from "./surfAnalyzer.js";
const SPEED_PAD = { top: 24, right: 20, bottom: 34, left: 54 };
const sizes = /* @__PURE__ */ new WeakMap();
let sizeObserver = null;
export function watchChartSizes(canvases, redraw) {
  if (typeof ResizeObserver === "undefined") return;
  sizeObserver = new ResizeObserver((entries) => {
    let changed = false;
    for (const e of entries) {
      const box = e.borderBoxSize?.[0];
      const next = box ? { width: box.inlineSize, height: box.blockSize } : e.target.getBoundingClientRect();
      const prev = sizes.get(e.target);
      sizes.set(e.target, next);
      if (prev && (prev.width !== next.width || prev.height !== next.height)) changed = true;
    }
    if (changed) redraw();
  });
  for (const canvas of canvases) sizeObserver.observe(canvas);
}
function chartSize(canvas) {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const seen = sizes.get(canvas);
  const rect = seen && seen.width > 0 ? seen : canvas.getBoundingClientRect();
  return { dpr, width: Math.max(300, Math.floor(rect.width)), height: Math.max(200, Math.floor(rect.height)) };
}
function setupCanvas(canvas, { dpr, width, height } = chartSize(canvas)) {
  const ctx = canvas.getContext("2d");
  if (canvas.width !== width * dpr || canvas.height !== height * dpr || !ctx.reset) {
    canvas.width = width * dpr;
    canvas.height = height * dpr;
  } else {
    ctx.reset();
  }
  ctx.scale(dpr, dpr);
  return { ctx, width, height };
}
const sameKey = (a, b) => Boolean(a && b) && a.length === b.length && a.every((v, i) => v === b[i]);
const speedLayers = /* @__PURE__ */ new WeakMap();
const deltaKeys = /* @__PURE__ */ new WeakMap();
function chartX(canvas, clientX) {
  const rect = canvas.getBoundingClientRect();
  const width = Math.max(300, Math.floor(rect.width));
  return { x: (clientX - rect.left) * (rect.width > 0 ? width / rect.width : 1), width };
}
export function getTimeFromSpeedChartX(canvas, clientX, player, reference) {
  const { x, width } = chartX(canvas, clientX);
  const plotW = Math.max(1, width - SPEED_PAD.left - SPEED_PAD.right);
  const maxTime = Math.max(player.runTime, reference.runTime, 1);
  const frac = Math.max(0, Math.min(1, (x - SPEED_PAD.left) / plotW));
  return Math.min(player.runTime, frac * maxTime);
}
export function getSpeedChartMarkerAt(canvas, clientX, player, reference, analysis, slopPx = 7) {
  const { x, width } = chartX(canvas, clientX);
  const plotW = Math.max(1, width - SPEED_PAD.left - SPEED_PAD.right);
  const maxTime = Math.max(player.runTime, reference.runTime, 1);
  let best = null;
  let bestDx = slopPx;
  for (const c of analysis.critiques) {
    if (c.severity === "clean" || c.small) continue;
    const dx = Math.abs(SPEED_PAD.left + c.time / maxTime * plotW - x);
    if (dx <= bestDx) {
      best = c;
      bestDx = dx;
    }
  }
  return best;
}
export function getStageFromDeltaChartX(canvas, clientX, stages) {
  if (!stages?.length) return null;
  const { x, width } = chartX(canvas, clientX);
  const { startX, barW, barGap } = deltaBarLayout(width, stages.length);
  const i = Math.floor((x - startX + barGap / 2) / (barW + barGap));
  return i >= 0 && i < stages.length ? stages[i] : null;
}
const DELTA_PAD = { top: 24, right: 20, bottom: 34, left: 54 };
function deltaBarLayout(width, count) {
  const plotW = width - DELTA_PAD.left - DELTA_PAD.right;
  const barGap = 12;
  const barW = Math.max(16, Math.min(64, (plotW - barGap * (count + 1)) / count));
  const totalBarsW = count * barW + (count - 1) * barGap;
  return { barW, barGap, startX: DELTA_PAD.left + (plotW - totalBarsW) / 2 };
}
export function renderSpeedTimeline(canvas, player, reference, analysis, currentTime = 0, activeId = null, loop = null) {
  const size = chartSize(canvas);
  const { dpr, width, height } = size;
  const key = [player, reference, analysis, activeId, width, height, dpr];
  let cached = speedLayers.get(canvas);
  if (!cached || !sameKey(cached.key, key)) {
    const layer = cached?.layer || document.createElement("canvas");
    drawSpeedChart(setupCanvas(layer, size).ctx, width, height, player, reference, analysis, activeId);
    cached = { key, layer };
    speedLayers.set(canvas, cached);
  }
  const { ctx } = setupCanvas(canvas, size);
  ctx.drawImage(cached.layer, 0, 0, width, height);
  const pad = SPEED_PAD;
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;
  const maxTime = Math.max(player.runTime, reference.runTime, 1);
  if (loop?.active) {
    const left = pad.left + loop.a / maxTime * plotW;
    const span = Math.max(1, (loop.b - loop.a) / maxTime * plotW);
    ctx.fillStyle = "rgba(88,166,255,.18)";
    ctx.fillRect(left, pad.top, span, plotH);
    ctx.strokeStyle = "#79b8ff";
    ctx.lineWidth = 1;
    ctx.strokeRect(left, pad.top, span, plotH);
  }
  if (Number.isFinite(currentTime)) {
    const px = pad.left + Math.max(0, Math.min(maxTime, currentTime)) / maxTime * plotW;
    ctx.strokeStyle = "#f2cc60";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(px, pad.top);
    ctx.lineTo(px, pad.top + plotH);
    ctx.stroke();
    ctx.fillStyle = "#f2cc60";
    ctx.beginPath();
    ctx.arc(px, pad.top, 4, 0, Math.PI * 2);
    ctx.fill();
  }
}
function drawSpeedChart(ctx, width, height, player, reference, analysis, activeId) {
  const pad = SPEED_PAD;
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;
  const pSeries = buildSpeedSeries(player);
  const rSeries = buildSpeedSeries(reference);
  const maxTime = Math.max(player.runTime, reference.runTime, 1);
  let maxSpeed = 1e3;
  for (const pt of [...pSeries, ...rSeries]) {
    if (pt.speed > maxSpeed) maxSpeed = pt.speed;
  }
  maxSpeed = Math.ceil(maxSpeed / 250) * 250;
  const xOf = (t) => pad.left + t / maxTime * plotW;
  const yOf = (spd) => pad.top + plotH - spd / maxSpeed * plotH;
  ctx.strokeStyle = "rgba(255, 255, 255, 0.08)";
  ctx.lineWidth = 1;
  ctx.font = "11px ui-monospace, SFMono-Regular, Menlo, monospace";
  ctx.fillStyle = "#8b949e";
  ctx.textAlign = "right";
  ctx.textBaseline = "middle";
  const steps = 4;
  for (let i = 0; i <= steps; i++) {
    const spd = maxSpeed / steps * i;
    const y = yOf(spd);
    ctx.beginPath();
    ctx.moveTo(pad.left, y);
    ctx.lineTo(pad.left + plotW, y);
    ctx.stroke();
    ctx.fillText(`${Math.round(spd)}`, pad.left - 8, y);
  }
  ctx.textAlign = "center";
  ctx.textBaseline = "top";
  const timeTicks = 6;
  for (let i = 0; i <= timeTicks; i++) {
    const t = maxTime / timeTicks * i;
    ctx.fillText(formatTime(t), xOf(t), pad.top + plotH + 10);
  }
  ctx.strokeStyle = "rgba(255, 255, 255, 0.07)";
  ctx.setLineDash([4, 4]);
  for (const s of analysis.stageComparisons) {
    if (s.playerStart > 0) {
      const x = xOf(s.playerStart);
      ctx.beginPath();
      ctx.moveTo(x, pad.top);
      ctx.lineTo(x, pad.top + plotH);
      ctx.stroke();
    }
  }
  ctx.setLineDash([]);
  drawPolyline(ctx, rSeries, xOf, yOf, "#56d364", 2, [5, 4], false);
  drawPolyline(ctx, pSeries, xOf, yOf, "#58a6ff", 2.4, [], true, pad.top + plotH);
  for (const c of analysis.critiques) {
    if (c.severity === "clean" || c.small) continue;
    const x = xOf(c.time);
    const color = c.severity === "critical" ? "#f85149" : c.severity === "moderate" ? "#d29922" : "#a371f7";
    const active = c.id === activeId;
    ctx.strokeStyle = color;
    ctx.lineWidth = active ? 2.5 : 1.25;
    ctx.beginPath();
    ctx.moveTo(x, pad.top);
    ctx.lineTo(x, pad.top + plotH);
    ctx.stroke();
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x, pad.top + 6, active ? 6.5 : 4.5, 0, Math.PI * 2);
    ctx.fill();
    if (active) {
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
  }
}
export function renderRouteOrDeltaChart(canvas, player, reference, analysis) {
  const size = chartSize(canvas);
  const key = [analysis, size.width, size.height, size.dpr];
  if (sameKey(deltaKeys.get(canvas), key)) return "deltas";
  deltaKeys.set(canvas, key);
  const { ctx, width, height } = setupCanvas(canvas, size);
  renderStageDeltaBars(ctx, width, height, analysis.stageComparisons);
  return "deltas";
}
function renderStageDeltaBars(ctx, width, height, stages) {
  if (!stages.length) return;
  const pad = DELTA_PAD;
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;
  const maxAbs = Math.max(0.25, ...stages.map((s) => Math.abs(s.splitDelta)));
  const zeroY = pad.top + plotH * 0.65;
  const posScale = (zeroY - pad.top) / maxAbs;
  const negScale = (pad.top + plotH - zeroY) / maxAbs;
  ctx.strokeStyle = "rgba(255, 255, 255, 0.22)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(pad.left, zeroY);
  ctx.lineTo(pad.left + plotW, zeroY);
  ctx.stroke();
  const { barW, barGap, startX } = deltaBarLayout(width, stages.length);
  ctx.font = "11px ui-monospace, SFMono-Regular, Menlo, monospace";
  ctx.textAlign = "center";
  stages.forEach((s, i) => {
    const x = startX + i * (barW + barGap);
    const isLoss = s.splitDelta >= 0;
    const h = Math.abs(s.splitDelta) * (isLoss ? posScale : negScale);
    const y = isLoss ? zeroY - h : zeroY;
    ctx.fillStyle = isLoss ? s.splitDelta >= BIG_LOSS ? "#f85149" : s.splitDelta > 5e-3 ? "#d29922" : "#56d364" : "#56d364";
    ctx.beginPath();
    ctx.roundRect(x, y, barW, Math.max(2, h), 4);
    ctx.fill();
    ctx.fillStyle = "#e6edf3";
    ctx.fillText(formatDelta(s.splitDelta), x + barW / 2, isLoss ? y - 8 : y + h + 13);
    ctx.fillStyle = "#8b949e";
    ctx.fillText(s.label, x + barW / 2, pad.top + plotH + 14);
  });
  ctx.fillStyle = "#8b949e";
  ctx.textAlign = "right";
  ctx.fillText("0.00s", pad.left - 8, zeroY + 4);
}
function buildSpeedSeries(replay) {
  if (replay.hasFrameTelemetry && replay.frames?.length) {
    const step = Math.max(1, Math.floor(replay.frames.length / 260));
    const pts2 = [];
    for (let i = 0; i < replay.frames.length; i += step) {
      const f = replay.frames[i];
      const t = typeof f.t === "number" ? f.t : i * (replay.tickInterval || 1 / 66);
      pts2.push({ t, speed: Math.hypot(f.vx || 0, f.vy || 0) });
    }
    return pts2;
  }
  const pts = [];
  const cps = replay.checkpoints || [];
  if (!cps.length) return [{ t: 0, speed: 300 }, { t: replay.runTime || 1, speed: 300 }];
  cps.forEach((cp, idx) => {
    const startSpd = idx === 0 ? Math.min(cp.avgHorizontalSpeed, 420) : cp.avgHorizontalSpeed * 0.94;
    const midTime = cp.startTime + cp.duration * 0.52;
    pts.push({ t: cp.startTime, speed: startSpd });
    pts.push({ t: midTime, speed: cp.maxHorizontalSpeed || cp.avgHorizontalSpeed });
    pts.push({ t: cp.endTime, speed: cp.avgHorizontalSpeed });
  });
  return pts;
}
function drawPolyline(ctx, pts, xOf, yOf, strokeColor, lineWidth, dash, fillArea, baselineY) {
  if (pts.length < 2) return;
  ctx.save();
  ctx.strokeStyle = strokeColor;
  ctx.lineWidth = lineWidth;
  ctx.setLineDash(dash);
  ctx.beginPath();
  pts.forEach((pt, i) => {
    const x = xOf(pt.t);
    const y = yOf(pt.speed);
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.stroke();
  if (fillArea) {
    ctx.setLineDash([]);
    ctx.lineTo(xOf(pts[pts.length - 1].t), baselineY);
    ctx.lineTo(xOf(pts[0].t), baselineY);
    ctx.closePath();
    const grad = ctx.createLinearGradient(0, 0, 0, baselineY);
    grad.addColorStop(0, "rgba(88, 166, 255, 0.22)");
    grad.addColorStop(1, "rgba(88, 166, 255, 0.0)");
    ctx.fillStyle = grad;
    ctx.fill();
  }
  ctx.restore();
}
