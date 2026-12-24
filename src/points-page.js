// The points plan (/surf?points-plan): the fewest maps that are likely to get me as many points as I want, on Momentum Mod
// or ksf. What's in it is worked out in src/points.js.
import * as depth from "/surf-depth.js";
import * as ksfSite from "/surf-ksf.js";
import { $, ask, button, chip, choices, el, fmt, link, many, mapLink, none, stored, toList } from "/__app/kit.js";
import { SYS, SYS_NAME, ksfRecords } from "/__app/pbs.js";
import { onKsf, onMomentum, plan } from "/__app/points.js";

const NAMES = { momentum: "momentum mod", ksf: "ksf" }, KEY = "app-points-plan";
const EFFORT = [["easy", "easy wins"], ["normal", "a bit of work"], ["push", "push it"]];
const ABOUT = { easy: "up to 1% off a pb, and maps up to your level", normal: "up to 2% off a pb, and maps up to your level", push: "up to 5% off a pb, and maps a tier over your level" };
let { game, want, effort } = (() => {
  try {
    return JSON.parse(stored(KEY)) || {};
  } catch {
    return {};
  }
})();
game = game === "ksf" ? "ksf" : "momentum";
want = want > 0 ? Math.min(100000, Math.round(want)) : 500;
effort = ABOUT[effort] ? effort : "normal";
const skip = { momentum: new Set(), ksf: new Set() };
let turn = 0;

// what there is to go by, asked for once. Momentum gives points for places, so it looks at who's above me on my maps
const got = {}, once = (k, load) => (got[k] ??= load().catch((err) => {
  delete got[k];
  throw err;
}));
const FROM = {
  momentum: () => once("momentum", async () => {
    const [rec, climb, mine] = await Promise.all([ask("/api/surf?recommend="), SYS === "mm" ? ask("/api/surf?recommend=&mm=1").catch(none) : null, ask("/api/surf").catch(none)]);
    if (rec.pending > 0) throw new Error("your ranks are still being worked out, try again in a few minutes");
    const p = mine?.momentum?.points;
    return { all: (e) => onMomentum(rec, climb, SYS, e), now: (SYS === "ksf" ? p : p?.by?.[SYS])?.total ?? null, missing: SYS === "mm" && !climb };
  }),
  ksf: () => once("ksf", async () => {
    const [d, mine] = await Promise.all([ksfRecords(), ask("/api/surf").catch(none)]);
    if (!d) throw new Error("your ksf times couldn't be read right now");
    return { all: (e) => onKsf(d, e, { ...depth, ...ksfSite }), now: mine?.ksf?.points?.total ?? mine?.ksf?.stats?.points ?? null };
  }),
};

function row(x) {
  const map = game === "ksf" ? link("lib-map", x.map, `/surf/ksf-maps?q=${encodeURIComponent(x.map)}`, `${x.map} on ksf`) : mapLink(x.map), at = encodeURIComponent(x.map.toLowerCase());
  return el("li", "lib-row", map, x.tier != null && chip(`t${x.tier}`, "dim"), chip(`${x.about ? "≈ " : ""}+${fmt(x.gain)}`, "lib-won", "points"), el("span", "lib-date", x.why),
    el("span", "lib-do", x.see && link("more", `[watch ${x.see.name} ▶]`, x.see.wr ? `/replay/${at}_wr` : `/replay/${at}?user=${encodeURIComponent(x.see.user)}`), toList(x.map.toLowerCase()), Object.assign(button("more", "[not this one]", () => {
      skip[game].add(x.key);
      draw();
    }), { ariaLabel: `leave ${x.key} out` })));
}
async function draw() {
  const mine = ++turn, on = game;
  try {
    localStorage.setItem(KEY, JSON.stringify({ game, want, effort }));
  } catch {}
  $("plan-want").value = want;
  $("plan-do").replaceChildren();
  if (!$("plan").childElementCount) $("plan-note").textContent = on === "momentum" ? "looking at your maps and the runs just ahead of yours… the first time can take half a minute" : "looking at your ksf times…";
  let d;
  try {
    d = await FROM[on]();
  } catch (err) {
    if (mine !== turn) return;
    $("plan").replaceChildren();
    return void $("plan-note").replaceChildren(`couldn't make a plan :( ${err.message} `, button("more", "[try again]", draw));
  }
  if (mine !== turn) return;
  const p = plan(d.all(effort), want, skip[on]), points = `${on === "ksf" ? "ksf " : ""}points${on === "momentum" && SYS_NAME ? ` (${SYS_NAME})` : ""}`, harder = effort !== "push";
  $("plan-note").textContent = !p.items.length ? `nothing to go for${harder ? " at this level: try a harder one" : " right now"}` : [
    p.enough ? `${many(p.items.length, "map")}, about ${fmt(p.sum)} ${points}` : `everything there is comes to about ${fmt(p.sum)} ${points}, short of ${fmt(want)}${harder ? ". a harder plan has more" : ""}`,
    d.now != null && `. you have ${fmt(d.now)}, that's ${fmt(d.now + p.sum)}`, `. it goes by ${ABOUT[effort]}. new maps are a guess from how you usually place${on === "ksf" ? ", and so are ksf's groups" : ""}`,
    d.missing && ". the runs ahead of yours couldn't be read, so it's only new maps",
  ].filter(Boolean).join("");
  $("plan").replaceChildren(...p.items.map(row));
  if (!p.items.length && !skip[on].size) return;
  const said = el("span", "lib-say"), save = button("mm-vs-go", "save as a list", async () => {
    save.disabled = true;
    try {
      const l = await ask("/__app/lists", { create: { name: `${fmt(want)} ${on === "ksf" ? "ksf " : ""}points`, game: on, maps: p.items.map((x) => x.map) } });
      said.replaceChildren(`saved as “${l.name}”: `, link("", "see your lists", "/surf?map-lists"), ". tonight can pick from it");
    } catch (err) {
      save.disabled = false;
      said.textContent = err.message;
    }
  });
  said.setAttribute("role", "status");
  $("plan-do").replaceChildren(...[p.items.length ? save : "", skip[on].size ? button("more", `[bring back ${many(skip[on].size, "map")} you left out]`, () => (skip[on].clear(), draw())) : "", said].filter(Boolean));
}

choices($("plan-game"), [["momentum", NAMES.momentum], ["ksf", NAMES.ksf]], game, (k) => {
  game = k;
  $("plan").replaceChildren();
  draw();
});
choices($("plan-effort"), EFFORT, effort, (k) => ((effort = k), draw()));
$("plan-form").addEventListener("submit", (ev) => {
  ev.preventDefault();
  want = Math.max(1, Math.min(100000, Math.round(Number($("plan-want").value)) || 500));
  draw();
});
draw();
