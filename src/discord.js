// The ksf map I'm on, on my Discord profile. Said to the Discord app on this computer, over the pipe it has open for that:
// nothing goes over the internet from here. (Momentum Mod does this by itself.)
import { connect } from "node:net";
import { join } from "node:path";
import { clock } from "./clock.js";

// the application the app is at Discord (discord.com/developers/applications): its name is what's "played". It's the same for
// everybody, whoever is logged in to Discord, and no secret
export const APP = "1585634386890588285";
const LOGO = "ksf"; // ksf's logo, uploaded there under this name (Rich Presence → Art Assets). Not there: Discord leaves it out
const HELLO = 0, FRAME = 1, CLOSE = 2, PING = 3, PONG = 4, WAIT = 5000, MOST = 1 << 20;

export function pipes(platform = process.platform, env = process.env) {
  const n = Array.from({ length: 10 }, (_, i) => `discord-ipc-${i}`);
  if (platform === "win32") return n.map((x) => `\\\\?\\pipe\\${x}`);
  const dir = env.XDG_RUNTIME_DIR || env.TMPDIR || env.TMP || "/tmp";
  return ["", "app/com.discordapp.Discord", "snap.discord"].flatMap((sub) => n.map((x) => join(dir, sub, x)));
}
export function pack(op, d) {
  const body = Buffer.from(JSON.stringify(d)), head = Buffer.alloc(8);
  head.writeInt32LE(op, 0);
  head.writeInt32LE(body.length, 4);
  return Buffer.concat([head, body]);
}
// what's said about where I am (src/ksf-now.js here), or null: nothing. picture: the address of the map's, or null
export function activityOf(on, picture = null) {
  if (!on) return null;
  const text = (t) => t.slice(0, 128), { pb } = on, rank = pb?.label && pb.label !== "no group" ? ` (${pb.label})` : "";
  return {
    details: text(on.map),
    state: text([on.tier != null && `tier ${on.tier}`, pb ? `pb ${clock(pb.time)}${rank}` : on.known && "not finished yet"].filter(Boolean).join(" · ") || "on ksf"),
    assets: picture ? { large_image: picture, large_text: text(`ksf ${on.server}`), small_image: LOGO, small_text: "ksf.surf" } : { large_image: LOGO, large_text: text(`ksf ${on.server}`) },
    ...(on.since && { timestamps: { start: on.since } }),
  };
}

export class Discord {
  constructor({ paths = pipes(), pid = process.pid } = {}) {
    Object.assign(this, { paths, pid, socket: null, app: null, said: "null", n: 0 });
  }
  #open(path) {
    return new Promise((done) => {
      const s = connect(path);
      s.once("connect", () => done(s));
      s.once("error", () => done(null));
    });
  }
  // is Discord open?
  async there() {
    for (const path of this.socket ? [] : this.paths) {
      const s = await this.#open(path);
      s?.destroy();
      if (s) return true;
    }
    return !!this.socket;
  }
  // → true once it's ready, false: Discord isn't open. Throws when it doesn't take the application
  async #join(app) {
    if (this.socket && this.app === app) return true;
    this.stop();
    for (const path of this.paths) {
      const s = await this.#open(path);
      if (!s) continue;
      const gone = () => this.socket === s && Object.assign(this, { socket: null, said: "null" });
      s.on("error", gone);
      s.on("close", gone);
      await new Promise((done, fail) => {
        let buf = Buffer.alloc(0);
        const timer = setTimeout(() => (s.destroy(), fail(new Error("discord didn't answer"))), WAIT);
        const stop = (err) => (clearTimeout(timer), fail(err));
        s.once("close", () => stop(new Error("discord hung up")));
        s.on("data", (more) => {
          buf = Buffer.concat([buf, more]);
          while (buf.length >= 8) {
            const op = buf.readInt32LE(0), size = buf.readInt32LE(4);
            if (size < 0 || size > MOST) return void s.destroy();
            if (buf.length < 8 + size) return;
            let d = {};
            try {
              d = JSON.parse(buf.toString("utf8", 8, 8 + size));
            } catch {}
            buf = buf.subarray(8 + size);
            if (op === PING) s.write(pack(PONG, d));
            else if (op === CLOSE) stop(new Error(d.code === 4000 ? "discord doesn't know that application id" : `discord said no: ${d.message || d.code}`)), s.destroy();
            else if (op === FRAME && d.evt === "READY") clearTimeout(timer), done();
          }
        });
        s.write(pack(HELLO, { v: 1, client_id: app }));
      });
      Object.assign(this, { socket: s, app });
      s.unref();
      return true;
    }
    return false;
  }
  // activity: activityOf(), null: nothing (and Discord is left alone) → is Discord open?
  async show(app, activity) {
    if (!activity && !this.socket) return false;
    if (!(await this.#join(app))) return false;
    const now = JSON.stringify(activity);
    if (now === this.said) return true;
    this.said = now;
    this.socket.write(pack(FRAME, { cmd: "SET_ACTIVITY", args: { pid: this.pid, activity }, nonce: String(++this.n) }));
    return true;
  }
  // (Discord takes it off the profile by itself when nobody's there any more)
  stop() {
    const { socket } = this;
    Object.assign(this, { socket: null, app: null, said: "null" });
    socket?.destroy();
  }
}
