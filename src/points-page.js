// The points plan (/surf?points-plan): the fewest maps that are likely to get me as many points as I want, on Momentum Mod
// or ksf. What's in it is worked out in src/points.js. Beside it: the maps where the other game has my better time
// (src/both.js), which are in the plan too when they give enough.
import * as depth from "/surf-depth.js";
import * as ksfSite from "/surf-ksf.js";
import { $, ask, button, chip, choices, el, fmt, link, many, mapLink, none, part, stored, toList } from "/__app/kit.js";
import { SYS, SYS_NAME, ksfRecords } from "/__app/pbs.js";
import { fromKsf, fromMomentum } from "/__app/both.js";
import { onKsf, onMomentum, plan, withOther } from "/__app/points.js";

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
// (&on=ksf: a link to one game's plan)
game = (new URLSearchParams(location.search).get("on") || game) === "ksf" ? "ksf" : "momentum";
want = want > 0 ? Math.min(100000, Math.round(want)) : 500;
effort = ABOUT[effort] ? effort : "normal";
const skip = { momentum: new Set(), ksf: new Set() };
const MORE = 25, room = (tall, low) => (innerHeight >= 860 ? tall : low); // room: how many of a list there are at first, as many as fit in the window
let turn = 0, which = "slower"; // which: of the maps I'm faster on in the other game

// what there is to go by, asked for once. Momentum gives points for places, so it looks at who's above me on my maps
const got = {}, once = (k, load) => (got[k] ??= load().catch((err) => {
  delete got[k];
  throw err;
}));
// (without the other game's times there's still a plan)
const both = (game) => ask("/__app/both", { game }).catch(() => ({ rows: [], failed: true }));
const FROM = {
  momentum: () => once("momentum", async () => {
    const [rec, climb, mine, times] = await Promise.all([ask("/api/surf?recommend="), SYS === "mm" ? ask("/api/surf?recommend=&mm=1").catch(none) : null, ask("/api/surf").catch(none), both("momentum")]);
    if (rec.pending > 0) throw new Error("your ranks are still being worked out, try again in a few minutes");
    const p = mine?.momentum?.points, other = fromKsf(times.rows, SYS, times.finish);
    return { other, failed: times.failed, all: (e) => withOther(onMomentum(rec, climb, SYS, e), other), now: (SYS === "ksf" ? p : p?.by?.[SYS])?.total ?? null, missing: SYS === "mm" && !climb };
  }),
  ksf: () => once("ksf", async () => {
    const [d, mine, times] = await Promise.all([ksfRecords(), ask("/api/surf").catch(none), both("ksf")]);
    if (!d) throw new Error("your ksf times couldn't be read right now");
    const site = { ...depth, ...ksfSite }, other = fromMomentum(times.rows, d, site);
    return { other, failed: times.failed, all: (e) => withOther(onKsf(d, e, site), other), now: mine?.ksf?.points?.total ?? mine?.ksf?.stats?.points ?? null };
  }),
};

// (planned: it's in the plan, where it can be left out; or in the list beside it: does it say there that it's in the plan?)
function row(x, planned = null) {
  const map = game === "ksf" ? link("lib-map", x.map, `/surf/ksf-maps?q=${encodeURIComponent(x.map)}`, `${x.map} on ksf`) : mapLink(x.map), at = encodeURIComponent(x.map.toLowerCase());
  return el("li", "lib-row", map, x.tier != null && chip(`t${x.tier}`, "dim"), x.gain > 0 ? chip(`${x.about ? "≈ " : ""}+${fmt(x.gain)}`, "lib-won", "points") : chip(x.unknown ? "your rank isn't in yet" : "no new points", "dim", x.unknown ? "" : "about the same place as the one you have"), planned && chip("in the plan"), el("span", "lib-date", x.why, " ", x.see && link("more", `[watch ${x.see.name} ▶]`, x.see.wr ? `/replay/${at}_wr` : `/replay/${at}?user=${encodeURIComponent(x.see.user)}`)),
    el("span", "lib-do", toList(x.map.toLowerCase()), planned == null && Object.assign(button("more", "[not this one]", async (ev) => {
      const at = [...$("plan").children].indexOf(ev.target.closest("li"));
      skip[game].add(x.key);
      await draw();
      // (the keyboard goes on at the one that's in its place)
      ($("plan").children[at] || $("plan").lastElementChild)?.querySelector("button")?.focus({ preventScroll: true });
    }), { ariaLabel: `leave ${x.key} out` })));
}
// every map where the other game has my better time, the ones worth the most first
function drawOther(d, items) {
  const there = NAMES[game === "ksf" ? "momentum" : "ksf"], all = d.other, slow = all.filter((x) => !x.fresh), fresh = all.filter((x) => x.fresh), sum = all.reduce((s, x) => s + x.gain, 0);
  const alone = $("other").hidden = !all.length && !d.failed;
  $("plan-parts").classList.toggle("flat", alone);
  $("plan").classList.toggle("two", alone);
  $("other-title").textContent = `faster on ${there}`;
  $("other-note").textContent = d.failed ? `your times on ${there} couldn't be compared right now, so they aren't in the plan` : [
    [slow.length && `your pb is slower here on ${many(slow.length, "map")}`, fresh.length && `${fmt(fresh.length)} you've only finished there`].filter(Boolean).join(", and "),
    `: about ${fmt(sum)} more points in all. the places are estimates${fresh.length ? ", and so are your times on maps you haven't finished here" : ""}`].join("");
  $("other-note").title = fresh.length ? "for a map you haven't finished here, the time is a guess from how your times on the two games usually compare" : "";
  const plan = new Set(items.map((x) => x.key)), kinds = { slower: slow, fresh }, on = kinds[which].length ? which : slow.length ? "slower" : "fresh", list = kinds[on];
  $("other-which").hidden = !slow.length || !fresh.length;
  choices($("other-which"), [["slower", `slower on ${NAMES[game]}`], ["fresh", `not finished on ${NAMES[game]}`]], on, (k) => {
    which = k;
    $("other-list").replaceChildren();
    drawOther(d, items);
    $("other-which").querySelector("[aria-pressed=true]").focus();
  });
  part($("other-list"), $("other-more"), list, (x) => row(x, plan.has(x.key)), Math.max(room(9, 6), $("other-list").children.length), MORE);
}
function clear() {
  for (const id of ["plan", "plan-do", "other-list"]) $(id).replaceChildren();
  for (const id of ["plan-title", "plan-more", "other"]) $(id).hidden = true;
}
async function draw() {
  const mine = ++turn, on = game;
  try {
    localStorage.setItem(KEY, JSON.stringify({ game, want, effort }));
  } catch {}
  $("plan-want").value = want;
  if (document.documentElement.dataset.app === "nobody") return void ($("plan-note").textContent = "say who you are first: press “my stats” on the left");
  $("plan-do").replaceChildren();
  if (!$("plan").childElementCount) $("plan-note").textContent = on === "momentum" ? "looking at your maps and the runs just ahead of yours… the first time can take half a minute" : "looking at your ksf times…";
  let d;
  try {
    d = await FROM[on]();
  } catch (err) {
    if (mine !== turn) return;
    clear();
    return void $("plan-note").replaceChildren(`couldn't make a plan :( ${err.message} `, button("more", "[try again]", draw));
  }
  if (mine !== turn) return;
  const p = plan(d.all(effort), want, skip[on]), points = `${on === "ksf" ? "ksf " : ""}points${on === "momentum" && SYS_NAME ? ` (${SYS_NAME})` : ""}`, harder = effort !== "push";
  $("plan-note").textContent = !p.items.length ? `nothing to go for${harder ? " at this level: try a harder one" : " right now"}` : [
    p.enough ? `${many(p.items.length, "map")}, about ${fmt(p.sum)} ${points}` : `everything there is comes to about ${fmt(p.sum)} ${points}, short of ${fmt(want)}${harder ? ". a harder plan has more" : ""}`,
    d.now != null && `. you have ${fmt(d.now)}, that's ${fmt(d.now + p.sum)}`, `. it goes by ${ABOUT[effort]}. ${d.other.length ? `times you already have on ${NAMES[on === "ksf" ? "momentum" : "ksf"]} count too. ` : ""}new maps are a guess from how you usually place${on === "ksf" ? ", and so are ksf's groups" : ""}`,
    d.missing && ". the runs ahead of yours couldn't be read, so it's only new maps",
  ].filter(Boolean).join("");
  drawOther(d, p.items);
  $("plan-title").hidden = !p.items.length;
  part($("plan"), $("plan-more"), p.items, (x) => row(x), Math.max($("other").hidden ? 20 : room(12, 8), $("plan").children.length), MORE);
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
  clear();
  draw();
});
choices($("plan-effort"), EFFORT, effort, (k) => ((effort = k), $("plan").replaceChildren(), draw()));
[...$("plan-effort").children].forEach((b, i) => (b.title = ABOUT[EFFORT[i][0]]));
$("plan-form").addEventListener("submit", (ev) => {
  ev.preventDefault();
  want = Math.max(1, Math.min(100000, Math.round(Number($("plan-want").value)) || 500));
  $("plan").replaceChildren();
  draw();
});
draw();
