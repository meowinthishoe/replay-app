// Replays and converted maps kept on disk, so a map or replay opened once opens straight away next time, and
// without a connection. Past the size picked in the settings the ones not opened for longest go first.
import { randomBytes } from "node:crypto";
import { mkdir, readdir, rename, rm, stat, unlink, utimes, writeFile } from "node:fs/promises";
import { dirname, join, sep } from "node:path";

export class Files {
  constructor(dir) {
    this.dir = dir;
  }
  // names are made here from hashes and map names: letters, digits, . _ - and / only
  path(name) {
    if (!/^[\w.-]+(?:\/[\w.-]+)*$/.test(name) || name.split("/").some((p) => /^\.+$/.test(p))) throw new Error(`bad file name: ${name}`);
    return join(this.dir, ...name.split("/"));
  }
  // where a saved file is, or null. maxAge (ms): only if it was saved since then
  async find(name, { maxAge = Infinity } = {}) {
    const file = this.path(name);
    const s = await stat(file).catch(() => null);
    if (!s?.isFile() || Date.now() - s.mtimeMs > maxAge) return null;
    // (read time: what's cleared first goes by it; the save time stays)
    utimes(file, new Date(), s.mtime).catch(() => {});
    return file;
  }
  // written beside it first, then moved into place: never half a file, even if the app is closed meanwhile
  async save(name, body) {
    const file = this.path(name);
    await mkdir(dirname(file), { recursive: true });
    const part = `${file}.${randomBytes(4).toString("hex")}.part`;
    try {
      await writeFile(part, body);
      await rename(part, file);
    } catch (err) {
      await unlink(part).catch(() => {});
      // (Windows won't replace a file that's being read: the one there is the same)
      if (!(await stat(file).catch(() => null))) throw err;
    }
    return file;
  }
  async list() {
    const all = await readdir(this.dir, { recursive: true, withFileTypes: true }).catch(() => []);
    const files = await Promise.all(all.filter((e) => e.isFile()).map(async (e) => {
      const path = join(e.parentPath, e.name);
      const s = await stat(path).catch(() => null);
      return s && { path, name: path.slice(this.dir.length + 1).split(sep).join("/"), bytes: s.size, used: Math.max(s.atimeMs, s.mtimeMs) };
    }));
    return files.filter(Boolean);
  }
  async size() {
    return (await this.list()).reduce((n, f) => n + f.bytes, 0);
  }
  // the replays and maps not opened since `before` (ms): for who doesn't want them kept. Small pictures stay
  async forget(before) {
    let removed = 0;
    for (const f of await this.list()) if (/^(?:maps|replays|ksf)\//.test(f.name) && !f.name.endsWith(".part") && f.used <= before && (await unlink(f.path).then(() => true, () => false))) removed++;
    return removed;
  }
  async clear() {
    await rm(this.dir, { recursive: true, force: true });
  }
  // down to `cap` bytes, the ones not opened for longest first; and parts left by a crash (an hour old)
  async prune(cap) {
    const files = (await this.list()).sort((a, b) => a.used - b.used);
    let total = files.reduce((n, f) => n + f.bytes, 0);
    let removed = 0;
    for (const f of files) {
      const left = f.name.endsWith(".part") && Date.now() - f.used > 3600000;
      if (!left && total <= cap) continue;
      if (await unlink(f.path).then(() => true, () => false)) (total -= f.bytes), removed++;
    }
    return { removed, bytes: total };
  }
}
