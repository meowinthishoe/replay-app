// "What if" on a map's page (records-page.js): the rank, group and points a time would get on Momentum Mod and ksf.
import { byName, onKsf } from "/__app/both.js";
import { ask, button, chip, clock, el, fmt, none, signed } from "/__app/kit.js";
import { SYS, ksfRecords } from "/__app/pbs.js";
import { SAME, onKsfToo, onMomentum, typed } from "/__app/whatif.js";
import { groupEnd, groupEnds } from "/surf-ksf.js";

const points = (gain, about = "") => (gain > 0 ? chip(`${about}+${fmt(gain)} points`, "lib-won") : null);
const against = (secs, mine) => (mine == null ? "you haven't finished it here" : Math.abs(secs - mine) < SAME ? "that's your pb" : `${signed(secs - mine)} on your pb, ${clock(mine)}`);
const row = (name, ...kids) => el("li", "lib-row", el("b", "whatif-game", name), ...kids);

function drawMomentum(secs, d, finish) {
  if (!d) return row("momentum mod", el("span", "lib-date", "this map isn't on it"));
  const x = onMomentum(secs, d, SYS, finish), at = (p) => `#${fmt(p.rank)}${/^g|^no/.test(p.group) ? ` (${p.group})` : ""}`;
  return row("momentum mod", el("b", "", x.record ? "the wr" : at(x)), points(x.gain), el("span", "lib-date", [`of ${fmt(x.total)}`, x.from && `from ${at(x.from)}`, against(secs, d.mine?.time)].filter(Boolean).join(" · ")));
}
function drawKsf(secs, m, finish) {
  if (!m) return row("ksf", el("span", "lib-date", "this map isn't on it"));
  const x = onKsfToo(secs, m, { groupEnd, groupEnds }, finish), name = x.to === "wr" ? "the wr" : x.to === "top 10" ? x.to : x.to === "past g5" ? "g6 or lower" : `about ${x.to}`;
  return row("ksf", el("b", "", x.to ? name : "can't tell which group"), points(x.gain, x.about ? "≈ " : x.to === "top 10" ? "at least " : ""), el("span", "lib-date", [m.label && `you're ${m.label === "wr" || m.label === "rank 1" ? "the wr" : m.label}`, against(secs, x.here)].filter(Boolean).join(" · ")));
}
// its record and rank 10 on ksf, for somebody who has never played there
const without = (map) => ask(`/api/surf?groups=${encodeURIComponent(map)}`).then((d) => d.ksf && { map: d.ksf.map, wr: d.ksf.wr, r10: d.ksf.r10, fin: d.ksf.fin });

export function whatIf(map) {
  const box = Object.assign(el("input", "mm-vs-input"), { type: "text", inputMode: "decimal", maxLength: 16, placeholder: "1:23.456", autocomplete: "off", spellcheck: false });
  const go = button("mm-vs-go", "show", none), note = el("p", "surf-all-note", "type a time to see the rank, group and points it would get"), list = el("ul", "lib-list"), form = el("form", "whatif", el("label", "", "what if i got ", box), go);
  go.type = "submit";
  note.setAttribute("role", "status");
  let turn = 0;
  form.addEventListener("submit", async (ev) => {
    ev.preventDefault();
    const secs = typed(box.value), mine = ++turn;
    list.replaceChildren();
    if (secs == null) return void (note.textContent = "that isn't a time: write it like 1:23.456 or 83.4");
    note.textContent = "looking…";
    const [there, d] = await Promise.all([ask("/__app/place", { map, secs }).catch(() => null), ksfRecords()]);
    const m = d ? onKsf(byName(d.maps), map) : await without(map).catch(() => undefined);
    if (mine !== turn) return;
    const finish = (tier) => d?.finish?.[tier] || 0, couldnt = (name) => row(name, el("span", "lib-date", "couldn't be looked up right now, try again in a bit"));
    list.replaceChildren(there ? drawMomentum(secs, there.momentum, finish(there.momentum?.tier)) : couldnt("momentum mod"), m === undefined ? couldnt("ksf") : drawKsf(secs, m, finish(m?.tier)));
    note.textContent = `this is what ${clock(secs)} would get you.${m ? " ksf doesn't say where its groups end, so there it's an estimate" : ""}`;
  });
  return [el("h2", "surf-sub", "what if"), form, note, list];
}
