// My own lists of maps (/surf?map-lists), kept by src/lists.js. &add=<map>: a new one starts with that map.
import { $, ask, button, choices, el, link, many, mapLink } from "/__app/kit.js";

const say = (what) => ask("/__app/lists", what);
let lists = [], watch = [];
const waiting = new URLSearchParams(location.search).get("add");
let first = /^[\w.-]{1,64}$/.test(waiting || "") ? waiting.toLowerCase() : null;

function one(l) {
  const box = el("section", "map-list"), said = el("span", "lib-say");
  box.dataset.id = l.id;
  said.setAttribute("role", "status");
  const change = async (what, then = "") => {
    try {
      const d = await say({ id: l.id, ...what });
      ({ lists, watch } = d);
      draw(l.id, d.already ? "it's on there already" : then);
    } catch (err) {
      said.textContent = err.message;
    }
  };
  const name = Object.assign(el("input", "mm-vs-input map-list-name"), { type: "text", value: l.name, maxLength: 40, spellcheck: false });
  name.setAttribute("aria-label", "the list's name");
  name.addEventListener("change", () => (name.value.trim() ? change({ name: name.value }) : (name.value = l.name)));
  const game = el("div", "surf-sort"), tell = Object.assign(el("input"), { type: "checkbox", checked: l.alert });
  game.setAttribute("role", "group");
  game.setAttribute("aria-label", "which game it's for");
  choices(game, [["momentum", "momentum mod"], ["ksf", "ksf"]], l.game, (k) => change({ game: k }));
  tell.addEventListener("change", () => change({ alert: tell.checked }));
  const records = Object.assign(el("input"), { type: "checkbox", checked: !!l.records });
  records.addEventListener("change", () => change({ records: records.checked }));
  const add = Object.assign(el("input", "mm-vs-input"), { type: "text", maxLength: 64, spellcheck: false, placeholder: "add a map: surf_…" }), form = el("form", "map-list-add", add, Object.assign(el("button", "mm-vs-go", "add"), { type: "submit" }), said);
  add.setAttribute("aria-label", `add a map to ${l.name}`);
  form.autocomplete = "off";
  form.addEventListener("submit", (ev) => {
    ev.preventDefault();
    if (add.value.trim()) change({ add: add.value.trim().split(/[\s,]+/).filter(Boolean) });
  });
  let sure = false;
  const gone = button("more", "[remove the list]", async () => {
    // (asked once more when there's something on it)
    if (l.maps.length && !sure) return (sure = true), void (gone.textContent = `[really? ${many(l.maps.length, "map")} on it]`);
    ({ lists } = await say({ remove: l.id }));
    draw();
  });
  box.append(el("div", "map-list-head", name, game, gone), form,
    el("ul", "lib-list", ...l.maps.map((m) => el("li", "lib-row", l.game === "ksf" ? link("lib-map", m, `/surf/ksf-maps?q=${encodeURIComponent(m)}`, `${m} on ksf`) : mapLink(m), el("span", "lib-do", Object.assign(button("more", "[remove]", () => change({ drop: m })), { ariaLabel: `take ${m} off ${l.name}` }))))),
    l.maps.length ? "" : el("p", "surf-all-note", "no maps on it yet"),
    el("label", "map-list-tell", tell, "tell me when a ksf server plays one of these"),
    el("label", "map-list-tell", records, `tell me when somebody sets a new record on one of these, on ${l.game === "ksf" ? "ksf" : "momentum mod"}`));
  return box;
}
// the maps I watch for new records, one by one
function drawWatch() {
  $("watch-note").textContent = watch.length ? "you're told when somebody sets a new record on one of these, on momentum mod or ksf. it looks every half hour while the app is running" : "want to know when somebody sets a new record? add a map here or on its own page, or tick it on a list above";
  $("watch").replaceChildren(...watch.map((m) => el("li", "lib-row", mapLink(m), el("span", "lib-do", Object.assign(button("more", "[stop]", () => watched({ watch: m, on: false })), { ariaLabel: `stop watching ${m}` })))));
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
function draw(id = null, said = "") {
  $("lists-note").textContent = first ? `${first} goes on the new list: give it a name` : lists.length ? "tonight can pick from these. a map's page, the points plan and places at risk have “+ list” to add to one" : "lists of maps you keep yourself, like “to learn” or “with friends”. tonight can pick from them, and you can be told when a ksf server plays one";
  $("lists").replaceChildren(...lists.map(one));
  if (!id) return;
  const box = $("lists").querySelector(`[data-id="${id}"]`);
  box?.querySelector(".map-list-add input")?.focus();
  if (box && said) box.querySelector(".map-list-add .lib-say").textContent = said;
}
$("lists-new").addEventListener("submit", async (ev) => {
  ev.preventDefault();
  const name = $("lists-name").value.trim();
  if (!name) return $("lists-name").focus();
  try {
    const d = await say({ create: { name, maps: first ? [first] : [] } });
    ({ lists } = d);
    first = null;
    history.replaceState(history.state, "", "/surf?map-lists");
    $("lists-name").value = "";
    draw(d.id);
  } catch (err) {
    $("lists-note").textContent = err.message;
  }
});
({ lists, watch } = await say().catch(() => ({ lists: [], watch: [] })));
draw();
drawWatch();
if (first) $("lists-name").focus();
