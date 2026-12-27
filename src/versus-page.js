// Two of my backups next to each other, on /surf?before-1.0: what changed, or, with the wipe in between, old me against new me
// (src/versus.js).
import { chip, choices, clock, day, el, fmt, many, mapLink, part, signed } from "/__app/kit.js";
import { compare, lists, pointsOf, worthOf } from "/__app/versus.js";

const SHOWN = 50;
const place = (m) => (m?.rank == null ? "–" : m.rank === 1 ? "wr" : `#${fmt(m.rank)}`), plus = (n) => `${n > 0 ? "+" : n < 0 ? "−" : "±"}${fmt(Math.abs(n))}`;
let picked = null;

function row(m, sys, again) {
  const { was, now } = m, gain = worthOf(now, sys) - worthOf(was, sys);
  return el("li", "lib-row", mapLink(m.map), m.tier != null && chip(`t${m.tier}`, "dim"), m.status && chip(m.status, "dim"),
    el("span", "lib-time vs-times", was && now && m.kind !== "same" ? `${clock(was.time)} → ${clock(now.time)}` : clock((now || was).time)),
    was && now && m.kind !== "same" && el("b", m.kind === "pb" ? "lib-won" : "lib-lost", signed(-m.faster)),
    el("span", "lib-date", [
      was && now ? (was.rank === now.rank ? place(now) : `${place(was)} → ${place(now)}`) : `${place(now || was)}${(now || was).total ? ` of ${fmt((now || was).total)}` : ""}`,
      !again && gain !== 0 && `${plus(gain)} point${Math.abs(gain) === 1 ? "" : "s"}`, now?.date && ["pb", "new"].includes(m.kind) && day(now.date, false),
    ].filter(Boolean).join(" · ")));
}
// names: what the two are called · switcher(text): the points' tile (src/before-page.js), which changes the system · whose: not both of them mine
export function versus(box, a, b, { names, sys, switcher, whose = null }) {
  const c = compare(a, b), all = lists(c), n = (kind) => c.maps.filter((m) => m.kind === kind).length, again = c.wiped, p = pointsOf(a, b, sys), old = a.maps.length;
  const change = p.from == null || p.to == null ? null : p.to - p.from, about = p.about ? "≈ " : "";
  const note = again ? `old you against new you: the leaderboards were wiped between ${names[0]} and ${names[1]}. you've beaten ${fmt(n("pb"))} of your ${many(old, "old pb")}${old && n("pb") === old ? ". all of them :o" : ""}`
    : c.runs || c.maps.some((m) => m.kind !== "same" || m.up) ? `from ${names[0]} to ${names[1]}: ${many(c.runs, "new run")}` : `nothing changed between ${names[0]} and ${names[1]}`;
  const tiles = again ? [
    switcher(p.to == null ? "–" : `${about}${fmt(p.to)}`, `of ${p.from == null ? "–" : fmt(p.from)} `),
    ...[[`${fmt(n("pb"))} of ${fmt(old)}`, "old pbs beaten"], [`${fmt(old - n("gone"))} of ${fmt(old)}`, "maps finished again"], [fmt(b.runs.length), "runs since the wipe"]].map(([x, what]) => el("div", "", el("dd", "", x), el("dt", "", what))),
  ] : [
    switcher(change == null ? "–" : `${about}${plus(change)}`),
    ...[[fmt(n("pb")), "new pbs"], [fmt(n("new")), "new maps"], [fmt(c.maps.filter((m) => m.up > 0).length), "maps with a better place"], [fmt(c.maps.filter((m) => m.up < 0).length), "maps with a worse place"], [fmt(c.runs), "new runs"]].map(([x, what]) => el("div", "", el("dd", "", x), el("dt", "", what))),
  ];
  const pick = el("div", "surf-sort"), list = el("ul", "lib-list"), more = el("button", "more");
  more.type = "button";
  pick.setAttribute("role", "group");
  pick.setAttribute("aria-label", "which maps");
  if (!all.some(([k]) => k === picked)) picked = all[0]?.[0] ?? null;
  const draw = () => part(list, more, all.find(([k]) => k === picked)?.[2] || [], (m) => row(m, sys, again), SHOWN, 100);
  choices(pick, all.map(([k, name, rows]) => [k, `${name} (${fmt(rows.length)})`]), picked, (k) => ((picked = k), draw()));
  more.hidden = true;
  if (all.length) draw();
  const bar = again && old > 0 && el("div", "bar vs-bar", Object.assign(el("i"), { style: `width: ${(100 * n("pb")) / old}%` }));
  // (then points and places come from that, not from playing)
  const early = [a, b].flatMap((d, i) => (d.pending > 0 ? [`${names[i]} is from while ${fmt(d.pending)} of the places and records were still being worked out, so its points and places are too low`] : []));
  box.replaceChildren(el("p", "surf-all-note", [note, whose, ...early, p.about && "one of them is from before momentum v2 was in the app, so those points are worked out from the places on maps for both, without stages and bonuses"].filter(Boolean).join(". ")), ...[bar].filter(Boolean), el("dl", "year-facts", ...tiles), pick, list, more);
}
