// A replay file like the game writes them, with a run in a straight line (for tests: no player's own run is in here).
// marker: what a tick starts with in the replays that have something else there than 0
const DT = 0.01;
export function flat({ secs, y = 0, speed = 500, map = "surf_flat", steam = "76561197960265733", marker = 0 }) {
  let t = 0;
  const v = (at) => [speed + at, 0, 0], starts = secs.map((s) => (t += s) - s), total = Math.round(t * 1000) / 1000, before = 100, ticks = before + Math.round(total / DT) + 1;
  const json = Buffer.from(`${JSON.stringify({ segments: starts.map((s) => ({ effectiveStartVelocity: v(s), subsegments: [{ minorNum: 1, timeReached: s, velocityWhenReached: v(s) }] })) })}\0`);
  const head = Buffer.alloc(199);
  head.write("MMTV", 0, "latin1");
  head.writeInt32LE(2, 4);
  head.writeBigInt64LE(1000n, 8);
  head.write(map, 16);
  head[121] = 1;
  head.writeFloatLE(DT, 123);
  head.writeBigUInt64LE(BigInt(steam), 127);
  head.write("me", 135);
  head[168] = 1;
  head.writeDoubleLE(total, 169);
  head.writeInt32LE(ticks, 177);
  head[192] = 6;
  head.writeInt32LE(json.length, 195);
  // its movement: two events (start, end), the player's properties, and a frame a tick
  const events = Buffer.alloc(12), props = ["m_vecOrigin", "m_vecOrigin[2]", "m_vecVelocity[0]", "m_vecVelocity[1]", "m_vecVelocity[2]"];
  events.writeUInt16LE(2, 0);
  events.writeInt32LE(before, 2);
  events.writeInt32LE(ticks - 1, 7);
  events[11] = 1;
  const frames = Array.from({ length: ticks }, (_, i) => {
    const at = (i - before) * DT, bits = [], put = (value, n) => { for (let k = 0; k < n; k++) bits.push(Math.floor(value / 2 ** k) % 2); }, f = Buffer.alloc(4);
    put(0, 2), put(1, 6), put(marker, 6), put(5, 6);
    for (let k = 0; k < 5; k++) put(k, 6);
    for (const x of [5000 + 0.001 + speed * at - 5000, y + 0.001, 64, ...v(at)]) f.writeFloatLE(x), put(f.readUInt32LE(), 32);
    const out = Buffer.alloc(Math.ceil(bits.length / 8));
    bits.forEach((b, k) => (out[k >> 3] |= b << (k & 7)));
    return out;
  });
  const data = Buffer.concat([events, Buffer.from(`CMomentumPlayer\0${String.fromCharCode(5)}${props.join("\0")}\0`, "latin1"), ...frames, Buffer.alloc(16)]);
  const z = Buffer.from([0x28, 0xb5, 0x2f, 0xfd, 0xa0, 0, 0, 0, 0]), block = Buffer.alloc(3);
  z.writeUInt32LE(data.length, 5);
  block.writeUIntLE(1 | (data.length << 3), 0, 3);
  return Buffer.concat([head, json, z, block, data]);
}
