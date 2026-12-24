// Rivals (/surf?rivals): me against somebody I follow, or anyone, on the maps we've both finished. First where they're
// ahead by the least for how long the map is: those are the easiest to take back.
import { $, ask, button, chip, choices, el, link, many, mapLink, none, signed } from "/__app/kit.js";
import { secsOf } from "/__app/session.js";

const NAMES = { momentum: "momentum mod", ksf: "ksf" }, SHOWN = 15;
let turn = 0, who = null, game = null;
// → { name, id, rows: [{ map, tier, me, them, diff: how far they're ahead (seconds) }] }, or { matches }: a few with that name
const times = (maps) => (maps || []).map((m) => ({ ...m, me: m.me?.time ?? m.me, them: m.them?.time ?? m.them }));
const FROM = {
  async momentum(p) {
    const d = await ask(`/api/surf?compare=${encodeURIComponent(p.momentum)}`);
    return { matches: d.matches, name: d.user?.alias, id: d.user?.id, rows: times(d.versus?.maps) };
  },
  async ksf(p) {
    const d = await ask(`/api/surf?ksf=${encodeURIComponent(p.ksf)}&vs=1`);
    return { matches: d.matches, name: d.player?.name, rows: times(d.vs?.maps) };
  },
};
function row(m, id) {
  const ahead = m.diff > 0;
  return el("li", "lib-row", game === "ksf" ? link("lib-map", m.map, `/surf/ksf-maps?q=${encodeURIComponent(m.map)}`) : mapLink(m.map), m.tier != null && chip(`t${m.tier}`, "dim"), el("span", "lib-date", `you ${m.me}, them ${m.them}`), el("b", ahead ? "lib-lost" : "lib-won", signed(m.diff)),
    game === "momentum" && id != null && el("span", "lib-do", link("more", "[watch theirs ▶]", `/replay/${encodeURIComponent(m.map.toLowerCase())}?user=${id}`)));
}
function part(title, about, rows, id) {
  const list = el("ul", "lib-list"), more = button("more", "[show more]", () => draw((shown += 30)));
  let shown = SHOWN;
  const draw = () => {
    list.replaceChildren(...rows.slice(0, shown).map((m) => row(m, id)));
    more.hidden = rows.length <= shown;
  };
  draw();
  return [el("h3", "surf-sub", `${title} (${rows.length})`), el("p", "surf-all-note", rows.length ? about : "none"), list, more];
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
  const name = d.name || p.name, near = (m) => Math.abs(m.diff) / (secsOf(m.me) || 1), by = (a, b) => near(a) - near(b);
  const rows = d.rows.filter((m) => typeof m.diff === "number"), theirs = rows.filter((m) => m.diff > 0).sort(by), yours = rows.filter((m) => m.diff < 0).sort(by), tied = rows.length - theirs.length - yours.length;
  $("rivals-note").textContent = rows.length ? `you and ${name} have ${many(rows.length, "map")} in common on ${NAMES[on]}: you're ahead on ${yours.length}, they are on ${theirs.length}${tied ? `, tied on ${tied}` : ""}` : `you and ${name} have no maps in common on ${NAMES[on]} yet`;
  if (rows.length) $("rivals").replaceChildren(...part("take back", `where ${name} is ahead, closest first for how long the map is`, theirs, d.id), ...part("look out", `where you're only just ahead of ${name}`, yours, d.id));
}
function pick(p, first = null) {
  who = p;
  const games = ["momentum", "ksf"].filter((g) => p[g] != null);
  game = first || (games.includes(game) ? game : games[0]);
  $("rivals-game").hidden = games.length < 2;
  choices($("rivals-game"), games.map((g) => [g, NAMES[g]]), game, (g) => {
    game = g;
    show();
  });
  show();
}

const people = ((await ask("/__app/following").catch(none))?.people || []).map((p) => ({ key: p.key, name: p.name, momentum: p.id ?? null, ksf: p.steam ?? null }));
choices($("rivals-who"), people.map((p) => [p.key, p.name]), null, (key) => pick(people.find((p) => p.key === key)));
if (!people.length) $("rivals-note").append("the players you follow show up here. ", link("", "follow someone", "/surf?following"), ", or put anyone in");
$("rivals-form").addEventListener("submit", (ev) => {
  ev.preventDefault();
  const q = $("rivals-q").value.trim();
  if (!q) return;
  for (const b of $("rivals-who").children) b.setAttribute("aria-pressed", "false");
  // (a name is looked up on the game that's picked: both know their own players)
  pick({ name: q, momentum: q, ksf: q });
});
