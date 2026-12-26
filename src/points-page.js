// The points plan (/surf?points-plan): the fewest maps that are likely to get me as many points as I want, on Momentum Mod
// or ksf. What's in it is worked out in src/points.js. Under it: the maps where the other game has my better time
// (src/both.js), which are in the plan too when they give enough.
import * as depth from "/surf-depth.js";
import * as ksfSite from "/surf-ksf.js";
import { $, ask, button, chip, choices, el, fmt, link, many, mapLink, none, stored, toList } from "/__app/kit.js";
import { SYS, SYS_NAME, ksfRecords } from "/__app/pbs.js";
import { fromKsf, fromMomentum } from "/__app/both.js";
import { onKsf, onMomentum, plan, withOther } from "/__app/points.js";

const NAMES = { momentum: "momentum mod", ksf: "ksf" }, KEY = "app-points-plan";
const EFFORT = [["easy", "easy wins"], ["normal", "a bit of work"], ["push", "push it"]];
const ABOUT = { easy: "up to 1% off a pb, and maps up to your level", normal: "up to 2% off a pb, and maps up to your level", push: "up to 5% off a pb, and maps a tier over your level" };
const GUESS = { easy: "how you usually place", normal: "your good runs, the best quarter of your pbs", push: "your best runs, the top tenth of your pbs" };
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
const SHOWN = 10, AGAIN = 20000;
let turn = 0, shown = SHOWN, which = "slower"; // which: of the maps I'm faster on in the other game

// what there is to go by, asked for once, and again when a plan is asked for again. Momentum gives points for places, so it
// looks at who's above me on my maps
const got = {}, once = (k) => (got[k] ??= FROM[k]("").catch((err) => {
  delete got[k];
  throw err;
}));
// (without the other game's times there's still a plan)
const OWN = /^mm/.test(SYS); // one of Momentum's own points systems
const both = (game, again) => ask("/__app/both", { game, sys: SYS, again: !!again }).catch(() => ({ rows: [], failed: true }));
// again: "&again=1" for what's there now, not an answer from a few minutes ago (src/answers.js)
const FROM = {
  momentum: async (again) => {
    const [rec, climb, mine, every, times] = await Promise.all([ask(`/api/surf?recommend=${again}`), OWN ? ask(`/api/surf?recommend=&mm=${SYS === "mm2" ? 2 : 1}${again}`).catch(none) : null, ask(`/api/surf${again.replace("&", "?")}`).catch(none), ask(`/api/surf?all=1${again}`).catch(none), both("momentum", again)]);
    const p = mine?.momentum?.points, other = fromKsf(times.rows, SYS, times.finish);
    return { pending: Math.max(rec.pending || 0, climb?.pending || 0), other, failed: times.failed, all: (e) => withOther(onMomentum(rec, climb, SYS, e, every?.momentum?.maps || []), other), now: (SYS === "ksf" ? p : p?.by?.[SYS])?.total ?? null, missing: OWN && !climb };
  },
  ksf: async (again) => {
    const [d, mine, times] = await Promise.all([again ? ask(`/api/surf?ksf-records=${again}`).then((a) => (a?.maps ? a : null), none) : ksfRecords(), ask(`/api/surf${again.replace("&", "?")}`).catch(none), both("ksf", again)]);
    if (!d) throw new Error("your ksf times couldn't be read right now");
    const site = { ...depth, ...ksfSite }, other = fromMomentum(times.rows, d, site);
    return { other, failed: times.failed, all: (e) => withOther(onKsf(d, e, site), fromMomentum(times.rows, d, site, e)), now: mine?.ksf?.points?.total ?? mine?.ksf?.stats?.points ?? null };
  },
};
// "make a plan", also with the same number: a plan from what's here at once, and one from what's there now when it's in
const looking = { momentum: null, ksf: null }, failed = { momentum: "", ksf: "" };
function lookAgain(k) {
  // (nothing here yet, or already at it: that's new enough)
  if (!got[k] || looking[k]) return;
  failed[k] = "";
  looking[k] = FROM[k]("&again=1").then((d) => (got[k] = Promise.resolve(d)), (err) => (failed[k] = err.message)).finally(() => {
    looking[k] = null;
    if (game === k) draw();
  });
}
const go = $("plan-form").querySelector("button");

// (planned: it's in the plan, where it can be left out; or in the list under it: does it say there that it's in the plan?)
function row(x, planned = null) {
  const map = game === "ksf" ? link("lib-map", x.map, `/surf/ksf-maps?q=${encodeURIComponent(x.map)}`, `${x.map} on ksf`) : mapLink(x.map), at = encodeURIComponent(x.map.toLowerCase());
  return el("li", "lib-row", map, x.tier != null && chip(`t${x.tier}`, "dim"), x.gain > 0 ? chip(`${x.about ? "≈ " : ""}+${fmt(x.gain)}`, "lib-won", "points") : chip(x.unknown ? "your rank isn't in yet" : "no new points", "dim", x.unknown ? "" : "about the same place as the one you have"), planned && chip("in the plan"), el("span", "lib-date", x.why),
    el("span", "lib-do", x.see && link("more", `[watch ${x.see.name} ▶]`, x.see.wr ? `/replay/${at}_wr` : `/replay/${at}?user=${encodeURIComponent(x.see.user)}`), toList(x.map.toLowerCase()), planned == null && Object.assign(button("more", "[not this one]", async (ev) => {
      const nth = [...$("plan").children].indexOf(ev.target.closest("li"));
      skip[game].add(x.key);
      await draw();
      // (the keyboard goes on at the one that's in its place)
      ($("plan").children[nth] || $("plan").lastElementChild)?.querySelector("button")?.focus({ preventScroll: true });
    }), { ariaLabel: `leave ${x.key} out` })));
}
// every map where the other game has my better time, the ones worth the most first
function drawOther(d, items) {
  const there = NAMES[game === "ksf" ? "momentum" : "ksf"], all = d.other, slow = all.filter((x) => !x.fresh), fresh = all.filter((x) => x.fresh), sum = all.reduce((s, x) => s + x.gain, 0);
  $("other").hidden = !all.length && !d.failed;
  $("other-title").textContent = `faster on ${there}`;
  $("other-note").textContent = d.failed ? `your times on ${there} couldn't be compared right now, so they aren't in the plan` : [
    [slow.length && `${many(slow.length, "map")} where your ${NAMES[game]} pb is slower than your ${there} one`, fresh.length && `${many(fresh.length, "map")} you've only finished on ${there}`].filter(Boolean).join(", and "),
    `. in all that's about ${fmt(sum)} more points. ${fresh.length ? "for a map you haven't finished here, the time is a guess from how your times on the two games usually compare. " : ""}the places are estimates too`].join("");
  const plan = new Set(items.map((x) => x.key)), kinds = { slower: slow, fresh }, on = kinds[which].length ? which : slow.length ? "slower" : "fresh", list = kinds[on];
  $("other-which").hidden = !slow.length || !fresh.length;
  choices($("other-which"), [["slower", `slower on ${NAMES[game]}`], ["fresh", `not finished on ${NAMES[game]}`]], on, (k) => {
    which = k;
    shown = SHOWN;
    drawOther(d, items);
    $("other-which").querySelector("[aria-pressed=true]").focus();
  });
  $("other-list").replaceChildren(...list.slice(0, shown).map((x) => row(x, plan.has(x.key))));
  $("other-more").hidden = list.length <= shown;
  $("other-more").textContent = `[show more · ${fmt(list.length - shown)} left]`;
}
$("other-more").addEventListener("click", () => ((shown += 25), draw()));
// my ranks are still being worked out in the background: a plan with the ones that are in, made again by itself until all are
let again = null;
function drawLater() {
  clearTimeout(again);
  again = setTimeout(() => {
    // (not while somebody is on something in it, or nobody looks)
    if (looking.momentum || document.hidden || document.activeElement?.closest?.("#plan, #plan-do, #other")) return drawLater();
    delete got.momentum;
    draw();
  }, AGAIN);
}
async function draw() {
  const mine = ++turn, on = game;
  clearTimeout(again);
  try {
    localStorage.setItem(KEY, JSON.stringify({ game, want, effort }));
  } catch {}
  $("plan-want").value = want;
  go.textContent = looking[on] ? "looking again…" : "make a plan";
  $("plan-do").replaceChildren();
  if (document.documentElement.dataset.app === "nobody") return void ($("plan-note").textContent = "say who you are first: press “my stats” on the left");
  if (!$("plan").childElementCount) $("plan-note").textContent = on === "momentum" ? "looking at your maps and the runs just ahead of yours… the first time can take half a minute" : "looking at your ksf times…";
  let d;
  try {
    d = await once(on);
  } catch (err) {
    if (mine !== turn) return;
    $("plan").replaceChildren();
    $("other").hidden = true;
    return void $("plan-note").replaceChildren(`couldn't make a plan :( ${err.message} `, button("more", "[try again]", draw));
  }
  if (mine !== turn) return;
  if (d.pending) drawLater();
  const p = plan(d.all(effort), want, skip[on]), points = `${on === "ksf" ? "ksf " : ""}points${on === "momentum" && SYS_NAME ? ` (${SYS_NAME})` : ""}`, harder = effort !== "push";
  const still = d.pending ? `your place on ${many(d.pending, "map")} is still being worked out. ` : "";
  const news = looking[on] ? "looking for what's new on your maps, the plan changes by itself when it's in. " : failed[on] ? `couldn't look for what's new (${failed[on]}), so this goes by what was here. ` : "";
  $("plan-note").textContent = news + (!p.items.length && still ? `${still}the plan comes by itself` : !p.items.length ? `nothing to go for${harder ? " at this level: try a harder one" : " right now"}` : [
    p.enough ? `${many(p.items.length, "map")}, about ${fmt(p.sum)} ${points}` : `everything there is comes to about ${fmt(p.sum)} ${points}, short of ${fmt(want)}${harder ? ". a harder plan has more" : ""}`,
    d.now != null && `. you have ${fmt(d.now)}, that's ${fmt(d.now + p.sum)}`, `. it goes by ${ABOUT[effort]}. ${d.other.length ? `times you already have on ${NAMES[on === "ksf" ? "momentum" : "ksf"]} count too. ` : ""}new maps are a guess from ${GUESS[effort]}${on === "ksf" ? ", and so are ksf's groups" : ""}`,
    d.missing && ". the runs ahead of yours couldn't be read, so it's only new maps",
    still && `. ${still}the plan gets better by itself until they're all in`,
  ].filter(Boolean).join(""));
  $("plan").replaceChildren(...p.items.map((x) => row(x)));
  drawOther(d, p.items);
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
  shown = SHOWN;
  $("plan").replaceChildren();
  $("other").hidden = true;
  draw();
});
choices($("plan-effort"), EFFORT, effort, (k) => ((effort = k), draw()));
$("plan-form").addEventListener("submit", (ev) => {
  ev.preventDefault();
  want = Math.max(1, Math.min(100000, Math.round(Number($("plan-want").value)) || 500));
  lookAgain(game);
  draw();
});
draw();
