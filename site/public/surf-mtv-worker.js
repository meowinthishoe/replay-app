import { parseReplay, replayMovement } from "./surf-mtv.js";
import { decompress } from "./fzstd.js";
self.onmessage = ({ data: { id, kind, buf } }) => {
  try {
    const u8 = new Uint8Array(buf);
    const result = kind === "splits" ? parseReplay(u8) : replayMovement(u8, { zstd: (b) => decompress(b) });
    self.postMessage({ id, result });
  } catch (err) {
    self.postMessage({ id, error: String(err?.message || err).slice(0, 200) });
  }
};
