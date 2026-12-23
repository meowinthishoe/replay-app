// The site keeps ranks, points history and lists in a hosted Redis. Here the same commands are answered from an
// SQLite file on this computer, so the site's code runs unchanged: it posts them to `${url}/pipeline`
// (site/lib/analytics.js), and src/net.js hands those to run() below. Only the commands the surf code uses.
import { DatabaseSync } from "node:sqlite";

// The site ranks a batch of maps at most every 20 s (a lock key), because all its visitors share one server.
// Here there's one person, so the locks are let go sooner. (Momentum still says when it's too fast, and is waited for.)
const LOCK_MS = 4000;
const isLock = (key) => /(?::|-)lock$/.test(key);
const glob = (pattern) => new RegExp(`^${String(pattern).replace(/[.+^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*").replace(/\?/g, ".")}$`, "s");

export class Store {
  constructor(file, { now = Date.now } = {}) {
    this.now = now;
    const db = (this.db = new DatabaseSync(file));
    db.exec(`
      PRAGMA journal_mode = WAL;
      PRAGMA synchronous = NORMAL;
      CREATE TABLE IF NOT EXISTS keys (key TEXT PRIMARY KEY, type TEXT NOT NULL, value TEXT, expires INTEGER) WITHOUT ROWID;
      CREATE TABLE IF NOT EXISTS fields (key TEXT NOT NULL, field TEXT NOT NULL, value TEXT NOT NULL, PRIMARY KEY (key, field)) WITHOUT ROWID;
      CREATE TABLE IF NOT EXISTS answers (key TEXT PRIMARY KEY, at INTEGER NOT NULL, fresh INTEGER NOT NULL, stale INTEGER NOT NULL, body BLOB NOT NULL) WITHOUT ROWID;
    `);
    const q = (sql) => db.prepare(sql);
    this.q = {
      key: q("SELECT type, value, expires FROM keys WHERE key = ?"),
      put: q("INSERT INTO keys (key, type, value, expires) VALUES (?, ?, ?, ?) ON CONFLICT (key) DO UPDATE SET type = excluded.type, value = excluded.value, expires = excluded.expires"),
      expire: q("UPDATE keys SET expires = ? WHERE key = ?"),
      del: q("DELETE FROM keys WHERE key = ?"),
      names: q("SELECT key FROM keys WHERE expires IS NULL OR expires > ?"),
      field: q("SELECT value FROM fields WHERE key = ? AND field = ?"),
      fields: q("SELECT field, value FROM fields WHERE key = ?"),
      putField: q("INSERT INTO fields (key, field, value) VALUES (?, ?, ?) ON CONFLICT (key, field) DO UPDATE SET value = excluded.value"),
      delField: q("DELETE FROM fields WHERE key = ? AND field = ?"),
      delFields: q("DELETE FROM fields WHERE key = ?"),
      anyField: q("SELECT 1 FROM fields WHERE key = ? LIMIT 1"),
      answer: q("SELECT at, fresh, stale, body FROM answers WHERE key = ?"),
      putAnswer: q("INSERT INTO answers (key, at, fresh, stale, body) VALUES (?, ?, ?, ?, ?) ON CONFLICT (key) DO UPDATE SET at = excluded.at, fresh = excluded.fresh, stale = excluded.stale, body = excluded.body"),
      oldAnswers: q("DELETE FROM answers WHERE at < ?"),
      expired: q("SELECT key FROM keys WHERE expires <= ?"),
    };
    // what ran out while the app was closed, and answers nobody has asked for in three months
    for (const { key } of this.q.expired.all(this.now())) this.#drop(key);
    this.q.oldAnswers.run(this.now() - 90 * 86400000);
  }
  close() {
    this.db.close();
  }

  // ── answers kept for next time (and for when there's no connection), src/answers.js ──
  answer(key) {
    return this.q.answer.get(key) || null;
  }
  saveAnswer(key, { at, fresh, stale, body }) {
    this.q.putAnswer.run(key, at, fresh, stale, body);
  }

  // ── Redis ── [[cmd, ...args], …] → [{ result } or { error }, …], like Upstash's /pipeline
  run(cmds) {
    this.db.exec("BEGIN");
    try {
      const out = cmds.map((cmd) => {
        try {
          const name = String(cmd[0]).toUpperCase();
          if (!Object.hasOwn(COMMANDS, name)) throw new Error(`unknown command ${name}`);
          return { result: COMMANDS[name].call(this, ...cmd.slice(1)) };
        } catch (err) {
          return { error: String(err.message) };
        }
      });
      this.db.exec("COMMIT");
      return out;
    } catch (err) {
      this.db.exec("ROLLBACK");
      throw err;
    }
  }
  #drop(key) {
    this.q.del.run(key);
    this.q.delFields.run(key);
  }
  // the key's row, or null (gone once it has run out). type: what it must be
  live(key, type = null) {
    const row = this.q.key.get(String(key));
    if (!row) return null;
    if (row.expires != null && row.expires <= this.now()) return this.#drop(String(key)), null;
    if (type && row.type !== type) throw new Error("WRONGTYPE");
    return row;
  }
  remove(key) {
    const had = !!this.live(key);
    if (had) this.#drop(String(key));
    return had;
  }
  hash(key) {
    if (!this.live(key, "hash")) this.q.put.run(String(key), "hash", null, null);
  }
  list(key) {
    const row = this.live(key, "list");
    return { items: row ? JSON.parse(row.value) : [], expires: row?.expires ?? null };
  }
  add(key, n) {
    const row = this.live(key, "string");
    const next = Number(row?.value ?? 0) + Number(n);
    if (!Number.isInteger(next)) throw new Error("value is not an integer");
    this.q.put.run(String(key), "string", String(next), row?.expires ?? null);
    return next;
  }
}

const pairs = (list) => {
  if (!list.length || list.length % 2) throw new Error("wrong number of arguments");
  return Array.from({ length: list.length / 2 }, (_, i) => [String(list[i * 2]), String(list[i * 2 + 1])]);
};
// (called with a Store as `this`)
const COMMANDS = {
  GET(key) {
    return this.live(key, "string")?.value ?? null;
  },
  MGET(...keys) {
    return keys.map((k) => COMMANDS.GET.call(this, k));
  },
  SET(key, value, ...opts) {
    const o = opts.map((x) => String(x).toUpperCase());
    const at = (name) => (o.includes(name) ? Number(opts[o.indexOf(name) + 1]) : null);
    const row = this.live(key);
    if ((o.includes("NX") && row) || (o.includes("XX") && !row)) return null;
    let ms = at("PX") ?? (at("EX") == null ? null : at("EX") * 1000);
    if (ms != null && !(ms > 0)) throw new Error("invalid expire time");
    if (ms != null && isLock(String(key))) ms = Math.min(ms, LOCK_MS);
    if (row && row.type !== "string") this.remove(key);
    this.q.put.run(String(key), "string", String(value), ms != null ? this.now() + ms : o.includes("KEEPTTL") ? row?.expires ?? null : null);
    return "OK";
  },
  DEL(...keys) {
    return keys.filter((k) => this.remove(k)).length;
  },
  EXISTS(...keys) {
    return keys.filter((k) => this.live(k)).length;
  },
  EXPIRE(key, seconds, when = "") {
    const row = this.live(key);
    if (!row || (String(when).toUpperCase() === "NX" && row.expires != null)) return 0;
    this.q.expire.run(this.now() + Number(seconds) * 1000, String(key));
    return 1;
  },
  INCR(key) {
    return this.add(key, 1);
  },
  INCRBY(key, n) {
    return this.add(key, n);
  },
  HSET(key, ...list) {
    const all = pairs(list);
    this.hash(key);
    let added = 0;
    for (const [f, v] of all) {
      if (!this.q.field.get(String(key), f)) added++;
      this.q.putField.run(String(key), f, v);
    }
    return added;
  },
  HSETNX(key, field, value) {
    this.hash(key);
    if (this.q.field.get(String(key), String(field))) return 0;
    this.q.putField.run(String(key), String(field), String(value));
    return 1;
  },
  HGET(key, field) {
    return this.live(key, "hash") ? this.q.field.get(String(key), String(field))?.value ?? null : null;
  },
  HMGET(key, ...fields) {
    const there = !!this.live(key, "hash");
    return fields.map((f) => (there ? this.q.field.get(String(key), String(f))?.value ?? null : null));
  },
  HGETALL(key) {
    return this.live(key, "hash") ? this.q.fields.all(String(key)).flatMap((r) => [r.field, r.value]) : [];
  },
  HDEL(key, ...fields) {
    if (!this.live(key, "hash")) return 0;
    let n = 0;
    for (const f of fields) n += Number(this.q.delField.run(String(key), String(f)).changes);
    if (!this.q.anyField.get(String(key))) this.remove(key);
    return n;
  },
  HINCRBY(key, field, by) {
    this.hash(key);
    const next = Number(this.q.field.get(String(key), String(field))?.value ?? 0) + Number(by);
    if (!Number.isInteger(next)) throw new Error("hash value is not an integer");
    this.q.putField.run(String(key), String(field), String(next));
    return next;
  },
  LPUSH(key, ...values) {
    const { items, expires } = this.list(key);
    items.unshift(...values.map(String).reverse());
    this.q.put.run(String(key), "list", JSON.stringify(items), expires);
    return items.length;
  },
  LTRIM(key, from, to) {
    const { items, expires } = this.list(key);
    const end = Number(to) < 0 ? items.length + Number(to) : Number(to);
    this.q.put.run(String(key), "list", JSON.stringify(items.slice(Number(from), end + 1)), expires);
    return "OK";
  },
  LRANGE(key, from, to) {
    const { items } = this.list(key);
    const end = Number(to) < 0 ? items.length + Number(to) : Number(to);
    return items.slice(Number(from), end + 1);
  },
  // (everything in one go: there's never a second page)
  SCAN(cursor, ...opts) {
    const at = opts.findIndex((x) => String(x).toUpperCase() === "MATCH");
    const like = at < 0 ? null : glob(opts[at + 1]);
    const keys = this.q.names.all(this.now()).map((r) => r.key);
    return ["0", like ? keys.filter((k) => like.test(k)) : keys];
  },
};
