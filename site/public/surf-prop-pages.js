export function mergePropPages(pages) {
  const parts = pages.map((buf) => {
    const dv2 = new DataView(buf);
    if (buf.byteLength < 28 || dv2.getUint32(0, true) !== 826757203) throw new Error("Invalid prop page");
    const models2 = dv2.getUint32(4, true), instances2 = dv2.getUint32(8, true);
    const geometry = dv2.getUint32(24, true), end = 28 + geometry + instances2 * 28;
    const lit2 = buf.byteLength === end + 4 + instances2 * 25 && dv2.getUint32(end, true) === 826491219;
    if (!lit2 && buf.byteLength !== end) throw new Error("Invalid prop lighting");
    return { bytes: new Uint8Array(buf), models: models2, instances: instances2, geometry, end, lit: lit2 };
  });
  const models = parts.reduce((n, p) => n + p.models, 0);
  const instances = parts.reduce((n, p) => n + p.instances, 0);
  const instAt = parts.reduce((n, p) => n + p.geometry, 28);
  const trailer = instAt + instances * 28, lit = parts[0].lit;
  const out = new Uint8Array(trailer + (lit ? 4 + instances * 25 : 0));
  out.set(parts[0].bytes.subarray(0, 24));
  const dv = new DataView(out.buffer);
  dv.setUint32(0, 827478099, true);
  dv.setUint32(4, models, true);
  dv.setUint32(8, instances, true);
  if (lit) dv.setUint32(trailer, 826491219, true);
  let g = 28, i = 0;
  for (const p of parts) {
    if (p.lit !== lit) throw new Error("Mismatched prop lighting");
    out.set(p.bytes.subarray(28, 28 + p.geometry), g);
    out.set(p.bytes.subarray(28 + p.geometry, p.end), instAt + i * 28);
    if (lit) out.set(p.bytes.subarray(p.end + 4), trailer + 4 + i * 25);
    g += p.geometry;
    i += p.instances;
  }
  return out.buffer;
}
