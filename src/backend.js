// The app's background processes (src/worker.js): one for stats and replays, up to three that convert maps.
import { availableParallelism } from "node:os";
import { fileURLToPath } from "node:url";
import { utilityProcess } from "electron";

const WORKER = fileURLToPath(new URL("worker.js", import.meta.url));
const IDLE_MS = 90000;

class Worker {
  constructor(options, { idle = 0 } = {}) {
    Object.assign(this, { options, idle, child: null, waiting: new Map(), id: 0, timer: null });
  }
  #start() {
    const { role, ...rest } = this.options;
    const child = utilityProcess.fork(WORKER, [JSON.stringify({ role, ...rest })], { serviceName: `Surf ${role}`, stdio: "inherit" });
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
  // (a map worker holds a few hundred MB: let go once nobody has opened a map for a while)
  #rest() {
    clearTimeout(this.timer);
    if (this.idle && !this.waiting.size) this.timer = setTimeout(() => !this.waiting.size && this.stop(), this.idle);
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
    this.child = null;
    for (const job of this.waiting.values()) job.reject(new Error("stopped"));
    this.waiting.clear();
    child?.kill();
  }
}

export class Backend {
  // me: who "my stats" are → a promise of { id, steam, owner }
  constructor({ dir, me }) {
    this.dir = dir;
    this.busy = new Map();
    this.maps = Array.from({ length: Math.max(1, Math.min(3, availableParallelism() - 1)) }, () => new Worker({ role: "maps", dir }, { idle: IDLE_MS }));
    this.setMe(me);
  }
  setMe(me) {
    const before = this.stats;
    this.stats = Promise.resolve(me).then((who) => new Worker({ role: "stats", dir: this.dir, me: who }));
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
  stop() {
    for (const w of this.maps) w.stop();
    this.stats.then((w) => w.stop());
  }
}
