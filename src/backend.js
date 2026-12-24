// The app's background processes (src/worker.js): one for stats and replays, up to three that convert maps,
// and one that looks at the movement in my runs.
import { availableParallelism } from "node:os";
import { fileURLToPath } from "node:url";

const WORKER = fileURLToPath(new URL("worker.js", import.meta.url));
const MAPS_IDLE = 30000, STATS_IDLE = 2 * 60000; // ms without a question before a process is let go

class Worker {
  constructor(options, { idle, fork }) {
    Object.assign(this, { options, idle, fork, child: null, waiting: new Map(), id: 0, timer: null });
  }
  #start() {
    const { role, ...rest } = this.options;
    const child = this.fork(WORKER, [JSON.stringify({ role, ...rest })], { serviceName: `Surf ${role}`, stdio: "inherit" });
    this.child = child;
    child.on("message", ({ id, result, error }) => {
      const job = this.waiting.get(id);
      if (!job) return;
      this.waiting.delete(id);
      if (error) job.reject(new Error(error));
      else job.resolve(result);
      this.#rest();
    });
    child.on("exit", () => {
      if (this.child !== child) return;
      this.child = null;
      for (const job of this.waiting.values()) job.reject(new Error("the app's background process stopped, try again"));
      this.waiting.clear();
    });
  }
  // (a map worker holds a few hundred MB, the one for stats some 50: let go once nobody has asked for anything for a
  // while, and started again by the next question. Not while it's still at something by itself, like working out my ranks)
  #rest() {
    clearTimeout(this.timer);
    if (this.waiting.size || !this.child) return;
    this.timer = setTimeout(async () => {
      if ((await this.ask({ idle: true }).catch(() => false)) && !this.waiting.size) this.stop();
    }, this.idle);
    this.timer.unref?.();
  }
  ask(message) {
    if (!this.child) this.#start();
    clearTimeout(this.timer);
    return new Promise((resolve, reject) => {
      const id = ++this.id;
      this.waiting.set(id, { resolve, reject });
      this.child.postMessage({ id, ...message });
    });
  }
  stop() {
    const { child } = this;
    clearTimeout(this.timer);
    this.child = null;
    for (const job of this.waiting.values()) job.reject(new Error("stopped"));
    this.waiting.clear();
    child?.kill();
  }
}

export class Backend {
  // me: who "my stats" are → a promise of { id, steam, owner } · fork: Electron's utilityProcess.fork
  constructor({ dir, me, fork }) {
    Object.assign(this, { dir, fork });
    this.busy = new Map();
    this.maps = Array.from({ length: Math.max(1, Math.min(3, availableParallelism() - 1)) }, () => new Worker({ role: "maps", dir }, { idle: MAPS_IDLE, fork }));
    this.runs = new Worker({ role: "runs", dir }, { idle: MAPS_IDLE, fork });
    this.setMe(me);
  }
  setMe(me) {
    const before = this.stats;
    this.stats = Promise.resolve(me).then((who) => new Worker({ role: "stats", dir: this.dir, me: who }, { idle: STATS_IDLE, fork: this.fork }));
    before?.then((w) => w.stop());
  }
  // a request of the page's: { method, url, headers, body } → { status, headers, body or file }
  async request(req) {
    const url = new URL(req.url);
    // (?run=<hash>&map=<name> is a replay)
    if (url.pathname !== "/api/surf" || !url.searchParams.has("map") || url.searchParams.has("run")) return (await this.stats).ask(req);
    // (the same part asked for twice at once: converted once)
    const key = url.search;
    if (!this.busy.has(key)) {
      const free = this.maps.reduce((a, b) => (b.waiting.size < a.waiting.size ? b : a));
      this.busy.set(key, free.ask(req).finally(() => this.busy.delete(key)));
    }
    return this.busy.get(key);
  }
  async job(job, body) {
    return (await this.stats).ask({ job, body });
  }
  // src/study.js: { path, wr } → what's in that run
  study(body) {
    return this.runs.ask(body);
  }
  stop() {
    for (const w of [...this.maps, this.runs]) w.stop();
    this.stats.then((w) => w.stop());
  }
}
