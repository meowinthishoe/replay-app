// Made by scripts/sync.mjs from the site's code: change it there.
import "./shared-LGHIKQ4L.js";
import { readFileSync } from "node:fs";
var CODES = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/=";
function lzDecode(input, maxLength = 256 * 1024 * 1024) {
  const value = new Uint8Array(128).fill(64);
  for (let i = 0; i < 64; i++) value[CODES.charCodeAt(i)] = i;
  let index = 0, now = value[input.charCodeAt(0)], position = 32;
  const bits = (n) => {
    let out = 0;
    for (let k = 0; k < n; k++) {
      if (now & position) out |= 1 << k;
      position >>= 1;
      if (!position) {
        position = 32;
        now = value[input.charCodeAt(++index)] ?? 0;
      }
    }
    return out;
  };
  const dictionary = ["", "", ""];
  let enlarge = 4, width = 3, length = 0;
  const first = bits(2);
  if (first === 2) return "";
  if (first > 2) return null;
  let word = String.fromCharCode(bits(first ? 16 : 8));
  dictionary[3] = word;
  const parts = [word];
  for (; ; ) {
    if (index > input.length) return null;
    let code = bits(width);
    if (code === 2) return parts.join("");
    if (code < 2) {
      dictionary.push(String.fromCharCode(bits(code ? 16 : 8)));
      code = dictionary.length - 1;
      if (!--enlarge) enlarge = 2 ** width++;
    }
    let entry = dictionary[code];
    if (entry === void 0) {
      if (code !== dictionary.length) return null;
      entry = word + word[0];
    }
    parts.push(entry);
    if ((length += entry.length) > maxLength) return null;
    dictionary.push(word + entry[0]);
    word = entry;
    if (!--enlarge) enlarge = 2 ** width++;
  }
}
var KSF = "https://ksf.surf";
var UA = "Mozilla/5.0 (compatible; personal-site-surf-stats)";
var MAX_PAGE = 96 * 1024 * 1024;
async function json(url, deadline) {
  const left = deadline - Date.now();
  if (left < 500 || !/^\/files\/viewer\/maps\/[\w./?=&%-]+$/.test(url)) return null;
  try {
    const res = await fetch(KSF + url, { headers: { "User-Agent": UA }, signal: AbortSignal.timeout(Math.min(left, 6e4)) });
    if (!res.ok || Number(res.headers.get("content-length")) > MAX_PAGE) return null;
    return await res.json();
  } catch {
    return null;
  }
}
var numbers = (v) => typeof v === "string" ? JSON.parse(lzDecode(v)) : v;
var placeKey = (x, y, z) => `${Math.round(x)},${Math.round(y)},${Math.round(z)}`;
var pageOf = (pages, i) => (pages || []).find((p) => i >= p.first && i < p.first + p.count);
var modelIndex = null;
function ksfModels() {
  if (!modelIndex) {
    try {
      modelIndex = JSON.parse(readFileSync(new URL("./surf-ksf-models.json", import.meta.url), "utf8"));
    } catch {
      modelIndex = { maps: [], models: {} };
    }
  }
  return modelIndex;
}
async function ksfMap(map, deadline = Date.now() + 6e4) {
  if (!/^[\w-]+$/.test(map)) return null;
  const index = await json(`/files/viewer/maps/${map}/index.json`, deadline);
  if (!Array.isArray(index?.entities)) return null;
  const pages = /* @__PURE__ */ new Map();
  const page = (p) => {
    if (!p) return null;
    if (!pages.has(p.url)) pages.set(p.url, json(p.url, deadline));
    return pages.get(p.url);
  };
  const placed = /* @__PURE__ */ new Map();
  for (const e of index.entities) if (e.classname === "prop_static" && e.origin && Number.isInteger(e.model)) {
    const key = placeKey(e.origin.x, e.origin.y, e.origin.z);
    if (!placed.has(key)) placed.set(key, []);
    placed.get(key).push(e);
  }
  const near = (p) => {
    const out = /* @__PURE__ */ new Set();
    for (const dx of [-0.05, 0.05]) for (const dy of [-0.05, 0.05]) for (const dz of [-0.05, 0.05]) for (const e of placed.get(placeKey(p.origin[0] + dx, p.origin[1] + dy, p.origin[2] + dz)) || []) out.add(e);
    return [...out].filter((e) => Math.abs(e.origin.x - p.origin[0]) < 0.1 && Math.abs(e.origin.y - p.origin[1]) < 0.1 && Math.abs(e.origin.z - p.origin[2]) < 0.1 && ["x", "y", "z"].every((k, i) => !e.angles || Math.abs((e.angles[k] - p.angles[i] + 540) % 360 - 180) < 0.5));
  };
  return { near, names(names, props) {
    const votes = /* @__PURE__ */ new Map();
    for (const p of props) {
      const found = near(p);
      if (!found.length || found.some((e) => e.model !== found[0].model)) continue;
      const name = names[p.model], v = votes.get(name) || /* @__PURE__ */ new Map();
      votes.set(name, v.set(found[0].model, (v.get(found[0].model) || 0) + 1));
    }
    return new Map([...votes].map(([name, v]) => [name, [...v].sort((a, b) => b[1] - a[1])[0][0]]));
  }, async model(i) {
    const at = pageOf(index.studioModelPages, i), data = await page(at), info = data?.models?.[i - (at?.first || 0)];
    if (!info) return null;
    const g = { pos: [], nrm: [], uv: [], idx: [], mat: [], materials: [], meshes: [] };
    for (const mesh of info.bodyParts.flatMap((b) => b.models?.[0]?.meshes || [])) {
      const group = data.materials[mesh.material], el = group?.meshData?.elements?.[mesh.element];
      if (!el || el.mode !== 4 || group.meshData.attributes.join() !== "position,normal,uv") return null;
      group.vertices ||= numbers(group.meshData.vertices);
      group.indices ||= numbers(group.meshData.indices);
      const base = g.pos.length / 3, nv = el.vertexCount / 8, V = group.vertices, I = group.indices;
      if (!Number.isInteger(nv) || el.vertexOffset + el.vertexCount > V.length || el.indexOffset + el.indexCount > I.length) return null;
      for (let o = el.vertexOffset, end = o + el.vertexCount; o < end; o += 8) {
        g.pos.push(V[o], V[o + 1], V[o + 2]);
        g.nrm.push(V[o + 3], V[o + 4], V[o + 5]);
        g.uv.push(V[o + 6], V[o + 7]);
        g.mat.push(g.materials.length);
      }
      for (let k = 0; k < el.indexCount; k++) {
        const v = I[el.indexOffset + k] - el.vertexOffset / 8;
        if (!(v >= 0 && v < nv)) return null;
        g.idx.push(base + v);
      }
      g.meshes[mesh.meshId] = [base, nv];
      g.materials.push(await this.material(group.material));
    }
    return g.idx.length ? g : null;
  }, async material(i) {
    const at = pageOf(index.materialPages, i), data = await page(at), m = data?.materials?.[i - (at?.first || 0)];
    if (!m) return null;
    const prop = (name) => m.properties?.find((p) => p.name.toLowerCase() === name)?.value;
    const url = /^\/files\/viewer\/(materials\/.+\.vtf)\/([0-9a-f]{16})\.vtf\.json$/.exec(prop("basetexture") || "");
    if (!url) return null;
    return { image: decodeURIComponent(url[1]).toLowerCase(), path: decodeURIComponent(url[1]).replace(/^materials\//, "").replace(/\.vtf$/, ""), hash: url[2], unlit: /unlit/i.test(m.shader), cutout: !!prop("alphatest"), see: !!prop("translucent"), additive: !!prop("additive") };
  }, async light(e, g) {
    const at = pageOf(index.vertLightingPages, e.vertLighting), data = await page(at), meshes = data?.props?.[e.vertLighting - (at?.first || 0)];
    if (!meshes) return null;
    const out = new Uint8Array(g.pos.length);
    for (const [id, where] of g.meshes.entries()) {
      if (!where) continue;
      const [base, nv] = where, colours = meshes[id] && numbers(meshes[id]);
      if (colours?.length !== nv) return null;
      for (let v = 0; v < nv; v++) for (let c = 0; c < 3; c++) out[(base + v) * 3 + c] = colours[v] >>> 8 * c & 255;
    }
    return out;
  } };
}
var MAX_VERTICES = 4e6;
async function gameProps(map, names, props, { deadline = Date.now() + 24e4, open = ksfMap, propsOf = null, index = ksfModels() } = {}) {
  if (!props.length) return null;
  const count = /* @__PURE__ */ new Map();
  for (const p of props) count.set(names[p.model], (count.get(names[p.model]) || 0) + 1);
  const geo = /* @__PURE__ */ new Map(), materials = /* @__PURE__ */ new Map();
  const own = await open(map, deadline);
  const take = async (from, ids) => {
    for (const [name, i] of ids) {
      if (!count.has(name) || geo.has(name)) continue;
      const g = await from.model(i).catch(() => null);
      if (!g) continue;
      g.materials = g.materials.map((m) => {
        if (!m) return null;
        const key = `ksf/${m.path}${m.unlit ? "|unlit" : ""}${m.cutout ? "|cutout" : ""}${m.see ? "|see" : ""}${m.additive ? "|additive" : ""}`;
        materials.set(key, m);
        return key;
      });
      geo.set(name, g);
    }
  };
  if (own) await take(own, own.names(names, props));
  const tried = /* @__PURE__ */ new Set([map]);
  while (propsOf && Date.now() < deadline) {
    const gives = /* @__PURE__ */ new Map();
    for (const name of count.keys()) if (!geo.has(name)) for (const m of index.models[name.replace(/^models\//, "").replace(/\.mdl$/, "")] || []) {
      const other = index.maps[m];
      if (other && !tried.has(other)) gives.set(other, (gives.get(other) || 0) + 1);
    }
    const [best] = [...gives].sort((a, b) => b[1] - a[1])[0] || [];
    if (!best) break;
    tried.add(best);
    const [there, list] = await Promise.all([open(best, deadline), propsOf(best).catch(() => null)]);
    if (there && list) await take(there, there.names(list.names, list.props));
  }
  let total = 0;
  const big = (g) => g.pos.reduce((r, v) => Math.max(r, Math.abs(v)), 0);
  for (const [name, g] of [...geo].sort((a, b) => big(b[1]) - big(a[1]))) {
    const n = g.pos.length / 3 * count.get(name);
    if (total + n > MAX_VERTICES) geo.delete(name);
    else total += n;
  }
  if (!geo.size) return null;
  return { geo, materials, async light(p, g) {
    const e = own?.near(p).find((e2) => Number.isInteger(e2.vertLighting));
    return e ? own.light(e, g).catch(() => null) : null;
  } };
}
export { gameProps, ksfMap, ksfModels };
