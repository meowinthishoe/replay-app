const REPLAY_MAGIC = 1448365389;
const REPLAY_HEADER_SIZE = 195;
const GAMEMODE_NAMES = { 1: "Surf", 2: "Bhop", 3: "KZ (Climb)", 4: "RJ (Rocket Jump)", 5: "SJ (Sticky Jump)", 6: "Ahop", 7: "Conc", 8: "Defrag CPM", 9: "Defrag VQ3", 10: "Defrag Vintage" };
const TRACK_TYPE_NAMES = { 0: "Main", 1: "Stage", 2: "Bonus" };
function readNullTerminatedUtf8(bytes, offset, maxLen) {
  let end = offset;
  const limit = Math.min(bytes.length, offset + maxLen);
  while (end < limit && bytes[end] !== 0) {
    end++;
  }
  return new TextDecoder("utf-8").decode(bytes.subarray(offset, end)).trim();
}
export function parseReplay(input, sourceLabel = "replay") {
  if (typeof input === "string") {
    const trimmed = input.trim();
    if (trimmed.startsWith("{") || trimmed.startsWith("[")) {
      return normalizeJsonReplay(JSON.parse(trimmed), sourceLabel);
    }
    throw new Error("Unrecognized text replay format. Expected .mtv binary or JSON.");
  }
  if (input && typeof input === "object" && !(input instanceof ArrayBuffer) && !(input instanceof Uint8Array)) {
    return normalizeJsonReplay(input, sourceLabel);
  }
  const buffer = input instanceof Uint8Array ? input.buffer.slice(input.byteOffset, input.byteOffset + input.byteLength) : input;
  if (!buffer || buffer.byteLength < 16) {
    throw new Error("File is too small to be a valid replay.");
  }
  const bytes = new Uint8Array(buffer);
  if (bytes[0] === 123) {
    const text = new TextDecoder("utf-8").decode(bytes);
    return normalizeJsonReplay(JSON.parse(text), sourceLabel);
  }
  const view = new DataView(buffer);
  const magic = view.getUint32(0, true);
  if (magic !== REPLAY_MAGIC) {
    const magicStr = String.fromCharCode(bytes[0], bytes[1], bytes[2], bytes[3]);
    throw new Error(`Unsupported binary replay header "${magicStr}" (expected Momentum Mod "MMTV" .mtv format).`);
  }
  if (buffer.byteLength < REPLAY_HEADER_SIZE + 4) {
    throw new Error("Truncated .mtv file: header is incomplete.");
  }
  const formatVersion = view.getInt32(4, true);
  const timestamp = Number(view.getBigInt64(8, true));
  const mapName = readNullTerminatedUtf8(bytes, 16, 64);
  const mapHash = readNullTerminatedUtf8(bytes, 80, 41);
  const gamemode = view.getUint8(121);
  const compression = view.getUint8(122);
  const tickInterval = view.getFloat32(123, true);
  const playerSteamID = view.getBigUint64(127, true).toString();
  const playerName = readNullTerminatedUtf8(bytes, 135, 32);
  const trackType = view.getUint8(167);
  const trackNum = view.getUint8(168);
  const runTime = view.getFloat64(169, true);
  const frameCount = view.getInt32(177, true);
  const keyFrameCount = view.getInt32(181, true);
  const baselineCount = view.getInt32(185, true);
  const headerSize = formatVersion >= 2 ? REPLAY_HEADER_SIZE : REPLAY_HEADER_SIZE - 1;
  const style = formatVersion >= 2 ? view.getUint8(194) : 0;
  const splitsByteLenWithNull = view.getInt32(headerSize, true);
  let splits = null;
  if (splitsByteLenWithNull > 1 && headerSize + 4 + splitsByteLenWithNull <= buffer.byteLength) {
    const jsonBytes = bytes.subarray(headerSize + 4, headerSize + 4 + splitsByteLenWithNull - 1);
    const jsonStr = new TextDecoder("utf-8").decode(jsonBytes);
    try {
      splits = JSON.parse(jsonStr);
    } catch (err) {
      console.warn("Could not parse RunSplits JSON in .mtv file:", err);
    }
  }
  const tickrate = tickInterval > 0 ? Math.round(1 / tickInterval) : 66;
  return normalizeParsedMtv({ sourceLabel, format: "mtv", formatVersion, timestamp, mapName: mapName || "unknown_map", mapHash, gamemode, gamemodeName: GAMEMODE_NAMES[gamemode] || `Mode ${gamemode}`, compression, tickInterval: tickInterval > 0 ? tickInterval : 1 / 66, tickrate, playerSteamID, playerName: playerName || "Player", trackType, trackTypeName: TRACK_TYPE_NAMES[trackType] || "Main", trackNum, runTime, frameCount, keyFrameCount, baselineCount, style, splits, frames: [] });
}
function normalizeParsedMtv(raw) {
  const splits = raw.splits || {};
  const trackStats = splits.trackStats || {};
  const rawSegments = Array.isArray(splits.segments) ? splits.segments : [];
  const parts = [];
  rawSegments.forEach((seg, segIdx) => {
    const segStats = seg.stats || seg.segmentStats || {};
    const subsegments = Array.isArray(seg.subsegments) ? seg.subsegments : [];
    if (subsegments.length > 0) {
      subsegments.forEach((sub, subIdx) => {
        parts.push({ node: sub, stats: sub.stats || sub || {}, stageIndex: segIdx + 1, subIndex: subIdx + 1, label: rawSegments.length > 1 ? `Stage ${segIdx + 1}${subsegments.length > 1 ? `.${subIdx + 1}` : ""}` : `CP ${subIdx + 1}`, entryVel: segIdx === 0 && subIdx === 0 && seg.effectiveStartVelocity ? seg.effectiveStartVelocity : sub.velocityWhenReached });
      });
    } else {
      parts.push({ node: seg, stats: segStats, stageIndex: segIdx + 1, subIndex: 1, label: `Stage ${segIdx + 1}`, entryVel: segIdx === 0 && seg.effectiveStartVelocity ? seg.effectiveStartVelocity : seg.velocityWhenReached });
    }
  });
  let cursor = 0;
  const starts = parts.map((part) => {
    const t = typeof part.node.timeReached === "number" ? part.node.timeReached : cursor;
    cursor = t + extractDuration(part.node, part.stats, raw.tickInterval);
    return t;
  });
  const checkpoints = [];
  parts.forEach((part, i) => {
    const startTime = starts[i];
    const nextStart = i + 1 < parts.length ? starts[i + 1] : null;
    const dur = extractDuration(part.node, part.stats, raw.tickInterval);
    let endTime = nextStart ?? (raw.runTime > startTime ? raw.runTime : startTime + dur);
    if (!(endTime > startTime) && dur > 0) endTime = startTime + dur;
    const entrySpeed = vecSpeed(part.entryVel);
    const exitSpeed = i + 1 < parts.length ? vecSpeed(parts[i + 1].entryVel) : null;
    checkpoints.push(buildCheckpointNode({ index: checkpoints.length, stageIndex: part.stageIndex, subIndex: part.subIndex, label: part.label, startTime, endTime, duration: Math.max(1e-3, endTime - startTime), stats: part.stats, entrySpeed, exitSpeed }));
  });
  if (checkpoints.length === 0 && raw.runTime > 0) {
    checkpoints.push(buildCheckpointNode({ index: 0, stageIndex: 1, subIndex: 1, label: "Full Run", startTime: 0, endTime: raw.runTime, duration: raw.runTime, stats: trackStats }));
  }
  const finalRunTime = raw.runTime > 0 ? raw.runTime : checkpoints.length ? checkpoints[checkpoints.length - 1].endTime : 0;
  const summary = { runTime: finalRunTime, jumps: num(trackStats.jumps, sumField(checkpoints, "jumps")), strafes: num(trackStats.strafes, sumField(checkpoints, "strafes")), maxOverallSpeed: num(trackStats.maxOverallSpeed, maxField(checkpoints, "maxOverallSpeed")), maxHorizontalSpeed: num(trackStats.maxHorizontalSpeed, maxField(checkpoints, "maxHorizontalSpeed")), horizontalDistance: num(trackStats.horizontalDistanceTravelled, sumField(checkpoints, "horizontalDistance")), overallDistance: num(trackStats.overallDistanceTravelled, sumField(checkpoints, "overallDistance")), avgHorizontalSpeed: 0, avgOverallSpeed: 0 };
  if (finalRunTime > 0) {
    summary.avgHorizontalSpeed = summary.horizontalDistance > 0 ? summary.horizontalDistance / finalRunTime : avgField(checkpoints, "avgHorizontalSpeed");
    summary.avgOverallSpeed = summary.overallDistance > 0 ? summary.overallDistance / finalRunTime : avgField(checkpoints, "avgOverallSpeed");
  }
  return { ...raw, runTime: finalRunTime, summary, checkpoints, hasFrameTelemetry: Array.isArray(raw.frames) && raw.frames.length > 10 };
}
function normalizeJsonReplay(obj, sourceLabel) {
  const tickrate = obj.tickrate || (obj.tickInterval ? Math.round(1 / obj.tickInterval) : 66);
  const tickInterval = obj.tickInterval || 1 / tickrate;
  const frames = Array.isArray(obj.frames) ? obj.frames : [];
  let runTime = obj.runTime || 0;
  if (!runTime && frames.length > 1) {
    const last = frames[frames.length - 1];
    runTime = typeof last.t === "number" ? last.t : (frames.length - 1) * tickInterval;
  }
  if (obj.splits || obj.checkpoints) {
    const normalized = normalizeParsedMtv({ sourceLabel, format: "json", formatVersion: obj.formatVersion || 2, timestamp: obj.timestamp || Date.now(), mapName: obj.mapName || "unknown_map", mapHash: obj.mapHash || "", gamemode: obj.gamemode || 1, gamemodeName: GAMEMODE_NAMES[obj.gamemode || 1] || "Surf", compression: 0, tickInterval, tickrate, playerSteamID: obj.playerSteamID || "", playerName: obj.playerName || sourceLabel, trackType: obj.trackType || 0, trackTypeName: TRACK_TYPE_NAMES[obj.trackType || 0] || "Main", trackNum: obj.trackNum || 1, runTime, frameCount: frames.length || obj.frameCount || 0, style: obj.style || 0, splits: obj.splits || { trackStats: obj.trackStats || {}, segments: (obj.checkpoints || []).map((cp, i, all) => ({ timeReached: typeof cp.startTime === "number" ? cp.startTime : i > 0 ? all[i - 1].endTime : 0, stats: cp })) }, frames });
    return normalized;
  }
  const segments = buildSegmentsFromFrames(frames, tickInterval);
  return normalizeParsedMtv({ sourceLabel, format: "json", formatVersion: 2, timestamp: obj.timestamp || Date.now(), mapName: obj.mapName || "unknown_map", mapHash: obj.mapHash || "", gamemode: 1, gamemodeName: "Surf", compression: 0, tickInterval, tickrate, playerSteamID: obj.playerSteamID || "", playerName: obj.playerName || sourceLabel, trackType: 0, trackTypeName: "Main", trackNum: 1, runTime, frameCount: frames.length, style: 0, splits: { segments }, frames });
}
function buildSegmentsFromFrames(frames, tickInterval) {
  if (!frames.length) return [];
  const bucketCount = Math.min(8, Math.max(1, Math.floor(frames.length / 40)));
  const bucketSize = Math.ceil(frames.length / bucketCount);
  const segments = [];
  for (let b = 0; b < bucketCount; b++) {
    const start = b * bucketSize;
    const end = Math.min(frames.length - 1, (b + 1) * bucketSize - 1);
    let maxH = 0;
    let maxO = 0;
    let distH = 0;
    let distO = 0;
    let strafes = 0;
    let lastSide = 0;
    for (let i = start; i <= end; i++) {
      const f = frames[i];
      const hSpeed = Math.hypot(f.vx || 0, f.vy || 0);
      const oSpeed = Math.hypot(f.vx || 0, f.vy || 0, f.vz || 0);
      if (hSpeed > maxH) maxH = hSpeed;
      if (oSpeed > maxO) maxO = oSpeed;
      if (i > start) {
        const prev = frames[i - 1];
        const dx = (f.x || 0) - (prev.x || 0);
        const dy = (f.y || 0) - (prev.y || 0);
        const dz = (f.z || 0) - (prev.z || 0);
        distH += Math.hypot(dx, dy);
        distO += Math.hypot(dx, dy, dz);
        const dyaw = wrapAngle((f.yaw || 0) - (prev.yaw || 0));
        const side = dyaw > 0.15 ? 1 : dyaw < -0.15 ? -1 : 0;
        if (side !== 0 && side !== lastSide) {
          strafes++;
          lastSide = side;
        }
      }
    }
    const startTime = typeof frames[start].t === "number" ? frames[start].t : start * tickInterval;
    segments.push({ timeReached: startTime, stats: { jumps: 0, strafes, maxHorizontalSpeed: maxH, maxOverallSpeed: maxO, horizontalDistanceTravelled: distH, overallDistanceTravelled: distO } });
  }
  return segments;
}
function buildCheckpointNode({ index, stageIndex, subIndex, label, startTime, endTime, duration, stats, entrySpeed = null, exitSpeed = null }) {
  const hDist = num(stats.horizontalDistanceTravelled ?? stats.horizontalDistance, 0);
  const oDist = num(stats.overallDistanceTravelled ?? stats.overallDistance, 0);
  const maxH = num(stats.maxHorizontalSpeed, 0);
  const maxO = num(stats.maxOverallSpeed, maxH);
  const hasAvg = hDist > 0 && duration > 0;
  const avgH = hasAvg ? hDist / duration : num(stats.avgHorizontalSpeed, maxH);
  const avgO = oDist > 0 && duration > 0 ? oDist / duration : num(stats.avgOverallSpeed, maxO);
  const speedIsTop = !hasAvg && typeof stats.avgHorizontalSpeed !== "number";
  return { index, stageIndex, subIndex, label, startTime, endTime, duration, jumps: num(stats.jumps, 0), strafes: num(stats.strafes, 0), maxHorizontalSpeed: maxH, maxOverallSpeed: maxO, avgHorizontalSpeed: avgH, avgOverallSpeed: avgO, speedIsTop, horizontalDistance: hDist, overallDistance: oDist, entrySpeed: num(entrySpeed, num(stats.enterSpeed ?? stats.entrySpeed, 0)), exitSpeed: num(exitSpeed, num(stats.exitSpeed, 0)) };
}
function extractDuration(node, stats, tickInterval) {
  if (typeof node.duration === "number" && node.duration > 0) return node.duration;
  if (typeof stats.duration === "number" && stats.duration > 0) return stats.duration;
  if (typeof node.ticks === "number" && node.ticks > 0) return node.ticks * tickInterval;
  if (typeof stats.ticks === "number" && stats.ticks > 0) return stats.ticks * tickInterval;
  return 0;
}
function vecSpeed(v) {
  if (Array.isArray(v) && typeof v[0] === "number") return Math.hypot(v[0], v[1] || 0);
  if (v && typeof v.x === "number") return Math.hypot(v.x, v.y || 0);
  return null;
}
function num(val, fallback = 0) {
  return typeof val === "number" && Number.isFinite(val) ? val : fallback;
}
function sumField(list, key) {
  return list.reduce((acc, item) => acc + (item[key] || 0), 0);
}
function maxField(list, key) {
  return list.reduce((acc, item) => Math.max(acc, item[key] || 0), 0);
}
function avgField(list, key) {
  if (!list.length) return 0;
  return sumField(list, key) / list.length;
}
export function wrapAngle(deg) {
  let a = deg;
  while (a > 180) a -= 360;
  while (a < -180) a += 360;
  return a;
}
