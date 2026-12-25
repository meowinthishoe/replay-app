// The players followed, in the page: their cards (on /surf?following, and under my stats), and the [☆ follow] buttons.
// Which players and what's new comes from the app (src/following.js), at /__app/following.
const { app, part } = document.documentElement.dataset;
const $ = (id) => document.getElementById(id);
const el = (tag, className = "", ...kids) => {
  const n = document.createElement(tag);
  if (className) n.className = className;
  n.append(...kids);
  return n;
};
const button = (className, text, does) => {
  const b = el("button", className, text);
  b.type = "button";
  b.addEventListener("click", does);
  return b;
};
const link = (className, text, href, title = "") => Object.assign(el("a", className, text), { href, title });
const fmt = (n) => Number(n).toLocaleString("en-US");
const chip = (text, more = "") => el("span", `surf-chip ${more}`.trim(), text);
const NAMES = { momentum: "momentum mod", ksf: "ksf" };

let now = null; // what the app said last
const views = []; // what to draw again when that changes
async function say(what = null) {
  const res = await fetch("/__app/following", what ? { method: "POST", body: JSON.stringify(what) } : {});
  const d = await res.json();
  if (!d?.people) throw new Error(d?.error || "no answer");
  now = d;
  mirror(d.list);
  for (const draw of views) draw();
  return d.said;
}

// ── the site's own [☆ follow] on a Momentum player: it keeps a list in the page's storage and draws from it ──
const KEY = "surf-following";
const stored = () => {
  try {
    const list = JSON.parse(localStorage.getItem(KEY) || "[]");
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
};
export function mirror(list) {
  const mine = JSON.stringify((list || []).filter((p) => p.id != null).map(({ id, alias, avatar, seen }) => ({ id, alias, avatar, seen })));
  if (JSON.stringify(stored()) === mine) return;
  localStorage.setItem(KEY, mine);
  dispatchEvent(new StorageEvent("storage", { key: KEY })); // (the site's code reads it again)
}
// (looked at on the way down, as what was pressed is drawn again by its own click; its list has changed right after)
addEventListener("click", (ev) => {
  const b = ev.target.closest?.(".mm-follow-btn"), id = Number(b?.dataset.id);
  if (b && now) setTimeout(() => {
    const p = stored().find((x) => x.id === id), was = now.list?.some((x) => x.id === id);
    if (!!p !== !!was) say(p ? { follow: { id, alias: p.alias, avatar: p.avatar } } : { unfollow: { id } }).catch(() => mirror(now.list));
  });
}, true);

// ── the same on ksf's players, whose pages have none ──
function ksfButton(head) {
  const steam = /^https:\/\/ksf\.surf\/players\/(STEAM_[\d:]+)$/.exec(head.querySelector("a.mm-vs-name")?.href)?.[1];
  if (!steam || head.querySelector(".app-follow-btn")) return;
  const name = head.querySelector(".mm-vs-name").textContent, avatar = head.querySelector("img")?.src || null;
  const on = () => !!now?.list?.some((p) => p.steam === steam);
  const b = button("more app-follow-btn", "", async () => {
    b.disabled = true;
    const said = await say(on() ? { unfollow: { steam } } : { follow: { steam, name, avatar } }).catch(() => ({ error: "couldn't do that, try again" }));
    b.disabled = false;
    if (said?.error) b.title = b.lastChild.textContent = ` ${said.error}]`;
  });
  const draw = () => {
    const star = el("span", "mm-follow-star", on() ? "★" : "☆");
    star.setAttribute("aria-hidden", "true");
    b.replaceChildren("[", star, on() ? " following]" : " follow]");
    b.setAttribute("aria-pressed", String(on()));
    b.setAttribute("aria-label", `follow ${name}`);
    b.title = on() ? `you follow ${name}: their new pbs show up under “following”. press again to unfollow` : `follow ${name}: their new pbs, on ksf and momentum mod, show up under “following”`;
  };
  draw();
  views.push(draw);
  head.querySelector(".mm-vs-who-text").after(b);
}

// ── the cards ──
function ago(ms) {
  const s = Math.max(0, (Date.now() - ms) / 1000);
  for (const [each, word] of [[86400 * 365, "y"], [86400 * 30, "mo"], [86400, "d"], [3600, "h"], [60, "min"]]) if (s >= each) return `${Math.floor(s / each)} ${word} ago`;
  return "just now";
}
const short = (secs) => `${secs.toFixed(3).replace(/\.?0+$/, "")} s`;
function picture(src, map) {
  const box = el("div", "surf-thumb", el("span", "surf-thumb-text", map.replace(/^surf_/, "")));
  if (!src) return box;
  const img = Object.assign(new Image(), { alt: "", decoding: "async", loading: "lazy" });
  img.addEventListener("load", () => box.classList.add("loaded"));
  img.addEventListener("error", () => img.remove());
  img.src = src;
  box.append(img);
  return box;
}
function pb(p, r, lead) {
  const li = el("li", `surf-follow-pb${lead ? " lead" : ""}${r.isNew ? " new" : ""}`), okay = /^[\w.-]{1,64}$/.test(r.map || "");
  const href = !okay ? null : r.game === "ksf" ? `https://ksf.surf/maps/${encodeURIComponent(r.map)}` : `/surf/map/${r.map.toLowerCase()}?player=${p.id}`;
  const about = r.game === "ksf" ? `${r.map} on ksf.surf, in the browser` : `${r.map}: its page, with ${p.name}'s pb`;
  const map = href ? link("surf-follow-map", r.map, href, about) : el("span", "surf-follow-map", r.map || "a map");
  const pic = href ? link("surf-follow-pic-link", picture(r.image, r.map), href) : picture(r.image, r.map || "");
  if (href) pic.tabIndex = -1, pic.setAttribute("aria-hidden", "true");
  let place = null;
  if (r.rank === 1) place = Object.assign(chip("wr", "surf-follow-wr"), { title: "the world record" });
  else if (r.rank) {
    place = Object.assign(chip(`#${fmt(r.rank)}`, "dim"), { title: `rank ${fmt(r.rank)}${r.total ? ` of ${fmt(r.total)}` : ""} on ${r.map}` });
    if (lead && r.total) place.append(el("span", "surf-chip-of", ` /${fmt(r.total)}`));
  } else if (r.group) place = Object.assign(chip(r.group, "dim"), { title: `group ${r.group.slice(1)} on ${r.map}` });
  const when = el("span", "surf-follow-when", ago(r.date));
  when.title = new Date(r.date).toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" }).toLowerCase();
  const time = el("span", "surf-follow-time", r.time || "");
  let vs = null;
  if (app !== "nobody" && typeof r.vs?.diff === "number") {
    const d = r.vs.diff;
    vs = d > 0 ? chip(`beat me by ${short(d)}`, "surf-follow-beat") : d < 0 ? chip(`${short(-d)} behind me`, "dim") : chip("tied my time", "dim");
    vs.title = `${r.time} vs my ${r.vs.time}`;
  }
  const line = (...kids) => el("div", "surf-follow-line", ...kids.filter(Boolean));
  if (lead) {
    const watch = r.game === "momentum" && okay && link("app-watch", "watch ▶", `/replay/${r.map.toLowerCase()}?user=${p.id}`, "their replay, in 3d");
    li.append(pic, el("div", "surf-follow-body", line(map, r.tier != null && chip(`t${r.tier}`, "dim"), r.beta && chip("beta", "dim"), when), line(time, place, vs, watch)));
  } else {
    if (vs) li.title = vs.textContent;
    li.append(pic, el("div", "surf-follow-body", line(map, time, place, when)));
  }
  return li;
}
const NEW = 4, opened = new Set(); // new pbs of a game on a card at first (without any: only the newest one) · the games whose others are open, too
function game(p, g) {
  const who = encodeURIComponent(g.game === "ksf" ? p.steam : p.id);
  const stats = g.game === "ksf" ? `/surf?ksf=player&ksf-stats=${who}` : `/surf?stats=${who}&alone`, compare = g.game === "ksf" ? `/surf?ksf=compare&ksf-compare=${who}` : `/surf?compare=${who}&alone`;
  const head = el("div", "app-follow-game", el("h4", "", NAMES[g.game]), link("surf-follow-act", "stats", stats, `${p.name}'s ${NAMES[g.game]} stats`));
  if (app !== "nobody") head.append(link("surf-follow-act", "compare", compare, `${p.name} and me on ${NAMES[g.game]}`));
  const list = el("ul", "surf-follow-pbs"), at = `${p.key} ${g.game}`, few = g.news ? Math.min(g.news, NEW) : 1, left = g.pbs.length - few;
  // (nothing to list: said beside the game's name)
  if (!g.pbs.length) head.firstChild.append(el("span", "app-follow-none", ` · ${g.waiting ? "looking…" : g.failed ? "couldn't look now :(" : "no pbs yet"}`));
  const more = button("surf-follow-act", "", () => {
    if (!opened.delete(at)) opened.add(at);
    draw();
  });
  more.dataset.at = `more ${at}`;
  const draw = () => {
    const all = opened.has(at), shown = all ? g.pbs : g.pbs.slice(0, few);
    more.textContent = all ? "less" : g.news > few ? `+${g.news - few} new` : `+${left} more`;
    more.title = all ? "only the newest" : `${left} more of ${p.name}'s pbs on ${NAMES[g.game]}`;
    more.setAttribute("aria-label", more.title);
    more.setAttribute("aria-expanded", String(all));
    list.replaceChildren(...shown.flatMap((r, i) => [g.news && i === g.news && el("li", "surf-follow-earlier", "before that"), pb(p, r, i === 0)].filter(Boolean)));
  };
  draw();
  if (left > 0) head.firstChild.after(more);
  return el("section", "", head, list);
}
// (on their own page it's said, with a way back)
let tell = null;
async function leave(p) {
  const { seen } = now.list?.find((x) => (p.id != null && x.id === p.id) || (p.steam && x.steam === p.steam)) || {};
  try {
    await say({ unfollow: p.key });
    tell?.(`you don't follow ${p.name} any more. `, button("more", "[undo]", () => say({ follow: { id: p.id, steam: p.steam, name: p.name, avatar: p.avatar, seen } }).then(() => tell(`you follow ${p.name} again`), () => tell("couldn't do that, try again"))));
  } catch {
    tell?.("couldn't do that, try again");
  }
}
function card(p) {
  const li = el("li", `surf-follow-who${p.news ? " has-new" : ""}`), top = el("div", "surf-follow-top");
  const name = link("surf-follow-name", "", p.id != null ? `/surf?stats=${p.id}&alone` : `/surf?ksf=player&ksf-stats=${encodeURIComponent(p.steam)}`, `${p.name}'s stats`);
  if (p.avatar) {
    const img = Object.assign(new Image(), { className: "surf-follow-pic", alt: "" });
    img.addEventListener("error", () => img.remove());
    img.src = p.avatar;
    name.append(img);
  }
  name.append(el("span", "surf-follow-alias", p.name));
  name.dataset.at = p.key;
  const un = button("more surf-follow-un", "", () => leave(p));
  un.append(el("span", "mm-follow-star", "★"), el("span", "surf-follow-un-text", " unfollow"));
  un.setAttribute("aria-label", `unfollow ${p.name}`);
  un.dataset.at = `un ${p.key}`;
  top.append(name, ...(p.news ? [chip(`${p.news} new`, "surf-follow-count")] : []), un);
  li.append(top, ...p.games.map((g) => game(p, g)));
  if (!p.games.length) li.append(el("p", "surf-follow-note", "no surf pbs on momentum mod or ksf yet"));
  return li;
}
// box: where they go · alone: on their own page (else it's a part of my stats, there only while somebody is followed)
function cards(box, alone) {
  box.classList.add("surf-follow", "app-follow");
  const head = el("div", "surf-follow-head"), list = el("ul", "surf-follow-list"), kept = new Map(); // key → { as, li }: a card that says the same stays
  box.append(head, list);
  let inSight = false;
  const look = () => inSight && now?.unseen && document.visibilityState === "visible" && say({ look: true }).catch(() => {});
  new IntersectionObserver(([e]) => ((inSight = e.isIntersecting), look())).observe(list);
  document.addEventListener("visibilitychange", look);
  views.push(() => {
    const at = box.contains(document.activeElement) ? document.activeElement.dataset.at : null, { people, fresh, checking } = now;
    box.hidden = !people.length;
    const title = alone ? [] : [el("h3", "surf-sub", "following")];
    head.replaceChildren(...title, el("span", "surf-follow-n", `${people.length} player${people.length === 1 ? "" : "s"}${checking ? " · looking for new pbs…" : ""}`));
    if (fresh) head.append(el("span", "surf-follow-fresh", `${fresh} new since last time`), Object.assign(button("more", "[mark as seen]", () => say({ seen: true }).catch(() => {})), { title: "stop showing these as new" }));
    else if (!alone) head.append(link("more", "[follow someone]", "/surf?following"));
    const lis = people.map((p) => {
      const as = JSON.stringify(p), had = kept.get(p.key);
      if (had?.as === as) return had.li;
      const li = card(p);
      kept.set(p.key, { as, li });
      return li;
    });
    if (lis.length !== list.children.length || lis.some((li, i) => list.children[i] !== li)) list.replaceChildren(...lis);
    if (at) (list.querySelector(`[data-at="${CSS.escape(at)}"]`) || $("follow-q") || box.querySelector(".surf-follow-name"))?.focus();
    look();
  });
}

// who of them is on a ksf server right now (ksf's own list, a minute or so old), over the cards
function online(list) {
  const box = el("ul", "lib-list app-online"), EVERY = 60000;
  box.setAttribute("aria-label", "on ksf right now");
  list.before(box);
  let friends = [], asked = 0, who = "";
  const draw = () => {
    box.hidden = !friends.length;
    box.replaceChildren(...friends.map((f) => {
      const join = Object.assign(link("mm-vs-go", "join", `steam://connect/${f.address}`, `opens the game and joins ${f.name}`), { target: "_blank" });
      join.setAttribute("aria-label", `join ${f.who} on ${f.name}`);
      const been = f.minutes < 1 ? "just got on" : f.minutes < 60 ? `for ${f.minutes} min` : `for ${Math.floor(f.minutes / 60)} h${f.minutes % 60 ? ` ${f.minutes % 60} min` : ""}`;
      return el("li", "lib-row", el("span", "app-online-dot", "●"), el("b", "", f.who), el("span", "lib-date", "is on"), link("lib-map", f.map, `/surf/ksf-maps?q=${encodeURIComponent(f.map)}`, `${f.map} on ksf`), ...(f.tier == null ? [] : [chip(`t${f.tier}`, "dim")]), el("span", "lib-date", [f.name, f.players != null && `${f.players} player${f.players === 1 ? "" : "s"}`, been].filter(Boolean).join(" · ")), el("span", "lib-do", join));
    }));
  };
  const look = async () => {
    if (document.visibilityState !== "visible" || !now?.people.length || Date.now() - asked < EVERY - 1000) return;
    asked = Date.now();
    ({ friends = [] } = await (await fetch("/__app/servers")).json().catch(() => ({})));
    draw();
  };
  setInterval(() => look().catch(() => {}), EVERY);
  document.addEventListener("visibilitychange", () => look().catch(() => {}));
  // (somebody new is followed, or somebody isn't any more)
  views.push(() => {
    const is = now.people.map((p) => p.key).join();
    if (is === who) return;
    who = is;
    asked = 0;
    friends = friends.filter((f) => now.people.some((p) => p.key === f.key));
    draw();
    look().catch(() => {});
  });
}

// ── /surf?following: who to follow ──
function form() {
  const q = $("follow-q"), note = $("follow-say"), picks = $("follow-picks"), go = $("follow-form").querySelector("button");
  tell = (...what) => {
    note.replaceChildren(...what);
    note.hidden = !note.textContent;
  };
  let asked = 0;
  const follow = async (who) => {
    const mine = ++asked, inPicks = picks.contains(document.activeElement);
    go.disabled = true;
    picks.hidden = true;
    if (inPicks) q.focus(); // (what was pressed is gone)
    tell("looking…");
    const said = await say({ follow: who }).catch(() => ({ error: "couldn't look that up, try again" }));
    if (mine !== asked) return;
    go.disabled = false;
    if (said?.followed) {
      const p = now.people.find((x) => x.key === said.followed);
      q.value = "";
      return tell(`you ${said.already ? "already " : ""}follow ${p?.name || "them"}${said.already ? "" : ": what they set from now on shows up as new"}`);
    }
    tell(said?.matches ? "which one?" : said?.error || "couldn't find them");
    picks.replaceChildren(...(said?.matches || []).map((m) => {
      const b = button("mm-vs-match", "", () => follow({ id: m.id, alias: m.alias, avatar: m.avatar }));
      if (m.avatar) {
        const img = Object.assign(new Image(), { className: "mm-vs-match-pic", alt: "" });
        img.addEventListener("error", () => img.remove());
        img.src = m.avatar;
        b.append(img);
      }
      b.append(el("span", "mm-vs-match-text", el("span", "mm-vs-match-name", m.alias), el("span", "mm-vs-match-sub", m.about || "")));
      return el("li", "", b);
    }));
    picks.hidden = !said?.matches;
  };
  $("follow-form").addEventListener("submit", (ev) => {
    ev.preventDefault();
    if (go.disabled) return;
    if (q.value.trim()) return follow(q.value);
    tell("put in a name, a link to their profile or a steam id");
    q.focus();
  });
  q.focus();
}

export function start() {
  const own = $("follow-box");
  if (own) {
    form();
    cards(own, true);
    online(own);
    views.push(() => {
      if (!now.people.length && $("follow-say").hidden) own.hidden = true;
    });
  } else {
    // under my stats: momentum mod's half where the site has its own, ksf's under what I played last
    const box = el("div"), under = part === "momentum" ? $("surf-follow") : part === "mine" ? $("ksf-error") : null;
    box.hidden = true;
    if (under) under.after(box), cards(box, false);
    const ksf = $("ksf-tools");
    if (ksf) new MutationObserver(() => ksf.querySelectorAll(":is(#ksf-stats-out, #ksf-compare-out) .mm-vs-who").forEach(ksfButton)).observe(ksf, { childList: true, subtree: true });
  }
  addEventListener("app-following", () => say().catch(() => {}));
  // (the first time: who was followed before the app kept the list)
  const first = () => say("following" in document.documentElement.dataset ? null : { import: stored() });
  first().catch(() => {
    if (!own) return;
    tell("couldn't get who you follow. ", button("more", "[try again]", () => first().then(() => tell(""), () => {})));
  });
}
