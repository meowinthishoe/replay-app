import { parseReplay } from "./mtvParser.js";
import { practiceControls, readLoop, withLoop } from "../../surf-practice.js";
import { makeDemoRuns } from "./demoRuns.js";
import { loadReplayFromUrl, inferWrUrlFromPageUrl, fetchComparisonFromMomentumApi, fetchLeaderboardContext, buildClosestSiteUrl, resolveMapNameInput } from "./replayFetcher.js";
import { analyzeSurfRun, mapPlayerTimeToRefTime, spotAt, sampleFrameAtTime, sampleReplayStatsAtTime, formatTime, formatDelta, SMALL_MISTAKE, BIG_LOSS } from "./surfAnalyzer.js";
import { renderSpeedTimeline, renderRouteOrDeltaChart, getTimeFromSpeedChartX, getSpeedChartMarkerAt, getStageFromDeltaChartX, watchChartSizes } from "./charts.js";
import { GhostViewer } from "./ghostViewer.js";
import { ReplaySyncBridge } from "./replaySyncBridge.js";
import { suggestMaps } from "./mapSuggest.js";
const state = { playerFile: null, refFile: null, playerReplay: null, refReplay: null, analysis: null, viewMode: "sidebyside", syncMode: "spot", cameraMode: "3d", isPlaying: false, stopAt: null, playbackRate: 1, currentTime: 0, lastTickMs: 0, rafId: null, activeFilter: "all", mistakes: [], activeMistakeIdx: -1 };
const els = { playerUrl: document.getElementById("player-url"), playerMaps: document.getElementById("player-maps"), playerDrop: document.getElementById("player-drop"), playerFileInput: document.getElementById("player-file"), playerFileName: document.getElementById("player-file-name"), compareMode: document.getElementById("compare-mode"), customRefGroup: document.getElementById("custom-ref-group"), refUrl: document.getElementById("ref-url"), refFileInput: document.getElementById("ref-file"), refFileName: document.getElementById("ref-file-name"), analyzeBtn: document.getElementById("analyze-btn"), demoBtn: document.getElementById("demo-btn"), statusBar: document.getElementById("status-bar"), results: document.getElementById("results"), runHeaderMap: document.getElementById("run-header-map"), runHeaderMeta: document.getElementById("run-header-meta"), overallGrade: document.getElementById("overall-grade"), overallScore: document.getElementById("overall-score"), statPlayerTime: document.getElementById("stat-player-time"), statRefTime: document.getElementById("stat-ref-time"), statDelta: document.getElementById("stat-delta"), statPace: document.getElementById("stat-pace"), pillarGrid: document.getElementById("pillar-grid"), viewTabs: document.getElementById("view-tabs"), syncModeGroup: document.getElementById("sync-mode-group"), cameraModeGroup: document.getElementById("camera-mode-group"), sidebysideStage: document.getElementById("sidebyside-stage"), ghostStage: document.getElementById("ghost-stage"), ghostCanvas: document.getElementById("ghost-canvas"), ghostModeBadge: document.getElementById("ghost-mode-badge"), ghostHint: document.getElementById("ghost-hint"), ghostResetCam: document.getElementById("ghost-reset-cam"), playerIframe: document.getElementById("player-iframe"), refIframe: document.getElementById("ref-iframe"), playerPlaceholder: document.getElementById("player-iframe-placeholder"), refPlaceholder: document.getElementById("ref-iframe-placeholder"), sbsPlayerTitle: document.getElementById("sbs-player-title"), sbsRefTitle: document.getElementById("sbs-ref-title"), sbsPlayerTs: document.getElementById("sbs-player-ts"), sbsRefTs: document.getElementById("sbs-ref-ts"), sbsPlayerOpen: document.getElementById("sbs-player-open"), sbsRefOpen: document.getElementById("sbs-ref-open"), hudPlayerTime: document.getElementById("hud-player-time"), hudRefTime: document.getElementById("hud-ref-time"), hudSpeed: document.getElementById("hud-speed"), hudDelta: document.getElementById("hud-delta"), hudGuidance: document.getElementById("hud-guidance"), playBtn: document.getElementById("play-btn"), restartBtn: document.getElementById("restart-btn"), playbackRate: document.getElementById("playback-rate"), timeScrubber: document.getElementById("time-scrubber"), scrubberPins: document.getElementById("scrubber-pins"), prevMistakeBtn: document.getElementById("prev-mistake-btn"), nextMistakeBtn: document.getElementById("next-mistake-btn"), mistakeCounter: document.getElementById("mistake-counter"), activeCallout: document.getElementById("active-callout"), calloutTime: document.getElementById("callout-time"), calloutRefTime: document.getElementById("callout-ref-time"), calloutStage: document.getElementById("callout-stage"), calloutImpact: document.getElementById("callout-impact"), calloutDirection: document.getElementById("callout-direction"), calloutTitle: document.getElementById("callout-title"), calloutWhat: document.getElementById("callout-what"), calloutFix: document.getElementById("callout-fix"), calloutPlay: document.getElementById("callout-play"), compatNotice: document.getElementById("compat-notice"), speedCanvas: document.getElementById("speed-chart"), secondaryCanvas: document.getElementById("secondary-chart"), secondaryTitle: document.getElementById("secondary-chart-title"), fasterList: document.getElementById("faster-list"), smootherList: document.getElementById("smoother-list"), routeList: document.getElementById("route-list"), critiqueList: document.getElementById("critique-list"), critiqueFilters: document.getElementById("critique-filters"), stageTableBody: document.getElementById("stage-table-body") };
const ghostViewer = new GhostViewer(els.ghostCanvas, { onSelectCritique: (critique) => focusCritique(critique, true), onSeekTime: (t) => seekTo(t, true) });
const syncBridge = new ReplaySyncBridge({ playerIframe: els.playerIframe, refIframe: els.refIframe, playerPlaceholder: els.playerPlaceholder, refPlaceholder: els.refPlaceholder, playerOpenLink: els.sbsPlayerOpen, refOpenLink: els.sbsRefOpen, playerTitle: els.sbsPlayerTitle, refTitle: els.sbsRefTitle, onHarvestTelemetry: handleHarvestedTelemetry, onPracticeKey: (key) => state.practice?.mark(key), onReport: (side, report) => handleReplayReport(side, report) });
function init() {
  setupFileDrop(els.playerDrop, els.playerFileInput, (file) => {
    state.playerFile = file;
    els.playerFileName.textContent = file ? `Loaded file: ${file.name}` : "";
  });
  els.refFileInput.addEventListener("change", (e) => {
    const file = e.target.files?.[0] || null;
    state.refFile = file;
    els.refFileName.textContent = file ? `Loaded file: ${file.name}` : "";
  });
  let typedTimer = 0;
  const onTyped = () => {
    clearTimeout(typedTimer);
    typedTimer = setTimeout(reportTypedAddress, 250);
  };
  for (const el of [els.playerUrl, els.compareMode, els.refUrl]) {
    el.addEventListener("input", onTyped);
    el.addEventListener("change", onTyped);
  }
  els.playerUrl.addEventListener("input", () => {
    if (els.playerUrl.value.trim()) {
      state.playerFile = null;
      els.playerFileInput.value = "";
      els.playerFileName.textContent = "";
    }
  });
  els.refUrl.addEventListener("input", () => {
    if (els.refUrl.value.trim()) {
      state.refFile = null;
      els.refFileInput.value = "";
      els.refFileName.textContent = "";
    }
  });
  els.compareMode.addEventListener("change", () => {
    els.customRefGroup.classList.toggle("hidden", els.compareMode.value !== "custom");
  });
  els.analyzeBtn.addEventListener("click", runAnalysis);
  els.demoBtn.addEventListener("click", loadDemoComparison);
  suggestMaps(els.playerUrl, els.playerMaps);
  els.playerUrl.addEventListener("keydown", (e) => {
    if (e.key === "Enter") runAnalysis();
  });
  els.viewTabs.addEventListener("click", (e) => {
    const btn = e.target.closest("button[data-view]");
    if (!btn) return;
    setViewMode(btn.dataset.view);
  });
  els.syncModeGroup.addEventListener("click", (e) => {
    const btn = e.target.closest("button[data-sync]");
    if (!btn) return;
    state.syncMode = btn.dataset.sync;
    showSyncMode();
    seekTo(state.currentTime, true);
    if (state.isPlaying) syncBridge.setSidePlaying("reference", !refSlaved());
  });
  els.cameraModeGroup.addEventListener("click", (e) => {
    const btn = e.target.closest("button[data-cam]");
    if (!btn) return;
    state.cameraMode = btn.dataset.cam;
    els.cameraModeGroup.querySelectorAll("button").forEach((b) => b.classList.toggle("active", b === btn));
    ghostViewer.setCameraMode(state.cameraMode);
  });
  els.ghostResetCam.addEventListener("click", () => ghostViewer.resetCamera());
  els.playBtn.addEventListener("click", () => setPlaying(!state.isPlaying));
  els.restartBtn.addEventListener("click", () => {
    seekTo(state.practice?.active ? state.practice.a : 0, true);
    setPlaying(true);
  });
  els.playbackRate.addEventListener("change", () => {
    state.playbackRate = parseFloat(els.playbackRate.value) || 1;
    syncBridge.setRate(state.playbackRate);
  });
  els.timeScrubber.addEventListener("input", () => {
    setPlaying(false);
    seekTo(parseFloat(els.timeScrubber.value) || 0, true);
  });
  els.calloutPlay.addEventListener("click", () => {
    const c = state.mistakes[state.activeMistakeIdx];
    if (c) playClip(c);
  });
  els.prevMistakeBtn.addEventListener("click", () => stepMistake(-1));
  els.nextMistakeBtn.addEventListener("click", () => stepMistake(1));
  const chartReady = () => state.playerReplay && state.refReplay && state.analysis;
  els.speedCanvas.addEventListener("click", (e) => {
    if (!chartReady()) return;
    const marker = getSpeedChartMarkerAt(els.speedCanvas, e.clientX, state.playerReplay, state.refReplay, state.analysis);
    if (marker) {
      focusCritique(marker, false);
    } else {
      setPlaying(false);
      seekTo(getTimeFromSpeedChartX(els.speedCanvas, e.clientX, state.playerReplay, state.refReplay), true);
    }
    scrollToViewer();
  });
  els.speedCanvas.addEventListener("mousemove", (e) => {
    if (!chartReady()) return;
    const marker = getSpeedChartMarkerAt(els.speedCanvas, e.clientX, state.playerReplay, state.refReplay, state.analysis);
    const t = marker ? marker.time : getTimeFromSpeedChartX(els.speedCanvas, e.clientX, state.playerReplay, state.refReplay);
    els.speedCanvas.title = marker ? `${formatTime(marker.time)} · ${marker.title} (click to watch it)` : `${formatTime(t)} (click to watch from here)`;
  });
  els.secondaryCanvas.addEventListener("click", (e) => {
    if (!chartReady()) return;
    const stage = getStageFromDeltaChartX(els.secondaryCanvas, e.clientX, state.analysis.stageComparisons);
    if (!stage) return;
    setPlaying(false);
    seekTo(stage.playerStart, true);
    scrollToViewer();
  });
  els.secondaryCanvas.addEventListener("mousemove", (e) => {
    if (!chartReady()) return;
    const stage = getStageFromDeltaChartX(els.secondaryCanvas, e.clientX, state.analysis.stageComparisons);
    els.secondaryCanvas.title = stage ? `${stage.label}: ${formatDelta(stage.splitDelta)} (click to watch it)` : "";
    els.secondaryCanvas.style.cursor = stage ? "pointer" : "";
  });
  els.critiqueFilters.addEventListener("click", (e) => {
    const btn = e.target.closest("button[data-filter]");
    if (!btn) return;
    setCritiqueFilter(btn.dataset.filter);
  });
  setupShortcuts();
  window.addEventListener("resize", () => {
    if (state.analysis && state.playerReplay && state.refReplay) {
      ghostViewer.render();
      renderCharts();
    }
  });
  watchChartSizes([els.speedCanvas, els.secondaryCanvas], () => {
    if (state.analysis && state.playerReplay && state.refReplay) renderCharts();
  });
  const params = new URLSearchParams(window.location.search);
  const pathReplay = window.location.pathname.match(/^\/replayanalyzer\/(.+?)\/?$/i)?.[1];
  if (pathReplay) {
    const replayQuery = new URLSearchParams();
    const user = params.get("user");
    const run = params.get("run");
    if (run && /^[a-f0-9]{40}$/i.test(run)) replayQuery.set("run", run.toLowerCase());
    else if (user) replayQuery.set("user", user);
    const qs = replayQuery.toString();
    params.set("replay", `/replay/${pathReplay}${qs ? `?${qs}` : ""}`);
  }
  const queryReplay = params.get("replay");
  const queryRef = params.get("ref");
  const queryMode = params.get("mode");
  if (queryReplay) {
    els.playerUrl.value = queryReplay;
    if (queryRef) {
      els.compareMode.value = "custom";
      els.customRefGroup.classList.remove("hidden");
      els.refUrl.value = queryRef;
    } else if (queryMode === "close" || /^g[1-6]$/.test(queryMode || "")) {
      els.compareMode.value = queryMode;
    }
    runAnalysis(readLoop(params, Infinity));
  }
}
function setupShortcuts() {
  let spaceTaken = false;
  const typing = (el) => el instanceof Element && (el.isContentEditable || /^(TEXTAREA|SELECT)$/.test(el.tagName) || el.tagName === "INPUT" && !/^(range|checkbox|radio|button|submit|reset|file)$/.test(el.type));
  window.addEventListener("keydown", (e) => {
    if (!state.analysis || els.results.classList.contains("hidden")) return;
    if (e.ctrlKey || e.metaKey || e.altKey || e.isComposing) return;
    const el = document.activeElement;
    if (typing(el)) return;
    const key = e.key;
    if (["[", "]", "\\"].includes(key)) {
      e.preventDefault();
      e.stopPropagation();
      if (!e.repeat) state.practice?.mark(key);
    } else if (key === " " || key === "k" || key === "K") {
      e.preventDefault();
      e.stopPropagation();
      spaceTaken = key === " ";
      if (!e.repeat) setPlaying(!state.isPlaying);
    } else if (key === "ArrowLeft" || key === "ArrowRight") {
      if (el instanceof HTMLInputElement && el.type === "range") return;
      if (!state.mistakes.length) return;
      e.preventDefault();
      e.stopPropagation();
      stepMistake(key === "ArrowRight" ? 1 : -1);
    } else if ((key === "c" || key === "C") && !e.repeat) {
      const c = state.mistakes[state.activeMistakeIdx] || state.mistakes[0];
      if (!c) return;
      e.preventDefault();
      e.stopPropagation();
      playClip(c);
    }
  }, true);
  window.addEventListener("keyup", (e) => {
    if (e.key === " " && spaceTaken) {
      spaceTaken = false;
      e.preventDefault();
      e.stopPropagation();
    }
  }, true);
}
function setupFileDrop(dropEl, inputEl, onFile) {
  dropEl.addEventListener("click", () => inputEl.click());
  inputEl.addEventListener("change", (e) => onFile(e.target.files?.[0] || null));
  dropEl.addEventListener("dragover", (e) => {
    e.preventDefault();
    dropEl.classList.add("dragover");
  });
  dropEl.addEventListener("dragleave", () => dropEl.classList.remove("dragover"));
  dropEl.addEventListener("drop", (e) => {
    e.preventDefault();
    dropEl.classList.remove("dragover");
    const file = e.dataTransfer?.files?.[0];
    if (file) onFile(file);
  });
}
function errorText(err) {
  const msg = err?.message || "";
  if (/failed to fetch|load failed|networkerror|network error/i.test(msg)) return "Couldn't reach the server. Check your connection and try again.";
  return msg || "Failed to load or parse replay.";
}
function setStatus(msg, type = "info") {
  els.statusBar.textContent = msg;
  els.statusBar.className = `status-bar ${type}`;
  els.statusBar.classList.toggle("hidden", !msg);
}
function scrollToViewer() {
  const panel = els.sidebysideStage.closest(".comparator-panel");
  if (!panel) return;
  const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  panel.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
}
function setViewMode(mode) {
  state.viewMode = mode;
  els.viewTabs.querySelectorAll("button").forEach((b) => b.classList.toggle("active", b.dataset.view === mode));
  els.sidebysideStage.classList.toggle("hidden", mode === "ghost");
  els.ghostStage.classList.toggle("hidden", mode === "sidebyside");
  els.cameraModeGroup.classList.toggle("hidden", mode === "sidebyside" || !ghostViewer.has3D());
  if (state.analysis) updateGuidance(state.currentTime);
  if (mode === "sidebyside") ghostViewer.setHidden(true);
  else requestAnimationFrame(() => state.viewMode !== "sidebyside" && ghostViewer.setHidden(false));
}
const SITE_HOSTS = /* @__PURE__ */ new Set(["ibemeowing.xyz", "www.ibemeowing.xyz"]);
const IS_EMBED = new URLSearchParams(window.location.search).has("embed");
function shareAddressFor(playerUrl, mode, refUrl) {
  if (state.playerFile) return null;
  let u;
  try {
    u = new URL(/^(www\.)?ibemeowing\.xyz\//i.test(playerUrl) ? `https://${playerUrl}` : playerUrl, window.location.href);
  } catch {
    return null;
  }
  const m = u.pathname.match(/^\/replay\/([^?#]+?)\/?$/i);
  if (!m || !(SITE_HOSTS.has(u.hostname) || u.hostname === window.location.hostname)) return null;
  const q = new URLSearchParams();
  const user = u.searchParams.get("user");
  const run = u.searchParams.get("run");
  if (run && /^[a-f0-9]{40}$/i.test(run)) q.set("run", run.toLowerCase());
  else if (user) q.set("user", user);
  if (mode === "close" || /^g[1-6]$/.test(mode)) q.set("mode", mode);
  else if (mode === "custom" && refUrl && !state.refFile) q.set("ref", refUrl);
  return `/replayanalyzer/${m[1]}${q.toString() ? `?${q}` : ""}`;
}
function postAddressToParent(path) {
  if (IS_EMBED && window.parent !== window) {
    window.parent.postMessage({ type: "replay-analyzer-address", path: path || "/replayanalyzer" }, window.location.origin);
  }
}
let addressSeq = 0;
async function reportTypedAddress() {
  if (!IS_EMBED) return;
  const seq = ++addressSeq;
  let input = els.playerUrl.value.trim();
  try {
    input = await resolveMapNameInput(input) || input;
  } catch {
  }
  if (seq !== addressSeq) return;
  postAddressToParent(shareAddressFor(input, els.compareMode.value, els.refUrl.value.trim()));
}
function updateShareAddress(playerUrl, mode, refUrl) {
  const next = state.sharePath = shareAddressFor(playerUrl, mode, refUrl);
  if (IS_EMBED) {
    addressSeq++;
    postAddressToParent(next);
    return;
  }
  if (next && next !== window.location.pathname + window.location.search) {
    history.pushState(null, "", next);
  }
}
async function runAnalysis(initialLoop = null) {
  let playerUrl = els.playerUrl.value.trim();
  const mode = els.compareMode.value;
  if (!playerUrl && !state.playerFile) {
    setStatus("Type a map name (e.g. surreal or surf_surreal), paste a replay link (e.g. https://www.ibemeowing.xyz/replay/surf_surreal) or drop a .mtv file.", "error");
    return;
  }
  setPlaying(false);
  els.analyzeBtn.disabled = true;
  setStatus("Loading your replay...", "loading");
  try {
    if (!state.playerFile) {
      const named = await resolveMapNameInput(playerUrl);
      if (named) {
        playerUrl = named;
        setStatus(`Loading ${named.replace(/^\/replay\//, "")}...`, "loading");
      }
    }
    let playerReplay;
    if (state.playerFile) {
      playerReplay = parseReplay(await state.playerFile.arrayBuffer(), state.playerFile.name);
      playerReplay.embedUnavailableReason = "Locally uploaded .mtv/.json files live only in your browser and do not have a live /replay/ viewer URL.";
      playerReplay.closestPageUrl = buildClosestSiteUrl(playerReplay.mapName, { trackType: playerReplay.trackType, trackNum: playerReplay.trackNum });
    } else {
      playerReplay = await loadReplayFromUrl(playerUrl);
    }
    let refReplay = null;
    let wrFallbackNotice = "";
    if (mode === "custom") {
      let refUrl = els.refUrl.value.trim();
      if (!refUrl && !state.refFile) {
        throw new Error("Provide a custom comparison link or file, or switch mode to Auto WR.");
      }
      setStatus("Loading custom comparison replay...", "loading");
      if (state.refFile) {
        refReplay = parseReplay(await state.refFile.arrayBuffer(), state.refFile.name);
        refReplay.embedUnavailableReason = "Locally uploaded comparison files live only in your browser and do not have a live /replay/ viewer URL.";
        refReplay.closestPageUrl = buildClosestSiteUrl(refReplay.mapName, { trackType: refReplay.trackType, trackNum: refReplay.trackNum, isWr: true });
      } else {
        refUrl = await resolveMapNameInput(refUrl) || refUrl;
        refReplay = await loadReplayFromUrl(refUrl);
      }
    } else if (mode === "wr") {
      const inferredWrUrl = !state.playerFile && (playerReplay.gamemode || 1) === 1 && !/[?&]run=/i.test(playerUrl) ? inferWrUrlFromPageUrl(playerUrl) : null;
      let siteWrFailed = false;
      if (inferredWrUrl) {
        setStatus(`Fetching WR from ${inferredWrUrl}...`, "loading");
        try {
          refReplay = await loadReplayFromUrl(inferredWrUrl);
          if (!refReplay.playerName || refReplay.playerName === "Player") {
            refReplay.playerName = "World Record";
          }
        } catch (siteErr) {
          siteWrFailed = true;
          const reason = siteErr?.message || String(siteErr);
          wrFallbackNotice = `Site WR lookup (${inferredWrUrl}) failed: ${reason}. Loaded WR from Momentum leaderboard API instead.`;
          console.warn("Inferred WR site link failed, falling back to Momentum Mod API:", siteErr);
        }
      }
      if (!refReplay) {
        setStatus(wrFallbackNotice ? `${wrFallbackNotice} Fetching from leaderboard API...` : `Fetching World Record for ${playerReplay.mapName} from leaderboard API...`, "loading");
        refReplay = await fetchComparisonFromMomentumApi(playerReplay.mapName, { mode: "wr", gamemode: playerReplay.gamemode || 1, trackType: playerReplay.trackType || 0, trackNum: playerReplay.trackNum || 1, style: playerReplay.style || 0, preferRunHash: siteWrFailed });
      }
    } else if (mode === "close" || /^g[1-6]$/.test(mode)) {
      setStatus(mode === "close" ? `Finding a close target run on ${playerReplay.mapName}...` : `Finding the ${mode.toUpperCase()} cutoff run on ${playerReplay.mapName}...`, "loading");
      refReplay = await fetchComparisonFromMomentumApi(playerReplay.mapName, { mode, playerTime: playerReplay.runTime, gamemode: playerReplay.gamemode || 1, trackType: playerReplay.trackType || 0, trackNum: playerReplay.trackNum || 1, style: playerReplay.style || 0 });
    }
    state.refLabel = refLabelFor(mode);
    presentResults(playerReplay, refReplay);
    track("replay analyzer", analyzedName(playerReplay, mode));
    loadLeaderboardPanel(playerReplay);
    updateShareAddress(playerUrl, mode, els.refUrl.value.trim());
    if (initialLoop?.a >= 0 && initialLoop.b <= playerReplay.runTime + 5e-4) state.practice.set(initialLoop.a, Math.min(initialLoop.b, playerReplay.runTime));
    setStatus(wrFallbackNotice, "info");
  } catch (err) {
    console.error(err);
    setStatus(errorText(err), "error");
  } finally {
    els.analyzeBtn.disabled = false;
  }
}
function track(kind, name) {
  let w = window;
  try {
    if (window.parent !== window && window.parent.location.origin === location.origin) w = window.parent;
  } catch {
  }
  if (w.trackEvent) w.trackEvent(kind, name);
  else (w.trackQueue ||= []).push([kind, name]);
}
function analyzedName(replay, mode) {
  const vs = { wr: "wr", close: "close run", custom: "custom" }[mode] || mode;
  return `${replay?.mapName || "a replay"} vs ${vs}${state.playerFile ? " (file)" : ""}`.slice(0, 80);
}
function refLabelFor(mode) {
  if (mode === "wr") return { short: "WR", the: "the WR", orb: "WR" };
  if (/^g[1-6]$/.test(mode)) {
    const g = mode.toUpperCase();
    return { short: `${g} run`, the: `the ${g} run`, orb: g };
  }
  if (mode === "close") return { short: "target run", the: "the target run", orb: "TARGET" };
  return { short: "reference", the: "the reference", orb: "REF" };
}
const refLabel = () => state.analysis?.meta.refLabel || refLabelFor("custom");
const capFirst = (str) => str.charAt(0).toUpperCase() + str.slice(1);
let boardToken = 0;
async function loadLeaderboardPanel(replay) {
  const token = ++boardToken;
  const panel = document.getElementById("board-panel");
  panel.classList.add("hidden");
  if (!replay?.mapName || replay.mapName === "unknown_map" || !(replay.runTime > 0)) return;
  let ctx;
  try {
    ctx = await fetchLeaderboardContext(replay.mapName, { playerTime: replay.runTime, gamemode: replay.gamemode || 1, trackType: replay.trackType || 0, trackNum: replay.trackNum || 1, style: replay.style || 0 });
  } catch (err) {
    console.warn("Leaderboard comparison unavailable:", err);
    return;
  }
  if (token !== boardToken) return;
  const mine = replay.runTime;
  const vs = (t) => {
    if (typeof t !== "number") return '<span class="muted">n/a</span>';
    const d = mine - t;
    return `<span class="mono ${d <= 5e-3 ? "good" : "bad"}">${formatDelta(d)}</span>`;
  };
  const rankText = ctx.rank ? `about rank ${ctx.rank} of ${ctx.total}` : `${ctx.total} finishers`;
  const myGroup = ctx.rank ? ctx.groups.find((g) => ctx.rank >= g.firstRank && ctx.rank <= g.lastRank) : null;
  document.getElementById("board-summary").textContent = `Your ${formatTime(mine)} is ${rankText}` + (ctx.rank === 1 ? " (WR pace)" : ctx.rank && ctx.rank <= 10 ? " (top 10)" : myGroup ? ` (${myGroup.name})` : " (no group)") + ".";
  const btn = (mode) => `<button class="seg-btn" data-board-mode="${mode}">Compare</button>`;
  const rows = [`<tr><td><strong>WR</strong> <span class="muted">${escapeHtml(ctx.wrName)}</span></td><td>1</td><td class="mono">${formatTime(ctx.wrTime)}</td><td>${vs(ctx.wrTime)}</td><td>${btn("wr")}</td></tr>`, ...ctx.groups.map((g, i) => `<tr${g === myGroup ? ' class="board-mine" title="your time is in this group"' : ""}><td><strong>${g.name}</strong>${g === myGroup ? ' <span class="muted small">← you</span>' : ""}</td><td>${g.firstRank}-${g.lastRank}</td><td class="mono">${typeof g.time === "number" ? formatTime(g.time) : "n/a"}</td><td>${vs(g.time)}</td><td>${btn("g" + (i + 1))}</td></tr>`)];
  document.getElementById("board-body").innerHTML = rows.join("");
  const own = replay.replayHash ? String(replay.replayHash).toLowerCase() : null;
  const nearby = ctx.nearby.filter((r) => !own || r.hash !== own);
  document.getElementById("board-near").innerHTML = nearby.length ? nearby.map((r) => `<tr><td>#${r.rank}</td><td>${escapeHtml(r.alias)}</td><td class="mono">${formatTime(r.time)}</td><td>${vs(r.time)}</td><td><button class="seg-btn" data-board-ref="${escapeHtml(r.hash || r.downloadUrl)}">Compare</button></td></tr>`).join("") : '<tr><td colspan="5" class="muted">No nearby runs found.</td></tr>';
  panel.classList.remove("hidden");
}
document.getElementById("board-panel").addEventListener("click", (e) => {
  const b = e.target.closest("button");
  if (!b) return;
  if (b.dataset.boardMode) {
    els.compareMode.value = b.dataset.boardMode;
    els.customRefGroup.classList.add("hidden");
  } else if (b.dataset.boardRef) {
    els.compareMode.value = "custom";
    els.customRefGroup.classList.remove("hidden");
    els.refUrl.value = b.dataset.boardRef;
    state.refFile = null;
  } else return;
  runAnalysis();
});
function handleHarvestedTelemetry(side, frames) {
  if (!state.playerReplay || !state.refReplay) return;
  const target = side === "player" ? state.playerReplay : state.refReplay;
  if (target.hasFrameTelemetry) return;
  target.frames = frames;
  target.hasFrameTelemetry = true;
  presentResults(state.playerReplay, state.refReplay, true);
}
function presentResults(playerReplay, refReplay, keepView = false) {
  const resume = keepView && state.analysis ? { t: state.currentTime, playing: state.isPlaying, moved: state.practice?.active || Math.abs(state.currentTime - (state.autoFocusTime ?? 0)) > 0.01 } : null;
  state.playerReplay = playerReplay;
  state.refReplay = refReplay;
  state.analysis = analyzeSurfRun(playerReplay, refReplay, { refLabel: state.refLabel || refLabelFor("custom") });
  state.mistakes = state.analysis.critiques.filter((c) => c.severity !== "clean" && !c.small);
  state.activeMistakeIdx = -1;
  state.shownMistakeId = null;
  if (!resume?.moved) {
    state.currentTime = 0;
    setPlaying(false);
  }
  const { meta, grades, stageComparisons, coaching, notices } = state.analysis;
  els.compatNotice.innerHTML = notices.map((n) => `<li>${escapeHtml(n)}</li>`).join("");
  els.compatNotice.classList.toggle("hidden", !notices.length);
  els.results.classList.remove("hidden");
  els.runHeaderMap.textContent = meta.mapName;
  els.runHeaderMeta.textContent = `${meta.playerName} vs ${meta.referenceName} • ${meta.tickrate} tick${meta.hasFrameTelemetry ? " • Full 3D Ghost Telemetry" : " • Split Telemetry"}`;
  els.overallGrade.textContent = grades.overallGrade;
  els.overallGrade.className = `grade-badge grade-${grades.overallGrade.replace("+", "plus").toLowerCase()}`;
  els.overallScore.textContent = `${grades.overallScore} / 100`;
  els.statPlayerTime.textContent = formatTime(meta.playerTime);
  els.statRefTime.textContent = formatTime(meta.referenceTime);
  els.statDelta.textContent = formatDelta(meta.timeDelta);
  els.statDelta.className = `stat-value mono ${meta.timeDelta <= 0 ? "good" : "bad"}`;
  els.statPace.textContent = `${meta.pacePercent.toFixed(1)}%`;
  const pillars = [{ label: "Speed & Carry", data: grades.speed }, { label: "Smoothness", data: grades.smoothness }, { label: "Angles & Sync", data: grades.angles }, { label: "Route Efficiency", data: grades.route }];
  els.pillarGrid.innerHTML = pillars.map((p) => `
      <div class="pillar-card">
        <div class="pillar-top">
          <span class="pillar-label">${p.label}</span>
          <span class="pillar-grade">${p.data.grade}</span>
        </div>
        <div class="pillar-bar"><div class="pillar-fill" style="width:${p.data.score}%"></div></div>
        <div class="pillar-score">${p.data.score} / 100</div>
      </div>`).join("");
  const sbsInfo = syncBridge.load(playerReplay, refReplay);
  if (!keepView) {
    state.sharePath = null;
    state.practice?.controls.remove();
    state.practice?.band.remove();
    state.practice = practiceControls({ total: playerReplay.runTime, clock: formatTime, time: () => state.currentTime, buttonClass: "btn secondary small-btn", onChange: practiceChanged });
    const scrubber = els.timeScrubber.parentElement;
    scrubber.before(state.practice.controls);
    scrubber.append(state.practice.band);
    syncBridge.setLoop(null, null);
    showSyncMode();
  }
  ghostViewer.setData(playerReplay, refReplay, state.analysis);
  document.getElementById("ghost-ref-legend").textContent = `${capFirst(refLabel().short)} ghost`;
  const has3D = ghostViewer.has3D();
  els.ghostModeBadge.textContent = has3D ? "Full 3D Ghost Route" : "Split-Pace Ghost Track";
  els.ghostModeBadge.classList.toggle("split-mode", !has3D);
  els.ghostHint.textContent = has3D ? "Drag to orbit 3D route • Scroll to zoom • Click any red pin to jump to that mistake" : "Click anywhere on the track or any red pin to jump to that stage mistake";
  if (!keepView) {
    setViewMode(sbsInfo.hasAnyPage ? "sidebyside" : "ghost");
  } else {
    els.cameraModeGroup.classList.toggle("hidden", state.viewMode === "sidebyside" || !has3D);
  }
  els.timeScrubber.max = String(Math.max(1, playerReplay.runTime));
  els.timeScrubber.value = "0";
  renderScrubberPins();
  updateMistakeCounter();
  renderCoachingList(els.fasterList, coaching.faster);
  renderCoachingList(els.smootherList, coaching.smoother);
  renderCoachingList(els.routeList, coaching.route);
  const speedHead = document.getElementById("stage-speed-head");
  if (speedHead) speedHead.textContent = stageComparisons.some((s) => s.speedWord === "top speed") ? "Top Speed" : "Avg Speed";
  els.stageTableBody.innerHTML = stageComparisons.map((s) => `
      <tr data-time="${s.playerStart}">
        <td><strong>${escapeHtml(s.label)}</strong> <button class="seg-btn practice-stage" type="button" title="Loop this stage" data-end="${s.playerEnd}">Loop</button></td>
        <td class="mono">${formatTime(s.playerDuration)}</td>
        <td class="mono">${formatTime(s.refDuration)}</td>
        <td class="mono ${s.splitDelta <= 5e-3 ? "good" : s.splitDelta >= BIG_LOSS ? "bad" : "warn"}">${formatDelta(s.splitDelta)}</td>
        <td class="mono">${Math.round(s.playerAvgSpeed).toLocaleString("en-US")} u/s <span class="muted">(${signedInt(s.avgSpeedDelta)})</span>${s.speedWord === "avg speed" && s.playerMaxSpeed > 0 ? `<span class="route-off muted small">top ${Math.round(s.playerMaxSpeed).toLocaleString("en-US")} (${signedInt(s.maxSpeedDelta)})</span>` : ""}</td>
        <td class="mono">${s.playerStrafes == null ? '<span class="muted">—</span>' : `${s.playerStrafes} <span class="muted">(${s.strafeDelta >= 0 ? "+" : ""}${s.strafeDelta})</span>`}</td>
        <td class="mono">${routeCell(s)}</td>
        <td><span class="mini-grade">${s.grade}</span></td>
      </tr>`).join("");
  els.stageTableBody.querySelectorAll("tr").forEach((tr) => {
    tr.addEventListener("click", (e) => {
      const practice = e.target.closest(".practice-stage");
      if (practice) {
        state.practice.set(Number(tr.dataset.time), Number(practice.dataset.end));
        scrollToViewer();
        return;
      }
      const at = e.target.closest("[data-seek]");
      setPlaying(false);
      seekTo(parseFloat(at ? at.dataset.seek : tr.dataset.time), true);
      scrollToViewer();
    });
  });
  renderCritiqueList();
  renderTopFixes();
  if (resume?.moved) {
    els.timeScrubber.value = String(state.currentTime);
    seekTo(state.currentTime, false);
    const t = state.currentTime;
    const near = state.mistakes.find((m) => t >= m.time - 0.25 && t <= Math.max(m.endTime ?? m.time, m.time + 1.5));
    if (near) showMistake(near);
    else els.activeCallout.classList.add("hidden");
  } else if (state.mistakes.length > 0) {
    const worst = [...state.mistakes].sort((a, b) => b.impactSeconds - a.impactSeconds)[0];
    focusCritique(worst, false);
    state.autoFocusTime = state.currentTime;
  } else {
    els.activeCallout.classList.add("hidden");
    seekTo(0, false);
    state.autoFocusTime = 0;
  }
}
const signedInt = (v) => {
  const r = Math.round(v);
  return r === 0 ? "0" : `${r > 0 ? "+" : "−"}${Math.abs(r).toLocaleString("en-US")}`;
};
function routeCell(s) {
  if (s.pathDelta != null) {
    const d = Math.round(s.pathDelta);
    const len = Math.abs(d) < 1 ? "same length" : `${d > 0 ? "+" : "−"}${Math.abs(d).toLocaleString("en-US")} u ${d > 0 ? "longer" : "shorter"}`;
    const off = s.offLineAvg == null ? "" : `<span class="route-off muted small">~${Math.round(s.offLineAvg).toLocaleString("en-US")} u off line${s.offLineMax > 40 ? ` · <button type="button" class="route-worst" data-seek="${s.offLineMaxAt}" title="the furthest from the reference's line (${Math.round(s.offLineMax)} u): click to watch it">max ${Math.round(s.offLineMax).toLocaleString("en-US")} u @ ${formatTime(s.offLineMaxAt)}</button>` : ""}</span>`;
    return `<span class="route-len">${len}</span>${off}`;
  }
  if (s.playerDist > 0 && s.refDist > 0) {
    return `${s.distDelta >= 0 ? "+" : "−"}${Math.abs(Math.round(s.distDelta)).toLocaleString("en-US")} u`;
  }
  return `<span class="muted" title="needs both runs' movement">—</span>`;
}
function renderScrubberPins() {
  const maxT = Math.max(1, state.playerReplay?.runTime || 1);
  els.scrubberPins.innerHTML = state.mistakes.map((m) => {
    const leftPct = Math.max(0, Math.min(100, m.time / maxT * 100));
    return `<button type="button" class="scrub-pin sev-${m.severity}" data-id="${m.id}" style="left:${leftPct}%" title="${formatTime(m.time)} — ${escapeHtml(m.title)}"></button>`;
  }).join("");
  els.scrubberPins.querySelectorAll(".scrub-pin").forEach((pin) => {
    pin.addEventListener("click", () => {
      const id = Number(pin.dataset.id);
      const found = state.analysis.critiques.find((c) => c.id === id);
      if (found) focusCritique(found, true);
    });
  });
}
function stepMistake(dir) {
  if (!state.mistakes.length) return;
  let nextIdx = state.activeMistakeIdx + dir;
  if (nextIdx >= state.mistakes.length) nextIdx = 0;
  if (nextIdx < 0) nextIdx = state.mistakes.length - 1;
  focusCritique(state.mistakes[nextIdx], true);
}
function showMistake(critique) {
  state.activeMistakeIdx = state.mistakes.findIndex((m) => m.id === critique.id);
  state.shownMistakeId = critique.id;
  updateMistakeCounter();
  showActiveCallout(critique);
  els.scrubberPins.querySelectorAll(".scrub-pin").forEach((p) => p.classList.toggle("active", Number(p.dataset.id) === critique.id));
  els.critiqueList.querySelectorAll(".critique-item").forEach((el) => el.classList.toggle("active-mistake", Number(el.dataset.id) === critique.id));
}
function followMistake(t) {
  const inMoment = (m) => t >= m.time - 0.25 && t <= Math.max(m.endTime ?? m.time, m.time + 1.5);
  const moment = state.mistakes.filter((m) => m.kind === "moment" && inMoment(m)).sort((a, b) => b.time - a.time)[0];
  const found = moment || state.mistakes.find((m) => m.kind !== "moment" && t >= m.time && t < (m.endTime ?? m.time));
  if (found && found.id !== state.shownMistakeId) showMistake(found);
}
function focusCritique(critique, shouldScroll = false) {
  setPlaying(false);
  showMistake(critique);
  seekTo(critique.time, true, critique.id);
  if (shouldScroll) {
    els.activeCallout.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "nearest" });
  }
}
function playClip(c) {
  if (state.practice?.active) state.practice.set(null, null);
  focusCritique(c, false);
  scrollToViewer();
  const run = state.playerReplay.runTime;
  const end = Math.min(run, Math.max(c.endTime ?? c.time + 1.5, c.time + 1.5) + 0.5);
  seekTo(Math.max(0, c.time - 1), true, c.id);
  setPlaying(true);
  state.stopAt = end;
  state.clipId = c.id;
}
function showActiveCallout(c) {
  els.activeCallout.classList.remove("hidden", "sev-critical", "sev-moderate", "sev-minor", "sev-clean");
  els.activeCallout.classList.add(`sev-${c.severity}`);
  els.calloutTime.textContent = `You ${formatTime(c.time)}`;
  els.calloutRefTime.textContent = `${capFirst(refLabel().short)} ${formatTime(c.refTime ?? c.time)}`;
  els.calloutStage.textContent = c.stageLabel || "Run";
  els.calloutImpact.textContent = impactText(c);
  els.calloutImpact.title = impactTitle(c);
  els.calloutDirection.textContent = c.directionHint || `Compare against ${refLabel().the}`;
  els.calloutTitle.textContent = c.title;
  const clean = c.severity === "clean";
  const whatLabel = document.getElementById("callout-what-label");
  whatLabel.textContent = clean ? "what went right" : "what went wrong";
  whatLabel.className = `col-label ${clean ? "good-label" : "bad-label"}`;
  document.getElementById("callout-fix-label").textContent = clean ? "keep doing" : "where to go / how to fix";
  els.calloutWhat.innerHTML = richText(c.whatHappened || c.detail);
  els.calloutFix.innerHTML = richText(c.howToFix || `Follow ${refLabel().the}'s line through this section.`);
}
function impactText(c) {
  if (c.severity === "clean") return `${Math.abs(c.impactSeconds).toFixed(2)}s faster`;
  if (!(c.impactSeconds > 5e-3)) return "no time lost";
  return `${c.estimated ? "≈" : ""}+${c.impactSeconds.toFixed(2)}s lost`;
}
function impactTitle(c) {
  const L = refLabel();
  if (c.kind !== "moment") {
    return c.estimated ? "an estimate: the extra path at your pace" : `measured: your split for this part against ${L.the}'s`;
  }
  return c.estimated ? `an estimate: this spot couldn't be matched to the same spot of ${L.the}'s run` : `measured: how much further behind ${L.the} you were at the same spot just after it than just before`;
}
function updateMistakeCounter() {
  const total = state.mistakes.length;
  const cur = state.activeMistakeIdx >= 0 ? state.activeMistakeIdx + 1 : 0;
  els.mistakeCounter.textContent = `${cur} / ${total}`;
}
const REPORT_WAIT_MS = 4e3;
const RACE_DRIFT = 0.15;
const clampRun = (t) => Math.max(0, Math.min(state.playerReplay?.runTime || 0, t));
const followsPlayer = () => syncBridge.has("player");
const refSlaved = () => state.syncMode === "spot" || state.practice?.active;
function showSyncMode() {
  const mode = refSlaved() ? "spot" : "race";
  for (const b of els.syncModeGroup.querySelectorAll("button")) {
    b.classList.toggle("active", b.dataset.sync === mode);
    b.disabled = b.dataset.sync === "race" && !!state.practice?.active;
    b.title = b.disabled ? "Clear the loop to race by clock time" : "";
  }
  ghostViewer.setSyncMode(mode);
}
function practiceChanged(loop) {
  showSyncMode();
  syncBridge.setLoop(loop.active ? loop.a : null, loop.active ? loop.b : null);
  if (state.sharePath) {
    const link = withLoop(state.sharePath, loop);
    if (IS_EMBED) postAddressToParent(link);
    else history.replaceState(history.state, "", link);
  }
  if (loop.active) {
    seekTo(loop.a, true);
    setPlaying(true);
  } else {
    seekTo(state.currentTime, true);
    if (state.isPlaying) syncBridge.setSidePlaying("reference", !refSlaved());
  }
}
function setPlaying(playing, opts = {}) {
  if (playing && !state.playerReplay) return;
  state.isPlaying = playing;
  state.stopAt = null;
  state.clipId = null;
  state.waiting = false;
  if (state.rafId) {
    cancelAnimationFrame(state.rafId);
    state.rafId = null;
  }
  if (playing && state.practice?.active) {
    if (state.currentTime < state.practice.a || state.currentTime >= state.practice.b) seekTo(state.practice.a, true);
  } else if (playing && state.currentTime >= state.playerReplay.runTime - 0.05) seekTo(0, true);
  if (opts.from !== "player") syncBridge.setSidePlaying("player", playing);
  if (opts.from !== "reference") syncBridge.setSidePlaying("reference", playing && !refSlaved());
  if (playing && refSlaved() && opts.from === "reference") syncBridge.setSidePlaying("reference", false);
  if (playing) {
    state.playStartedAt = performance.now();
    state.lastTickMs = state.playStartedAt;
    state.rafId = requestAnimationFrame(playbackLoop);
  }
  updatePlayButton();
}
function updatePlayButton() {
  const label = !state.isPlaying ? "▶ Play" : state.waiting ? "⏳ Loading…" : "⏸ Pause";
  if (els.playBtn.textContent !== label) els.playBtn.textContent = label;
  els.playBtn.title = state.waiting ? "waiting for the replay to finish loading the map" : "";
}
function playbackLoop(now) {
  if (!state.isPlaying || !state.playerReplay) return;
  const run = state.playerReplay.runTime;
  const realDt = Math.max(0, (now - state.lastTickMs) / 1e3);
  state.lastTickMs = now;
  let nextT = state.currentTime;
  let waiting = false;
  if (followsPlayer()) {
    const r = syncBridge.report("player");
    if (r && r.ready) {
      nextT = clampRun(r.playing ? r.t + Math.min(1, Math.max(0, now - r.at) / 1e3) * state.playbackRate : r.t);
    } else if (r || now - Math.max(state.playStartedAt, syncBridge.sentAt.player) < REPORT_WAIT_MS) {
      waiting = r ? !r.ready : now - Math.max(state.playStartedAt, syncBridge.sentAt.player) > 300;
    } else {
      nextT = state.currentTime + Math.min(0.25, realDt) * state.playbackRate;
    }
  } else {
    nextT = state.currentTime + Math.min(0.25, realDt) * state.playbackRate;
  }
  if (waiting !== state.waiting) {
    state.waiting = waiting;
    updatePlayButton();
  }
  if (state.practice?.active && !waiting) nextT = state.practice.wrap(nextT);
  const stop = state.stopAt ?? (state.practice?.active ? Infinity : run);
  if (nextT >= stop - 1e-3) {
    setPlaying(false);
    seekTo(stop, true);
    return;
  }
  if (nextT !== state.currentTime) seekTo(nextT, { player: false, ref: refSlaved() });
  if (!refSlaved()) {
    const rr = syncBridge.report("reference");
    const want = Math.min(state.refReplay.runTime, state.currentTime);
    if (rr && rr.ready && rr.playing && Math.abs(rr.t - want) > RACE_DRIFT) syncBridge.seekSide("reference", want);
  }
  state.rafId = requestAnimationFrame(playbackLoop);
}
function handleReplayReport(side, r) {
  if (!state.playerReplay || !state.refReplay || !state.analysis || !r.ready) return;
  if (side === "player") {
    const t = clampRun(r.t);
    if (state.isPlaying) {
      if (!r.playing) {
        setPlaying(false, { from: "player" });
        seekTo(t, { player: false, ref: true });
      }
    } else if (r.playing) {
      seekTo(t, { player: false, ref: true });
      setPlaying(true, { from: "player" });
    } else if (Math.abs(t - state.currentTime) > 0.02) {
      seekTo(t, { player: false, ref: true });
    }
  } else if (!refSlaved()) {
    if (!state.isPlaying && r.playing) setPlaying(true, { from: "reference" });
    else if (state.isPlaying && !r.playing && r.t < state.refReplay.runTime - 0.05 && state.currentTime < state.refReplay.runTime - 0.05) {
      setPlaying(false, { from: "reference" });
    }
  } else if (!state.isPlaying && r.playing) {
    setPlaying(true, { from: "reference" });
  }
}
function refTimeFor(t) {
  return refSlaved() ? mapPlayerTimeToRefTime(t, state.analysis, state.playerReplay, state.refReplay) : Math.min(state.refReplay.runTime, t);
}
function updateGuidance(t) {
  const L = refLabel();
  if (!ghostViewer.has3D()) {
    const nearMistake = state.mistakes.find((m) => t >= m.time && t <= (m.endTime || m.time + 1.5));
    els.hudGuidance.textContent = nearMistake ? `${nearMistake.stageLabel}: ${nearMistake.directionHint}` : "Use Next Mistake ▶ to step through your biggest time losses";
    return;
  }
  const spot = spotAt(state.analysis, t);
  const spotT = spot ? spot.t : mapPlayerTimeToRefTime(t, state.analysis, state.playerReplay, state.refReplay);
  const pf = sampleFrameAtTime(state.playerReplay.frames, t, state.playerReplay.tickInterval);
  const rf = sampleFrameAtTime(state.refReplay.frames, spotT, state.refReplay.tickInterval);
  const dist = Math.round(Math.hypot(rf.x - pf.x, rf.y - pf.y, rf.z - pf.z));
  const dz = Math.round(pf.z - rf.z);
  let text;
  if (spot && !spot.reliable && dist > 400) {
    text = `${capFirst(L.the)} takes a different line here (${dist.toLocaleString("en-US")} u away): watch its replay`;
  } else if (dist > 35) {
    const height = Math.abs(dz) > 20 ? `you're ${Math.abs(dz).toLocaleString("en-US")} u ${dz > 0 ? "higher" : "lower"}` : "same height";
    text = `${dist.toLocaleString("en-US")} u off ${L.the}'s line (${height})${state.viewMode === "sidebyside" ? "" : " — follow the yellow arrow"}`;
  } else {
    text = `Right on ${L.the}'s line`;
  }
  setText(els.hudGuidance, text);
}
function setText(node, text) {
  const only = node.firstChild;
  if (text && only && only === node.lastChild && only.nodeType === 3) {
    if (only.data !== text) only.data = text;
  } else if (node.textContent !== text) node.textContent = text;
}
function setClass(node, cls) {
  if (node.className !== cls) node.className = cls;
}
function seekTo(playerTime, push = false, explicitCritiqueId = null) {
  if (!state.playerReplay || !state.refReplay || !state.analysis) return;
  const t = clampRun(playerTime);
  state.currentTime = t;
  const refT = refTimeFor(t);
  els.timeScrubber.value = String(t);
  setText(els.hudPlayerTime, formatTime(t));
  setText(els.hudRefTime, formatTime(refT));
  setText(els.sbsPlayerTs, formatTime(t));
  setText(els.sbsRefTs, formatTime(refT));
  const pSample = sampleReplayStatsAtTime(state.playerReplay, t);
  const rSample = sampleReplayStatsAtTime(state.refReplay, refT);
  const spdDiff = Math.round(pSample.speed - rSample.speed);
  const n = (v) => Math.round(v).toLocaleString("en-US");
  setText(els.hudSpeed, `${n(pSample.speed)} vs ${n(rSample.speed)} u/s (${signedInt(spdDiff)})`);
  setClass(els.hudSpeed, `mono ${spdDiff >= -15 ? "good" : spdDiff < -80 ? "bad" : "warn"}`);
  const spotRefT = refSlaved() ? refT : mapPlayerTimeToRefTime(t, state.analysis, state.playerReplay, state.refReplay);
  const timeGap = t - spotRefT;
  setText(els.hudDelta, `${formatDelta(timeGap)} (at same spot)`);
  setClass(els.hudDelta, `mono ${timeGap <= 0.02 ? "good" : "bad"}`);
  if (state.isPlaying && state.clipId == null && explicitCritiqueId === null) followMistake(t);
  const activeId = explicitCritiqueId !== null ? explicitCritiqueId : state.activeMistakeIdx >= 0 ? state.mistakes[state.activeMistakeIdx]?.id : null;
  updateGuidance(t);
  ghostViewer.setTime(t, refT, activeId);
  renderCharts();
  const pushPlayer = push === true || Boolean(push && push.player);
  const pushRef = push === true || Boolean(push && push.ref);
  if (pushPlayer || pushRef) syncBridge.seek(t, refT, { player: pushPlayer, ref: pushRef });
}
function renderCoachingList(container, items) {
  container.innerHTML = items.map((item) => `
      <li class="coach-item">
        <div class="coach-head">
          ${item.time > 0 ? `<button class="ts-pill" data-ts="${item.time}">${formatTime(item.time)}</button>` : ""}
          <strong>${escapeHtml(item.headline)}</strong>
        </div>
        ${richText(item.body)}
      </li>`).join("");
  container.querySelectorAll(".ts-pill").forEach((btn) => {
    btn.addEventListener("click", () => {
      setPlaying(false);
      seekTo(parseFloat(btn.dataset.ts), true);
      scrollToViewer();
    });
  });
}
function splitTop(text, sep) {
  const out = [];
  let depth = 0, from = 0;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (ch === "(") depth++;
    else if (ch === ")") depth = Math.max(0, depth - 1);
    else if (!depth && text.startsWith(sep, i)) {
      out.push(text.slice(from, i));
      from = i + sep.length;
      i += sep.length - 1;
    }
  }
  out.push(text.slice(from));
  return out.map((x) => x.trim()).filter(Boolean);
}
const RICH_LEAD = 70;
const listOf = (parts) => `<ul class="rich-list">${parts.map((x) => `<li>${escapeHtml(x.replace(/\.$/, ""))}</li>`).join("")}</ul>`;
function richText(text) {
  text = String(text || "").trim();
  const fix = text.match(/^To fix it:\s*([\s\S]*?)(\s*Compare your run [^;]*)?$/);
  if (fix) {
    const steps = splitTop(fix[1], "; ").flatMap((x) => x.length > 60 ? x.split(/(?<=\.)\s+(?=On the way\b)/) : [x]);
    if (steps.length >= 2) return `<div class="rich"><p class="rich-lead">To fix it:</p>${listOf(steps)}${fix[2] ? `<p>${escapeHtml(fix[2].trim())}</p>` : ""}</div>`;
  }
  const sentences = text.split(/(?<=[.!?)])\s+(?=[A-Z"])/);
  const html = [];
  for (const sentence of sentences) {
    const [lead, ...rest] = splitTop(sentence, ": ");
    const parts = rest.length && lead.length <= RICH_LEAD ? splitTop(rest.join(": "), "; ") : [];
    if (parts.length >= 2) {
      html.push(`<p class="rich-lead">${escapeHtml(lead)}:</p><ul class="rich-list">${parts.map((x) => `<li>${escapeHtml(x.replace(/\.$/, ""))}</li>`).join("")}</ul>`);
    } else {
      const pieces = splitTop(sentence, "; ");
      html.push(pieces.length >= 3 ? `<ul class="rich-list">${pieces.map((x) => `<li>${escapeHtml(x.replace(/\.$/, ""))}</li>`).join("")}</ul>` : `<p>${escapeHtml(sentence)}</p>`);
    }
  }
  return `<div class="rich">${html.join("")}</div>`;
}
const TOP_FIXES = 3;
function renderTopFixes() {
  const box = document.getElementById("top-fixes");
  const list = document.getElementById("top-fixes-list");
  const parts = /* @__PURE__ */ new Set();
  const top = [];
  for (const c of [...state.mistakes].filter((x) => x.impactSeconds > 5e-3).sort((a, b) => b.impactSeconds - a.impactSeconds)) {
    const part = c.stageLabel || "Run";
    if (parts.has(part)) continue;
    parts.add(part);
    top.push(c);
    if (top.length === TOP_FIXES) break;
  }
  box.classList.toggle("hidden", !top.length);
  if (!top.length) return;
  const sum = top.reduce((a, c) => a + c.impactSeconds, 0);
  const behind = state.analysis.meta.timeDelta;
  const approx = top.some((c) => c.estimated) ? "about " : "";
  const total = behind <= 5e-3 ? "" : sum <= behind + 5e-3 ? `: together ${approx}${sum.toFixed(2)}s of the ${behind.toFixed(2)}s you finished behind ${refLabel().the}` : `: together ${approx}${sum.toFixed(2)}s (you made some of it back elsewhere and finished ${behind.toFixed(2)}s behind ${refLabel().the})`;
  document.getElementById("top-fixes-note").textContent = `the ${top.length === 1 ? "one" : top.length} that cost the most${total}. click one to watch it`;
  list.innerHTML = top.map((c) => {
    const fix = oneLineFix(c);
    const where = c.stageLabel && !String(c.title).toLowerCase().startsWith(c.stageLabel.toLowerCase()) ? c.stageLabel : "";
    return `
      <li class="top-fix sev-${c.severity}" data-id="${c.id}" tabindex="0" role="button">
        <span class="ts-pill">${formatTime(c.time)}</span>
        <span class="top-fix-body">
          <strong>${escapeHtml(c.title)}</strong>
          <span class="muted small">${escapeHtml(where)}${where && fix ? " · " : ""}${fix ? `fix: ${escapeHtml(fix)}` : ""}</span>
        </span>
        <span class="impact-tag">${impactText(c)}</span>
      </li>`;
  }).join("");
  list.querySelectorAll(".top-fix").forEach((li) => {
    const go = () => {
      const found = state.analysis.critiques.find((c) => c.id === Number(li.dataset.id));
      if (!found) return;
      focusCritique(found, false);
      scrollToViewer();
    };
    li.addEventListener("click", go);
    li.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        go();
      }
    });
  });
}
function oneLineFix(c) {
  const hint = (c.directionHint || "").trim();
  if (hint && !/^(watch|compare)\b/i.test(hint) && hint.toLowerCase() !== "line") return hint;
  const how = String(c.howToFix || "").replace(/^to fix it:\s*/i, "").replace(/^at \d+:\d\d\.\d\d:\s*/, "");
  const parts = splitTop(splitTop(how, "; ")[0] || "", ": ");
  let when = null;
  while (parts.length > 1 && /^(?:at \d|the speed went|from \d)/i.test(parts[0])) {
    when = parts[0].match(/\d+:\d\d\.\d\d/)?.[0] || when;
    parts.shift();
  }
  const short = parts.join(": ").split(/(?<=\.)\s/)[0].replace(/\bfrom there\b/, when ? `from ${when}` : "from there");
  return short.length > 110 ? `${short.slice(0, 107).replace(/\s+\S*$/, "")}…` : short;
}
function renderCritiqueList() {
  if (!state.analysis) return;
  const smallOnes = state.analysis.critiques.filter((c) => c.small);
  const smallChip = els.critiqueFilters.querySelector('[data-filter="small"]');
  smallChip.textContent = `Small (${smallOnes.length})`;
  smallChip.classList.toggle("hidden", !smallOnes.length);
  if (state.activeFilter === "small" && !smallOnes.length) {
    state.activeFilter = "all";
    els.critiqueFilters.querySelectorAll("button").forEach((b) => b.classList.toggle("active", b.dataset.filter === "all"));
  }
  const filtered = state.activeFilter === "small" ? smallOnes : state.analysis.critiques.filter((c) => {
    if (c.small) return false;
    if (state.activeFilter === "all") return true;
    if (state.activeFilter === "critical") return c.severity === "critical" || c.impactSeconds >= 0.35;
    return c.category === state.activeFilter;
  });
  const smallNote = smallOnes.length && state.activeFilter !== "small" ? `<div class="small-note muted small">${smallOnes.length} small one${smallOnes.length === 1 ? "" : "s"} (under ${SMALL_MISTAKE.toFixed(2)}s each) ${smallOnes.length === 1 ? "is" : "are"} left out here and on the timeline: <button type="button" class="link-btn" data-show-small>show ${smallOnes.length === 1 ? "it" : "them"}</button></div>` : "";
  if (!filtered.length) {
    els.critiqueList.innerHTML = `<div class="empty-msg">No timestamps flagged in this filter.</div>${smallNote}`;
    wireSmallNote();
    return;
  }
  els.critiqueList.innerHTML = filtered.map((c) => `
      <div class="critique-item sev-${c.severity}" data-id="${c.id}">
        <div class="critique-left">
          <span class="ts-pill">${formatTime(c.time)}</span>
          <span class="cat-tag">${escapeHtml(c.stageLabel || c.category)}</span>
          <button type="button" class="jump-btn">Show Me →</button>
          <button type="button" class="jump-btn play-clip">▶ Play clip</button>
        </div>
        <div class="critique-body">
          <div class="critique-title">
            <strong>${escapeHtml(c.title)}</strong>
            ${c.severity === "clean" ? `<span class="good small mono">Faster than ${escapeHtml(refLabel().short)}</span>` : c.impactSeconds > 5e-3 ? `<span class="impact-tag" title="${escapeHtml(impactTitle(c))}">${impactText(c)}</span>` : `<span class="muted small mono" title="${escapeHtml(impactTitle(c))}">no time lost</span>`}
          </div>
          <div class="critique-two-col">
            <div class="critique-subbox">
              <span class="sub-label ${c.severity === "clean" ? "good-label" : "bad-label"}">${c.severity === "clean" ? "What Went Right" : "What Went Wrong"}</span>
              ${richText(c.whatHappened || c.detail)}
            </div>
            <div class="critique-subbox">
              <span class="sub-label good-label">${c.severity === "clean" ? "Keep Doing" : "How to Fix"} (${escapeHtml(c.directionHint || "Line")})</span>
              ${richText(c.howToFix || `Compare directly against ${refLabel().the}.`)}
            </div>
          </div>
        </div>
      </div>`).join("") + smallNote;
  els.critiqueList.querySelectorAll(".critique-item").forEach((el) => {
    el.querySelector(".play-clip").addEventListener("click", (e) => {
      e.stopPropagation();
      const found = state.analysis.critiques.find((c) => c.id === Number(el.dataset.id));
      if (found) playClip(found);
    });
    el.addEventListener("click", () => {
      const id = Number(el.dataset.id);
      const found = state.analysis.critiques.find((c) => c.id === id);
      if (!found) return;
      focusCritique(found, false);
      scrollToViewer();
    });
  });
  wireSmallNote();
}
function setCritiqueFilter(filter) {
  state.activeFilter = filter;
  els.critiqueFilters.querySelectorAll("button").forEach((b) => b.classList.toggle("active", b.dataset.filter === filter));
  renderCritiqueList();
}
function wireSmallNote() {
  els.critiqueList.querySelector("[data-show-small]")?.addEventListener("click", () => setCritiqueFilter("small"));
}
function renderCharts() {
  const activeId = state.activeMistakeIdx >= 0 ? state.mistakes[state.activeMistakeIdx]?.id : null;
  renderSpeedTimeline(els.speedCanvas, state.playerReplay, state.refReplay, state.analysis, state.currentTime, activeId, state.practice);
  renderRouteOrDeltaChart(els.secondaryCanvas, state.playerReplay, state.refReplay, state.analysis);
  setText(els.secondaryTitle, `Stage Time Delta vs ${capFirst(refLabel().short)}`);
}
function loadDemoComparison() {
  const runs = makeDemoRuns();
  const sampleRef = parseReplay(runs.reference, "WR Demo");
  const samplePlayer = parseReplay(runs.player, "Player Demo");
  for (const r of [samplePlayer, sampleRef]) {
    r.hasFrameTelemetry = true;
    r.embedUnavailableReason = "The 3D demo is two made-up runs, so there are no replay pages to show here.";
  }
  state.refLabel = refLabelFor("wr");
  presentResults(samplePlayer, sampleRef);
  setStatus("Loaded the 3D demo (two made-up runs on a made-up map). Drag the 3D Ghost Route, hit Play, or click Next Mistake ▶ to see where to go.", "info");
}
function escapeHtml(str) {
  return String(str ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}
init();
