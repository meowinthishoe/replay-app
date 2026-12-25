// Rivals (/surf?rivals): me against somebody I follow, or anyone, on the maps we've both finished. First where they're
// ahead by the least for how long the map is: those are the easiest to take back.
import { $, ask, button, choices, el, link, many, mapLink, none, signed } from "/__app/kit.js";
import { secsOf } from "/__app/session.js";

const NAMES = { momentum: "momentum mod", ksf: "ksf" }, SHOWN = 15;
const LAST = "app-rival"; // (who it was is kept while the app is open: back from one of the maps, they're still here)
let turn = 0, who = null, game = null;
// → { name, id, rows: [{ map, tier, me, them, diff: how far they're ahead (seconds) }] }, or { matches }: a few with that name
const times = (maps) => (maps || []).map((m) => ({ ...m, me: m.me?.time ?? m.me, them: m.them?.time ?? m.them }));
const FROM = {
  async momentum(p) {
    const d = await ask(`/api/surf?compare=${encodeURIComponent(p.momentum)}`);
    return { matches: d.matches, self: d.self, name: d.user?.alias, id: d.user?.id, rows: times(d.versus?.maps) };
  },
  async ksf(p) {
    const d = await ask(`/api/surf?ksf=${encodeURIComponent(p.ksf)}&vs=1`);
    return { matches: d.matches, self: d.self, name: d.player?.name, rows: times(d.vs?.maps) };
  },
};
function row(m, id) {
  const map = game === "ksf" ? link("lib-map", m.map, `/surf/ksf-maps?q=${encodeURIComponent(m.map)}`, `${m.map} on ksf`) : mapLink(m.map);
  const theirs = game === "momentum" && id != null && Object.assign(link("more", "", `/replay/${encodeURIComponent(m.map.toLowerCase())}?user=${id}`, "their replay, in 3d"), { ariaLabel: `watch theirs on ${m.map}` });
  if (theirs) theirs.append(el("span", "", "watch "), "▶");
  return el("tr", "", el("td", "", map), el("td", "", m.tier != null && `t${m.tier}`), el("td", "", m.me), el("td", "", m.them), el("td", "", el("b", m.diff > 0 ? "lib-lost" : "lib-won", signed(m.diff))), theirs && el("td", "", theirs));
}
function part(title, about, rows, id) {
  const list = el("tbody"), more = button("more", "", () => draw((shown += 30)));
  let shown = SHOWN;
  const draw = () => {
    list.replaceChildren(...rows.slice(0, shown).map((m) => row(m, id)));
    more.textContent = `[show more: ${rows.length - shown} left]`;
    more.hidden = rows.length <= shown;
  };
  draw();
  const heads = ["map", "tier", "you", "them", "apart", ...(game === "momentum" && id != null ? ["replay"] : [])];
  return el("section", "", el("h3", "surf-sub", `${title} (${rows.length})`), el("p", "surf-all-note", rows.length ? about : "none"), rows.length && el("table", "riv-list", el("thead", "", el("tr", "", ...heads.map((h) => Object.assign(el("th", "", el("span", "", h)), { scope: "col" })))), list), more);
}
async function show() {
  const mine = ++turn, p = who, on = game;
  $("rivals").replaceChildren();
  $("rivals-note").textContent = `comparing you with ${p.name} on ${NAMES[on]}… the first time can take a while`;
  let d;
  try {
    d = await FROM[on](p);
  } catch (err) {
    return void (mine === turn && ($("rivals-note").textContent = `couldn't compare you :( ${err.message}`));
  }
  if (mine !== turn) return;
  if (d.matches) {
    $("rivals-note").textContent = `${many(d.matches.length, "player")} called that on momentum mod${d.matches.length > 12 ? ", the first 12" : ""}. which one?`;
    return void $("rivals").replaceChildren(el("div", "lib-actions", ...d.matches.slice(0, 12).map((m) => button("mm-vs-go", m.alias, () => pick({ name: m.alias, momentum: m.id, ksf: `momentum:${m.id}` }, on)))));
  }
  if (d.self) return void ($("rivals-note").textContent = "that's you: put in somebody else");
  sessionStorage.setItem(LAST, JSON.stringify({ p, game: on }));
  const name = d.name || p.name, near = (m) => Math.abs(m.diff) / (secsOf(m.me) || 1), by = (a, b) => near(a) - near(b);
  const rows = d.rows.filter((m) => typeof m.diff === "number"), theirs = rows.filter((m) => m.diff > 0).sort(by), yours = rows.filter((m) => m.diff < 0).sort(by), tied = rows.length - theirs.length - yours.length;
  $("rivals-note").textContent = rows.length ? `you and ${name} have ${many(rows.length, "map")} in common on ${NAMES[on]}: you're ahead on ${yours.length}, they are on ${theirs.length}${tied ? `, tied on ${tied}` : ""}` : `you and ${name} have no maps in common on ${NAMES[on]} yet`;
  if (rows.length) $("rivals").replaceChildren(part("take back", `where ${name} is ahead, closest first for how long the map is`, theirs, d.id), part("look out", `where you're only just ahead of ${name}`, yours, d.id));
}
function pick(p, first = null) {
  who = p;
  for (const b of $("rivals-who").children) b.setAttribute("aria-pressed", String(b.dataset.key === p.key));
  const games = ["momentum", "ksf"].filter((g) => p[g] != null);
  game = first || (games.includes(game) ? game : games[0]);
  $("rivals-game").hidden = games.length < 2;
  choices($("rivals-game"), games.map((g) => [g, NAMES[g]]), game, (g) => {
    game = g;
    show();
  });
  show();
}
function before() {
  try {
    return JSON.parse(sessionStorage.getItem(LAST));
  } catch {
    return null;
  }
}

const following = await ask("/__app/following").catch(none), people = (following?.people || []).map((p) => ({ key: p.key, name: p.name, momentum: p.id ?? null, ksf: p.steam ?? null }));
choices($("rivals-who"), people.map((p) => [p.key, p.name]), null, (key) => pick(people.find((p) => p.key === key)));
people.forEach((p, i) => ($("rivals-who").children[i].dataset.key = p.key));
const last = before();
if (last?.p) pick(people.find((p) => p.key === last.p.key) || last.p, last.game);
else if (people.length) $("rivals-note").textContent = "pick somebody you follow, or put anyone in";
else if (!following) $("rivals-note").textContent = "couldn't get who you follow right now, but you can put anyone in";
else $("rivals-note").append("the players you follow show up here. ", link("", "follow someone", "/surf?following"), ", or put anyone in");
$("rivals-form").addEventListener("submit", (ev) => {
  ev.preventDefault();
  const q = $("rivals-q").value.trim();
  if (!q) return $("rivals-q").focus();
  // (a name is looked up on the game that's picked: both know their own players)
  pick({ name: q, momentum: q, ksf: q });
});
