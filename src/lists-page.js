// My own lists of maps (/surf?map-lists), kept by src/lists.js. &add=<map>: a new one starts with that map.
import { $, ask, button, choices, el, link, many, mapLink } from "/__app/kit.js";

const say = (what) => ask("/__app/lists", what);
let lists = [], watch = [];
const waiting = new URLSearchParams(location.search).get("add");
let first = /^[\w.-]{1,64}$/.test(waiting || "") ? waiting.toLowerCase() : null;

const SHOWN = 12;
const whole = new Set(); // the lists shown with all their maps
// maps next to each other, each with a button that takes it off. key: what's remembered as shown whole
function mapsOf(maps, key, its, off, what) {
  const list = el("ul", "lib-list map-chips"), few = whole.has(key) || maps.length <= SHOWN + 4 ? maps : maps.slice(0, SHOWN);
  list.append(...few.map((m) => el("li", "lib-row", its(m), Object.assign(button("more map-off", "×", () => off(m)), { ariaLabel: `${what} ${m}`, title: what }))));
  const more = few.length < maps.length && button("more", `[all ${maps.length}]`, () => {
    whole.add(key);
    const all = mapsOf(maps, key, its, off, what);
    more.remove();
    list.replaceWith(...all);
    all[0].children[SHOWN]?.querySelector("a")?.focus({ preventScroll: true });
  });
  return [list, more].filter(Boolean);
}
function one(l) {
  const box = el("section", "map-list"), said = el("span", "lib-say");
  box.dataset.id = l.id;
  box.setAttribute("aria-label", l.name);
  said.setAttribute("role", "status");
  // (only this list is drawn again, so what's typed on another one stays. at: where the keyboard goes on)
  const change = async (what, at, tell = () => "") => {
    try {
      const d = await say({ id: l.id, ...what });
      ({ lists, watch } = d);
      const now = lists.find((x) => x.id === l.id);
      if (!now) return draw();
      const next = one(now);
      box.replaceWith(next);
      next.querySelector(".map-list-add .lib-say").textContent = tell(d, now);
      (next.querySelector(at) || next.querySelector(".map-list-add input")).focus({ preventScroll: true });
    } catch (err) {
      said.textContent = err.message;
    }
  };
  // (these change nothing else on the list: it isn't drawn again)
  const quietly = async (what, undo) => {
    said.textContent = "";
    try {
      const d = await say({ id: l.id, ...what });
      ({ lists, watch } = d);
      l = lists.find((x) => x.id === l.id) || l;
    } catch (err) {
      undo();
      said.textContent = err.message;
    }
  };
  const name = Object.assign(el("input", "mm-vs-input map-list-name"), { type: "text", value: l.name, maxLength: 40, spellcheck: false });
  name.setAttribute("aria-label", "the list's name");
  name.addEventListener("change", async () => {
    if (name.value.trim() && name.value.trim() !== l.name) await quietly({ name: name.value }, () => {});
    name.value = l.name;
  });
  const game = el("div", "surf-sort");
  game.setAttribute("role", "group");
  game.setAttribute("aria-label", "which game it's for");
  choices(game, [["momentum", "momentum mod"], ["ksf", "ksf"]], l.game, (k) => k !== l.game && change({ game: k }, ".surf-sort [aria-pressed=true]"));
  const tick = (key, text) => {
    const b = Object.assign(el("input"), { type: "checkbox", checked: !!l[key] });
    b.addEventListener("change", () => quietly({ [key]: b.checked }, () => (b.checked = !b.checked)));
    return el("label", "map-list-tell", b, text);
  };
  const add = Object.assign(el("input", "mm-vs-input"), { type: "text", maxLength: 1000, spellcheck: false, placeholder: "add maps: surf_…" }), form = el("form", "map-list-add", add, Object.assign(el("button", "mm-vs-go", "add"), { type: "submit" }), said);
  add.setAttribute("aria-label", `add a map to ${l.name}, or a few with spaces between them`);
  form.autocomplete = "off";
  form.addEventListener("submit", (ev) => {
    ev.preventDefault();
    const had = l.maps.length, typed = add.value.split(/[\s,]+/).filter(Boolean);
    if (typed.length) change({ add: typed }, ".map-list-add input", (d, now) => (d.already ? `${typed.length > 1 ? "they're" : "it's"} on there already` : `added ${many(now.maps.length - had, "map")}`));
  });
  let sure = false;
  const gone = button("more", "[remove the list]", async () => {
    // (asked once more when there's something on it)
    if (l.maps.length && !sure) return (sure = true), void (gone.textContent = `[really? ${many(l.maps.length, "map")} on it]`);
    try {
      ({ lists, watch } = await say({ remove: l.id }));
      draw();
      $("lists-name").focus({ preventScroll: true });
    } catch (err) {
      said.textContent = err.message;
    }
  });
  gone.addEventListener("blur", () => ((sure = false), (gone.textContent = "[remove the list]")));
  box.append(el("div", "map-list-head", name, game, gone), form,
    ...(l.maps.length ? mapsOf(l.maps, l.id, (m) => (l.game === "ksf" ? link("lib-map", m, `/surf/ksf-maps?q=${encodeURIComponent(m)}`, `${m} on ksf`) : mapLink(m)), (m) => change({ drop: m }, `.map-chips li:nth-child(${Math.min(l.maps.indexOf(m) + 1, l.maps.length - 1)}) .map-off`), "take it off the list:") : [el("p", "surf-all-note", "no maps on it yet")]),
    el("div", "map-list-tells", el("span", "", "tell me when"), tick("alert", "a ksf server plays one of these"), tick("records", `one gets a new record on ${l.game === "ksf" ? "ksf" : "momentum mod"}`)));
  return box;
}
// the maps I watch for new records, one by one
function drawWatch() {
  $("watch-note").textContent = watch.length ? "you're told when somebody sets a new record on one of these, on momentum mod or ksf. it looks every half hour while the app is running" : "want to know when somebody sets a new record? add a map here or on its own page, or tick it on a list";
  $("watch").replaceChildren(...mapsOf(watch, "watch", mapLink, async (m) => {
    const i = watch.indexOf(m);
    if (await watched({ watch: m, on: false })) ($("watch").querySelectorAll(".map-off")[Math.min(i, watch.length - 1)] || $("watch-map")).focus({ preventScroll: true });
  }, "stop watching"));
}
async function watched(what) {
  $("watch-say").textContent = "";
  try {
    ({ lists, watch } = await say(what));
    drawWatch();
    return true;
  } catch (err) {
    $("watch-say").textContent = err.message;
  }
}
$("watch-new").addEventListener("submit", async (ev) => {
  ev.preventDefault();
  const box = $("watch-map");
  if (box.value.trim() && (await watched({ watch: box.value, on: true }))) box.value = "";
  box.focus();
});
function draw(id = null) {
  $("lists-note").textContent = first ? `${first} goes on the new list: give it a name` : lists.length ? "tonight can pick from these. a map's page, the points plan and places at risk have “+ list” to add to one" : "lists of maps you keep yourself, like “to learn” or “with friends”. tonight can pick from them, and you can be told when a ksf server plays one";
  // (in two columns, each list under the shorter one so far. The watched maps are the last)
  const cols = [el("div"), el("div")], tall = [0, 0];
  for (const [box, n] of [...lists.map((l) => [one(l), l.maps.length]), [$("watching"), watch.length]]) {
    const i = tall[1] < tall[0] ? 1 : 0;
    cols[i].append(box);
    tall[i] += 6 + Math.ceil(Math.min(n, SHOWN) / 2);
  }
  $("lists").replaceChildren(...cols.filter((c) => c.children.length));
  const box = id && $("lists").querySelector(`[data-id="${id}"]`);
  box?.querySelector(".map-list-add input")?.focus({ preventScroll: true });
  box?.scrollIntoView({ block: "nearest" });
}
$("lists-new").addEventListener("submit", async (ev) => {
  ev.preventDefault();
  const name = $("lists-name").value.trim();
  if (!name) return $("lists-name").focus();
  try {
    const d = await say({ create: { name, maps: first ? [first] : [] } });
    ({ lists, watch } = d);
    first = null;
    history.replaceState(history.state, "", "/surf?map-lists");
    $("lists-name").value = "";
    draw(d.id);
  } catch (err) {
    $("lists-note").textContent = err.message;
  }
});
async function start() {
  try {
    ({ lists, watch } = await say());
  } catch (err) {
    return void $("lists-note").replaceChildren(`couldn't read your lists :( ${err.message} `, button("more", "[try again]", start));
  }
  draw();
  drawWatch();
  if (first) $("lists-name").focus();
}
await start();
