// A map for the 3D view, one part at a time (its shape, lighting, props, textures, sky), kept on disk. Made here from
// Momentum's own map file, of which only the pieces a part needs are downloaded (a few seconds a part, the first time).
// The site is never asked for one: converting maps would take its server's time.
import { getMapMesh, mapSource } from "../site/lib/surf-replay.js";
import { FULL_PARTS, PART_FILES, STORED_PARTS, hqSuffix } from "../site/lib/surf-store.js";

const fail = (status, message) => Object.assign(new Error(message), { status });

// the question → { name, bsp, part, hq, file (its name on disk) }
export function mapQuestion(q) {
  const name = String(q.get("map") || "").toLowerCase(), bsp = String(q.get("bsp") || "").toLowerCase();
  if (!/^[a-z0-9_][a-z0-9_.-]{0,63}$/.test(name) || !/^(?:[0-9a-f]{40})?$/.test(bsp)) throw fail(400, "Bad map.");
  const part = STORED_PARTS.includes(q.get("part")) ? q.get("part") : "surface";
  const n = Number(q.get("hq")) || 0;
  const hq = n === 4 && FULL_PARTS.includes(part) ? 4 : n === 3 && (part === "materials" || part === "sky") ? 3 : part === "materials" && (n === 1 || n === 2) ? n : 0;
  return { name, bsp, part, hq, file: `maps/${name}/${bsp || "newest"}/${PART_FILES[part]}${hqSuffix(hq)}.bin` };
}

// (the same settings the site's stored copies are made with: storePart in site/lib/surf-store.js)
async function here({ name, bsp, part, hq }) {
  const source = await mapSource(name, bsp);
  const { buf } = await getMapMesh(process.env, name, bsp, part, undefined, {
    compactMaterials: true, standIns: true, textureSize: hq ? 256 : 128, source, bc: hq === 2 || hq === 3, blends: true, hd: hq === 3, native: hq === 4, seamless: true,
  });
  return Buffer.from(buf.buffer, buf.byteOffset, buf.byteLength);
}

// → the file's path on disk
export async function mapPart(q, { files, convert = here }) {
  const want = mapQuestion(q);
  // (no exact version asked for: the newest, looked at again each day)
  const maxAge = want.bsp ? Infinity : 86400000;
  const kept = await files.find(want.file, { maxAge });
  if (kept) return kept;
  try {
    return await files.save(want.file, await convert(want));
  } catch (err) {
    // an older copy, if there is one
    const old = await files.find(want.file);
    if (old) return old;
    const message = String(err?.message || err).slice(0, 200);
    throw fail(/doesn't have that map/.test(message) ? 404 : 502, message);
  }
}
