// The notifications there were (/surf?notifications), with the ones that were kept back (src/notices.js).
import { $, ask, chip, day, el, link, many, part } from "/__app/kit.js";

const SHOWN = 20, MORE = 60;
const fresh = new Set(); // (when the ones came that were new since this page is open: another one doesn't make them old)
const row = (n) => el("li", `lib-row${fresh.has(n.at) ? " on" : ""}`, el("span", "notice-what", n.open ? link("lib-map", n.title, n.open) : el("b", "", n.title), n.body && el("small", "", n.body.trim().replace(/\s*\n\s*/g, " · "))), n.quiet && chip("kept back", "dim", "it came in quiet hours, or while a game was open"), el("span", "lib-date", day(n.at)));
function draw({ list }) {
  for (const n of list) if (n.isNew) fresh.add(n.at);
  const news = list.filter((n) => fresh.has(n.at)).length;
  $("notices-note").textContent = list.length ? `${news ? `${many(news, "new one")} since you last looked here. ` : ""}the last 200 are kept. which ones you get, and quiet hours, are in the settings` : "nothing yet: every notification you get is kept here, also the ones that came in quiet hours";
  // (as many as there were on the page, when another one comes)
  part($("notices"), $("notices-more"), list, row, Math.max(SHOWN, $("notices").children.length), MORE);
  $("notices-clear").hidden = !list.length;
}
const look = (what) => ask("/__app/notices", what).then(draw, (err) => ($("notices-note").textContent = `couldn't read them :( ${err.message}`));
$("notices-clear").addEventListener("click", () => look({ clear: true }));
addEventListener("app-notices", () => look());
look();
