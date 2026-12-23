(() => {
  "use strict";
  const scriptURL = globalThis.document?.currentScript?.src;
  const OPTS_KEY = "surf-replay-options";
  const REPORT_KEY = "surf-replay-log";
  const ROOMY = !globalThis.matchMedia?.("(pointer: coarse)").matches && (globalThis.navigator?.deviceMemory || 8) >= 8 && !globalThis.navigator?.connection?.saveData;
  const DEFAULTS = { crosshair: true, keys: true, speed: true, info: true, free: false, chase: false, fly: false, repeat: false, trail: true, fov: 90, route: false, wrRoute: false, ghost: true, missing: false, standins: true, clean: false, energy: true, speedColors: true, keySpeed: true, hud: true, speedMode: "xy", compareTo: "wr", timerMode: false, timerSpeed: false, timerEnergy: false, zoneSpeeds: true, stageSplits: true, timerSync: false, rampSpeeds: false, gainColor: "#83dcff", lossColor: "#ffb37e", speedX: 50, speedY: 68, infoPanel: false, pbWr: true, accelBar: false, speedGraph: false, energyBar: false, strafeMeter: false, fps: false, groundChip: false, said: true, graphSeconds: "4", frameRate: "auto", smoothLook: true, fullTextures: ROOMY, quality: "auto", wrWidth: "skinny", timerPos: "corner", timerX: 50, timerY: 80, keysX: null, keysY: null, cmpGhost: true, readHere: false, miniMap: !globalThis.matchMedia?.("(pointer: coarse), (max-width: 600px)").matches };
  const FRAME_RATES = ["auto", "30", "60", "120", "144", "240", "max"];
  const QUALITIES = ["auto", "low", "medium", "high", "max"];
  const QUALITY_NAMES = { auto: "Auto", low: "Low", medium: "Medium", high: "High", max: "Max" };
  const FIXED_RATES = { 30: 30, 60: 60, 120: 120, 144: 144, 240: 240 };
  const SCREEN_RATES = [60, 72, 75, 90, 100, 120, 144, 165, 180, 200, 240];
  const FOV_MIN = 70, FOV_MAX = 120;
  const SPEED_MODES = ["xy", "xyz", "z"], COMPARE = ["wr", "r2", "pr", "g1", "g2", "g3", "g4", "g5", "g6", "off"];
  const TIMER_POS = ["corner", "middle", "custom"];
  const WR_WIDTHS = ["skinny", "medium", "thick"], WR_WIDTH_NAMES = { skinny: "Skinny", medium: "Medium", thick: "Thick" };
  const WR_TRAIL_SCALE = { skinny: 1, medium: 2, thick: 3 }, WR_ROUTE_HALF = { skinny: 0, medium: 2.5, thick: 4.5 };
  const cleanOpt = (k, v) => {
    const d = DEFAULTS[k];
    if (k === "fov") return Math.max(FOV_MIN, Math.min(FOV_MAX, Number(v) || d));
    if (k === "speedX" || k === "speedY") return Number.isFinite(Number(v)) ? Math.max(0, Math.min(100, Math.round(Number(v)))) : d;
    if (k === "frameRate") return FRAME_RATES.includes(v) ? v : d;
    if (k === "quality") return QUALITIES.includes(v) ? v : d;
    if (k === "speedMode") return SPEED_MODES.includes(v) ? v : d;
    if (k === "compareTo") return COMPARE.includes(v) ? v : d;
    if (k === "wrWidth") return WR_WIDTHS.includes(v) ? v : d;
    if (k === "graphSeconds") return ["4", "10"].includes(String(v)) ? String(v) : d;
    if (k === "timerPos") return TIMER_POS.includes(v) ? v : d;
    if (k === "timerX" || k === "timerY" || k === "keysX" || k === "keysY") {
      if (v == null || v === "") return d;
      return Number.isFinite(Number(v)) ? Math.max(0, Math.min(100, Math.round(Number(v) * 10) / 10)) : d;
    }
    if (k === "gainColor" || k === "lossColor") return /^#[0-9a-f]{6}$/i.test(v) ? v.toLowerCase() : d;
    return typeof v === "boolean" ? v : d;
  };
  const loadOpts = () => {
    let saved;
    try {
      saved = JSON.parse(localStorage.getItem(OPTS_KEY) || "{}") || {};
    } catch {
      saved = {};
    }
    if (saved.speed3d === true && saved.speedMode == null) saved.speedMode = "xyz";
    if (saved.frameRate == null && saved.preferFPS === true) saved.frameRate = "max";
    const o = {};
    for (const k of Object.keys(DEFAULTS)) o[k] = cleanOpt(k, saved[k] ?? DEFAULTS[k]);
    o.clean = o.fly = false;
    if (o.free && o.chase) o.chase = false;
    return o;
  };
  const saveOpts = (o) => {
    try {
      const { clean, fly, ...keep } = o;
      localStorage.setItem(OPTS_KEY, JSON.stringify(keep));
    } catch {
    }
  };
  const LINK_SKIP = /* @__PURE__ */ new Set(["clean", "fly", "frameRate", "quality", "fullTextures", "readHere", "miniMap"]);
  const encodeLinkOpts = (o) => {
    const diff = {};
    for (const k of Object.keys(DEFAULTS)) if (!LINK_SKIP.has(k) && o[k] !== DEFAULTS[k]) diff[k] = o[k];
    if (!Object.keys(diff).length) return "";
    return btoa(JSON.stringify(diff)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  };
  const decodeLinkOpts = (code) => {
    try {
      const raw = JSON.parse(atob(String(code).replace(/-/g, "+").replace(/_/g, "/")));
      if (!raw || typeof raw !== "object") return null;
      const out = {};
      for (const k of Object.keys(DEFAULTS)) if (!LINK_SKIP.has(k) && k in raw) out[k] = cleanOpt(k, raw[k]);
      return Object.keys(out).length ? out : null;
    } catch {
      return null;
    }
  };
  const STAND_IN_COUNT = 13;
  const STAND_IN_REPEAT = [256, 256, 128, 64, 64, 256, 128, 64, 128, 256, 64, 32, 256];
  const standInCache = [];
  function standInPixels(kind) {
    if (standInCache[kind]) return standInCache[kind];
    const N = 128;
    const hash = (x, y, s) => {
      let h = x * 374761393 + y * 668265263 + s * 1442695041 | 0;
      h = Math.imul(h ^ h >>> 13, 1274126177);
      return ((h ^ h >>> 16) >>> 0) / 4294967296;
    };
    const noise = (x, y, px, py, s) => {
      const fx = x / N * px, fy = y / N * py, x0 = Math.floor(fx), y0 = Math.floor(fy);
      const tx = fx - x0, ty = fy - y0, sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
      const g = (i, j) => hash(i % px, j % py, s);
      const a = g(x0, y0) + (g(x0 + 1, y0) - g(x0, y0)) * sx;
      const b = g(x0, y0 + 1) + (g(x0 + 1, y0 + 1) - g(x0, y0 + 1)) * sx;
      return a + (b - a) * sy;
    };
    const fbm = (x, y, base, octaves, s, kx = 1, ky = 1) => {
      let v2 = 0, amp = 0.5, total = 0;
      for (let o = 0; o < octaves; o++) {
        const p = base << o;
        v2 += amp * noise(x, y, Math.max(1, Math.round(p * kx)), Math.max(1, Math.round(p * ky)), s + o);
        total += amp;
        amp *= 0.5;
      }
      return v2 / total;
    };
    const grain = (x, y, s, k2) => k2 * (hash(x, y, s) - 0.5);
    const patterns = [(x, y) => 0.5 + 0.22 * (fbm(x, y, 4, 4, 1) - 0.5) + grain(x, y, 2, 0.06), (x, y) => {
      let v2 = 0.55 + 0.35 * (fbm(x, y, 4, 5, 3) - 0.5) + grain(x, y, 4, 0.08);
      if (hash(x >> 1, y >> 1, 5) > 0.985) v2 -= 0.15;
      return Math.min(x, y) < 1 ? v2 * 0.6 : v2;
    }, (x, y) => {
      const py = y % 64;
      let v2 = 0.55 + 0.22 * (fbm(x, y, 4, 5, 6, 0.25, 1) - 0.5) + 0.12 * (fbm(x, y, 2, 3, 7) - 0.5) + grain(x, y, 8, 0.03);
      if (py < 1 || x < 1) return v2 * 0.5;
      if (py < 2 || x < 2) v2 *= 1.15;
      const rx = x % 16 - 8, ry = Math.min(py - 5, 59 - py);
      if (rx * rx + ry * ry <= 2.5) v2 = 0.8 - 0.1 * Math.sign(ry);
      return v2;
    }, (x, y) => {
      const u = x % 16 - 7.5, w = y % 16 - 7.5, flip = (x >> 4) + (y >> 4) & 1;
      const a = (flip ? u + w : u - w) / Math.SQRT2, b = (flip ? u - w : u + w) / Math.SQRT2;
      let v2 = 0.45 + 0.15 * (fbm(x, y, 4, 4, 9) - 0.5) + grain(x, y, 10, 0.04);
      if (Math.abs(a) / 6 + Math.abs(b) / 1.6 < 1) v2 = 0.68 + (b > 0 ? -0.08 : 0.08);
      return v2;
    }, (x, y) => {
      const r = y >> 5, ly = y & 31, joint = Math.floor(hash(r, 0, 11) * N);
      if (ly < 1 || x === joint) return 0.2;
      const tone = 0.8 + 0.4 * hash(r, 1, 12);
      const lines = 0.5 + 0.5 * Math.sin(2 * Math.PI * (ly * 0.22 + 3 * noise(x, y, 4, 16, 13 + r)));
      return tone * (0.5 + 0.12 * lines + 0.15 * (fbm(x, y, 2, 4, 14, 0.25, 1) - 0.5) + grain(x, y, 15, 0.03));
    }, (x, y) => {
      const ridge = 1 - Math.abs(2 * fbm(x, y, 8, 3, 16) - 1);
      return 0.5 + 0.3 * (fbm(x, y, 4, 5, 17) - 0.5) + 0.2 * (fbm(x, y, 16, 3, 18) - 0.5) + grain(x, y, 19, 0.08) - 0.15 * ridge ** 16;
    }, (x, y) => {
      const r = y >> 5, off = r & 1 ? 32 : 0, bx = (x + N - off) % 64, by = y & 31;
      if (bx < 2 || by < 2) return 0.44 + 0.06 * (fbm(x, y, 8, 3, 19) - 0.5);
      const id = x + N - off >> 6 & 1;
      const edge = Math.min(bx - 2, 63 - bx, by - 2, 31 - by);
      let v2 = (0.92 + 0.12 * hash(id, r, 20)) * (0.55 + 0.3 * (fbm(x, y, 4, 5, 21) - 0.5)) + grain(x, y, 22, 0.05);
      if (edge < 2) v2 *= 0.93;
      return v2;
    }, (x, y) => {
      const r = y >> 4, off = r & 1 ? 16 : 0, bx = (x + N - off) % 32, by = y & 15;
      if (bx < 2 || by < 2) return 0.66 + 0.08 * (fbm(x, y, 8, 3, 23) - 0.5);
      const id = x + N - off >> 5 & 3;
      return (0.85 + 0.25 * hash(id, r, 24)) * (0.5 + 0.2 * (fbm(x, y, 8, 4, 25) - 0.5)) + grain(x, y, 26, 0.06);
    }, (x, y) => {
      const tx = x & 31, ty = y & 31;
      if (tx < 2 || ty < 2) return 0.45;
      const tone = 0.88 + 0.14 * hash(x >> 5, y >> 5, 27);
      let v2 = tone * (0.62 + 0.1 * (fbm(x, y, 4, 4, 28) - 0.5)) + grain(x, y, 29, 0.02);
      if (tx < 3 || ty < 3) v2 *= 1.1;
      return v2;
    }, (x, y) => {
      let v2 = 0.5 + 0.4 * (fbm(x, y, 4, 5, 30) - 0.5) + 0.25 * (fbm(x, y, 16, 3, 31) - 0.5) + grain(x, y, 32, 0.1);
      if (hash(x >> 2, y >> 2, 33) > 0.93) v2 += 0.1;
      return v2;
    }, (x, y) => {
      if (x < 2 || y < 2) return 0.3;
      if (x % 32 === 0 || y % 32 === 0) return 0.42;
      return 0.62 + 0.04 * (fbm(x, y, 4, 3, 34) - 0.5);
    }, (x, y) => ((x >> 1) + (y >> 1) & 1 ? 0.55 : 0.45) + 0.15 * (fbm(x, y, 8, 3, 35) - 0.5) + grain(x, y, 36, 0.05), (x, y) => 0.5 + 0.04 * (fbm(x, y, 4, 3, 37) - 0.5)];
    const f = patterns[kind] || patterns[0], v = new Float32Array(N * N);
    let sum = 0;
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) sum += v[y * N + x] = Math.max(0, f(x, y));
    const k = 0.5 * N * N / Math.max(sum, 1e-6), out = new Uint8Array(N * N * 4);
    for (let i = 0; i < N * N; i++) {
      out[i * 4] = out[i * 4 + 1] = out[i * 4 + 2] = Math.min(255, Math.round(v[i] * k * 255));
      out[i * 4 + 3] = 255;
    }
    return standInCache[kind] = out;
  }
  const VS = `#version 300 es
in vec3 aPos;
in vec3 aCol;
in vec2 aUV;
layout(location=3) in vec2 aBaseUV;
layout(location=4) in float aLayer;
layout(location=5) in vec2 aPattern;
layout(location=6) in vec3 aLight; // a textured prop's light (halved, sRGB)
layout(location=7) in float aBlend; // how far into its second texture (a displacement blend), 0-1
layout(location=8) in vec2 aLayer2; // that texture's layer (0: none), and its blend's mask's ($blendmodulatetexture)
layout(location=9) in vec4 aDetail; // a detail texture: layer (0: none), scale, blend mode, factor
layout(location=10) in float aSeamless; // $seamless_scale (0: none): the image laid on from three sides
out float vBlend;
flat out float vSeam;
out vec3 vSeamPos;
flat out vec2 vLayer2;
flat out vec4 vDetail;
out vec2 vBaseUV;
out vec2 vPattern;
flat out float vLayer;
uniform mat4 uMVP;
uniform vec3 uOffset;
uniform float uScale; // 1, or the 3D skybox's scale (its room drawn around the player)
uniform float uUVScale; // 1, or 1/2048 for the props' Int16 uvs
out vec3 vCol;
out vec3 vPos;
out vec2 vUV;
out vec3 vLight;
// (the same depth as DEPTH_VS's, which works it out the same way)
invariant gl_Position;
void main() {
  vec3 p = aPos * uScale + uOffset;
  vCol = aCol;
  vUV = aUV;
  vLight = aLight;
  vBaseUV = aBaseUV * uUVScale;
  vPattern = aPattern;
  vLayer = aLayer;
  vBlend = aBlend;
  vLayer2 = aLayer2;
  vDetail = aDetail;
  vSeam = aSeamless;
  // (in the map's own units, like the game: the 3D skybox's room too)
  vSeamPos = aPos * aSeamless;
  vPos = p;
  gl_Position = uMVP * vec4(p, 1.0);
}`;
  const DEPTH_VS = `#version 300 es
in vec3 aPos;
layout(location=4) in float aLayer;
uniform mat4 uMVP;
uniform vec3 uOffset;
uniform float uScale;
out vec3 vPos;
flat out float vLayer;
invariant gl_Position;
void main() {
  vec3 p = aPos * uScale + uOffset;
  vPos = p;
  vLayer = aLayer;
  gl_Position = uMVP * vec4(p, 1.0);
}`;
  const DEPTH_FS = `#version 300 es
precision highp float;
in vec3 vPos;
flat in float vLayer;
uniform float uHide;
uniform vec3 uHideMin;
uniform vec3 uHideMax;
out vec4 outColor;
void main() {
  if (vLayer < 0.0 || (uHide > 0.5 && all(greaterThanEqual(vPos, uHideMin)) && all(lessThanEqual(vPos, uHideMax)))) discard;
  outColor = vec4(0.0);
}`;
  const FS = `#version 300 es
precision highp float;
in vec3 vCol;
in vec3 vLight;
uniform float uPropTex; // 1: drawing the props with their textures
in vec3 vPos;
in vec2 vUV;
in vec2 vBaseUV;
in vec2 vPattern;
flat in float vLayer;
in float vBlend;
flat in vec2 vLayer2;
flat in vec4 vDetail;
flat in float vSeam;
in vec3 vSeamPos;
uniform highp sampler2DArray uMaterials;
// Layers 1 to uSharpLayers are in up to four arrays of compressed images instead (SMT4: 512 px;
// SMT6 and PTX2, the full-quality textures: one per size), the rest in uMaterials numbered from 1
// after them. uPoolEnd: the last layer of each array, uPoolSide: its size in pixels.
#ifndef POOLS
#define POOLS 1
#endif
uniform float uSharpLayers;
#if POOLS > 0
uniform highp sampler2DArray uPool0;
uniform vec4 uPoolEnd;
uniform vec4 uPoolSide;
#endif
#if POOLS > 1
uniform highp sampler2DArray uPool1;
#endif
#if POOLS > 2
uniform highp sampler2DArray uPool2;
#endif
#if POOLS > 3
uniform highp sampler2DArray uPool3;
#endif
// an image by its code: the layer in the low 8 bits and, from bit 13, how many times it's
// repeated over the layer, as powers of two (4 bits across, 4 down; public/surf-pools.js)
vec4 imageTexture(float code, vec2 uv, vec2 dx, vec2 dy) {
  int c = int(code);
  float l = float(c & 255);
#if POOLS > 0
  if (c >= 8192) {
    vec2 k = 1.0 / vec2(float(1 << ((c >> 13) & 15)), float(1 << ((c >> 17) & 15)));
    uv *= k; dx *= k; dy *= k;
  }
  if (l < uSharpLayers + 0.5) {
#if POOLS > 1
    if (l > uPoolEnd.x + 0.5) {
#if POOLS > 2
      if (l > uPoolEnd.y + 0.5) {
#if POOLS > 3
        if (l > uPoolEnd.z + 0.5) return textureGrad(uPool3, vec3(uv, l - 1.0 - uPoolEnd.z), dx, dy);
#endif
        return textureGrad(uPool2, vec3(uv, l - 1.0 - uPoolEnd.y), dx, dy);
      }
#endif
      return textureGrad(uPool1, vec3(uv, l - 1.0 - uPoolEnd.x), dx, dy);
    }
#endif
    return textureGrad(uPool0, vec3(uv, l - 1.0), dx, dy);
  }
#endif
  return textureGrad(uMaterials, vec3(uv, l - uSharpLayers), dx, dy);
}
// a cut-out image's alpha. A map's own smaller levels thin leaves and wires out as they average with
// the holes: a little more alpha for each level down keeps them as full far away as up close.
float cutAlpha(float a, float code, vec2 dx, vec2 dy) {
#if POOLS > 0
  int c = int(code);
  float l = float(c & 255);
  if (l < uSharpLayers + 0.5) {
    float side = l < uPoolEnd.x + 0.5 ? uPoolSide.x : l < uPoolEnd.y + 0.5 ? uPoolSide.y : l < uPoolEnd.z + 0.5 ? uPoolSide.z : uPoolSide.w;
    vec2 size = side / vec2(float(1 << ((c >> 13) & 15)), float(1 << ((c >> 17) & 15)));
    dx *= size; dy *= size;
    a *= 1.0 + 0.125 * clamp(log2(max(dot(dx, dx), dot(dy, dy)) + 1e-9), 0.0, 10.0);
  }
#endif
  return a;
}
// water (a surface whose code has 2048): the picture behind it so far (uScene, uScreen its
// size), rippled with uTime, tinted by its material's $refracttint and $fogcolor
uniform sampler2D uScene;
uniform vec2 uScreen;
uniform float uTime;
uniform float uWater;
// each sort of water (its number is in the code's bits 21-23): its fog's colour and the depth that starts
// at; its tint and 1 / how much deeper the fog is full (negative: no depths known, it's minus how much of
// the fog's colour shows)
uniform vec4 uWaterA[8];
uniform vec4 uWaterB[8];
uniform highp sampler2D uDepth; // the depth of what's drawn so far
uniform vec2 uDepthK; // the projection's, to turn it into a distance; 0: no copy of it
float sceneDistance(float depth) { return uDepthK.y / (depth * 2.0 - 1.0 + uDepthK.x); }
uniform sampler2D uLM;
uniform float uUseLM;
uniform float uLMGain; // 0 for the full shading path, otherwise (2 * exposure)^(1/2.2)
uniform float uExposure; // the map's exposure (its env_tonemap_controller), 1 for most maps
uniform float uGain; // the exposure for colours that already hold their lighting (props)
uniform vec3 uEye;
uniform vec3 uSky;
uniform float uFog;
uniform float uLit;
uniform float uAlpha;
uniform float uChecker;
uniform float uStandIn; // the first stand-in layer (0: none)
uniform float uStandOff; // 1: draw stand-in surfaces flat, like before
uniform float uPremul; // 1: the see-through pass (premultiplied alpha; glows add their light)
// fog: mode 0 a faint haze into the horizon colour (uFog), 1 the map's own (Source's: linear
// from start to end, up to the max density, in its colour), 2 none
uniform float uFogMode;
uniform vec3 uFogParams; // start, end, max density
uniform vec3 uFogColor;
// the 3D skybox's room where it really is: not drawn there (it's drawn scaled up, behind)
uniform float uHide;
uniform vec3 uHideMin;
uniform vec3 uHideMax;
out vec4 outColor;
vec3 linearColor(vec3 c) {
  return mix(c / 12.92, pow((c + 0.055) / 1.055, vec3(2.4)), greaterThan(c, vec3(0.04045)));
}
vec3 displayColor(vec3 c) {
  // Compress just the highlight range. Scale RGB together to retain its hue.
  float peak = max(max(c.r, c.g), c.b);
  if (peak > 0.8) c *= (1.0 - 0.2 * exp((0.8 - peak) / 0.2)) / peak;
  // The game uses a 2.2 display curve. Preserve faint illumination in
  // tunnels without adding a grey floor to true blacks or changing exposure.
  return pow(max(c, vec3(0.0)), vec3(1.0 / 2.2));
}
// Under load multiply in the lightmap's display space. Its 2.2 decode
// and the final display curve cancel. This polynomial in sqrt(sRGB) fits
// linearColor(c)^(1/2.2) to within half a code value on 8-bit textures.
vec3 toDisplay(vec3 c) {
  vec3 x = sqrt(max(c, vec3(0.0)));
  return x * (0.44473 + x * (-1.02912 + x * (3.57062 + x * (-2.93298 + x * 0.94759))));
}
vec3 litDisplay(vec3 c) {
  // The same highlight knee as displayColor, expressed in display space.
  float peak = max(max(c.r, c.g), c.b);
  if (peak > 0.90355) {
    float knee = 1.0 - 0.2 * exp((0.8 - pow(peak, 2.2)) * 5.0);
    c *= pow(knee, 1.0/2.2) / peak;
  }
  return c;
}
// a surface's image at uv, with its displacement blend's second texture (WorldVertexTransition,
// by the point's blend) and that blend's mask; the uvs' rates of change are given, as a
// $seamless_scale surface's three sides each have their own
vec4 surfaceImage(float code, vec2 uv, vec2 dx, vec2 dy) {
  // Explicit gradients are valid across a material boundary. Sample only
  // the array holding this image, including on anisotropic surfaces.
  vec4 texel = imageTexture(code, uv, dx, dy);
#ifndef NO_BLEND
  if (vLayer2.x > 0.5 && vBlend > 0.002) {
    float lm = vLayer2.y, w = clamp(vBlend, 0.0, 1.0);
    vec4 second = imageTexture(vLayer2.x, uv, dx, dy);
    // the mask, the way Source reads it: its green is where in the blend this spot turns
    // over, its red how gently, so stones stand out of the grass instead of fading through
    if (lm > 0.5) {
      vec2 m = imageTexture(lm, uv, dx, dy).rg;
      float lo = clamp(m.y - m.x, 0.0, 1.0), hi = clamp(m.y + m.x, 0.0, 1.0);
      w = hi - lo > 0.001 ? smoothstep(lo, hi, w) : step(lo, w);
    }
    texel.rgb = mix(texel.rgb, second.rgb, w);
  }
#endif
  return texel;
}
void main() {
#ifndef NO_CLIP
  if (uHide > 0.5 && all(greaterThanEqual(vPos, uHideMin)) && all(lessThanEqual(vPos, uHideMax))) discard;
#endif
  vec2 uvDx = dFdx(vBaseUV), uvDy = dFdy(vBaseUV);
#ifndef NO_SEAMLESS
  vec3 seamDx = dFdx(vSeamPos), seamDy = dFdy(vSeamPos), seamN = cross(dFdx(vPos), dFdy(vPos));
#endif
#ifndef MODEL
  vec2 patDx = dFdx(vPattern), patDy = dFdy(vPattern);
#ifndef NO_WATER
  if (uWater != 0.0 && uPremul > 0.5 && ((int(abs(vLayer)) >> 8) & 8) != 0) {
    int waterCode = int(abs(vLayer));
    vec4 waterA = uWaterA[(waterCode >> 21) & 7], waterB = uWaterB[(waterCode >> 21) & 7];
    if (uWater < 0.0) {
      // Budget mode: blend over the scene in place without copying the frame.
      vec3 tint = mix(waterA.rgb, uSky * waterB.rgb, 0.28);
      outColor = vec4(tint * 0.38, 0.38);
      return;
    }
#ifndef BAKED
    // what's under the water, shifted by its normal map (two moving copies; made-up ripples without
    // one), seen through its tint and through more fog the deeper it is (up to half, like ksf's viewer),
    // and the sky mirrored in it the flatter it's looked at
    vec2 w = vPos.xy / 96.0;
    vec2 ripple;
    if ((waterCode & 255) > 0) {
      float image = float(waterCode & 0x1FF7FF);
      vec3 waves = imageTexture(image, vBaseUV + uTime * vec2(0.011, 0.017), uvDx, uvDy).xyz
        + imageTexture(image, vBaseUV * 0.73 - uTime * vec2(0.014, 0.006), uvDx * 0.73, uvDy * 0.73).xyz - 1.0;
      ripple = waves.xy * 1.4 / max(length(waves), 0.2);
    } else ripple = 0.08 * vec2(sin(w.x * 1.7 + uTime * 1.3) + sin(w.y * 2.9 - uTime * 0.9 + w.x),
                       cos(w.y * 1.9 + uTime * 1.1) + sin(w.x * 2.3 + uTime * 0.7 - w.y)) * 0.5;
    float dist = length(uEye - vPos);
    vec2 here = gl_FragCoord.xy / uScreen, at;
    float murk = waterB.w < 0.0 ? -waterB.w : 0.4;
    if (uDepthK.y != 0.0) {
      float per = dist / sceneDistance(gl_FragCoord.z);
      float deep = max(0.0, sceneDistance(texture(uDepth, here).r) * per - dist);
      at = clamp(here + ripple * min(deep, 128.0) / max(512.0, dist * 2.0), vec2(0.001), vec2(0.999));
      // (not something in front of the water)
      float under = texture(uDepth, at).r;
      if (under > gl_FragCoord.z) deep = sceneDistance(under) * per - dist;
      else at = here;
      if (waterB.w > 0.0) murk = clamp((deep - waterA.w) * waterB.w, 0.0, 0.5);
    } else at = clamp(here + ripple * 0.15 * clamp(500.0 / dist, 0.15, 1.0), vec2(0.001), vec2(0.999));
    vec3 below = texture(uScene, at).rgb;
    vec3 n = normalize(cross(dFdx(vPos), dFdy(vPos)));
    float facing = abs(dot(normalize(n + vec3(ripple, 0.0) * 0.5), normalize(uEye - vPos)));
    float fres = 0.04 + 0.96 * pow(max(0.0, 1.0 - facing), 5.0);
    // (its fog, and what stands in for reflections, only as bright as the light on it)
    vec3 lit = vec3(1.0);
    if (uUseLM > 0.5) {
      lit = texture(uLM, vUV).rgb;
      lit = min(uLMGain > 0.0 ? lit * uLMGain : pow(pow(lit, vec3(2.2)) * 2.0 * uExposure, vec3(1.0 / 2.2)), vec3(1.0));
    }
    vec3 water = mix(below * waterB.rgb, waterA.rgb * lit, murk);
    water = mix(water, uSky * lit, fres * 0.25);
    float fogW = 0.0;
    if (uFogMode < 0.5) fogW = 1.0 - exp(-dist / uFog);
    else if (uFogMode < 1.5) fogW = clamp((dist - uFogParams.x) / max(uFogParams.y - uFogParams.x, 1.0), 0.0, uFogParams.z);
    outColor = vec4(mix(water, uFogMode < 1.5 && uFogMode > 0.5 ? uFogColor : uSky, fogW), 1.0);
    return;
#endif
  }
#endif
#endif
  vec3 col = vCol;
  // the layer, plus 256 for a see-through image (by its alpha) or 512 for one that adds its
  // light (a glow, where black is see-through), plus 1024 for one the map's light doesn't
  // fall on (UnlitGeneric: shown as it is); negative: cut out where its alpha is under half
  float code = abs(vLayer);
  int bits = int(code) >> 8;
  float layer = code - float(bits * 256);
#ifndef MODEL
  // (water drawn plainly: its layer is a normal map, not a picture)
  if ((bits & 8) != 0) layer = 0.0;
#endif
  bool unlit = (bits & 4) != 0;
#ifdef MODEL
  // PTX1 contains one image per face and its baked vertex light. It
  // never uses the world's terrain, water, decals or pattern samplers.
  bool textured = layer > 0.5;
  vec4 texel = imageTexture(code, vBaseUV, uvDx, uvDy);
  if (vLayer < 0.0 && cutAlpha(texel.a, code, uvDx, uvDy) < 0.5) discard;
  // see-through images (256) and glows (512): what's solid of them with the other props, the rest
  // blended over the finished scene (uPremul), so glass shows what's behind and leaves have soft edges
  bool seeThrough = (bits & 3) != 0, glow = (bits & 2) != 0;
  if (uPremul > 0.5) {
    if (!seeThrough || (!glow && (texel.a > 0.96 || texel.a < 0.01))) discard;
  } else if (glow || (seeThrough && texel.a <= 0.96)) discard;
  if (textured) col = texel.rgb;
#else
  float mode = float(bits & 3);
#ifdef NO_PATTERN
  const bool standIn = false;
#else
  bool standIn = uStandIn > 0.5 && layer > uStandIn - 0.5;
#endif
  bool untextured = layer < 0.5 || (standIn && uStandOff > 0.5);
#ifdef BAKED
  const bool checker = false;
#else
  // Source's missing-texture checkerboard, in 32-unit world squares (stand-ins are missing too)
  bool checker = uChecker > 0.5 && (layer < 0.5 || standIn) && uAlpha > 0.99;
  if (checker) {
    vec3 a = abs(normalize(cross(dFdx(vPos), dFdy(vPos))));
    vec2 uv = a.z > a.x && a.z > a.y ? vPos.xy : a.x > a.y ? vPos.yz : vPos.xz;
    // box-filtered, so far-off squares blend to a steady purple instead of shimmering
    vec2 p = uv / 32.0, w = max(fwidth(p), vec2(0.0001));
    vec2 s = 2.0 * (abs(fract((p - 0.5 * w) * 0.5) - 0.5) - abs(fract((p + 0.5 * w) * 0.5) - 0.5)) / w;
    col = mix(vec3(1.0, 0.0, 1.0), vec3(0.0), 0.5 - 0.5 * s.x * s.y);
  }
#endif
  vec4 texel = vec4(1.0);
  bool textured = layer > 0.5 && !untextured && !checker;
  if (textured) {
    // (a stand-in has its own uvs, in map units / how often its pattern repeats)
    if (standIn) texel = textureGrad(uMaterials, vec3(vPattern, layer - uSharpLayers), patDx, patDy);
#ifndef NO_SEAMLESS
    // $seamless_scale (Source's): the image laid on from the three sides, each as much as the
    // surface faces it, in world units instead of the face's axes (surf_surreal's hills and
    // islands are displacements pulled far from their faces, whose own axes stretch it)
    else if (vSeam > 0.0) {
      vec3 w = seamN * seamN / max(dot(seamN, seamN), 1e-30);
      vec4 sum = vec4(0.0);
      float total = 0.0;
      if (w.x > 0.04) {
        sum += w.x * surfaceImage(code, vec2(vSeamPos.y, -vSeamPos.z), vec2(seamDx.y, -seamDx.z), vec2(seamDy.y, -seamDy.z));
        total += w.x;
      }
      if (w.y > 0.04) {
        sum += w.y * surfaceImage(code, vec2(vSeamPos.x, -vSeamPos.z), vec2(seamDx.x, -seamDx.z), vec2(seamDy.x, -seamDy.z));
        total += w.y;
      }
      if (w.z > 0.04) {
        sum += w.z * surfaceImage(code, vSeamPos.xy, seamDx.xy, seamDy.xy);
        total += w.z;
      }
      texel = sum / max(total, 0.001);
    }
#endif
    else texel = surfaceImage(code, vBaseUV, uvDx, uvDy);
#ifndef NO_DETAIL
    // a detail texture ($detail), repeated $detailscale times over the image, blended the way
    // Source does: 0 doubles-and-multiplies (grey keeps the colour), 1 adds, 2 covers by its
    // alpha, 7 multiplies; others like 0
    if (vDetail.x > 0.5 && !standIn && vSeam <= 0.0) {
      float k = vDetail.y;
      vec4 grain = imageTexture(vDetail.x, vBaseUV * k, uvDx * k, uvDy * k);
      float f = vDetail.w;
      if (abs(vDetail.z - 1.0) < 0.5) texel.rgb += grain.rgb * f;
      else if (abs(vDetail.z - 2.0) < 0.5) texel.rgb = mix(texel.rgb, grain.rgb, grain.a * f);
      else if (abs(vDetail.z - 7.0) < 0.5) texel.rgb *= mix(vec3(1.0), grain.rgb, f);
      else texel.rgb *= mix(vec3(1.0), 2.0 * grain.rgb, f);
      texel.rgb = min(texel.rgb, vec3(1.0));
    }
#endif
#ifndef NO_CLIP
    if (uPropTex > 0.5 && ((bits & 2) != 0 || ((bits & 1) != 0 && texel.a < 0.5))) discard;
    if (vLayer < 0.0 && cutAlpha(texel.a, code, uvDx, uvDy) < 0.5) discard;
#endif
    // a stand-in pattern is grey around 0.5: tint it with the surface's average colour
    col = standIn ? min(vCol * texel.rgb * 2.0, vec3(1.0)) : texel.rgb;
  }
  // a glow isn't lit: it is light
  bool glow = textured && mode > 1.5 && uPremul > 0.5;
#endif
#ifdef BAKED
  // Only selected with a lightmap. Keep the actual surfaces, blends,
  // lamps, decals, fog and alpha masks. Drop the unbaked lighting path.
#ifndef MODEL
  if (uUseLM > 0.5 && !glow && !(textured && unlit)) {
    col = litDisplay(toDisplay(col) * texture(uLM, vUV).rgb * uLMGain);
  } else
#endif
  if (uPropTex > 0.5 && textured) {
#ifdef MODEL
    if (uLMGain == 0.0 && !unlit) {
      // The same full-resolution lighting as the general program, without
      // compiling its water, terrain and detail samplers for each model.
      vec3 albedo = linearColor(col);
      vec3 lit = albedo * linearColor(vLight) * 2.0 * uGain;
      if ((bits & 16) != 0) lit = mix(lit, albedo, texel.a);
      col = displayColor(lit);
    } else
#endif
    if (!unlit) {
      vec3 lighting = toDisplay(vLight) * uLMGain;
      if ((bits & 16) != 0) lighting = pow(mix(pow(lighting, vec3(2.2)), vec3(1.0), texel.a), vec3(1.0 / 2.2));
      col = litDisplay(toDisplay(col) * lighting);
    }
  } else if (uGain != 1.0) {
    col = uLMGain == 0.0 ? displayColor(linearColor(col) * uGain)
      : litDisplay(toDisplay(col) * (uLMGain * 0.72974));
  }
#else
  if (uLit > 0.5 && !glow && !(textured && unlit)) {
    vec3 n = vec3(0.0);
    if (uUseLM < 0.5 || untextured) {
      n = normalize(cross(dFdx(vPos), dFdy(vPos)));
      if (dot(n, uEye - vPos) < 0.0) n = -n;
    }
    if (uUseLM > 0.5 && uLMGain > 0.0) {
      col = litDisplay(toDisplay(col) * texture(uLM, vUV).rgb * uLMGain);
    } else {
      vec3 light;
      if (uUseLM > 0.5) {
        // SLM1 / SLM2 store irradiance as (linear / 2)^(1/2.2).
        light = pow(texture(uLM, vUV).rgb, vec3(2.2)) * 2.0 * uExposure;
      } else {
        float skylight = 0.42 + 0.12 * n.z;
        light = vec3(skylight + 0.5 * max(dot(n, normalize(vec3(0.45, 0.3, 0.84))), 0.0));
      }
      // (black stays black, as in game: tools/toolsblack around surf_kitsune)
      vec3 diffuse = linearColor(col);
      col = displayColor(diffuse * light);
    }
    if (untextured && !checker) {
      vec3 a = abs(n);
      vec2 uv = a.z > a.x && a.z > a.y ? vPos.xy : a.x > a.y ? vPos.yz : vPos.xz;
      vec2 g = abs(fract(uv / 128.0 - 0.5) - 0.5) / max(fwidth(uv / 128.0), vec2(0.00001));
      col *= 1.0 - 0.09 * (1.0 - min(min(g.x, g.y), 1.0));
    }
  } else if (uPropTex > 0.5 && textured) {
    if (uLMGain > 0.0 && !unlit && (bits & 16) == 0) {
      col = litDisplay(toDisplay(col) * toDisplay(vLight) * uLMGain);
    } else if (!unlit) {
      vec3 albedo = linearColor(col);
      vec3 lit = albedo * linearColor(vLight) * 2.0 * uGain;
      // The image's alpha masks self-illumination on lamps and crystals.
      if ((bits & 16) != 0) lit = mix(lit, albedo, texel.a);
      col = displayColor(lit);
    }
  } else if (uGain != 1.0) {
    col = displayColor(linearColor(col) * uGain);
  }
#endif
  float d = length(uEye - vPos);
  float fog = 0.0;
  vec3 fogCol = uSky;
  if (uFogMode < 0.5) fog = 1.0 - exp(-d / uFog);
  else if (uFogMode < 1.5) {
    fog = clamp((d - uFogParams.x) / max(uFogParams.y - uFogParams.x, 1.0), 0.0, uFogParams.z);
    fogCol = uFogColor;
  }
  float near = 1.0 - fog;
#ifdef MODEL
  if (uPremul > 0.5) {
    outColor = glow ? vec4(col * near, 0.0) : vec4(mix(fogCol, col, near) * texel.a, texel.a);
    return;
  }
#else
  if (uPremul > 0.5) {
    // see-through: a glow adds its light (fading out with distance instead of into the sky),
    // a see-through image covers by its alpha, glass and water by the pass's
    if (glow) {
      outColor = vec4(col * near, 0.0);
      return;
    }
    float a = textured && mode > 0.5 ? texel.a : uAlpha;
    col = mix(fogCol, col, near);
    outColor = vec4(col * a, a);
    return;
  }
#endif
  col = mix(fogCol, col, near);
  outColor = vec4(col, uAlpha);
}`;
  const SKY_VS = `#version 300 es
out vec2 vScreen;
void main() {
  vScreen = vec2((gl_VertexID == 1) ? 3.0 : -1.0, (gl_VertexID == 2) ? 3.0 : -1.0);
  gl_Position = vec4(vScreen, 1.0, 1.0);
}`;
  const AA_FS = `#version 300 es
precision highp float;
in vec2 vScreen;
uniform highp sampler2D uFrame;
uniform bool uAA;
uniform float uSharp;
out vec4 outColor;
float luma(vec3 c) { return dot(c, vec3(0.299, 0.587, 0.114)); }
void main() {
  vec2 uv = vScreen * 0.5 + 0.5;
  vec2 px = 1.0 / vec2(textureSize(uFrame, 0));
  vec4 center = texture(uFrame, uv);
  vec4 sharp = center;
  if (uSharp > 0.0) {
    vec3 n = textureOffset(uFrame, uv, ivec2(0, -1)).rgb, s = textureOffset(uFrame, uv, ivec2(0, 1)).rgb;
    vec3 w = textureOffset(uFrame, uv, ivec2(-1, 0)).rgb, e = textureOffset(uFrame, uv, ivec2(1, 0)).rgb;
    vec3 mn = min(center.rgb, min(min(n, s), min(w, e))), mx = max(center.rgb, max(max(n, s), max(w, e)));
    vec3 amp = sqrt(clamp(min(mn, 1.0 - mx) / max(mx, vec3(1.0 / 256.0)), 0.0, 1.0));
    vec3 k = amp * (-0.2 * uSharp);
    sharp.rgb = clamp((center.rgb + (n + s + w + e) * k) / (1.0 + 4.0 * k), 0.0, 1.0);
  }
  if (!uAA) {
    outColor = sharp;
    return;
  }
  float a = luma(textureOffset(uFrame, uv, ivec2(-1, -1)).rgb);
  float b = luma(textureOffset(uFrame, uv, ivec2( 1, -1)).rgb);
  float c = luma(textureOffset(uFrame, uv, ivec2(-1,  1)).rgb);
  float d = luma(textureOffset(uFrame, uv, ivec2( 1,  1)).rgb);
  float lo = min(luma(center.rgb), min(min(a, b), min(c, d)));
  float hi = max(luma(center.rgb), max(max(a, b), max(c, d)));
  if (hi - lo < max(0.045, hi * 0.125)) {
    outColor = sharp;
    return;
  }
  vec2 along = vec2(c + d - a - b, a + c - b - d);
  float bias = max(0.008, (a + b + c + d) * 0.03125);
  along = clamp(along / (min(abs(along.x), abs(along.y)) + bias), -6.0, 6.0) * px;
  vec4 pair = 0.5 * (textureLod(uFrame, uv - along / 6.0, 0.0) + textureLod(uFrame, uv + along / 6.0, 0.0));
  vec4 wide = 0.5 * pair + 0.25 * (textureLod(uFrame, uv - along * 0.5, 0.0) + textureLod(uFrame, uv + along * 0.5, 0.0));
  float y = luma(wide.rgb);
  // (texture detail the edge filter softened gets its sharpening back; a strong
  // edge gets almost none, as sharpening fades where a neighbour is near black or white)
  outColor = mix(center, y < lo || y > hi ? pair : wide, 0.78) + vec4(sharp.rgb - center.rgb, 0.0);
}`;
  const SPRITE_VS = `#version 300 es
layout(location=0) in vec3 aAt;
layout(location=1) in vec2 aSize;
layout(location=2) in vec4 aColor;
layout(location=3) in vec2 aKind;
uniform mat4 uMVP;
uniform vec3 uEye, uRight, uUp;
out vec2 vUV;
flat out vec4 vColor;
flat out vec2 vKind;
void main() {
  vec2 corner = vec2(gl_VertexID & 1, gl_VertexID >> 1);
  vec3 to = uEye - aAt;
  float far = max(length(to), 1.0), near = min(min(max(aSize.x * 0.25, 8.0), 64.0), far * 0.5);
  float size = (aKind.y > 1.5 ? far / 200.0 : 1.0) * (far - near) / far;
  vec3 p = aAt + to / far * near + (uRight * (corner.x - 0.5) * aSize.x + uUp * (corner.y - 0.5) * aSize.y) * size;
  vUV = vec2(corner.x, 1.0 - corner.y);
  vColor = aColor;
  vKind = aKind;
  gl_Position = uMVP * vec4(p, 1.0);
}`;
  const SPRITE_FS = `#version 300 es
precision highp float;
precision highp sampler2DArray;
uniform sampler2DArray uPictures;
in vec2 vUV;
flat in vec4 vColor;
flat in vec2 vKind;
out vec4 outColor;
void main() {
  vec4 c = texture(uPictures, vec3(vUV, max(vKind.x, 0.0)));
  if (vKind.x < -0.5) c = vec4(vec3(pow(max(0.0, 1.0 - length(vUV - 0.5) * 2.0), 2.0)), 1.0);
  float a = c.a * vColor.a;
  outColor = vec4(c.rgb * vColor.rgb * a, vKind.y > 0.5 ? 0.0 : a);
}`;
  const SKY_FS = `#version 300 es
precision highp float;
in vec2 vScreen;
uniform mat3 uBasis;
uniform highp sampler2DArray uFaces;
uniform bool uPacked;
// (the HD sky's level for this screen: from its size and the field of view, as the
// faces' seams would pick a far too small one by the rate of change)
uniform float uSkyLod;
out vec4 outColor;
void main() {
  vec3 d = normalize(uBasis * vec3(vScreen, 1.0)), a = abs(d);
  vec3 rgb;
  if (uPacked) {
    vec2 uv;
    float layer;
    if (a.x >= a.y && a.x >= a.z) {
      uv = vec2(-sign(d.x) * d.y, -d.z) / a.x;
      layer = d.x > 0.0 ? 0.0 : 1.0;
    } else if (a.y >= a.z) {
      uv = vec2(sign(d.y) * d.x, -d.z) / a.y;
      layer = d.y > 0.0 ? 2.0 : 3.0;
    } else {
      uv = vec2(-d.y, sign(d.z) * d.x) / a.z;
      layer = d.z > 0.0 ? 4.0 : 5.0;
    }
    rgb = textureLod(uFaces, vec3(0.5 + 0.5 * uv, layer), uSkyLod).rgb;
  } else {
    rgb = mix(vec3(0.47, 0.54, 0.61), vec3(0.12, 0.20, 0.31), smoothstep(-0.06, 0.85, d.z));
    rgb *= mix(0.65, 1.0, smoothstep(-0.65, 0.0, d.z));
  }
  outColor = vec4(rgb, 1.0);
}`;
  function perspective(fovy, aspect, near, far) {
    const f = 1 / Math.tan(fovy / 2), nf = 1 / (near - far);
    return [f / aspect, 0, 0, 0, 0, f, 0, 0, 0, 0, (far + near) * nf, -1, 0, 0, 2 * far * near * nf, 0];
  }
  function lookAt(eye, fwd) {
    const f = norm(fwd);
    let s = norm(cross(f, [0, 0, 1]));
    if (!isFinite(s[0])) s = [1, 0, 0];
    const u = cross(s, f);
    return [s[0], u[0], -f[0], 0, s[1], u[1], -f[1], 0, s[2], u[2], -f[2], 0, -dot(s, eye), -dot(u, eye), dot(f, eye), 1];
  }
  function mul(a, b) {
    const o = new Array(16);
    for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
    return o;
  }
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const norm = (a) => {
    const l = Math.hypot(a[0], a[1], a[2]);
    return [a[0] / l, a[1] / l, a[2] / l];
  };
  const dirOf = (yaw, pitch) => {
    const y = yaw * Math.PI / 180, p = pitch * Math.PI / 180;
    return [Math.cos(p) * Math.cos(y), Math.cos(p) * Math.sin(y), -Math.sin(p)];
  };
  function spatialIndices(pos, indices, solid) {
    const n = Math.floor(solid / 3);
    if (n < 1024) return indices;
    const spread = (v) => {
      v = (v | v << 16) & 50331903;
      v = (v | v << 8) & 50393103;
      v = (v | v << 4) & 51130563;
      return (v | v << 2) & 153391689;
    };
    const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
    for (let i = 0; i < pos.length; i += 3) for (let k = 0; k < 3; k++) {
      lo[k] = Math.min(lo[k], pos[i + k]);
      hi[k] = Math.max(hi[k], pos[i + k]);
    }
    const scale = hi.map((v, k) => 1023 / (3 * Math.max(1, v - lo[k])));
    const keys = new Uint32Array(n), counts = new Uint32Array(1024);
    let order = new Uint32Array(n), tmp = new Uint32Array(n);
    for (let i = 0; i < n; i++) {
      const a = indices[3 * i] * 3, b = indices[3 * i + 1] * 3, c = indices[3 * i + 2] * 3;
      let code = 0;
      for (let k = 0; k < 3; k++) code |= spread((pos[a + k] + pos[b + k] + pos[c + k] - 3 * lo[k]) * scale[k] | 0) << k;
      keys[i] = code;
      order[i] = i;
    }
    for (let shift = 0; shift < 30; shift += 10) {
      counts.fill(0);
      for (let i = 0; i < n; i++) counts[keys[i] >>> shift & 1023]++;
      for (let k = 1; k < counts.length; k++) counts[k] += counts[k - 1];
      for (let i = n - 1; i >= 0; i--) tmp[--counts[keys[order[i]] >>> shift & 1023]] = order[i];
      [order, tmp] = [tmp, order];
    }
    const out = indices.slice();
    for (let i = 0; i < n; i++) {
      const j = order[i] * 3;
      out[i * 3] = indices[j];
      out[i * 3 + 1] = indices[j + 1];
      out[i * 3 + 2] = indices[j + 2];
    }
    return out;
  }
  function readVisibility(buf, at) {
    if (at % 4 || buf.byteLength < at + 8) return null;
    const dv = new DataView(buf, at);
    const n = dv.getUint32(4, true);
    if (dv.getUint32(0, true) !== 827740243 || n < 2 || n > 32768 || at + 8 + n * 28 >= buf.byteLength) return null;
    const data = buf.slice(at + 8);
    const boxes = new Float32Array(data, 0, n * 6), starts = new Uint32Array(data, n * 24, n);
    const rows = new Uint8Array(data, n * 28), visible = new Uint8Array(Math.ceil(n / 8));
    let inside = new Uint32Array(32), candidates = new Uint32Array(32);
    let previous = 0, count = 0, valid = false, generation = 0;
    let x, y, z;
    function contains(b, k) {
      return x >= b[k] - 8 && y >= b[k + 1] - 8 && z >= b[k + 2] - 8 && x <= b[k + 3] + 8 && y <= b[k + 4] + 8 && z <= b[k + 5] + 8;
    }
    function find(node) {
      if (count > 32 || !contains(node.b, 0)) return;
      if (node.left) {
        find(node.left);
        find(node.right);
      } else for (let j = node.first; j < node.last; j++) {
        const i = order[j];
        if (contains(boxes, i * 6)) {
          if (count === 32) {
            count++;
            return;
          }
          candidates[count++] = i;
        }
      }
    }
    function update(eye) {
      x = eye[0];
      y = eye[1];
      z = eye[2];
      count = 0;
      find(root);
      if (count > 32) count = 0;
      if (count === previous) {
        let i = 0;
        while (i < count && candidates[i] === inside[i]) i++;
        if (i === count) return;
      }
      const tmp = inside;
      inside = candidates;
      candidates = tmp;
      previous = count;
      generation++;
      valid = false;
      if (!count) return;
      visible.fill(0);
      for (let k = 0; k < count; k++) {
        const i = inside[k];
        let p = starts[i];
        for (let j = 0; j < visible.length; ) {
          if (p >= rows.length) return;
          const b = rows[p++];
          if (b) visible[j++] |= b;
          else {
            if (!rows[p]) return;
            j += rows[p++];
          }
        }
        visible[i >> 3] |= 1 << (i & 7);
      }
      valid = true;
    }
    const order = Uint32Array.from({ length: n }, (_, i) => i);
    function tree(first, last) {
      const b = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
      for (let j = first; j < last; j++) {
        const i = order[j] * 6;
        for (let k = 0; k < 3; k++) {
          b[k] = Math.min(b[k], boxes[i + k]);
          b[k + 3] = Math.max(b[k + 3], boxes[i + k + 3]);
        }
      }
      if (last - first <= 12) return { b, first, last };
      let axis = 0;
      for (let k = 1; k < 3; k++) if (b[k + 3] - b[k] > b[axis + 3] - b[axis]) axis = k;
      const centre = (i) => boxes[i * 6 + axis] + boxes[i * 6 + axis + 3];
      order.subarray(first, last).sort((a, b2) => centre(a) - centre(b2));
      const mid = first + last >> 1;
      return { b, left: tree(first, mid), right: tree(mid, last) };
    }
    const root = tree(0, n);
    function attach(ranges) {
      if (!ranges) return;
      const { bounds, ends } = ranges;
      const ids = [], offsets = new Uint32Array(ends.length + 1), hidden = new Uint8Array(ends.length);
      let x0, y0, z0, x1, y1, z1, limit;
      const touches = (a, k) => a[k] <= x1 && a[k + 3] >= x0 && a[k + 1] <= y1 && a[k + 4] >= y0 && a[k + 2] <= z1 && a[k + 5] >= z0;
      const visit = (node) => {
        if (ids.length >= limit || !touches(node.b, 0)) return;
        if (node.left) {
          visit(node.left);
          visit(node.right);
        } else for (let j = node.first; j < node.last; j++) {
          if (touches(boxes, order[j] * 6)) ids.push(order[j]);
        }
      };
      for (let i = 0; i < ends.length; i++) {
        const b = i * 6;
        x0 = bounds[b] - 32;
        y0 = bounds[b + 1] - 32;
        z0 = bounds[b + 2] - 32;
        x1 = bounds[b + 3] + 32;
        y1 = bounds[b + 4] + 32;
        z1 = bounds[b + 5] + 32;
        limit = ids.length + 96;
        visit(root);
        if (ids.length >= limit) ids.length = offsets[i];
        offsets[i + 1] = ids.length;
      }
      let last = -1;
      ranges.hidden = () => {
        if (!valid) return null;
        if (generation === last) return hidden;
        last = generation;
        for (let i = 0; i < hidden.length; i++) {
          const end = offsets[i + 1];
          let j = offsets[i];
          hidden[i] = j < end ? 1 : 0;
          for (; j < end; j++) {
            const c = ids[j];
            if (visible[c >> 3] & 1 << (c & 7)) {
              hidden[i] = 0;
              break;
            }
          }
        }
        return hidden;
      };
    }
    return { update, attach, get generation() {
      return generation;
    } };
  }
  function terrainMesh(pos, source, solid, batch) {
    const grids = [];
    let ordinary = solid, extra = 0;
    scan: for (let i = 0; i < solid; i += 3) {
      const base = source[i], side = source[i + 1] - base;
      if (side !== 9 && side !== 17) continue;
      const n = side - 1, size = 6 * n * n;
      if (i + size > solid || base + side * side > pos.length / 3) continue;
      let at2 = i;
      for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
        const v = base + y * side + x;
        if (source[at2++] !== v || source[at2++] !== v + side || source[at2++] !== v + 1 || source[at2++] !== v + 1 || source[at2++] !== v + side || source[at2++] !== v + side + 1) continue scan;
      }
      grids.push({ i, size, side, base });
      ordinary -= size;
      extra += (n * n / 2 + 2 * n) * 3;
      i += size - 3;
    }
    if (!grids.length) {
      const indices2 = spatialIndices(pos, source, solid);
      return { indices: indices2, gpu: indices2, ranges: mapRanges(pos, indices2, 0, solid, batch) };
    }
    const gpu = new Uint32Array(source.length + extra);
    const indices = gpu.subarray(0, source.length);
    const groups = Math.ceil(ordinary / batch);
    const ends = new Uint32Array(groups + grids.length);
    const lod = new Uint32Array(grids.length + 1), error = new Float32Array(grids.length);
    for (let i = 0; i < groups; i++) ends[i] = Math.min(ordinary, (i + 1) * batch);
    let from = 0, to = 0, full = ordinary, at = source.length;
    function half(a, b, c, ab, ac) {
      const p = ab ? (a + b) / 2 : a, q = ac ? (a + c) / 2 : a;
      if (ab && ac) {
        gpu[at++] = a;
        gpu[at++] = p;
        gpu[at++] = q;
      }
      if (ac) {
        gpu[at++] = p;
        gpu[at++] = b;
        gpu[at++] = q;
      } else if (ab) {
        gpu[at++] = a;
        gpu[at++] = p;
        gpu[at++] = c;
      }
      gpu[at++] = ac ? q : p;
      gpu[at++] = b;
      gpu[at++] = c;
    }
    for (let j = 0; j < grids.length; j++) {
      const { i, size, side, base } = grids[j], n = side - 1;
      indices.set(source.subarray(from, i), to);
      to += i - from;
      from = i + size;
      indices.set(source.subarray(i, from), full);
      ends[groups + j] = full += size;
      lod[j] = at;
      for (let y = 0; y < n; y += 2) for (let x = 0; x < n; x += 2) {
        const a = base + y * side + x, b = a + 2 * side, c = a + 2;
        half(a, b, c, x === 0, y === 0);
        half(b + 2, c, b, x + 2 === n, y + 2 === n);
      }
      let worst = 0;
      for (let y = 1; y < n; y++) for (let x = 1; x < n; x++) {
        if (!((x | y) & 1)) continue;
        const v = (base + y * side + x) * 3, step = ((y & 1) * side - (x & 1)) * 3;
        let squared = 0;
        for (let k = v; k < v + 3; k++) {
          const d = pos[k] - (pos[k - step] + pos[k + step]) * 0.5;
          squared += d * d;
        }
        worst = Math.max(worst, squared);
      }
      error[j] = Math.sqrt(worst);
    }
    lod[grids.length] = at;
    indices.set(source.subarray(from, solid), to);
    indices.set(source.subarray(solid), solid);
    if (ordinary) indices.set(spatialIndices(pos, indices.subarray(0, ordinary), ordinary));
    const ranges = mapRanges(pos, indices, 0, solid, batch, true, ends);
    ranges.terrain = { groups, lod, error };
    return { indices, gpu, ranges };
  }
  function distantPatch(bounds, b, eye, pixels, error) {
    let distance = 0, span = 0;
    for (let k = 0; k < 3; k++) {
      const lo = bounds[b + k], hi = bounds[b + k + 3];
      const d = Math.max(0, lo - eye[k], eye[k] - hi);
      distance += d * d;
      span = Math.max(span, hi - lo);
    }
    const threshold = pixels * Math.max(error / 1.5, span / 42);
    return distance > threshold * threshold;
  }
  function mapRanges(pos, indices, first, limit, batch = 256 * 3, force = false, cuts = null) {
    if (limit <= first || !force && limit - first <= batch * 2) return null;
    const count = cuts ? cuts.length : Math.ceil((limit - first) / batch);
    const bounds = new Float32Array(count * 6), ends = cuts || new Uint32Array(count);
    for (let group = 0; group < count; group++) {
      const end = cuts ? cuts[group] : Math.min(first + batch, limit);
      let x0 = Infinity, y0 = Infinity, z0 = Infinity, x1 = -Infinity, y1 = -Infinity, z1 = -Infinity;
      for (let i = first; i < end; i++) {
        const p = indices[i] * 3, x = pos[p], y = pos[p + 1], z = pos[p + 2];
        x0 = Math.min(x0, x);
        x1 = Math.max(x1, x);
        y0 = Math.min(y0, y);
        y1 = Math.max(y1, y);
        z0 = Math.min(z0, z);
        z1 = Math.max(z1, z);
      }
      bounds.set([x0, y0, z0, x1, y1, z1], group * 6);
      ends[group] = end;
      first = end;
    }
    return { bounds, ends };
  }
  function glassStacks(pos, indices, first, ids, dense) {
    if (indices.length - first < 17 * 6 || indices.length - first > 3 * 65536) return null;
    const groups = /* @__PURE__ */ new Map();
    for (let i = first; i + 5 < indices.length; i += 3) {
      const id = ids[indices[i]];
      if (!dense(id)) continue;
      let axis = 0;
      const a = indices[i] * 3, b = indices[i + 1] * 3, c = indices[i + 2] * 3;
      while (axis < 3 && (pos[a + axis] !== pos[b + axis] || pos[a + axis] !== pos[c + axis])) axis++;
      if (axis === 3) continue;
      const u = (axis + 1) % 3, v = (axis + 2) % 3, depth = pos[a + axis];
      const x0 = Math.min(pos[a + u], pos[b + u], pos[c + u]), x1 = Math.max(pos[a + u], pos[b + u], pos[c + u]);
      const y0 = Math.min(pos[a + v], pos[b + v], pos[c + v]), y1 = Math.max(pos[a + v], pos[b + v], pos[c + v]);
      if (x1 - x0 < 32 || y1 - y0 < 32) continue;
      let left = 0, right = 0;
      for (let j = 0; j < 6; j++) {
        const k = indices[i + j] * 3, x = pos[k + u], y = pos[k + v];
        if (ids[indices[i + j]] !== id || pos[k + axis] !== depth || x !== x0 && x !== x1 || y !== y0 && y !== y1) {
          left = 0;
          break;
        }
        const bit = 1 << (x === x1 ? 1 : 0) + (y === y1 ? 2 : 0);
        if (j < 3) left |= bit;
        else right |= bit;
      }
      if ((left | right) !== 15 || (left & right) !== 9 && (left & right) !== 6) continue;
      const key = [id, axis, x0, x1, y0, y1].join(",");
      if (!groups.has(key)) groups.set(key, { axis, u, v, x0, x1, y0, y1, faces: [] });
      groups.get(key).faces.push({ depth, index: (i - first) / 3 });
      i += 3;
    }
    const stacks = [...groups.values()].filter((g) => g.faces.length > 16);
    if (!stacks.length) return null;
    const covered = new Uint8Array((indices.length - first) / 3);
    const low = new Float64Array(16), high = new Float64Array(16);
    return (eye, near, hidden, room) => {
      covered.fill(0);
      for (const { axis, u, v, x0, x1, y0, y1, faces } of stacks) {
        if (eye[u] <= x0 || eye[u] >= x1 || eye[v] <= y0 || eye[v] >= y1) continue;
        const overlapsRoom = room && x1 >= room[u] - 1 && x0 <= room[u + 3] + 1 && y1 >= room[v] - 1 && y0 <= room[v + 3] + 1;
        low.fill(Infinity);
        high.fill(Infinity);
        for (let i = faces.length - 1; i >= 0; i--) {
          const { depth, index } = faces[i];
          const d = Math.abs(eye[axis] - depth);
          if (d < near || hidden?.[index] || hidden?.[index + 1]) continue;
          if (overlapsRoom && depth >= room[axis] - 1 && depth <= room[axis + 3] + 1) continue;
          const side = depth < eye[axis] ? low : high;
          if (d > side[15]) {
            covered[index] = covered[index + 1] = 1;
          } else {
            let k = 15;
            while (k && side[k - 1] > d) {
              side[k] = side[k - 1];
              k--;
            }
            side[k] = d;
          }
        }
      }
      return covered;
    };
  }
  function packedGlass(gl, world) {
    const buffer = gl.createBuffer();
    if (!buffer) return null;
    const first = world.solid;
    const source = world.indices.slice(first, world.count);
    const list = new Uint32Array(source.length);
    let length = 0;
    const pack = (n, counts, offsets) => {
      let at = 0, changed = false;
      for (let i = 0; i < n; i++) {
        const start = offsets[i] / 4 - first, end = start + counts[i];
        for (let j = start; j < end; j++) {
          if (list[at] !== source[j]) changed = true;
          list[at++] = source[j];
        }
      }
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, buffer);
      if (changed || at !== length) {
        gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, list, gl.STREAM_DRAW, 0, at);
        length = at;
        pack.sent = at;
      }
      gl.drawElements(gl.TRIANGLES, at, gl.UNSIGNED_INT, 0);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, world.ib);
    };
    pack.sent = 0;
    return pack;
  }
  function setClipPlanes(planes, matrix) {
    for (let i = 0; i < 6; i++) {
      const axis = i >> 1, sign = i & 1 ? -1 : 1;
      for (let j = 0; j < 4; j++) planes[i * 4 + j] = matrix[j * 4 + 3] + sign * matrix[j * 4 + axis];
      const p = i * 4;
      planes[p + 3] += Math.hypot(planes[p], planes[p + 1], planes[p + 2]);
    }
  }
  function outside(bounds, b, planes) {
    for (let p = 0; p < 24; p += 4) {
      const x = planes[p], y = planes[p + 1], z = planes[p + 2];
      const support = x * bounds[b + (x < 0 ? 0 : 3)] + y * bounds[b + (y < 0 ? 1 : 4)] + z * bounds[b + (z < 0 ? 2 : 5)];
      if (support + planes[p + 3] < 0) return true;
    }
    return false;
  }
  function locate(m, t) {
    const T = m.t;
    if (t <= T[0]) return [0, 0];
    if (t >= T[T.length - 1]) return [T.length - 1, 0];
    let lo = 0, hi = T.length - 1;
    while (hi - lo > 1) {
      const mid = lo + hi >> 1;
      if (T[mid] <= t) lo = mid;
      else hi = mid;
    }
    const span = T[hi] - T[lo];
    return [lo, span > 0 ? (t - T[lo]) / span : 0];
  }
  const angleDelta = (a, b) => ((b - a) % 360 + 540) % 360 - 180;
  const cutBetween = (m, i, j) => Math.hypot(m.x[j] - m.x[i], m.y[j] - m.y[i], m.z[j] - m.z[i]) >= 200;
  function smooth(a, b, before, after, f) {
    const delta = b - a;
    const tangent = (d) => delta * d > 0 ? 2 * d * delta / (d + delta) : 0;
    const s = tangent(before), e = tangent(after);
    return a + f * (s + f * (3 * delta - 2 * s - e + f * (s + e - 2 * delta)));
  }
  function transientTeleport(m, i) {
    if (i < 1 || i + 2 >= m.t.length) return false;
    return cutBetween(m, i - 1, i) && cutBetween(m, i, i + 1) && !cutBetween(m, i + 1, i + 2) && Math.hypot(m.vx[i], m.vy[i]) < 1;
  }
  function sample(m, t) {
    const [i, fraction] = locate(m, t);
    const j = Math.min(i + 1, m.t.length - 1);
    const f = fraction && !cutBetween(m, i, j) ? fraction : 0;
    const prev = f && i > 0 && !cutBetween(m, i - 1, i) ? i - 1 : i;
    const next = f && j + 1 < m.t.length && !cutBetween(m, j, j + 1) ? j + 1 : j;
    const pose = !f && transientTeleport(m, i) ? j : i;
    const curve = (k, wrapped = false) => {
      const v = m[k];
      if (!f) return v[pose];
      const diff = (a, b) => wrapped ? angleDelta(v[a], v[b]) : v[b] - v[a];
      const d = diff(i, j);
      return smooth(v[i], v[i] + d, prev === i ? d : diff(prev, i), next === j ? d : diff(j, next), f);
    };
    const linear = (k) => m[k][i] + (m[k][j] - m[k][i]) * f;
    return { i, pos: [curve("x"), curve("y"), curve("z")], vel: [linear("vx"), linear("vy"), linear("vz")], yaw: curve("yaw", true), pitch: curve("pitch"), keys: m.keys[i] };
  }
  function cameraView(m) {
    const n = m.t.length, radius = Math.max(1, Math.min(6, Math.round(0.03 / (m.interval || 0.015))));
    const yaw = Float64Array.from(m.yaw), pitch = Float64Array.from(m.pitch);
    const cut = new Uint8Array(n);
    for (let i = 1; i < n; i++) cut[i] = cutBetween(m, i - 1, i) || Math.abs(angleDelta(m.yaw[i - 1], m.yaw[i])) > 8 || Math.abs(m.pitch[i] - m.pitch[i - 1]) > 8;
    for (let i = 1; i < n - 1; i++) {
      let y = 0, p = 0, sum = radius + 1;
      for (let d = 1; d <= radius && d <= i && i + d < n; d++) {
        if (cut[i - d + 1] || cut[i + d]) break;
        const w = radius + 1 - d;
        y += w * (angleDelta(m.yaw[i], m.yaw[i - d]) + angleDelta(m.yaw[i], m.yaw[i + d]));
        p += w * (m.pitch[i - d] + m.pitch[i + d] - 2 * m.pitch[i]);
        sum += 2 * w;
      }
      const weight = sum / (sum * sum + 16 * (y * y + p * p));
      yaw[i] += y * weight;
      pitch[i] += p * weight;
    }
    return { ...m, yaw, pitch };
  }
  const GRAVITY = 800, RAMP_AIR = 0.12;
  function hudStats(m) {
    const n = m.t.length, sync = new Float32Array(n), energy = new Float32Array(n), state = new Uint8Array(n), ramps = [];
    let turning = 0, perfect = 0;
    let z0 = 0, v0 = 0, airFrom = -Infinity, zLow = Infinity;
    for (let i = 0; i < n; i++) {
      const ground = i > 0 && m.vz[i] === 0 && m.vz[i - 1] === 0;
      if (m.t[i] >= 0 && m.z[i] < zLow) zLow = m.z[i];
      if (ground) state[i] = 2;
      else if (i > 0 && !cutBetween(m, i - 1, i)) {
        const dt = m.t[i] - m.t[i - 1];
        const off = m.vz[i] - m.vz[i - 1] + GRAVITY * dt;
        const jump = m.vz[i] - m.vz[i - 1] > 200 && m.vz[i] > 200 && m.vz[i] < 400;
        state[i] = dt > 0 && Math.abs(off) > Math.max(4, GRAVITY * dt * 0.35) && !jump ? 1 : 0;
      }
      if (state[i] === 0) {
        if (i === 0 || state[i - 1] !== 0) airFrom = m.t[i];
      } else if (state[i] === 1 && i > 0 && state[i - 1] === 0 && m.t[i] - airFrom >= RAMP_AIR && m.t[i] >= 0) ramps.push(i);
      if (i > 0 && m.t[i] >= 0 && !ground) {
        const turn = angleDelta(m.yaw[i - 1], m.yaw[i]);
        const left = (m.keys[i] & 12) === 4, right = (m.keys[i] & 12) === 8;
        if (turn > 0) turning++, left && perfect++;
        else if (turn < 0) turning++, right && perfect++;
      }
      sync[i] = turning ? 100 * perfect / turning : 0;
      const v2 = m.vx[i] * m.vx[i] + m.vy[i] * m.vy[i] + m.vz[i] * m.vz[i];
      const jumped = i > 0 && (m.jumpKey ? !!(m.keys[i] & 16) && !(m.keys[i - 1] & 16) : m.vz[i] - m.vz[i - 1] > 200 && m.vz[i] > 200 && m.vz[i] < 400);
      if (i === 0 || ground || jumped || m.t[i] < 0 || cutBetween(m, i - 1, i)) {
        z0 = m.z[i];
        v0 = Math.sqrt(v2);
      }
      energy[i] = Math.sqrt(Math.max(0, v2 + 2 * GRAVITY * (m.z[i] - z0))) - v0;
    }
    return { sync, energy, state, ramps, zLow: Number.isFinite(zLow) ? zLow : 0 };
  }
  function surfStyles(m, stages = []) {
    const n = m.t.length, out = new Uint8Array(n);
    let run = 7, part = 7, from = 0, next = 0, facing = 0, single = 0, mixed = 0, since = 0;
    const drop = (bit) => {
      run &= ~bit;
      part &= ~bit;
    };
    for (let i = 0; i < n; i++) {
      const t = m.t[i], k = m.keys[i];
      while (next < stages.length && stages[next] <= t) {
        from = stages[next++];
        part = 7;
        facing = single = mixed = since = 0;
      }
      if (t >= 0) {
        const counts = t > 0.7 && t - from > 0.7, side = k & 12, along = k & 3;
        const speed = Math.hypot(m.vx[i], m.vy[i]);
        if (k & 15 && speed > 0) {
          const off = Math.abs(angleDelta(Math.atan2(m.vy[i], m.vx[i]) * 180 / Math.PI, m.yaw[i]));
          if (off < 100 && speed > 100) {
            if (counts && ++facing > 10) drop(4);
          } else facing = 0;
        }
        if (side && counts) drop(1);
        if (t - since > 1.7) {
          since = t;
          mixed = 0;
        }
        if (side && along && along !== 3) {
          if (single) mixed++;
          single = 0;
          if (mixed > 4) drop(2);
        } else if ((side || along) && counts && ++single > 19) drop(2);
      }
      out[i] = run | part << 3;
    }
    return out;
  }
  function strafeGains(m) {
    const n = m.t.length, share = new Float32Array(n), gain = new Float32Array(n), end = new Float32Array(n);
    let at = -1, dir = 0, best = 0, S = -1, G = 0, E = -1;
    const xy = (i) => Math.hypot(m.vx[i], m.vy[i]);
    for (let i = 0; i < n; i++) {
      const side = m.keys[i] & 4 ? 1 : m.keys[i] & 8 ? -1 : 0;
      const air = i > 0 && !(m.vz[i] === 0 && m.vz[i - 1] === 0) && !cutBetween(m, i - 1, i);
      if (at >= 0 && (side !== dir || !air || i === n - 1)) {
        if (i - at >= 5 && best > 0) {
          G = xy(i - 1) - xy(at);
          S = Math.max(0, Math.min(1, G / best));
          E = m.t[i];
        }
        at = -1;
      }
      if (at < 0 && side && air) {
        at = i;
        dir = side;
        best = 0;
      }
      if (at >= 0) best += Math.hypot(xy(i), 30) - xy(i);
      share[i] = S;
      gain[i] = G;
      end[i] = E;
    }
    return { share, gain, end };
  }
  const speedOf = (m, i, mode) => mode === "z" ? Math.abs(m.vz[i]) : mode === "xyz" ? Math.hypot(m.vx[i], m.vy[i], m.vz[i]) : Math.hypot(m.vx[i], m.vy[i]);
  function jumpTimes(m) {
    const out = [];
    if (m.jumpKey) {
      for (let i = 1; i < m.t.length; i++) if (m.keys[i] & 16 && !(m.keys[i - 1] & 16)) out.push(m.t[i]);
      return out;
    }
    for (let i = 1; i < m.t.length; i++) if (m.vz[i] - m.vz[i - 1] > 200 && m.vz[i] > 200 && m.vz[i] < 400) out.push(m.t[i]);
    return out;
  }
  function gapTable(me, wr, anchors) {
    const n = me.t.length, out = new Float64Array(n).fill(NaN), W = wr.t.length;
    if (!W || !n) return out;
    const pts = [[0, 0], ...anchors, [me.runTime, wr.runTime]].filter(([a, b]) => Number.isFinite(a) && Number.isFinite(b)).sort((p, q) => p[0] - q[0]);
    const splits = [];
    for (const p of pts) {
      const last = splits[splits.length - 1];
      if (!last || p[0] > last[0] && p[1] > last[1]) splits.push(p);
    }
    const back = Math.ceil(0.3 / (wr.interval || 0.01)), ahead = Math.ceil(2.5 / (wr.interval || 0.01)), FAR = 700;
    const d2 = (i, j) => {
      const dx = me.x[i] - wr.x[j], dy = me.y[i] - wr.y[j], dz = me.z[i] - wr.z[j];
      return dx * dx + dy * dy + dz * dz;
    };
    const along = (i, j) => {
      const ax = wr.x[j + 1] - wr.x[j], ay = wr.y[j + 1] - wr.y[j], az = wr.z[j + 1] - wr.z[j];
      const len = ax * ax + ay * ay + az * az;
      if (len < 1e-6 || cutBetween(wr, j, j + 1)) return null;
      const f = Math.max(0, Math.min(1, ((me.x[i] - wr.x[j]) * ax + (me.y[i] - wr.y[j]) * ay + (me.z[i] - wr.z[j]) * az) / len));
      const dx = me.x[i] - wr.x[j] - ax * f, dy = me.y[i] - wr.y[j] - ay * f, dz = me.z[i] - wr.z[j] - az * f;
      return [f, dx * dx + dy * dy + dz * dz];
    };
    for (let k = 0; k + 1 < splits.length; k++) {
      const [a0, b0] = splits[k], [a1, b1] = splits[k + 1];
      const lo = locate(wr, b0)[0], hi = Math.min(W - 1, locate(wr, b1)[0] + 1);
      let i = locate(me, a0)[0];
      if (me.t[i] < a0) i++;
      let c = -1, first = -1, last = -1, mine = 0, matched = 0;
      const start = i;
      for (; i < n && me.t[i] < a1 + 1e-9; i++) {
        if (me.t[i] < 0) continue;
        const full = c < 0 || i > 0 && cutBetween(me, i - 1, i);
        const from = full ? lo : Math.max(lo, c - back), to = full ? hi : Math.min(hi, c + ahead);
        let best = Infinity;
        for (let j = from; j <= to; j++) {
          const d = d2(i, j);
          if (d < best) best = d, c = j;
        }
        mine++;
        if (best > FAR * FAR || i + 1 < n && cutBetween(me, i, i + 1)) {
          c = -1;
          continue;
        }
        matched++;
        if (first < 0) first = i;
        last = i;
        let time = wr.t[c];
        const after = c < hi ? along(i, c) : null, before = c > lo ? along(i, c - 1) : null;
        if (after && (!before || after[1] <= before[1])) time = wr.t[c] + (wr.t[c + 1] - wr.t[c]) * after[0];
        else if (before) time = wr.t[c - 1] + (wr.t[c] - wr.t[c - 1]) * before[0];
        out[i] = Math.max(b0, Math.min(b1, time));
      }
      if (first < 0 || matched < mine * 0.85) {
        for (let k2 = start; k2 < i; k2++) if (me.t[k2] >= 0) out[k2] = b0 + (me.t[k2] - a0) * (b1 - b0) / (a1 - a0);
        continue;
      }
      const g0 = me.t[first] - out[first], g1 = me.t[last] - out[last];
      const r0 = a0 - b0 - g0, r1 = a1 - b1 - g1, span = me.t[last] - me.t[first];
      let held = NaN;
      for (let k2 = start; k2 < i; k2++) {
        if (me.t[k2] < 0) continue;
        if (Number.isNaN(out[k2])) {
          if (k2 < first) out[k2] = me.t[k2] - (me.t[first] - out[first] + r0);
          else if (!Number.isNaN(held)) out[k2] = me.t[k2] - held;
          continue;
        }
        const f = span > 0 ? (me.t[k2] - me.t[first]) / span : 0;
        out[k2] -= r0 + (r1 - r0) * f;
        held = me.t[k2] - out[k2];
      }
    }
    return out;
  }
  function headingTable(m) {
    const n = m.t.length, sx = new Float64Array(n + 1), sy = new Float64Array(n + 1), since = new Int32Array(n);
    for (let i = 0; i < n; i++) {
      sx[i + 1] = sx[i] + m.vx[i];
      sy[i + 1] = sy[i] + m.vy[i];
      since[i] = i > 0 && !cutBetween(m, i - 1, i) ? since[i - 1] : i;
    }
    const span = Math.max(1, Math.round(0.5 / (m.interval || 0.01)));
    const at = (i) => {
      const k = Math.max(since[i], i - span + 1), cnt = i - k + 1;
      const vx = (sx[i + 1] - sx[k]) / cnt, vy = (sy[i + 1] - sy[k]) / cnt;
      const sp = Math.hypot(vx, vy), w = Math.max(0, Math.min(1, (sp - 60) / 240));
      const ly = m.yaw[i] * Math.PI / 180;
      const hx = (sp > 1e-6 ? vx / sp : 0) * w + Math.cos(ly) * (1 - w), hy = (sp > 1e-6 ? vy / sp : 0) * w + Math.sin(ly) * (1 - w);
      return Math.hypot(hx, hy) > 1e-6 ? Math.atan2(hy, hx) * 180 / Math.PI : m.yaw[i];
    };
    const angle = Float64Array.from({ length: n }, (_, i) => at(i));
    return (t) => {
      const [i, f] = locate(m, t);
      const j = Math.min(i + 1, n - 1);
      if (!f || since[j] !== since[i]) return angle[transientTeleport(m, i) ? j : i];
      const a = angle[i], d = angleDelta(a, angle[j]);
      const before = since[i] < i ? angleDelta(angle[i - 1], a) : d;
      const after = j + 1 < n && since[j + 1] === since[i] ? angleDelta(angle[j], angle[j + 1]) : d;
      return smooth(a, a + d, before, after, f);
    };
  }
  const numberFormat = new Intl.NumberFormat("en-US");
  const fmt = (n) => numberFormat.format(Math.round(n));
  const hudClock = (t) => {
    const neg = t < 0;
    t = Math.abs(t);
    const m = Math.floor(t / 60);
    const s = t - m * 60;
    return `${neg ? "-" : ""}${String(m).padStart(2, "0")}:${s.toFixed(2).padStart(5, "0")}`;
  };
  const signedGap = (d, digits = 2) => `${d > 0 ? "+" : d < 0 ? "−" : "±"}${Math.abs(d).toFixed(digits)}`;
  const el = (tag, cls, text) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  };
  const MIN_SCALE = 0.4, BUDGET_MIN = 18e3 * 3, BUDGET_MAX = 9e5 * 3;
  const BASE_PIXELS = 256e4, MAX_PIXELS = 3840 * 2160;
  const QUALITY_PRESETS = { low: { scale: 0.55, lean: true, budget: 12e4, aa: false, pixels: BASE_PIXELS }, medium: { scale: 0.75, lean: false, budget: 28e4 * 3, aa: false, pixels: BASE_PIXELS }, high: { scale: 1, lean: false, budget: BUDGET_MAX, aa: false, pixels: BASE_PIXELS }, max: { scale: 1, lean: false, budget: BUDGET_MAX, aa: true, pixels: MAX_PIXELS } };
  const EASE_SCALE = [1, 1, 0.9, 0.8, 0.8, 0.7, 0.6], EASE_PROPS = [1, 1, 0.8, 0.6, 0.6, 0.5, 0.45], EASE_CHEAP = [0, 0, 0, 0, 1, 1, 1];
  const SOFT_SCALE = [1, 1, 1, 1, 0.85, 0.7, 0.55], SOFT_PROPS = [1, 1, 1, 0.6, 0.55, 0.5, 0.45], SOFT_CHEAP = [0, 0, 1, 1, 1, 1, 1];
  const SOFT_FLOOR = 2;
  function stepUpCost(soft, level) {
    const scale = soft ? SOFT_SCALE : EASE_SCALE, cheap = soft ? SOFT_CHEAP : EASE_CHEAP;
    const props = soft ? SOFT_PROPS : EASE_PROPS;
    let r = (scale[level - 1] / scale[level]) ** 2;
    if (props[level] < props[level - 1]) r *= 1 + (props[level - 1] / props[level] - 1) / 2;
    if (cheap[level] && !cheap[level - 1]) r *= 2.3;
    if (level === 1) r *= 1.2;
    return r;
  }
  const easeSteps = (soft) => soft ? SOFT_SCALE.length - 1 : EASE_SCALE.length - 1;
  function initialBudget(saved, preferFPS) {
    return { scale: Number.isFinite(saved?.s) ? Math.min(1, Math.max(MIN_SCALE, saved.s)) : 1, budget: Number.isFinite(saved?.b) ? Math.min(BUDGET_MAX, Math.max(BUDGET_MIN, saved.b)) : 28e4 * 3, pixels: BASE_PIXELS, aa: false, preferFPS, lean: false, resume: 0 };
  }
  function frameBudget(saved, preferFPS = false) {
    const state = initialBudget(saved, preferFPS);
    let last = null, lastStep = -Infinity, trial = null, retry = 0, delay = 8e3;
    let n = 0, late = 0, veryLate = 0, elapsed = 0, fastSince = null, maxProps = 0, stalls = 0;
    let pace = Infinity, longest = 0, slipping = 0, steady = 0, capped = 0, slower = 0;
    let probeAfter = 0, climbAfter = 0, loaded = 0, cost = 0, samples = 0, useIdle = true;
    let leanHelps = true;
    function reset() {
      n = late = veryLate = elapsed = maxProps = longest = 0;
    }
    state.reset = () => {
      reset();
      last = fastSince = null;
      if (trial?.down) Object.assign(state, { scale: trial.scale, lean: trial.lean });
      trial = null;
      pace = Infinity;
      slipping = steady = capped = slower = loaded = cost = samples = stalls = 0;
    };
    state.tick = (now, propCost, nativePixels = BASE_PIXELS, canAA = true, idlePeriod = Infinity) => {
      if (!Number.isFinite(now) || last !== null && now <= last) return false;
      const dt = last === null ? 0 : now - last;
      if (dt > 1e3) state.reset();
      last = now;
      if (!dt || dt > 1e3 || now - lastStep < 120) return false;
      n++;
      elapsed += Math.min(65, dt);
      if (dt > 36) late++;
      if (dt > 46) veryLate++;
      longest = Math.max(longest, Math.min(65, dt));
      maxProps = Math.max(maxProps, propCost);
      stalls = dt >= 85 ? stalls + 1 : 0;
      const blocked = n >= 3 && stalls >= 3;
      const urgent = blocked || n >= 4 && veryLate * 4 >= 3 * n;
      const slow = urgent || n >= 8 && (veryLate * 3 >= n || late >= 2 && elapsed > 35 * n);
      if (!slow && (n < 12 || elapsed < 150)) return false;
      const mean = elapsed / n;
      const typical = (elapsed - longest) / (n - 1);
      if (mean < 19) pace = Math.min(pace, mean);
      const best = useIdle ? Math.min(pace, idlePeriod) : pace;
      const goal = preferFPS ? best : Number.isFinite(best) ? Math.max(1e3 / 60, best) : 1e3 / 60;
      const target = typical < 31.5 ? Math.min(pace, goal) : pace;
      slipping = typical > target * 1.08 ? slipping + elapsed : 0;
      steady = mean < 19 && typical <= target * 1.055 ? steady + elapsed : 0;
      slower = typical > pace * 1.055 ? slower + elapsed : 0;
      if (steady >= 8e3) delay = 8e3;
      if (slower >= 3e3 && !state.aa && state.pixels === BASE_PIXELS && !trial) {
        pace = mean < 19 ? mean : Infinity;
        slower = 0;
      }
      capped = mean >= 25 && mean <= 35 && !late ? capped + elapsed : 0;
      if (mean >= 26 || late >= 2 || slipping) fastSince = null;
      else fastSince ??= now - elapsed;
      let { scale, budget, pixels, aa, lean } = state;
      const extra = aa || pixels > BASE_PIXELS;
      if (state.pack) {
        if (slow || slipping >= 300 || !extra && !trial && typical < 31.5 && typical > goal * 1.12 && loaded + elapsed >= 500) {
          if (state.pack.lighten()) {
            reset();
            slipping = loaded = stalls = 0;
            lastStep = now;
            return false;
          }
        } else if (steady >= 300 || capped >= 500) state.pack.steady(now);
      }
      if (trial?.down) {
        cost += elapsed - longest;
        samples += n - 1;
        if (!slow && cost < 450) {
          reset();
          return false;
        }
        if (slow || cost / samples > trial.down * 0.93) {
          if (lean !== trial.lean) {
            leanHelps = false;
            probeAfter = now + 500;
          } else {
            probeAfter = now + 2e4;
            useIdle = false;
          }
          scale = trial.scale;
          lean = trial.lean;
        } else {
          probeAfter = now + 500;
          climbAfter = now + 6e3;
        }
        trial = null;
        loaded = slipping = steady = 0;
      } else {
        if (trial && now - lastStep > 2e3) trial = null;
        loaded = !extra && !trial && typical < 31.5 && typical > goal * 1.12 ? loaded + elapsed : 0;
      }
      if (slow || (extra || trial && typical > trial.before * 1.08) && slipping >= 300) {
        if (extra || trial) {
          retry = now + delay;
          delay = Math.min(9e4, delay * 2);
        }
        if (extra) {
          if (urgent) {
            aa = false;
            pixels = BASE_PIXELS;
          } else if (aa) aa = false;
          else pixels = Math.max(BASE_PIXELS, Math.round(pixels / 1.5));
        } else if (trial) {
          scale = trial.scale;
          budget = trial.budget;
          lean = trial.lean;
        } else {
          lean = true;
          scale = Math.max(MIN_SCALE, scale * (blocked ? 0.55 : urgent ? 0.72 : 0.86));
          if (maxProps > BUDGET_MIN) budget = Math.max(BUDGET_MIN, Math.min(budget, maxProps) * (blocked ? 0.35 : urgent ? 0.58 : 0.8));
        }
        trial = null;
      } else if (loaded >= 500 && now > probeAfter && (!lean && leanHelps || scale > (preferFPS ? 0.62 : 0.72))) {
        trial = { scale, budget, lean, down: typical };
        if (!lean && leanHelps) lean = true;
        else scale = Math.max(preferFPS ? 0.62 : 0.72, scale * 0.85);
        cost = samples = 0;
      } else if (now > retry && now > climbAfter && !trial && scale === state.scale && (capped >= 6e3 || fastSince !== null && now - fastSince >= (state.resume > scale ? 600 : 2400))) {
        if (lean && scale >= 0.62) lean = false;
        else if (scale < 1) {
          lean = false;
          scale = Math.min(1, Math.max(scale + 0.1, state.resume));
        } else if (maxProps >= budget && budget < BUDGET_MAX) budget = Math.min(BUDGET_MAX, budget * 1.25);
        else if (!preferFPS && steady >= 2300) {
          if (pixels < Math.min(nativePixels, MAX_PIXELS)) pixels = Math.min(MAX_PIXELS, pixels * 1.5);
          else if (canAA) aa = true;
        }
        if (scale !== state.scale || budget !== state.budget || lean !== state.lean) trial = { scale: state.scale, budget: state.budget, lean: state.lean, before: typical };
      }
      reset();
      if (scale === state.scale && budget === state.budget && pixels === state.pixels && aa === state.aa && lean === state.lean) return false;
      Object.assign(state, { scale, budget, pixels, aa, lean, resume: 0 });
      fastSince = null;
      slipping = steady = capped = loaded = stalls = 0;
      lastStep = now;
      return true;
    };
    return state;
  }
  const RETRY_MS = 3e3;
  function sixtyBudget(saved, hz = 60) {
    const state = initialBudget(saved, true);
    let due = 0, last = null, callback = null, nextStep = 0;
    let n, elapsed, longest, demand, quick, stable, slow, trial;
    let retry = 0, delay = RETRY_MS, probing = false, restore = 0;
    let hold = 0, holdFor = 1e3, checks = 0, fits = 0, drawnAt = null, counted = true;
    let parked = 0, halfEase = 0, eased = 0, easeWait = 2500;
    let roomChecks = 0, roomFits = 0;
    state.roomMs = 0;
    state.room = (done) => {
      if (done == null) return;
      roomChecks++;
      if (done) roomFits++;
    };
    let rate = hz, screen2 = Infinity, gaps = new Float64Array(8), gapAt = 0;
    state.fallback = false;
    state.rate = hz;
    state.ease = 0;
    state.fixed = false;
    state.soft = false;
    function settle(period, fromPlayback = false) {
      if (hz <= 60 || !(period < screen2) || fromPlayback && screen2 === Infinity) return;
      screen2 = period;
      const seen = 1040 / period;
      rate = state.rate = Math.min(hz, SCREEN_RATES.findLast((r) => r <= seen) ?? 60);
    }
    function clear() {
      n = elapsed = longest = demand = quick = 0;
    }
    state.reset = () => {
      clear();
      last = callback = trial = null;
      due = stable = slow = 0;
      probing = false;
    };
    state.reset();
    state.allows = (now) => {
      if (!Number.isFinite(now)) return true;
      if (callback !== null && now - callback > 1e3) state.reset();
      if (callback !== null && now > callback && now - callback < 19) quick++;
      if (hz > 60 && callback !== null && now > callback) {
        gaps[gapAt++ % 8] = now - callback;
        if (gapAt >= 8) settle(gaps.reduce((a, b) => a + b) / 8, true);
      }
      callback = now;
      return now + 0.55 >= due;
    };
    function fallback(now) {
      if (probing) {
        delay = Math.min(16e3, 2 * delay);
        holdFor = Math.min(8e3, 2 * holdFor);
      }
      state.fallback = true;
      retry = now + delay;
      hold = now + holdFor;
      probing = false;
      slow = stable = checks = fits = 0;
      if (state.fixed && !state.soft) {
        parked = Math.max(parked, state.ease);
        state.ease = halfEase;
      }
      due = now + 2e3 / rate;
    }
    state.idle = (now, drained) => {
      if (!state.fallback || probing || counted || drawnAt === null || drained == null) return;
      if (now - drawnAt < 1e3 / rate - 1.5) return;
      counted = true;
      checks++;
      if (drained) fits++;
    };
    state.tick = (now, propCost, pixels, canAA, idlePeriod) => {
      if (!Number.isFinite(now) || last !== null && now <= last) return false;
      if (Number.isFinite(idlePeriod)) settle(idlePeriod);
      const limited = state.fallback && !probing;
      const low = rate / 2;
      const period = 1e3 / (limited ? low : rate);
      const dt = last === null ? 0 : now - last;
      last = now;
      drawnAt = now;
      counted = false;
      due = (!due || now - due >= period - 0.55 ? now : due) + period;
      if (!dt || now < nextStep) return false;
      n++;
      elapsed += Math.min(100, dt);
      longest = Math.max(longest, Math.min(100, dt));
      demand = Math.max(demand, propCost);
      if (n < 5 || n < 18 && elapsed < 290) return false;
      const mean = (elapsed - longest) / (n - 1), span = elapsed;
      const props = demand, fastCallbacks = quick >= n / 2;
      clear();
      if (limited) {
        stable = mean < 1065 / low && fastCallbacks ? stable + span : 0;
        const room = checks >= 20 && fits >= 0.9 * checks;
        if (now >= hold && stable >= 600 && (room || now >= retry && stable >= 1e3)) {
          probing = true;
          stable = checks = fits = 0;
          due = now + 1e3 / rate;
          if (state.fixed && parked) {
            halfEase = state.ease;
            state.ease = parked;
            parked = 0;
            return true;
          }
          return false;
        }
        if (mean < 1080 / low) return false;
      }
      const missed = mean > 1056 / rate;
      const ms = rate > 60 ? mean * rate / 60 : mean;
      if (state.pack) {
        if (missed && state.pack.lighten()) {
          slow = stable = 0;
          nextStep = now + 120;
          return false;
        }
        if (!missed) state.pack.steady(now);
      }
      if (probing) {
        if (missed) fallback(now);
        else if ((stable += span) >= 800) {
          probing = state.fallback = false;
          delay = RETRY_MS;
          holdFor = 1e3;
          halfEase = 0;
          stable = 0;
        }
        return false;
      }
      if (missed) {
        stable = 0;
        slow += span;
        if (rate > 30 && !limited && !fastCallbacks && idlePeriod >= 31 && idlePeriod <= 35 && mean > 31 && mean < 35) {
          if (slow >= 1100) fallback(now);
          return false;
        }
        const undo = state.fixed && eased && now - eased < 2500;
        if (!undo && mean < 1260 / rate && slow < (state.fixed ? 250 : 540)) return false;
        if (state.fixed) {
          if (state.ease < easeSteps(state.soft)) {
            if (undo) easeWait = Math.min(6e4, 3 * easeWait);
            eased = 0;
            const need = ms / (1e3 / 60) * 1.05, top2 = easeSteps(state.soft);
            let saved2 = stepUpCost(state.soft, ++state.ease);
            while (saved2 < need && state.ease < top2) saved2 *= stepUpCost(state.soft, ++state.ease);
            roomChecks = roomFits = 0;
            state.roomMs = 0;
            if (limited) halfEase = state.ease;
          } else {
            if (ms < 20) slow = 0;
            else if (hz > 30 && !limited && slow >= 1400) fallback(now);
            return false;
          }
        } else if (trial) {
          Object.assign(state, trial);
          trial = null;
          restore = now + 12e3;
        } else if (state.scale > MIN_SCALE || props > BUDGET_MIN && state.budget > BUDGET_MIN) {
          const factor = ms > 45 ? 0.64 : ms > 25 ? 0.78 : 0.9;
          state.lean = true;
          state.scale = Math.max(MIN_SCALE, state.scale * factor);
          if (props > BUDGET_MIN) state.budget = Math.max(BUDGET_MIN, Math.min(props, state.budget) * factor * factor);
        } else {
          if (ms < 20) slow = 0;
          else if (hz > 30 && !limited && slow >= 1400) fallback(now);
          return false;
        }
      } else if (state.fixed) {
        slow = 0;
        stable += span;
        if (eased && now - eased >= 3e3) {
          eased = 0;
          easeWait = 2500;
        }
        const floor = state.soft ? SOFT_FLOOR : 0;
        state.roomMs = state.ease > floor ? 0.9 * 1e3 / rate / stepUpCost(state.soft, state.ease) : 0;
        if (state.ease <= floor || stable < easeWait) return false;
        if (roomChecks && (roomChecks < 30 || roomFits < 0.95 * roomChecks)) {
          if (roomChecks >= 120) roomChecks = roomFits = 0;
          return false;
        }
        state.ease--;
        eased = now;
        roomChecks = roomFits = 0;
        state.roomMs = 0;
      } else {
        slow = 0;
        stable += span;
        if (stable >= 1500) trial = null;
        if (stable < (state.resume > state.scale ? 600 : 3e3) || now < restore) return false;
        trial = { scale: state.scale, budget: state.budget, lean: state.lean };
        if (state.lean && state.scale >= 0.62) state.lean = false;
        else if (state.scale < 1) {
          state.lean = false;
          state.scale = Math.min(1, Math.max(state.scale + 0.08, state.resume));
        } else if (props >= state.budget && state.budget < BUDGET_MAX) state.budget = Math.min(BUDGET_MAX, state.budget * 1.25);
        else {
          trial = null;
          return false;
        }
      }
      nextStep = now + 120;
      slow = stable = 0;
      state.resume = 0;
      return true;
    };
    return state;
  }
  function propLimit(budget, sky, scale, mode) {
    if (budget >= BUDGET_MAX) return budget;
    const tight = scale <= 0.55 && mode === "60";
    if (sky) return Math.max(tight ? 9e3 : 24e3, budget * (tight ? 0.16 : 0.4));
    return tight ? Math.max(24e3, budget * 0.5) : budget;
  }
  function frameQueue(gl) {
    const pending = [];
    let enabled = !!gl.fenceSync, waitingSince = null;
    function reset() {
      for (const sync of pending) gl.deleteSync(sync);
      pending.length = 0;
      waitingSince = null;
    }
    function ready(now, limit = 2, timeout = 1200) {
      if (!enabled) return true;
      while (pending.length >= limit) {
        const status = gl.clientWaitSync(pending[0], 0, 0);
        if (status === gl.TIMEOUT_EXPIRED) {
          waitingSince ??= now;
          if (now - waitingSince < timeout) return false;
          reset();
        } else if (status === gl.WAIT_FAILED) {
          enabled = false;
          reset();
        } else {
          gl.deleteSync(pending.shift());
          waitingSince = null;
        }
      }
      return true;
    }
    function mark() {
      if (!enabled) return;
      const fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      if (fence) pending.push(fence);
      else {
        enabled = false;
        reset();
      }
    }
    function drained() {
      if (!enabled) return null;
      if (!pending.length) return true;
      const status = gl.clientWaitSync(pending[pending.length - 1], 0, 0);
      return status === gl.ALREADY_SIGNALED || status === gl.CONDITION_SATISFIED;
    }
    return { ready, mark, reset, drained, stalled: (now) => waitingSince !== null && now - waitingSince > 300, waited: (now) => waitingSince === null ? 0 : now - waitingSince };
  }
  function previewQueue(paint) {
    let frame = 0, timer = 0, due = 0, sharp = false;
    function cancel() {
      cancelAnimationFrame(frame);
      clearTimeout(timer);
      frame = timer = 0;
    }
    function request(still = false) {
      if (!still && timer) due = performance.now() + 180;
      sharp = still;
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        if (paint(sharp) === false) request(sharp);
      });
    }
    function finish() {
      timer = 0;
      const wait = due - performance.now();
      if (wait > 0) timer = setTimeout(finish, wait);
      else request(true);
    }
    function settle() {
      if (frame) cancelAnimationFrame(frame);
      frame = 0;
      due = performance.now() + 180;
      if (!timer) timer = setTimeout(finish, 180);
    }
    return { request, settle, cancel };
  }
  function clipClock() {
    let next;
    const step = 1e3 / 60;
    return (now) => {
      if (!Number.isFinite(now)) return true;
      if (next !== void 0 && now + 0.5 < next) return false;
      if (next === void 0 || now - next >= step) next = now;
      next += step;
      return true;
    };
  }
  function pictureRatio(w, h, dpr, limit, scale, maxSide) {
    const area = Math.max(1, w * h);
    const native = Math.min(dpr, maxSide / Math.max(1, w, h), Math.sqrt(limit / area));
    return Math.min(native, Math.max(native * scale, Math.sqrt(36864 / area)));
  }
  function renderTarget(gl, w, h) {
    const fb = gl.createFramebuffer(), colour = gl.createTexture(), depth = gl.createRenderbuffer();
    const release = () => {
      gl.deleteFramebuffer(fb);
      gl.deleteTexture(colour);
      gl.deleteRenderbuffer(depth);
    };
    if (fb && colour && depth) {
      gl.activeTexture(gl.TEXTURE7);
      gl.bindTexture(gl.TEXTURE_2D, colour);
      gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, w, h);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.bindTexture(gl.TEXTURE_2D, null);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindRenderbuffer(gl.RENDERBUFFER, depth);
      gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, w, h);
      gl.bindRenderbuffer(gl.RENDERBUFFER, null);
      gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, colour, 0);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, depth);
      const ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      if (ok) return { fb, colour, w, h, release };
    }
    release();
    return null;
  }
  function warmSpans(size, add) {
    const chunk = 48 * 3, count = 64;
    if (size <= count * chunk) return size ? add(0, 0, size) : 0;
    let batches = 0;
    for (let i = 0; i < count; i++) {
      const first = 3 * Math.floor((size - chunk) * i / (3 * (count - 1)));
      batches = add(batches, first, first + chunk);
    }
    return batches;
  }
  function warmPose(m, t) {
    for (let i = locate(m, t)[0] + 1; i < m.t.length; i++) {
      if (cutBetween(m, i - 1, i)) return sample(m, m.t[i]);
    }
    return sample(m, t + 5);
  }
  function create(stage, { move, wr = null, wrName = "", wrAnchors = [], stageLabel = () => "", zones = [], about = {}, onLost, onReload, onCompare, onStage, onToggle, onSeek, loop, ghostSource, isPlaying = () => false, linkSettings = null, shareLink = null, onLinkDone }) {
    const canvas = el("canvas", "r3-canvas");
    canvas.setAttribute("aria-label", "the run, in first person");
    const contextStart = performance.now();
    const gl = canvas.getContext("webgl2", { antialias: false, powerPreference: "high-performance" });
    const contextMs = performance.now() - contextStart;
    if (!gl) throw new Error("your browser can't draw 3D (no WebGL2)");
    const opts = loadOpts();
    const outside2 = () => opts.free || opts.chase || opts.fly;
    const fromLink = linkSettings ? decodeLinkOpts(linkSettings) : null;
    let usingLink = !!fromLink;
    if (fromLink) {
      Object.assign(opts, fromLink);
      if (opts.free && opts.chase) opts.chase = false;
    }
    const dbg = { draws: 0, frames: 0, js: 0, held: 0, wait: 0, gap: 0, last: 0, shown: 0 };
    let frameNotes = /* @__PURE__ */ new Set(), lastNotes = "", lastEye = null, lastArea = -1, lastEase = 0, lastHalf = false, waterWas = false, waterOn = false, eyeAt = 0, typicalGap = 0;
    const drawElements = gl.drawElements.bind(gl), getExtension = gl.getExtension.bind(gl);
    gl.drawElements = (...a) => {
      dbg.draws++;
      return drawElements(...a);
    };
    gl.getExtension = (name) => {
      const ext = getExtension(name);
      if (name === "WEBGL_multi_draw" && ext && !ext.counted) {
        const multiDraw = ext.multiDrawElementsWEBGL.bind(ext);
        ext.multiDrawElementsWEBGL = (...a) => {
          dbg.draws += a[6];
          return multiDraw(...a);
        };
        ext.counted = true;
      }
      return ext;
    };
    const rendererInfo = getExtension("WEBGL_debug_renderer_info");
    const softGL = (() => {
      try {
        const probe = document.createElement("canvas").getContext("webgl2", { failIfMajorPerformanceCaveat: true });
        probe?.getExtension("WEBGL_lose_context")?.loseContext();
        return !probe;
      } catch {
        return null;
      }
    })();
    const report = { v: 1, map: move.map || "", started: (/* @__PURE__ */ new Date()).toISOString(), closed: false, browser: navigator.userAgent.slice(0, 200), gpu: String(rendererInfo ? gl.getParameter(rendererInfo.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER)).slice(0, 160), multiDraw: !!getExtension("WEBGL_multi_draw"), bc1: !!getExtension("WEBGL_compressed_texture_s3tc"), dpr: window.devicePixelRatio || 1, screen: `${screen.width}x${screen.height}`, slowGL: softGL, samples: [], events: [] };
    const previousReport = (() => {
      try {
        const old = JSON.parse(localStorage.getItem(REPORT_KEY) || "null");
        return old && !old.closed && old.samples?.length >= 3 ? old : null;
      } catch {
        return null;
      }
    })();
    let reportSaved = 0;
    function keepReport(force = false) {
      const now = performance.now();
      if (!force && now - reportSaved < 3e3) return;
      reportSaved = now;
      try {
        localStorage.setItem(REPORT_KEY, JSON.stringify(report));
      } catch {
      }
    }
    const reportEvent = (what) => {
      report.events.push({ at: Math.round(performance.now() - contextStart), what });
      if (report.events.length > 30) report.events.shift();
      keepReport(true);
    };
    async function sendReport(data) {
      const res = await fetch("/api/surf?report=1", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) });
      const answer = await res.json().catch(() => ({}));
      if (!res.ok || !answer.sent) throw new Error(answer.error || `HTTP ${res.status}`);
    }
    const sh = (type, src) => {
      const s = gl.createShader(type);
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
      return s;
    };
    const POOL_UNITS = [5, 8, 9, 10], PROP_POOL_UNITS = [11, 12, 13, 14];
    function sceneProgram(fragment) {
      const prog2 = gl.createProgram();
      gl.attachShader(prog2, sh(gl.VERTEX_SHADER, VS));
      gl.attachShader(prog2, sh(gl.FRAGMENT_SHADER, fragment));
      gl.bindAttribLocation(prog2, 0, "aPos");
      gl.bindAttribLocation(prog2, 1, "aCol");
      gl.bindAttribLocation(prog2, 2, "aUV");
      gl.linkProgram(prog2);
      if (!gl.getProgramParameter(prog2, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog2));
      const U2 = {};
      for (const n of ["uMVP", "uOffset", "uEye", "uSky", "uFog", "uLit", "uAlpha", "uLM", "uUseLM", "uLMGain", "uExposure", "uGain", "uMaterials", "uChecker", "uStandIn", "uStandOff", "uPremul", "uPropTex", "uUVScale", "uScale", "uFogMode", "uFogParams", "uFogColor", "uHide", "uHideMin", "uHideMax", "uSharpLayers", "uPool0", "uPool1", "uPool2", "uPool3", "uPoolEnd", "uPoolSide", "uScene", "uScreen", "uTime", "uWater", "uWaterA", "uWaterB", "uDepth", "uDepthK"]) U2[n] = gl.getUniformLocation(prog2, n);
      gl.useProgram(prog2);
      gl.uniform1f(U2.uExposure, 1);
      gl.uniform1f(U2.uGain, 1);
      gl.uniform1f(U2.uPremul, 0);
      gl.uniform1f(U2.uPropTex, 0);
      gl.uniform1f(U2.uUVScale, 1);
      gl.uniform1f(U2.uScale, 1);
      gl.uniform1f(U2.uFogMode, 0);
      gl.uniform1f(U2.uHide, 0);
      gl.uniform1f(U2.uSharpLayers, 0);
      POOL_UNITS.forEach((unit, i) => gl.uniform1i(U2[`uPool${i}`], unit));
      gl.uniform1i(U2.uScene, 6);
      gl.uniform1i(U2.uDepth, 15);
      gl.uniform1f(U2.uWater, 0);
      return { prog: prog2, U: U2 };
    }
    const poolFlag = (n) => FS.replace("#version 300 es", `#version 300 es
#define POOLS ${n}`);
    let full = sceneProgram(FS), fullPools = 1;
    let detailed = full, baked = null, model = null;
    function setPools(U2, set, units) {
      const list = set?.list || [], last = set?.ends.at(-1) || 0;
      gl.uniform1f(U2.uSharpLayers, last);
      gl.uniform4fv(U2.uPoolEnd, [0, 1, 2, 3].map((i) => set?.ends[i] ?? last));
      gl.uniform4fv(U2.uPoolSide, [0, 1, 2, 3].map((i) => list[i]?.side || 1));
      units.forEach((unit, i) => gl.uniform1i(U2[`uPool${i}`], unit));
    }
    function prepareBaked() {
      if (!lightmap || !map || baked) return;
      const variant = (flags2) => sceneProgram(FS.replace("#version 300 es", "#version 300 es" + flags2));
      try {
        if (props?.tex) {
          model = variant(`
#define BAKED
#define MODEL
#define POOLS ${props.pools?.list.length || 0}`);
          gl.uniform1i(model.U.uMaterials, 4);
          setPools(model.U, props.pools, PROP_POOL_UNITS);
          gl.uniform1f(model.U.uPropTex, 1);
          gl.uniform1f(model.U.uUVScale, 1 / props.uvScale);
          gl.uniform1f(model.U.uAlpha, 1);
          gl.uniform1f(model.U.uFog, 24e3);
        }
      } catch {
      }
      let flags = "";
      if (!map.layers2) flags += "\n#define NO_BLEND";
      if (!map.details) flags += "\n#define NO_DETAIL";
      if (!map.seamless) flags += "\n#define NO_SEAMLESS";
      if (!water) flags += "\n#define NO_WATER";
      if (!standInLayer) flags += "\n#define NO_PATTERN";
      flags += `
#define POOLS ${Math.max(pools?.list.length || 0, model ? 0 : props?.pools?.list.length || 0)}`;
      const opaque = !map.masked && !atm?.sky;
      if (opaque && (!props?.tex || model)) flags += "\n#define NO_CLIP";
      try {
        if (flags) detailed = variant(flags);
      } catch {
      }
      try {
        baked = variant("\n#define BAKED" + (map.details ? "\n#define NO_DETAIL" : "") + (softGL === true && map.seamless ? "\n#define NO_SEAMLESS" : "") + flags);
      } catch {
      }
      gl.useProgram(prog);
    }
    let { prog, U } = full;
    const depthProg = gl.createProgram();
    gl.attachShader(depthProg, sh(gl.VERTEX_SHADER, DEPTH_VS));
    gl.attachShader(depthProg, sh(gl.FRAGMENT_SHADER, DEPTH_FS));
    gl.bindAttribLocation(depthProg, 0, "aPos");
    gl.linkProgram(depthProg);
    if (!gl.getProgramParameter(depthProg, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(depthProg));
    const DU = {};
    for (const n of ["uMVP", "uOffset", "uScale", "uHide", "uHideMin", "uHideMax"]) DU[n] = gl.getUniformLocation(depthProg, n);
    gl.useProgram(depthProg);
    gl.uniform3f(DU.uOffset, 0, 0, 0);
    gl.uniform1f(DU.uScale, 1);
    gl.useProgram(prog);
    const maxSide = Math.min(gl.getParameter(gl.MAX_TEXTURE_SIZE), gl.getParameter(gl.MAX_RENDERBUFFER_SIZE), ...gl.getParameter(gl.MAX_VIEWPORT_DIMS));
    const mobile = matchMedia("(pointer: coarse)").matches || navigator.deviceMemory < 4;
    const pixelLimit = mobile ? 3686400 : MAX_PIXELS;
    const SHARPEN = 0.8;
    let aaProgram = null, aaTarget = null, aaUniforms = null, postAA = false, postSharp = 0;
    let roomTarget = null;
    try {
      aaProgram = gl.createProgram();
      gl.attachShader(aaProgram, sh(gl.VERTEX_SHADER, SKY_VS));
      gl.attachShader(aaProgram, sh(gl.FRAGMENT_SHADER, AA_FS));
      gl.linkProgram(aaProgram);
      if (!gl.getProgramParameter(aaProgram, gl.LINK_STATUS)) throw new Error("edge filter unavailable");
      gl.useProgram(aaProgram);
      gl.uniform1i(gl.getUniformLocation(aaProgram, "uFrame"), 7);
      aaUniforms = { aa: gl.getUniformLocation(aaProgram, "uAA"), sharp: gl.getUniformLocation(aaProgram, "uSharp") };
    } catch {
      if (aaProgram) gl.deleteProgram(aaProgram);
      aaProgram = null;
    }
    gl.useProgram(prog);
    function beginPicture(still) {
      postAA = !!quality.aa;
      postSharp = postAA || still ? SHARPEN : 0;
      const post = postAA || postSharp > 0;
      if (aaTarget && (!post || aaTarget.w !== canvas.width || aaTarget.h !== canvas.height)) {
        aaTarget.release();
        aaTarget = null;
      }
      if (!post || !aaProgram) return;
      if (!aaTarget) frameNotes.add("edge filter buffer");
      aaTarget ||= renderTarget(gl, canvas.width, canvas.height);
      if (aaTarget) gl.bindFramebuffer(gl.FRAMEBUFFER, aaTarget.fb);
      else {
        gl.deleteProgram(aaProgram);
        aaProgram = null;
        quality.aa = false;
      }
    }
    function present(target) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.activeTexture(gl.TEXTURE7);
      gl.bindTexture(gl.TEXTURE_2D, target.colour);
      gl.useProgram(aaProgram);
      gl.uniform1i(aaUniforms.aa, postAA ? 1 : 0);
      gl.uniform1f(aaUniforms.sharp, postSharp);
      gl.bindVertexArray(null);
      gl.disable(gl.DEPTH_TEST);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.enable(gl.DEPTH_TEST);
      gl.bindTexture(gl.TEXTURE_2D, null);
      gl.activeTexture(gl.TEXTURE0);
      gl.useProgram(prog);
    }
    let horizon = [0.47, 0.54, 0.61];
    const UPLOAD_BYTES = 8 * 1024 * 1024, CHUNK = 1024 * 1024;
    const uploads = [];
    let pumpFrame = 0, idleWaiters = [], uploadRedraw = false, preparing = true;
    function nextTick(fn) {
      let done = false;
      const run = () => {
        if (done) return;
        done = true;
        cancelAnimationFrame(raf);
        clearTimeout(timer);
        fn();
      };
      const raf = requestAnimationFrame(run), timer = setTimeout(run, preparing ? 8 : 100);
      return () => {
        done = true;
        cancelAnimationFrame(raf);
        clearTimeout(timer);
      };
    }
    function upload(job) {
      uploads.push(job);
      if (!pumpFrame) pumpFrame = nextTick(pump);
    }
    function* arrayMips(tex, size, layers) {
      const levels = 1 + Math.log2(size), scratch = gl.createTexture(), fb = gl.createFramebuffer();
      gl.activeTexture(gl.TEXTURE0 + uploadUnit);
      gl.bindTexture(gl.TEXTURE_2D, scratch);
      gl.texStorage2D(gl.TEXTURE_2D, levels, gl.RGBA8, size, size);
      gl.bindTexture(gl.TEXTURE_2D, null);
      try {
        for (const layer of layers) {
          const read = gl.getParameter(gl.READ_FRAMEBUFFER_BINDING);
          gl.bindFramebuffer(gl.READ_FRAMEBUFFER, fb);
          gl.activeTexture(gl.TEXTURE0 + uploadUnit);
          gl.bindTexture(gl.TEXTURE_2D, scratch);
          gl.framebufferTextureLayer(gl.READ_FRAMEBUFFER, gl.COLOR_ATTACHMENT0, tex, 0, layer);
          gl.copyTexSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 0, 0, size, size);
          gl.generateMipmap(gl.TEXTURE_2D);
          gl.bindTexture(gl.TEXTURE_2D_ARRAY, tex);
          for (let level = 1, s = size >> 1; level < levels; level++, s >>= 1) {
            gl.framebufferTexture2D(gl.READ_FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, scratch, level);
            gl.copyTexSubImage3D(gl.TEXTURE_2D_ARRAY, level, 0, 0, layer, 0, 0, s, s);
          }
          gl.framebufferTexture2D(gl.READ_FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, null, 0);
          gl.bindFramebuffer(gl.READ_FRAMEBUFFER, read);
          gl.bindTexture(gl.TEXTURE_2D, null);
          yield size * size * 8;
        }
      } finally {
        gl.deleteFramebuffer(fb);
        gl.deleteTexture(scratch);
      }
    }
    function pump() {
      pumpFrame = 0;
      let budget = document.hidden || !canvas.offsetParent ? UPLOAD_BYTES * 8 : UPLOAD_BYTES;
      const deadline = performance.now() + (budget === UPLOAD_BYTES ? 7 : 30);
      while (uploads.length && budget > 0) {
        const step = uploads[0].next();
        if (step.done) uploads.shift();
        else budget -= step.value || 0;
        if (performance.now() >= deadline) break;
      }
      if (uploads.length) pumpFrame = nextTick(pump);
      else {
        if (uploadRedraw) {
          uploadRedraw = false;
          redraw();
        }
        const waiting = idleWaiters;
        idleWaiters = [];
        waiting.forEach((resolve) => resolve());
      }
    }
    function* fillBuffer(target, buffer, data, vao = null) {
      const bind = () => {
        if (vao) gl.bindVertexArray(vao);
        gl.bindBuffer(target, buffer);
      };
      bind();
      gl.bufferData(target, data.byteLength, gl.STATIC_DRAW);
      const per = data.BYTES_PER_ELEMENT || 1, step = Math.max(1, Math.floor(CHUNK / per));
      for (let i = 0; i < data.length; i += step) {
        bind();
        const n = Math.min(step, data.length - i);
        gl.bufferSubData(target, i * per, data, i, n);
        if (vao) gl.bindVertexArray(null);
        yield n * per;
      }
      if (vao) gl.bindVertexArray(null);
    }
    function streamedMesh(attrs, indices, onDone, out = null) {
      const vao = gl.createVertexArray();
      const jobs = [];
      gl.bindVertexArray(vao);
      for (const [loc, data, size, type, normalized] of attrs) {
        const b = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, b);
        gl.enableVertexAttribArray(loc);
        gl.vertexAttribPointer(loc, size, type, normalized, 0, 0);
        jobs.push([gl.ARRAY_BUFFER, b, data]);
      }
      const ib = gl.createBuffer();
      if (out) out.ib = ib;
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib);
      gl.bindVertexArray(null);
      jobs.push([gl.ELEMENT_ARRAY_BUFFER, ib, indices, vao]);
      upload((function* () {
        for (const [target, b, data, owner] of jobs) yield* fillBuffer(target, b, data, owner);
        onDone();
      })());
      return vao;
    }
    const skyProgram = gl.createProgram();
    gl.attachShader(skyProgram, sh(gl.VERTEX_SHADER, SKY_VS));
    gl.attachShader(skyProgram, sh(gl.FRAGMENT_SHADER, SKY_FS));
    gl.linkProgram(skyProgram);
    if (!gl.getProgramParameter(skyProgram, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(skyProgram));
    const basis = gl.getUniformLocation(skyProgram, "uBasis"), packed = gl.getUniformLocation(skyProgram, "uPacked");
    const faces = gl.getUniformLocation(skyProgram, "uFaces"), skyLod = gl.getUniformLocation(skyProgram, "uSkyLod");
    let skyTexture = null, skyLevels = 0;
    let atm = null;
    function setSky(buf) {
      if (buf.byteLength < 8) return;
      const d = new DataView(buf), magic = d.getUint32(0, true), size = d.getUint16(4, true);
      const v3 = magic === 860574547, v2 = magic === 843797331 || v3;
      if (magic !== 827020115 && !v2 || (v3 ? ![512, 1024, 2048].includes(size) || !s3tc : size !== 256 && !(v2 && size === 0))) return;
      let chain = 0;
      if (v3) for (let s = size; s >= 1; s >>= 1) chain += Math.max(1, s >> 2) ** 2 * 8;
      const faceStart = v3 ? 12 : 8, faceBytes = v3 ? chain * 6 : size * size * 24;
      const trailer = faceStart + faceBytes + (v2 ? 100 : 0);
      const more = v2 && buf.byteLength >= trailer + 16 && d.getUint32(trailer, true) === 827611205;
      if (buf.byteLength !== trailer && !more) return;
      if (v2 && d.getUint32(faceStart + faceBytes, true) === 827151425) {
        const f = Array.from({ length: 24 }, (_, k) => d.getFloat32(faceStart + 4 + faceBytes + k * 4, true));
        const fogAt = (k) => f[k] ? { start: f[k + 1], end: f[k + 2], max: f[k + 3], color: f.slice(k + 4, k + 7) } : null;
        atm = { fog: fogAt(0), sky: f[7] > 0 ? { scale: f[7], origin: f.slice(8, 11), box: f.slice(11, 17), fog: fogAt(17) } : null };
        buildSkyRoom();
        buildSkyProps();
      }
      if (more) buildExtras(buf, trailer);
      if (map) map.skySource = atm?.sky ? map.skySource : null;
      if (!size) return redraw();
      if (skyTexture) gl.deleteTexture(skyTexture);
      if (v3) {
        skyTexture = gl.createTexture();
        gl.activeTexture(gl.TEXTURE2);
        gl.bindTexture(gl.TEXTURE_2D_ARRAY, skyTexture);
        const levels = 1 + Math.log2(size), fmt2 = s3tc.COMPRESSED_RGB_S3TC_DXT1_EXT;
        gl.texStorage3D(gl.TEXTURE_2D_ARRAY, levels, fmt2, size, size, 6);
        for (let face = 0; face < 6; face++) {
          let at = faceStart + face * chain;
          for (let level = 0, s = size; level < levels; level++, s >>= 1) {
            const n = Math.max(1, s >> 2) ** 2 * 8;
            gl.compressedTexSubImage3D(gl.TEXTURE_2D_ARRAY, level, 0, 0, face, s, s, 1, fmt2, new Uint8Array(buf, at, n));
            at += n;
          }
        }
        gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
        gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        gl.activeTexture(gl.TEXTURE0);
        skyLevels = size;
        horizon = [0, 1, 2].map((c) => d.getUint8(8 + c) / 255);
        return redraw();
      }
      skyLevels = 0;
      const pixels = new Uint8Array(buf, 8, faceBytes);
      skyTexture = gl.createTexture();
      gl.activeTexture(gl.TEXTURE2);
      gl.bindTexture(gl.TEXTURE_2D_ARRAY, skyTexture);
      gl.texImage3D(gl.TEXTURE_2D_ARRAY, 0, gl.RGBA8, size, size, 6, 0, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
      gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.activeTexture(gl.TEXTURE0);
      horizon = [0, 0, 0];
      for (let f = 0; f < 4; f++) for (let x = 0; x < size; x++) {
        const p = ((f * size + size / 2) * size + x) * 4;
        for (let c = 0; c < 3; c++) horizon[c] += pixels[p + c] / (4 * size * 255);
      }
      redraw();
    }
    let ropes = null, sprites = null;
    function buildExtras(buf, at) {
      const [ropeCount, pictures, count] = new Uint32Array(buf.slice(at + 4, at + 16));
      const ropeAt = at + 16, pixelsAt = ropeAt + ropeCount * 40, spriteAt = pixelsAt + pictures * 65536;
      if (ropeCount > 8192 || pictures > 64 || count > 4096 || buf.byteLength !== spriteAt + count * 44) return;
      const box2 = atm?.sky?.box;
      if (ropeCount) {
        const f = new Float32Array(buf.slice(ropeAt, pixelsAt)), mesh = dynamicMesh(ropeCount * 24), v = mesh.data;
        let o = 0;
        for (let i = 0; i < ropeCount; i++) {
          const p = f.subarray(i * 10, i * 10 + 10);
          if (box2 && inRoom(box2, p[0], p[1], p[2])) continue;
          const dir = [p[3] - p[0], p[4] - p[1], p[5] - p[2]], flat = Math.hypot(dir[0], dir[1]), len = Math.hypot(flat, dir[2]);
          if (!len) continue;
          const side = flat > 1e-3 ? [-dir[1] / flat, dir[0] / flat, 0] : [1, 0, 0];
          const up = [(dir[1] * side[2] - dir[2] * side[1]) / len, (dir[2] * side[0] - dir[0] * side[2]) / len, (dir[0] * side[1] - dir[1] * side[0]) / len];
          const rim = [side, up, side.map((x) => -x), up.map((x) => -x)];
          for (let k = 0; k < 4; k++) {
            const a = rim[k], b = rim[(k + 1) % 4], shade = 0.85 + 0.15 * Math.sign(a[2] + b[2]);
            for (const [end, r] of [[0, a], [3, a], [3, b], [0, a], [3, b], [0, b]]) {
              for (let c = 0; c < 3; c++) v[o++] = p[end + c] + r[c] * p[6];
              for (let c = 0; c < 3; c++) v[o++] = p[7 + c] * shade;
            }
          }
        }
        gl.bindBuffer(gl.ARRAY_BUFFER, mesh.buf);
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, v, 0, o);
        ropes = { vao: mesh.vao, count: o / 6 };
      }
      const list = new Float32Array(buf.slice(spriteAt)), keep = [];
      for (let i = 0; i < count; i++) {
        const p = list.subarray(i * 11, i * 11 + 11);
        if (!box2 || !inRoom(box2, p[0], p[1], p[2])) keep.push(...p);
      }
      if (!keep.length) return;
      const program = gl.createProgram();
      gl.attachShader(program, sh(gl.VERTEX_SHADER, SPRITE_VS));
      gl.attachShader(program, sh(gl.FRAGMENT_SHADER, SPRITE_FS));
      gl.linkProgram(program);
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return;
      const vao = gl.createVertexArray();
      gl.bindVertexArray(vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(keep), gl.STATIC_DRAW);
      for (const [slot, size, from] of [[0, 3, 0], [1, 2, 12], [2, 4, 20], [3, 2, 36]]) {
        gl.enableVertexAttribArray(slot);
        gl.vertexAttribPointer(slot, size, gl.FLOAT, false, 44, from);
        gl.vertexAttribDivisor(slot, 1);
      }
      gl.bindVertexArray(null);
      const tex = gl.createTexture();
      gl.activeTexture(gl.TEXTURE15);
      gl.bindTexture(gl.TEXTURE_2D_ARRAY, tex);
      gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 8, gl.RGBA8, 128, 128, Math.max(1, pictures));
      if (pictures) gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, 0, 128, 128, pictures, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(buf, pixelsAt, pictures * 65536));
      gl.generateMipmap(gl.TEXTURE_2D_ARRAY);
      gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.activeTexture(gl.TEXTURE0);
      const u = (name) => gl.getUniformLocation(program, name);
      sprites = { program, vao, tex, count: keep.length / 11, mvp: u("uMVP"), eye: u("uEye"), right: u("uRight"), up: u("uUp"), pictures: u("uPictures") };
    }
    function drawSprites(mvp, view, eye) {
      gl.useProgram(sprites.program);
      gl.uniformMatrix4fv(sprites.mvp, false, mvp);
      gl.uniform3fv(sprites.eye, eye);
      gl.uniform3f(sprites.right, view[0], view[4], view[8]);
      gl.uniform3f(sprites.up, view[1], view[5], view[9]);
      gl.uniform1i(sprites.pictures, 15);
      gl.activeTexture(gl.TEXTURE15);
      gl.bindTexture(gl.TEXTURE_2D_ARRAY, sprites.tex);
      gl.activeTexture(gl.TEXTURE0);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.depthMask(false);
      gl.bindVertexArray(sprites.vao);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, sprites.count);
      gl.depthMask(true);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      gl.disable(gl.BLEND);
      gl.useProgram(prog);
    }
    const inRoom = (box2, x, y, z) => x >= box2[0] - 1 && y >= box2[1] - 1 && z >= box2[2] - 1 && x <= box2[3] + 1 && y <= box2[4] + 1 && z <= box2[5] + 1;
    function buildSkyRoom() {
      const src = map?.skySource, sky = atm?.sky;
      if (!src || !sky) return;
      map.skySource = null;
      const { positions: P, indices: I, solid } = src, box2 = sky.box;
      for (const ranges of [map.ranges, map.transparentRanges]) {
        if (!ranges) continue;
        const flags = new Uint8Array(ranges.ends.length), a = ranges.bounds;
        for (let i = 0; i < flags.length; i++) {
          const b = i * 6;
          if (inRoom(box2, a[b], a[b + 1], a[b + 2]) && inRoom(box2, a[b + 3], a[b + 4], a[b + 5])) flags[i] = 1;
        }
        ranges.inSky = flags;
      }
      const solidList = [], clearList = [];
      for (let i = 0; i + 2 < I.length; i += 3) {
        const a = I[i] * 3, b = I[i + 1] * 3, c = I[i + 2] * 3;
        if (!inRoom(box2, (P[a] + P[b] + P[c]) / 3, (P[a + 1] + P[b + 1] + P[c + 1]) / 3, (P[a + 2] + P[b + 2] + P[c + 2]) / 3)) continue;
        (i < solid ? solidList : clearList).push(I[i], I[i + 1], I[i + 2]);
      }
      if (!solidList.length && !clearList.length) return;
      const list = new Uint32Array(solidList.length + clearList.length);
      list.set(solidList);
      list.set(clearList, solidList.length);
      gl.bindVertexArray(null);
      const ib = gl.createBuffer();
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib);
      const cut = solidList.length, batch = (multi ? 24 : 96) * 3;
      const mesh = map.ranges?.terrain && terrainMesh(P, list, cut, batch);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, mesh ? mesh.gpu : list, gl.STATIC_DRAW);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, null);
      map.skyRoom = { ib, solid: cut, count: list.length, ranges: mesh ? mesh.ranges : mapRanges(P, list, 0, cut, batch), transparentRanges: mapRanges(P, list, cut, list.length, 32 * 3) };
      redraw();
    }
    function buildSkyProps() {
      const sky = atm?.sky;
      if (!props || !sky || props.skyRanges) return;
      const { bounds, ends } = props.ranges, box2 = sky.box;
      const ranges = [], flags = new Uint8Array(ends.length);
      for (let k = 0; k < ends.length; k++) {
        const b = k * 6, start = k ? ends[k - 1] : 0;
        if (ends[k] === start || !inRoom(box2, (bounds[b] + bounds[b + 3]) / 2, (bounds[b + 1] + bounds[b + 4]) / 2, (bounds[b + 2] + bounds[b + 5]) / 2)) continue;
        flags[k] = 1;
        ranges.push(k);
      }
      props.skyRanges = ranges;
      props.inSky = ranges.length ? flags : null;
      redraw();
    }
    function setFog(fog, scale = 1, none = false) {
      if (fog) {
        gl.uniform1f(U.uFogMode, 1);
        gl.uniform3f(U.uFogParams, fog.start * scale, fog.end * scale, fog.max);
        gl.uniform3fv(U.uFogColor, fog.color);
      } else gl.uniform1f(U.uFogMode, none ? 2 : 0);
    }
    function drawSky(fwd, view, proj) {
      gl.useProgram(skyProgram);
      const right = [view[0], view[4], view[8]].map((v) => v / proj[0]);
      const up = [view[1], view[5], view[9]].map((v) => v / proj[5]);
      gl.uniformMatrix3fv(basis, false, [...right, ...up, ...fwd]);
      gl.uniform1i(packed, !!skyTexture);
      gl.uniform1i(faces, skyTexture ? 2 : 1);
      gl.uniform1f(skyLod, skyLevels ? Math.max(0, Math.log2(skyLevels / (proj[5] * canvas.height))) : 0);
      gl.bindVertexArray(null);
      gl.depthFunc(gl.LEQUAL);
      gl.depthMask(false);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.depthMask(true);
      gl.depthFunc(gl.LESS);
      gl.useProgram(prog);
    }
    const materialUnit = 1, uploadUnit = 3;
    let materials = gl.createTexture(), textured = false, standInLayer = 0;
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, materials);
    gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 1, gl.RGBA8, 1, 1, 1);
    let pools = null;
    const noPool = gl.createTexture();
    for (const unit of [...POOL_UNITS, ...PROP_POOL_UNITS]) {
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D_ARRAY, noPool);
      if (unit === POOL_UNITS[0]) gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 1, gl.RGBA8, 1, 1, 1);
    }
    let water = null, sceneTex = null, sceneSize = [0, 0];
    const depthCopies = /* @__PURE__ */ new Map();
    let screenDepth = null;
    function copyDepth() {
      if (!water.depths || !aaTarget && screenDepth === 0) return false;
      const kind = aaTarget ? "filter" : "screen", from = aaTarget?.fb || null;
      let copy = depthCopies.get(kind);
      if (copy && (copy.w !== canvas.width || copy.h !== canvas.height)) {
        gl.deleteFramebuffer(copy.fb);
        gl.deleteTexture(copy.tex);
        depthCopies.delete(kind);
        copy = null;
      }
      gl.activeTexture(gl.TEXTURE15);
      const blit = () => {
        gl.bindFramebuffer(gl.READ_FRAMEBUFFER, from);
        gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, copy.fb);
        gl.blitFramebuffer(0, 0, copy.w, copy.h, 0, 0, copy.w, copy.h, gl.DEPTH_BUFFER_BIT, gl.NEAREST);
        gl.bindFramebuffer(gl.FRAMEBUFFER, from);
      };
      if (copy) {
        gl.bindTexture(gl.TEXTURE_2D, copy.tex);
        blit();
      } else {
        frameNotes.add("water depth copy");
        while (gl.getError() !== gl.NO_ERROR && !gl.isContextLost()) ;
        for (const format of aaTarget ? [gl.DEPTH_COMPONENT24] : screenDepth ? [screenDepth] : [gl.DEPTH24_STENCIL8, gl.DEPTH_COMPONENT24, gl.DEPTH_COMPONENT16, gl.DEPTH32F_STENCIL8, gl.DEPTH_COMPONENT32F]) {
          copy = { fb: gl.createFramebuffer(), tex: gl.createTexture(), w: canvas.width, h: canvas.height };
          gl.bindTexture(gl.TEXTURE_2D, copy.tex);
          gl.texStorage2D(gl.TEXTURE_2D, 1, format, copy.w, copy.h);
          for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
          const stencil = format === gl.DEPTH24_STENCIL8 || format === gl.DEPTH32F_STENCIL8;
          gl.bindFramebuffer(gl.FRAMEBUFFER, copy.fb);
          gl.framebufferTexture2D(gl.FRAMEBUFFER, stencil ? gl.DEPTH_STENCIL_ATTACHMENT : gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, copy.tex, 0);
          blit();
          if (gl.getError() === gl.NO_ERROR) {
            depthCopies.set(kind, copy);
            if (!aaTarget) screenDepth = format;
            break;
          }
          gl.deleteFramebuffer(copy.fb);
          gl.deleteTexture(copy.tex);
          copy = null;
        }
        if (!copy && !aaTarget) screenDepth = 0;
      }
      gl.activeTexture(gl.TEXTURE0);
      return !!copy;
    }
    gl.activeTexture(gl.TEXTURE0);
    const s3tc = gl.getExtension("WEBGL_compressed_texture_s3tc");
    const filter = gl.getExtension("EXT_texture_filter_anisotropic");
    const maxFilter = filter ? Math.min(16, gl.getParameter(filter.MAX_TEXTURE_MAX_ANISOTROPY_EXT)) : 1;
    let filterLevel = 0, detailScale = 0.62;
    let cheapShade = false;
    const economy = () => renderScale < detailScale || cheapShade;
    function updateFiltering() {
      const economical = economy();
      const level = Math.min(maxFilter, economical ? 1 : quality.aa || !mobile ? 16 : 8);
      const blocky = economical && cheapShade && softGL === true;
      const next = blocky ? -100 : economical ? -level : level;
      if (next === filterLevel) return;
      filterLevel = next;
      const arrays = [[1, materials], [4, props?.pools ? null : props?.tex], ...(pools?.list || []).map((p, i) => [POOL_UNITS[i], p.tex]), ...(props?.pools?.list || []).map((p, i) => [PROP_POOL_UNITS[i], p.tex])];
      for (const [unit, tex] of arrays) {
        if (!tex) continue;
        gl.activeTexture(gl.TEXTURE0 + unit);
        gl.bindTexture(gl.TEXTURE_2D_ARRAY, tex);
        if (filter) gl.texParameterf(gl.TEXTURE_2D_ARRAY, filter.TEXTURE_MAX_ANISOTROPY_EXT, level);
        const single = economical && !(props?.cutouts && (unit === 4 || PROP_POOL_UNITS.includes(unit)));
        gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, blocky ? gl.NEAREST_MIPMAP_NEAREST : single ? gl.LINEAR_MIPMAP_NEAREST : gl.LINEAR_MIPMAP_LINEAR);
        gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MAG_FILTER, blocky ? gl.NEAREST : gl.LINEAR);
      }
      gl.activeTexture(gl.TEXTURE0);
    }
    function upscale(src, from, to) {
      const out = new Uint8Array(to * to * 4), k = from / to;
      for (let y = 0; y < to; y++) {
        const fy = (y + 0.5) * k - 0.5, y0 = Math.floor(fy), wy = fy - y0;
        const r0 = (y0 + from) % from * from, r1 = (y0 + 1) % from * from;
        for (let x = 0; x < to; x++) {
          const fx = (x + 0.5) * k - 0.5, x0 = Math.floor(fx), wx = fx - x0;
          const c0 = (x0 + from) % from, c1 = (x0 + 1) % from;
          for (let c = 0; c < 4; c++) {
            const top2 = src[(r0 + c0) * 4 + c] * (1 - wx) + src[(r0 + c1) * 4 + c] * wx;
            const bottom = src[(r1 + c0) * 4 + c] * (1 - wx) + src[(r1 + c1) * 4 + c] * wx;
            out[(y * to + x) * 4 + c] = Math.round(top2 * (1 - wy) + bottom * wy);
          }
        }
      }
      return out;
    }
    function standInUVs(target, ids, kindOf) {
      const P = target.positions, I = target.indices, U2 = target.baseUV, nv = ids.length;
      const parent = new Int32Array(nv);
      for (let v = 0; v < nv; v++) parent[v] = v;
      const find = (v) => {
        while (parent[v] !== v) v = parent[v] = parent[parent[v]];
        return v;
      };
      for (let t = 0; t + 2 < I.length; t += 3) {
        if (kindOf[ids[I[t]]] < 0) continue;
        const r = find(I[t]);
        parent[find(I[t + 1])] = r;
        parent[find(I[t + 2])] = r;
      }
      const scale = /* @__PURE__ */ new Map();
      for (let t = 0; t + 2 < I.length; t += 3) {
        const a = I[t], b = I[t + 1], c = I[t + 2], kind = kindOf[ids[a]];
        if (kind < 0) continue;
        const root = find(a);
        if (scale.has(root)) continue;
        const e1 = [P[b * 3] - P[a * 3], P[b * 3 + 1] - P[a * 3 + 1], P[b * 3 + 2] - P[a * 3 + 2]];
        const e2 = [P[c * 3] - P[a * 3], P[c * 3 + 1] - P[a * 3 + 1], P[c * 3 + 2] - P[a * 3 + 2]];
        const n = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
        const nn = n[0] * n[0] + n[1] * n[1] + n[2] * n[2];
        if (!(nn > 1e-6)) continue;
        const a1 = [e2[1] * n[2] - e2[2] * n[1], e2[2] * n[0] - e2[0] * n[2], e2[0] * n[1] - e2[1] * n[0]];
        const a2 = [n[1] * e1[2] - n[2] * e1[1], n[2] * e1[0] - n[0] * e1[2], n[0] * e1[1] - n[1] * e1[0]];
        const rate = (k) => {
          const d1 = U2[b * 2 + k] - U2[a * 2 + k], d2 = U2[c * 2 + k] - U2[a * 2 + k];
          return Math.hypot(d1 * a1[0] + d2 * a2[0], d1 * a1[1] + d2 * a2[1], d1 * a1[2] + d2 * a2[2]) / nn;
        };
        const ru = rate(0), rv = rate(1), rep = STAND_IN_REPEAT[kind];
        if (!(ru > 1e-9 && rv > 1e-9)) continue;
        const fu = 1 / (ru * rep), fv = 1 / (rv * rep);
        scale.set(root, [fu, fv, Math.floor(U2[root * 2] * fu), Math.floor(U2[root * 2 + 1] * fv)]);
      }
      const out = new Float32Array(nv * 2);
      for (let v = 0; v < nv; v++) {
        if (kindOf[ids[v]] < 0) continue;
        const f = scale.get(find(v));
        if (!f) continue;
        out[v * 2] = U2[v * 2] * f[0] - f[2];
        out[v * 2 + 1] = U2[v * 2 + 1] * f[1] - f[3];
      }
      return out;
    }
    function nativeMaterials(buf, { readImages, planPools }) {
      const d = new DataView(buf), count = d.getUint16(4, true);
      const n = [0, 1, 2, 3, 4, 5].map((i) => d.getUint32(8 + i * 4, true));
      const sizes = [8, 4, 8, 8, 16, 8];
      let at = 32;
      const starts = n.map((k, i) => {
        const from = at;
        at += k * sizes[i];
        return from;
      });
      const images = at <= buf.byteLength ? readImages(buf, at, count) : null;
      if (!images) return null;
      const plan = planPools(images), bcLayers = images.filter((im) => im.kind).length;
      const rgba = images.flatMap((im, i) => im.kind ? [] : [i]);
      const code = (i) => {
        const p = plan.place[i - 1];
        return !images[i - 1] ? 0 : p ? p.layer + p.tile * 8192 : bcLayers + 1 + rgba.indexOf(i - 1);
      };
      const layers = bcLayers + rgba.length;
      if (layers + (n[1] ? STAND_IN_COUNT : 0) > 255) return null;
      const layerFor = new Float32Array(65536), kindOf = new Int8Array(65536).fill(-1), layer2For = new Float32Array(65536 * 2);
      const detailFor = /* @__PURE__ */ new Map(), seamFor = /* @__PURE__ */ new Map(), usedPatterns = new Uint8Array(STAND_IN_COUNT);
      let blendsUsed = false, waterColours = null;
      const each = (k, fn) => {
        for (let i = 0; i < n[k]; i++) {
          const o = starts[k] + i * sizes[k];
          fn(d.getUint16(o, true), d.getUint16(o + 2, true), o);
        }
      };
      each(0, (id, image, o) => {
        const how = d.getUint8(o + 4), c = code(image) + (how & 2 ? 512 : how & 4 ? 256 : 0) + (how & 8 ? 1024 : 0);
        if (code(image)) layerFor[id] = how & 1 && !(how & 6) ? -c : c;
      });
      each(1, (id, kind) => {
        if (layerFor[id] || kind >= STAND_IN_COUNT) return;
        layerFor[id] = layers + 1 + kind;
        kindOf[id] = kind;
        usedPatterns[kind] = 1;
      });
      each(2, (id, image, o) => {
        if (!code(image) || !(layerFor[id] > 0)) return;
        layer2For[id * 2] = code(image);
        layer2For[id * 2 + 1] = code(d.getUint16(o + 4, true));
        blendsUsed = true;
      });
      each(3, (id, image, o) => {
        if (code(image) && layerFor[id] > 0) detailFor.set(id, [code(image), d.getUint16(o + 6, true) / 256, d.getUint8(o + 4), d.getUint8(o + 5) / 255]);
      });
      const sorts = [];
      each(4, (id, image, o) => {
        if (layerFor[id]) return;
        const bytes = [4, 5, 6, 7, 8, 9].map((k) => d.getUint8(o + k) / 255), from = d.getInt16(o + 12, true), to = d.getInt16(o + 14, true);
        const known = d.getUint8(o + 10) === 1, key2 = [...bytes, from, to].join();
        let sort = sorts.indexOf(key2);
        waterColours ||= { a: new Float32Array(32), b: new Float32Array(32), depths: true };
        if (sort < 0) sort = sorts.length < 8 ? sorts.push(key2) - 1 : 0;
        if (sort === sorts.length - 1) {
          waterColours.a.set([...bytes.slice(0, 3), from], sort * 4);
          waterColours.b.set([...bytes.slice(3), known && to > from ? 1 / (to - from) : known ? -0.4 : -0.12], sort * 4);
        }
        layerFor[id] = 2048 + code(image) + sort * 2097152;
      });
      each(5, (id, _, o) => {
        const c = Math.abs(layerFor[id]), scale = d.getFloat32(o + 4, true);
        if (c && !(c & 2048) && (c & 255) <= layers && scale > 0 && scale < 1) seamFor.set(id, scale);
      });
      return { images, plan, rgba, layers, bcLayers, layerFor, kindOf, layer2For, blendsUsed, detailFor, waterColours, seamFor, usedPatterns, stands: n[1] ? STAND_IN_COUNT : 0 };
    }
    function* poolTexture(kind, side, count, fill, bytes) {
      const out = gl.createTexture();
      const bind = () => {
        gl.activeTexture(gl.TEXTURE0 + uploadUnit);
        gl.bindTexture(gl.TEXTURE_2D_ARRAY, out);
      };
      bind();
      const fmt2 = kind === 3 ? s3tc.COMPRESSED_RGBA_S3TC_DXT5_EXT : s3tc.COMPRESSED_RGBA_S3TC_DXT1_EXT;
      gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 1 + Math.log2(side), fmt2, side, side, count);
      for (let l = 0; l < count; l++) {
        bind();
        fill(l, (level, size, data) => gl.compressedTexSubImage3D(gl.TEXTURE_2D_ARRAY, level, 0, 0, l, size, size, 1, fmt2, data));
        yield bytes * 2;
      }
      bind();
      gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.bindTexture(gl.TEXTURE_2D_ARRAY, null);
      return out;
    }
    function* poolTextures(buf, images, plan, { layerLevels, chainBytes }) {
      const list = [], ends = [];
      let last = 0;
      for (const p of plan.pools) {
        const tex = yield* poolTexture(p.kind, p.side, p.images.length, (l, send) => layerLevels(buf, images[p.images[l]], p.side, send), chainBytes(p.side, p.kind));
        list.push({ side: p.side, tex });
        ends.push(last += p.images.length);
      }
      return { list, ends };
    }
    function usePools(set, old, units) {
      units.forEach((unit, i) => {
        gl.activeTexture(gl.TEXTURE0 + unit);
        gl.bindTexture(gl.TEXTURE_2D_ARRAY, set?.list[i]?.tex || noPool);
      });
      for (const p of old?.list || []) gl.deleteTexture(p.tex);
      gl.activeTexture(gl.TEXTURE0);
      const count = set?.list.length || 0;
      if (count > fullPools) {
        const was = full;
        full = sceneProgram(poolFlag(count));
        fullPools = count;
        if (detailed === was) detailed = full;
        if (prog === was.prog) ({ prog, U } = full);
        gl.deleteProgram(was.prog);
      }
      filterLevel = 0;
    }
    const poolModule = () => import(new URL("surf-pools.js", scriptURL || location.href).href);
    async function setMaterials(buf) {
      if (!map?.ids || buf.byteLength < 12) return;
      const d = new DataView(buf), magic = d.getUint32(0, true);
      let native = null, tools = null;
      if (magic === 911494483) {
        if (!s3tc) return;
        tools = await poolModule();
        if (destroyed || lost || !map?.ids || !(native = nativeMaterials(buf, tools))) return;
        return placeMaterials(buf, native, tools);
      }
      const v5 = magic === 894717267, v4 = magic === 877940051 || v5, v3 = magic === 861162835 || v4, v2 = magic === 844385619 || v3;
      if (magic !== 827608403 && !v2) return;
      const head = v5 ? 40 : v4 ? 36 : v3 ? 20 : v2 ? 16 : 12;
      if (buf.byteLength < head) return;
      const size = d.getUint16(4, true), full2 = d.getUint16(6, true), count = d.getUint32(8, true);
      const small = v2 ? d.getUint16(12, true) : 0, smallLayers = v2 ? d.getUint16(14, true) : 0;
      const standCount = v3 ? d.getUint32(16, true) : 0;
      const bcSize = v4 ? d.getUint16(20, true) : 0, sharpCount = v4 ? d.getUint16(22, true) : 0;
      const hdSize = v5 ? d.getUint16(36, true) : 0, hdCount = v5 ? d.getUint16(38, true) : 0;
      const bcLayers = hdCount + sharpCount;
      const blendCount = v4 && buf.byteLength >= 36 ? d.getUint32(24, true) : 0;
      const detailCount = v4 && buf.byteLength >= 36 ? d.getUint32(28, true) : 0;
      const waterCount = v4 && buf.byteLength >= 36 ? d.getUint32(32, true) : 0;
      const chainBytes = (size2) => {
        let n = 0;
        for (let s = size2; s >= 1; s >>= 1) n += Math.max(1, s >> 2) ** 2 * 8;
        return n;
      };
      const bcBytes = chainBytes(bcSize), hdBytes = hdCount ? chainBytes(hdSize) : 0;
      const rgba = full2 + smallLayers, layers = bcLayers + rgba, hdStart = head + (count + standCount + blendCount) * 4 + (detailCount + waterCount) * 8;
      const bcStart = hdStart + hdCount * hdBytes, start = bcStart + sharpCount * bcBytes;
      const stands = standCount ? STAND_IN_COUNT : 0;
      const imagesEnd = start + (size * size * full2 + small * small * smallLayers) * 4;
      const usedPatterns = new Uint8Array(stands);
      if (size !== 128 && size !== 256 || !(layers + stands) || layers + stands > 255 || smallLayers && (small < 1 || small > size) || sharpCount && (bcSize & bcSize - 1 || bcSize < 4 || bcSize > 2048) || hdCount && (hdSize & hdSize - 1 || hdSize < 4 || hdSize > 2048) || buf.byteLength !== imagesEnd && !(v4 && buf.byteLength >= imagesEnd + 8 && d.getUint32(imagesEnd, true) === 826495827 && buf.byteLength === imagesEnd + 8 + d.getUint32(imagesEnd + 4, true) * 8)) return;
      const layerFor = new Int16Array(65536);
      for (let i = head; i < head + count * 4; i += 4) {
        const layer = d.getUint8(i + 2);
        const how = d.getUint8(i + 3);
        const code = layer + (how & 2 ? 512 : how & 4 ? 256 : 0) + (how & 8 ? 1024 : 0);
        if (layer && layer <= layers && (layer > bcLayers || s3tc)) layerFor[d.getUint16(i, true)] = how & 1 && !(how & 6) ? -code : code;
      }
      const kindOf = new Int8Array(65536).fill(-1);
      for (let i = head + count * 4; i < head + (count + standCount) * 4; i += 4) {
        const id = d.getUint16(i, true), kind = d.getUint8(i + 2);
        if (layerFor[id] || kind >= STAND_IN_COUNT) continue;
        layerFor[id] = layers + 1 + kind;
        kindOf[id] = kind;
        usedPatterns[kind] = 1;
      }
      const layer2For = new Float32Array(65536 * 2);
      let blendsUsed = false;
      const detailsAt = head + (count + standCount + blendCount) * 4;
      for (let i = head + (count + standCount) * 4; i < detailsAt; i += 4) {
        const id = d.getUint16(i, true), layer = d.getUint8(i + 2), mask = d.getUint8(i + 3);
        if (layer && layer <= layers && (layer > bcLayers || s3tc) && layerFor[id] > 0) {
          layer2For[id * 2] = layer;
          if (mask > bcLayers && mask <= layers) layer2For[id * 2 + 1] = mask;
          blendsUsed = true;
        }
      }
      const detailFor = /* @__PURE__ */ new Map();
      const watersAt = detailsAt + detailCount * 8;
      let waterColours = null;
      for (let i = watersAt; i < hdStart; i += 8) {
        const id = d.getUint16(i, true);
        if (layerFor[id]) continue;
        layerFor[id] = 2048;
        if (waterColours) continue;
        const [r, g, b, ...tint] = [0, 1, 2, 3, 4, 5].map((k) => d.getUint8(i + 2 + k));
        waterColours = { a: Float32Array.of(r / 255, g / 255, b / 255, 0), b: Float32Array.of(...tint.map((v) => v / 255), r === 38 && g === 72 && b === 84 ? -0.12 : -0.4) };
      }
      for (let i = detailsAt; i < watersAt; i += 8) {
        const id = d.getUint16(i, true), layer = d.getUint8(i + 2);
        if (layer && layer <= layers && (layer > bcLayers || s3tc) && layerFor[id] > 0) detailFor.set(id, [layer, d.getUint16(i + 6, true) / 256, d.getUint8(i + 3), d.getUint8(i + 4) / 255]);
      }
      const seamFor = /* @__PURE__ */ new Map();
      if (buf.byteLength > imagesEnd) {
        for (let i = imagesEnd + 8; i < buf.byteLength; i += 8) {
          const id = d.getUint16(i, true), scale = d.getFloat32(i + 4, true);
          const code = Math.abs(layerFor[id]);
          if (code && code < 2048 && (code & 255) <= layers && scale > 0 && scale < 1) seamFor.set(id, scale);
        }
      }
      placeMaterials(buf, { layers, bcLayers, layerFor, kindOf, layer2For, blendsUsed, detailFor, waterColours, seamFor, usedPatterns, stands, old: { size, small, full: full2, smallLayers, start, bcSize, sharpCount, bcStart, bcBytes, hdSize, hdCount, hdStart, hdBytes } });
    }
    function placeMaterials(buf, m, tools = null) {
      const { layers, bcLayers, layerFor, kindOf, layer2For, blendsUsed, detailFor, seamFor, usedPatterns, stands, old = null } = m;
      let { waterColours } = m;
      const { size, small, full: full2, smallLayers, start, bcSize, sharpCount, bcStart, bcBytes, hdSize, hdCount, hdStart, hdBytes } = old || { size: stands ? 256 : 4, full: 0, smallLayers: 0 };
      const rgba = old ? full2 + smallLayers : m.rgba.length;
      const ids = map.ids, target = map;
      target.masked = layerFor.some((code) => code < 0);
      let waterBounds = null;
      if (waterColours) {
        const list = [];
        for (let i = target.solid; i + 2 < target.count; i += 3) {
          const I = target.indices;
          if (layerFor[ids[I[i + 2]]] & 2048) list.push(I[i], I[i + 1], I[i + 2]);
        }
        if (!list.length) waterColours = null;
        else {
          waterBounds = mapRanges(target.positions, list, 0, list.length, 3, true);
          visibility?.attach(waterBounds);
        }
      }
      const checked = new Int8Array(layers + 1);
      const stacks = glassStacks(target.positions, target.indices, target.solid, ids, (id) => {
        const code = layerFor[id], layer = (code & 255) - bcLayers;
        if (code <= 0 || (code >> 8 & 3) !== 1) return false;
        if (!old) {
          const l = code & 255;
          if (!checked[l]) checked[l] = tools.minAlpha(buf, m.images[m.plan.place.findIndex((p, i) => p ? p.layer === l : bcLayers + 1 + m.rgba.indexOf(i) === l)]) >= 96 ? 1 : -1;
          return checked[l] > 0;
        }
        if (layer < 1 || layer > full2) return false;
        if (!checked[layer]) {
          const pixels = new Uint8Array(buf, start + (layer - 1) * size * size * 4, size * size * 4);
          checked[layer] = 1;
          for (let j = 3; j < pixels.length; j += 4) {
            if (pixels[j] < 96) {
              checked[layer] = -1;
              break;
            }
          }
        }
        return checked[layer] > 0;
      });
      const glassRanges = stacks && mapRanges(target.positions, target.indices, target.solid, target.count, 3);
      if (glassRanges) glassRanges.pack = packedGlass(gl, target);
      target.waterBounds = waterBounds;
      map.ids = null;
      const tex = gl.createTexture();
      upload((function* () {
        const bind = () => {
          gl.activeTexture(gl.TEXTURE0 + uploadUnit);
          gl.bindTexture(gl.TEXTURE_2D_ARRAY, tex);
        };
        let set = null;
        if (tools) set = { ...yield* poolTextures(buf, m.images, m.plan, tools), native: true };
        else if (bcLayers && !s3tc) set = { list: [], ends: [bcLayers] };
        else if (bcLayers) {
          set = { list: [], ends: [] };
          for (const [side, count, from, bytes] of [[hdSize, hdCount, hdStart, hdBytes], [bcSize, sharpCount, bcStart, bcBytes]]) {
            if (!count) continue;
            const tex2 = yield* poolTexture(1, side, count, (l, send) => {
              let at = from + l * bytes;
              for (let level = 0, s = side; s >= 1; level++, s >>= 1) {
                const n = Math.max(1, s >> 2) ** 2 * 8;
                send(level, s, new Uint8Array(buf, at, n));
                at += n;
              }
            }, bytes);
            set.list.push({ side, tex: tex2 });
            set.ends.push((set.ends.at(-1) || 0) + count);
          }
        }
        bind();
        gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 1 + Math.log2(size), gl.RGBA8, size, size, rgba + stands + 1);
        const fullBytes = size * size * 4;
        for (let l = 0; l < full2; l += 8) {
          const n = Math.min(8, full2 - l);
          bind();
          gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, 1 + l, size, size, n, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(buf, start + l * fullBytes, n * fullBytes));
          yield n * fullBytes;
        }
        if (tools) for (const [l, i] of m.rgba.entries()) {
          const px = new Uint8Array(buf, m.images[i].at, 4), pixels = new Uint8Array(fullBytes);
          for (let j = 0; j < pixels.length; j += 4) pixels.set(px, j);
          bind();
          gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, 1 + l, size, size, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
          yield fullBytes;
        }
        const smallStart = start + full2 * fullBytes, smallBytes = small * small * 4;
        for (let l = 0; l < smallLayers; l++) {
          bind();
          const pixels = upscale(new Uint8Array(buf, smallStart + l * smallBytes, smallBytes), small, size);
          gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, 1 + full2 + l, size, size, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
          yield fullBytes;
        }
        for (let k = 0; k < stands; k++) {
          if (!usedPatterns[k]) continue;
          const pixels = size === 128 ? standInPixels(k) : upscale(standInPixels(k), 128, size);
          bind();
          gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, 1 + rgba + k, size, size, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
          yield fullBytes;
        }
        const filled = Array.from({ length: rgba }, (_, l) => 1 + l);
        for (let k = 0; k < stands; k++) if (usedPatterns[k]) filled.push(1 + rgba + k);
        yield* arrayMips(tex, size, filled);
        bind();
        gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
        gl.bindTexture(gl.TEXTURE_2D_ARRAY, null);
        const layerData = new Float32Array(ids.length);
        for (let i = 0; i < ids.length; i++) layerData[i] = layerFor[ids[i]];
        yield* fillBuffer(gl.ARRAY_BUFFER, target.layers, layerData);
        if (blendsUsed) {
          target.layers2 = gl.createBuffer();
          const data = new Float32Array(ids.length * 2);
          for (let v = 0; v < ids.length; v++) {
            const i = ids[v] * 2;
            data[v * 2] = layer2For[i];
            data[v * 2 + 1] = layer2For[i + 1];
          }
          yield* fillBuffer(gl.ARRAY_BUFFER, target.layers2, data);
        }
        if (detailFor.size) {
          const data = new Float32Array(ids.length * 4);
          for (let v = 0; v < ids.length; v++) {
            const dt = detailFor.get(ids[v]);
            if (dt) data.set(dt, v * 4);
          }
          target.details = gl.createBuffer();
          yield* fillBuffer(gl.ARRAY_BUFFER, target.details, data);
        }
        if (seamFor.size) {
          const data = new Float32Array(ids.length);
          for (let v = 0; v < ids.length; v++) data[v] = seamFor.get(ids[v]) || 0;
          target.seamless = gl.createBuffer();
          yield* fillBuffer(gl.ARRAY_BUFFER, target.seamless, data);
        }
        const patternData = stands && target.baseUV ? standInUVs(target, ids, kindOf) : null;
        target.positions = target.indices = target.baseUV = null;
        if (patternData) {
          target.patterns = gl.createBuffer();
          yield* fillBuffer(gl.ARRAY_BUFFER, target.patterns, patternData);
        }
        gl.bindVertexArray(target.vao);
        gl.bindBuffer(gl.ARRAY_BUFFER, target.layers);
        gl.enableVertexAttribArray(4);
        gl.vertexAttribPointer(4, 1, gl.FLOAT, false, 0, 0);
        if (target.layers2) {
          gl.bindBuffer(gl.ARRAY_BUFFER, target.layers2);
          gl.enableVertexAttribArray(8);
          gl.vertexAttribPointer(8, 2, gl.FLOAT, false, 0, 0);
        }
        if (target.details) {
          gl.bindBuffer(gl.ARRAY_BUFFER, target.details);
          gl.enableVertexAttribArray(9);
          gl.vertexAttribPointer(9, 4, gl.FLOAT, false, 0, 0);
        }
        if (target.seamless) {
          gl.bindBuffer(gl.ARRAY_BUFFER, target.seamless);
          gl.enableVertexAttribArray(10);
          gl.vertexAttribPointer(10, 1, gl.FLOAT, false, 0, 0);
        }
        if (patternData) {
          gl.bindBuffer(gl.ARRAY_BUFFER, target.patterns);
          gl.enableVertexAttribArray(5);
          gl.vertexAttribPointer(5, 2, gl.FLOAT, false, 0, 0);
        }
        gl.bindVertexArray(null);
        gl.activeTexture(gl.TEXTURE1);
        gl.deleteTexture(materials);
        materials = tex;
        gl.bindTexture(gl.TEXTURE_2D_ARRAY, materials);
        const before = pools;
        pools = set;
        usePools(set, before, POOL_UNITS);
        if (stacks) {
          target.transparentRanges = glassRanges;
          target.transparentRanges.stacks = stacks;
          visibility?.attach(target.transparentRanges);
        }
        water = waterColours;
        gl.activeTexture(gl.TEXTURE0);
        textured = true;
        standInLayer = stands ? layers + 1 : 0;
        redraw();
      })());
    }
    let map = null;
    function setMap(buf) {
      const dv = new DataView(buf);
      const magic = dv.getUint32(0, true);
      if (magic !== 844320083 && magic !== 861097299 && magic !== 877874515) throw new Error("bad map data");
      const float = magic === 877874515;
      const H = magic === 844320083 ? 16 : 20;
      const nv = dv.getUint32(4, true), ni = dv.getUint32(8, true);
      const solid = H === 20 ? Math.min(ni, dv.getUint32(16, true)) : ni;
      const posBytes = float ? nv * 12 : nv * 6 + 3 & ~3, colBytes = nv * 3 + 3 & ~3, uvBytes = nv * 4;
      const positions = float ? new Float32Array(buf, H, nv * 3) : Float32Array.from(new Int16Array(buf, H, nv * 3));
      const rgb = new Uint8Array(buf, H + posBytes, nv * 3), rgba = new Uint8Array(nv * 4).fill(255);
      for (let i = 0, j = 0; i < nv * 3; i += 3, j += 4) {
        rgba[j] = rgb[i];
        rgba[j + 1] = rgb[i + 1];
        rgba[j + 2] = rgb[i + 2];
      }
      const attrs = [[0, positions, 3, gl.FLOAT, false], [1, rgba, 4, gl.UNSIGNED_BYTE, true], [2, new Uint16Array(buf, H + posBytes + colBytes, nv * 2), 2, gl.UNSIGNED_SHORT, true]];
      const trailer = H + posBytes + colBytes + uvBytes + ni * 4;
      let ids = null, baseUV = null;
      const blendAt = trailer + 4 + nv * 10;
      const skyAt = blendAt + 4 + (nv + 3 & ~3);
      const skySent = buf.byteLength > skyAt + 4 && (buf.byteLength - skyAt - 4) % 36 === 0 && dv.getUint32(skyAt, true) === 827343699;
      const blendSent = (buf.byteLength === skyAt || skySent) && dv.getUint32(blendAt, true) === 827081299;
      if ((buf.byteLength === blendAt || blendSent) && dv.getUint32(trailer, true) === 827741523) {
        baseUV = new Float32Array(buf, trailer + 4, nv * 2);
        attrs.push([3, baseUV, 2, gl.FLOAT, false]);
        ids = new Uint16Array(buf, trailer + 4 + nv * 8, nv);
        if (blendSent) attrs.push([7, new Uint8Array(buf, blendAt + 4, nv), 1, gl.UNSIGNED_BYTE, true]);
      }
      const source = new Uint32Array(buf, H + posBytes + colBytes + uvBytes, ni);
      const { indices, gpu, ranges } = terrainMesh(positions, source, solid, (multi ? 18 : 96) * 3);
      const next = { ids, layers: ids && gl.createBuffer(), count: ni, solid, ready: false, positions, indices, baseUV, ranges, transparentRanges: mapRanges(positions, indices, solid, ni, 32 * 3) };
      if (skySent && blendSent) {
        const p = new Float32Array(buf.slice(skyAt + 4));
        const skyVAO = gl.createVertexArray();
        gl.bindVertexArray(skyVAO);
        gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
        gl.bufferData(gl.ARRAY_BUFFER, p, gl.STATIC_DRAW);
        gl.enableVertexAttribArray(0);
        gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
        const count = p.length / 3;
        let ranges2 = null;
        if (count >= 3 * 1024 && multi) {
          const order = spatialIndices(p, Uint32Array.from({ length: count }, (_, i) => i), count);
          ranges2 = mapRanges(p, order, 0, count, 24 * 3);
          gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
          gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, order, gl.STATIC_DRAW);
        }
        gl.bindVertexArray(null);
        next.skyMask = { vao: skyVAO, count, ranges: ranges2 };
      }
      next.vao = streamedMesh(attrs, gpu, () => {
        next.ready = true;
        redraw();
      }, next);
      next.skySource = { positions, indices, solid };
      map = next;
      visibility?.attach(next.ranges);
      visibility?.attach(next.transparentRanges);
      buildSkyRoom();
    }
    let props = null, propRevision = 0, cancelPropJob = null;
    async function setProps(buf, tex = null) {
      const revision = ++propRevision;
      cancelPropJob?.();
      if (buf.byteLength < 28 && !tex) return;
      const moduleURL = new URL("surf-prop-buffers.js", scriptURL || location.href);
      let data;
      try {
        data = await new Promise((resolve, reject) => {
          const worker = new Worker(moduleURL, { type: "module" });
          cancelPropJob = () => {
            worker.terminate();
            resolve(null);
          };
          worker.onmessage = (ev) => {
            worker.terminate();
            resolve(ev.data);
          };
          worker.onerror = (ev) => {
            ev.preventDefault();
            worker.terminate();
            reject(new Error(ev.message));
          };
          worker.postMessage(tex ? { buf, tex } : buf);
        });
      } catch {
        if (revision !== propRevision) return;
        const { prepareProps } = await import(moduleURL.href);
        if (revision !== propRevision) return;
        data = prepareProps(buf, tex);
      }
      if (revision !== propRevision) return;
      cancelPropJob = null;
      if (!data) return;
      const { pos, col, idx, bounds, ends, lodEnds, tiny, uv, code, light, images, imageSize, cutouts, cutoutPixels, native, see = null } = data;
      const attrs = [[0, pos, 3, gl.FLOAT, false], [1, col, 4, gl.UNSIGNED_BYTE, true]];
      let texArray = null, texPools = null;
      if (uv && native) {
        attrs.push([3, uv, 2, gl.FLOAT, false], [4, code, 1, gl.SHORT, false], [6, light, 4, gl.UNSIGNED_BYTE, true]);
        const tools = await poolModule();
        if (revision !== propRevision || destroyed || lost) return;
        upload((function* () {
          texPools = yield* poolTextures(tex, native.images, native.plan, tools);
        })());
      }
      if (uv && images && imageSize) {
        attrs.push([3, uv, 2, gl.SHORT, false], [4, code, 1, gl.SHORT, false], [6, light, 4, gl.UNSIGNED_BYTE, true]);
        const [size, layers] = imageSize;
        texArray = gl.createTexture();
        upload((function* () {
          const bind = () => {
            gl.activeTexture(gl.TEXTURE0 + uploadUnit);
            gl.bindTexture(gl.TEXTURE_2D_ARRAY, texArray);
          };
          bind();
          gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 1 + Math.log2(size), gl.RGBA8, size, size, layers + 1);
          const bytes = size * size * 4;
          for (let l = 0; l < layers; l += 8) {
            const n = Math.min(8, layers - l);
            bind();
            gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, 1 + l, size, size, n, gl.RGBA, gl.UNSIGNED_BYTE, images.subarray(l * bytes, (l + n) * bytes));
            yield n * bytes;
          }
          yield* arrayMips(texArray, size, Array.from({ length: layers }, (_, l) => 1 + l));
          if (cutouts) {
            let at = 0;
            for (const layer of cutouts) {
              bind();
              const start = at;
              for (let w = size >> 1, level = 1; w; w >>= 1, level++) {
                gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, level, 0, 0, layer, w, w, 1, gl.RGBA, gl.UNSIGNED_BYTE, cutoutPixels, at);
                at += w * w * 4;
              }
              yield at - start;
            }
            bind();
          }
          gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
          gl.bindTexture(gl.TEXTURE_2D_ARRAY, null);
          gl.activeTexture(gl.TEXTURE0);
        })());
      }
      await new Promise((resolve) => {
        const vao = streamedMesh(attrs, idx, () => {
          if (revision === propRevision) {
            filterLevel = 0;
            const before = props;
            props = { vao, count: ends[ends.length - 1], ranges: { bounds, ends, lodEnds, tiny }, small: true, tex: texArray || texPools, pools: texPools, see: see?.length ? see : null, uvScale: native ? 1 : 2048, cutouts: !!cutouts || !!texPools };
            if (texPools) usePools(texPools, before?.pools, PROP_POOL_UNITS);
            visibility?.attach(props.ranges);
            buildSkyProps();
          } else {
            if (texArray) gl.deleteTexture(texArray);
            for (const p of texPools?.list || []) gl.deleteTexture(p.tex);
          }
          resolve();
          redraw();
        });
      });
    }
    let lightmap = null, visibility = null;
    let exposure = 1;
    function setLight(buf) {
      const dv = new DataView(buf);
      const magic = dv.getUint32(0, true), v2 = magic === 843926611;
      if (magic !== 827149395 && !v2) throw new Error("bad lightmap data");
      const head = v2 ? 12 : 8;
      const w = dv.getUint16(4, true), h = dv.getUint16(6, true);
      if (!w || !h || buf.byteLength < head + w * h * 3) throw new Error("bad lightmap data");
      const e = v2 ? dv.getFloat32(8, true) : 1;
      visibility = v2 ? readVisibility(buf, head + w * h * 3) : null;
      visibility?.attach(map?.ranges);
      visibility?.attach(map?.transparentRanges);
      visibility?.attach(map?.waterBounds);
      visibility?.attach(props?.ranges);
      const tex = gl.createTexture(), pixels = new Uint8Array(buf, head, w * h * 3);
      upload((function* () {
        const bind = () => {
          gl.activeTexture(gl.TEXTURE0 + uploadUnit);
          gl.bindTexture(gl.TEXTURE_2D, tex);
          gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
        };
        bind();
        gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGB8, w, h);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        const rows = Math.max(1, Math.floor(CHUNK / (w * 3)));
        for (let y = 0; y < h; y += rows) {
          const n = Math.min(rows, h - y);
          bind();
          gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, y, w, n, gl.RGB, gl.UNSIGNED_BYTE, pixels, y * w * 3);
          yield n * w * 3;
        }
        gl.bindTexture(gl.TEXTURE_2D, null);
        gl.activeTexture(gl.TEXTURE0);
        lightmap = tex;
        exposure = e > 0.05 && e < 64 ? e : 1;
        redraw();
      })());
    }
    function lineBuffer(data) {
      const vao = gl.createVertexArray();
      gl.bindVertexArray(vao);
      const b = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, b);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.DYNAMIC_DRAW);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0);
      gl.enableVertexAttribArray(1);
      gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 24, 12);
      gl.bindVertexArray(null);
      return { vao, buf: b, count: data.length / 6 };
    }
    const ROUTE_COLOURS = { me: (s) => s < 0.5 ? [0.35 + s * 1.6, 0.55 - s * 0.3, 1 - s * 0.6] : [1, 0.4 + (s - 0.5) * 1.1, 0.7 - (s - 0.5) * 1.2], wr: (s) => s < 0.5 ? [0.75 + s * 0.5, 0.2 + s * 0.8, 0.15] : [1, 0.6 + (s - 0.5) * 0.7, 0.15 + (s - 0.5) * 1.3], cmp: (s) => s < 0.5 ? [0.08, 0.4 + s * 0.7, 0.45 + s * 0.5] : [0.08 + (s - 0.5) * 1.1, 0.75 + (s - 0.5) * 0.4, 0.7 + (s - 0.5) * 0.5] };
    let route, wrRoute;
    function buildRoute(m, colour2, lift) {
      const d = [];
      const c = (i) => ROUTE_COLOURS[colour2](Math.min(1, Math.hypot(m.vx[i], m.vy[i]) / 3500));
      for (let i = 1; i < m.t.length; i++) {
        if (cutBetween(m, i - 1, i)) continue;
        d.push(m.x[i - 1], m.y[i - 1], m.z[i - 1] + lift, ...c(i - 1), m.x[i], m.y[i], m.z[i] + lift, ...c(i));
      }
      return lineBuffer(d);
    }
    let wrRibbon;
    const RIBBON_CHUNK = 6, RIBBON_CLEAR = 130;
    function buildRibbon(m, colour2, lift, half) {
      const d = [], chunks = [];
      let fresh = true;
      const c = (i2) => ROUTE_COLOURS[colour2](Math.min(1, Math.hypot(m.vx[i2], m.vy[i2]) / 3500));
      const quad = (a, b, ca, cb, s) => {
        const p = (q, k, col) => d.push(q[0] + s[0] * k, q[1] + s[1] * k, q[2] + s[2] * k, ...col);
        p(a, half, ca), p(a, -half, ca), p(b, half, cb);
        p(b, half, cb), p(a, -half, ca), p(b, -half, cb);
      };
      let i = 0;
      for (let j = 1; j < m.t.length; j++) {
        const last = j === m.t.length - 1;
        if (cutBetween(m, j - 1, j)) {
          i = j;
          fresh = true;
          continue;
        }
        const dx = m.x[j] - m.x[i], dy = m.y[j] - m.y[i], dz = m.z[j] - m.z[i];
        if (!last && !cutBetween(m, j, j + 1) && Math.hypot(dx, dy, dz) < 8) continue;
        const a = [m.x[i], m.y[i], m.z[i] + lift], b = [m.x[j], m.y[j], m.z[j] + lift];
        const flat = Math.hypot(dx, dy);
        const across = flat > 1e-3 ? [-dy / flat, dx / flat, 0] : [1, 0, 0];
        const ca = c(i), cb = c(j);
        quad(a, b, ca, cb, across);
        quad(a, b, ca, cb, [0, 0, 1]);
        if (fresh || chunks[chunks.length - 1].count >= RIBBON_CHUNK * 12) {
          chunks.push({ first: d.length / 6 - 12, count: 0, lo: [Infinity, Infinity, Infinity], hi: [-Infinity, -Infinity, -Infinity] });
          fresh = false;
        }
        const ch = chunks[chunks.length - 1];
        ch.count += 12;
        for (const q of [a, b]) for (let k = 0; k < 3; k++) {
          ch.lo[k] = Math.min(ch.lo[k], q[k] - half);
          ch.hi[k] = Math.max(ch.hi[k], q[k] + half);
        }
        i = j;
      }
      const mesh = lineBuffer(d);
      mesh.half = half;
      mesh.chunks = chunks;
      return mesh;
    }
    function dynamicMesh(maxVerts) {
      const vao = gl.createVertexArray();
      gl.bindVertexArray(vao);
      const b = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, b);
      gl.bufferData(gl.ARRAY_BUFFER, maxVerts * 24, gl.DYNAMIC_DRAW);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0);
      gl.enableVertexAttribArray(1);
      gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 24, 12);
      gl.bindVertexArray(null);
      return { vao, buf: b, data: new Float32Array(maxVerts * 6), pts: [] };
    }
    function drawAdded(mesh, mvp, mode, verts, floats) {
      gl.bindBuffer(gl.ARRAY_BUFFER, mesh.buf);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, mesh.data, 0, floats);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
      gl.depthMask(false);
      drawMesh(mesh, mvp, mode, verts, [0, 0, 0], 0, 0.9);
      gl.depthMask(true);
      gl.disable(gl.BLEND);
    }
    const TRAIL_SECONDS = 0.9, TRAIL_MAX = 512;
    const trails = { me: dynamicMesh(TRAIL_MAX * 2), wr: dynamicMesh(TRAIL_MAX * 2), cmp: dynamicMesh(TRAIL_MAX * 2) };
    function drawTrail(m, kind, t, mvp, eye) {
      const trail = trails[kind], width = kind === "me" ? 6 : kind === "cmp" ? 5 : 5 * WR_TRAIL_SCALE[opts.wrWidth], lift = kind === "me" ? 8 : kind === "cmp" ? 12 : 10;
      const [last] = locate(m, t);
      const now = sample(m, t);
      const pts = trail.pts;
      pts.length = 0;
      pts.push([now.pos[0], now.pos[1], now.pos[2] + lift, Math.hypot(now.vel[0], now.vel[1])]);
      for (let i = last; i >= 0 && pts.length < TRAIL_MAX; i--) {
        if (m.t[i] < t - TRAIL_SECONDS || i < last && cutBetween(m, i, i + 1)) break;
        if (m.t[i] >= t) continue;
        pts.push([m.x[i], m.y[i], m.z[i] + lift, Math.hypot(m.vx[i], m.vy[i])]);
      }
      if (pts.length < 3) return;
      const n = pts.length, d = trail.data;
      let v = 0;
      for (let k = 0; k < n; k++) {
        const p = pts[k], q = pts[Math.min(n - 1, k + 1)], o = pts[Math.max(0, k - 1)];
        const dir = [o[0] - q[0], o[1] - q[1], o[2] - q[2]];
        const ex = eye[0] - p[0], ey = eye[1] - p[1], ez = eye[2] - p[2];
        let side = [dir[1] * ez - dir[2] * ey, dir[2] * ex - dir[0] * ez, dir[0] * ey - dir[1] * ex];
        const len = Math.hypot(side[0], side[1], side[2]);
        if (len < 1e-6) side = [0, 0, 0];
        else side = [side[0] / len, side[1] / len, side[2] / len];
        const near = Math.max(0, Math.min(1, (Math.hypot(ex, ey, ez) - 80) / 220));
        const age = k / (n - 1), fade = 0.8 * near * (1 - age) ** 2, half = width * (1 - age * 0.6);
        const c = ROUTE_COLOURS[kind](Math.min(1, p[3] / 3500));
        for (const sgn of [1, -1]) {
          d[v++] = p[0] + side[0] * half * sgn;
          d[v++] = p[1] + side[1] * half * sgn;
          d[v++] = p[2] + side[2] * half * sgn;
          d[v++] = c[0] * fade;
          d[v++] = c[1] * fade;
          d[v++] = c[2] * fade;
        }
      }
      drawAdded(trail, mvp, gl.TRIANGLE_STRIP, n * 2, v);
    }
    const box = (() => {
      const q = (a, b, c, d) => [a, b, c, a, c, d];
      const v = [[-16, -16, 0], [16, -16, 0], [16, 16, 0], [-16, 16, 0], [-16, -16, 72], [16, -16, 72], [16, 16, 72], [-16, 16, 72]];
      const faces2 = [q(0, 1, 2, 3), q(4, 5, 6, 7), q(0, 1, 5, 4), q(1, 2, 6, 5), q(2, 3, 7, 6), q(3, 0, 4, 7)].flat();
      const edges = [0, 1, 1, 2, 2, 3, 3, 0, 4, 5, 5, 6, 6, 7, 7, 4, 0, 4, 1, 5, 2, 6, 3, 7];
      const mk = (col) => lineBuffer(faces2.flatMap((k) => [...v[k], ...col]));
      return { makeGhost(colour2) {
        const rgb = [1, 3, 5].map((i) => parseInt(colour2.slice(i, i + 2), 16) / 255);
        return { body: mk(rgb), edges: lineBuffer(edges.flatMap((k) => [...v[k], ...rgb])) };
      }, me: mk([0.91, 0.54, 0.85]), wr: mk([0.94, 0.75, 0.35]), wrEdges: lineBuffer(edges.flatMap((k) => [...v[k], 1, 0.86, 0.5])), cmp: mk([0.3, 0.78, 0.72]), cmpEdges: lineBuffer(edges.flatMap((k) => [...v[k], 0.56, 1, 0.92])) };
    })();
    function freeGhost(model2) {
      for (const m of [model2.body, model2.edges]) {
        gl.deleteBuffer(m.buf);
        gl.deleteVertexArray(m.vao);
      }
    }
    function drawPackModel(model2, pos, fade, mvp) {
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      gl.depthMask(false);
      drawMesh(model2.body, mvp, gl.TRIANGLES, model2.body.count, pos, 1, 0.34 * fade);
      gl.disable(gl.DEPTH_TEST);
      drawMesh(model2.edges, mvp, gl.LINES, model2.edges.count, pos, 0, 0.85 * fade);
      gl.enable(gl.DEPTH_TEST);
      gl.depthMask(true);
      gl.disable(gl.BLEND);
    }
    const GLOW_SEGMENTS = 20, glows = { wr: dynamicMesh(GLOW_SEGMENTS * 3), cmp: dynamicMesh(GLOW_SEGMENTS * 3) };
    const GLOW_COLOURS = { wr: [0.55, 0.4, 0.14], cmp: [0.14, 0.45, 0.42] };
    function drawGhost(w, t, mvp, view, eye, kind = "wr", run = wr) {
      const centre = [w.pos[0], w.pos[1], w.pos[2] + 36];
      const near = Math.hypot(centre[0] - eye[0], centre[1] - eye[1], centre[2] - eye[2]);
      const fade = Math.max(0, Math.min(1, (near - 60) / 140));
      const body = box[kind], edges = box[`${kind}Edges`], glow = glows[kind], gc = GLOW_COLOURS[kind];
      if (opts.trail) drawTrail(run, kind, t, mvp, eye);
      if (fade < 0.01) return 0;
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      gl.depthMask(false);
      gl.disable(gl.DEPTH_TEST);
      drawMesh(edges, mvp, gl.LINES, edges.count, w.pos, 0, 0.3 * fade);
      gl.enable(gl.DEPTH_TEST);
      drawMesh(body, mvp, gl.TRIANGLES, body.count, w.pos, 1, 0.32 * fade);
      drawMesh(edges, mvp, gl.LINES, edges.count, w.pos, 0, 0.95 * fade);
      gl.depthMask(true);
      gl.disable(gl.BLEND);
      const right = [view[0], view[4], view[8]], up = [view[1], view[5], view[9]];
      const R = 64, d = glow.data, c = [gc[0] * fade, gc[1] * fade, gc[2] * fade];
      let v = 0;
      const put = (p, col) => {
        d[v++] = p[0];
        d[v++] = p[1];
        d[v++] = p[2];
        d[v++] = col[0];
        d[v++] = col[1];
        d[v++] = col[2];
      };
      const rim = (k) => {
        const a = k / GLOW_SEGMENTS * Math.PI * 2, x = Math.cos(a) * R, y = Math.sin(a) * R * 1.35;
        return [centre[0] + right[0] * x + up[0] * y, centre[1] + right[1] * x + up[1] * y, centre[2] + right[2] * x + up[2] * y];
      };
      for (let k = 0; k < GLOW_SEGMENTS; k++) {
        put(centre, c);
        put(rim(k), [0, 0, 0]);
        put(rim(k + 1), [0, 0, 0]);
      }
      drawAdded(glow, mvp, gl.TRIANGLES, GLOW_SEGMENTS * 3, v);
      return fade;
    }
    const scene = el("div", "r3-scene");
    const hud = el("div", "r3-hud");
    const info = el("div", "r3-info");
    const infoTime = el("div", "r3-info-time");
    const infoZone = el("div", "r3-info-zone");
    const infoVs = el("div", "r3-info-vs");
    const infoGap = el("b", "r3-gap");
    const infoGapWho = el("span", "", "");
    infoVs.append(infoGap, infoGapWho);
    const infoLine = (cls) => el("div", `r3-info-line ${cls}`);
    const infoMode = infoLine("r3-info-mode"), infoSpeed = infoLine("r3-info-speed"), infoEnergy = infoLine("r3-info-energy");
    const infoZoneSpeed = infoLine("r3-info-zspeed"), infoSplit = infoLine("r3-info-split"), infoSync = infoLine("r3-info-sync");
    info.append(infoTime, infoZone, infoVs, infoMode, infoSpeed, infoEnergy, infoZoneSpeed, infoSplit, infoSync);
    const panel = el("div", "r3-panel");
    const panelMap = el("div", "r3-panel-map", about.map || "");
    const panelRun = el("div", "r3-panel-line", "");
    const panelWr = el("div", "r3-panel-line r3-panel-wr", "");
    const panelStage = el("div", "r3-panel-line", "");
    panel.append(panelMap, panelRun, panelWr, panelStage);
    const fpsBox = el("div", "r3-fps", "");
    const chip = el("div", "r3-chip", "");
    const overlay = el("canvas", "r3-overlay");
    overlay.setAttribute("aria-hidden", "true");
    const octx = overlay.getContext("2d");
    const cross2 = el("div", "r3-cross");
    const speed = el("div", "r3-speed");
    const speedValue = el("span", "r3-speed-value");
    const energyValue = el("span", "r3-energy");
    speed.append(speedValue, el("span", "r3-speed-unit", "u/s"), energyValue);
    const keys = el("div", "r3-keys");
    const real = !!move.jumpKey;
    keys.classList.toggle("r3-keys-full", real);
    const syncRow = el("span", "r3-sync");
    syncRow.title = "strafe sync: of the ticks turning in the air, how many had only the matching strafe key held";
    const syncValue = el("b", "", "0.0");
    syncRow.append("Sync ", syncValue, "%");
    const speedRow = el("span", "r3-sync r3-keyspeed");
    const speedRowValue = el("b", "", "0");
    speedRow.append("Speed ", speedRowValue, "u/s");
    keys.append(syncRow, speedRow);
    const key = (label, cls = "") => {
      const k = el("span", `r3-key ${cls}`, label);
      keys.append(k);
      return k;
    };
    const kW = key("W", "w"), kA = key("A", "a"), kS = key("S", "s"), kD = key("D", "d"), kJ = key("Jump", "j");
    const kDuck = real && key("Duck", "duck"), kWalk = real && key("Walk", "walk");
    const kLeft = real && key("+left", "left"), kRight = real && key("+right", "right");
    const note = el("div", "r3-note", "");
    const makeTag = (kind) => {
      const node = el("div", `r3-tag${kind === "cmp" ? " r3-tag-cmp" : ""}`);
      const name = el("span", "r3-tag-name", ""), gapNode = el("b", "r3-gap", "");
      node.append(name, gapNode);
      node.hidden = true;
      return { kind, node, name, gap: gapNode, at: null, value: null, colour: kind === "cmp" ? "#8fe3d6" : "#f4cf8a", border: kind === "cmp" ? "rgba(143, 227, 214, 0.55)" : "rgba(244, 207, 138, 0.55)" };
    };
    const tags = [makeTag("wr"), makeTag("cmp")];
    const topRight = el("div", "r3-topright");
    topRight.append(fpsBox, panel);
    hud.append(overlay, info, topRight, chip, cross2, speed, keys, tags[0].node, tags[1].node, note);
    const menu = el("div", "r3-menu");
    menu.hidden = true;
    menu.id = "r3-options";
    menu.setAttribute("role", "group");
    menu.setAttribute("aria-label", "Replay options");
    const pages = {};
    const showPage = (name, focus = false) => {
      for (const [k, p] of Object.entries(pages)) p.hidden = k !== name;
      if (name === "hud") peekPr();
      if (name === "ghosts") openGhosts();
      menu.scrollTop = 0;
      if (focus) pages[name].querySelector("button, input")?.focus({ preventScroll: true });
    };
    const page = (name, title, parent = null) => {
      const p = el("div", "r3-page");
      p.setAttribute("role", "group");
      p.setAttribute("aria-label", title);
      p.append(el("div", "r3-menu-head", title));
      if (parent) {
        const back = el("button", "r3-opt r3-nav r3-back");
        back.type = "button";
        back.append(el("span", "", "‹ Back"));
        back.addEventListener("click", () => showPage(parent, true));
        p.append(back);
      }
      pages[name] = p;
      menu.append(p);
      return p;
    };
    const pageLink = (p, to, label) => {
      const b = el("button", "r3-opt r3-nav");
      b.type = "button";
      const right = el("span", "r3-value");
      right.append(el("span", "r3-chevron", "›"));
      b.append(el("span", "", label), right);
      b.addEventListener("click", () => showPage(to, true));
      p.append(b);
      return b;
    };
    const refreshers = [];
    const choiceRow = (p, label, title, onClick, text) => {
      const b = el("button", "r3-opt r3-nav");
      b.type = "button";
      if (title) b.title = title;
      const value = el("b", "r3-value", "");
      b.append(el("span", "", label), value);
      b.addEventListener("click", () => {
        onClick();
        changed();
      });
      refreshers.push(() => setText(value, text()));
      p.append(b);
      return b;
    };
    const wrRows = [], boxes = {};
    const setOpt = (k, on) => {
      opts[k] = on;
      if (boxes[k]) boxes[k].checked = on;
      if (on && k === "free" && opts.chase) setOpt("chase", false);
      if (on && k === "chase" && opts.free) setOpt("free", false);
      if (on && k === "fly") {
        if (opts.free) setOpt("free", false);
        if (opts.chase) setOpt("chase", false);
        startFly();
      } else if (on && (k === "free" || k === "chase") && opts.fly) setOpt("fly", false);
      if (!on && k === "fly") stopFly();
      if (on && k === "free") resetFree();
    };
    const persist = () => {
      if (usingLink) return;
      saveOpts(opts);
      share();
    };
    const changed = () => {
      persist();
      apply();
      redraw();
    };
    const toggle = (p, k, label, title) => {
      const row = el("label", "r3-opt");
      if (title) row.title = title;
      const box2 = el("input");
      box2.type = "checkbox";
      box2.checked = !!opts[k];
      boxes[k] = box2;
      box2.addEventListener("change", () => {
        setOpt(k, box2.checked);
        changed();
      });
      row.append(el("span", "", label), box2, el("span", "r3-switch"));
      if (k === "ghost" || k === "wrRoute") {
        wrRows.push(row);
        row.hidden = !wr;
      }
      p.append(row);
      return row;
    };
    const slider = (p, k, label, min, max, step, unit, live) => {
      const row = el("label", "r3-opt r3-fov");
      const value = el("b", "", "");
      const name = el("span", "", `${label} `);
      name.append(value);
      const input = el("input");
      input.type = "range";
      input.min = String(min);
      input.max = String(max);
      input.step = String(step);
      input.addEventListener("input", () => {
        opts[k] = Number(input.value);
        value.textContent = `${opts[k]}${unit}`;
        persist();
        live();
      });
      refreshers.push(() => {
        input.value = String(opts[k]);
        setText(value, `${opts[k]}${unit}`);
      });
      row.append(name, input);
      p.append(row);
    };
    const colour = (p, k, label) => {
      const row = el("label", "r3-opt r3-colour");
      const input = el("input");
      input.type = "color";
      input.addEventListener("input", () => {
        opts[k] = input.value;
        persist();
        apply();
        redraw();
      });
      refreshers.push(() => input.value !== opts[k] && (input.value = opts[k]));
      row.append(el("span", "", label), input);
      p.append(row);
    };
    const main = page("main", "Options");
    toggle(main, "crosshair", "Show crosshair");
    toggle(main, "fps", "Show framerate", "how many pictures a second the replay is drawn at");
    toggle(main, "miniMap", "Mini-map", "Tap a route to jump there. Green is ahead of the WR, amber is 0.15 s behind and red is 0.35 s behind.");
    toggle(main, "keys", "Show key presses");
    toggle(main, "groundChip", "Ground / slide chip", "over the speed: AIR, SLIDE (on a ramp) or GROUND, and how many jumps so far");
    toggle(main, "clean", "Clean view (H)", "no HUD at all, and the controls fade out while the pointer rests");
    const CAMERAS = ["First person", "Chase", "Orbit", "Fly"];
    const canFly = matchMedia("(any-pointer: fine)").matches;
    choiceRow(main, "Camera", "first person → chase → orbit (around the player) → fly (anywhere in the map; X)", () => {
      const next = ((opts.fly ? 3 : opts.free ? 2 : opts.chase ? 1 : 0) + 1) % (canFly ? 4 : 3);
      setOpt("free", next === 2);
      setOpt("chase", next === 1);
      setOpt("fly", next === 3);
    }, () => CAMERAS[opts.fly ? 3 : opts.free ? 2 : opts.chase ? 1 : 0]);
    toggle(main, "smoothLook", "Smooth camera", "Smooth small steps in recorded first-person turns. Turn off for the exact recorded angles.");
    const cameraHelp = el("p", "r3-camera-help", "");
    main.append(cameraHelp);
    const moved = () => opts.timerPos === "custom" || opts.keysX != null || opts.speedX !== DEFAULTS.speedX || opts.speedY !== DEFAULTS.speedY;
    choiceRow(main, "Move the HUD", "while this menu is open, drag the timer panel, the keys or the speed to move them. Select to put them all back", () => {
      if (!moved()) return;
      if (opts.timerPos === "custom") opts.timerPos = "corner";
      opts.keysX = opts.keysY = null;
      opts.speedX = DEFAULTS.speedX;
      opts.speedY = DEFAULTS.speedY;
    }, () => moved() ? "Reset" : "Drag");
    toggle(main, "repeat", "Repeat the replay", "starts again a second after the finish");
    pageLink(main, "hud", "SurfTimer HUD");
    pageLink(main, "lines", "Trails & ghost");
    let pack = null, loadingPack = false;
    const packPage = page("ghosts", "Ghosts", "main");
    if (ghostSource) pageLink(main, "ghosts", "Ghosts");
    async function openGhosts() {
      if (pack || loadingPack || !ghostSource) return;
      loadingPack = true;
      const note2 = el("p", "r3-camera-help", "Loading picker…");
      packPage.append(note2);
      try {
        const { createPack } = await import(new URL("surf-ghosts.js", scriptURL || location.href).href);
        note2.remove();
        if (destroyed) return;
        pack = createPack(packPage, hud, { source: ghostSource, el, setText, move, sample, gapWith, redraw, phone: matchMedia("(pointer: coarse), (max-width: 600px)").matches, makeModel: box.makeGhost, freeModel: freeGhost, match: (other, anchors) => gapTable(move, other, anchors) });
      } catch (err) {
        note2.textContent = "Couldn’t open Ghosts. Go back and retry.";
        packPage.append(note2);
        console.warn("Ghost picker unavailable", err);
      } finally {
        loadingPack = false;
      }
    }
    pageLink(main, "graphics", "Graphics");
    const actionRow = (p, label, title, onClick) => {
      const b = el("button", "r3-opt r3-nav");
      b.type = "button";
      if (title) b.title = title;
      const value = el("b", "r3-value", "");
      b.append(el("span", "", label), value);
      b.addEventListener("click", () => onClick(value));
      p.append(b);
      return b;
    };
    let linkedBox = null;
    const linkDone = () => {
      usingLink = false;
      linkedBox?.remove();
      onLinkDone?.();
    };
    if (usingLink) {
      linkedBox = el("div", "r3-linked");
      const keep = el("button", "r3-linked-btn", "Keep them"), mine = el("button", "r3-linked-btn", "Use mine");
      keep.type = mine.type = "button";
      keep.addEventListener("click", () => {
        linkDone();
        changed();
      });
      mine.addEventListener("click", () => {
        const own = loadOpts();
        for (const k of Object.keys(DEFAULTS)) if (k !== "clean") opts[k] = own[k];
        linkDone();
        if (opts.free) resetFree();
        apply();
        redraw();
      });
      linkedBox.append(el("span", "", "Showing the settings from the link you opened (yours aren't changed)."), keep, mine);
      main.insertBefore(linkedBox, main.children[1] || null);
    }
    if (usingLink && !note.textContent) {
      const said = "Showing the settings from this link · Options to keep them";
      note.textContent = said;
      note.hidden = false;
      setTimeout(() => {
        if (note.textContent === said) note.textContent = "", note.hidden = true;
      }, 6e3);
    }
    actionRow(main, "Copy link with my settings", "a link to this replay that opens it with your HUD, trails, ghost and camera settings (not your frame rate, quality or HD), without changing the settings of whoever opens it", async (value) => {
      const code = encodeLinkOpts(opts);
      const [page2, query = ""] = (shareLink || location.pathname + location.search).split("?");
      const params = new URLSearchParams(query);
      for (const k of ["s", "t", "a", "b"]) params.delete(k);
      const left = params.toString(), path = page2 + (left && `?${left}`);
      const shareBase = loop?.active ? path + (path.includes("?") ? "&" : "?") + "a=" + loop.a + "&b=" + loop.b : path;
      const link = location.origin + shareBase + (code ? `${shareBase.includes("?") ? "&" : "?"}s=${code}` : "");
      let ok = false;
      try {
        await navigator.clipboard.writeText(link);
        ok = true;
      } catch {
      }
      if (!ok) prompt("copy this link:", link);
      setText(value, ok ? code ? "Copied ✓" : "Copied (all defaults) ✓" : "");
      setTimeout(() => setText(value, ""), 1800);
    });
    let resetAsked = 0;
    actionRow(main, "Reset all settings", "every replay setting back to how it starts (select twice)", (value) => {
      if (Date.now() - resetAsked > 3e3) {
        resetAsked = Date.now();
        setText(value, "Sure? Select again");
        setTimeout(() => Date.now() - resetAsked >= 3e3 && setText(value, ""), 3100);
        return;
      }
      resetAsked = 0;
      const fullWas = opts.fullTextures;
      for (const k of Object.keys(DEFAULTS)) if (k !== "clean") opts[k] = DEFAULTS[k];
      if (usingLink) linkDone();
      changed();
      setText(value, "Done ✓");
      setTimeout(() => setText(value, ""), 1500);
      if (fullWas !== opts.fullTextures) onReload?.();
    });
    let reportState = "";
    const refresh = () => setText(reportRow.querySelector(".r3-value"), reportState);
    const reportRow = choiceRow(main, "Send a problem report", "if this replay stutters, freezes or looks wrong: sends how it has been running (frame rate, picture size, graphics chip and browser; nothing personal) to the site's owner", () => {
      if (reportState === "sending…") return;
      reportState = "sending…";
      refresh();
      sendReport({ ...report, sentFrom: "options" }).then(() => {
        reportState = "sent, thanks!";
      }).catch((err) => {
        reportState = `failed: ${err.message}`.slice(0, 60);
      }).finally(refresh);
    }, () => reportState);
    const hudPage = page("hud", "SurfTimer HUD", "main");
    toggle(hudPage, "hud", "Enable HUD", "the timer panel, centre speed, info panel and extras (the keys and crosshair have their own switches)");
    toggle(hudPage, "said", "Stage and finish messages", "for a moment at the end of each stage, and at the finish: its time and the difference");
    choiceRow(hudPage, "Speed mode", "XY: across the ground (what Momentum shows). XYZ: with falling and climbing too. Z: falling and climbing only", () => opts.speedMode = SPEED_MODES[(SPEED_MODES.indexOf(opts.speedMode) + 1) % SPEED_MODES.length], () => opts.speedMode.toUpperCase());
    choiceRow(hudPage, "Compare to", "the live gap, splits and zone speeds against the world record, 2nd place (R2), my pb (PR), the slowest run still in a group (G1 to G6), or nothing", () => {
      opts.compareTo = nextCompare(opts.compareTo);
      if (others[opts.compareTo]?.error) delete others[opts.compareTo];
    }, () => opts.compareTo === "off" ? "Off" : opts.compareTo.toUpperCase());
    pageLink(hudPage, "timer", "Timer HUD");
    pageLink(hudPage, "center", "Center speed");
    pageLink(hudPage, "panel", "Info panel");
    pageLink(hudPage, "extras", "Extras");
    const timerPage = page("timer", "Timer HUD", "hud");
    toggle(timerPage, "info", "Show timer HUD");
    choiceRow(timerPage, "Position", "top left, or in the middle under the speed (above it when the speed is low on the screen), like ksf's. Or drag it anywhere while this menu is open", () => opts.timerPos = opts.timerPos === "corner" ? "middle" : "corner", () => ({ middle: "Middle", custom: "Moved" })[opts.timerPos] || "Top left");
    toggle(timerPage, "timerMode", "Mode", "how it's surfed (Normal, SW sideways, HSW half-sideways, BW backwards; /M the whole map, /S this stage), the track and the tickrate");
    toggle(timerPage, "timerSpeed", "Speed");
    toggle(timerPage, "timerEnergy", "Energy", "speed gained (+) or lost (−) since the last jump, with height taken into account");
    toggle(timerPage, "zoneSpeeds", "Zone speeds", "how fast you went into the stage or checkpoint you're in (and the wr)");
    toggle(timerPage, "stageSplits", "Stage splits", "the time of the last stage or checkpoint you finished, and against the wr");
    toggle(timerPage, "timerSync", "Strafe sync");
    const centerPage = page("center", "Center speed", "hud");
    toggle(centerPage, "speed", "Show speed");
    toggle(centerPage, "energy", "Show energy", "speed gained (+) or lost (−) since the last jump, with height taken into account: what strafing added and what ramps and walls took");
    toggle(centerPage, "speedColors", "Color changes", "the speed and energy in the gain colour while going up, the loss colour while going down");
    toggle(centerPage, "rampSpeeds", "Ramp speeds", "for a moment after landing on a ramp: your speed there, and against the ramp before");
    colour(centerPage, "gainColor", "Gain color");
    colour(centerPage, "lossColor", "Loss color");
    slider(centerPage, "speedX", "Position X", 0, 100, 1, "", () => (apply(), redraw()));
    slider(centerPage, "speedY", "Position Y", 0, 100, 1, "", () => (apply(), redraw()));
    const panelPage = page("panel", "Info panel", "hud");
    toggle(panelPage, "infoPanel", "Show info panel", "top right: the map, whose run this is and its time");
    toggle(panelPage, "pbWr", "PB / WR info", "the world record's time and who set it, under this run's, and the same with my pb for the stage it's in");
    const extrasPage = page("extras", "Extras", "hud");
    toggle(extrasPage, "accelBar", "Accel bar", "how fast the speed is going up (right) or down (left)");
    toggle(extrasPage, "speedGraph", "Speed graph", "the speed over the last seconds, with a line where each stage began");
    choiceRow(extrasPage, "Speed graph length", "", () => opts.graphSeconds = opts.graphSeconds === "4" ? "10" : "4", () => `${opts.graphSeconds} s`);
    toggle(extrasPage, "energyBar", "Energy KE/PE bar", "kinetic energy (speed) against potential energy (height above the run's lowest point)");
    toggle(extrasPage, "strafeMeter", "Strafe meter", "how fast you're turning, green with the matching strafe key held, red with the wrong one or both; under it, how much of the speed a perfect strafe would add the last one got");
    toggle(extrasPage, "route", "Speed route line");
    toggle(extrasPage, "keySpeed", "Speed in key panel");
    const linesPage = page("lines", "Trails & ghost", "main");
    toggle(linesPage, "trail", "Speed trails");
    toggle(linesPage, "ghost", "World record ghost");
    toggle(linesPage, "wrRoute", "WR speed route line");
    toggle(linesPage, "cmpGhost", "Compared run ghost", "with Compare to set to PR or G1 to G6: that run as a teal ghost with its own trail and name tag");
    const wrWidthRow = choiceRow(linesPage, "WR line thickness", "how thick the world record's trail and speed route line are, so they're easy to tell from yours", () => opts.wrWidth = WR_WIDTHS[(WR_WIDTHS.indexOf(opts.wrWidth) + 1) % WR_WIDTHS.length], () => WR_WIDTH_NAMES[opts.wrWidth]);
    wrRows.push(wrWidthRow);
    wrWidthRow.hidden = !wr;
    const graphicsPage = page("graphics", "Graphics", "main");
    let atThirty = false, heldRate = 0, heldFor = "";
    const rateHelp = el("p", "r3-camera-help");
    const describeRate = () => setText(rateHelp, opts.quality !== "auto" ? fixedRateText() : opts.frameRate === "max" ? "Follow your screen’s refresh rate. Skips edge smoothing and 4K scaling." : opts.frameRate === "30" ? "Hold a steady 30 FPS: half the graphics work, for laptops, battery and heavy maps. Keeps as much detail as it can at 30." : opts.frameRate === "60" ? atThirty ? "Targeting 30 FPS for smoother playback. Tries 60 again when there’s room." : "Adjust detail to hold 60 FPS. Falls back to 30 if needed." : FIXED_RATES[opts.frameRate] ? fixedRateHelp(+opts.frameRate) : "Balance smooth playback and detail. Select Frame rate to switch to 30, 60, 120, 144 or 240 FPS, or Max.");
    function fixedRateHelp(hz) {
      const rate = heldFor === opts.frameRate && heldRate && heldRate < hz ? heldRate : hz;
      const half = Math.round(rate / 2);
      if (atThirty) return `Targeting ${half} FPS for smoother playback. Tries ${rate} again when there’s room.`;
      return rate < hz ? `Your screen shows ${rate} FPS at most, so this holds ${rate}. Lowers detail as needed, and falls back to ${half} if that isn’t enough.` : `Adjust detail to hold ${hz} FPS (needs a ${hz} Hz screen). Falls back to ${half} if needed.`;
    }
    function fixedRateText() {
      const hz = FIXED_RATES[opts.frameRate];
      const note2 = `Detail stays at ${QUALITY_NAMES[opts.quality]} (Quality below). `;
      if (opts.frameRate === "max") return `${note2}Draws as often as your screen refreshes.`;
      if (hz === 30) return `${note2}Holds a steady 30 FPS.`;
      if (hz) return atThirty ? `${note2}Targeting ${Math.round(hz / 2)} FPS for a moment, and back to ${hz} as soon as there’s room.` : `${note2}Aims for ${hz} FPS: eases off a little for a heavy moment, and falls back to ${Math.round(hz / 2)} only if that isn’t enough.`;
      return `${note2}Draws as smoothly as it can.`;
    }
    choiceRow(graphicsPage, "Frame rate", "Auto, 30–240 FPS or Max", () => opts.frameRate = FRAME_RATES[(FRAME_RATES.indexOf(opts.frameRate) + 1) % FRAME_RATES.length], () => FIXED_RATES[opts.frameRate] ? `${opts.frameRate} FPS` : opts.frameRate === "max" ? "Max" : "Auto");
    refreshers.push(describeRate);
    graphicsPage.append(rateHelp);
    const qualityHelp = el("p", "r3-camera-help");
    choiceRow(graphicsPage, "Quality", "Auto, Low, Medium, High or Max", () => opts.quality = QUALITIES[(QUALITIES.indexOf(opts.quality) + 1) % QUALITIES.length], () => QUALITY_NAMES[opts.quality]);
    refreshers.push(() => setText(qualityHelp, (softGL === true ? "Your browser draws 3D without the graphics card (hardware acceleration off), so replays use the simpler lighting, and a smaller picture on heavy parts, to keep the frame rate. " : "") + { auto: "Lowers and raises the picture's sharpness to keep the frame rate smooth.", low: "A softer picture (about half resolution) and simpler far-away ground: for slow laptops and heavy maps.", medium: "Three quarters of your screen's resolution: a good middle for most laptops.", high: "Your screen's full resolution and every model, always. The frame rate may drop on heavy maps.", max: "Full resolution plus edge smoothing, and up to 4K on a big screen: the sharpest picture, for a strong graphics card." }[opts.quality]));
    graphicsPage.append(qualityHelp);
    slider(graphicsPage, "fov", "Field of view", FOV_MIN, FOV_MAX, 5, "°", () => redraw());
    const fullRow = toggle(graphicsPage, "fullTextures", "Full-quality textures", "the map's own textures, props and sky exactly as the game has them, up to 2048 px (usually around 10 MB more to download, 60 on the biggest maps). Turn it off on a slow connection.");
    fullRow.hidden = !s3tc || matchMedia("(pointer: coarse)").matches;
    boxes.fullTextures.addEventListener("change", () => onReload?.());
    toggle(graphicsPage, "standins", "Stand-ins for game textures", "a pattern in the surface's colour where the map uses the game's own textures (they aren't in the map file)");
    toggle(graphicsPage, "missing", "Checkerboard missing textures");
    toggle(graphicsPage, "readHere", "Read replays in this browser", "always read replay files on this device instead of the site's server (it saves the server's time; from the next replay you open)");
    showPage("main");
    scene.append(canvas, hud);
    stage.append(scene, menu);
    if (previousReport) {
      const offer = el("div", "r3-report");
      const text = el("span", "", `The last replay${previousReport.map && previousReport.map !== move.map ? ` (${previousReport.map})` : ""} didn't close normally: it may have frozen or crashed. Send its log to help fix it?`);
      const send = el("button", "r3-report-btn", "send its log");
      const skip = el("button", "r3-report-btn", "no thanks");
      send.type = skip.type = "button";
      const forget = () => {
        try {
          const now = JSON.parse(localStorage.getItem(REPORT_KEY) || "null");
          if (now?.started === previousReport.started) localStorage.removeItem(REPORT_KEY);
        } catch {
        }
      };
      send.addEventListener("click", () => {
        send.disabled = skip.disabled = true;
        text.textContent = "Sending…";
        sendReport({ ...previousReport, sentFrom: "after a crash" }).then(() => {
          forget();
          text.textContent = "Sent. Thanks!";
          send.remove();
          skip.textContent = "ok";
          skip.disabled = false;
        }).catch((err) => {
          text.textContent = `Couldn't send it: ${err.message}`;
          send.disabled = skip.disabled = false;
        });
      });
      skip.addEventListener("click", () => {
        forget();
        offer.remove();
      });
      offer.append(text, send, skip);
      stage.append(offer);
    }
    function offerFull() {
      if (destroyed || lost) return;
      const offer = el("div", "r3-report");
      const show = el("button", "r3-report-btn", "show them"), skip = el("button", "r3-report-btn", "not now");
      show.type = skip.type = "button";
      show.addEventListener("click", () => onReload?.());
      skip.addEventListener("click", () => offer.remove());
      offer.append(el("span", "", "This map's full-quality textures are in now."), show, skip);
      stage.append(offer);
    }
    let infoHeight = 0, sized = false;
    function placeTimer() {
      if (opts.timerPos === "custom") {
        info.classList.add("r3-info-middle", "r3-info-placed");
        info.classList.remove("r3-info-above");
        info.style.left = `${opts.timerX}%`;
        info.style.top = `${opts.timerY}%`;
        info.style.bottom = "";
        return;
      }
      info.classList.remove("r3-info-placed");
      const middle = opts.timerPos === "middle";
      const y = outside2() && opts.speedY === DEFAULTS.speedY ? 86 : opts.speedY;
      const extras = (opts.speed ? opts.energy ? 40 : 28 : 0) + (opts.speed && opts.rampSpeeds ? 20 : 0) + 17 * ["accelBar", "energyBar", "strafeMeter"].filter((k2) => opts[k2]).length;
      const k = hudScale(), h = sized ? cssSize?.[1] || 0 : 0;
      const above = middle && (y > 72 || h > 0 && h * y / 100 + (extras + 10 + infoHeight) * k > h - 6);
      info.classList.toggle("r3-info-middle", middle);
      info.classList.toggle("r3-info-above", above);
      info.style.left = middle ? `${opts.speedX}%` : "";
      info.style.top = middle && !above ? `calc(${y}% + ${extras + 10}px * var(--r3-hud, 1))` : "";
      info.style.bottom = above ? `calc(${100 - y}% + ${opts.groundChip ? 62 : 38}px * var(--r3-hud, 1))` : "";
    }
    if (typeof ResizeObserver === "function") {
      new ResizeObserver((entries) => {
        const next = entries[entries.length - 1].contentRect.height;
        if (Math.abs(next - infoHeight) < 1) return;
        infoHeight = next;
        if (opts.timerPos === "middle") placeTimer();
      }).observe(info);
    }
    function draggable(node, place) {
      let grab = null;
      node.addEventListener("pointerdown", (ev) => {
        if (menu.hidden || ev.button !== 0) return;
        ev.preventDefault();
        ev.stopPropagation();
        const r = node.getBoundingClientRect();
        grab = { id: ev.pointerId, dx: ev.clientX - (r.left + r.width / 2), dy: ev.clientY - (r.top + r.height / 2), area: hud.getBoundingClientRect() };
        node.setPointerCapture(ev.pointerId);
        node.classList.add("r3-dragging");
      });
      node.addEventListener("pointermove", (ev) => {
        if (!grab || ev.pointerId !== grab.id) return;
        const a = grab.area;
        const x = (ev.clientX - grab.dx - a.left) / a.width * 100, y = (ev.clientY - grab.dy - a.top) / a.height * 100;
        place(Math.round(Math.max(0, Math.min(100, x)) * 10) / 10, Math.round(Math.max(0, Math.min(100, y)) * 10) / 10);
        apply();
        redraw();
      });
      const drop = (ev) => {
        if (!grab || ev.pointerId !== grab.id) return;
        grab = null;
        node.classList.remove("r3-dragging");
        changed();
      };
      node.addEventListener("pointerup", drop);
      node.addEventListener("pointercancel", drop);
    }
    draggable(info, (x, y) => {
      opts.timerPos = "custom";
      opts.timerX = x;
      opts.timerY = y;
    });
    draggable(keys, (x, y) => {
      opts.keysX = x;
      opts.keysY = y;
    });
    draggable(speed, (x, y) => {
      opts.speedX = Math.round(x);
      opts.speedY = Math.round(y);
    });
    let miniMap, makeMiniMap, fetchingMap = false, showMap = false;
    function updateMap(t, s, w, cw) {
      if (!makeMiniMap) {
        if (fetchingMap) return;
        fetchingMap = true;
        import(new URL("surf-minimap.js", scriptURL || location.href).href).then((mod) => {
          makeMiniMap = mod.createMiniMap;
          if (!destroyed && showMap) redraw();
        }).catch((err) => {
          showMap = false;
          console.warn("Mini-map unavailable", err);
        }).finally(() => {
          fetchingMap = false;
        });
        return;
      }
      miniMap ||= makeMiniMap(topRight, { move, zones, cutBetween, sample, el, fmt, hudClock, onSeek, redraw });
      const other = others[opts.compareTo];
      miniMap.update(cssSize, t, s, wr, w, other?.move ? other : null, cw, gapWr, opts.speedMode, pack?.runs.length ? pack : null);
    }
    const apply = () => {
      wantCompare();
      const on = !!opts.hud;
      const placedKeys = opts.keysX != null && opts.keysY != null;
      keys.classList.toggle("r3-placed", placedKeys);
      keys.style.left = placedKeys ? `${opts.keysX}%` : "";
      keys.style.top = placedKeys ? `${opts.keysY}%` : "";
      stage.classList.toggle("r3-arrange", !menu.hidden);
      cross2.hidden = !opts.crosshair || outside2();
      keys.hidden = !opts.keys;
      speed.hidden = !on || !opts.speed;
      info.hidden = !on || !opts.info;
      panel.hidden = !on || !opts.infoPanel;
      showMap = on && !opts.clean && opts.miniMap && !!onSeek;
      hud.classList.toggle("r3-with-map", showMap);
      hud.classList.toggle("r3-with-graph", on && opts.speedGraph);
      if (!showMap && miniMap) {
        miniMap.remove();
        miniMap = null;
      }
      panelWr.hidden = !opts.pbWr || !about.wrTime;
      panelStage.hidden = !opts.pbWr;
      fpsBox.hidden = !opts.fps;
      chip.hidden = !opts.groundChip;
      energyValue.hidden = !opts.energy;
      speedRow.hidden = !opts.keySpeed;
      for (const [node, k] of [[infoMode, "timerMode"], [infoSpeed, "timerSpeed"], [infoEnergy, "timerEnergy"], [infoZoneSpeed, "zoneSpeeds"], [infoSplit, "stageSplits"], [infoSync, "timerSync"]]) node.hidden = !opts[k];
      keys.classList.toggle("r3-keys-speed", !!opts.keySpeed);
      for (const k in boxes) boxes[k].checked = !!opts[k];
      for (const r of refreshers) r();
      stage.classList.toggle("r3-free", !!opts.free);
      stage.classList.toggle("r3-chase", !!opts.chase);
      stage.classList.toggle("r3-clean", !!opts.clean);
      stage.style.setProperty("--r3-gain", opts.gainColor);
      stage.style.setProperty("--r3-loss", opts.lossColor);
      const y = outside2() && opts.speedY === DEFAULTS.speedY ? 86 : opts.speedY;
      speed.style.left = `${opts.speedX}%`;
      speed.style.top = `${y}%`;
      chip.style.left = `${opts.speedX}%`;
      chip.style.top = `calc(${y}% - 42px)`;
      placeTimer();
      stage.classList.toggle("r3-fly", !!opts.fly);
      cameraHelp.textContent = opts.fly ? "Click the picture to look around, Esc to let go. W A S D to fly, E and Q up and down, Shift faster, scroll to change speed. X to go back." : opts.free ? "Drag to orbit. Pinch or scroll to zoom." : opts.chase ? "Pinch or scroll to move the camera closer or further." : "";
      cameraHelp.hidden = !outside2();
      wake();
    };
    const sync = typeof BroadcastChannel === "function" ? new BroadcastChannel(OPTS_KEY) : null;
    const pageOf = () => {
      try {
        return top.location.href;
      } catch {
        return location.href;
      }
    };
    const share = () => {
      try {
        sync?.postMessage({ opts: { ...opts }, page: pageOf() });
      } catch {
      }
    };
    if (sync) {
      sync.onmessage = (ev) => {
        const o = ev.data?.opts;
        if (!o || destroyed || usingLink) return;
        let changed2 = false;
        for (const k of Object.keys(DEFAULTS)) {
          if (!(k in o)) continue;
          if (k === "fly") continue;
          if (k === "clean" && ev.data.page !== pageOf()) continue;
          if (typeof DEFAULTS[k] === "boolean") {
            if (typeof o[k] !== "boolean" || o[k] === !!opts[k]) continue;
            setOpt(k, o[k]);
          } else {
            const v = cleanOpt(k, o[k]);
            if (v === opts[k]) continue;
            opts[k] = v;
          }
          changed2 = true;
        }
        if (!changed2) return;
        apply();
        redraw();
      };
    }
    const free = { yaw: 0, pitch: 20, dist: 180 };
    function resetFree() {
      const s = sample(move, lastT);
      free.yaw = s.yaw;
      free.pitch = 20;
      free.dist = 180;
    }
    const fly = { pos: null, yaw: 0, pitch: 0, speed: 900, keys: /* @__PURE__ */ new Set(), frame: 0, last: 0 };
    function startFly() {
      const s = sample(move, lastT);
      fly.pos = [s.pos[0], s.pos[1], s.pos[2] + 64];
      fly.yaw = s.yaw;
      fly.pitch = s.pitch;
    }
    function stopFly() {
      fly.keys.clear();
      if (document.pointerLockElement === canvas) document.exitPointerLock();
    }
    const FLY_KEYS = { KeyW: [1, 0, 0], KeyS: [-1, 0, 0], KeyD: [0, 1, 0], KeyA: [0, -1, 0], KeyE: [0, 0, 1], KeyQ: [0, 0, -1] };
    const flyStep = (now) => {
      fly.frame = 0;
      if (!opts.fly || destroyed || !fly.keys.size) return;
      const dt = Math.min(0.1, Math.max(0, now - fly.last) / 1e3);
      fly.last = now;
      const way = [0, 0, 0];
      for (const k of fly.keys) FLY_KEYS[k]?.forEach((v2, c) => way[c] += v2);
      const ahead = dirOf(fly.yaw, fly.pitch), side = dirOf(fly.yaw - 90, 0);
      const go = [0, 1, 2].map((c) => ahead[c] * way[0] + side[c] * way[1] + (c === 2 ? way[2] : 0));
      const len = Math.hypot(...go), v = fly.speed * (fly.keys.has("Shift") ? 3 : 1);
      if (len > 1e-6) for (let c = 0; c < 3; c++) fly.pos[c] = Math.max(-65536, Math.min(65536, fly.pos[c] + go[c] / len * v * dt));
      redraw();
      fly.frame = requestAnimationFrame(flyStep);
    };
    const flyKey = (ev) => {
      if (!opts.fly) return;
      const name = ev.key === "Shift" ? "Shift" : ev.code;
      if (ev.type === "keyup") return void fly.keys.delete(name);
      if (ev.ctrlKey || ev.metaKey || ev.altKey || !(name === "Shift" || FLY_KEYS[name])) return;
      if (ev.target?.isContentEditable || /^(TEXTAREA|SELECT)$/.test(ev.target?.tagName) || ev.target?.tagName === "INPUT" && !/^(range|checkbox)$/.test(ev.target.type)) return;
      if (name !== "Shift") {
        ev.preventDefault();
        ev.stopPropagation();
      }
      fly.keys.add(name);
      if (!fly.frame) {
        fly.last = performance.now();
        fly.frame = requestAnimationFrame(flyStep);
      }
    };
    const flyLook = (dx, dy) => {
      fly.yaw -= dx * 0.12;
      fly.pitch = Math.max(-89, Math.min(89, fly.pitch + dy * 0.12));
      redraw();
    };
    const lockedLook = (ev) => opts.fly && document.pointerLockElement === canvas && flyLook(ev.movementX, ev.movementY);
    const letGo = () => fly.keys.clear();
    addEventListener("keydown", flyKey, true);
    addEventListener("keyup", flyKey, true);
    addEventListener("blur", letGo);
    document.addEventListener("mousemove", lockedLook);
    let pressed = null;
    canvas.addEventListener("pointerdown", (ev) => pressed = ev.button === 0 && ev.pointerType === "mouse" ? [ev.clientX, ev.clientY] : null);
    canvas.addEventListener("click", (ev) => {
      const from = pressed;
      pressed = null;
      if (!from || !menu.hidden || Math.hypot(ev.clientX - from[0], ev.clientY - from[1]) > 4) return;
      if (opts.fly) {
        if (document.pointerLockElement !== canvas) canvas.requestPointerLock?.()?.catch?.(() => {
        });
      } else onToggle?.();
    });
    const pointers = /* @__PURE__ */ new Map();
    const separation = () => {
      const [a, b] = pointers.values();
      return Math.hypot(a.x - b.x, a.y - b.y);
    };
    let chaseDist = 170;
    const zoom = (factor) => {
      if (opts.fly) fly.speed = Math.max(100, Math.min(8e3, fly.speed / factor));
      else if (opts.chase) chaseDist = Math.max(70, Math.min(900, chaseDist * factor));
      else free.dist = Math.max(60, Math.min(6e3, free.dist * factor));
    };
    const handles = (ev) => opts.free || opts.fly && document.pointerLockElement !== canvas || opts.chase && ev.pointerType === "touch";
    canvas.addEventListener("pointerdown", (ev) => {
      if (!handles(ev) || ev.button !== 0 || pointers.size >= 2) return;
      pointers.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
      canvas.setPointerCapture(ev.pointerId);
    });
    canvas.addEventListener("pointermove", (ev) => {
      const prev = pointers.get(ev.pointerId);
      if (!handles(ev) || !prev) return;
      const gap = pointers.size === 2 ? separation() : null;
      pointers.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
      if (opts.fly) return gap === null ? flyLook(ev.clientX - prev.x, ev.clientY - prev.y) : void 0;
      if (gap === null && !opts.free) return;
      if (gap === null) {
        free.yaw -= (ev.clientX - prev.x) * 0.3;
        free.pitch = Math.max(-89, Math.min(89, free.pitch + (ev.clientY - prev.y) * 0.3));
      } else {
        const next = separation();
        if (gap > 1 && next > 1) zoom(gap / next);
      }
      redraw();
    });
    const endPointer = (ev) => pointers.delete(ev.pointerId);
    for (const event of ["pointerup", "pointercancel", "lostpointercapture"]) canvas.addEventListener(event, endPointer);
    canvas.addEventListener("wheel", (ev) => {
      if (!outside2()) return;
      ev.preventDefault();
      zoom(Math.exp(ev.deltaY * 15e-4));
      redraw();
    }, { passive: false });
    const jumps = jumpTimes(move);
    const stats = hudStats(move);
    const jumpsAt = jumpTimes({ ...move, jumpKey: false }).filter((j) => j >= 0);
    const jumpCount = (t) => {
      let n = 0;
      while (n < jumpsAt.length && jumpsAt[n] <= t + 1e-6) n++;
      return n;
    };
    const stageStarts = zones.filter((z) => z.time > 0 && /^Stage \d+$/.test(z.label)).map((z) => z.time);
    const styles = surfStyles(move, stageStarts);
    let strafes = null;
    const STYLE_NAMES = ["SW", "HSW", "BW"];
    function styleText(i, t) {
      const name = (bits) => STYLE_NAMES.find((_, k) => bits & 1 << k);
      const staged = stageStarts.length > 0, began = stageStarts.filter((v) => v <= t).pop();
      const run = t > 1.1 && name(styles[i] & 7), part = staged && began !== void 0 && t - began > 1.1 && name(styles[i] >> 3);
      return [run && (staged ? `${run}/M` : run), part && `${part}/S`].filter(Boolean).join(" ") || "Normal";
    }
    const heading = headingTable(move);
    const steadyView = cameraView(move);
    let lastT = move.t[0];
    if (opts.free) resetFree();
    let gapWr = null;
    const buildGap = () => {
      gapWr = null;
      if (!wr) return;
      try {
        gapWr = gapTable(move, wr, wrAnchors);
      } catch {
      }
    };
    buildGap();
    const gapAt = (t) => gapWith(t, gapWr, wr);
    function gapWith(t, table, other) {
      if (!table || !other || t < 0) return null;
      if (t >= move.runTime - 1e-6) return other.runTime ? move.runTime - other.runTime : null;
      const [i, f] = locate(move, t);
      const a = table[i], b = table[Math.min(i + 1, table.length - 1)];
      if (Number.isNaN(a)) return null;
      const w = Number.isNaN(b) || cutBetween(move, i, Math.min(i + 1, move.t.length - 1)) ? a : a + (b - a) * f;
      return t - w;
    }
    const others = {};
    function setCompare(key2, run) {
      if (!COMPARE.includes(key2) || key2 === "wr" || key2 === "off") return;
      if (run?.same) {
        others[key2] = { same: true };
        if (opts.compareTo === key2) {
          opts.compareTo = nextCompare(key2);
          persist();
          apply();
        }
      } else if (!run || run.error) {
        others[key2] = { error: run?.error || "not available" };
      } else {
        let gap = null;
        try {
          if (run.move) gap = gapTable(move, run.move, run.anchors || []);
        } catch {
        }
        others[key2] = { hash: run.hash, label: run.label || key2.toUpperCase(), name: run.name || "", time: run.time ?? run.move?.runTime ?? null, move: run.move || null, gap, zones: run.zones || [] };
      }
      redraw();
    }
    const nextCompare = (k) => {
      let i = COMPARE.indexOf(k);
      do
        i = (i + 1) % COMPARE.length;
      while (others[COMPARE[i]]?.same);
      return COMPARE[i];
    };
    let compareTimer = 0;
    function wantCompare() {
      clearTimeout(compareTimer);
      const k = opts.compareTo;
      if (k === "wr" || k === "off" || others[k]) return;
      if (!onCompare) return void (others[k] = { error: "not available here" });
      compareTimer = setTimeout(() => {
        if (destroyed || opts.compareTo !== k || others[k]) return;
        others[k] = { loading: true };
        onCompare(k);
      }, 900);
    }
    let peeked = false;
    function peekPr() {
      if (peeked || !onCompare) return;
      peeked = true;
      if (!others.pr) onCompare("pr", { peek: true });
    }
    function compareRun() {
      const k = opts.compareTo;
      if (k === "off") return null;
      if (k === "wr") {
        if (!about.wrTime && !wr) return { note: "" };
        return { label: "WR", name: wrName, time: about.wrTime ?? wr?.runTime ?? null, gap: (t) => gapAt(t), zoneVs: (z) => zones[z]?.vs ?? null, zoneSpeed: (z) => zones[z]?.wrSpeed ?? null, wr: true, move: wr, table: gapWr };
      }
      const o = others[k];
      if (o?.same) return { note: "this replay is the PR" };
      if (!o || o.loading) return { note: `loading ${k.toUpperCase()}…` };
      if (o.error) return { note: `${k.toUpperCase()}: ${o.error}` };
      return { label: o.label, name: o.name, time: o.time, gap: (t) => gapWith(t, o.gap, o.move), zoneVs: (z) => o.zones[z]?.vs ?? null, zoneSpeed: (z) => o.zones[z]?.speed ?? null, move: o.move, table: o.gap };
    }
    const stageRecords = /* @__PURE__ */ new Map();
    function stageRecord(t) {
      if (!onStage || !stageStarts.length || t < 0) return "";
      const n = 1 + stageStarts.filter((v) => v <= t + 1e-6).length;
      if (!stageRecords.has(n)) {
        stageRecords.set(n, "");
        Promise.resolve(onStage(n)).then((d) => {
          if (destroyed || !d) return;
          stageRecords.set(n, [d.wr && `Stage ${n} WR ${d.wr}`, d.pb && `PR ${d.pb}`].filter(Boolean).join(" · "));
          redraw();
        }).catch(() => {
        });
      }
      return stageRecords.get(n);
    }
    function cmpGhostRun() {
      const k = opts.compareTo;
      if (!opts.cmpGhost || k === "wr" || k === "off") return null;
      const o = others[k];
      if (pack && (pack.has(o?.hash) || pack.runs.length >= pack.limit)) return null;
      return o?.move && o.label ? o : null;
    }
    let idleTimer = 0;
    function wake() {
      clearTimeout(idleTimer);
      stage.classList.remove("r3-idle");
      const big = () => (document.fullscreenElement === stage || stage.classList.contains("r3-expanded")) && isPlaying();
      if (opts.clean || big()) idleTimer = setTimeout(() => (opts.clean || big()) && menu.hidden && stage.classList.add("r3-idle"), 2500);
    }
    for (const ev of ["pointermove", "pointerdown", "keydown", "focusin", "fullscreenchange"]) stage.addEventListener(ev, wake, { passive: true });
    apply();
    let cssSize = null, nativePixels = 0, screenRatio = 0;
    sized = true;
    function resize() {
      cssSize ||= [canvas.clientWidth, canvas.clientHeight];
      const ratio = window.devicePixelRatio || 1;
      const changed2 = screenRatio !== ratio;
      if (changed2) {
        screenRatio = ratio;
        quality.reset();
        quality.pixels = BASE_PIXELS;
        quality.aa = false;
        nativePixels = Math.min(pixelLimit, cssSize[0] * cssSize[1] * ratio * ratio);
      }
      const dpr = pictureRatio(cssSize[0], cssSize[1], ratio, Math.min(quality.pixels, pixelLimit), renderScale, maxSide);
      const w = Math.max(1, Math.round(cssSize[0] * dpr)), h = Math.max(1, Math.round(cssSize[1] * dpr));
      if (!changed2 && renderScale < 1 && Math.abs(canvas.width - w) <= 1 && Math.abs(canvas.height - h) <= 1) return;
      if (canvas.width !== w || canvas.height !== h) frameNotes.add(`picture ${w}×${h}`);
      if (canvas.width !== w) canvas.width = w;
      if (canvas.height !== h) canvas.height = h;
    }
    const ro = new ResizeObserver((entries) => {
      const box2 = entries[entries.length - 1].contentRect;
      if (cssSize?.[0] !== box2.width || cssSize?.[1] !== box2.height) screenRatio = 0;
      cssSize = [box2.width, box2.height];
      if (opts.timerPos === "middle") placeTimer();
      redraw();
    });
    ro.observe(canvas);
    let onScreen = true;
    const io = typeof IntersectionObserver === "function" ? new IntersectionObserver((entries) => {
      onScreen = entries[entries.length - 1].isIntersecting;
      if (onScreen) redraw();
      else resetPlayback();
    }) : null;
    io?.observe(canvas);
    const planes = new Float64Array(24);
    const MIN_PROP_PIXELS = 1.5;
    let cullEye = [0, 0, 0], pixelsPerUnit = 0, nearRadius = 0, leanTerrain = false;
    const multi = gl.getExtension("WEBGL_multi_draw");
    let counts = new Int32Array(0), offsets = new Int32Array(0);
    function reserveDraws(n) {
      if (counts.length >= n) return;
      counts = new Int32Array(n);
      offsets = new Int32Array(n);
    }
    function addDraw(n, start, end) {
      if (start === end) return n;
      if (n && offsets[n - 1] + counts[n - 1] * 4 === start * 4) {
        counts[n - 1] += end - start;
        return n;
      }
      counts[n] = end - start;
      offsets[n] = start * 4;
      return n + 1;
    }
    function submit(n) {
      if (multi && n > 1) multi.multiDrawElementsWEBGL(gl.TRIANGLES, counts, 0, gl.UNSIGNED_INT, offsets, 0, n);
      else for (let i = 0; i < n; i++) gl.drawElements(gl.TRIANGLES, counts[i], gl.UNSIGNED_INT, offsets[i]);
    }
    function waterVisible(ranges) {
      if (!ranges) return true;
      const hidden = ranges.hidden?.();
      for (let i = 0; i < ranges.ends.length; i++) if (!hidden?.[i] && !outside2(ranges.bounds, i * 6, planes)) return true;
      return false;
    }
    function drawVisible(ranges, first, clip = planes, eye = cullEye) {
      const hidden = ranges.hidden?.();
      const covered = ranges.stacks?.(cullEye, nearRadius, hidden, atm?.sky?.box);
      const terrain = (renderScale < 0.62 || leanTerrain) && ranges.terrain;
      const density = rateMode === "60" && renderScale <= 0.5 ? pixelsPerUnit / 1.5 : pixelsPerUnit;
      reserveDraws(ranges.ends.length);
      let n = 0;
      for (let i = 0; i < ranges.ends.length; i++) {
        const end = ranges.ends[i];
        if (!hidden?.[i] && !covered?.[i] && !ranges.inSky?.[i] && !outside2(ranges.bounds, i * 6, clip)) {
          if (terrain && i >= terrain.groups && distantPatch(ranges.bounds, i * 6, eye, density, terrain.error[i - terrain.groups])) {
            const patch = i - terrain.groups;
            n = addDraw(n, terrain.lod[patch], terrain.lod[patch + 1]);
          } else n = addDraw(n, first, end);
        }
        first = end;
      }
      if (n >= 48 && ranges.pack) {
        ranges.pack(n, counts, offsets);
        if (ranges.pack.sent >= 3e3) frameNotes.add(`see-through list ${Math.round(ranges.pack.sent / 3)} triangles`);
        ranges.pack.sent = 0;
      } else submit(n);
      return n;
    }
    const perfKey = `surf3dPerf2:${move.map || ""}:${screen.width}x${screen.height}@${window.devicePixelRatio || 1}`;
    let saved = null;
    try {
      saved = JSON.parse(localStorage.getItem(perfKey));
    } catch {
    }
    let idlePeriod = Infinity, idleFrame = 0, idleStart, idleFrom, idleCount = 0;
    function measureIdle(now) {
      idleFrame = 0;
      if (destroyed || lost || document.hidden) return;
      idleStart ??= now;
      idleFrom ??= now;
      if (idleCount >= 8 && now - idleFrom >= 24) {
        idlePeriod = Math.min(idlePeriod, (now - idleFrom) / idleCount);
        idleFrom = now;
        idleCount = 0;
      }
      idleCount++;
      if (now - idleStart < 300 || !Number.isFinite(idlePeriod) && now - idleStart < 1500) idleFrame = requestAnimationFrame(measureIdle);
    }
    function sampleRefresh() {
      if (idleFrame || Number.isFinite(idlePeriod)) return;
      idleStart = idleFrom = void 0;
      idleCount = 0;
      idleFrame = requestAnimationFrame(measureIdle);
    }
    sampleRefresh();
    const queue = frameQueue(gl);
    const balanced = frameBudget(saved);
    let rateMode = "auto", presetWas = false;
    let quality = balanced, renderScale = quality.scale, propBudget = quality.budget, propCost = 0;
    let saveTimer = 0;
    function savePerf() {
      clearTimeout(saveTimer);
      saveTimer = 0;
      try {
        localStorage.setItem(perfKey, JSON.stringify({ s: Math.round(balanced.scale * 100) / 100, b: Math.round(balanced.budget), e: startEases }));
      } catch {
      }
    }
    const startEases = saved?.e && typeof saved.e === "object" ? { ...saved.e } : {};
    const easeKey = () => `${opts.quality}${softGL ? "-soft" : ""}`;
    function noteStartEase(t, ease) {
      if (t < 8 || t > 9 || startEases[easeKey()] === ease) return;
      startEases[easeKey()] = ease;
      clearTimeout(saveTimer);
      saveTimer = setTimeout(savePerf, 1200);
    }
    const propBins = new Int32Array(2048);
    let propNext = new Int32Array(0);
    let propSize = new Float32Array(0), propVisible = new Uint32Array(0), propKeep = new Uint8Array(0);
    function propRadius(bounds, b, x, y, z) {
      const dx = bounds[b + 3] - bounds[b], dy = bounds[b + 4] - bounds[b + 1], dz = bounds[b + 5] - bounds[b + 2];
      const cx = bounds[b] + dx / 2 - x, cy = bounds[b + 1] + dy / 2 - y, cz = bounds[b + 2] + dz / 2 - z;
      const r = 0.5 * Math.sqrt(dx * dx + dy * dy + dz * dz);
      const d = Math.sqrt(cx * cx + cy * cy + cz * cz);
      return d > r ? r * pixelsPerUnit / d : Infinity;
    }
    function drawSeeProps(mvp, eye, room, sky = null, offset = null) {
      if (!props?.see || !model || opts.missing) return;
      withPropTextures(() => {
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
        gl.depthMask(false);
        gl.uniform1f(U.uPremul, 1);
        if (sky) {
          gl.uniform1f(U.uGain, lightmap ? exposure : 1);
          gl.bindVertexArray(props.vao);
          drawProps(props.ranges, sky, true);
        } else drawMesh(props, mvp, "see", props.count, [0, 0, 0], 0, 1, 0, 0, lightmap ? exposure : 1);
        gl.uniform1f(U.uPremul, 0);
        gl.depthMask(true);
        gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
        gl.disable(gl.BLEND);
      }, mvp, eye, room, sky, offset);
    }
    function drawProps(ranges, sky, see = false) {
      const { bounds, ends, lodEnds, tiny } = ranges, n = ends.length;
      const hidden = sky ? null : ranges.hidden?.();
      const list = see ? sky ? props.see.filter((k) => props.inSky?.[k]) : props.see : sky && props.skyRanges;
      const clip = sky ? skyPlanes : planes;
      const eye = sky ? skyEye : cullEye;
      const limit = propLimit(propBudget, sky, renderScale, rateMode);
      const crowded = renderScale < 0.56 && limit <= 12e4;
      const min = sky && !crowded ? 0.75 : MIN_PROP_PIXELS;
      const regularLOD = crowded ? 52 : renderScale < 0.56 ? 42 : renderScale < 0.7 ? 28 : 14;
      const tinyLOD = crowded ? 14 : 9;
      if (propSize.length < n) {
        propSize = new Float32Array(n);
        propVisible = new Uint32Array(n);
        propKeep = new Uint8Array(n);
        propNext = new Int32Array(n);
      }
      let count = 0, total = 0;
      for (let j = 0; j < (list ? list.length : n); j++) {
        const k = list ? list[j] : j, start = k ? ends[k - 1] : 0, b = k * 6;
        if (ends[k] === start || hidden?.[k] || !sky && props.inSky?.[k] || outside2(bounds, b, clip)) continue;
        const size = propRadius(bounds, b, eye[0], eye[1], eye[2]);
        if (size < min) continue;
        propSize[k] = size;
        propVisible[count++] = k;
        const lodStart = k ? lodEnds?.[k - 1] : ends[n - 1];
        const threshold = tiny?.[k] ? tinyLOD : regularLOD;
        const distant = size < threshold && lodEnds?.[k] > lodStart;
        propKeep[k] = distant ? 2 : 1;
        total += distant ? lodEnds[k] - lodStart : ends[k] - start;
      }
      if (see) propVisible.subarray(0, count).sort((a, b) => propSize[a] - propSize[b]);
      else propCost += total;
      if (total > limit) {
        propBins.fill(-1);
        const near = canvas.height * 0.25;
        let used = 0;
        for (let j = count - 1; j >= 0; j--) {
          const k = propVisible[j];
          const bin = Math.min(propBins.length - 1, Math.floor(propSize[k] * 2));
          propNext[k] = propBins[bin];
          propBins[bin] = k;
        }
        for (let b = propBins.length - 1; b >= 0; b--) {
          for (let k = propBins[b]; k >= 0; k = propNext[k]) {
            const cost = propKeep[k] === 2 ? lodEnds[k] - (k ? lodEnds[k - 1] : ends[n - 1]) : ends[k] - (k ? ends[k - 1] : 0);
            if (used + cost > limit && used > 0 && propSize[k] < near) propKeep[k] = 0;
            else used += cost;
          }
        }
      }
      reserveDraws(count);
      let batches = 0;
      for (let j = 0; j < count; j++) {
        const i = propVisible[j];
        if (propKeep[i] === 1) batches = addDraw(batches, i ? ends[i - 1] : 0, ends[i]);
        else if (propKeep[i] === 2) batches = addDraw(batches, i ? lodEnds[i - 1] : ends[n - 1], lodEnds[i]);
      }
      submit(batches);
    }
    function adapt(now) {
      const { scale, budget } = quality;
      quality.pack = pack?.runs.length > 2 ? pack : null;
      if (quality.tick(now, propCost, nativePixels, !!aaProgram, idlePeriod) && quality === balanced && (quality.scale !== scale || quality.budget !== budget)) {
        clearTimeout(saveTimer);
        saveTimer = setTimeout(savePerf, 1200);
      }
    }
    function drawMesh(m, mvp, mode, count, offset = [0, 0, 0], lit = 1, alpha = 1, useLM = 0, byteOffset = 0, gain = 1) {
      gl.uniformMatrix4fv(U.uMVP, false, mvp);
      gl.uniform1f(U.uUseLM, useLM);
      gl.uniform1f(U.uGain, gain);
      gl.uniform3fv(U.uOffset, offset);
      gl.uniform1f(U.uLit, lit);
      gl.uniform1f(U.uAlpha, alpha);
      gl.bindVertexArray(m.vao);
      if (mode === "prime") {
        reserveDraws(64);
        const first = byteOffset / 4;
        submit(warmSpans(count, (n, a, b) => addDraw(n, first + a, first + b)));
      } else if (mode === "see") drawProps(m.ranges, null, true);
      else if (mode !== "tri-index") gl.drawArrays(mode, 0, count);
      else if (count > 0) {
        const ranges = m === map && alpha < 1 ? m.transparentRanges : m.ranges;
        if (m === map && alpha === 1 && depthBatches >= 0) {
          submit(depthBatches);
          depthBatches = -1;
        } else if (ranges) m.small ? drawProps(ranges) : drawVisible(ranges, byteOffset / 4);
        else gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_INT, byteOffset);
      }
    }
    function setText(node, text) {
      const only = node.firstChild;
      if (text && only && only === node.lastChild && only.nodeType === 3) {
        if (only.data !== text) only.data = text;
      } else if (node.textContent !== text) node.textContent = text;
    }
    let warming = false, destroyed = false, lost = false, firstDetail = false;
    canvas.addEventListener("webglcontextlost", () => {
      if (destroyed) return;
      lost = true;
      reportEvent("graphics context lost");
      resetPlayback();
      queue.reset();
      fpsBox.textContent = "";
      note.textContent = "3D stopped. Reopen the replay to try again.";
      note.hidden = false;
      onLost?.();
    }, { once: true });
    async function warm() {
      if (map) map.skySource = map.positions = map.indices = map.baseUV = map.ids = null;
      preparing = false;
      if (destroyed || lost) return;
      const beforeShaders = performance.now();
      prepareBaked();
      if (isPlaying()) return;
      previews.cancel();
      const active = () => !destroyed && !lost && onScreen && !document.hidden && !isPlaying();
      if (!active()) return;
      const start = performance.now();
      firstDetail = !!baked && (contextMs > 250 || start - beforeShaders > 250);
      if (firstDetail) detailScale = Infinity;
      warming = true;
      try {
        draw(lastT, void 0, false, true);
        draw(lastT, void 0, true);
        gl.flush();
      } finally {
        warming = false;
      }
      const timeout = firstDetail ? 4e3 : 2e3;
      while (active() && performance.now() - start < timeout && !queue.ready(performance.now(), 1, timeout)) await new Promise((resolve) => nextTick(resolve));
      if (active() && (firstDetail || performance.now() - start > 250)) {
        if (!firstDetail) detailScale = 0.8;
        const busy = map?.transparentRanges?.stacks || props?.ranges.ends.length >= 600;
        const scale = rateMode === "60" ? busy ? MIN_SCALE : 0.5 : busy ? 0.48 : 0.55;
        if (quality.scale > scale) quality.resume = quality.scale;
        quality.scale = Math.min(quality.scale, scale);
        quality.budget = Math.min(quality.budget, busy ? 9e4 : 12e4);
      }
    }
    function resetPlayback() {
      dbg.last = dbg.shown = dbg.draws = dbg.frames = dbg.js = dbg.held = dbg.wait = dbg.gap = 0;
      previews.cancel();
      quality.reset();
      fpsTimes.length = fpsShown = fpsHead = 0;
    }
    function visibilityChanged() {
      if (document.hidden) resetPlayback();
      else redraw();
    }
    document.addEventListener("visibilitychange", visibilityChanged);
    function closedNormally() {
      report.closed = true;
      keepReport(true);
    }
    addEventListener("pagehide", closedNormally);
    const previews = previewQueue((still) => {
      if (destroyed || lost || !onScreen || document.hidden || isPlaying()) return;
      if (uploads.length) {
        uploadRedraw = true;
        return;
      }
      if (draw(lastT, void 0, still) === false) return false;
      if (!still && !rec && (firstDetail || renderScale < 1)) previews.settle();
    });
    function redraw(still = false) {
      if (preparing || destroyed || lost || isPlaying()) return;
      if (uploads.length) uploadRedraw = true;
      else previews.request(still);
    }
    function preview(t, frameMs) {
      lastT = t;
      if (preparing) return;
      if (destroyed || lost || rec || !map?.ready) return draw(t, frameMs);
      if (uploads.length) return redraw();
      if (!Number.isFinite(frameMs)) {
        redraw();
        return;
      }
      if (draw(t, frameMs) === false || firstDetail || renderScale < 1) previews.settle();
      else previews.cancel();
    }
    let rec = null, hudGap = null;
    const recordable = typeof MediaRecorder !== "undefined" && typeof HTMLCanvasElement.prototype.captureStream === "function";
    const recordType = () => ["video/mp4;codecs=avc1.640028", "video/mp4", "video/webm;codecs=vp9", "video/webm;codecs=vp8", "video/webm"].find((t) => {
      try {
        return MediaRecorder.isTypeSupported(t);
      } catch {
        return false;
      }
    });
    function startRecording() {
      if (rec || !recordable) return false;
      const type = recordType();
      if (!type) return false;
      const [cw, ch] = cssSize || [canvas.clientWidth, canvas.clientHeight];
      const px = Math.min(2, window.devicePixelRatio || 1);
      const k = Math.min(Math.max(1, 720 / (ch * px)), 1080 / (ch * px), 1920 / (cw * px));
      const c = document.createElement("canvas");
      c.width = Math.max(2, Math.round(cw * px * k / 2) * 2);
      c.height = Math.max(2, Math.round(ch * px * k / 2) * 2);
      const ctx = c.getContext("2d");
      const stream = c.captureStream(60);
      let recorder;
      try {
        recorder = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: window.appClipBits || Math.round(Math.min(16e6, Math.max(4e6, c.width * c.height * 5))) });
      } catch {
        stream.getTracks().forEach((tr) => tr.stop());
        return false;
      }
      const chunks = [];
      recorder.ondataavailable = (e) => e.data.size && chunks.push(e.data);
      const css = getComputedStyle(stage);
      rec = { c, ctx, stream, recorder, chunks, type, due: clipClock(), font: css.fontFamily || "sans-serif", accent: css.getPropertyValue("--accent").trim() || "#e889d8" };
      recorder.start(1e3);
      draw(lastT);
      return true;
    }
    function stopRecording(keep = true) {
      const r = rec;
      rec = null;
      if (!r) return Promise.resolve(null);
      return new Promise((resolve) => {
        r.recorder.onstop = () => {
          r.stream.getTracks().forEach((tr) => tr.stop());
          const mime = r.type.split(";")[0];
          resolve(keep && r.chunks.length ? { blob: new Blob(r.chunks, { type: mime }), ext: mime === "video/mp4" ? "mp4" : "webm" } : null);
        };
        try {
          r.recorder.stop();
        } catch {
          resolve(null);
        }
      });
    }
    function recordFrame(t, s, hs, done) {
      const { c, ctx, font, accent } = rec, W = c.width, H = c.height, u = H / 720;
      ctx.drawImage(canvas, 0, 0, W, H);
      if (opts.clean) return;
      const box2 = (x, y, w, h, r, fill, stroke) => {
        ctx.beginPath();
        if (ctx.roundRect) ctx.roundRect(x, y, w, h, r);
        else ctx.rect(x, y, w, h);
        ctx.fillStyle = fill;
        ctx.fill();
        if (stroke) {
          ctx.strokeStyle = stroke;
          ctx.lineWidth = Math.max(1, u);
          ctx.stroke();
        }
      };
      ctx.save();
      ctx.textBaseline = "alphabetic";
      if (overlayUsed) ctx.drawImage(overlay, 0, 0, W, H);
      if (opts.hud && opts.info) {
        const lines = [[infoTime.textContent, 750, 21, "#f7f3f7"]];
        if (infoZone.textContent) lines.push([infoZone.textContent, 500, 11, "#e5dce6"]);
        if (hudGap != null) lines.push([`${infoGap.textContent}${infoGapWho.textContent}`, 700, 11, hudGap <= 0 ? "#8ee6a8" : "#ff9a9a"]);
        for (const node of [infoMode, infoSpeed, infoEnergy, infoZoneSpeed, infoSplit, infoSync]) if (!node.hidden && node.textContent) lines.push([node.textContent, 500, 11, "#e5dce6"]);
        let w = 0;
        for (const [text, weight, size] of lines) {
          ctx.font = `${weight} ${size * u}px ${font}`;
          w = Math.max(w, ctx.measureText(text).width);
        }
        const h = (12 + lines.reduce((a, l) => a + l[2] * 1.3, 0)) * u;
        const middle = opts.timerPos !== "corner", at = middle && info.getBoundingClientRect(), on = middle && hud.getBoundingClientRect();
        const seen = middle && on.width > 0 && on.height > 0;
        const cx = seen ? (at.left + at.width / 2 - on.left) * W / on.width : W / 2;
        const cy = seen ? (at.top + at.height / 2 - on.top) * H / on.height : H * 0.8;
        const x = middle ? cx - (w + 22 * u) / 2 : 12 * u;
        const y = middle ? cy - h / 2 : 12 * u;
        box2(x, y, w + (middle ? 22 : 25) * u, h, (middle ? 6 : 5) * u, middle ? "rgba(18, 17, 22, 0.72)" : "rgba(18, 17, 22, 0.87)");
        if (!middle) {
          ctx.fillStyle = accent;
          ctx.fillRect(x, y, 3 * u, h);
        }
        ctx.textAlign = middle ? "center" : "left";
        let ly = y + 6 * u;
        for (const [text, weight, size, colour2] of lines) {
          ly += size * 1.3 * u;
          ctx.font = `${weight} ${size * u}px ${font}`;
          ctx.fillStyle = colour2;
          ctx.fillText(text, middle ? x + (w + 22 * u) / 2 : x + 14 * u, ly - size * 0.25 * u);
        }
        ctx.textAlign = "left";
      }
      for (const g of tags) {
        const tagAt = g.at;
        if (!tagAt) continue;
        const k = W / tagAt.w, name = g.name.textContent, gapText = g.gap.textContent;
        ctx.font = `650 ${11 * k}px ${font}`;
        const nw = ctx.measureText(name).width;
        ctx.font = `800 ${11 * k}px ${font}`;
        const gw = gapText ? ctx.measureText(gapText).width + 6 * k : 0;
        const bw = nw + gw + 16 * k, bh = 19 * k, bx = tagAt.x * k - bw / 2, by = tagAt.y * k - bh;
        ctx.globalAlpha = tagAt.fade;
        box2(bx, by, bw, bh, 5 * k, "rgba(18, 17, 22, 0.78)", g.border);
        ctx.font = `650 ${11 * k}px ${font}`;
        ctx.fillStyle = g.colour;
        ctx.fillText(name, bx + 8 * k, by + 13.5 * k);
        if (gapText) {
          ctx.font = `800 ${11 * k}px ${font}`;
          ctx.fillStyle = g.value <= 0 ? "#8ee6a8" : "#ff9a9a";
          ctx.fillText(gapText, bx + 8 * k + nw + 6 * k, by + 13.5 * k);
        }
        ctx.globalAlpha = 1;
      }
      if (opts.crosshair && !outside2()) {
        ctx.fillStyle = "#a7ffa7";
        ctx.fillRect(W / 2 - 1 * u, H / 2 - 6 * u, 2 * u, 12 * u);
        ctx.fillRect(W / 2 - 6 * u, H / 2 - 1 * u, 12 * u, 2 * u);
      }
      if (opts.hud && opts.speed) {
        ctx.textAlign = "center";
        ctx.shadowColor = "#141014";
        ctx.shadowBlur = 6 * u;
        ctx.font = `800 ${34 * u}px ${font}`;
        const tint = (node) => node.classList.contains("gain") ? opts.gainColor : node.classList.contains("loss") ? opts.lossColor : "#fff";
        ctx.fillStyle = tint(speed);
        const sx = W * opts.speedX / 100;
        const sy = H * (outside2() && opts.speedY === DEFAULTS.speedY ? 86 : opts.speedY) / 100;
        ctx.fillText(fmt(hs), sx, sy + 10 * u);
        ctx.font = `600 ${10 * u}px ${font}`;
        ctx.fillStyle = "#fff";
        ctx.fillText("u/s", sx, sy + 24 * u);
        if (opts.energy) {
          ctx.font = `750 ${17 * u}px ${font}`;
          ctx.fillStyle = tint(energyValue);
          ctx.fillText(energyValue.textContent, sx, sy + 44 * u);
        }
        ctx.shadowBlur = 0;
        ctx.textAlign = "left";
      }
      if (opts.keys) {
        const rows = real ? ["y y y y", "v v v v", "walk . w .", "duck a s d", "j j j j", "left left right right"] : ["y y y", "v v v", ". w .", "a s d", "j j j"];
        if (!opts.keySpeed) rows.splice(1, 1);
        const cells = { y: [syncRow, `Sync ${syncValue.textContent}%`], v: [speedRow, `Speed ${speedRowValue.textContent} u/s`], w: [kW, "W"], a: [kA, "A"], s: [kS, "S"], d: [kD, "D"], j: [kJ, "Jump"], duck: [kDuck, "Duck"], walk: [kWalk, "Walk"], left: [kLeft, "+left"], right: [kRight, "+right"] };
        const cw = (real ? 34 : 28) * u, ch = 22 * u, gap = 3 * u;
        const cols = rows[0].split(" ").length, bw = cols * cw + (cols - 1) * gap, bh = rows.length * (ch + gap) - gap;
        const placed = opts.keysX != null && opts.keysY != null;
        const x0 = placed ? W * opts.keysX / 100 - bw / 2 : 12 * u, y0 = placed ? H * opts.keysY / 100 - bh / 2 : H - 12 * u - bh;
        const spans = /* @__PURE__ */ new Map();
        rows.forEach((row, r) => row.split(" ").forEach((name, col) => {
          if (name === ".") return;
          const sp = spans.get(name) || { r, c0: col, c1: col };
          sp.c1 = col;
          spans.set(name, sp);
        }));
        ctx.textAlign = "center";
        for (const [name, sp] of spans) {
          const [node, label] = cells[name];
          const on = node.classList.contains("on");
          const x = x0 + sp.c0 * (cw + gap), y = y0 + sp.r * (ch + gap), w = (sp.c1 - sp.c0 + 1) * cw + (sp.c1 - sp.c0) * gap;
          box2(x, y, w, ch, 4 * u, on ? "#f1c5e8" : "rgba(17, 16, 21, 0.8)", on ? "#ffe6f9" : "rgba(255, 255, 255, 0.22)");
          ctx.font = `650 ${11 * u}px ${font}`;
          ctx.fillStyle = on ? "#211820" : name === "y" || name === "v" ? "#fff" : "#d4cbd4";
          ctx.fillText(label, x + w / 2, y + ch / 2 + 4 * u);
        }
        ctx.textAlign = "left";
      }
      let ry = 12 * u;
      ctx.textAlign = "right";
      if (opts.fps && fpsBox.textContent) {
        ctx.font = `700 ${11 * u}px ${font}`;
        const fw = ctx.measureText(fpsBox.textContent).width;
        box2(W - 12 * u - fw - 14 * u, ry, fw + 14 * u, 20 * u, 4 * u, "rgba(18, 17, 22, 0.8)");
        ctx.fillStyle = "#a7ffa7";
        ctx.fillText(fpsBox.textContent, W - 19 * u, ry + 14 * u);
        ry += 26 * u;
      }
      if (opts.hud && opts.infoPanel) {
        const lines = [[panelMap.textContent, 750, 13, "#f7f3f7"], [panelRun.textContent, 500, 11, "#e5dce6"]];
        if (!panelWr.hidden && panelWr.textContent) lines.push([panelWr.textContent, 600, 11, "#f4cf8a"]);
        if (!panelStage.hidden && panelStage.textContent) lines.push([panelStage.textContent, 500, 11, "#e5dce6"]);
        let w = 0;
        for (const [text, weight, size] of lines) {
          ctx.font = `${weight} ${size * u}px ${font}`;
          w = Math.max(w, ctx.measureText(text).width);
        }
        const h = (10 + lines.reduce((a, l) => a + l[2] * 1.35, 0)) * u;
        box2(W - 12 * u - w - 22 * u, ry, w + 22 * u, h, 5 * u, "rgba(18, 17, 22, 0.87)");
        let ly = ry + 5 * u;
        for (const [text, weight, size, colour2] of lines) {
          ly += size * 1.35 * u;
          ctx.font = `${weight} ${size * u}px ${font}`;
          ctx.fillStyle = colour2;
          ctx.fillText(text, W - 23 * u, ly - size * 0.3 * u);
        }
      }
      if (opts.groundChip && chip.textContent) {
        ctx.textAlign = "center";
        ctx.font = `800 ${10 * u}px ${font}`;
        const cwid = ctx.measureText(chip.textContent).width + 16 * u;
        const sx = W * opts.speedX / 100;
        const sy = H * (outside2() && opts.speedY === DEFAULTS.speedY ? 86 : opts.speedY) / 100;
        box2(sx - cwid / 2, sy - 50 * u, cwid, 17 * u, 8 * u, ["rgba(131, 220, 255, .25)", "rgba(241, 197, 232, .3)", "rgba(142, 230, 168, .25)"][hudState], "rgba(255, 255, 255, .35)");
        ctx.fillStyle = "#fff";
        ctx.fillText(chip.textContent, sx, sy - 38 * u);
      }
      ctx.textAlign = "left";
      ctx.restore();
    }
    function withPropTextures(fn, mvp, eye, room, sky, offset) {
      if (!props?.tex) return fn();
      if (!props.pools) {
        gl.activeTexture(gl.TEXTURE4);
        gl.bindTexture(gl.TEXTURE_2D_ARRAY, props.tex);
        gl.activeTexture(gl.TEXTURE0);
      }
      if (model && mvp && !opts.missing) {
        const scene2 = prog === baked?.prog ? baked : detailed;
        ({ prog, U } = model);
        gl.useProgram(prog);
        gl.uniform3fv(U.uEye, eye);
        gl.uniform3fv(U.uSky, horizon);
        gl.uniform1f(U.uLMGain, economy() ? Math.pow(2 * exposure, 1 / 2.2) : 0);
        gl.uniform1f(U.uScale, sky?.scale || 1);
        gl.uniform1f(U.uHide, room ? 1 : 0);
        if (room) {
          gl.uniform3fv(U.uHideMin, room.box.slice(0, 3).map((v) => v - 1));
          gl.uniform3fv(U.uHideMax, room.box.slice(3, 6).map((v) => v + 1));
        }
        if (sky) {
          gl.uniform3fv(U.uOffset, offset);
          gl.uniformMatrix4fv(U.uMVP, false, mvp);
          setFog(sky.fog, sky.scale, true);
        } else setFog(atm?.fog, 1, !!atm);
        fn();
        ({ prog, U } = scene2);
        gl.useProgram(prog);
        return;
      }
      gl.uniform1i(U.uMaterials, 4);
      gl.uniform1f(U.uPropTex, 1);
      gl.uniform1f(U.uUVScale, 1 / props.uvScale);
      gl.uniform1f(U.uStandIn, 0);
      setPools(U, props.pools, PROP_POOL_UNITS);
      fn();
      gl.uniform1i(U.uMaterials, materialUnit);
      gl.uniform1f(U.uPropTex, 0);
      gl.uniform1f(U.uUVScale, 1);
      gl.uniform1f(U.uStandIn, standInLayer);
      setPools(U, pools, POOL_UNITS);
    }
    const skyPlanes = new Float64Array(24), skyEye = new Float64Array(3);
    function drawSkyRoom(sky, world, proj, view, eye) {
      const k = sky.scale, offset = sky.origin.map((v) => -v * k);
      const mvp = mul(proj, view);
      gl.uniform1f(U.uScale, k);
      gl.uniform3fv(U.uOffset, offset);
      gl.uniformMatrix4fv(U.uMVP, false, mvp);
      gl.uniform3fv(U.uEye, eye);
      setFog(sky.fog, k, true);
      const r = world.skyRoom;
      const local = mvp.slice();
      for (let j = 0; j < 4; j++) local[12 + j] = (mvp[12 + j] + mvp[j] * offset[0] + mvp[4 + j] * offset[1] + mvp[8 + j] * offset[2]) / k;
      setClipPlanes(skyPlanes, local);
      for (let j = 0; j < 3; j++) skyEye[j] = sky.origin[j] + eye[j] / k;
      const roomPart = (first, count) => {
        gl.bindVertexArray(world.vao);
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, r.ib);
        const ranges = first === r.solid ? r.transparentRanges : r.ranges;
        if (ranges) drawVisible(ranges, first, skyPlanes, skyEye);
        else gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_INT, first * 4);
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, world.ib);
      };
      gl.uniform1f(U.uUseLM, lightmap ? 1 : 0);
      gl.uniform1f(U.uGain, 1);
      gl.uniform1f(U.uLit, 1);
      gl.uniform1f(U.uAlpha, 1);
      if (r?.solid) roomPart(0, r.solid);
      if (props?.skyRanges?.length) {
        withPropTextures(() => {
          gl.uniform1f(U.uUseLM, 0);
          gl.uniform1f(U.uGain, lightmap ? exposure : 1);
          gl.uniform1f(U.uLit, 0);
          gl.bindVertexArray(props.vao);
          drawProps(props.ranges, sky);
        }, mvp, eye, null, sky, offset);
      }
      if (r && r.count > r.solid) {
        gl.uniform1f(U.uUseLM, lightmap ? 1 : 0);
        gl.uniform1f(U.uGain, 1);
        gl.uniform1f(U.uLit, 1);
        gl.uniform1f(U.uAlpha, 0.6);
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
        gl.uniform1f(U.uPremul, 1);
        gl.depthMask(false);
        roomPart(r.solid, r.count - r.solid);
        gl.uniform1f(U.uPremul, 0);
        gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
        gl.depthMask(true);
        gl.disable(gl.BLEND);
      }
      drawSeeProps(mvp, eye, null, sky, offset);
      gl.uniform1f(U.uScale, 1);
      gl.clear(gl.DEPTH_BUFFER_BIT);
      setFog(atm?.fog, 1, !!atm);
    }
    let depthBatches = -1;
    function depthPrepass(world, mvp, room) {
      gl.useProgram(depthProg);
      gl.uniformMatrix4fv(DU.uMVP, false, mvp);
      gl.uniform1f(DU.uHide, room ? 1 : 0);
      if (room) {
        gl.uniform3fv(DU.uHideMin, room.box.slice(0, 3).map((v) => v - 1));
        gl.uniform3fv(DU.uHideMax, room.box.slice(3, 6).map((v) => v + 1));
      }
      gl.colorMask(false, false, false, false);
      gl.enable(gl.POLYGON_OFFSET_FILL);
      gl.polygonOffset(1, 1);
      if (world.skyMask) {
        gl.bindVertexArray(world.skyMask.vao);
        if (world.skyMask.ranges) drawVisible(world.skyMask.ranges, 0);
        else gl.drawArrays(gl.TRIANGLES, 0, world.skyMask.count);
      }
      gl.bindVertexArray(world.vao);
      if (!economy()) {
        if (world.ranges) depthBatches = drawVisible(world.ranges, 0);
        else gl.drawElements(gl.TRIANGLES, world.solid, gl.UNSIGNED_INT, 0);
      }
      gl.disable(gl.POLYGON_OFFSET_FILL);
      gl.colorMask(true, true, true, true);
      gl.depthFunc(gl.LEQUAL);
      gl.useProgram(prog);
    }
    let overlayUsed = false, overlayTick = -1, overlayTime = -Infinity, overlayFont, overlayMenu = false;
    const graphSamples = new Float64Array(91), graphOther = new Float64Array(91);
    const RAMP_SHOW = 1.5, SAY_SHOW = 3;
    function hudScale() {
      const big = document.fullscreenElement === stage || stage.classList.contains("r3-expanded");
      const h = window.innerHeight;
      return big ? h >= 1300 ? 2.1 : h >= 900 ? 1.6 : h >= 700 ? 1.3 : 1 : 1;
    }
    const speedAtTick = (i) => speedOf(move, i, opts.speedMode);
    function saying(t) {
      if (t >= move.runTime - 1e-6) {
        const cmp2 = compareRun(), vs2 = cmp2?.time ? move.runTime - cmp2.time : null;
        return [`${/^Main$/i.test(about.track || "Main") ? "Map" : about.track} completed!`, hudClock(move.runTime), vs2 == null ? "" : `${signedGap(vs2, 3)} vs ${cmp2.label}`, vs2 > 0];
      }
      let z = -1;
      for (let k = 1; k < zones.length && zones[k].time <= t + 1e-6; k++) z = k;
      if (z < 1 || t - zones[z].time > SAY_SHOW) return null;
      const cmp = compareRun(), vsAt = (k) => cmp?.zoneVs ? k > 0 ? cmp.zoneVs(k) : 0 : null;
      const isStage = (k) => /^Stage \d+$/.test(zones[k].label);
      if (isStage(z)) {
        let b = z - 1;
        while (b > 0 && !isStage(b)) b--;
        const a = vsAt(z), c = vsAt(b), vs2 = a != null && c != null ? a - c : null;
        return [`${zones[b].label} finished`, hudClock(zones[z].time - (b ? zones[b].time : 0)), vs2 == null ? "" : `${signedGap(vs2, 2)} vs ${cmp.label}`, vs2 > 0];
      }
      const vs = vsAt(z);
      return [zones[z].label, hudClock(zones[z].time), vs == null ? "" : `${signedGap(vs, 2)} vs ${cmp.label}`, vs > 0];
    }
    function drawOverlay(t, s, frameMs) {
      const on = opts.hud && !opts.clean;
      const ramp = on && opts.speed && opts.rampSpeeds;
      const bars = on && (opts.accelBar || opts.energyBar || opts.strafeMeter);
      const graph = on && opts.speedGraph;
      const said = on && opts.said && t > 0 ? saying(t) : null;
      if (!ramp && !bars && !graph && !said) {
        if (overlayUsed) {
          octx.clearRect(0, 0, overlay.width, overlay.height);
          overlayUsed = false;
        }
        return;
      }
      const menuOpen = !menu.hidden;
      if (overlayUsed && Number.isFinite(frameMs) && s.i === overlayTick && Math.abs(t - overlayTime) < 0.01 && menuOpen === overlayMenu) return;
      overlayMenu = menuOpen;
      overlayTick = s.i;
      overlayTime = t;
      overlayUsed = true;
      const [cw, ch] = cssSize || [canvas.clientWidth, canvas.clientHeight];
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const w = Math.max(1, Math.round(cw * dpr)), h = Math.max(1, Math.round(ch * dpr));
      if (overlay.width !== w || overlay.height !== h) {
        overlay.width = w;
        overlay.height = h;
      }
      const c = octx, k = hudScale();
      c.setTransform(dpr, 0, 0, dpr, 0, 0);
      c.clearRect(0, 0, cw, ch);
      c.textBaseline = "middle";
      if (!overlayFont || !Number.isFinite(frameMs)) overlayFont = getComputedStyle(stage).fontFamily || "monospace";
      const font = overlayFont;
      const gain = opts.gainColor, loss = opts.lossColor;
      const i = s.i;
      const cx = cw * opts.speedX / 100;
      const sy = ch * (outside2() && opts.speedY === DEFAULTS.speedY ? 86 : opts.speedY) / 100;
      let y = sy + (opts.speed ? opts.energy ? 40 : 28 : 0) * k;
      const shadow = (on2) => {
        c.shadowColor = on2 ? "#141014" : "transparent";
        c.shadowBlur = on2 ? 4 : 0;
      };
      if (said) {
        const ease = t >= move.runTime - 1e-6 ? 1 : Math.min(1, (SAY_SHOW - (t - zones.findLast((z) => z.time <= t + 1e-6).time)) / 0.4);
        c.globalAlpha = Math.max(0, ease);
        c.textAlign = "center";
        shadow(true);
        [[said[0], 14, 700, "#f7f3f7"], [said[1], 24, 750, "#fff"], [said[2], 14, 700, said[3] ? "#ff9a9a" : "#8ee6a8"]].reduce((yy, [text, size, weight, colour2]) => {
          c.font = `${weight} ${size * k}px ${font}`;
          c.fillStyle = colour2;
          c.fillText(text, cw / 2, yy + size * k / 2);
          return yy + size * 1.35 * k;
        }, ch * 0.2);
        shadow(false);
        c.globalAlpha = 1;
      }
      if (ramp) {
        let r = -1;
        for (let n = 0; n < stats.ramps.length && move.t[stats.ramps[n]] <= t; n++) r = n;
        if (r >= 0 && t - move.t[stats.ramps[r]] < RAMP_SHOW) {
          const v = speedAtTick(stats.ramps[r]);
          const d = r > 0 ? v - speedAtTick(stats.ramps[r - 1]) : null;
          c.globalAlpha = Math.min(1, (RAMP_SHOW - (t - move.t[stats.ramps[r]])) / 0.3);
          c.textAlign = "center";
          c.font = `750 ${13 * k}px ${font}`;
          shadow(true);
          c.fillStyle = d == null || !opts.speedColors ? "#fff" : d >= 0 ? gain : loss;
          c.fillText(`ramp ${fmt(v)}${d == null ? "" : ` (${signedSpeed(d)})`}`, cx, y + 8 * k);
          shadow(false);
          c.globalAlpha = 1;
        }
        y += 20 * k;
      }
      const bw = 160 * k, bh = 8 * k, bx = cx - bw / 2;
      const track = (label) => {
        c.fillStyle = "rgba(17, 16, 21, .78)";
        c.fillRect(bx, y, bw, bh);
        c.strokeStyle = "rgba(255, 255, 255, .25)";
        c.lineWidth = 1;
        c.strokeRect(bx + 0.5, y + 0.5, bw - 1, bh - 1);
        c.font = `600 ${9 * k}px ${font}`;
        c.textAlign = "right";
        shadow(true);
        c.fillStyle = "#d4cbd4";
        c.fillText(label, bx - 6 * k, y + bh / 2);
        shadow(false);
      };
      const back = locate(move, t - 0.1)[0];
      const dt = move.t[i] - move.t[back];
      if (bars && opts.accelBar) {
        track("accel");
        const a = dt > 0 && !cutBetween(move, back, i) ? (speedAtTick(i) - speedAtTick(back)) / dt : 0;
        const f = Math.max(-1, Math.min(1, a / 1500));
        c.fillStyle = f >= 0 ? gain : loss;
        c.fillRect(f >= 0 ? cx : cx + f * (bw / 2), y + 1, Math.abs(f) * (bw / 2), bh - 2);
        c.fillStyle = "#fff";
        c.fillRect(cx - 0.5, y - 2 * k, 1, bh + 4 * k);
        y += bh + 9 * k;
      }
      if (bars && opts.energyBar) {
        track("KE/PE");
        const v2 = move.vx[i] ** 2 + move.vy[i] ** 2 + move.vz[i] ** 2;
        const ke = v2 / 2, pe = Math.max(0, GRAVITY * (move.z[i] - stats.zLow));
        const f = ke + pe > 0 ? ke / (ke + pe) : 1;
        c.fillStyle = gain;
        c.fillRect(bx + 1, y + 1, (bw - 2) * f, bh - 2);
        c.fillStyle = "#b48cf0";
        c.fillRect(bx + 1 + (bw - 2) * f, y + 1, (bw - 2) * (1 - f), bh - 2);
        c.font = `700 ${8 * k}px ${font}`;
        c.textAlign = "left";
        c.fillStyle = "#fff";
        shadow(true);
        c.fillText(`${Math.round(f * 100)}%`, bx + bw + 6 * k, y + bh / 2);
        shadow(false);
        y += bh + 9 * k;
      }
      if (bars && opts.strafeMeter) {
        track("strafe");
        const turn = dt > 0 && !cutBetween(move, back, i) ? angleDelta(move.yaw[back], move.yaw[i]) / dt : 0;
        const keysNow = move.keys[i] & 12, left = keysNow === 4, right = keysNow === 8;
        const f = Math.max(-1, Math.min(1, turn / 400));
        const good = turn > 20 && left || turn < -20 && right;
        const bad = keysNow === 12 || turn > 20 && right || turn < -20 && left;
        c.fillStyle = good ? "#8ee6a8" : bad ? "#ff9a9a" : "#d4cbd4";
        c.fillRect(cx - f * (bw / 2) - 2 * k, y - 2 * k, 4 * k, bh + 4 * k);
        c.fillStyle = "rgba(255, 255, 255, .5)";
        c.fillRect(cx - 0.5, y + 1, 1, bh - 2);
        c.font = `700 ${9 * k}px ${font}`;
        c.textAlign = "center";
        shadow(true);
        c.fillStyle = move.keys[i] & 4 ? "#f1c5e8" : "#7a6e7a";
        c.fillText("A", bx + bw + 8 * k, y + bh / 2);
        c.fillStyle = move.keys[i] & 8 ? "#f1c5e8" : "#7a6e7a";
        c.fillText("D", bx + bw + 20 * k, y + bh / 2);
        y += bh + 9 * k;
        strafes ||= strafeGains(move);
        if (strafes.share[i] >= 0 && strafes.end[i] >= 0) {
          c.fillStyle = "#d4cbd4";
          c.fillText(`last strafe: ${Math.round(strafes.share[i] * 100)}% of the gain`, cx, y + 2 * k);
          const age = t - strafes.end[i];
          if (age <= 0.6 && strafes.gain[i] > 0.5) {
            c.globalAlpha = Math.max(0, 1 - age / 0.6);
            c.font = `800 ${13 * k}px ${font}`;
            c.fillStyle = gain;
            c.fillText(`+${fmt(strafes.gain[i])}`, cx, y + 17 * k);
            c.globalAlpha = 1;
          }
        }
        shadow(false);
      }
      if (graph) {
        const seconds = Number(opts.graphSeconds);
        const beside = menuOpen ? Math.min(255, cw - 16) + 8 : 0;
        const gw = 180 * k, gh = 56 * k, gx = Math.max(4, cw - gw - 12 * k - beside), gy = ch - gh - 12 * k, N = graphSamples.length - 1;
        c.fillStyle = "rgba(17, 16, 21, .8)";
        c.fillRect(gx, gy, gw, gh);
        c.strokeStyle = "rgba(255, 255, 255, .22)";
        c.lineWidth = 1;
        c.strokeRect(gx + 0.5, gy + 0.5, gw - 1, gh - 1);
        const from = Math.max(move.t[0], t - seconds);
        const vs = graphSamples, os = graphOther;
        const cmp = compareRun(), om = cmp?.move, table = cmp?.table;
        let peak = 500;
        for (let n = 0; n <= N; n++) {
          const tt = from + (t - from) * n / N;
          const mi = locate(move, tt)[0];
          vs[n] = tt > move.t[0] ? speedAtTick(mi) : 0;
          peak = Math.max(peak, vs[n]);
          os[n] = NaN;
          if (om && table && tt > 0 && Number.isFinite(table[mi])) {
            os[n] = speedOf(om, locate(om, table[mi])[0], opts.speedMode);
            peak = Math.max(peak, os[n]);
          }
        }
        const top2 = peak * 1.1;
        c.strokeStyle = "rgba(255, 225, 150, .55)";
        c.setLineDash([3 * k, 3 * k]);
        for (const z of zones) if (z.time > Math.max(0, from) && z.time <= t) {
          const x = gx + 4 * k + (gw - 8 * k) * (z.time - from) / (t - from);
          c.beginPath();
          c.moveTo(x, gy + 14 * k);
          c.lineTo(x, gy + gh - 2 * k);
          c.stroke();
        }
        c.setLineDash([]);
        if (om && table) {
          c.beginPath();
          let pen = false;
          os.forEach((v, n) => {
            if (Number.isNaN(v)) return void (pen = false);
            const x = gx + 4 * k + (gw - 8 * k) * n / N, yy = gy + gh - 4 * k - (gh - 18 * k) * v / top2;
            pen ? c.lineTo(x, yy) : c.moveTo(x, yy);
            pen = true;
          });
          c.strokeStyle = cmp.wr ? "rgba(244, 207, 138, .75)" : "rgba(143, 227, 214, .75)";
          c.lineWidth = 1.25 * k;
          c.stroke();
        }
        c.beginPath();
        vs.forEach((v, n) => {
          const x = gx + 4 * k + (gw - 8 * k) * n / N, yy = gy + gh - 4 * k - (gh - 18 * k) * v / top2;
          n ? c.lineTo(x, yy) : c.moveTo(x, yy);
        });
        c.strokeStyle = "#f1c5e8";
        c.lineWidth = 1.5 * k;
        c.stroke();
        c.font = `600 ${9 * k}px ${font}`;
        c.textAlign = "left";
        c.fillStyle = "#d4cbd4";
        c.fillText(`speed · ${seconds} s${om && table ? ` · vs ${cmp.label}` : ""}`, gx + 6 * k, gy + 8 * k);
        c.textAlign = "right";
        c.fillStyle = "#fff";
        c.fillText(fmt(vs[N]), gx + gw - 6 * k, gy + 8 * k);
      }
    }
    let roomTimer = 0;
    function checkRoom() {
      roomTimer = 0;
      if (!destroyed && !lost) quality.room?.(queue.drained());
    }
    let speedTime = NaN, prevSpeed = 0, speedTrend = 0, hudEnergy = 0, hudState = 0;
    let xySpeed = 0, keyMask = -1;
    const fpsTimes = [];
    let fpsShown = 0, fpsHead = 0;
    const signedSpeed = (v) => Math.round(v) === 0 ? "0" : `${v > 0 ? "+" : "−"}${fmt(Math.abs(v))}`;
    function draw(t, frameMs, still = false, prime = false) {
      if (destroyed || lost) return;
      lastT = t;
      if ((!onScreen || document.hidden) && !rec) return;
      const timed = Number.isFinite(frameMs);
      const paced = !rec && map?.ready && !uploads.length;
      if (rateMode !== opts.frameRate) {
        rateMode = opts.frameRate;
        const start = { s: balanced.scale, b: balanced.budget };
        quality = FIXED_RATES[rateMode] ? sixtyBudget(start, FIXED_RATES[rateMode]) : rateMode === "max" ? frameBudget(start, true) : balanced;
        if (FIXED_RATES[rateMode]) {
          const before = Number(startEases[easeKey()]);
          quality.ease = Math.max(softGL ? SOFT_FLOOR : 0, Number.isInteger(before) ? Math.min(before, easeSteps(softGL)) : 0);
        }
        quality.reset();
        atThirty = false;
        heldRate = quality.rate || 0;
        heldFor = rateMode;
        describeRate();
      }
      if (timed && paced && quality.allows && !quality.allows(frameMs)) {
        if (quality.fallback && !warming) quality.idle?.(frameMs, queue.drained());
        return false;
      }
      if (paced && !warming && !queue.ready(timed ? frameMs : performance.now(), still ? 1 : 2)) {
        dbg.held++;
        dbg.wait = Math.max(dbg.wait, queue.waited(performance.now()));
        return false;
      }
      const jsStart = performance.now();
      if (firstDetail && !warming && (still || rec)) {
        firstDetail = false;
        detailScale = 0.8;
      }
      const fixedQ = QUALITY_PRESETS[opts.quality];
      quality.fixed = !!fixedQ;
      if (Number.isFinite(frameMs) && map?.ready && !uploads.length && !warming && !document.hidden) {
        adapt(frameMs);
        if (fixedQ && quality.allows) noteStartEase(t, quality.ease || 0);
      } else if (uploads.length || warming) quality.reset();
      if (atThirty !== !!quality.fallback || heldRate !== (quality.rate || 0)) {
        atThirty = !!quality.fallback;
        heldRate = quality.rate || 0;
        heldFor = rateMode;
        describeRate();
      }
      quality.soft = !!softGL;
      const ease = fixedQ && !still && !prime ? Math.min(quality.ease || 0, easeSteps(softGL)) : 0;
      const easeScale = softGL ? SOFT_SCALE : EASE_SCALE, easeProps = softGL ? SOFT_PROPS : EASE_PROPS;
      cheapShade = !!(softGL ? SOFT_CHEAP : EASE_CHEAP)[ease];
      if (fixedQ) {
        quality.aa = fixedQ.aa && !!aaProgram && !ease;
        quality.pixels = fixedQ.pixels;
      } else if (presetWas) {
        quality.reset();
        quality.aa = false;
        quality.pixels = BASE_PIXELS;
      }
      presetWas = !!fixedQ;
      renderScale = prime || still ? 1 : fixedQ ? fixedQ.scale * easeScale[ease] : quality.scale;
      leanTerrain = !prime && !still && !!(fixedQ ? fixedQ.lean || ease > 0 : quality.lean);
      const wanted = propCost;
      propCost = 0;
      propBudget = still ? BUDGET_MAX : !fixedQ ? quality.budget : easeProps[ease] < 1 && wanted > 0 ? Math.max(BUDGET_MIN, Math.min(fixedQ.budget, wanted * easeProps[ease])) : fixedQ.budget;
      frameNotes.clear();
      waterOn = false;
      if (ease !== lastEase) frameNotes.add(`detail eased ${lastEase}→${ease}`);
      if (!!quality.fallback !== lastHalf) frameNotes.add(quality.fallback ? "to half rate" : "to full rate");
      if (!prime && !still) {
        lastEase = ease;
        lastHalf = !!quality.fallback;
      }
      resize();
      if (prime) renderScale = MIN_SCALE;
      updateFiltering();
      const s = prime ? warmPose(move, t) : sample(opts.smoothLook && !outside2() ? steadyView : move, t);
      const eye = [s.pos[0], s.pos[1], s.pos[2] + 64];
      let camEye = eye, fwd = dirOf(s.yaw, s.pitch);
      if (opts.fly && fly.pos && !prime) {
        camEye = [...fly.pos];
        fwd = dirOf(fly.yaw, fly.pitch);
      } else if (outside2()) {
        const d = opts.free ? dirOf(free.yaw, free.pitch) : dirOf(heading(t), 12);
        const dist = opts.free ? free.dist : chaseDist;
        const target = [s.pos[0], s.pos[1], s.pos[2] + (opts.free ? 40 : 52)];
        camEye = [target[0] - d[0] * dist, target[1] - d[1] * dist, target[2] - d[2] * dist];
        fwd = d;
      }
      const aspect = canvas.width / canvas.height;
      const fovy = 2 * Math.atan(Math.tan(opts.fov * Math.PI / 360) * 0.75);
      const proj = perspective(fovy, aspect, 4, 65536);
      const view = lookAt(camEye, fwd);
      const mvp = mul(proj, view);
      setClipPlanes(planes, mvp);
      cullEye = camEye;
      if (map?.transparentRanges?.stacks) nearRadius = 4 * Math.hypot(1, 1 / proj[0], 1 / proj[5]) + 1;
      visibility?.update(camEye);
      if (!prime && !still) {
        if (lastEye && Math.hypot(camEye[0] - lastEye[0], camEye[1] - lastEye[1], camEye[2] - lastEye[2]) > 200 + 5e3 * Math.abs(t - eyeAt)) frameNotes.add("teleport");
        lastEye = camEye;
        eyeAt = t;
        const area = visibility ? visibility.generation : -1;
        if (area !== lastArea && lastArea !== -1) frameNotes.add("new area");
        lastArea = area;
        if (uploads.length) frameNotes.add("uploading");
      }
      pixelsPerUnit = proj[5] * canvas.height / 2;
      ({ prog, U } = baked && lightmap && economy() && !opts.missing ? baked : opts.missing ? full : detailed);
      beginPicture(still && !prime);
      gl.viewport(0, 0, prime ? 32 : canvas.width, prime ? 18 : canvas.height);
      gl.clearColor(...horizon, 1);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.DEPTH_TEST);
      gl.disable(gl.CULL_FACE);
      gl.useProgram(prog);
      gl.uniform1i(U.uMaterials, materialUnit);
      gl.uniform3fv(U.uEye, camEye);
      gl.uniform3fv(U.uSky, horizon);
      gl.uniform1f(U.uFog, 24e3);
      gl.uniform1f(U.uChecker, opts.missing && textured ? 1 : 0);
      gl.uniform1f(U.uStandIn, standInLayer);
      setPools(U, pools, POOL_UNITS);
      gl.uniform1f(U.uStandOff, opts.standins ? 0 : 1);
      gl.uniform1f(U.uExposure, exposure);
      gl.uniform1f(U.uLMGain, lightmap && economy() ? Math.pow(2 * exposure, 1 / 2.2) : 0);
      if (lightmap) {
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, lightmap);
        gl.uniform1i(U.uLM, 0);
      }
      const world = map?.ready ? map : null;
      const room = world && atm?.sky && (world.skyRoom || props?.skyRanges?.length) ? atm.sky : null;
      setFog(atm?.fog, 1, !!atm);
      const roomProj = room && perspective(fovy, aspect, Math.max(4, room.scale), 65536 * room.scale);
      const roomW = canvas.width >> 1, roomH = canvas.height >> 1;
      let halfRoom = !!room && softGL === true && cheapShade && !prime && !still && roomW >= 16 && roomH >= 16;
      const main2 = halfRoom ? gl.getParameter(gl.FRAMEBUFFER_BINDING) : null;
      if (halfRoom && (roomTarget?.w !== roomW || roomTarget?.h !== roomH)) {
        roomTarget?.release();
        frameNotes.add("sky room buffer");
        roomTarget = renderTarget(gl, roomW, roomH);
        gl.bindFramebuffer(gl.FRAMEBUFFER, main2);
      }
      halfRoom &&= !!roomTarget;
      if (halfRoom) {
        gl.bindFramebuffer(gl.FRAMEBUFFER, roomTarget.fb);
        gl.viewport(0, 0, roomW, roomH);
        gl.clear(gl.DEPTH_BUFFER_BIT);
        drawSky(fwd, view, proj);
        drawSkyRoom(room, world, roomProj, view, camEye);
        gl.bindFramebuffer(gl.READ_FRAMEBUFFER, roomTarget.fb);
        gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, main2);
        gl.blitFramebuffer(0, 0, roomW, roomH, 0, 0, canvas.width, canvas.height, gl.COLOR_BUFFER_BIT, gl.LINEAR);
        gl.bindFramebuffer(gl.FRAMEBUFFER, main2);
        gl.viewport(0, 0, canvas.width, canvas.height);
      } else if (room || world?.skyMask) drawSky(fwd, view, proj);
      if (room) {
        if (!halfRoom) drawSkyRoom(room, world, roomProj, view, camEye);
        gl.uniform1f(U.uHide, 1);
        gl.uniform3fv(U.uHideMin, room.box.slice(0, 3).map((v) => v - 1));
        gl.uniform3fv(U.uHideMax, room.box.slice(3, 6).map((v) => v + 1));
      }
      if (world?.skyMask) {
        gl.frontFace(gl.CW);
        gl.enable(gl.CULL_FACE);
      }
      if (world && (!economy() || world.skyMask)) depthPrepass(world, mvp, room);
      if (world) drawMesh(world, mvp, prime ? "prime" : "tri-index", world.solid, [0, 0, 0], 1, 1, lightmap ? 1 : 0);
      if (world?.skyMask) {
        gl.disable(gl.CULL_FACE);
        gl.frontFace(gl.CCW);
      }
      if (props) withPropTextures(() => {
        const count = prime ? props.ranges.lodEnds?.at(-1) || props.count : props.count;
        drawMesh(props, mvp, prime ? "prime" : "tri-index", count, [0, 0, 0], 0, 1, 0, 0, lightmap ? exposure : 1);
      }, mvp, camEye, room);
      gl.depthFunc(gl.LESS);
      if (ropes) drawMesh(ropes, mvp, gl.TRIANGLES, ropes.count, [0, 0, 0], 0);
      if (!room && !world?.skyMask) drawSky(fwd, view, proj);
      if (world && water && (prime || !economy() && waterVisible(world.waterBounds))) {
        gl.activeTexture(gl.TEXTURE6);
        if (!sceneTex || sceneSize[0] !== canvas.width || sceneSize[1] !== canvas.height) {
          if (sceneTex) gl.deleteTexture(sceneTex);
          frameNotes.add("water copy");
          sceneTex = gl.createTexture();
          gl.bindTexture(gl.TEXTURE_2D, sceneTex);
          gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, canvas.width, canvas.height);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
          sceneSize = [canvas.width, canvas.height];
        } else gl.bindTexture(gl.TEXTURE_2D, sceneTex);
        gl.copyTexSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 0, 0, canvas.width, canvas.height);
        gl.activeTexture(gl.TEXTURE0);
        gl.uniform1f(U.uWater, 1);
        if (!waterWas && !prime && !still) frameNotes.add("water in view");
        waterOn = true;
        gl.uniform2f(U.uScreen, canvas.width, canvas.height);
        gl.uniform1f(U.uTime, t);
        gl.uniform4fv(U.uWaterA, water.a);
        gl.uniform4fv(U.uWaterB, water.b);
        if (copyDepth()) gl.uniform2f(U.uDepthK, proj[10], proj[14]);
        else gl.uniform2f(U.uDepthK, 0, 0);
      }
      if (world && water && economy() && !prime) {
        gl.uniform1f(U.uWater, -1);
        gl.uniform4fv(U.uWaterA, water.a);
        gl.uniform4fv(U.uWaterB, water.b);
      }
      if (world && world.count > world.solid) {
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
        gl.uniform1f(U.uPremul, 1);
        gl.depthMask(false);
        gl.enable(gl.POLYGON_OFFSET_FILL);
        gl.polygonOffset(-1, -4);
        drawMesh(world, mvp, prime ? "prime" : "tri-index", world.count - world.solid, [0, 0, 0], 1, 0.6, lightmap ? 1 : 0, world.solid * 4);
        gl.uniform1f(U.uPremul, 0);
        gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
        gl.disable(gl.POLYGON_OFFSET_FILL);
        gl.depthMask(true);
        gl.disable(gl.BLEND);
      }
      if (!prime) drawSeeProps(mvp, camEye, room);
      gl.uniform1f(U.uHide, 0);
      gl.uniform1f(U.uWater, 0);
      if (sprites) drawSprites(mvp, view, camEye);
      if (opts.route) {
        route ||= buildRoute(move, "me", 2);
        drawMesh(route, mvp, gl.LINES, route.count, [0, 0, 0], 0);
      }
      if (wr && opts.wrRoute) {
        wrRoute ||= buildRoute(wr, "wr", 4);
        drawMesh(wrRoute, mvp, gl.LINES, wrRoute.count, [0, 0, 0], 0);
        const half = WR_ROUTE_HALF[opts.wrWidth];
        if (half) {
          if (wrRibbon?.half !== half) {
            if (wrRibbon) gl.deleteBuffer(wrRibbon.buf), gl.deleteVertexArray(wrRibbon.vao);
            wrRibbon = buildRibbon(wr, "wr", 4, half);
          }
          drawMesh(wrRibbon, mvp, gl.TRIANGLES, 0, [0, 0, 0], 0);
          let from = -1, to = -1;
          for (const ch of wrRibbon.chunks) {
            let d2 = 0;
            for (let k = 0; k < 3; k++) {
              const out = Math.max(ch.lo[k] - camEye[k], 0, camEye[k] - ch.hi[k]);
              d2 += out * out;
            }
            if (d2 < RIBBON_CLEAR * RIBBON_CLEAR) {
              if (to > from) gl.drawArrays(gl.TRIANGLES, from, to - from);
              from = to = -1;
            } else {
              if (from < 0) from = ch.first;
              to = ch.first + ch.count;
            }
          }
          if (to > from) gl.drawArrays(gl.TRIANGLES, from, to - from);
        }
      }
      if (outside2()) {
        drawMesh(box.me, mvp, gl.TRIANGLES, box.me.count, s.pos, 1);
        if (opts.trail) drawTrail(move, "me", t, mvp, camEye);
      }
      let w = null, ghostFade = 0;
      const matchTime = !!loop?.active;
      if (wr && (opts.ghost || matchTime && showMap)) {
        const wt = matchTime ? t - (gapAt(t) ?? 0) : t;
        w = sample(wr, wt);
        if (opts.ghost) ghostFade = drawGhost(w, wt, mvp, view, camEye);
      }
      const other = cmpGhostRun();
      let cw = null, cmpFade = 0;
      const compared = other || matchTime && showMap && others[opts.compareTo];
      if (compared?.move) {
        const ct = matchTime ? t - (gapWith(t, compared.gap, compared.move) ?? 0) : t;
        cw = sample(compared.move, ct);
        if (other) cmpFade = drawGhost(cw, ct, mvp, view, camEye, "cmp", other.move);
      }
      if (!prime && pack?.runs.length && cssSize) {
        pack.draw(t, frameMs, mvp, camEye, cssSize, matchTime, opts.hud && !opts.clean, drawPackModel);
      }
      if (aaTarget) present(aaTarget);
      if (prime) return;
      if (showMap && cssSize && onScreen && !document.hidden) updateMap(t, s, w, cw);
      if (paced) queue.mark();
      if (paced && timed && quality.roomMs > 0 && !roomTimer) roomTimer = setTimeout(checkRoom, quality.roomMs);
      if (!prime && !still) waterWas = waterOn;
      if (timed) {
        const gap2 = dbg.last ? frameMs - dbg.last : 0;
        const notes = [...frameNotes].join(", ");
        if (gap2 > 0 && gap2 < 5e3) {
          if (gap2 >= 250 && gap2 > 4 * typicalGap && typicalGap) reportEvent(`freeze ${Math.round(gap2)} ms at ${Math.round(t * 10) / 10}s after: ${lastNotes || "nothing new"}${notes ? `; then ${notes}` : ""}`.slice(0, 160));
          typicalGap = typicalGap ? typicalGap * 0.9 + Math.min(gap2, 4 * typicalGap) * 0.1 : gap2;
        }
        lastNotes = notes;
        dbg.frames++;
        dbg.js += performance.now() - jsStart;
        if (dbg.last) dbg.gap = Math.max(dbg.gap, frameMs - dbg.last);
        dbg.last = frameMs;
        if (!dbg.shown) dbg.shown = frameMs;
        else if (frameMs - dbg.shown >= 1e3) {
          const n = Math.max(1, dbg.frames), r1 = (v) => Math.round(v * 10) / 10;
          report.samples.push({ t: r1(t), fps: Math.round(1e3 * dbg.frames / (frameMs - dbg.shown)), w: canvas.width, h: canvas.height, scale: Math.round(renderScale * 100) / 100, lean: leanTerrain ? 1 : 0, draws: Math.round(dbg.draws / n), js: r1(dbg.js / n), held: dbg.held, wait: Math.round(dbg.wait), gap: Math.round(dbg.gap), rate: heldRate && heldRate !== +opts.frameRate ? `${opts.frameRate}@${heldRate}` : opts.frameRate, half: quality.fallback ? 1 : 0, ease: quality.fixed ? quality.ease || 0 : 0 });
          if (report.samples.length > 90) report.samples.shift();
          const settings = `quality ${opts.quality}, ${opts.frameRate} fps, full textures ${pools?.native ? "on" : opts.fullTextures ? "not here" : "off"}, stand-ins ${opts.standins ? "on" : "off"}, checkerboard ${opts.missing ? "on" : "off"}, fov ${opts.fov}`;
          if (settings !== report.settings) {
            if (report.settings) reportEvent(`now ${settings}`);
            report.settings = settings;
          }
          keepReport();
          dbg.shown = frameMs;
          dbg.draws = dbg.frames = dbg.js = dbg.held = dbg.wait = dbg.gap = 0;
        }
      }
      xySpeed = Math.hypot(s.vel[0], s.vel[1]);
      const hs = opts.speedMode === "z" ? Math.abs(s.vel[2]) : opts.speedMode === "xyz" ? Math.hypot(xySpeed, s.vel[2]) : xySpeed;
      const dt = t - speedTime;
      if (dt !== 0) speedTrend = Math.abs(dt) < 0.5 ? (hs - prevSpeed) / dt : 0;
      speedTime = t;
      prevSpeed = hs;
      const speedText = fmt(hs);
      setText(speedValue, speedText);
      setText(speedRowValue, speedText);
      const trend = `r3-speed ${!opts.speedColors ? "" : speedTrend > 30 ? "gain" : speedTrend < -30 ? "loss" : ""}`;
      if (speed.className !== trend) speed.className = trend;
      hudEnergy = t < 0 ? 0 : stats.energy[s.i];
      setText(energyValue, signedSpeed(hudEnergy));
      const energyClass = `r3-energy ${!opts.speedColors ? "" : hudEnergy >= 0.5 ? "gain" : hudEnergy <= -0.5 ? "loss" : ""}`;
      if (energyValue.className !== energyClass) energyValue.className = energyClass;
      const done = t >= move.runTime - 1e-6;
      const cmp = compareRun(), compare = !!cmp?.label;
      setText(infoTime, `${done ? hudClock(move.runTime) : t < 0 ? "00:00.00" : hudClock(t)}${done ? " (finished)" : ""}`);
      const zoneText = t < 0 ? "Start zone" : stageLabel(t) || "";
      setText(infoZone, cmp?.wr ? zoneText : zoneText.replace(/\s·\s[^·]*\bvs wr$/, ""));
      const rawGap = compare ? cmp.gap(t) : null;
      const gap = rawGap == null ? null : Number(rawGap.toFixed(done ? 3 : 2));
      hudGap = gap;
      const note2 = gap == null && cmp?.note ? cmp.note : "";
      setText(infoGap, gap == null ? "" : signedGap(gap, done ? 3 : 2));
      setText(infoGapWho, gap == null ? note2 : ` vs ${cmp.name ? `${cmp.name} (${cmp.label})` : cmp.label}`);
      if (infoVs.hidden !== (gap == null && !note2)) infoVs.hidden = gap == null && !note2;
      if (opts.timerMode) setText(infoMode, `${about.style ? `Style ${about.style}` : styleText(s.i, t)} · ${about.track || "Main"}${about.tickrate ? ` · ${about.tickrate} tick` : ""}`);
      if (opts.timerSpeed) setText(infoSpeed, `Speed ${speedText} u/s`);
      if (opts.timerEnergy) setText(infoEnergy, `Energy ${signedSpeed(hudEnergy)}`);
      if (opts.zoneSpeeds || opts.stageSplits) {
        let z = -1;
        for (let k = 0; k < zones.length && zones[k].time <= Math.max(0, t) + 1e-6; k++) z = k;
        const zone = zones[z];
        if (opts.zoneSpeeds) {
          const other2 = compare && zone ? cmp.zoneSpeed(z) : null;
          setText(infoZoneSpeed, zone && zone.speed != null && t >= 0 ? `${zone.label} in: ${fmt(zone.speed)} u/s${other2 != null ? ` (${cmp.label} ${signedSpeed(zone.speed - other2)} u/s)` : ""}` : "");
        }
        if (opts.stageSplits) {
          let text = "";
          if (done && zone) {
            const vs = compare && cmp.time ? move.runTime - cmp.time : null;
            text = `${zone.label}: ${hudClock(move.runTime - zone.time)}${vs != null ? ` (${signedGap(vs, 2)} vs ${cmp.label})` : ""}`;
          } else if (z >= 1 && zones[z].split != null) {
            const vs = compare ? cmp.zoneVs(z) : null;
            const before = z === 1 ? 0 : compare ? cmp.zoneVs(z - 1) : null;
            const part = vs != null && before != null ? vs - before : null;
            text = `${zones[z - 1].label}: ${hudClock(zones[z].split)}${vs == null ? "" : part == null || z === 1 ? ` (${signedGap(vs, 2)} vs ${cmp.label})` : ` (${signedGap(part, 2)}, total ${signedGap(vs, 2)} vs ${cmp.label})`}`;
          }
          setText(infoSplit, text);
        }
      }
      if (opts.timerSync) setText(infoSync, `Sync ${stats.sync[s.i].toFixed(1)}%`);
      if (opts.infoPanel) {
        setText(panelRun, about.time ? `${about.player || "This run"} · ${hudClock(about.time)}` : "");
        const wrVs = opts.compareTo !== "off" && about.time && about.wrTime ? ` (${signedGap(about.time - about.wrTime, 3)})` : "";
        if (opts.pbWr) setText(panelStage, stageRecord(t));
        setText(panelWr, about.wrTime ? `WR ${about.wrName ? `${about.wrName} · ` : ""}${hudClock(about.wrTime)}${wrVs}` : "");
      }
      hudState = t < 0 ? 2 : stats.state[s.i];
      if (opts.groundChip) {
        const n = jumpCount(t);
        setText(chip, `${["AIR", "SLIDE", "GROUND"][hudState]}${n ? ` (${n})` : ""}`);
        const cls = `r3-chip r3-chip-${hudState}`;
        if (chip.className !== cls) chip.className = cls;
      }
      if (opts.fps && Number.isFinite(frameMs) && frameMs !== fpsTimes.at(-1)) {
        fpsTimes.push(frameMs);
        while (frameMs - fpsTimes[fpsHead] > 1e3) fpsHead++;
        if (fpsHead >= 512) {
          fpsTimes.splice(0, fpsHead);
          fpsHead = 0;
        }
        const span = frameMs - fpsTimes[fpsHead];
        if (span >= 250 && frameMs - fpsShown >= 250) {
          fpsShown = frameMs;
          setText(fpsBox, `${Math.round(1e3 * (fpsTimes.length - fpsHead - 1) / span)} fps${atThirty ? ` · ${heldRate ? Math.round(heldRate / 2) : 30} target` : ""}`);
        }
      }
      drawOverlay(t, s, frameMs);
      const classOf = (g) => g == null ? "r3-gap" : `r3-gap ${g <= 0 ? "ahead" : "behind"}`;
      const gapClass = classOf(gap);
      const rounded = (g) => g == null ? null : Number(g.toFixed(2));
      const ghosts = [[w, ghostFade, wrName ? `${wrName} · wr` : "wr", cmp?.wr ? gap : rounded(gapAt(t))], [cw, cmpFade, other ? `${other.name ? `${other.name} · ` : ""}${other.label.toLowerCase()}` : "", gap]];
      tags.forEach((g, n) => {
        const [pos, fade, name, value] = ghosts[n];
        g.at = null;
        if (pos && fade > 0.01 && t >= 0 && !done) {
          const p = [pos.pos[0], pos.pos[1], pos.pos[2] + 92];
          const pw = mvp[3] * p[0] + mvp[7] * p[1] + mvp[11] * p[2] + mvp[15];
          if (pw > 1) {
            const nx = (mvp[0] * p[0] + mvp[4] * p[1] + mvp[8] * p[2] + mvp[12]) / pw;
            const ny = (mvp[1] * p[0] + mvp[5] * p[1] + mvp[9] * p[2] + mvp[13]) / pw;
            const [sw, sh2] = cssSize || [canvas.clientWidth, canvas.clientHeight];
            if (Math.abs(nx) < 1.1 && Math.abs(ny) < 1.1) g.at = { x: (nx * 0.5 + 0.5) * sw, y: (0.5 - ny * 0.5) * sh2, fade, w: sw };
          }
        }
        if (g.node.hidden !== !g.at) g.node.hidden = !g.at;
        if (!g.at) return;
        g.value = value;
        g.node.style.transform = `translate(${g.at.x.toFixed(1)}px, ${g.at.y.toFixed(1)}px) translate(-50%, -100%)`;
        g.node.style.opacity = g.at.fade.toFixed(2);
        setText(g.name, name);
        setText(g.gap, value == null ? "" : signedGap(value));
        const cls = classOf(value);
        if (g.gap.className !== cls) g.gap.className = cls;
      });
      if (infoGap.className !== gapClass) infoGap.className = gapClass;
      const mask = real ? s.keys : s.keys & 15 | (jumps.some((j) => t >= j - 0.02 && t < j + 0.12) ? 16 : 0);
      if (mask !== keyMask) {
        keyMask = mask;
        kW.classList.toggle("on", !!(mask & 1));
        kS.classList.toggle("on", !!(mask & 2));
        kA.classList.toggle("on", !!(mask & 4));
        kD.classList.toggle("on", !!(mask & 8));
        kJ.classList.toggle("on", !!(mask & 16));
        if (real) {
          kDuck.classList.toggle("on", !!(mask & 32));
          kWalk.classList.toggle("on", !!(mask & 64));
          kLeft.classList.toggle("on", !!(mask & 128));
          kRight.classList.toggle("on", !!(mask & 256));
        }
      }
      setText(syncValue, stats.sync[s.i].toFixed(1));
      if (rec && (done || rec.due(frameMs))) recordFrame(t, s, hs, done);
    }
    return { draw, preview, speedAt(t) {
      if (t === speedTime) return xySpeed;
      const v = sample(move, t).vel;
      return Math.hypot(v[0], v[1]);
    }, supportsBC1: !!s3tc, software: softGL === true, allowPreview() {
      if (!preparing) return;
      preparing = false;
      redraw();
    }, setMap, setProps, setMaterials, setSky, setLight, warm, resetPlayback, idle() {
      return uploads.length ? new Promise((resolve) => idleWaiters.push(resolve)) : Promise.resolve();
    }, setGhost(w) {
      wr = w;
      wrRoute = wrRibbon = null;
      buildGap();
      for (const row of wrRows) row.hidden = false;
      redraw();
    }, gapAt, hasGap: () => !!gapWr, setCompare, offerFull, toggleClean(force) {
      setOpt("clean", force === void 0 ? !opts.clean : !!force);
      share();
      apply();
      redraw();
      return opts.clean;
    }, recordable, race: async (list) => {
      await openGhosts();
      pack?.race(list);
    }, startRecording, stopRecording, get recording() {
      return !!rec;
    }, get clean() {
      return !!opts.clean;
    }, toggleFly() {
      setOpt("fly", !opts.fly);
      apply();
      redraw();
    }, get repeat() {
      return !!opts.repeat && !rec;
    }, wake, setNote(text) {
      if (lost) return;
      note.textContent = text || "";
      note.hidden = !text;
    }, toggleMenu(force) {
      menu.hidden = force === void 0 ? !menu.hidden : !force;
      if (!menu.hidden) showPage("main");
      stage.classList.toggle("r3-arrange", !menu.hidden);
      redraw();
      return !menu.hidden;
    }, menu, destroy() {
      destroyed = true;
      report.closed = true;
      keepReport(true);
      removeEventListener("pagehide", closedNormally);
      stopFly();
      cancelAnimationFrame(fly.frame);
      removeEventListener("keydown", flyKey, true);
      removeEventListener("keyup", flyKey, true);
      removeEventListener("blur", letGo);
      document.removeEventListener("mousemove", lockedLook);
      if (saveTimer) savePerf();
      sync?.close();
      miniMap?.remove();
      clearTimeout(compareTimer);
      pack?.destroy();
      clearTimeout(idleTimer);
      stopRecording(false);
      resetPlayback();
      queue.reset();
      document.removeEventListener("visibilitychange", visibilityChanged);
      cancelAnimationFrame(idleFrame);
      propRevision++;
      cancelPropJob?.();
      uploads.length = 0;
      if (pumpFrame) pumpFrame();
      pumpFrame = 0;
      idleWaiters.forEach((resolve) => resolve());
      idleWaiters = [];
      ro.disconnect();
      io?.disconnect();
      aaTarget?.release();
      roomTarget?.release();
      if (detailed !== full) gl.deleteProgram(detailed.prog);
      if (aaProgram) gl.deleteProgram(aaProgram);
      if (model) gl.deleteProgram(model.prog);
      if (baked) gl.deleteProgram(baked.prog);
      if (!lost) gl.getExtension("WEBGL_lose_context")?.loseContext();
    } };
  }
  window.SurfReplay3D = { create };
})();
