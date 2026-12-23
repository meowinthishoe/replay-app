import { wrapAngle } from "./mtvParser.js";
import { tickHabits, habitsBetween, habitStretches, habitCount, keyStrafes, HABITS, HABIT_TEXT, seconds } from "./habits.js";
const DEFAULT_REF_LABEL = { short: "reference", the: "the reference", orb: "REF" };
const cap = (str) => str.charAt(0).toUpperCase() + str.slice(1);
const low = (str) => str.charAt(0).toLowerCase() + str.slice(1).replace(/\.$/, "");
const fmt = (v) => Math.round(v).toLocaleString("en-US");
export const SMALL_MISTAKE = 0.15;
export const BIG_LOSS = 0.35;
export const lossSeverity = (sec) => sec >= BIG_LOSS ? "critical" : sec >= SMALL_MISTAKE ? "moderate" : "minor";
const HEIGHT_FIX = { up: "stay higher (board the ramp higher up and ride along its upper part)", down: "stay lower (aim down along the ramp instead of floating high above it)" };
const LANDING_FIX = "land flatter: match the ramp's slope before you touch it and land higher up its face, so the fall turns into forward speed instead of stopping you";
export function analyzeSurfRun(player, reference, { refLabel = DEFAULT_REF_LABEL } = {}) {
  const L = { ...DEFAULT_REF_LABEL, ...refLabel };
  const timeDelta = player.runTime - reference.runTime;
  const paceRatio = reference.runTime > 0 ? reference.runTime / Math.max(1e-3, player.runTime) : 1;
  const spatial = spatialSections(player, reference);
  const stageComparisons = buildStageComparisons(player, reference, spatial);
  const spotMap = buildSpotMap(stageComparisons, player, reference);
  const frameMetrics = analyzeFrameTelemetry(player, reference, spotMap, L);
  if (frameMetrics) useStageDeviation(frameMetrics, stageComparisons);
  const speedScore = computeSpeedScore(player, reference, stageComparisons, frameAverageSpeed(player), frameAverageSpeed(reference));
  const smoothnessScore = computeSmoothnessScore(player, reference, stageComparisons, frameMetrics);
  const angleScore = computeAngleScore(player, reference, stageComparisons, frameMetrics);
  const routeScore = computeRouteScore(player, reference, stageComparisons, frameMetrics);
  const overallScore = Math.round(speedScore * 0.35 + smoothnessScore * 0.25 + angleScore * 0.2 + routeScore * 0.2);
  const grade = scoreToGrade(overallScore);
  const habits = analyzeHabits(player, reference, stageComparisons, spotMap);
  findWorstStretches(stageComparisons, player, reference, spotMap, habits, frameMetrics?.anomalies || [], L);
  const critiques = buildTimestampedCritiques(player, reference, stageComparisons, frameMetrics, L, habits);
  measureMistakeCosts(critiques, stageComparisons, player, reference, spotMap, L);
  const coaching = buildCoachingPlan(player, reference, stageComparisons, critiques, frameMetrics, L, habits, spotMap);
  return { meta: { mapName: player.mapName || reference.mapName, tickrate: player.tickrate || 66, playerName: player.playerName || "Your Run", referenceName: reference.playerName || "Reference", playerTime: player.runTime, referenceTime: reference.runTime, timeDelta, pacePercent: paceRatio * 100, hasFrameTelemetry: Boolean(player.hasFrameTelemetry && reference.hasFrameTelemetry), spatialSplits: Boolean(spatial), refLabel: L }, notices: compatibilityNotices(player, reference, spatial), grades: { overallScore, overallGrade: grade, speed: { score: Math.round(speedScore), grade: scoreToGrade(speedScore) }, smoothness: { score: Math.round(smoothnessScore), grade: scoreToGrade(smoothnessScore) }, angles: { score: Math.round(angleScore), grade: scoreToGrade(angleScore) }, route: { score: Math.round(routeScore), grade: scoreToGrade(routeScore) } }, stageComparisons, critiques, coaching, frameMetrics, spotMap };
}
function useStageDeviation(frameMetrics, stages) {
  const rows = stages.filter((s) => s.offLineAvg != null);
  if (!rows.length) return;
  const total = rows.reduce((a, s) => a + s.playerDuration, 0) || 1;
  frameMetrics.avgPathDeviation = rows.reduce((a, s) => a + s.offLineAvg * s.playerDuration, 0) / total;
  const worst = rows.filter((s) => !s.differentRoute && !s.offRouteStretch).sort((a, b) => b.offLineMax - a.offLineMax)[0];
  frameMetrics.maxPathDeviation = worst ? worst.offLineMax : 0;
  if (worst) {
    frameMetrics.maxDeviationTime = worst.offLineMaxAt;
    frameMetrics.maxDeviationRefTime = worst.offLineMaxRefAt;
    frameMetrics.maxDeviationVec = worst.offLineMaxVec;
  }
}
const SPOT_STEP = 0.05;
function frameIndexAt(frames, t, dt) {
  let lo = 0;
  let hi = frames.length - 1;
  while (lo < hi) {
    const mid = lo + hi >> 1;
    if (frameTime(frames, mid, dt) < t) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}
function buildSpotMap(stages, player, reference) {
  if (!hasFrames(player) || !hasFrames(reference) || !stages.length || !(player.runTime > 0)) return null;
  const pDt = player.tickInterval || 1 / 66;
  const rDt = reference.tickInterval || 1 / 66;
  const R = reference.frames;
  const n = Math.floor(player.runTime / SPOT_STEP) + 1;
  const raw = new Float64Array(n);
  const ok = new Uint8Array(n);
  const stageOf = new Int32Array(n).fill(-1);
  for (let i = 0; i < n; i++) {
    const t = Math.min(player.runTime, i * SPOT_STEP);
    const k = stages.findIndex((s) => t >= s.playerStart && t < s.playerEnd);
    const st = k >= 0 ? stages[k] : stages[stages.length - 1];
    stageOf[i] = k >= 0 ? k : stages.length - 1;
    const pf = sampleFrameAtTime(player.frames, t, pDt);
    const from = frameIndexAt(R, st.refStart - 0.02, rDt);
    const to = frameIndexAt(R, st.refEnd + 0.02, rDt);
    let best = Infinity;
    let bestT = st.refStart;
    for (let j = from; j <= to; j++) {
      const rf = R[j];
      const d = (pf.x - rf.x) ** 2 + (pf.y - rf.y) ** 2 + ((pf.z - rf.z) * 0.7) ** 2;
      if (d < best) {
        best = d;
        bestT = frameTime(R, j, rDt);
      }
    }
    raw[i] = bestT;
    ok[i] = Math.sqrt(best) <= FAR_OFF_LINE ? 1 : 0;
  }
  const ts = new Float64Array(n);
  stages.forEach((st, k) => {
    const idx = [];
    for (let i = 0; i < n; i++) if (stageOf[i] === k) idx.push(i);
    if (!idx.length) return;
    const med = /* @__PURE__ */ new Map();
    for (let a2 = 0; a2 < idx.length; a2++) {
      const i = idx[a2];
      if (!ok[i]) continue;
      const near = [];
      for (let b = Math.max(0, a2 - 2); b <= Math.min(idx.length - 1, a2 + 2); b++) if (ok[idx[b]]) near.push(raw[idx[b]]);
      near.sort((x, y) => x - y);
      med.set(i, near[near.length >> 1]);
    }
    const anchors = [{ x: st.playerStart, y: st.refStart }];
    for (const i of idx) if (med.has(i)) anchors.push({ x: i * SPOT_STEP, y: med.get(i) });
    anchors.push({ x: st.playerEnd, y: st.refEnd });
    let a = 0;
    let floor = st.refStart;
    for (const i of idx) {
      const x = i * SPOT_STEP;
      let y;
      if (med.has(i)) y = med.get(i);
      else {
        while (a < anchors.length - 2 && anchors[a + 1].x <= x) a++;
        const p0 = anchors[a];
        const p1 = anchors[a + 1];
        y = p1.x > p0.x ? p0.y + (x - p0.x) / (p1.x - p0.x) * (p1.y - p0.y) : p0.y;
      }
      floor = Math.max(floor, Math.min(st.refEnd, Math.max(st.refStart, y)));
      ts[i] = floor;
    }
  });
  return { step: SPOT_STEP, ts, ok };
}
function spotLookup(map, playerTime) {
  const x = Math.max(0, playerTime) / map.step;
  const i = Math.min(map.ts.length - 1, Math.floor(x));
  const j = Math.min(map.ts.length - 1, i + 1);
  const f = Math.min(1, x - i);
  return { t: map.ts[i] + (map.ts[j] - map.ts[i]) * f, reliable: Boolean(map.ok[i] && map.ok[j]) };
}
const COST_AFTER = 2;
function measureMistakeCosts(critiques, stages, player, reference, spotMap, L = DEFAULT_REF_LABEL) {
  const gapAround = (from, to) => {
    const vals = [];
    for (let k = 0; k <= 4; k++) {
      const t = from + (to - from) * k / 4;
      const sp = spotLookup(spotMap, t);
      if (!sp.reliable) return null;
      vals.push(t - sp.t);
    }
    vals.sort((a, b) => a - b);
    return vals[2];
  };
  for (const c of critiques) {
    if (c.severity === "clean") {
      c.small = false;
      continue;
    }
    if (c.kind !== "moment") {
      c.severity = lossSeverity(c.impactSeconds);
      c.small = !(c.impactSeconds >= SMALL_MISTAKE);
      continue;
    }
    if (spotMap) c.refTime = spotLookup(spotMap, c.time).t;
    const st = stages.find((s) => c.time >= s.playerStart && c.time < s.playerEnd);
    const lo = st ? st.playerStart : 0;
    const hi = st ? st.playerEnd : player.runTime;
    const from = Math.max(lo, c.time - 0.3);
    const to = Math.min(hi, c.time + COST_AFTER);
    const before = spotMap && to - c.time >= 0.5 ? gapAround(Math.max(lo, from - 0.3), from) : null;
    const after = before != null ? gapAround(Math.max(c.time, to - 0.3), to) : null;
    if (before == null || after == null) {
      c.estimated = true;
      if (st) c.impactSeconds = Math.round(Math.min(c.impactSeconds, Math.max(0, st.splitDelta)) * 100) / 100;
    } else {
      const cost = Math.round((after - before) * 100) / 100;
      c.impactSeconds = cost;
      c.estimated = false;
      const span = `from ${formatTime(from)} to ${formatTime(to)}`;
      const result = cost > 5e-3 ? `Against ${L.the} at the same spots, it cost you ${cost.toFixed(2)}s ${span}.` : cost < -5e-3 ? `Against ${L.the} at the same spots you still gained ${Math.abs(cost).toFixed(2)}s ${span}, so it cost no time.` : `Against ${L.the} at the same spots it cost no measurable time ${span}.`;
      c.whatHappened = `${c.whatHappened} ${result}`;
      if (!(cost > 5e-3)) {
        c.howToFix = c.category === "route" ? `Nothing to fix: it cost no time against ${L.the} here, so it may be a line of your own that works.` : `Nothing to fix: it cost no time against ${L.the} here (whatever it lost, you made up right after).`;
        c.directionHint = "No time lost";
        c.noCost = true;
      }
    }
    c.severity = lossSeverity(c.impactSeconds);
    c.small = !(c.impactSeconds >= SMALL_MISTAKE);
    c.detail = `${c.whatHappened} ${c.howToFix}`;
  }
}
function buildStageComparisons(player, reference, spatial = null) {
  const pCps = spatial ? spatial.player : player.checkpoints || [];
  const rCps = spatial ? spatial.reference : reference.checkpoints || [];
  const count = Math.min(pCps.length, rCps.length);
  const rows = [];
  for (let i = 0; i < count; i++) {
    const p = pCps[i];
    const r = rCps[i];
    const splitDelta = p.duration - r.duration;
    const cumDelta = p.endTime - r.endTime;
    const avgSpeedDelta = p.avgHorizontalSpeed - r.avgHorizontalSpeed;
    const maxSpeedDelta = p.maxHorizontalSpeed - r.maxHorizontalSpeed;
    const distDelta = p.horizontalDistance - r.horizontalDistance;
    const overallDistDelta = p.overallDistance - r.overallDistance;
    const strafeDelta = (p.strafes ?? 0) - (r.strafes ?? 0);
    const jumpDelta = (p.jumps ?? 0) - (r.jumps ?? 0);
    rows.push({ index: i, label: p.label || r.label || `Stage ${i + 1}`, playerStart: p.startTime, playerEnd: p.endTime, refStart: r.startTime, refEnd: r.endTime, playerDuration: p.duration, refDuration: r.duration, splitDelta, cumDelta, speedWord: p.speedIsTop || r.speedIsTop ? "top speed" : "avg speed", playerAvgSpeed: p.avgHorizontalSpeed, refAvgSpeed: r.avgHorizontalSpeed, avgSpeedDelta, playerMaxSpeed: p.maxHorizontalSpeed, refMaxSpeed: r.maxHorizontalSpeed, maxSpeedDelta, playerDist: p.horizontalDistance, refDist: r.horizontalDistance, distDelta, overallDistDelta, playerStrafes: p.strafes, refStrafes: r.strafes, strafeDelta, playerJumps: p.jumps, refJumps: r.jumps, jumpDelta });
  }
  addRouteStats(rows, player, reference);
  for (const row of rows) {
    const speedRatio = row.refAvgSpeed > 0 ? row.playerAvgSpeed / row.refAvgSpeed : 1;
    const timeRatio = row.playerDuration > 0 ? row.refDuration / row.playerDuration : 1;
    const distPenalty = row.refDist > 0 ? Math.max(0, (row.playerDist - row.refDist) / row.refDist) * 60 : 0;
    const stageScore = clamp(ratioScore(timeRatio) * 0.55 + ratioScore(speedRatio) * 0.45 - distPenalty, 20, 100);
    row.score = Math.round(stageScore);
    row.grade = scoreToGrade(stageScore);
  }
  return rows;
}
function frameAverageSpeed(replay) {
  if (!hasFrames(replay)) return null;
  let sum = 0;
  let n = 0;
  for (const f of replay.frames) {
    if ((f.t ?? 0) < 0) continue;
    sum += Math.hypot(f.vx || 0, f.vy || 0);
    n++;
  }
  return n ? sum / n : null;
}
function addRouteStats(rows, player, reference) {
  if (!hasFrames(player) || !hasFrames(reference)) return;
  const pDt = player.tickInterval || 1 / 66;
  const rDt = reference.tickInterval || 1 / 66;
  const slice = (frames, dt, start, end) => {
    const out = [];
    for (let i = 0; i < frames.length; i++) {
      const t = frameTime(frames, i, dt);
      if (t < start) continue;
      if (t > end) break;
      out.push(frames[i]);
    }
    return out;
  };
  const pathLength = (fs) => {
    let d = 0;
    for (let i = 1; i < fs.length; i++) {
      const a = fs[i - 1];
      const b = fs[i];
      const step = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z);
      if (step <= TELEPORT_STEP) d += step;
    }
    return d;
  };
  if (keyStrafes(player.frames) != null && keyStrafes(reference.frames) != null) {
    for (const row of rows) {
      row.playerStrafes = keyStrafes(slice(player.frames, pDt, row.playerStart, row.playerEnd));
      row.refStrafes = keyStrafes(slice(reference.frames, rDt, row.refStart, row.refEnd));
      row.strafeDelta = row.playerStrafes - row.refStrafes;
    }
  }
  for (const row of rows) {
    const pf = slice(player.frames, pDt, row.playerStart, row.playerEnd);
    const rf = slice(reference.frames, rDt, row.refStart, row.refEnd);
    if (pf.length < 10 || rf.length < 10) continue;
    row.playerPath = pathLength(pf);
    row.refPath = pathLength(rf);
    row.pathDelta = row.playerPath - row.refPath;
    if (row.playerPath > 0 && row.playerDuration > 0) {
      const path = row.pathDelta * row.playerDuration / row.playerPath;
      row.timeSplit = { path, speed: row.splitDelta - path };
    }
    const speeds = (fs) => {
      let sum2 = 0;
      let top = 0;
      for (const f of fs) {
        const h = Math.hypot(f.vx || 0, f.vy || 0);
        sum2 += h;
        if (h > top) top = h;
      }
      return { avg: sum2 / fs.length, top };
    };
    const ps = speeds(pf);
    const rs = speeds(rf);
    row.playerAvgSpeed = ps.avg;
    row.playerSync = strafeSync(pf);
    row.refSync = strafeSync(rf);
    row.refAvgSpeed = rs.avg;
    row.avgSpeedDelta = ps.avg - rs.avg;
    row.speedWord = "avg speed";
    if (!(row.playerMaxSpeed > 0)) row.playerMaxSpeed = ps.top;
    if (!(row.refMaxSpeed > 0)) row.refMaxSpeed = rs.top;
    row.maxSpeedDelta = row.playerMaxSpeed - row.refMaxSpeed;
    const pStep = Math.max(1, Math.floor(pf.length / 150));
    const rStep = Math.max(1, Math.floor(rf.length / 800));
    let sum = 0;
    let n = 0;
    let worst = 0;
    let worstAt = row.playerStart;
    let runFrom = null;
    let longest = null;
    let worstVec = { dx: 0, dy: 0, dz: 0 };
    let worstRefAt = row.refStart;
    for (let i = 0; i < pf.length; i += pStep) {
      const a = pf[i];
      let best = Infinity;
      let bestB = rf[0];
      let bestJ = 0;
      for (let j = 0; j < rf.length; j += rStep) {
        const b = rf[j];
        const d = (a.x - b.x) ** 2 + (a.y - b.y) ** 2 + (a.z - b.z) ** 2;
        if (d < best) {
          best = d;
          bestB = b;
          bestJ = j;
        }
      }
      best = Math.sqrt(best);
      sum += best;
      n++;
      const at = typeof a.t === "number" ? a.t : row.playerStart + i * pDt;
      if (best > worst) {
        worst = best;
        worstAt = at;
        worstVec = { dx: bestB.x - a.x, dy: bestB.y - a.y, dz: bestB.z - a.z };
        worstRefAt = typeof bestB.t === "number" ? bestB.t : row.refStart + bestJ * rDt;
      }
      if (best > FAR_OFF_LINE) {
        if (runFrom === null) runFrom = at;
        if (!longest || at - runFrom > longest.to - longest.from) longest = { from: runFrom, to: at };
      } else {
        runFrom = null;
      }
    }
    row.offLineAvg = n ? sum / n : null;
    row.offLineMax = worst;
    row.offLineMaxAt = worstAt;
    row.offLineMaxVec = worstVec;
    row.offLineMaxRefAt = worstRefAt;
    row.differentRoute = row.offLineAvg > DIFFERENT_ROUTE_AVG;
    row.offRouteStretch = longest && longest.to - longest.from >= 0.4 ? longest : null;
  }
}
const FAR_OFF_LINE = 700;
const DIFFERENT_ROUTE_AVG = 500;
const hasFrames = (replay) => Boolean(replay?.hasFrameTelemetry && replay.frames?.length > 50);
const frameTime = (frames, i, dt) => frames[i].t ?? i * dt;
const TELEPORT_STEP = 250;
const SAME_AREA = FAR_OFF_LINE * 2;
function spatialSections(player, reference) {
  const pc = player.checkpoints?.length || 0;
  const rc = reference.checkpoints?.length || 0;
  if (pc > 1 && pc === rc || !hasFrames(player) || !hasFrames(reference)) return null;
  const p = player.frames;
  const r = reference.frames;
  const pDt = player.tickInterval || 1 / 66;
  const rDt = reference.tickInterval || 1 / 66;
  const pEnd = player.runTime || frameTime(p, p.length - 1, pDt);
  const rEnd = reference.runTime || frameTime(r, r.length - 1, rDt);
  if (!(pEnd > 6 && rEnd > 6)) return null;
  const pIndexAt = (t) => {
    let lo = 0;
    let hi = p.length - 1;
    while (lo < hi) {
      const mid = lo + hi >> 1;
      if (frameTime(p, mid, pDt) < t) lo = mid + 1;
      else hi = mid;
    }
    return lo;
  };
  const nearTeleport = (frames, i) => {
    for (let j = Math.max(1, i - 10); j <= Math.min(frames.length - 1, i + 10); j++) {
      const a = frames[j - 1];
      const b = frames[j];
      if (Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z) > TELEPORT_STEP) return true;
    }
    return false;
  };
  const parts = Math.max(3, Math.min(10, Math.round(pEnd / 6)));
  const gates = [];
  let rFrom = 0;
  let lastP = 0;
  for (let k = 1; k < parts; k++) {
    let best = null;
    for (const off of [0, -0.25, 0.25, -0.45, 0.45]) {
      const tP = pEnd * (k + off) / parts;
      if (tP <= lastP + 1.5 || tP >= pEnd - 1.5) continue;
      const pi = pIndexAt(tP);
      if (nearTeleport(p, pi)) continue;
      const pf = p[pi];
      const expect = tP / pEnd * rEnd;
      const lo = Math.max(rFrom, Math.floor((expect - rEnd * 0.25) / rDt));
      const hi = Math.min(r.length - 1, Math.ceil((expect + rEnd * 0.25) / rDt));
      let bestD = Infinity;
      let bestI = -1;
      for (let j = lo; j <= hi; j++) {
        const d = Math.hypot(r[j].x - pf.x, r[j].y - pf.y, r[j].z - pf.z);
        if (d < bestD) {
          bestD = d;
          bestI = j;
        }
      }
      if (bestI < 0 || bestD > 120 || nearTeleport(r, bestI)) continue;
      const tR = frameTime(r, bestI, rDt);
      const prevR = gates.length ? gates[gates.length - 1].tR : 0;
      if (tR <= prevR + 1.5 || tR >= rEnd - 1.5) continue;
      if (!best || bestD < best.d) best = { tP: frameTime(p, pi, pDt), tR, ri: bestI, d: bestD };
      if (bestD < 48) break;
    }
    if (best) {
      gates.push(best);
      rFrom = best.ri + 1;
      lastP = best.tP;
    }
  }
  if (gates.length < 2) return null;
  const build = (frames, dt, cuts, end) => {
    const bounds = [0, ...cuts, end];
    const out = [];
    for (let k = 0; k + 1 < bounds.length; k++) {
      const start = bounds[k];
      const stop = bounds[k + 1];
      let n = 0;
      let speedSum = 0;
      let maxH = 0;
      let maxO = 0;
      let hDist = 0;
      let oDist = 0;
      let prev = null;
      for (let i = 0; i < frames.length; i++) {
        const t = frameTime(frames, i, dt);
        if (t < start) continue;
        if (t > stop) break;
        const f = frames[i];
        const h = Math.hypot(f.vx || 0, f.vy || 0);
        speedSum += h;
        n++;
        maxH = Math.max(maxH, h);
        maxO = Math.max(maxO, Math.hypot(f.vx || 0, f.vy || 0, f.vz || 0));
        if (prev) {
          const step = Math.hypot(f.x - prev.x, f.y - prev.y, f.z - prev.z);
          if (step <= TELEPORT_STEP) {
            hDist += Math.hypot(f.x - prev.x, f.y - prev.y);
            oDist += step;
          }
        }
        prev = f;
      }
      const duration = Math.max(1e-3, stop - start);
      out.push({ index: k, stageIndex: k + 1, subIndex: 1, label: `Part ${k + 1}`, startTime: start, endTime: stop, duration, jumps: null, strafes: null, maxHorizontalSpeed: maxH, maxOverallSpeed: maxO, avgHorizontalSpeed: n ? speedSum / n : 0, avgOverallSpeed: oDist / duration, horizontalDistance: hDist, overallDistance: oDist });
    }
    return out;
  };
  return { player: build(p, pDt, gates.map((g) => g.tP), pEnd), reference: build(r, rDt, gates.map((g) => g.tR), rEnd) };
}
function trackLabel(replay) {
  const n = replay.trackNum || 1;
  return replay.trackType === 1 ? `stage ${n}` : replay.trackType === 2 ? `bonus ${n}` : "the main track";
}
function compatibilityNotices(player, reference, spatial) {
  const notes = [];
  const bothMtv = player.format === "mtv" && reference.format === "mtv";
  const pMap = (player.mapName || "").toLowerCase();
  const rMap = (reference.mapName || "").toLowerCase();
  if (pMap && rMap && pMap !== "unknown_map" && rMap !== "unknown_map" && pMap !== rMap) {
    notes.push(`These are runs on different maps (${player.mapName} and ${reference.mapName}), so the comparison won't mean much.`);
  } else if (player.mapHash && reference.mapHash && player.mapHash.toLowerCase() !== reference.mapHash.toLowerCase()) {
    notes.push(`The two runs were set on different versions of ${player.mapName || "the map"}. Part of the time difference may come from changes to the map rather than how it was surfed.`);
  }
  if (bothMtv) {
    if (player.gamemode && reference.gamemode && player.gamemode !== reference.gamemode) {
      notes.push(`Different game modes (${player.gamemodeName} vs ${reference.gamemodeName}).`);
    }
    if (player.trackType !== reference.trackType || (player.trackNum || 1) !== (reference.trackNum || 1)) {
      notes.push(`Different tracks: your run is ${trackLabel(player)}, the reference is ${trackLabel(reference)}.`);
    }
    if ((player.style || 0) !== (reference.style || 0)) {
      notes.push("The two runs use different styles (for example sideways or half-sideways vs normal).");
    }
  }
  const pc = player.checkpoints?.length || 0;
  const rc = reference.checkpoints?.length || 0;
  if (spatial) {
    notes.push(pc > 1 && rc > 1 ? `Your run has ${pc} splits and the reference has ${rc}, so instead the runs are split at spots both of them pass through. Times per part are close, not exact.` : "These runs don't share checkpoints, so they're split at spots both runs pass through. Times per part are close, not exact.");
  } else if (pc > 1 && rc > 1 && pc !== rc) {
    notes.push(`Your run has ${pc} splits and the reference has ${rc}; only the first ${Math.min(pc, rc)} are compared. Once both runs' movement has loaded, they're re-split at spots they both pass through.`);
  }
  return notes;
}
function analyzeFrameTelemetry(player, reference, spotMap = null, L = DEFAULT_REF_LABEL) {
  if (!player.hasFrameTelemetry || !player.frames?.length) {
    return null;
  }
  const pFrames = player.frames;
  const rFrames = reference.hasFrameTelemetry ? reference.frames : [];
  const dt = player.tickInterval || 1 / 66;
  let totalAbsJerk = 0;
  let jerkSamples = 0;
  let syncTicks = 0;
  let airTicks = 0;
  const anomalies = [];
  let prevYawRate = null;
  let lastAnomalyTime = -99;
  const bleeds = [];
  const teleport = new Uint8Array(pFrames.length);
  for (let i = 1; i < pFrames.length; i++) {
    const a = pFrames[i - 1];
    const b = pFrames[i];
    if (Math.hypot((b.x || 0) - (a.x || 0), (b.y || 0) - (a.y || 0), (b.z || 0) - (a.z || 0)) > TELEPORT_STEP) {
      for (let j = Math.max(0, i - 10); j <= Math.min(pFrames.length - 1, i + 10); j++) teleport[j] = 1;
    }
  }
  for (let i = 2; i < pFrames.length; i++) {
    const f1 = pFrames[i - 1];
    const f2 = pFrames[i];
    const t = typeof f2.t === "number" ? f2.t : i * dt;
    const dyaw2 = wrapAngle((f2.yaw || 0) - (f1.yaw || 0));
    const yawRate = dyaw2 / dt;
    if (teleport[i] || teleport[i - 1]) {
      prevYawRate = null;
      continue;
    }
    const yawAccel = prevYawRate === null ? 0 : Math.abs(yawRate - prevYawRate) / dt;
    prevYawRate = yawRate;
    totalAbsJerk += yawAccel;
    jerkSamples++;
    const spd1 = Math.hypot(f1.vx || 0, f1.vy || 0);
    const spd2 = Math.hypot(f2.vx || 0, f2.vy || 0);
    const dv = spd2 - spd1;
    if (Math.abs(dyaw2) > 0.08) {
      airTicks++;
      if (dv >= -0.3) syncTicks++;
    }
    if (dv < -36 && spd1 > 450 && t - lastAnomalyTime > 2.2) {
      lastAnomalyTime = t;
      bleeds.push(i);
    }
  }
  const ctx = { pFrames, rFrames, dt, rDt: reference.tickInterval || 1 / 66, teleport, spotMap: rFrames.length ? spotMap : null, L, keys: tickHabits(pFrames) };
  for (const i of bleeds) {
    const a = explainSpeedDrop(ctx, i);
    if (a) anomalies.push(a);
  }
  anomalies.push(...findOversteer(ctx, anomalies));
  anomalies.sort((a, b) => a.time - b.time);
  let avgPathDeviation = 0;
  let maxPathDeviation = 0;
  let maxDeviationTime = 0;
  let maxDeviationRefTime = 0;
  let maxDeviationVec = { dx: 0, dy: 0, dz: 0 };
  if (rFrames.length > 10) {
    let devSum = 0;
    const sampleStep = Math.max(1, Math.floor(pFrames.length / 180));
    let samples = 0;
    for (let i = 0; i < pFrames.length; i += sampleStep) {
      const pf = pFrames[i];
      const frac = i / (pFrames.length - 1);
      const rCenter = Math.floor(frac * (rFrames.length - 1));
      const winStart = Math.max(0, rCenter - 45);
      const winEnd = Math.min(rFrames.length - 1, rCenter + 45);
      let minD = Infinity;
      let bestRf = rFrames[rCenter];
      let bestIdx = rCenter;
      for (let j = winStart; j <= winEnd; j++) {
        const rf = rFrames[j];
        const d = Math.hypot((pf.x || 0) - (rf.x || 0), (pf.y || 0) - (rf.y || 0), (pf.z || 0) - (rf.z || 0));
        if (d < minD) {
          minD = d;
          bestRf = rf;
          bestIdx = j;
        }
      }
      if (Number.isFinite(minD)) {
        devSum += minD;
        samples++;
        if (minD > maxPathDeviation) {
          maxPathDeviation = minD;
          maxDeviationTime = typeof pf.t === "number" ? pf.t : i * dt;
          maxDeviationRefTime = typeof bestRf.t === "number" ? bestRf.t : bestIdx * (reference.tickInterval || dt);
          maxDeviationVec = { dx: (bestRf.x || 0) - (pf.x || 0), dy: (bestRf.y || 0) - (pf.y || 0), dz: (bestRf.z || 0) - (pf.z || 0) };
        }
      }
    }
    avgPathDeviation = samples > 0 ? devSum / samples : 0;
  }
  const avgJerk = jerkSamples > 0 ? totalAbsJerk / jerkSamples : 0;
  const keySync = strafeSync(pFrames);
  const refSync = rFrames.length ? strafeSync(rFrames) : null;
  const syncPercent = keySync ?? (airTicks > 0 ? syncTicks / airTicks * 100 : 85);
  return { avgJerk, syncPercent, syncFromKeys: keySync != null, refSyncPercent: keySync != null ? refSync : null, avgPathDeviation, maxPathDeviation, maxDeviationTime, maxDeviationRefTime, maxDeviationVec, anomalies };
}
const GRAVITY = 800;
const hspeed = (f) => Math.hypot(f.vx || 0, f.vy || 0);
const freeAir = (F, k, step) => k > 0 && Math.abs((F[k].vz || 0) - (F[k - 1].vz || 0) + GRAVITY * (frameTime(F, k, step) - frameTime(F, k - 1, step))) < 3;
function explainSpeedDrop(ctx, i) {
  const { pFrames: P, rFrames: R, dt, rDt, teleport, spotMap, L } = ctx;
  let a = i - 1;
  while (a > 1 && (i - a) * dt < 0.6 && !teleport[a - 1] && hspeed(P[a - 1]) - hspeed(P[a]) > 1) a--;
  let b = i;
  for (let k = i; k + 1 < P.length && k - b < 3 && (k - i) * dt < 1.5 && !teleport[k + 1]; ) {
    k++;
    if (hspeed(P[k]) - hspeed(P[k - 1]) < -1) b = k;
  }
  const tA = frameTime(P, a, dt);
  const tB = frameTime(P, b, dt);
  const s0 = hspeed(P[a]);
  const s1 = hspeed(P[b]);
  const loss = s0 - s1;
  if (loss < 50) return null;
  const rise = (P[b].z || 0) - (P[a].z || 0);
  const vzBefore = P[a].vz || 0;
  let bump = 0;
  for (let k = a + 1; k <= Math.min(b, a + 8); k++) bump = Math.max(bump, (P[k].vz || 0) - (P[k - 1].vz || 0) + GRAVITY * dt);
  const cause = vzBefore < -150 && bump > 150 ? "landing" : rise > 30 ? "climb" : "hit";
  let ref = null;
  if (spotMap && R.length) {
    const ra = spotLookup(spotMap, tA);
    const rb = spotLookup(spotMap, tB);
    if (ra.reliable && rb.reliable && rb.t > ra.t) {
      const f0 = sampleFrameAtTime(R, ra.t, rDt);
      const f1 = sampleFrameAtTime(R, rb.t, rDt);
      let turn2 = 0;
      for (let k = frameIndexAt(R, ra.t, rDt) + 1; k <= frameIndexAt(R, rb.t, rDt); k++) turn2 += Math.abs(wrapAngle((R[k].yaw || 0) - (R[k - 1].yaw || 0)));
      ref = { s0: hspeed(f0), s1: hspeed(f1), loss: hspeed(f0) - hspeed(f1), rise: f1.z - f0.z, turn: turn2 };
      if (loss < ref.loss + 40) return null;
    }
  }
  const extra = ref ? loss - ref.loss : loss;
  let turn = 0;
  for (let k = a + 1; k <= b; k++) turn += Math.abs(wrapAngle((P[k].yaw || 0) - (P[k - 1].yaw || 0)));
  let keyNote = "";
  let keyHabit = null;
  if (ctx.keys) {
    const hb = habitsBetween(ctx.keys, tA, tB, dt);
    const held = [["overlap", `held A and D together for ${seconds(hb.overlap)}`, hb.overlap], ["ws", `held W or S for ${seconds(hb.ws)}`, hb.ws], ["wrongKey", `held the strafe key against your turn for ${seconds(hb.wrongKey)}`, hb.wrongKey]].filter((x) => x[2] >= 0.04);
    if (held.length) {
      keyHabit = held.sort((x, y) => y[2] - x[2])[0][0];
      keyNote = ` On the way you ${held.map((x) => x[1]).join(" and ")}: ${HABIT_TEXT[keyHabit].short}.`;
    }
  }
  const what = { climb: ` riding up a ramp (you rose ${fmt(rise)} u): going up turns speed into height`, landing: ` as you landed on a ramp, falling at ${fmt(-vzBefore)} u/s`, hit: " without landing or climbing, so you clipped something: a wall, a ramp's edge or the side of the next ramp" }[cause];
  const refText = ref ? ` ${cap(L.the)} at the same spots went ${fmt(ref.s0)} → ${fmt(ref.s1)} u/s${cause === "climb" ? ` (rising ${fmt(ref.rise)} u)` : ""}, so you lost ${fmt(extra)} u/s more.` : "";
  let fix;
  let hint = { climb: "Flatter along the ramp • Leave sooner", landing: "Land flatter • Higher up the ramp", hit: "More room • Wider line" }[cause];
  let topic = cause;
  if (cause === "climb") {
    if (ref && rise > ref.rise + 30) {
      fix = `You went ${fmt(rise - ref.rise)} u higher up this ramp than ${L.the}: aim flatter along it and come off it sooner, so less of your speed goes into climbing.`;
    } else if (ref && turn > ref.turn + 10) {
      fix = `You climbed no higher than ${L.the} but turned ${fmt(turn)}° on the way up (${L.the}: ${fmt(ref.turn)}°): keep the mouse steadier on the ramp, turning on it costs speed.`;
      hint = "Steadier mouse on the ramp";
      topic = "steer";
    } else if (ref && keyNote) {
      fix = `You climbed no higher than ${L.the}, so the extra loss is in your keys.`;
      hint = HABIT_TEXT[keyHabit].hint;
      topic = `keys:${keyHabit}`;
    } else {
      fix = "Aim flatter along this ramp and come off it as soon as it stops pushing you forward, so less of your speed goes into climbing.";
    }
  } else if (cause === "landing") {
    fix = `${cap(LANDING_FIX)}.`;
  } else {
    fix = `Give that edge more room: come in a little wider or higher there${ref ? ` (${L.the}'s line in Same-Spot Sync shows where)` : ""}.`;
  }
  return { time: tA, category: "angle", severity: lossSeverity(extra / 400), title: `Lost ${fmt(loss)} u/s ${cause === "climb" ? "up a ramp" : cause === "landing" ? "landing on a ramp" : "hitting something"}${ref ? ` (${L.short}: ${fmt(Math.max(0, ref.loss))})` : ""}`, whatHappened: `From ${formatTime(tA)} to ${formatTime(tB)} your speed fell ${fmt(s0)} → ${fmt(s1)} u/s${what}.${refText}`, howToFix: fix + keyNote, directionHint: hint, topic, keys: Boolean(keyNote), impactSeconds: Math.round(Math.min(0.85, extra / 400) * 100) / 100 };
}
function findOversteer(ctx, existing) {
  const { pFrames: P, rFrames: R, dt, rDt, teleport, spotMap, L } = ctx;
  if (!spotMap || !R.length) return [];
  const N = Math.max(4, Math.round(0.4 / dt));
  const found = [];
  for (let i = 1; i + N < P.length; i += 2) {
    if (hspeed(P[i]) < 400) continue;
    let abs = 0;
    let net = 0;
    let air = 0;
    let bad = false;
    for (let k = i + 1; k <= i + N; k++) {
      if (teleport[k]) {
        bad = true;
        break;
      }
      const d = wrapAngle((P[k].yaw || 0) - (P[k - 1].yaw || 0));
      abs += Math.abs(d);
      net += d;
      if (freeAir(P, k, dt)) air++;
    }
    if (bad || air < 0.85 * N) continue;
    const t0 = frameTime(P, i, dt);
    const t1 = frameTime(P, i + N, dt);
    const a = spotLookup(spotMap, t0);
    const b = spotLookup(spotMap, t1);
    if (!a.reliable || !b.reliable || b.t - a.t < 0.1) continue;
    const j0 = frameIndexAt(R, a.t, rDt);
    const j1 = frameIndexAt(R, b.t, rDt);
    let rAbs = 0;
    let rAir = 0;
    for (let k = j0 + 1; k <= j1; k++) {
      if (Math.hypot(R[k].x - R[k - 1].x, R[k].y - R[k - 1].y, R[k].z - R[k - 1].z) > TELEPORT_STEP) {
        bad = true;
        break;
      }
      rAbs += Math.abs(wrapAngle((R[k].yaw || 0) - (R[k - 1].yaw || 0)));
      if (freeAir(R, k, rDt)) rAir++;
    }
    if (bad || rAir < 0.85 * (j1 - j0)) continue;
    const extraLoss = hspeed(R[j1]) - hspeed(R[j0]) - (hspeed(P[i + N]) - hspeed(P[i]));
    if (abs > rAbs * 1.3 + 15 && extraLoss > 30) found.push({ i, j0, j1, t0, t1, abs, net, rAbs, extraLoss });
  }
  found.sort((x, y) => y.extraLoss - x.extraLoss);
  const kept = [];
  for (const f of found) {
    if (kept.length >= 6) break;
    if (kept.some((k) => Math.abs(k.t0 - f.t0) < 1.5) || existing.some((e) => Math.abs(e.time - f.t0) < 1)) continue;
    kept.push(f);
  }
  return kept.map((f) => {
    const back = (f.abs - Math.abs(f.net)) / 2;
    const end = wrapAngle((P[f.i + N].yaw || 0) - (R[f.j1].yaw || 0));
    const facing = Math.abs(end) > 8 ? ` (you ended up facing ${fmt(Math.abs(end))}° further ${end > 0 ? "left" : "right"} than ${L.the})` : "";
    const wobble = back >= 10;
    const impactSeconds = Math.round(Math.min(0.5, f.extraLoss / 500) * 100) / 100;
    return { time: f.t0, category: "smoothness", severity: lossSeverity(impactSeconds), topic: "steer", title: wobble ? `Steering back and forth in the air (${fmt(back)}° back)` : `Over-steering in the air (+${fmt(f.abs - f.rAbs)}°)`, whatHappened: `From ${formatTime(f.t0)} to ${formatTime(f.t1)} you turned ${fmt(f.abs)}° in the air${wobble ? `, ${fmt(back)}° of it back the way you'd come` : ""}; ${L.the} turned ${fmt(f.rAbs)}° through the same spot. In surf the mouse steers where you go and steering costs speed: you went ${fmt(hspeed(P[f.i]))} → ${fmt(hspeed(P[f.i + N]))} u/s there, ${L.the} ${fmt(hspeed(R[f.j0]))} → ${fmt(hspeed(R[f.j1]))} u/s.`, howToFix: wobble ? "Make one steady turn here instead of correcting: decide the direction early and sweep the mouse smoothly to it, without swinging past and back." : `Turn less here${facing}: line up with the next ramp earlier, before this spot, so you need a smaller sweep in the air.`, directionHint: wobble ? "One steady turn • No corrections" : "Less steering • Line up earlier", impactSeconds };
  });
}
function strafeSync(frames) {
  if (!frames.some((f) => typeof f.keys === "number")) return null;
  let turning = 0;
  let perfect = 0;
  for (let i = 1; i < frames.length; i++) {
    const a = frames[i - 1];
    const b = frames[i];
    if ((b.t ?? 0) < 0 || b.vz === 0 && a.vz === 0) continue;
    const turn = wrapAngle((b.yaw || 0) - (a.yaw || 0));
    const keys = b.keys | 0;
    if (turn > 0) {
      turning++;
      if ((keys & 12) === 4) perfect++;
    } else if (turn < 0) {
      turning++;
      if ((keys & 12) === 8) perfect++;
    }
  }
  return turning ? 100 * perfect / turning : null;
}
function ratioScore(ratio) {
  if (!Number.isFinite(ratio)) return 100;
  return clamp(100 - (1 - ratio) * 400, 0, 100);
}
function computeSpeedScore(player, reference, stages, pFrameAvg = null, rFrameAvg = null) {
  const paceRatio = reference.runTime > 0 ? reference.runTime / Math.max(1e-3, player.runTime) : 1;
  const pAvg = pFrameAvg != null && rFrameAvg != null ? pFrameAvg : player.summary.avgHorizontalSpeed;
  const rAvg = pFrameAvg != null && rFrameAvg != null ? rFrameAvg : reference.summary.avgHorizontalSpeed;
  const avgSpeedRatio = rAvg > 0 ? pAvg / rAvg : paceRatio;
  const maxSpeedRatio = reference.summary.maxHorizontalSpeed > 0 ? player.summary.maxHorizontalSpeed / reference.summary.maxHorizontalSpeed : paceRatio;
  const raw = ratioScore(paceRatio) * 0.5 + ratioScore(avgSpeedRatio) * 0.35 + ratioScore(maxSpeedRatio) * 0.15;
  return clamp(raw, 15, 100);
}
function gradedSync(m) {
  if (m.syncFromKeys && m.refSyncPercent != null) return clamp(93 + (m.syncPercent - m.refSyncPercent) * 1.5, 0, 100);
  return m.syncPercent;
}
function computeSmoothnessScore(player, reference, stages, frameMetrics) {
  if (frameMetrics) {
    const jerkPenalty = clamp((frameMetrics.avgJerk - 900) / 35, 0, 38);
    const syncBonus = (gradedSync(frameMetrics) - 75) * 0.6;
    return clamp(84 - jerkPenalty + syncBonus, 20, 100);
  }
  const pStrafeRate = player.runTime > 0 ? player.summary.strafes / player.runTime : 0;
  const rStrafeRate = reference.runTime > 0 ? reference.summary.strafes / reference.runTime : pStrafeRate;
  const strafeDiff = Math.abs(pStrafeRate - rStrafeRate);
  const jumpExcess = Math.max(0, player.summary.jumps - reference.summary.jumps);
  let consistencyPenalty = 0;
  if (stages.length > 1) {
    const deltas = stages.map((s) => s.avgSpeedDelta);
    const mean = deltas.reduce((a, b) => a + b, 0) / deltas.length;
    const variance = deltas.reduce((a, d) => a + Math.pow(d - mean, 2), 0) / deltas.length;
    consistencyPenalty = Math.min(20, Math.sqrt(variance) / 14);
  }
  return clamp(96 - strafeDiff * 14 - jumpExcess * 3.5 - consistencyPenalty, 25, 100);
}
function computeAngleScore(player, reference, stages, frameMetrics) {
  if (frameMetrics) {
    const dropCount = frameMetrics.anomalies.filter((a) => a.category === "angle").length;
    return clamp(gradedSync(frameMetrics) * 0.95 + 5 - dropCount * 6, 20, 100);
  }
  const pCarry = player.summary.maxHorizontalSpeed > 0 ? player.summary.avgHorizontalSpeed / player.summary.maxHorizontalSpeed : 0.78;
  const rCarry = reference.summary.maxHorizontalSpeed > 0 ? reference.summary.avgHorizontalSpeed / reference.summary.maxHorizontalSpeed : 0.82;
  const carryRatio = rCarry > 0 ? pCarry / rCarry : 1;
  const speedLossStages = stages.filter((s) => s.avgSpeedDelta < -45).length;
  return clamp(carryRatio * 90 - speedLossStages * 4.5, 25, 100);
}
function computeRouteScore(player, reference, stages, frameMetrics) {
  let score = 95;
  if (reference.summary.horizontalDistance > 0 && player.summary.horizontalDistance > 0) {
    const extraRatio = (player.summary.horizontalDistance - reference.summary.horizontalDistance) / reference.summary.horizontalDistance;
    if (extraRatio > 0) {
      score -= extraRatio * 240;
    }
  }
  if (reference.summary.overallDistance > 0 && player.summary.overallDistance > 0) {
    const extra3d = (player.summary.overallDistance - reference.summary.overallDistance) / reference.summary.overallDistance;
    if (extra3d > 0.015) {
      score -= (extra3d - 0.015) * 140;
    }
  }
  if (frameMetrics && frameMetrics.avgPathDeviation > 60) {
    score -= Math.min(28, (frameMetrics.avgPathDeviation - 60) / 10);
  }
  return clamp(score, 20, 100);
}
function analyzeHabits(player, reference, stages, spotMap) {
  if (!hasFrames(player) || !hasFrames(reference)) return null;
  const pDt = player.tickInterval || 1 / 66;
  const rDt = reference.tickInterval || 1 / 66;
  const p = tickHabits(player.frames);
  const r = tickHabits(reference.frames);
  if (!p || !r) return null;
  const mine = habitsBetween(p, 0, Infinity, pDt);
  const theirs = habitsBetween(r, 0, Infinity, rDt);
  const total = Object.fromEntries(HABITS.map((k) => [k, [mine[k], theirs[k]]]));
  const count = Object.fromEntries(HABITS.map((k) => [k, habitCount(p, k, pDt)]));
  for (const st of stages) {
    const a = habitsBetween(p, st.playerStart, st.playerEnd, pDt);
    const b = habitsBetween(r, st.refStart, st.refEnd, rDt);
    st.habits = Object.fromEntries(HABITS.map((k) => [k, [a[k], b[k]]]));
  }
  return { p, r, pDt, rDt, total, count, spotMap };
}
function findWorstStretches(stages, player, reference, spotMap, habits, moments = [], L = DEFAULT_REF_LABEL) {
  if (!spotMap || !hasFrames(player) || !hasFrames(reference)) return;
  const pDt = player.tickInterval || 1 / 66;
  const rDt = reference.tickInterval || 1 / 66;
  const WINDOW = 1;
  for (const st of stages) {
    if (!(st.splitDelta > 0.12) || st.playerDuration < WINDOW + 0.2) continue;
    st.longer = whereLonger(player, reference, spotMap, st);
    st.slowFrom = speedGapFrom(player, reference, spotMap, st);
    let best = null;
    for (let t = st.playerStart + 0.1; t + WINDOW <= st.playerEnd - 0.05; t += 0.05) {
      const a = spotLookup(spotMap, t);
      const b = spotLookup(spotMap, t + WINDOW);
      if (!a.reliable || !b.reliable) continue;
      const lost = t + WINDOW - b.t - (t - a.t);
      if (!best || lost > best.lost) best = { from: t, to: t + WINDOW, lost, refFrom: a.t, refTo: b.t };
    }
    if (!best || best.lost < 0.05) continue;
    st.worst = { ...best, reasons: explainStretch(player, reference, spotMap, habits, st, best, moments, false, L) };
  }
}
const cumPaths = /* @__PURE__ */ new WeakMap();
function cumPath(frames) {
  if (cumPaths.has(frames)) return cumPaths.get(frames);
  const out = new Float64Array(frames.length);
  for (let i = 1; i < frames.length; i++) {
    const a = frames[i - 1];
    const b = frames[i];
    const step = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z);
    out[i] = out[i - 1] + (step <= TELEPORT_STEP ? step : 0);
  }
  cumPaths.set(frames, out);
  return out;
}
const pathAt = (frames, t, dt) => cumPath(frames)[Math.min(frames.length - 1, frameIndexAt(frames, t, dt))];
function lineDirection(f, dx, dy, dz) {
  const h = Math.hypot(f.vx || 0, f.vy || 0) || 1;
  const left = ((f.vx || 0) * dy - (f.vy || 0) * dx) / h;
  const parts = [];
  if (Math.abs(left) >= 60) parts.push(`~${fmt(Math.abs(left))} u to your ${left > 0 ? "left" : "right"}`);
  if (Math.abs(dz) >= 60) parts.push(`${parts.length ? "" : "~"}${fmt(Math.abs(dz))} u ${dz > 0 ? "higher" : "lower"}`);
  return { left, up: dz, text: parts.join(" and ") };
}
function lineFix(d, whose) {
  const moves = [];
  if (Math.abs(d.left) >= 60) moves.push(`keep ${d.left > 0 ? "left" : "right"}`);
  if (d.up <= -60) moves.push(HEIGHT_FIX.down);
  else if (d.up >= 60) moves.push(HEIGHT_FIX.up);
  return moves.length ? `${moves.join(" and ")}, onto ${whose} line` : `follow ${whose} line`;
}
function whereLonger(player, reference, spotMap, st) {
  if (!(st.pathDelta > 150) || st.differentRoute) return null;
  const pDt = player.tickInterval || 1 / 66;
  const rDt = reference.tickInterval || 1 / 66;
  const P = player.frames;
  const R = reference.frames;
  const excess = (t) => {
    const r = spotLookup(spotMap, t);
    if (!r.reliable) return null;
    return pathAt(P, t, pDt) - pathAt(P, st.playerStart, pDt) - (pathAt(R, r.t, rDt) - pathAt(R, st.refStart, rDt));
  };
  const SPAN = Math.min(2, st.playerDuration / 2);
  let best = null;
  for (let t = st.playerStart; t + SPAN <= st.playerEnd; t += 0.1) {
    const a = excess(t);
    const b = excess(t + SPAN);
    if (a == null || b == null) continue;
    if (!best || b - a > best.extra) best = { from: t, to: t + SPAN, extra: b - a };
  }
  if (!best || best.extra < 100) return null;
  let left = 0;
  let up = 0;
  let n = 0;
  for (let k = 0; k <= 4; k++) {
    const t = best.from + SPAN * k / 4;
    const at = spotLookup(spotMap, t);
    if (!at.reliable) continue;
    const pf = sampleFrameAtTime(P, t, pDt);
    const rf = sampleFrameAtTime(R, at.t, rDt);
    if (Math.hypot(rf.x - pf.x, rf.y - pf.y, rf.z - pf.z) > SAME_AREA) continue;
    const d = lineDirection(pf, rf.x - pf.x, rf.y - pf.y, rf.z - pf.z);
    left += d.left;
    up += d.up;
    n++;
  }
  best.dir = n >= 3 ? { left: left / n, up: up / n, text: lineDirection({ vx: 1, vy: 0 }, 0, left / n, up / n).text } : { left: 0, up: 0, text: "" };
  return best;
}
function speedGapFrom(player, reference, spotMap, st) {
  const pDt = player.tickInterval || 1 / 66;
  const rDt = reference.tickInterval || 1 / 66;
  let from = null;
  for (let t = st.playerStart + 0.1; t < st.playerEnd; t += 0.05) {
    const r = spotLookup(spotMap, t);
    const g = r.reliable ? hspeed(sampleFrameAtTime(player.frames, t, pDt)) - hspeed(sampleFrameAtTime(reference.frames, r.t, rDt)) : 0;
    if (g < -60) {
      if (from === null) from = t;
      if (t - from >= 0.5) return { at: from, entry: st.playerStart + 0.3 > from };
    } else {
      from = null;
    }
  }
  return null;
}
function explainStretch(player, reference, spotMap, habits, st, best, moments = [], nested = false, L = DEFAULT_REF_LABEL) {
  const pDt = player.tickInterval || 1 / 66;
  const rDt = reference.tickInterval || 1 / 66;
  const WINDOW = best.to - best.from;
  const reasons = [];
  const pa = sampleFrameAtTime(player.frames, best.from, pDt);
  const pb = sampleFrameAtTime(player.frames, best.to, pDt);
  const ra = sampleFrameAtTime(reference.frames, best.refFrom, rDt);
  const rb = sampleFrameAtTime(reference.frames, best.refTo, rDt);
  const sp = (f) => Math.hypot(f.vx || 0, f.vy || 0);
  if (habits) {
    const mine = habitsBetween(habits.p, best.from, best.to, pDt);
    const theirs = habitsBetween(habits.r, best.refFrom, best.refTo, rDt);
    for (const k of HABITS) {
      if (mine[k] >= 0.1 && mine[k] > theirs[k] + 0.08) {
        reasons.push({ text: `${low(HABIT_TEXT[k].what(seconds(mine[k])))} (${L.short}: ${seconds(theirs[k])})`, fix: HABIT_TEXT[k].short, topic: `keys:${k}`, keys: true });
      }
    }
  }
  const inGap = sp(pa) - sp(ra);
  const through = sp(pb) - sp(pa) - (sp(rb) - sp(ra));
  if (inGap < -80) {
    const gapAt = (t) => {
      const r = spotLookup(spotMap, t);
      return r.reliable ? sp(sampleFrameAtTime(player.frames, t, pDt)) - sp(sampleFrameAtTime(reference.frames, r.t, rDt)) : null;
    };
    let onset = best.from;
    for (let t = best.from - 0.05; t >= Math.max(st ? st.playerStart : 0, best.from - 4); t -= 0.05) {
      const g = gapAt(t);
      if (g == null || g > -40) break;
      onset = t;
    }
    const early = best.from - onset >= 0.3;
    const at = early ? onset : Math.max(st ? st.playerStart : 0, best.from - 0.6);
    const why = nested ? null : whySpeedWent(player, reference, spotMap, habits, st, at, early, moments, L);
    reasons.push({ text: `you came into it ${fmt(-inGap)} u/s slower (${fmt(sp(pa))} vs ${fmt(sp(ra))} u/s)${early ? `, behind on speed since ${formatTime(onset)}` : ""}`, fix: why ? why.fix : "", topic: why ? why.topic : "speed-in", keys: Boolean(why?.keys), at });
  }
  if (through < -80) {
    const m = moments.find((x) => x.time >= best.from - 0.7 && x.time <= best.to && (x.topic === "landing" || x.topic === "hit"));
    reasons.push({ text: `you lost ${fmt(-through)} u/s more than ${L.the} through it (${fmt(sp(pa))} → ${fmt(sp(pb))} vs ${fmt(sp(ra))} → ${fmt(sp(rb))} u/s)${m ? `, from the "${low(m.title)}" moment at ${formatTime(m.time)}` : ", usually from a steep landing or clipping a ramp's edge"}`, fix: m ? m.howToFix : LANDING_FIX, topic: m ? m.topic : "landing" });
  }
  let dz = 0;
  let off = 0;
  let left = 0;
  let n = 0;
  for (let k = 0; k <= 4; k++) {
    const t = best.from + WINDOW * k / 4;
    const pf = sampleFrameAtTime(player.frames, t, pDt);
    const rf = sampleFrameAtTime(reference.frames, spotLookup(spotMap, t).t, rDt);
    if (Math.hypot(rf.x - pf.x, rf.y - pf.y, rf.z - pf.z) > SAME_AREA) continue;
    dz += pf.z - rf.z;
    off += Math.hypot(pf.x - rf.x, pf.y - rf.y);
    left += lineDirection(pf, rf.x - pf.x, rf.y - pf.y, rf.z - pf.z).left;
    n++;
  }
  if (n < 3) return reasons;
  dz /= n;
  off /= n;
  left /= n;
  const line = off > 300 && !st?.differentRoute ? { left, up: -dz, text: lineDirection({ vx: 1, vy: 0 }, 0, left, -dz).text } : null;
  if (Math.abs(dz) > 150) {
    const up = dz < 0;
    reasons.push({ text: `you were about ${fmt(Math.abs(dz))} u ${up ? "lower" : "higher"} than ${L.the} there`, fix: line ? "" : HEIGHT_FIX[up ? "up" : "down"], topic: up ? "height:up" : "height:down" });
  }
  if (line) {
    reasons.push({ text: `you were on a line about ${fmt(off)} u from ${L.the}'s${line.text ? ` (its line: ${line.text})` : ""}`, fix: lineFix(line, `${L.the}'s`), topic: "line" });
  }
  return reasons;
}
function whySpeedWent(player, reference, spotMap, habits, st, t, early, moments, L = DEFAULT_REF_LABEL) {
  const when = early ? `the speed went at ${formatTime(t)}` : `the speed went just before, from ${formatTime(t)}`;
  const m = moments.filter((x) => x.time >= t - 0.7 && x.time <= t + 0.9 && /ramp|hitting|steering/i.test(x.title)).sort((a2, b2) => Math.abs(a2.time - t) - Math.abs(b2.time - t))[0];
  if (m) return { fix: `${when} (the "${low(m.title)}" moment at ${formatTime(m.time)}): ${low(m.howToFix)}`, topic: m.topic || "moment", keys: m.keys };
  const from = Math.max(st ? st.playerStart : 0, t - 0.2);
  const to = Math.min(st ? st.playerEnd : player.runTime, from + 1);
  const a = spotLookup(spotMap, from);
  const b = spotLookup(spotMap, to);
  if (a.reliable && b.reliable && to - from > 0.3) {
    const r = explainStretch(player, reference, spotMap, habits, st, { from, to, refFrom: a.t, refTo: b.t }, [], true, L).filter((x) => x.fix)[0];
    if (r) return { fix: `${when}, where ${r.text}: ${low(r.fix)}`, topic: r.topic, keys: r.keys };
  }
  return { fix: `${when}: watch both runs from there in Same-Spot Sync, where ${L.the}'s speed pulls away from yours`, topic: "watch" };
}
function extraHabits(habits) {
  if (!habits) return [];
  return HABITS.map((k) => ({ k, mine: habits.total[k][0], theirs: habits.total[k][1] })).filter((h) => h.mine >= 0.3 && h.mine > h.theirs * 1.5 + 0.25).sort((a, b) => b.mine - b.theirs - (a.mine - a.theirs));
}
const syncBehind = (m) => Boolean(m?.syncFromKeys && m.refSyncPercent != null && m.syncPercent < m.refSyncPercent - 3);
const RAMP_SPEED_TIP = "board each ramp high and swoop down across it before you leave it, so the drop turns into speed";
const startFix = (st, L) => st.index === 0 ? "leave the start faster (a full prestrafe in the start zone and a quick, low drop onto the first ramp)" : `watch how ${L.the} enters ${st.label} in Same-Spot Sync`;
const jumpFix = (n) => `skip ${n === 1 ? "the extra jump" : "the extra jumps"} and let the ramps launch you, so you stay lower and faster`;
const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;
function buildTimestampedCritiques(player, reference, stages, frameMetrics, L = DEFAULT_REF_LABEL, habits = null) {
  const items = [];
  const strafeIssues = extraHabits(habits).some((h) => h.k !== "ground") || syncBehind(frameMetrics);
  for (const s of stages) {
    if (s.splitDelta > 0.12) {
      const severity = lossSeverity(s.splitDelta);
      const reasons = [];
      const fixes = [];
      let baseHint = "Compare in Same-Spot Sync";
      const ts = s.timeSplit;
      const pathTime = ts ? ts.path : 0;
      const pathShare = ts ? Math.max(0, pathTime) / s.splitDelta : 0;
      if (ts) {
        const pct = s.refPath > 0 ? Math.round(s.pathDelta / s.refPath * 100) : 0;
        if (pathTime >= 0.05 && ts.speed >= 0.05) {
          reasons.push(`about ${pathTime.toFixed(2)}s of it is from a longer path (${fmt(s.pathDelta)} u more, +${pct}%) and ${ts.speed.toFixed(2)}s from speed`);
        } else if (pathTime >= 0.05) {
          reasons.push(`it's all from a longer path: ${fmt(s.pathDelta)} u more (+${pct}%), which at your pace is ${pathTime.toFixed(2)}s${ts.speed < -0.05 ? ` (you were faster: that won back ${(-ts.speed).toFixed(2)}s)` : ""}`);
        } else {
          reasons.push(`it's from speed: your path was about as long as ${L.the}'s${pathTime <= -0.05 ? ` (${fmt(-s.pathDelta)} u shorter even)` : ""}`);
        }
      }
      if (s.differentRoute || s.offRouteStretch) {
        const away = fmt(s.differentRoute ? s.offLineAvg : s.offLineMax);
        const where = s.offRouteStretch ? ` from ${formatTime(s.offRouteStretch.from)} to ${formatTime(s.offRouteStretch.to)}` : "";
        const sameLength = ts ? pathTime < Math.max(0.1, s.splitDelta * 0.25) : s.refPath > 0 && Math.abs(s.pathDelta) / s.refPath < 0.06;
        if (s.differentRoute && sameLength) {
          reasons.push(`${L.the} goes another way through ${s.label}, about as long as yours (${fmt(s.refPath)} u vs your ${fmt(s.playerPath)} u), so the way you picked isn't what cost the time`);
          baseHint = "Other way, same length • Work on speed";
        } else {
          reasons.push(s.differentRoute ? `${L.the} takes a different line through ${s.label} (you were ~${away} u from it on average)` : `${L.the} takes a different line for part of ${s.label}${where} (up to ${away} u away from yours)`);
          fixes.push({ text: `watch ${L.the}'s replay through ${s.differentRoute ? s.label : `that stretch${where}`} and copy its line (which ramp it takes and where it goes off it)${s.differentRoute && pathTime >= 0.1 ? `: its way alone is worth ${pathTime.toFixed(2)}s` : ""}`, hint: "Different route • Watch the ref", topic: "route" });
        }
      }
      const longerShown = Boolean(s.longer && pathTime >= 0.1 && pathShare >= 0.25);
      if (longerShown) {
        fixes.push({ text: `${s.longer.extra >= s.pathDelta * 0.5 ? "most of the extra path is" : "the biggest share of the extra path is"} from ${formatTime(s.longer.from)} to ${formatTime(s.longer.to)} (${fmt(s.longer.extra)} u more than ${L.the} over the same stretch)${s.longer.dir.text ? `, where ${L.the}'s line is ${s.longer.dir.text}: ${lineFix(s.longer.dir, `${L.the}'s`)}` : `: follow ${L.the}'s line there in Same-Spot Sync`}`, hint: `Shorter line at ${formatTime(s.longer.from)}`, topic: "path", at: s.longer.from });
      }
      if (s.avgSpeedDelta < -25) {
        reasons.push(`${s.speedWord} was ${fmt(Math.abs(s.avgSpeedDelta))} u/s slower (${fmt(s.playerAvgSpeed)} vs ${fmt(s.refAvgSpeed)} u/s)`);
        if (!ts || ts.speed >= 0.1) {
          const gap = fmt(Math.abs(s.avgSpeedDelta));
          fixes.push(s.slowFrom ? s.slowFrom.entry ? s.index === 0 ? { text: `you were slower from the start: ${startFix(s, L)}`, hint: "Faster start", topic: "speed" } : { text: `you started ${s.label} slower already: carry more speed out of the part before it`, hint: "Carry more speed in", topic: "speed" } : { text: `your speed falls behind ${L.the}'s from ${formatTime(s.slowFrom.at)}: watch both runs from there in Same-Spot Sync`, hint: `Watch ${formatTime(s.slowFrom.at)}`, topic: "speed", at: s.slowFrom.at } : ts ? strafeIssues ? { text: `your speed was a steady ~${gap} u/s lower through the whole part, not lost at one spot: that points to your strafing, so start with the key cards under "how to be smoother"`, hint: "Clean up your strafing", topic: "speed-generic" } : { text: `your speed was a steady ~${gap} u/s lower through the whole part, not lost at one spot: ${RAMP_SPEED_TIP}`, hint: "Board high • Swoop down", topic: "speed-generic" } : { text: RAMP_SPEED_TIP, hint: "Board high • Swoop down", topic: "speed-generic" });
        }
      }
      if (!ts && s.distDelta > 65) {
        reasons.push(`you traveled ${fmt(s.distDelta)} u more horizontally (a wider arc)`);
        fixes.push({ text: `cut tighter along the inside of the turn to shave ~${fmt(s.distDelta)} u off your path`, hint: "Hug the inside line", topic: "path" });
      }
      if (s.jumpDelta > 0) {
        reasons.push(`${plural(s.jumpDelta, "extra jump")} broke your surf flow`);
        fixes.push({ text: jumpFix(s.jumpDelta), hint: s.jumpDelta === 1 ? "Skip the extra jump" : "Skip the extra jumps", topic: "jump" });
      }
      const w = s.worst && (s.worst.reasons.length || s.worst.lost >= s.splitDelta * 0.2) ? s.worst : null;
      const most = w && w.lost >= s.splitDelta * 0.5;
      const worstText = w ? most ? ` Most of it went from ${formatTime(w.from)} to ${formatTime(w.to)} (${w.lost.toFixed(2)}s)${w.reasons.length ? `: ${w.reasons.map((x) => x.text).join("; ")}` : ""}.` : ` The worst second was from ${formatTime(w.from)} to ${formatTime(w.to)} (${w.lost.toFixed(2)}s of it)${w.reasons.length ? `: ${w.reasons.map((x) => x.text).join("; ")}` : ""}.` : "";
      if (w && !w.reasons.length && w.from - s.playerStart < 0.3) {
        const lead = `${most ? "most of it" : "the worst of it"} went in ${s.index === 0 ? "the run's first second" : `the first second of ${s.label}`}`;
        fixes.unshift({ text: `${lead}: ${startFix(s, L)}`, hint: s.index === 0 ? "Faster start" : `Watch ${formatTime(w.from)}`, topic: "speed" });
      }
      if (w?.reasons.length) {
        const speedSaid = w.reasons.some((x) => x.at != null);
        for (let k = fixes.length - 1; k >= 0; k--) {
          if (fixes[k].topic === "speed-generic" || speedSaid && fixes[k].topic === "speed") fixes.splice(k, 1);
        }
        fixes.unshift(...w.reasons.filter((x) => x.fix).map((x) => {
          const t = x.at != null ? x.at : w.from;
          return { text: x.at != null && x.at !== w.from ? low(x.fix) : `at ${formatTime(w.from)}: ${low(x.fix)}`, hint: `Watch ${formatTime(t)}`, topic: x.topic, keys: x.keys, at: t };
        }));
      }
      const seen = /* @__PURE__ */ new Set();
      const shown = fixes.filter((f) => !seen.has(f.topic) && seen.add(f.topic)).slice(0, 3);
      const whatHappened = (reasons.length ? `Lost +${s.splitDelta.toFixed(2)}s on ${s.label}: ${reasons.join("; ")}.` : `Lost +${s.splitDelta.toFixed(2)}s on ${s.label}.`) + worstText;
      const time = w ? w.from : longerShown ? s.longer.from : s.playerStart;
      const refTime = w ? w.refFrom : s.refStart;
      s.card = { time, refTime, reasons, fixes: shown };
      const howToFix = shown.length ? `To fix it: ${shown.map((f) => f.text).join("; ")}. Compare your run at ${formatTime(time)} against ${L.the} at ${formatTime(refTime)} in Same-Spot Sync.` : `Compare your run at ${formatTime(time)} against ${L.the} at ${formatTime(refTime)} in Same-Spot Sync: watch where its speed pulls away from yours.`;
      const category = (ts ? pathShare >= 0.5 : s.distDelta > 90) || s.differentRoute || s.offRouteStretch ? "route" : s.avgSpeedDelta < -45 ? "speed" : "angle";
      items.push({ time, refTime, endTime: w ? Math.min(s.playerEnd, w.to + 0.5) : longerShown ? s.longer.to : s.playerEnd, stageLabel: s.label, category, severity, impactSeconds: s.splitDelta, title: `${s.label}: Lost +${s.splitDelta.toFixed(2)}s vs ${L.the}`, whatHappened, howToFix, directionHint: shown.length ? shown[0].hint : baseHint, keys: shown.some((f) => f.keys), detail: `${whatHappened} ${howToFix}` });
    } else if (s.splitDelta < -0.05) {
      items.push({ time: s.playerStart, refTime: s.refStart, endTime: s.playerEnd, stageLabel: s.label, category: "speed", severity: "clean", impactSeconds: s.splitDelta, title: `${s.label}: Beat ${L.the} by ${Math.abs(s.splitDelta).toFixed(2)}s`, whatHappened: `Carried ${fmt(s.playerAvgSpeed)} u/s ${s.speedWord} and cleared ${s.label} faster than ${L.the}'s split.`, howToFix: `Keep this entry height and ramp release, and bring the same smoothness to the parts where you lost time.`, directionHint: "Clean section • Keep this line", detail: `Strong section: carried ${fmt(s.playerAvgSpeed)} u/s ${s.speedWord} and beat ${L.the}'s split.` });
    }
    const arcExtra = s.timeSplit ? s.pathDelta : s.overallDistDelta;
    const arcTime = s.timeSplit ? s.timeSplit.path : arcExtra / Math.max(400, s.refAvgSpeed);
    if (arcExtra > 120 && arcTime >= 0.05 && s.splitDelta <= 0.12 && s.splitDelta >= -0.05 && !s.differentRoute) {
      items.push({ time: s.playerStart, refTime: s.refStart, endTime: s.playerEnd, stageLabel: s.label, category: "route", severity: "minor", estimated: true, impactSeconds: Math.round(arcTime * 100) / 100, title: `${s.label}: Shorter line available (${fmt(arcExtra)} u)`, whatHappened: `Your speed made up for it here, but your path through ${s.label} was ${fmt(arcExtra)} u longer than ${L.the}'s, about ${arcTime.toFixed(2)}s at your pace.`, howToFix: `Follow ${L.the}'s line through ${s.label} in Same-Spot Sync: a wider or higher arc than it needs is time you can still win back.`, directionHint: "Shorter line", detail: "" });
      items[items.length - 1].detail = `${items[items.length - 1].whatHappened} ${items[items.length - 1].howToFix}`;
    }
  }
  if (frameMetrics) {
    for (const a of frameMetrics.anomalies) {
      const matchedRef = mapTimeByStages(a.time, stages, player.runTime, reference.runTime);
      items.push({ kind: "moment", time: a.time, refTime: matchedRef, endTime: a.time + 0.6, stageLabel: findStageAtTime(stages, a.time), category: a.category, severity: a.severity, impactSeconds: a.impactSeconds, title: a.title, whatHappened: a.whatHappened, howToFix: a.howToFix, directionHint: a.directionHint, topic: a.topic, keys: a.keys, detail: `${a.whatHappened} ${a.howToFix}` });
    }
    const devStage = stages.find((s) => frameMetrics.maxDeviationTime >= s.playerStart && frameMetrics.maxDeviationTime < s.playerEnd);
    const routeCovered = devStage && (devStage.differentRoute || devStage.offRouteStretch);
    if (frameMetrics.maxPathDeviation > 130 && !routeCovered) {
      const v = frameMetrics.maxDeviationVec;
      const dir = lineDirection(sampleFrameAtTime(player.frames, frameMetrics.maxDeviationTime, player.tickInterval || 1 / 66), v.dx, v.dy, v.dz);
      const fix = lineFix(dir, `${L.the}'s`);
      const heightCue = dir.text ? `${cap(L.the)}'s line there is ${dir.text}: ${fix}. The yellow arrow in Top-Down and 3D Orbit view points to it.` : `Follow ${L.the}'s line there: the yellow arrow in Top-Down and 3D Orbit view points to it.`;
      const dirBadge = [Math.abs(dir.left) >= 60 ? `${fmt(Math.abs(dir.left))} u ${dir.left > 0 ? "left" : "right"}` : "", Math.abs(dir.up) >= 60 ? `${fmt(Math.abs(dir.up))} u ${dir.up > 0 ? "higher" : "lower"}` : ""].filter(Boolean).join(" • ") || `Onto ${L.the}'s line`;
      frameMetrics.maxDeviationDir = dir;
      items.push({ kind: "moment", time: frameMetrics.maxDeviationTime, refTime: frameMetrics.maxDeviationRefTime || mapTimeByStages(frameMetrics.maxDeviationTime, stages, player.runTime, reference.runTime), endTime: frameMetrics.maxDeviationTime + 1.2, stageLabel: findStageAtTime(stages, frameMetrics.maxDeviationTime), category: "route", impactSeconds: Math.min(0.75, frameMetrics.maxPathDeviation / 620), title: `Off ${L.the}'s line by ${fmt(frameMetrics.maxPathDeviation)} u`, whatHappened: `At ${formatTime(frameMetrics.maxDeviationTime)} you were ${fmt(frameMetrics.maxPathDeviation)} u from ${L.the}'s line${dir.text ? ` (it was ${dir.text})` : ""}.`, howToFix: heightCue, directionHint: dirBadge, detail: `Position diverged ${fmt(frameMetrics.maxPathDeviation)} u from ${L.the}'s path. ${heightCue}` });
    }
  }
  items.sort((a, b) => a.time - b.time);
  items.forEach((item, idx) => {
    item.id = idx;
    item.kind = item.kind || "stage";
  });
  return items;
}
function topSpeedCard(player, reference, stages, spotMap, habits, L) {
  if (!spotMap || !hasFrames(player) || !hasFrames(reference)) return null;
  const P = player.frames;
  const R = reference.frames;
  const pDt = player.tickInterval || 1 / 66;
  const rDt = reference.tickInterval || 1 / 66;
  const top = (F) => {
    let best = -1;
    let speed = 0;
    for (let k = 1; k + 1 < F.length; k++) {
      const jump = (u, v2) => Math.hypot(F[v2].x - F[u].x, F[v2].y - F[u].y, F[v2].z - F[u].z) > TELEPORT_STEP;
      if (jump(k - 1, k) || jump(k, k + 1)) continue;
      const v = hspeed(F[k]);
      if (v > speed) {
        speed = v;
        best = k;
      }
    }
    return best < 0 ? null : { speed, t: frameTime(F, best, F === P ? pDt : rDt) };
  };
  const rTop = top(R);
  const pTop = top(P);
  if (!rTop || !pTop) return null;
  let at = -1;
  for (let k = 0; k < spotMap.ts.length; k++) {
    if (spotMap.ok[k] && (at < 0 || Math.abs(spotMap.ts[k] - rTop.t) < Math.abs(spotMap.ts[at] - rTop.t))) at = k;
  }
  if (at < 0 || Math.abs(spotMap.ts[at] - rTop.t) > 0.2) return null;
  const tP = Math.min(player.runTime, at * spotMap.step);
  const vAt = hspeed(sampleFrameAtTime(P, tP, pDt));
  const gapAt = (t) => {
    const r = spotLookup(spotMap, t);
    return r.reliable ? hspeed(sampleFrameAtTime(P, t, pDt)) - hspeed(sampleFrameAtTime(R, r.t, rDt)) : null;
  };
  const behind = (t) => t - spotLookup(spotMap, t).t;
  const st = stages.find((x) => tP >= x.playerStart && tP < x.playerEnd);
  const where = (t, stage) => stage && stages.length > 1 ? ` on ${stage.label}` : "";
  let body = `${cap(L.the)} hit its top speed of ${fmt(rTop.speed)} u/s at ${formatTime(rTop.t)}${where(rTop.t, st)}. At that same spot (${formatTime(tP)} in your run) you were going ${fmt(vAt)} u/s (your own top: ${fmt(pTop.speed)} u/s at ${formatTime(pTop.t)}).`;
  let time = tP;
  if (rTop.speed - vAt >= 40) {
    let onset = tP;
    for (let t = tP - 0.05; t >= (st ? st.playerStart : 0); t -= 0.05) {
      const g = gapAt(t);
      if (g == null || g > -40) break;
      onset = t;
    }
    time = onset;
    const cost = behind(tP) - behind(onset);
    const fromStart = st && onset - st.playerStart < 0.3;
    const costText = cost > 0.02 ? `, which cost ${cost.toFixed(2)}s by there` : "";
    if (fromStart) {
      body += ` You'd been slower at the same spots since the start of ${st.label}${costText}: ${startFix(st, L)}.`;
    } else if (tP - onset >= 0.3) {
      const reasons = explainStretch(player, reference, spotMap, habits, st, { from: onset, to: Math.min(tP, onset + 1), refFrom: spotLookup(spotMap, onset).t, refTo: spotLookup(spotMap, Math.min(tP, onset + 1)).t }, [], true, L).filter((r) => !/came into it/.test(r.text));
      const fix = reasons.find((r) => r.fix);
      body += ` You'd been slower at the same spots since ${formatTime(onset)}${costText}.`;
      body += reasons.length ? ` Where it started: ${reasons.map((r) => r.text).join("; ")}.${fix ? ` Fix: ${low(fix.fix)}.` : ` Watch both runs from ${formatTime(onset)} in Same-Spot Sync.`}` : ` Watch both runs from ${formatTime(onset)} in Same-Spot Sync: that's where your speed fell behind.`;
    } else {
      body += ` The gap opened just before it: watch both runs from ${formatTime(Math.max(0, tP - 1))} in Same-Spot Sync.`;
    }
  } else {
    body += ` So you were about as fast where it counts: ${L.the}'s higher top is from a different spot, not lost speed.`;
  }
  return { time, headline: `Top speed: ${fmt(pTop.speed)} u/s (${L.short} ${fmt(rTop.speed)})`, body, deficit: rTop.speed - pTop.speed };
}
function buildCoachingPlan(player, reference, stages, critiques, frameMetrics, L = DEFAULT_REF_LABEL, habits = null, spotMap = null) {
  const faster = [];
  const smoother = [];
  const route = [];
  const worstStages = [...stages].filter((s) => s.splitDelta >= SMALL_MISTAKE).sort((a, b) => b.splitDelta - a.splitDelta).slice(0, 3);
  worstStages.forEach((s) => {
    const w = s.worst;
    const first = w?.reasons.find((x) => x.fix);
    if (first) {
      faster.push({ time: first.at ?? w.from, headline: `Reclaim ~${s.splitDelta.toFixed(2)}s on ${s.label}: watch ${formatTime(first.at ?? w.from)}`, body: `${w.lost.toFixed(2)}s of it went from ${formatTime(w.from)} to ${formatTime(w.to)}: ${w.reasons.map((x) => x.text).join("; ")}. Fix: ${low(first.fix)}.` });
      return;
    }
    const c = s.card;
    if (!c) return;
    const fix = c.fixes[0];
    faster.push({ time: fix?.at ?? c.time, headline: `Reclaim ~${s.splitDelta.toFixed(2)}s on ${s.label}${fix ? `: ${fix.hint.toLowerCase()}` : ""}`, body: `${c.reasons.length ? `${cap(c.reasons.join("; "))}. ` : ""}${fix ? `Fix: ${fix.text}.` : `Compare your run at ${formatTime(c.time)} against ${L.the} at ${formatTime(c.refTime)} in Same-Spot Sync: watch where its speed pulls away from yours.`}` });
  });
  const topCard = topSpeedCard(player, reference, stages, spotMap, habits, L);
  if (topCard ? topCard.deficit >= 40 : player.summary.maxHorizontalSpeed < reference.summary.maxHorizontalSpeed - 40) {
    const diff = Math.round(reference.summary.maxHorizontalSpeed - player.summary.maxHorizontalSpeed);
    faster.push(topCard || { time: 0, headline: `Peak speed deficit (-${diff} u/s)`, body: `${cap(L.the)} peaked at ${fmt(reference.summary.maxHorizontalSpeed)} u/s vs your ${fmt(player.summary.maxHorizontalSpeed)} u/s: ${RAMP_SPEED_TIP}.` });
  }
  if (habits) {
    for (const { k, mine, theirs } of extraHabits(habits)) {
      const text = HABIT_TEXT[k];
      const c = habits.count[k];
      const often = c.count >= 3 ? ` It happened ${c.count} times, about ${seconds(c.avg)} each.` : "";
      const worst = stages.filter((st) => st.habits).sort((a, b) => b.habits[k][0] - b.habits[k][1] - (a.habits[k][0] - a.habits[k][1]))[0];
      const longest = habitStretches(habits.p, k, habits.pDt, 0)[0];
      const where = worst && worst.habits[k][0] >= 0.15 ? ` Most on ${worst.label} (${seconds(worst.habits[k][0])} vs ${seconds(worst.habits[k][1])}).` : "";
      smoother.push({ time: longest ? longest.from : worst ? worst.playerStart : 0, headline: `${text.title}: ${seconds(mine)} (${L.short} ${seconds(theirs)})`, body: `${text.what(seconds(mine))}${often}${where} ${text.fix}` });
    }
  }
  if (frameMetrics) {
    const p = frameMetrics.syncPercent;
    const r = frameMetrics.refSyncPercent;
    const keyIssues = extraHabits(habits).some((h) => h.k !== "ground") || critiques.some((c) => c.keys && !c.small && !c.noCost);
    const fine = keyIssues ? "so your strafe timing is fine overall: what's left to fix in your keys is on the key habit and moment cards" : "so the time isn't in your strafing: look at the speed and route cards instead";
    if (frameMetrics.syncFromKeys && r != null) {
      const worst = stages.filter((s) => s.playerSync != null && s.refSync != null).sort((a, b) => a.playerSync - a.refSync - (b.playerSync - b.refSync))[0];
      const worstNote = worst && worst.playerSync < worst.refSync - 4 ? ` Lowest against ${L.the} on ${worst.label}: ${worst.playerSync.toFixed(1)}% vs ${worst.refSync.toFixed(1)}% (jump to ${formatTime(worst.playerStart)}).` : "";
      smoother.push({ time: worst && worstNote ? worst.playerStart : 0, headline: `Strafe sync: ${p.toFixed(1)}% (${L.short} ${r.toFixed(1)}%)`, body: (p < r - 3 ? `Your sync (like the game's: the ticks you turn in the air with only the matching key held, A turning left and D turning right) is ${(r - p).toFixed(1)} points under ${L.the}'s. Let go of one strafe key before pressing the other (no overlap, no gap) and only turn while holding the key for that side, so every air tick gains speed.` : p > r + 3 ? `Your sync is ${(p - r).toFixed(1)} points better than ${L.the}'s, ${fine}.` : `About the same as ${L.the}'s, ${fine}.`) + worstNote });
    } else {
      smoother.push({ time: 0, headline: `Air-strafe sync: ${p.toFixed(1)}%`, body: p < 82 ? "Your mouse turn rate sometimes outpaced your strafe keys. Turn a little slower when switching A / D, so every air tick gains speed." : `Solid strafe sync overall, ${fine}.` });
    }
  } else {
    smoother.push({ time: 0, headline: "Land parallel to the slope", body: `${cap(LANDING_FIX)}. (Key habits and strafe sync need both runs' movement, which these replays don't have.)` });
  }
  if (player.summary.jumps > reference.summary.jumps) {
    smoother.push({ time: 0, headline: `Skip ${plural(player.summary.jumps - reference.summary.jumps, "extra jump")}`, body: `You jumped ${player.summary.jumps} times, ${L.the} ${reference.summary.jumps}. Extra jumps add airtime and can clip ramp edges: ${jumpFix(player.summary.jumps - reference.summary.jumps)}, unless the map needs a jump there.` });
  }
  const timed = stages.some((s) => s.timeSplit);
  const extraDist = player.summary.horizontalDistance - reference.summary.horizontalDistance;
  if (!timed && extraDist > 120) {
    route.push({ time: 0, headline: `Tighter overall line (${fmt(extraDist)} u longer)`, body: `Your run covered ${fmt(player.summary.horizontalDistance)} u horizontally vs ${fmt(reference.summary.horizontalDistance)} u for ${L.the}. Hug the inside of curved sections and ${HEIGHT_FIX.down}.` });
  }
  const widestStages = [...stages].filter((s) => timed ? s.timeSplit && s.timeSplit.path >= 0.1 : s.distDelta > 55).sort((a, b) => timed ? b.timeSplit.path - a.timeSplit.path : b.distDelta - a.distDelta).slice(0, 2);
  widestStages.forEach((s) => {
    if (!timed) {
      route.push({ time: s.playerStart, headline: `Shorter line on ${s.label} (+${fmt(s.distDelta)} u extra distance)`, body: `${cap(L.the)} cleared ${s.label} in ${fmt(s.refDist)} u vs your ${fmt(s.playerDist)} u. Jump to ${formatTime(s.playerStart)} in Same-Spot Sync to see where ${L.the} cuts tighter.` });
      return;
    }
    const lead = `Your path through ${s.label} was ${fmt(s.pathDelta)} u longer than ${L.the}'s (${fmt(s.playerPath)} vs ${fmt(s.refPath)} u), which at your pace is ${s.timeSplit.path.toFixed(2)}s.`;
    route.push({ time: s.longer ? s.longer.from : s.playerStart, headline: `Shorter line on ${s.label}: worth ${s.timeSplit.path.toFixed(2)}s`, body: s.differentRoute ? `${lead} ${cap(L.the)} goes another way through it: watch its replay there and copy which ramps it takes.` : s.longer ? `${lead} ${s.longer.extra >= s.pathDelta * 0.5 ? "Most of it is" : "The biggest share is"} from ${formatTime(s.longer.from)} to ${formatTime(s.longer.to)} (${fmt(s.longer.extra)} u more over the same stretch)${s.longer.dir.text ? `, where ${L.the}'s line is ${s.longer.dir.text}: ${lineFix(s.longer.dir, `${L.the}'s`)}.` : `: follow ${L.the}'s line there in Same-Spot Sync.`}` : `${lead} It's spread over the whole part (slightly wider arcs everywhere): watch ${L.the}'s line through it in Same-Spot Sync.` });
  });
  if (frameMetrics && frameMetrics.maxPathDeviation > 130) {
    route.push({ time: frameMetrics.maxDeviationTime, headline: `Furthest off ${L.the}'s line: ${formatTime(frameMetrics.maxDeviationTime)}`, body: (() => {
      const d = frameMetrics.maxDeviationDir;
      const card = critiques.find((c) => c.kind === "moment" && c.category === "route" && Math.abs(c.time - frameMetrics.maxDeviationTime) < 0.01);
      if (card && !card.estimated && !(card.impactSeconds > 5e-3)) {
        return `You were ${fmt(frameMetrics.maxPathDeviation)} u from ${L.the}'s line here${d?.text ? ` (it was ${d.text})` : ""}, but it cost no time against ${L.the} at the same spots, so it may be a line of your own that works.`;
      }
      const cost = card && !card.estimated ? ` Against ${L.the} at the same spots it cost you ${card.impactSeconds.toFixed(2)}s over the next 2s.` : "";
      return `You were ${fmt(frameMetrics.maxPathDeviation)} u from ${L.the}'s line here${d?.text ? `: it was ${d.text}, so ${lineFix(d, `${L.the}'s`)}` : ""}.${cost}`;
    })() });
  }
  if (!route.length) {
    route.push(timed || !frameMetrics ? { time: 0, headline: `Route close to ${L.the}'s line`, body: timed ? `No part's path was much longer than ${L.the}'s${player.runTime > reference.runTime ? ', so the time is in speed: see "how to go faster".' : "."}` : `Your distance is close to ${L.the}'s in the replays' stats. Route tips at each spot need both runs' movement, which these replays don't have.` } : { time: 0, headline: `Route close to ${L.the}'s line`, body: `You never got far from ${L.the}'s line${player.runTime > reference.runTime ? ', so the time is in speed: see "how to go faster".' : "."}` });
  }
  if (!faster.length) {
    const behind = player.runTime - reference.runTime;
    faster.push(behind > 5e-3 ? { time: 0, headline: `No part lost ${SMALL_MISTAKE.toFixed(2)}s or more`, body: `You finished ${behind.toFixed(2)}s behind ${L.the}, spread thin over the run: the stage table shows where the hundredths went.` } : { time: 0, headline: `Faster than ${L.the}`, body: `You finished ${Math.abs(behind).toFixed(2)}s ahead of ${L.the}: to go faster still, compare against a faster run.` });
  }
  return { faster, smoother, route };
}
export function spotAt(analysis, playerTime) {
  return analysis?.spotMap ? spotLookup(analysis.spotMap, playerTime) : null;
}
export function mapPlayerTimeToRefTime(playerTime, analysis, player, reference) {
  if (!analysis || !player || !reference) return playerTime;
  if (analysis.spotMap) return spotLookup(analysis.spotMap, playerTime).t;
  return mapTimeByStages(playerTime, analysis.stageComparisons || [], player.runTime, reference.runTime);
}
function mapTimeByStages(playerTime, stages, playerRunTime, refRunTime) {
  for (const s of stages) {
    if (playerTime >= s.playerStart && playerTime <= s.playerEnd) {
      const frac = clamp((playerTime - s.playerStart) / Math.max(1e-3, s.playerDuration), 0, 1);
      return s.refStart + frac * s.refDuration;
    }
  }
  const overallFrac = clamp(playerTime / Math.max(1e-3, playerRunTime), 0, 1);
  return overallFrac * refRunTime;
}
export function sampleFrameAtTime(frames, t, dt = 1 / 66) {
  if (!frames || !frames.length) return { t, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, speed2d: 0, yaw: 0 };
  if (t <= (frames[0].t ?? 0)) {
    const f = frames[0];
    return { ...f, speed2d: Math.hypot(f.vx || 0, f.vy || 0) };
  }
  const last = frames[frames.length - 1];
  const lastT = last.t ?? (frames.length - 1) * dt;
  if (t >= lastT) {
    return { ...last, speed2d: Math.hypot(last.vx || 0, last.vy || 0) };
  }
  let lo = 0;
  let hi = frames.length - 1;
  while (lo + 1 < hi) {
    const mid = lo + hi >> 1;
    const mt = frames[mid].t ?? mid * dt;
    if (mt <= t) lo = mid;
    else hi = mid;
  }
  const a = frames[lo];
  const b = frames[hi];
  const ta = a.t ?? lo * dt;
  const tb = b.t ?? hi * dt;
  const alpha = tb > ta ? clamp((t - ta) / (tb - ta), 0, 1) : 0;
  const vx = lerp(a.vx || 0, b.vx || 0, alpha);
  const vy = lerp(a.vy || 0, b.vy || 0, alpha);
  const vz = lerp(a.vz || 0, b.vz || 0, alpha);
  return { t, x: lerp(a.x || 0, b.x || 0, alpha), y: lerp(a.y || 0, b.y || 0, alpha), z: lerp(a.z || 0, b.z || 0, alpha), vx, vy, vz, yaw: (a.yaw || 0) + wrapAngle((b.yaw || 0) - (a.yaw || 0)) * alpha, pitch: lerp(a.pitch || 0, b.pitch || 0, alpha), speed2d: Math.hypot(vx, vy) };
}
export function sampleReplayStatsAtTime(replay, t) {
  if (replay.hasFrameTelemetry && replay.frames?.length) {
    const f = sampleFrameAtTime(replay.frames, t, replay.tickInterval || 1 / 66);
    return { speed: f.speed2d, frame: f };
  }
  const cps = replay.checkpoints || [];
  for (const cp of cps) {
    if (t >= cp.startTime && t <= cp.endTime) {
      const frac = clamp((t - cp.startTime) / Math.max(1e-3, cp.duration), 0, 1);
      const bell = Math.sin(frac * Math.PI);
      const base = cp.avgHorizontalSpeed * 0.92;
      const peak = Math.max(cp.maxHorizontalSpeed || cp.avgHorizontalSpeed, cp.avgHorizontalSpeed);
      return { speed: base + (peak - base) * bell, frame: null, stage: cp };
    }
  }
  return { speed: replay.summary?.avgHorizontalSpeed || 0, frame: null };
}
function findStageAtTime(stages, t) {
  const match = stages.find((s) => t >= s.playerStart && t < s.playerEnd) || (stages.length && t >= stages[stages.length - 1].playerEnd ? stages[stages.length - 1] : null);
  return match ? match.label : "Run";
}
export function scoreToGrade(score) {
  if (score >= 96) return "S+";
  if (score >= 90) return "S";
  if (score >= 82) return "A";
  if (score >= 72) return "B";
  if (score >= 60) return "C";
  return "D";
}
export function formatTime(sec) {
  if (!Number.isFinite(sec) || sec < 0) return "0:00.00";
  const c = Math.round(sec * 100);
  return `${Math.floor(c / 6e3)}:${String(Math.floor(c % 6e3 / 100)).padStart(2, "0")}.${String(c % 100).padStart(2, "0")}`;
}
export function formatDelta(sec) {
  if (!Number.isFinite(sec)) return "0.00s";
  const r = Math.round(sec * 100) / 100;
  if (r === 0) return "0.00s";
  return `${r > 0 ? "+" : ""}${r.toFixed(2)}s`;
}
function lerp(a, b, t) {
  return a + (b - a) * t;
}
function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}
