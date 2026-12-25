// Problems in the app, and telling the site's owner about them: by itself when that's on in the settings, else when somebody
// presses [send a report]. A report goes to the site (musicsite, POST /api/surf?report=app), which passes it on. What's
// in it: what went wrong, the last few problems before it, which page it was on, and the versions of the app and the system.
import { dayOf } from "./session.js";

const A_DAY = 10, LINES = 40, SENT_LINES = 12; // sent by itself in a day · problems remembered, and how many go along
const EXPECTED = [
  /\bERR_(?:INTERNET|NETWORK|NAME_NOT|CONNECTION|ADDRESS|TIMED_OUT|PROXY|ABORTED|TUNNEL)|\bE(?:NOTFOUND|AI_AGAIN|CONNRESET|CONNREFUSED|TIMEDOUT)\b|fetch failed|aborted|timeout|timed out|no answer|check the connection|is busy right now|isn't answering|offline/i, // no connection, or the other side is down
  /say who you are|couldn't find (?:you|that map|one)|isn't a (?:time|map)|that isn't|no (?:player|surf map) called|hasn't played|played on ksf|another program uses|isn't in the folder/i, // an answer to what was typed or picked
];
// nothing's wrong with the app then: not worth a message by itself
export const expected = (what) => EXPECTED.some((re) => re.test(what));
export const isAnswer = (what) => EXPECTED[1].test(what); // (nor a button)

// without what says who somebody is: their folders, Steam IDs, addresses of files on this computer
export function clean(text, home = "") {
  let t = String(text ?? "");
  if (home.length > 2) for (const h of new Set([home, home.replaceAll("\\", "/"), encodeURI(home.replaceAll("\\", "/"))])) t = t.replaceAll(h, "~");
  return t.replace(/((?:[A-Z]:)?[\\/](?:Users|home)[\\/])[^\\/\s"':]+/gi, "$1…").replace(/\b7656\d{13}\b/g, "(a steam id)").replace(/\bSTEAM_[0-5]:[01]:\d+/gi, "(a steam id)").replace(/\s+/g, " ").trim();
}
// the page, without who or what was looked up on it: /surf?stats=somebody → /surf?stats
export function pageName(url) {
  try {
    const u = new URL(url);
    return u.pathname + (u.search ? `?${[...u.searchParams.keys()].map((k) => k.replace(/[^\w-]/g, "").slice(0, 30)).join("&")}` : "");
  } catch {
    return "";
  }
}

export class Reports {
  // post(report): sends it, and says when it couldn't · changed(): the sidebar has something to show, or not any more
  constructor({ settings, post, version, os, home = "", now = Date.now, changed = () => {} }) {
    Object.assign(this, { settings, post, version, os, home, now, changed, log: [], open: null, busy: new Set() });
  }
  get auto() {
    return this.settings.get("reports") === true;
  }
  #line(what, page) {
    const line = `${new Date(this.now()).toISOString().slice(11, 19)} ${what}${page ? ` (${page})` : ""}`;
    if (this.log.at(-1)?.slice(9) !== line.slice(9)) this.log.push(line);
    if (this.log.length > LINES) this.log.shift();
  }
  // only for along with the next one
  note(what, page = "") {
    this.#line(clean(what, this.home).slice(0, 300), pageName(page));
  }
  // something went wrong. page: its address · seen: whoever is there can see it on the page, which has its own button
  // → is it on its way by itself?
  saw(what, { page = "", seen = false } = {}) {
    const said = clean(what, this.home).slice(0, 300), on = pageName(page);
    if (!said) return false;
    const before = [...this.log];
    this.#line(said, on);
    if (!this.auto) {
      if (seen || expected(said)) return false;
      this.open = { what: said, page: on, log: before };
      this.changed();
      return false;
    }
    if (expected(said)) return false;
    // (each one once a day, and not too many in one)
    const day = dayOf(this.now()), had = this.settings.get("reported"), sent = had?.day === day ? had.what : [], id = said.replace(/\d+/g, "0").slice(0, 120);
    if (this.busy.has(id)) return true;
    if (sent.includes(id)) return true;
    if (sent.length + this.busy.size >= A_DAY) return false;
    this.busy.add(id);
    this.#send({ what: said, page: on, auto: true, log: before }).then(() => {
      const now = this.settings.get("reported");
      this.settings.set({ reported: { day, what: [...(now?.day === day ? now.what : []), id] } });
    }).catch((err) => console.error("couldn't send a report:", err.message)).finally(() => this.busy.delete(id));
    return true;
  }
  #send({ what, page = "", note = "", auto = false, log = this.log }) {
    return this.post({ what, version: this.version, os: this.os, page, auto, note, log: log.slice(-SENT_LINES) });
  }
  // the button. Without `what`: what the sidebar is about, or nothing in particular
  async send({ what = "", page = "", note = "" } = {}) {
    const about = what ? { what: clean(what, this.home).slice(0, 300), page: pageName(page) } : this.open || { what: "somebody wrote a report", page: pageName(page) };
    await this.#send({ ...about, note: clean(note, this.home).slice(0, 500) });
    this.dismiss();
  }
  dismiss() {
    if (!this.open) return;
    this.open = null;
    this.changed();
  }
}
