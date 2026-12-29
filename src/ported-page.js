// Under the box of "port to momentum" (port.html): every map I ported, and which of them have a newer version, with a button
// that gets it (src/ported.js).
import { $, ask, button, chip, day, el, ksfMapPath, link, many, none, part } from "/__app/kit.js";
import { toKsf } from "/port/map-names.js";

const SHOWN = 12, FIND = 9; // at first · how many there are before there's a box to find one

export async function ported() {
  const form = $("search"), url = $("url"), go = $("submit"), note = $("ported-note"), list = $("ported-list"), more = $("ported-more"), again = $("ported-again"), q = $("ported-q");
  let now = null;
  // (one at a time: another would stop the map that's being made)
  const wait = () => {
    for (const b of list.querySelectorAll(".mm-vs-go")) b.disabled = go.disabled;
  };
  new MutationObserver(wait).observe(go, { attributes: true, attributeFilter: ["disabled"] });
  const update = async (x) => {
    await ask("/__app/ported", { update: x.map }).catch(none);
    url.value = x.as || x.map;
    url.dispatchEvent(new Event("input"));
    form.requestSubmit();
    form.scrollIntoView({ block: "center" });
  };
  const copy = (map) => {
    const b = button("more", "[copy command]", async () => {
      b.textContent = await navigator.clipboard.writeText(`map ${map}`).then(() => "copied", () => "couldn't copy it");
      setTimeout(() => (b.textContent = "[copy command]"), 2000);
    });
    b.title = `map ${map}: for the game's console (~)`;
    b.ariaLabel = `copy the console command for ${map}`;
    return b;
  };
  const picture = (map) => {
    const img = Object.assign(el("img"), { alt: "", loading: "lazy" }), box = el("span", "surf-thumb", el("span", "surf-thumb-text", map.replace(/^surf_/, "")), img);
    box.ariaHidden = "true";
    img.onload = () => box.classList.add("loaded");
    img.onerror = () => img.remove();
    img.src = `https://ksf.surf/images/${encodeURIComponent(toKsf(map))}.jpg`;
    return box;
  };
  // x: what's newer about it, or undefined
  const row = ({ map, at, x }) => el("li", "surf-row", picture(map),
    el("div", "surf-mid", link("lib-map", map, ksfMapPath(toKsf(map)), `${map}: its times on ksf`), at && el("span", "lib-date", `ported ${day(at, false)}`), x && chip("newer version", "lib-won"),
      x && el("small", "", `${x.what}.${x.own ? " the zones you have now may be your own, so you're asked before they're replaced." : ""}`)),
    el("div", "lib-do", copy(map), x && Object.assign(button("mm-vs-go", "update", () => update(x)), { ariaLabel: `update ${map}` })));
  const draw = () => {
    const newer = new Map(now.news.map((x) => [x.map, x])), typed = q.value.trim().toLowerCase();
    // (the ones with something to do first, then the last ones ported)
    const all = now.maps.map((m) => ({ ...m, x: newer.get(m.map) })).filter((m) => m.map.includes(typed)).sort((a, b) => !!b.x - !!a.x || (b.at || 0) - (a.at || 0) || a.map.localeCompare(b.map));
    part(list, more, all, row, SHOWN);
    if (typed && !all.length) list.append(el("li", "surf-none", "none of them is called that"));
    wait();
  };
  const show = (d) => {
    now = d;
    $("ported").hidden = false;
    again.hidden = !d.n;
    $("ported-find").hidden = d.n < FIND;
    note.textContent = !d.found ? "momentum mod wasn't found on this computer, so there's nothing to show yet." : !d.n ? "none yet. the maps you port show up here."
      : `you have ${many(d.n, "ported map")}. ${[d.news.length ? `${d.news.length === 1 ? "one has" : `${d.news.length} have`} a newer version` : d.failed ? "" : d.at ? "all of them are up to date" : "they haven't been looked at yet",
        d.failed && `${d.failed === d.n ? (d.n === 1 ? "it" : "they") : d.failed === 1 ? "one of them" : `${d.failed} of them`} couldn't be checked, try again in a bit`].filter(Boolean).join(". ")}${d.at ? ` (${d.failed === d.n ? "last " : ""}checked ${day(d.at)})` : ""}.`;
    draw();
  };
  async function load(what) {
    again.disabled = true;
    if (what) note.textContent = "looking for newer versions…";
    try {
      show(await ask("/__app/ported", what));
    } catch (err) {
      $("ported").hidden = false;
      note.textContent = `couldn't look right now: ${err.message}`;
    }
    again.disabled = false;
  }
  again.addEventListener("click", () => load({ check: true }));
  q.addEventListener("input", () => now && draw());
  addEventListener("app-ported", () => load());
  await load();
}
