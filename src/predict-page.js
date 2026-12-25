// "your likely time" on a map's page (records-page.js): the time I'd probably get on Momentum Mod, worked out in src/predict.js.
import { around, groupAt } from "/__app/both.js";
import { ask, button, clock, el, fmt, many } from "/__app/kit.js";

const SMALL = 50, NEAR = 0.01; // (this close to my pb it's the same)
// d: the predict job's answer → what it says, a line each
export function says(d) {
  const { likely: l, stages: s, board: b, mine } = d, out = [];
  if (l) {
    const place = `#${fmt(l.rank)} of ${fmt(b.total)} (${groupAt(l.rank, b.total)})`, by = `it goes by how you placed on ${many(l.n, "map")} ${l.tiers ? "of about this tier" : `of tier ${d.tier}`}`;
    const range = l.from != null && l.to != null && around(l.from) !== around(l.to) ? `, mostly between ${around(l.from)} and ${around(l.to)}` : "";
    if (!mine) out.push(`you'd probably get around ${around(l.time)}${range}. that's about ${place}. ${by}`);
    else if (l.time < mine.time * (1 - NEAR)) out.push(`going by your other maps you'd get around ${around(l.time)}${range}: about ${place}, and ${around(mine.time - l.time)}${mine.time - l.time < 59.95 ? " s" : ""} faster than your pb of ${clock(mine.time)}. ${by}`);
    else out.push(`your pb of ${clock(mine.time)} is ${l.time > mine.time * (1 + NEAR) ? "better than" : "about"} what you'd usually get here, around ${around(l.time)}. ${by}`);
  } else if (!b.total) out.push("nobody has finished it yet, so there's nothing to go by");
  else if (b.total < SMALL) out.push(b.total < 8 || mine ? `only ${many(b.total, "player")} finished it so far, too few to say how you'd do. the record is ${clock(b.wr)}` : `probably somewhere between ${around(b.half[0])} and ${around(b.half[2])}, around ${around(b.half[1])}. that's a rough guess: only ${many(b.total, "player")} finished it so far, and it's what the middle half of them needed. the record is ${clock(b.wr)}`);
  else out.push("not enough to go by yet: finish a few more maps of about this tier");
  if (s?.time != null && b.total >= SMALL && !(mine && mine.time <= s.time)) out.push(`a run with every stage like your pb on it would be around ${around(s.time)}. the stage pbs alone add up to ${clock(s.sum)}`);
  else if (s && (s.time == null || b.total < SMALL) && !mine) out.push(`you have a time on ${s.done === s.count ? `all ${s.count}` : `${s.done} of its ${s.count}`} stages: ${clock(s.sum)} together`);
  return out;
}
// → { all: what goes on the page, start() }
export function likely(map) {
  const box = el("div", "app-likely", el("p", "surf-all-note", "looking at how you usually do…")), title = el("h2", "surf-sub", "your likely time");
  const start = async () => {
    try {
      const d = await ask("/__app/predict", { map });
      title.hidden = box.hidden = !!d.none;
      if (!d.none) box.replaceChildren(...says(d).map((t) => el("p", "surf-all-note", t)));
    } catch (err) {
      box.replaceChildren(el("p", "surf-all-note", `couldn't work it out right now :( ${err.message}`), button("more", "[try again]", start));
    }
  };
  return { all: [title, box], start };
}
