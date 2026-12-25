// The second screen as a web page on this computer, for OBS (a browser source): only while it's turned on in the settings,
// only for programs on this computer, and only that page with what's on it. Nothing can be changed through it.
import { createServer } from "node:http";

export const PORT = 47110;
const FILES = /^\/(?:(?:fonts|__app)\/[\w-]+\.(?:css|js|woff2)|style\.css|port\/map-names\.js|surf-(?:ksf|depth)\.js)$/;

export class Overlay {
  // page(path): a file of the page's → { type, body } or null · data(): what's on it (src/mine.js screen)
  constructor({ page, data, port = PORT }) {
    Object.assign(this, { page, data, port, server: null, error: null });
  }
  get url() {
    return `http://127.0.0.1:${this.port}/`;
  }
  async set(on) {
    if (!on) {
      const { server } = this;
      this.server = this.error = null;
      server?.closeAllConnections();
      return void (server && (await new Promise((r) => server.close(r))));
    }
    if (this.server) return;
    const server = (this.server = createServer((req, res) => this.#answer(req, res).catch(() => (res.headersSent ? res.destroy() : res.writeHead(500).end()))));
    this.error = null;
    await new Promise((done) => {
      server.once("error", (err) => {
        this.server = null;
        this.error = err.code === "EADDRINUSE" ? `another program uses port ${this.port}` : err.message;
        done();
      });
      server.once("close", done); // (turned off before it was there)
      server.listen(this.port, "127.0.0.1", () => {
        if (!this.port) this.port = server.address().port;
        done();
      });
    });
    server.unref();
  }
  async #answer(req, res) {
    // (a website can point a name of its own at this computer: then the host isn't this address)
    if (req.headers.host !== `127.0.0.1:${this.port}` && req.headers.host !== `localhost:${this.port}`) return res.writeHead(403).end();
    if (req.method !== "GET") return res.writeHead(405).end();
    const { pathname } = new URL(req.url, this.url), head = { "cache-control": "no-store", "x-content-type-options": "nosniff" };
    if (pathname === "/__app/screen") {
      const body = JSON.stringify(await this.data()); // (before the answer is started: it can fail)
      return res.writeHead(200, { ...head, "content-type": "application/json" }).end(body);
    }
    const file = pathname === "/" ? await this.page("/surf?second-screen") : FILES.test(pathname) ? await this.page(pathname) : null;
    if (!file) return res.writeHead(404, head).end();
    res.writeHead(200, { ...head, "content-type": file.type }).end(file.body);
  }
}
