import { build, parseCatalog, parseName, MIRROR, Problem } from "./engine.js";
const RELAY = "";
let relay = true;
const via = (path, here) => RELAY && relay ? [RELAY + path, here] : here;
const el = (id) => document.getElementById(id);
const input = el("url");
const form = el("search");
const mb = (bytes) => (bytes / 1e6).toFixed(1) + " MB";
let active = null;
let current = null;
const track = (kind, map) => {
  const link = /^surf_[\w-]{1,75}$/.test(map) ? "https://ksf.surf/maps/" + map : "";
  if (window.trackEvent) window.trackEvent(kind, map, false, link);
  else (window.trackQueue ||= []).push([kind, map, false, link]);
};
const mapOf = (value) => {
  try {
    return parseName(value);
  } catch {
    return value.slice(0, 80);
  }
};
let catalogP = null;
const catalog = () => catalogP ||= (async () => {
  const fallback = async () => parseCatalog(await (await fetch("/port/ksf.csv")).text());
  try {
    const res = await fetch(`${MIRROR}/maps_ksfthings.html.csv`, { signal: AbortSignal.timeout(15e3), credentials: "omit", referrerPolicy: "no-referrer" });
    if (!res.ok) throw new Error();
    const fresh = parseCatalog(await res.text());
    return fresh.size >= 400 ? fresh : fallback();
  } catch {
    return fallback();
  }
})().catch((err) => {
  catalogP = null;
  throw err instanceof Problem ? err : new Problem("source", "Couldn’t read the KSF map index. Try again in a moment.");
});
let proofsP = null;
const proofs = () => proofsP ||= fetch("/port/geometry.json").then((r) => r.ok ? r.json() : {}).catch(() => ({}));
let zonesP = null;
const zoneSets = async (name) => {
  zonesP ||= fetch("/port/zones.json").then((r) => r.ok ? r.json() : {}).catch(() => ({}));
  return (await zonesP)[name] || null;
};
let worker = null, jobs = 0;
const waiting = /* @__PURE__ */ new Map();
function ksfMap(bz, size, hash, onProgress) {
  if (!worker) {
    worker = new Worker("/port/worker.js", { type: "module" });
    worker.onmessage = ({ data }) => {
      const job = waiting.get(data.id);
      if (data.done !== void 0) return job?.onProgress?.(data.done);
      waiting.delete(data.id);
      if (data.bsp) job?.resolve(new Uint8Array(data.bsp));
      else job?.reject(new Problem(data.code, data.message));
    };
    worker.onerror = () => {
      for (const job of waiting.values()) job.reject(new Problem("integrity", "The KSF mirror file couldn’t be read."));
      waiting.clear();
      worker = null;
    };
  }
  const id = ++jobs;
  return new Promise((resolve, reject) => {
    waiting.set(id, { resolve, reject, onProgress });
    const own = bz.byteOffset === 0 && bz.byteLength === bz.buffer.byteLength ? bz.buffer : bz.slice().buffer;
    worker.postMessage({ id, bz: own, size, hash }, [own]);
  });
}
function show(mode) {
  for (const id of ["progress", "problem", "result"]) el(id).hidden = id !== mode;
  el("examples").hidden = mode === "progress" || mode === "result";
  el("submit").disabled = mode === "progress";
  el("clear").hidden = !input.value;
  input.setAttribute("aria-invalid", String(mode === "problem" && el("issue").textContent === "Check the link"));
}
function reset() {
  active?.abort();
  active = null;
  if (current?.url) URL.revokeObjectURL(current.url);
  current = null;
  el("guideCommand").textContent = "map surf_pyzire";
  el("feedback").textContent = "";
  show("idle");
}
function error(message, code) {
  el("issue").textContent = { input: "Check the link", unknown: "Map not found", unsupported: "No matching port", mismatch: "Different map edition", integrity: "File verification failed" }[code] || "Couldn’t prepare this map";
  el("reason").textContent = message;
  show("problem");
}
function progress(message, written = 0, total = 0) {
  el("step").textContent = message;
  const meter = el("meter");
  if (total) {
    meter.max = total;
    meter.value = written;
  } else meter.removeAttribute("value");
  el("bytes").textContent = written ? mb(written) + (total ? " / " + mb(total) : "") : "";
  show("progress");
}
function textNode(tag, text) {
  const item = document.createElement(tag);
  item.textContent = text;
  return item;
}
function result(data, url) {
  current = { data, url };
  const ksf = data.kind === "ksf";
  el("shot").hidden = !data.image;
  if (data.image) el("shot").src = data.image;
  el("ready").textContent = !ksf ? "Map & zones verified" : !data.zoned ? "KSF map, verified (no zones)" : data.zonesFrom === "servers" ? "KSF map, zoned from shared server zones" : data.zonesFrom === "ksf" ? "KSF map, zoned from a KSF replay" : "KSF map, zoned from its own triggers";
  el("name").textContent = data.name;
  el("name").href = ksf ? "https://ksf.surf/maps/" + data.name : "https://dashboard.momentum-mod.org/maps/" + data.mapId;
  el("version").textContent = ksf ? "KSF" : "Version " + data.version;
  const match = ksf ? data.why === "different" ? "Momentum’s " + data.port + " is a different layout" : "Not on Momentum yet" : data.name === data.source ? "Same-name port" : "Layout matched to " + data.source;
  el("origin").textContent = [data.author, match].filter(Boolean).join(" · ");
  const tags = [data.tier && "Tier " + data.tier, !data.zoned ? "Not zoned" : data.segments > 1 ? data.segments + " stages" : "Linear", data.checkpoints ? data.checkpoints + (data.checkpoints === 1 ? " checkpoint" : " checkpoints") : "", data.bonuses ? data.bonuses + (data.bonuses === 1 ? " bonus" : " bonuses") : ""];
  el("stats").replaceChildren(...tags.filter(Boolean).map((t) => textNode("span", t)));
  el("note").hidden = !ksf;
  const count = (n, one, many) => n + " " + (n === 1 ? one : many);
  const L = data.zoned && data.layout;
  const diffs = !L ? [] : [!data.likeKsf && (L[0] ? "KSF runs it as one linear run; these zones split it into " + count(data.segments, "stage", "stages") : "KSF has " + count(L[1], "stage", "stages") + "; these zones have " + (data.segments > 1 ? data.segments : "none")), data.likeKsf && L[0] && data.checkpoints !== L[1] && "KSF has " + count(L[1], "checkpoint", "checkpoints") + "; these zones have " + (data.checkpoints || "none"), data.bonuses !== L[2] && "KSF has " + count(L[2], "bonus", "bonuses") + "; these zones have " + (data.bonuses || "none")].filter(Boolean);
  const split = diffs.length ? " " + diffs.join(". ") + "." : "";
  const boost = data.boosters ? " " + data.boosters + (data.boosters === 1 ? " booster got" : " boosters got") + " Momentum’s cooldown fix so they fire once per touch." : "";
  el("note").textContent = !ksf ? "" : (!data.zoned ? "No zones Surfport could check fit this map, so it comes without timer zones. You can still surf it, or add zones in game with Momentum’s zone editor (see the zoning guide)." : data.zonesFrom === "servers" ? "The timer zones come from zones surf servers and players share publicly, checked against this exact map file. They can differ a little from KSF’s own. Momentum’s own surf settings apply." : data.zonesFrom === "ksf" ? "Surfport estimated the timer zones from a top run on ksf.surf and fitted them to this map. Boundaries and split times can differ from KSF’s. Replay zones cover the main route only. Momentum’s own surf settings apply." : "The timer zones come from the triggers the mapper named in the map (see File details), not from KSF, so they can differ a little from KSF’s. Momentum’s own surf settings apply.") + split + boost;
  el("download").href = url;
  el("download").download = ksf ? `${data.name}-ksf.zip` : `${data.name}-momentum-v${data.version}.zip`;
  el("size").textContent = mb(data.bytes);
  el("assets").hidden = !data.games.length;
  el("assets").textContent = "Requires assets from " + data.games.join(" and ") + ".";
  el("command").textContent = el("guideCommand").textContent = "map " + data.name;
  const files = [textNode("code", "momentum/maps/" + data.name + ".bsp"), textNode("small", (data.boosters ? "KSF file SHA-1 (before the booster fix) " : "SHA-1 ") + data.bspHash)];
  if (data.zoned) files.push(textNode("code", "momentum/maps/zones/local/" + data.name + ".json"), textNode("small", "SHA-1 " + data.zoneHash));
  if (data.zonesFrom === "servers") files.push(textNode("small", "Zones from: " + (/^[\w.-]+\/[\w.-]+$/.test(data.zoneSource || "") ? "github.com/" + data.zoneSource : "zones surf servers share") + ", checked against this map"));
  else if (data.zonesFrom === "ksf") files.push(textNode("small", "Zones estimated from a top replay on ksf.surf and checked against this map"));
  else if (data.from?.length) files.push(textNode("small", "Zones from: " + data.from.join(", ")));
  el("files").replaceChildren(...files);
  document.querySelector("details").open = false;
  show("result");
}
form.addEventListener("submit", async (event) => {
  event.preventDefault();
  reset();
  const value = input.value.trim();
  if (!value) {
    error("Paste a KSF map link or enter a name like surf_beginner or beginner.", "input");
    input.focus();
    return;
  }
  const controller = new AbortController();
  active = controller;
  input.blur();
  progress("Looking up the map");
  try {
    const run = () => build(value, { urls: { map: (name) => via(`/api/maps/${name}`, `/port/api/maps/${name}`), zones: (id) => via(`/api/maps/${id}/zones`, `/port/api/maps/${id}/zones`), bsp: (uuid) => via(`/bsp/${uuid}.bsp`, `/port/bsp/${uuid}.bsp`) }, catalog, proofs, zoneSets, ksfMap, signal: controller.signal, report: (step, message, written, total) => active === controller && progress(message, written, total) });
    let made;
    try {
      relay = true;
      made = await run();
    } catch (err) {
      if (!(RELAY && err instanceof Problem && err.code === "integrity") || active !== controller) throw err;
      relay = false;
      made = await run();
    }
    const { parts, info } = made;
    if (active !== controller) return;
    const url = URL.createObjectURL(new Blob(parts, { type: "application/zip" }));
    result(info, url);
    track(info.kind === "ksf" ? info.zoned ? "ported ksf" : "ported ksf no zones" : "ported momentum", info.source);
    if (!el("guide").open) {
      el("download").focus({ preventScroll: true });
      if (el("download").getBoundingClientRect().bottom > innerHeight - 8) el("result").scrollIntoView({ block: "start" });
    }
  } catch (err) {
    if (active !== controller) return;
    const why = err instanceof Problem ? String(err.code || "") : err?.name === "RangeError" ? "memory" : "other";
    track("port failed " + (why.toLowerCase().replace(/[^a-z]/g, "").slice(0, 12) || "other"), mapOf(value));
    if (err instanceof Problem) error(err.message, err.code);
    else {
      console.error(err);
      error(err?.name === "RangeError" ? "This device ran out of memory for the map. Try on a computer." : "Couldn’t prepare this map. Check your connection and try again.");
    }
  }
});
input.addEventListener("input", reset);
el("clear").onclick = () => {
  input.value = "";
  reset();
  input.focus();
};
for (const button of document.querySelectorAll("[data-map]")) {
  button.onclick = () => {
    input.value = "https://ksf.surf/maps/" + button.dataset.map;
    form.requestSubmit();
    if (form.getBoundingClientRect().top < 0) form.scrollIntoView({ block: "start" });
  };
}
for (const image of document.images) {
  image.onerror = () => {
    image.hidden = true;
  };
  if (image.hasAttribute("src") && image.complete && !image.naturalWidth) image.hidden = true;
}
el("download").addEventListener("click", () => current && track("port saved", current.data.source));
el("copy").onclick = async () => {
  const text = el("command").textContent;
  if (current) track("port copied", current.data.source);
  try {
    await navigator.clipboard.writeText(text);
    el("feedback").textContent = "Console command copied.";
  } catch {
    const range = document.createRange();
    range.selectNodeContents(el("command"));
    const selection = getSelection();
    selection.removeAllRanges();
    selection.addRange(range);
    el("feedback").textContent = "Command selected. Use your device’s Copy action.";
  }
};
document.querySelector(".guide").onclick = () => el("guide").showModal();
el("close").onclick = () => el("guide").close();
el("guide").addEventListener("click", (e) => {
  if (e.target !== el("guide")) return;
  const r = el("guide").getBoundingClientRect();
  if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) el("guide").close();
});
reset();
const linked = location.pathname.match(/^\/maps\/(surf_[\w-]{1,75})\/?$/i)?.[1] || new URLSearchParams(location.search).get("map");
if (linked) {
  input.value = linked.startsWith("surf_") ? "https://ksf.surf/maps/" + linked : linked;
  form.requestSubmit();
}
