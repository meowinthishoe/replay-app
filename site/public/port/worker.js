import { bunzip2, sha1, Problem } from "./engine.js";
self.onmessage = async ({ data: { id, bz, size, hash } }) => {
  try {
    let last = 0;
    const bsp = bunzip2(new Uint8Array(bz), size, (done) => {
      if (done - last < 2e6 && done < size) return;
      last = done;
      self.postMessage({ id, done });
    });
    if (await sha1(bsp) !== hash) throw new Problem("integrity", "The KSF mirror file failed its checksum.");
    self.postMessage({ id, bsp: bsp.buffer }, [bsp.buffer]);
  } catch (err) {
    self.postMessage({ id, code: err?.code || "integrity", message: err instanceof Problem ? err.message : "The KSF mirror file couldn’t be read." });
  }
};
