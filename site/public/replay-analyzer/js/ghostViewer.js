import { sampleFrameAtTime, sampleReplayStatsAtTime, formatTime, formatDelta, BIG_LOSS } from "./surfAnalyzer.js";
export class GhostViewer {
  constructor(canvas, { onSelectCritique, onSeekTime } = {}) {
    this.canvas = canvas;
    this.onSelectCritique = onSelectCritique || (() => {
    });
    this.onSeekTime = onSeekTime || (() => {
    });
    this.player = null;
    this.reference = null;
    this.analysis = null;
    this.cameraMode = "3d";
    this.syncMode = "spot";
    this.playerTime = 0;
    this.refTime = 0;
    this.activeCritiqueId = null;
    this.hidden = false;
    this.yaw = -0.68;
    this.pitch = 0.52;
    this.zoom = 1.05;
    this.dragging = false;
    this.dragMoved = false;
    this.lastPointer = { x: 0, y: 0 };
    this.bounds = null;
    this.hitPins = [];
    this.splitTrackGeom = null;
    this._frame = 0;
    this._size = null;
    if (typeof ResizeObserver !== "undefined") {
      new ResizeObserver((entries) => {
        const box = entries[entries.length - 1].contentRect;
        const resized = !this._size || this._size.width !== box.width || this._size.height !== box.height;
        this._size = { width: box.width, height: box.height };
        if (resized && box.width > 0) this.requestRender();
      }).observe(canvas);
    }
    this._bindEvents();
  }
  requestRender() {
    if (this._frame) return;
    this._frame = requestAnimationFrame(() => {
      this._frame = 0;
      this.render();
    });
  }
  _refOrb() {
    return this.analysis?.meta?.refLabel?.orb || "REF";
  }
  setData(player, reference, analysis) {
    this.player = player;
    this.reference = reference;
    this.analysis = analysis;
    this.bounds = this._computeBounds();
    this.splitTrackGeom = null;
    this.render();
  }
  setCameraMode(mode) {
    this.cameraMode = mode;
    this.render();
  }
  setSyncMode(mode) {
    this.syncMode = mode;
    this.render();
  }
  setTime(playerTime, refTime, activeCritiqueId = null) {
    this.playerTime = playerTime;
    this.refTime = refTime;
    this.activeCritiqueId = activeCritiqueId;
    this.render();
  }
  resetCamera() {
    this.yaw = -0.68;
    this.pitch = 0.52;
    this.zoom = 1.05;
    this.render();
  }
  setHidden(hidden) {
    this.hidden = hidden;
    if (!hidden) this.render();
  }
  has3D() {
    return Boolean(this.player?.hasFrameTelemetry && this.reference?.hasFrameTelemetry);
  }
  _bindEvents() {
    this.canvas.addEventListener("pointerdown", (e) => {
      this.dragging = true;
      this.dragMoved = false;
      this.lastPointer = { x: e.clientX, y: e.clientY };
      this.canvas.setPointerCapture?.(e.pointerId);
    });
    this.canvas.addEventListener("pointermove", (e) => {
      if (!this.dragging) return;
      const dx = e.clientX - this.lastPointer.x;
      const dy = e.clientY - this.lastPointer.y;
      if (Math.hypot(dx, dy) > 3) this.dragMoved = true;
      this.lastPointer = { x: e.clientX, y: e.clientY };
      if (this.has3D() && this.cameraMode === "3d") {
        this.yaw += dx * 8e-3;
        this.pitch = clamp(this.pitch + dy * 6e-3, 0.12, 1.48);
        this.requestRender();
      }
    });
    const endDrag = (e) => {
      if (!this.dragging) return;
      this.dragging = false;
      if (!this.dragMoved) {
        this._handleClick(e);
      }
    };
    this.canvas.addEventListener("pointerup", endDrag);
    this.canvas.addEventListener("pointercancel", () => {
      this.dragging = false;
    });
    this.canvas.addEventListener("wheel", (e) => {
      if (!this.has3D()) return;
      e.preventDefault();
      const factor = e.deltaY > 0 ? 0.92 : 1.08;
      this.zoom = clamp(this.zoom * factor, 0.55, 2.8);
      this.requestRender();
    }, { passive: false });
  }
  _handleClick(e) {
    const rect = this.canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    let closestPin = null;
    let bestDist = 20;
    for (const pin of this.hitPins) {
      const d = Math.hypot(x - pin.x, y - pin.y);
      if (d < bestDist) {
        bestDist = d;
        closestPin = pin;
      }
    }
    if (closestPin) {
      this.onSelectCritique(closestPin.critique);
      return;
    }
    if (!this.has3D() && this.splitTrackGeom && this.player) {
      const { padL, plotW } = this.splitTrackGeom;
      if (x >= padL && x <= padL + plotW) {
        const frac = clamp((x - padL) / plotW, 0, 1);
        this.onSeekTime(frac * this.player.runTime);
      }
    }
  }
  _computeBounds() {
    if (!this.has3D()) return null;
    const all = [...this.player.frames, ...this.reference.frames];
    let minX = Infinity, maxX = -Infinity;
    let minY = Infinity, maxY = -Infinity;
    let minZ = Infinity, maxZ = -Infinity;
    for (const f of all) {
      if (f.x < minX) minX = f.x;
      if (f.x > maxX) maxX = f.x;
      if (f.y < minY) minY = f.y;
      if (f.y > maxY) maxY = f.y;
      if (f.z < minZ) minZ = f.z;
      if (f.z > maxZ) maxZ = f.z;
    }
    const cx = (minX + maxX) / 2;
    const cy = (minY + maxY) / 2;
    const cz = (minZ + maxZ) / 2;
    const radius = Math.max(100, Math.hypot(maxX - minX, maxY - minY, maxZ - minZ) * 0.5);
    return { minX, maxX, minY, maxY, minZ, maxZ, cx, cy, cz, radius };
  }
  _setupCanvas() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = this._size && this._size.width > 0 ? this._size : this.canvas.getBoundingClientRect();
    const width = Math.max(320, Math.floor(rect.width));
    const height = Math.max(260, Math.floor(rect.height));
    const ctx = this.canvas.getContext("2d");
    if (this.canvas.width !== width * dpr || this.canvas.height !== height * dpr || !ctx.reset) {
      this.canvas.width = width * dpr;
      this.canvas.height = height * dpr;
    } else {
      ctx.reset();
    }
    ctx.scale(dpr, dpr);
    return { ctx, width, height, dpr };
  }
  render() {
    if (this._frame) {
      cancelAnimationFrame(this._frame);
      this._frame = 0;
    }
    if (!this.player || !this.reference || !this.analysis || this.hidden) return;
    const { ctx, width, height, dpr } = this._setupCanvas();
    const draw = this.has3D() ? this.cameraMode === "3d" ? this._render3DOrbit : this.cameraMode === "top" ? this._renderTopDown : this._renderSideElevation : null;
    if (!draw) {
      this.hitPins = [];
      this._tags = [];
      this._drawBackdrop(ctx, width, height);
      this._renderSplitGhostTrack(ctx, width, height);
      return;
    }
    const key = [this.cameraMode, this.yaw, this.pitch, this.zoom, width, height, dpr, this.player, this.reference, this.analysis, this.activeCritiqueId];
    if (!this._layer || this._layer.key.some((v, i) => v !== key[i])) {
      const layer = this._layer?.canvas || document.createElement("canvas");
      layer.width = width * dpr;
      layer.height = height * dpr;
      const lctx = layer.getContext("2d");
      lctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      this.hitPins = [];
      this._tags = [];
      this._drawBackdrop(lctx, width, height);
      draw.call(this, lctx, width, height, "still");
      this._drawTags(lctx);
      this._layer = { canvas: layer, key, pins: this.hitPins };
    }
    this.hitPins = this._layer.pins;
    ctx.drawImage(this._layer.canvas, 0, 0, width, height);
    draw.call(this, ctx, width, height, "moving");
  }
  _drawBackdrop(ctx, width, height) {
    const bg = ctx.createLinearGradient(0, 0, 0, height);
    bg.addColorStop(0, "#0a0f17");
    bg.addColorStop(1, "#070a0f");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, width, height);
  }
  _project3D(x, y, z, width, height) {
    const b = this.bounds;
    const scale = Math.min(width, height) * 0.72 * this.zoom / b.radius;
    const nx = x - b.cx;
    const ny = y - b.cy;
    const nz = z - b.cz;
    let trig = this._trig;
    if (!trig || trig.yaw !== this.yaw || trig.pitch !== this.pitch) {
      trig = this._trig = { yaw: this.yaw, pitch: this.pitch, cosY: Math.cos(this.yaw), sinY: Math.sin(this.yaw), cosP: Math.cos(this.pitch), sinP: Math.sin(this.pitch) };
    }
    const { cosY, sinY, cosP, sinP } = trig;
    const rx = nx * cosY - ny * sinY;
    const ry = nx * sinY + ny * cosY;
    const py = ry * cosP - nz * sinP;
    const pz = ry * sinP + nz * cosP;
    const camDist = b.radius * 3;
    const persp = camDist / Math.max(b.radius * 0.6, camDist - py);
    return { x: width / 2 + rx * scale * persp, y: height / 2 - pz * scale * persp, depth: py, persp };
  }
  _render3DOrbit(ctx, width, height, part) {
    const b = this.bounds;
    const pFrames = this.player.frames;
    const rFrames = this.reference.frames;
    const floorZ = b.minZ - 35;
    const proj = (pt) => this._project3D(pt.x, pt.y, pt.z, width, height);
    if (part === "moving") return this._render3DOrbitGhosts(ctx, width, height, pFrames, rFrames, floorZ, proj);
    const gridSteps = 8;
    const spanX = Math.max(400, b.maxX - b.minX);
    const spanY = Math.max(400, b.maxY - b.minY);
    const gx0 = b.cx - spanX * 0.6;
    const gx1 = b.cx + spanX * 0.6;
    const gy0 = b.cy - spanY * 0.6;
    const gy1 = b.cy + spanY * 0.6;
    ctx.strokeStyle = "rgba(255, 255, 255, 0.05)";
    ctx.lineWidth = 1;
    for (let i = 0; i <= gridSteps; i++) {
      const f = i / gridSteps;
      const a = this._project3D(gx0 + (gx1 - gx0) * f, gy0, floorZ, width, height);
      const c = this._project3D(gx0 + (gx1 - gx0) * f, gy1, floorZ, width, height);
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(c.x, c.y);
      ctx.stroke();
      const d = this._project3D(gx0, gy0 + (gy1 - gy0) * f, floorZ, width, height);
      const e = this._project3D(gx1, gy0 + (gy1 - gy0) * f, floorZ, width, height);
      ctx.beginPath();
      ctx.moveTo(d.x, d.y);
      ctx.lineTo(e.x, e.y);
      ctx.stroke();
    }
    ctx.strokeStyle = "rgba(86, 211, 100, 0.12)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    rFrames.forEach((f, i) => {
      const pt = this._project3D(f.x, f.y, floorZ, width, height);
      if (i === 0) ctx.moveTo(pt.x, pt.y);
      else ctx.lineTo(pt.x, pt.y);
    });
    ctx.stroke();
    this._drawProjectedTrail(ctx, rFrames, proj, "rgba(86, 211, 100, 0.85)", 2.4, [6, 4]);
    this._drawProjectedTrail(ctx, pFrames, proj, "rgba(88, 166, 255, 0.92)", 2.6, []);
    this._draw3DMistakeZonesAndPins(ctx, pFrames, proj);
  }
  _render3DOrbitGhosts(ctx, width, height, pFrames, rFrames, floorZ, proj) {
    const pCur = sampleFrameAtTime(pFrames, this.playerTime, this.player.tickInterval);
    const rCur = sampleFrameAtTime(rFrames, this.refTime, this.reference.tickInterval);
    const pScreen = proj(pCur);
    const rScreen = proj(rCur);
    const pFloor = this._project3D(pCur.x, pCur.y, floorZ, width, height);
    const rFloor = this._project3D(rCur.x, rCur.y, floorZ, width, height);
    this._drawDropStem(ctx, pScreen, pFloor, "rgba(88, 166, 255, 0.35)");
    this._drawDropStem(ctx, rScreen, rFloor, "rgba(86, 211, 100, 0.35)");
    const dist3d = Math.hypot(rCur.x - pCur.x, rCur.y - pCur.y, rCur.z - pCur.z);
    const dz = rCur.z - pCur.z;
    if (dist3d > 25) {
      this._drawGuidanceArrow(ctx, pScreen.x, pScreen.y, rScreen.x, rScreen.y, dist3d, dz);
    }
    this._drawGhostPair(ctx, rScreen, pScreen);
  }
  _renderTopDown(ctx, width, height, part) {
    const b = this.bounds;
    const pad = 42;
    const spanX = Math.max(100, b.maxX - b.minX);
    const spanY = Math.max(100, b.maxY - b.minY);
    const scale = Math.min((width - pad * 2) / spanX, (height - pad * 2) / spanY) * this.zoom;
    const ox = width / 2 - b.cx * scale;
    const oy = height / 2 + b.cy * scale;
    const proj = (pt) => ({ x: ox + pt.x * scale, y: oy - pt.y * scale });
    if (part !== "moving") {
      this._draw2DGrid(ctx, width, height);
      this._drawProjectedTrail(ctx, this.reference.frames, proj, "rgba(86, 211, 100, 0.85)", 2.5, [6, 4]);
      this._drawProjectedTrail(ctx, this.player.frames, proj, "rgba(88, 166, 255, 0.92)", 2.8, []);
      this._draw3DMistakeZonesAndPins(ctx, this.player.frames, proj);
      ctx.fillStyle = "#8b949e";
      ctx.font = "11px ui-monospace, SFMono-Regular, Menlo, monospace";
      ctx.textAlign = "left";
      ctx.fillText("TOP-DOWN LINE VIEW (X / Y)", 14, 22);
      return;
    }
    const pCur = sampleFrameAtTime(this.player.frames, this.playerTime, this.player.tickInterval);
    const rCur = sampleFrameAtTime(this.reference.frames, this.refTime, this.reference.tickInterval);
    const pScreen = proj(pCur);
    const rScreen = proj(rCur);
    const dist2d = Math.hypot(rCur.x - pCur.x, rCur.y - pCur.y);
    if (dist2d > 20) {
      this._drawGuidanceArrow(ctx, pScreen.x, pScreen.y, rScreen.x, rScreen.y, dist2d, rCur.z - pCur.z);
    }
    this._drawGhostPair(ctx, rScreen, pScreen);
  }
  _renderSideElevation(ctx, width, height, part) {
    const b = this.bounds;
    const pad = { top: 34, right: 28, bottom: 34, left: 56 };
    const plotW = width - pad.left - pad.right;
    const plotH = height - pad.top - pad.bottom;
    const pFrames = this.player.frames;
    const rFrames = this.reference.frames;
    const maxT = Math.max(this.player.runTime, this.reference.runTime, 1);
    const minZ = b.minZ - 40;
    const maxZ = b.maxZ + 40;
    const spanZ = Math.max(80, maxZ - minZ);
    const xOf = (t) => pad.left + t / maxT * plotW;
    const yOf = (z) => pad.top + plotH - (z - minZ) / spanZ * plotH;
    if (part === "moving") {
      ctx.textBaseline = "middle";
      const pCur = sampleFrameAtTime(pFrames, this.playerTime, this.player.tickInterval);
      const rCur = sampleFrameAtTime(rFrames, this.refTime, this.reference.tickInterval);
      const pScreen = { x: xOf(this.playerTime), y: yOf(pCur.z || 0) };
      const rScreen = { x: xOf(this.refTime), y: yOf(rCur.z || 0) };
      const dz = (rCur.z || 0) - (pCur.z || 0);
      if (Math.abs(dz) > 18) {
        this._drawGuidanceArrow(ctx, pScreen.x, pScreen.y, rScreen.x, rScreen.y, Math.abs(dz), dz);
      }
      this._drawGhostPair(ctx, rScreen, pScreen);
      return;
    }
    ctx.strokeStyle = "rgba(255, 255, 255, 0.07)";
    ctx.lineWidth = 1;
    ctx.font = "11px ui-monospace, SFMono-Regular, Menlo, monospace";
    ctx.fillStyle = "#8b949e";
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    for (let i = 0; i <= 4; i++) {
      const z = minZ + spanZ / 4 * i;
      const y = yOf(z);
      ctx.beginPath();
      ctx.moveTo(pad.left, y);
      ctx.lineTo(pad.left + plotW, y);
      ctx.stroke();
      ctx.fillText(`${Math.round(z)}u`, pad.left - 8, y);
    }
    const projP = (f) => ({ x: xOf(f.t ?? 0), y: yOf(f.z || 0) });
    const projR = (f) => ({ x: xOf(f.t ?? 0), y: yOf(f.z || 0) });
    this._drawProjectedTrail(ctx, rFrames, projR, "rgba(86, 211, 100, 0.85)", 2.4, [6, 4]);
    this._drawProjectedTrail(ctx, pFrames, projP, "rgba(88, 166, 255, 0.92)", 2.6, []);
    this._draw3DMistakeZonesAndPins(ctx, pFrames, projP);
    ctx.fillStyle = "#8b949e";
    ctx.textAlign = "left";
    ctx.fillText("ELEVATION / RAMP SWOOP HEIGHT (Z)", pad.left, 18);
  }
  _renderSplitGhostTrack(ctx, width, height) {
    const stages = this.analysis.stageComparisons || [];
    const padL = 44;
    const padR = 44;
    const plotW = width - padL - padR;
    const midY = height * 0.52;
    this.splitTrackGeom = { padL, plotW };
    this._draw2DGrid(ctx, width, height);
    const totalRefTime = Math.max(1, this.reference.runTime);
    const totalPlayerTime = Math.max(1, this.player.runTime);
    const samples = 140;
    const wrPts = [];
    const playerPts = [];
    for (let i = 0; i <= samples; i++) {
      const frac = i / samples;
      const x = padL + frac * plotW;
      const baseCurve = Math.sin(frac * Math.PI * 3.2) * (height * 0.14);
      wrPts.push({ x, y: midY + baseCurve });
      const stage = this._stageAtFrac(stages, frac);
      const extraDist = stage ? Math.max(0, stage.distDelta) : 0;
      const wideAmp = clamp(extraDist / 4.2, 0, 56);
      const localWave = stage ? Math.sin(clamp((frac * totalPlayerTime - stage.playerStart) / Math.max(0.1, stage.playerDuration), 0, 1) * Math.PI) : 0;
      const dirSign = Math.cos(frac * Math.PI * 3.2) >= 0 ? -1 : 1;
      playerPts.push({ x, y: midY + baseCurve + dirSign * wideAmp * localWave });
    }
    ctx.strokeStyle = "rgba(255, 255, 255, 0.05)";
    ctx.lineWidth = 44;
    ctx.lineCap = "round";
    ctx.beginPath();
    wrPts.forEach((p, i) => i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y));
    ctx.stroke();
    ctx.font = "11px ui-monospace, SFMono-Regular, Menlo, monospace";
    ctx.textAlign = "center";
    stages.forEach((s) => {
      const frac = clamp(s.playerStart / totalPlayerTime, 0, 1);
      const x = padL + frac * plotW;
      ctx.strokeStyle = "rgba(255, 255, 255, 0.12)";
      ctx.lineWidth = 1;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(x, 38);
      ctx.lineTo(x, height - 34);
      ctx.stroke();
      ctx.setLineDash([]);
      const midFrac = clamp((s.playerStart + s.playerDuration * 0.5) / totalPlayerTime, 0, 1);
      const labelX = padL + midFrac * plotW;
      ctx.fillStyle = "#8b949e";
      ctx.fillText(s.label, labelX, 26);
      ctx.fillStyle = s.splitDelta <= 5e-3 ? "#56d364" : s.splitDelta >= BIG_LOSS ? "#f85149" : "#d29922";
      ctx.fillText(formatDelta(s.splitDelta), labelX, height - 16);
    });
    ctx.strokeStyle = "rgba(86, 211, 100, 0.85)";
    ctx.lineWidth = 2.6;
    ctx.setLineDash([6, 4]);
    ctx.beginPath();
    wrPts.forEach((p, i) => i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y));
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.strokeStyle = "#58a6ff";
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    playerPts.forEach((p, i) => i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y));
    ctx.stroke();
    for (const c of this.analysis.critiques) {
      if (c.severity === "clean" || c.small) continue;
      const frac = clamp(c.time / totalPlayerTime, 0, 1);
      const idx = Math.min(samples, Math.round(frac * samples));
      const pt = playerPts[idx];
      const isSelected = this.activeCritiqueId === c.id;
      const color = c.severity === "critical" ? "#f85149" : c.severity === "moderate" ? "#d29922" : "#a371f7";
      const endFrac = clamp((c.endTime || c.time + 1) / totalPlayerTime, frac, 1);
      const endIdx = Math.min(samples, Math.round(endFrac * samples));
      ctx.strokeStyle = color;
      ctx.lineWidth = isSelected ? 5 : 3.5;
      ctx.beginPath();
      for (let k = idx; k <= endIdx; k++) {
        if (k === idx) ctx.moveTo(playerPts[k].x, playerPts[k].y);
        else ctx.lineTo(playerPts[k].x, playerPts[k].y);
      }
      ctx.stroke();
      this._drawMistakePin(ctx, pt.x, pt.y - 16, color, c, isSelected);
    }
    this._drawTags(ctx);
    const pFrac = clamp(this.playerTime / totalPlayerTime, 0, 1);
    const rFrac = this.syncMode === "spot" ? pFrac : clamp(this.refTime / totalRefTime, 0, 1);
    const pPt = samplePolyline(playerPts, pFrac);
    const rPt = samplePolyline(wrPts, rFrac);
    const gapPx = Math.hypot(rPt.x - pPt.x, rPt.y - pPt.y);
    if (gapPx > 14) {
      const pStats = sampleReplayStatsAtTime(this.player, this.playerTime);
      const rStats = sampleReplayStatsAtTime(this.reference, this.refTime);
      const spdDiff = Math.round(rStats.speed - pStats.speed);
      const label = this.syncMode === "spot" ? spdDiff > 25 ? `Tighter line • +${spdDiff} u/s` : `${this._refOrb()}'s tighter line` : `${this._refOrb()} ahead (${formatDelta(this.playerTime - this.refTime)})`;
      this._drawSimpleArrow(ctx, pPt.x, pPt.y, rPt.x, rPt.y, label);
    }
    this._drawGhostPair(ctx, rPt, pPt);
  }
  _stageAtFrac(stages, frac) {
    if (!stages.length || !this.player) return null;
    const t = frac * this.player.runTime;
    return stages.find((s) => t >= s.playerStart && t <= s.playerEnd) || stages[stages.length - 1];
  }
  _drawProjectedTrail(ctx, frames, proj, color, lineWidth, dash) {
    if (!frames.length) return;
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = lineWidth;
    ctx.setLineDash(dash);
    ctx.beginPath();
    frames.forEach((f, i) => {
      const p = proj(f);
      if (i === 0) ctx.moveTo(p.x, p.y);
      else ctx.lineTo(p.x, p.y);
    });
    ctx.stroke();
    ctx.restore();
  }
  _draw3DMistakeZonesAndPins(ctx, pFrames, proj) {
    const dt = this.player.tickInterval || 1 / 66;
    for (const c of this.analysis.critiques) {
      if (c.severity === "clean" || c.small) continue;
      const isSelected = this.activeCritiqueId === c.id;
      const color = c.severity === "critical" ? "#f85149" : c.severity === "moderate" ? "#d29922" : "#a371f7";
      ctx.save();
      ctx.strokeStyle = color;
      ctx.lineWidth = isSelected ? 5.5 : 3.8;
      ctx.beginPath();
      let started = false;
      const endT = Math.max(c.time + 0.8, c.endTime || c.time + 0.8);
      for (let i = 0; i < pFrames.length; i++) {
        const ft = pFrames[i].t ?? i * dt;
        if (ft >= c.time && ft <= endT) {
          const pt = proj(pFrames[i]);
          if (!started) {
            ctx.moveTo(pt.x, pt.y);
            started = true;
          } else {
            ctx.lineTo(pt.x, pt.y);
          }
        }
      }
      ctx.stroke();
      ctx.restore();
      const startFrame = sampleFrameAtTime(pFrames, c.time, dt);
      const pinPt = proj(startFrame);
      this._drawMistakePin(ctx, pinPt.x, pinPt.y - 16, color, c, isSelected);
    }
  }
  _drawMistakePin(ctx, x, y, color, critique, isSelected) {
    this.hitPins.push({ x, y, critique });
    ctx.save();
    if (isSelected) {
      ctx.beginPath();
      ctx.arc(x, y, 13, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(248, 81, 73, 0.25)";
      ctx.fill();
    }
    ctx.beginPath();
    ctx.arc(x, y, isSelected ? 7.5 : 5.5, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
    ctx.lineWidth = 1.8;
    ctx.strokeStyle = "#080c12";
    ctx.stroke();
    if (isSelected || critique.severity === "critical") {
      const text = formatTime(critique.time);
      ctx.font = "bold 10px ui-monospace, SFMono-Regular, Menlo, monospace";
      const w = ctx.measureText(text).width + 10;
      const tags = this._tags ||= [];
      let top = y - 24;
      const covers = (o) => x - w / 2 < o.right + 3 && x + w / 2 > o.left - 3 && top < o.bottom + 3 && top + 16 > o.top - 3;
      for (let k = 0; k < 6 && tags.some(covers); k++) top -= 20;
      tags.push({ x, y, w, top, text, color, left: x - w / 2, right: x + w / 2, bottom: top + 16 });
    }
    ctx.restore();
  }
  _drawTags(ctx) {
    const tags = this._tags || [];
    this._tags = [];
    if (!tags.length) return;
    ctx.save();
    ctx.lineWidth = 1;
    for (const g of tags) {
      if (g.top >= g.y - 24) continue;
      ctx.strokeStyle = g.color;
      ctx.beginPath();
      ctx.moveTo(g.x, g.top + 16);
      ctx.lineTo(g.x, g.y - 8);
      ctx.stroke();
    }
    ctx.font = "bold 10px ui-monospace, SFMono-Regular, Menlo, monospace";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    for (const g of tags) {
      ctx.fillStyle = "rgba(13, 17, 23, 0.9)";
      ctx.strokeStyle = g.color;
      ctx.beginPath();
      ctx.roundRect(g.x - g.w / 2, g.top, g.w, 16, 4);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#e6edf3";
      ctx.fillText(g.text, g.x, g.top + 8);
    }
    ctx.restore();
  }
  _drawGhostPair(ctx, ref, you) {
    const near = Math.abs(ref.x - you.x) < 40 && Math.abs(ref.y - you.y) < 26;
    this._drawGhostOrb(ctx, ref.x, ref.y, "#56d364", this._refOrb(), near);
    this._drawGhostOrb(ctx, you.x, you.y, "#58a6ff", "YOU");
  }
  _drawGhostOrb(ctx, x, y, color, label, labelAbove = false) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, 11, 0, Math.PI * 2);
    ctx.fillStyle = color + "33";
    ctx.fill();
    ctx.beginPath();
    ctx.arc(x, y, 6, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = "#080c12";
    ctx.stroke();
    ctx.font = "bold 10px ui-monospace, SFMono-Regular, Menlo, monospace";
    ctx.fillStyle = color;
    ctx.textAlign = "center";
    ctx.fillText(label, x, labelAbove ? y - (ctx.textBaseline === "middle" ? 19 : 14) : y + 18);
    ctx.restore();
  }
  _drawDropStem(ctx, top, bottom, color) {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = 1;
    ctx.setLineDash([3, 3]);
    ctx.beginPath();
    ctx.moveTo(top.x, top.y);
    ctx.lineTo(bottom.x, bottom.y);
    ctx.stroke();
    ctx.restore();
  }
  _drawGuidanceArrow(ctx, x1, y1, x2, y2, distUnits, dz) {
    const heightText = Math.abs(dz) > 25 ? dz < 0 ? ` • ${Math.round(Math.abs(dz))}u lower` : ` • ${Math.round(dz)}u higher` : "";
    const label = `GO HERE (${Math.round(distUnits)}u${heightText})`;
    this._drawSimpleArrow(ctx, x1, y1, x2, y2, label);
  }
  _drawSimpleArrow(ctx, x1, y1, x2, y2, label) {
    const angle = Math.atan2(y2 - y1, x2 - x1);
    const len = Math.hypot(x2 - x1, y2 - y1);
    if (len < 10) return;
    const ex = x2 - Math.cos(angle) * 9;
    const ey = y2 - Math.sin(angle) * 9;
    ctx.save();
    ctx.strokeStyle = "#f2cc60";
    ctx.fillStyle = "#f2cc60";
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(ex, ey);
    ctx.stroke();
    const headLen = 9;
    ctx.beginPath();
    ctx.moveTo(ex, ey);
    ctx.lineTo(ex - headLen * Math.cos(angle - 0.45), ey - headLen * Math.sin(angle - 0.45));
    ctx.lineTo(ex - headLen * Math.cos(angle + 0.45), ey - headLen * Math.sin(angle + 0.45));
    ctx.closePath();
    ctx.fill();
    const mx = (x1 + x2) / 2;
    const my = (y1 + y2) / 2 - 14;
    ctx.font = "bold 10px ui-monospace, SFMono-Regular, Menlo, monospace";
    const tw = ctx.measureText(label).width + 12;
    ctx.fillStyle = "rgba(13, 17, 23, 0.92)";
    ctx.strokeStyle = "rgba(242, 204, 96, 0.7)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(mx - tw / 2, my - 9, tw, 18, 5);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#f2cc60";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(label, mx, my);
    ctx.restore();
  }
  _draw2DGrid(ctx, width, height) {
    ctx.strokeStyle = "rgba(255, 255, 255, 0.04)";
    ctx.lineWidth = 1;
    const step = 48;
    for (let x = step; x < width; x += step) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, height);
      ctx.stroke();
    }
    for (let y = step; y < height; y += step) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
      ctx.stroke();
    }
  }
}
function samplePolyline(pts, frac) {
  if (!pts.length) return { x: 0, y: 0 };
  const f = clamp(frac, 0, 1) * (pts.length - 1);
  const i = Math.floor(f);
  const j = Math.min(pts.length - 1, i + 1);
  const a = f - i;
  return { x: pts[i].x + (pts[j].x - pts[i].x) * a, y: pts[i].y + (pts[j].y - pts[i].y) * a };
}
function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}
