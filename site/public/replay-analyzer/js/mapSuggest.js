import { otherName } from "../../port/map-names.js";
const MOST = 8;
const short = (name) => String(name || "").toLowerCase().replace(/^surf_/, "").trim();
let names = null;
let loading = null;
export function loadNames() {
  if (names) return Promise.resolve(names);
  loading ||= fetch("/api/surf?boards=1").then((r) => r.json()).then((d) => {
    if (!Array.isArray(d?.maps)) throw new Error(d?.error || "no maps");
    return names = d.maps.map((m) => String(m.map || "")).filter(Boolean);
  }).catch(() => {
    loading = null;
    return [];
  });
  return loading;
}
export function typedMap(value) {
  const m = String(value || "").match(/^\s*([a-z0-9][a-z0-9_.-]*?)(_wr|\s.*)?$/i);
  if (!m || /^www\./i.test(m[1]) || /^[a-f0-9]{40}$/i.test(m[1]) || /\.(mtv|mrf|json)$/i.test(m[1])) return null;
  return { name: m[1], rest: m[2] || "" };
}
export function fitting(maps, typed) {
  const key = short(typed);
  if (!key) return [];
  const exact = (n) => short(n) === key || otherName(short(n)) === key;
  const first = (n) => short(n).startsWith(key) || exact(n);
  const starts = maps.filter(first);
  starts.sort((a, b) => exact(b) - exact(a) || short(a).localeCompare(short(b)));
  return [...starts, ...maps.filter((n) => !first(n) && (short(n).includes(key) || otherName(short(n))?.includes(key)))].slice(0, MOST);
}
export function suggestMaps(input, list) {
  let shown = [];
  let active = -1;
  let filling = false;
  const hide = () => {
    list.hidden = true;
    shown = [];
    active = -1;
    input.setAttribute("aria-expanded", "false");
    input.removeAttribute("aria-activedescendant");
  };
  const setActive = (i) => {
    active = i;
    [...list.children].forEach((o, j) => o.setAttribute("aria-selected", String(j === i)));
    input.setAttribute("aria-activedescendant", `${list.id}-${i}`);
  };
  const fill = (map) => {
    input.value = map + (typedMap(input.value)?.rest.trimEnd() || "");
    hide();
    filling = true;
    input.dispatchEvent(new Event("input", { bubbles: true }));
    filling = false;
  };
  const option = (map, i, key) => {
    const o = document.createElement("li");
    o.id = `${list.id}-${i}`;
    o.className = "map-sug-opt";
    o.setAttribute("role", "option");
    const at = map.toLowerCase().indexOf(key, /^surf_/i.test(map) ? 5 : 0);
    if (at < 0) o.textContent = map;
    else {
      const b = document.createElement("b");
      b.textContent = map.slice(at, at + key.length);
      o.append(map.slice(0, at), b, map.slice(at + key.length));
    }
    o.addEventListener("mousedown", (e) => {
      e.preventDefault();
      if (e.button === 0) fill(map);
    });
    return o;
  };
  const show = async () => {
    if (!typedMap(input.value)) return hide();
    const maps = await loadNames();
    const typed = typedMap(input.value);
    if (!typed || document.activeElement !== input) return hide();
    const fits = fitting(maps, typed.name);
    if (!fits.length) return hide();
    shown = fits;
    list.replaceChildren(...fits.map((map, i) => option(map, i, short(typed.name))));
    list.hidden = false;
    input.setAttribute("aria-expanded", "true");
    setActive(0);
  };
  input.addEventListener("focus", () => {
    loadNames();
    show();
  });
  input.addEventListener("input", () => {
    if (!filling) show();
  });
  input.addEventListener("blur", hide);
  input.addEventListener("keydown", (e) => {
    if (e.isComposing) return;
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      if (!shown.length) return void show();
      e.preventDefault();
      setActive((active + (e.key === "ArrowDown" ? 1 : -1) + shown.length) % shown.length);
    } else if (!shown.length) {
      return;
    } else if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      hide();
    } else if (e.key === "Enter" || e.key === "Tab" && !e.shiftKey) {
      fill(shown[active]);
    }
  });
}
