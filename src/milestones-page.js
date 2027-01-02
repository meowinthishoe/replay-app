// My milestones (/surf?milestones): what I've reached and when, and what's next. Worked out in src/milestones.js from every run
// Momentum Mod has of mine.
import { $, ask, button, el, fmt, many, mapLink, none } from "/__app/kit.js";
import { milestones } from "/__app/milestones.js";
import { SYS, SYS_NAME } from "/__app/pbs.js";

const NEXT = 4;
const month = (at) => new Date(at).toLocaleDateString("en-US", { month: "long", year: "numeric" }).toLowerCase(), on = (at) => new Date(at).toLocaleDateString("en-US", { month: "short", day: "numeric" }).toLowerCase();

function draw(d, mine, every, maps) {
  const { done, next } = milestones({ runs: d.runs, maps: maps?.maps, pbs: every?.momentum?.maps, history: mine?.momentum?.points?.by?.[SYS]?.history });
  if (!done.length) return void ($("miles-note").textContent = "nothing yet: your first finished map is the first one");
  $("miles-note").textContent = [`${many(done.length, "milestone")} so far`, d.all ? "" : "only from the runs the game saved here, as momentum mod's own list couldn't be read right now", "a run “that's a top 100 place now” goes by the place it has today: momentum mod doesn't keep the one it had back then"].filter(Boolean).join(". ");
  $("miles-next").replaceChildren(...(next.length ? [el("h3", "surf-sub", "up next"), el("ul", "lib-list miles-next", ...next.slice(0, NEXT).map((x) => {
    const bar = el("span", "bar", Object.assign(el("i"), { style: `width: ${(100 * x.have) / x.want}%` }));
    return el("li", "lib-row", el("b", "", `${fmt(x.want)} ${x.what}${x.what === "points" ? ` (${SYS_NAME})` : ""}`), bar, el("span", "lib-date", `${fmt(x.have)} now, ${fmt(x.want - x.have)} to go`));
  }))] : []));
  const months = Map.groupBy(done, (x) => month(x.at));
  $("miles").replaceChildren(...[...months].flatMap(([name, list]) => [el("h3", "surf-sub", name), el("ul", "lib-list miles", ...list.map((x) => el("li", "lib-row", el("span", "lib-date miles-day", on(x.at)), el("b", "", x.what), x.map && mapLink(x.map))))]));
}
async function start() {
  // (the tiers, places and points can take longer: drawn again when they're in)
  const more = Promise.all([ask("/api/surf").catch(none), ask("/api/surf?all=1").catch(none), ask("/api/surf?maps=1").catch(none)]), d = await ask("/__app/year");
  draw(d);
  $("miles-note").append(". looking for your tiers, places and points…");
  draw(d, ...(await more));
}
const go = () => start().catch((err) => $("miles-note").replaceChildren(`couldn't look at your runs right now :( ${err.message} `, button("more", "[try again]", go)));
go();
