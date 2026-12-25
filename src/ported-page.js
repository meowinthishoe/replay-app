// Under Surfport's box: the maps I ported that have a newer version, each with a button that gets it (src/ported.js).
import { ask, button, day, el, many, none } from "/__app/kit.js";

const SHOWN = 4; // at first

export async function ported() {
  const form = document.getElementById("search"), url = document.getElementById("url"), go = document.getElementById("submit");
  if (!form || !url || !go) return;
  const box = el("section", "app-ported"), note = el("p", ""), list = el("ul", ""), again = button("quiet", "Check now", () => load({ check: true }));
  box.setAttribute("aria-label", "maps you ported");
  note.setAttribute("role", "status");
  box.hidden = true;
  const all = button("quiet", "", () => draw(now, true));
  let now = null, whole = false;
  box.append(el("div", "", note, again), list, all);
  // (one at a time: another would stop the map that's being made)
  const wait = () => {
    for (const b of list.querySelectorAll("button")) b.disabled = go.disabled;
  };
  new MutationObserver(wait).observe(go, { attributes: true, attributeFilter: ["disabled"] });
  (document.getElementById("result") || form).after(box);
  const update = async (x) => {
    await ask("/__app/ported", { update: x.map }).catch(none);
    url.value = x.as || x.map;
    url.dispatchEvent(new Event("input"));
    form.requestSubmit();
    form.scrollIntoView({ block: "center" });
  };
  const draw = (d, more = whole) => {
    now = d;
    whole = more;
    box.hidden = !d.n;
    all.hidden = whole || d.news.length <= SHOWN;
    all.textContent = `Show all ${d.news.length}`;
    note.textContent = `You have ${many(d.n, "ported map")}. ${d.news.length ? `${d.news.length === 1 ? "One has" : `${d.news.length} have`} a newer version` : d.at ? "All of them are up to date" : "They haven’t been looked at yet"}${d.at ? ` (checked ${day(d.at)})` : ""}.`;
    list.replaceChildren(...(all.hidden ? d.news : d.news.slice(0, SHOWN)).map((x) => el("li", "", el("span", "", el("strong", "", x.map), el("small", "", `${x.what[0].toUpperCase()}${x.what.slice(1)}.${x.own ? " The zones you have now may be your own, so you’re asked before they’re replaced." : ""}`)), Object.assign(button("primary", "Update", () => update(x)), { ariaLabel: `Update ${x.map}` }))));
    wait();
  };
  async function load(what) {
    again.disabled = true;
    if (what) note.textContent = "Looking for newer versions…";
    try {
      draw(await ask("/__app/ported", what));
    } catch (err) {
      note.textContent = `Couldn’t look right now: ${err.message}`;
    }
    again.disabled = false;
  }
  addEventListener("app-ported", () => load());
  await load();
}
