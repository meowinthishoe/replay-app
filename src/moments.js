// Notes at a moment: one line pinned to a time in a replay, shown when playback gets there (src/viewer.js). They belong to
// that one replay, by its file: a Momentum run's hash, or the name of a ksf one. Kept in the settings.
export const MOST = 500, TEXT = 300;
export const REPLAY = /^(?:[0-9a-f]{40}|[\w.-]{1,120}\.rec)$/;
const MAP = /^[\w.-]{1,64}$/;

export const linkTo = (m) => (m.replay.endsWith(".rec") ? `/replay/ksf/${encodeURIComponent(m.map)}/${encodeURIComponent(m.replay)}?t=${m.t}` : `/replay/${encodeURIComponent(m.map)}?run=${m.replay}&t=${m.t}`);

export class Moments {
  constructor({ settings, now = Date.now }) {
    Object.assign(this, { settings, now });
  }
  get items() {
    return this.settings.get("moments") || [];
  }
  // what to do, if anything → { moments: the ones in a replay, or on a map, in order }
  // add: { map, replay, t, text, run: { time, date, track } } · remove: an id
  do({ add, remove, replay, map } = {}) {
    let error = null;
    if (add) error = this.#add(add);
    else if (typeof remove === "string") this.settings.set({ moments: this.items.filter((m) => m.id !== remove) });
    if (error) return { error };
    const its = replay ? this.items.filter((m) => m.replay === replay) : this.on(String(map || add?.map || ""));
    return { moments: its.sort((a, b) => a.t - b.t) };
  }
  #add({ map, replay, t, text, run }) {
    map = String(map || "").toLowerCase();
    text = String(text || "").replace(/\s+/g, " ").trim().slice(0, TEXT);
    if (!MAP.test(map) || !REPLAY.test(replay) || !Number.isFinite(t)) return "a note can't go on this replay";
    if (!text) return "write something first";
    if (this.items.length >= MOST) return `there are ${MOST} notes already: remove some first`;
    let n = this.now();
    while (this.items.some((m) => m.id === n.toString(36))) n++;
    const its = run && Number.isFinite(run.time) ? { time: run.time, date: Number.isFinite(run.date) ? run.date : null, track: /^(?:main|[sb]\d{1,2})$/.test(run.track) ? run.track : "main" } : null;
    this.settings.set({ moments: [...this.items, { id: n.toString(36), map, replay, t: Math.round(t * 1000) / 1000, text, at: this.now(), run: its }] });
    return null;
  }
  on(map) {
    return this.items.filter((m) => m.map === map).map((m) => ({ ...m, href: linkTo(m) }));
  }
}
