// What the app's own pages (src/links.js OWN_PAGES) have in common: making elements, times as text, asking the app, the
// picture to share, and opening a run of mine in 3d.
import { clock } from "/__app/clock.js";
import { race } from "/__app/viewer.js";

export { clock };

export const $ = (id) => document.getElementById(id);
export const el = (tag, className = "", ...kids) => {
  const n = document.createElement(tag);
  if (className) n.className = className;
  n.append(...kids.filter((k) => k != null && k !== false && k !== ""));
  return n;
};
export const button = (className, text, does) => {
  const b = el("button", className, text);
  b.type = "button";
  b.addEventListener("click", does);
  return b;
};
export const link = (className, text, href, title = "") => Object.assign(el("a", className, text), { href, title });
export const mapLink = (map) => link("lib-map", map, `/surf/map/${encodeURIComponent(map.toLowerCase())}`, `${map}: its page`);
export const ksfMapPath = (map) => `/surf?ksf-map=${encodeURIComponent(map.toLowerCase())}`; // (src/ksf-map-page.js)
export const ksfLink = (map) => link("lib-map", map, ksfMapPath(map), `${map} on ksf`);
export const chip = (text, more = "", title = "") => Object.assign(el("span", `surf-chip ${more}`.trim(), text), { title });
export const signed = (v) => `${v > 0 ? "+" : v < 0 ? "−" : "±"}${Math.abs(v).toFixed(3)}`;
export const fmt = (n) => Number(n).toLocaleString("en-US");
export const many = (n, one, more = `${one}s`) => `${fmt(n)} ${n === 1 ? one : more}`;
export const day = (d, hour = true) => (d ? new Date(d).toLocaleString("en-US", { month: "short", day: "numeric", ...(new Date(d).getFullYear() !== new Date().getFullYear() && { year: "numeric" }), ...(hour && { hour: "numeric", minute: "2-digit" }) }).toLowerCase() : "");
export const trackName = (t) => (t === "main" ? "" : `${t[0] === "s" ? "stage" : "bonus"} ${t.slice(1)}`);
export const none = () => null;
export const stored = (k) => {
  try {
    return localStorage.getItem(k);
  } catch {
    return null;
  }
};
// (the header: these pages ask once, so they'd rather wait for a new answer than get an old one, src/main.js myStats)
export const ask = async (path, what) => {
  // (what went wrong, in words: the browser's own mean nothing to anybody)
  const fail = (text) => () => { throw new Error(text); };
  const r = await fetch(path, { headers: { "x-app-page": "1" }, ...(what && { method: "POST", body: JSON.stringify(what) }) }).catch(fail("no answer")), d = await r.json().catch(fail("the answer couldn't be read"));
  if (d?.error) throw new Error(d.error);
  return d;
};
// a row of [buttons], one of them on
export function choices(box, options, on, does) {
  box.replaceChildren(...options.map(([k, name]) => {
    const b = button("more", `[${name}]`, () => {
      for (const x of box.children) x.setAttribute("aria-pressed", String(x === b));
      does(k);
    });
    b.setAttribute("aria-pressed", String(k === on));
    return b;
  }));
}

// a long list, a part at a time: draws the first `most` of all with row(x, i), and `more` ("[show 12 more]") has the rest.
// also: how many come with a press (as many as there are, when it isn't said)
export function part(box, more, all, row, most, also = Infinity) {
  let shown = 0;
  const go = (n) => {
    const next = all.slice(shown, shown + n).map((x, i) => row(x, shown + i)), first = shown;
    shown += next.length;
    box.append(...next);
    more.hidden = shown >= all.length;
    more.textContent = `[show ${fmt(Math.min(also, all.length - shown))} more]`;
    // (the button can be gone now: the keyboard goes on at the first new one)
    if (first && more.hidden) box.children[first]?.querySelector("a, button")?.focus({ preventScroll: true });
  };
  box.replaceChildren();
  more.onclick = () => go(also);
  go(most);
}

// "add to a list": my own lists of maps (src/lists.js), and a new one
// (every row of a list has one: they ask together)
let listed = null;
const lists = () => (listed ??= ask("/__app/lists").then((d) => d.lists, () => []).finally(() => setTimeout(() => (listed = null), 1000)));
export function toList(map, tell = none) {
  const box = el("select", "app-to-list"), first = new Option("+ list", "");
  box.setAttribute("aria-label", `add ${map} to one of your lists`);
  box.title = "add it to one of your lists";
  box.append(first);
  // (which there are is asked when it's opened)
  const fill = async () => {
    const all = await lists();
    if (box.value) return;
    box.replaceChildren(first, ...all.map((l) => new Option(l.name, l.id)), new Option("a new list…", "new"));
  };
  box.addEventListener("focus", fill);
  box.addEventListener("pointerenter", fill);
  box.addEventListener("change", async () => {
    const id = box.value, { text } = box.selectedOptions[0];
    if (id === "new") return location.assign(`/surf?map-lists&add=${encodeURIComponent(map)}`);
    if (!id) return;
    try {
      const d = await ask("/__app/lists", { id, add: map });
      first.textContent = d.already ? `on “${text}” already` : `added to “${text}”`;
      tell(first.textContent);
    } catch (err) {
      tell(err.message);
    }
    box.value = "";
  });
  fill();
  return box;
}

// opens the first of these runs of mine in 3d. ghosts: { hash, time, label }, beside the other runs · more: "&a=…&b=…", "&t=…"
export async function watch(ids, tell, { ghosts = [], more = "" } = {}) {
  tell("opening…");
  try {
    const { runs: files } = await ask("/__app/replays", { open: ids });
    const [first, ...others] = files.filter((f, i) => files.findIndex((x) => x.hash === f.hash) === i);
    if (!first) throw new Error("it isn't in the folder any more");
    race(first, [...others.map((f) => ({ hash: f.hash, time: f.time, label: `${f.mine ? "" : `${f.player} `}${clock(f.time)}` })), ...ghosts.filter((g) => g?.hash && g.hash !== first.hash)], more);
  } catch (err) {
    tell(`couldn't open it :( ${err.message}`);
  }
}

// ── pictures to share ──
export const INK = { back: "#1b1a1b", text: "#ece5e1", muted: "#a89a95", faint: "#8b7f7b", pink: "#e889d8" };
// → { c: a canvas, g, text(t, x, y, size, colour, weight, align), fit(t, size, width, weight): the text, cut to a width }
export function board(W, H) {
  const c = Object.assign(document.createElement("canvas"), { width: W, height: H }), g = c.getContext("2d");
  const font = (weight, size) => (g.font = `${weight} ${size}px "JetBrains Mono", monospace`);
  g.fillStyle = INK.back;
  g.fillRect(0, 0, W, H);
  g.fillStyle = INK.pink;
  g.fillRect(0, 0, W, 8);
  return {
    c, g,
    text(t, x, y, size, colour, weight = 700, align = "left") {
      font(weight, size);
      g.fillStyle = colour;
      g.textAlign = align;
      g.fillText(t, x, y);
    },
    fit(t, size, width, weight = 700) {
      font(weight, size);
      while (t.length > 1 && g.measureText(t).width > width) t = `${t.slice(0, -2)}…`;
      return t;
    },
  };
}
// [[number, what it is]] in a row of their own. A number that's too wide makes all of them a bit smaller, and what's in
// brackets goes under the rest when it doesn't fit next to it: "points (momentum v1)"
export function numbersOn({ g, text, fit }, all, y, W) {
  const each = (W - 120) / all.length, wide = (t, size, weight) => ((g.font = `${weight} ${size}px "JetBrains Mono", monospace`), g.measureText(t).width);
  const big = Math.max(30, Math.min(44, Math.floor((44 * (each - 28)) / Math.max(...all.map(([n]) => wide(n, 44, 800))))));
  all.forEach(([n, what], i) => {
    text(fit(n, big, each - 16, 800), 60 + i * each, y, big, INK.pink, 800);
    (wide(what, 19, 500) > each - 16 ? what.split(/ (?=\()/) : [what]).forEach((t, k) => text(fit(t, 19, each - 16, 500), 60 + i * each, y + 32 + k * 23, 19, INK.muted, 500));
  });
}
// a press on one of those numbers in the picture: which(what it is) says which one
export function pressOn(c, all, y, which, does) {
  const each = (c.width - 120) / all.length, at = all.findIndex(([, what]) => which(what));
  if (at < 0) return;
  const on = (ev) => {
    const { left, top, width } = c.getBoundingClientRect(), k = c.width / width, px = (ev.clientX - left) * k, py = (ev.clientY - top) * k;
    return py > y - 58 && py < y + 52 && px >= 50 + at * each && px < 50 + (at + 1) * each;
  };
  c.addEventListener("mousemove", (ev) => (c.style.cursor = on(ev) ? "pointer" : ""));
  c.addEventListener("click", (ev) => on(ev) && does());
}
// the picture with its two buttons
export function sharing(c, name, about) {
  const note = el("span", "lib-say"), blob = new Promise((r) => c.toBlob(r, "image/png"));
  note.setAttribute("role", "status");
  c.className = "ton-picture";
  c.setAttribute("role", "img");
  c.setAttribute("aria-label", about);
  return [c, el("div", "lib-actions",
    button("mm-vs-go", "copy picture", async () => {
      note.textContent = await navigator.clipboard.write([new ClipboardItem({ "image/png": await blob })]).then(() => "copied: paste it anywhere", () => "couldn't copy it, save it instead");
    }),
    button("mm-vs-go", "save picture", async () => {
      const a = Object.assign(document.createElement("a"), { href: URL.createObjectURL(await blob), download: name });
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 60000);
    }), note)];
}
