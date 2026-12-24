// My own lists of maps ("to learn", "with friends"), kept in the settings. Tonight can pick from one, and the ksf server
// notifications can go by them (src/alerts.js).
import { toKsf, toMomentum } from "../site/public/port/map-names.js";

export const LISTS = 20, MAPS = 200;
const MAP = /^[\w.-]{1,64}$/, NAME = 40;
const low = (v) => String(v ?? "").trim().toLowerCase();
export const mapName = (typed) => {
  const t = low(typed).replace(/\s+/g, "_");
  const full = !t || t.startsWith("surf_") ? t : `surf_${t}`;
  return MAP.test(full) ? full : null;
};
// (a map can be called something else on ksf: surf_mesa is its surf_mesa_fixed)
export const namesOf = (map) => [...new Set([map, toKsf(map), toMomentum(map)].filter(Boolean).map(low))];
const sameMap = (a, b) => a === b || namesOf(a).some((n) => namesOf(b).includes(n));

export class Lists {
  constructor({ settings, now = Date.now }) {
    Object.assign(this, { settings, now });
  }
  get all() {
    return this.settings.get("lists") || [];
  }
  #save(lists) {
    this.settings.set({ lists });
  }
  #change(id, how) {
    const list = this.all.find((l) => l.id === id);
    if (!list) return { error: "that list isn't there any more" };
    this.#save(this.all.map((l) => (l === list ? { ...l, ...how } : l)));
    return { id };
  }
  // what to do, if anything → { lists, …: what came of it }
  // create: { name, game, maps } · remove: id · id with name, game or alert: changes it · id with add or drop: maps
  do({ create, remove, id, name, game, alert, add, drop } = {}) {
    let said = {};
    if (create) said = this.#create(create);
    else if (typeof remove === "string") this.#save(this.all.filter((l) => l.id !== remove));
    else if (typeof id === "string") {
      const list = this.all.find((l) => l.id === id);
      if (add != null) said = this.#add(list, [].concat(add));
      else if (drop != null) said = this.#change(id, { maps: (list?.maps || []).filter((m) => m !== drop) });
      else if (typeof name === "string") said = name.trim() ? this.#change(id, { name: name.trim().slice(0, NAME) }) : {};
      else if (game === "ksf" || game === "momentum") said = this.#change(id, { game });
      else if (typeof alert === "boolean") said = this.#change(id, { alert });
    }
    return { ...said, lists: this.all };
  }
  #create({ name, game, maps = [] }) {
    const its = String(name || "").trim().slice(0, NAME);
    if (!its) return { error: "give it a name first" };
    if (this.all.length >= LISTS) return { error: `there are ${LISTS} lists already: remove one first` };
    const old = this.all.find((l) => low(l.name) === low(its));
    if (old && !maps.length) return { error: `there's a list called “${old.name}” already` };
    let n = this.now();
    while (this.all.some((l) => l.id === n.toString(36))) n++;
    // (a plan saved a second time: a list of its own)
    let as = its;
    for (let i = 2; this.all.some((l) => low(l.name) === low(as)); i++) as = `${its.slice(0, NAME - 4)} ${i}`;
    const list = { id: n.toString(36), name: as, game: game === "ksf" ? "ksf" : "momentum", alert: false, maps: [...new Set(maps.map(mapName).filter(Boolean))].slice(0, MAPS) };
    this.#save([...this.all, list]);
    return { id: list.id, name: as };
  }
  #add(list, typed) {
    if (!list) return { error: "that list isn't there any more" };
    const maps = typed.map(mapName);
    if (maps.some((m) => !m)) return { error: "that isn't a map's name" };
    const fresh = [...new Set(maps)].filter((m) => !list.maps.some((x) => sameMap(x, m)));
    if (!fresh.length) return { id: list.id, already: true, name: list.name };
    if (list.maps.length + fresh.length > MAPS) return { error: `there's room for ${MAPS} maps on a list` };
    return { ...this.#change(list.id, { maps: [...list.maps, ...fresh] }), name: list.name };
  }
  // the maps to tell about when a ksf server plays them → Map: name there → the list it's on
  get alerts() {
    return new Map(this.all.filter((l) => l.alert).flatMap((l) => l.maps.flatMap((m) => namesOf(m).map((n) => [n, l.name]))));
  }
}
