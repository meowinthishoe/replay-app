// The notifications there were (/surf?notifications), with the ones that were kept back (src/notices.js).
import { $, ask, chip, day, el, link, many } from "/__app/kit.js";

function draw({ list }) {
  const fresh = list.filter((n) => n.isNew).length;
  $("notices-note").textContent = list.length ? `${fresh ? `${many(fresh, "new one")} since you last looked here. ` : ""}the last 200 are kept. which ones you get, and quiet hours, are in the settings` : "nothing yet: every notification you get is kept here, also the ones that came in quiet hours";
  $("notices").replaceChildren(...list.map((n) => el("li", `lib-row notice${n.isNew ? " on" : ""}`, el("span", "notice-what", n.open ? link("lib-map", n.title, n.open) : el("b", "", n.title), n.body && el("small", "", n.body)), n.quiet && chip("kept back", "dim", "it came in quiet hours, or while a game was open"), el("span", "lib-date", day(n.at)))));
  $("notices-clear").hidden = !list.length;
}
const look = (what) => ask("/__app/notices", what).then(draw, (err) => ($("notices-note").textContent = `couldn't read them :( ${err.message}`));
$("notices-clear").addEventListener("click", () => look({ clear: true }));
addEventListener("app-notices", () => look());
look();
