// On tonight's page: a random map (src/day.js), and a warm-up to start with (src/warmup.js).
import { randomMap } from "/__app/day.js";
import { $, ask, button, clock, el, link, many, mapLink, stored, toList } from "/__app/kit.js";
import { ksfRecords } from "/__app/pbs.js";
import { toKsf, toMomentum } from "/port/map-names.js";

const KEY = "app-random", ksfLink = (map) => link("lib-map", map, `/surf/ksf-maps?q=${encodeURIComponent(map)}`, `${map} on ksf`);
const known = { game: ["momentum", "ksf"], which: ["any", "new", "done"], tier: ["", "1", "2", "3", "4", "5", "6", "7", "8"] };
let maps = {}, last = null;
const read = async (game) => (maps[game] ??= game === "ksf" ? ((await ksfRecords())?.maps || []).map((m) => ({ map: m.map, tier: m.tier, done: !!m.time, about: m.linear ? "linear" : "staged" }))
  : (await ask("/api/surf?maps=1")).maps.filter((m) => m.ranked).map((m) => ({ map: m.map, tier: m.tier, done: m.done, about: m.stages ? many(m.stages, "stage") : "linear" })));

// lists: my own lists of maps
export function random(lists) {
  let kept = {};
  try {
    kept = JSON.parse(stored(KEY)) || {};
  } catch {}
  const pick = { game: "momentum", which: "new", tier: "", ...Object.fromEntries(Object.entries(kept).filter(([k, v]) => known[k]?.includes(v))), list: "" };
  const box = (name, options, k) => {
    const s = el("select", "mm-vs-input ton-select");
    s.setAttribute("aria-label", name);
    s.append(...options.map(([v, t]) => new Option(t, v)));
    s.value = pick[k];
    s.addEventListener("change", () => {
      pick[k] = s.value;
      const { list, ...keep } = pick;
      try {
        localStorage.setItem(KEY, JSON.stringify(keep));
      } catch {}
    });
    return s;
  };
  const out = el("p", "ton-random"), go = button("mm-vs-go", "pick one", async () => {
    go.disabled = true;
    const own = lists.find((l) => l.id === pick.list);
    try {
      const all = await read(pick.game);
      if (!all.length) (delete maps[pick.game], out.replaceChildren(el("span", "lib-say", `couldn't read ${pick.game === "ksf" ? "ksf's" : "momentum mod's"} maps right now, try again in a bit`)));
      else {
        const { map, of } = randomMap(all, { tier: pick.tier ? Number(pick.tier) : null, which: pick.which, only: own && new Set(own.maps.flatMap((m) => [m, toKsf(m), toMomentum(m)].filter(Boolean).map((x) => x.toLowerCase()))), last });
        last = map?.map || last;
        out.replaceChildren(...(map ? [pick.game === "ksf" ? ksfLink(map.map) : mapLink(map.map), el("span", "lib-date", `t${map.tier} · ${map.about} · ${map.done ? "you've finished it" : "not finished yet"} · one of ${many(of, "map")}`), toList(map.map.toLowerCase())] : [el("span", "lib-say", "no map is all of that: change something above")]));
        go.textContent = "another one";
      }
    } catch (err) {
      out.replaceChildren(el("span", "lib-say", `couldn't pick one right now :( ${err.message}`));
    }
    go.disabled = false;
  });
  out.setAttribute("role", "status");
  $("random").replaceChildren(el("div", "lib-filters", box("game", [["momentum", "momentum mod"], ["ksf", "ksf"]], "game"), box("which maps", [["new", "not finished yet"], ["done", "finished before"], ["any", "any map"]], "which"),
    box("tier", known.tier.map((t) => [t, t ? `tier ${t}` : "every tier"]), "tier"), lists.length > 0 && box("from a list", [["", "every map there"], ...lists.map((l) => [l.id, `from “${l.name}”`])], "list"), go), out);
}

let turn = 0, shown = "";
// again: "another one" was pressed
export async function warmup(again = false) {
  const say = (...kids) => el("p", "surf-all-note", ...kids), more = (text) => button("more", text, async (ev) => {
    ev.target.disabled = true;
    await warmup(true);
    $("warmup").querySelector(".more")?.focus({ preventScroll: true });
  });
  try {
    const d = await ask("/__app/warmup", { turn: again ? turn + 1 : turn }), n = d.maps.length + d.stages.length, now = JSON.stringify([d.maps, d.stages]), same = again && now === shown;
    if (again) turn++;
    shown = now;
    $("warmup").replaceChildren(say(n ? `about ${Math.max(1, Math.round(d.secs / 60))} min: maps you know well${d.stages.length ? ", then stages from your practice list, a few times each" : ". put stages on your practice list (get faster) and they come after these"}` : "nothing to warm up with yet: it needs a map you've finished three times with a replay saved, or something on your practice list", " ", n > 0 && more(same ? "[that's the only one for now]" : "[another one]")),
      el("ol", "lib-list", ...d.maps.map((m) => el("li", "lib-row", mapLink(m.map), el("span", "lib-date", `you usually get ${clock(m.usual)}, your best is ${clock(m.best)}`))),
        ...d.stages.map((x) => el("li", "lib-row", mapLink(x.map), el("span", "", x.label), el("span", "lib-date", `under ${clock(x.goal)}`)))));
  } catch (err) {
    $("warmup").replaceChildren(say(`couldn't make one right now :( ${err.message}`, more("[try again]")));
  }
}
