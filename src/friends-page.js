// Me and the players I follow on one map, the fastest first: on a map's page (records-page.js).
import { ask, button, chip, choices, clock, day, el, fmt, link, many, signed, stored } from "/__app/kit.js";

const KEY = "app-friends-game";
export function friends(map) {
  const pick = el("div", "surf-sort"), note = el("p", "surf-all-note"), list = el("ol", "lib-list friends"), title = el("h2", "surf-sub", "you and who you follow"), all = [title, pick, note, list];
  let turn = 0;
  pick.setAttribute("role", "group");
  pick.setAttribute("aria-label", "game");
  note.setAttribute("role", "status");
  const show = async (game) => {
    const mine = ++turn;
    list.replaceChildren();
    note.textContent = "looking at everybody's times…";
    const d = await ask("/__app/friends", { map, game }).catch((err) => ({ error: err.message }));
    if (mine !== turn) return;
    if (d.missing) return void (note.textContent = "this map isn't on momentum mod");
    if (d.error) return note.replaceChildren("couldn't look at the times right now. ", button("more", "[try again]", () => show(game)));
    const me = d.rows.find((r) => r.me), top = d.rows[0];
    list.replaceChildren(...d.rows.map((r, i) => el("li", `lib-row${r.me ? " on" : ""}`, el("b", "friends-place", String(i + 1)), link("lib-map", r.me ? "you" : r.name, game === "ksf" ? `/surf?ksf-stats=${encodeURIComponent(r.steam)}` : `/surf?stats=${r.id}&alone`, `${r.name}'s stats`), el("span", "lib-time", clock(r.time)),
      r.rank ? chip(r.rank === 1 ? "wr" : `#${fmt(r.rank)}`) : r.group && chip(r.group), el("span", "lib-date", [me && !r.me ? `${signed(r.time - me.time)} on you` : !me && i ? signed(r.time - top.time) : "", r.date && day(r.date, false)].filter(Boolean).join(" · ")),
      r.hash && el("span", "lib-do", link("more", "[watch ▶]", `/replay/${encodeURIComponent(map)}?run=${r.hash}`)))));
    note.textContent = [d.rows.length ? "" : "none of you has finished it here yet", d.rows.length && d.without.length ? `not finished yet: ${d.without.slice(0, 8).join(", ")}${d.without.length > 8 ? ` and ${d.without.length - 8} more` : ""}` : "", d.failed && `${many(d.failed, "player")} couldn't be asked right now`].filter(Boolean).join(". ");
  };
  const first = stored(KEY) === "ksf" ? "ksf" : "momentum";
  choices(pick, [["momentum", "momentum mod"], ["ksf", "ksf"]], first, (k) => {
    try {
      localStorage.setItem(KEY, k);
    } catch {}
    show(k);
  });
  return { all, start: () => show(first) };
}
