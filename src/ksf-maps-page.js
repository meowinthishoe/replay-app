// "Port to momentum", for the ksf maps Momentum Mod doesn't have: on the site's own list of ksf's maps (/surf/ksf-maps) and next
// to ksf's servers (servers-page.js). Surfport starts by itself with a map in its address, and what's done goes into the game
// (page.cjs). Also here: the group times' box, for a map where nothing says where ksf's g6 ends.
import { ask, chip, ksfMapPath, link } from "/__app/kit.js";
import { toMomentum } from "/port/map-names.js";

export const PORT = "port to momentum";
export const portPath = (map) => `/port?map=${encodeURIComponent(map.toLowerCase())}`;
export const portLink = (map) => Object.assign(link("surf-chip app-port", PORT, portPath(map), `makes ${map} for momentum mod and puts it into the game`), { ariaLabel: `port ${map} to momentum` });

// Momentum's maps: the name in small letters → its name. null: the list can't be read right now
let there = null;
export const momentumMaps = () => (there ??= ask("/api/surf?maps=1").then((d) => {
  if (!d.maps?.length) throw new Error("no maps");
  return new Map(d.maps.map((m) => [m.map.toLowerCase(), m.map]));
}).catch(() => (there = null)));
// a ksf map there, under the name it has there, or null
export const nameThere = (on, map) => on.get(toMomentum(map)) || on.get(map.toLowerCase()) || null;
// → which maps can be ported: a function (map) => yes or no, or null
export const portable = () => momentumMaps().then((on) => on && ((map) => /^surf_[\w-]{1,75}$/i.test(map) && !nameThere(on, map)));

// the maps on that list open here (ksf-map-page.js), not on ksf.surf in the browser
function here(section) {
  for (const a of section.querySelectorAll('a[href^="https://ksf.surf/maps/"]')) {
    const map = decodeURIComponent(a.pathname.split("/")[2]);
    a.href = ksfMapPath(map);
    a.removeAttribute("target");
    a.title = `${map}: its times on ksf`;
  }
}
// (a row there is a link, so what's in it can't be one too: like the site's own "▶ wr" in it)
function rows(section, can) {
  for (const li of section.querySelectorAll(":is(.mb-list, .mb-picked) > .surf-item:not([data-port])")) {
    const name = li.querySelector(".surf-map"), map = name?.textContent;
    li.dataset.port = "";
    if (!map || !can(map)) continue;
    const go = (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      location.assign(portPath(map));
    };
    const b = chip(PORT, "app-port", `makes ${map} for momentum mod and puts it into the game`);
    b.tabIndex = 0;
    b.setAttribute("role", "link");
    b.setAttribute("aria-label", `port ${map} to momentum`);
    b.addEventListener("click", go);
    b.addEventListener("keydown", (ev) => ev.key === "Enter" && go(ev));
    li.querySelector(".surf-mid").append(b);
  }
}
// ksf doesn't say where g6 ends, and it's guessed from Momentum's times: without them there was only a dash
function sixth(box) {
  const table = box.querySelector(".gt"), at = table ? [...table.rows[0].cells].findIndex((c) => c.textContent === "ksf") : -1;
  if (at < 0) return;
  const cell = (name) => [...table.rows].find((r) => r.cells[0].textContent === name)?.cells[at], five = cell("g5")?.querySelector(".gt-time")?.textContent, none = cell("g6")?.querySelector(".gt-none"), note = box.querySelector(".gt-note");
  if (!five || !none) return;
  none.className = "gt-time";
  none.textContent = `over ${five.replace("≈", "")}`;
  cell("g6").title = "slower than g5. ksf doesn't say where g6 ends, and too few have finished this map on momentum mod to guess it from";
  if (note) note.textContent = note.textContent.replace("(g6 is a rough guess from momentum mod)", "(where g6 ends is only known from momentum mod's times, and there are too few)");
}

export function ksfMaps() {
  const section = document.getElementById("surf-ksf-maps");
  if (!section) return false;
  const look = async () => {
    here(section);
    if (!section.querySelector(".surf-item:not([data-port])")) return;
    const can = await portable();
    if (can) rows(section, can);
  };
  new MutationObserver(look).observe(section, { childList: true, subtree: true });
  look();
  new MutationObserver((all) => {
    for (const box of all.flatMap((m) => [...m.addedNodes])) {
      if (!box.classList?.contains("mm-times")) continue;
      new MutationObserver(() => sixth(box)).observe(box, { childList: true });
      sixth(box);
    }
  }).observe(document.body, { childList: true });
  return true;
}
