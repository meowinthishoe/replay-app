// The sidebar and the settings. window.surf (preload.cjs) is the way to the app itself (src/main.js).
import { ZONES } from "../day.js";
import { keysOf } from "../hotkey.js";
import { partOf } from "../links.js";
import { PAGES, cleanNav, fullName, rail, sidebar } from "../sidebar.js";
import { icon } from "./icons.js";

const $ = (id) => document.getElementById(id);
const el = (tag, props = {}, ...kids) => {
  const n = Object.assign(document.createElement(tag), props);
  n.append(...kids);
  return n;
};
let shown = null; // what's open over the page
const picture = (src) => (typeof src === "string" && src.startsWith("https://") ? [el("img", { src, alt: "" })] : []);

// ── pages ──
const pageAt = (path) => {
  const [p, search = ""] = path.split("?"), q = new URLSearchParams(search);
  if (p.startsWith("/replayanalyzer")) return "analyzer";
  if (p.startsWith("/port")) return "port";
  if (/^\/surf\/maps?(?:\/|$)/.test(p) || q.has("map-page")) return "maps";
  if (/^\/surf\/ksf-maps?(?:\/|$)/.test(p) || q.has("ksf-map")) return "ksf-maps";
  if (!p.startsWith("/surf")) return null; // (a replay)
  if (partOf(path) !== "momentum") return `ksf-${partOf(path)}`;
  for (const [k, name] of [["since", "since"], ["following", "following"], ["rivals", "rivals"], ["tonight", "tonight"], ["map-lists", "lists"], ["my-replays", "replays"], ["faster", "faster"], ["points-plan", "points"], ["at-risk", "risk"], ["my-level", "level"], ["my-week", "week"], ["diary", "diary"], ["year", "year"], ["ksf-servers", "ksf-servers"], ["map-of-the-day", "day"], ["tier-planner", "tiers"], ["time-played", "played"], ["notifications", "notices"], ["before-1.0", "before"], ["milestones", "milestones"], ["bonus-hunter", "hunter"], ["challenge", "challenge"], ["replay-finder", "finder"], ["compare", "compare"], ["recommend", "recommend"], ["completion", "completion"], ["in-depth", "in-depth"], ["search-my-maps", "mine"], ["find-your-stats", "player"], ["stats", "player"]]) if (q.has(k)) return name;
  return "stats";
};
// the pages, as the settings have them. With none left of one game there's nothing to switch
const unseen = el("span", { id: "unseen", hidden: true });
let navNow = null, game = "momentum";
function drawNav(nav) {
  if (JSON.stringify(nav) === navNow) return;
  navNow = JSON.stringify(nav);
  const parts = sidebar(nav);
  for (const [part, pages] of Object.entries(parts)) {
    $(part).replaceChildren(...pages.map((p) => {
      const a = el("a", { href: p.path }, part === "pinned" ? fullName(p) : p.name);
      a.dataset.page = p.id;
      if (p.id === "following") a.append(unseen);
      return a;
    }));
  }
  $("pinned").hidden = !parts.pinned.length;
  $("games").hidden = !parts.momentum.length || !parts.ksf.length;
  drawGame(game);
  if (shown === "settings") drawPages();
}
// folded: the main ones as icons
function drawRail() {
  $("rail-pages").replaceChildren(...rail(JSON.parse(navNow), game).map((pages) => el("div", {}, ...pages.map((p) => {
    const name = p.game === "momentum" ? `${p.name} (momentum mod)` : fullName(p), a = el("a", { href: p.path, title: name, ariaLabel: name, className: "icon" }, icon(p.id));
    a.dataset.page = p.id;
    return a;
  }))));
  mark();
}
let at = null; // the page that's open
function mark() {
  for (const a of $("side").querySelectorAll("a[data-page]")) a.toggleAttribute("aria-current", false), a.dataset.page === at && a.setAttribute("aria-current", "page");
  $("rail-pages").querySelector("[data-page=following]")?.classList.toggle("news", !unseen.hidden);
}
// (a very low window: not every page fits. The one that's open does)
function keepInView() {
  for (const part of ["list", "rail-pages"]) [...$(part).querySelectorAll("a[data-page][aria-current=page]")].find((a) => a.offsetHeight)?.scrollIntoView({ block: "nearest" });
}
// up and down go from page to page
$("side").addEventListener("keydown", (ev) => {
  if (ev.ctrlKey || ev.altKey || ev.metaKey || ev.shiftKey || !ev.target.matches("a")) return;
  const all = [...$("side").querySelectorAll("a")].filter((a) => a.offsetHeight), i = all.indexOf(ev.target);
  const to = { ArrowDown: i + 1, ArrowUp: i - 1, Home: 0, End: all.length - 1 }[ev.key];
  if (to === undefined) return;
  ev.preventDefault();
  all[to]?.focus();
});
$("rail-search").addEventListener("click", async () => {
  await surf.sidebar();
  draw(await surf.state());
  q.focus();
});
$("rail-settings").addEventListener("click", () => $("settings").click());
$("side").addEventListener("contextmenu", (ev) => {
  const id = ev.target.closest("a[data-page]")?.dataset.page;
  if (id) (ev.preventDefault(), surf.pageMenu(id));
});

// momentum's pages or ksf's: the ones of the page that's open, until the other game is picked
let markedAt = null;
function drawGame(to) {
  game = to;
  drawRail();
  const only = $("games").hidden && ["momentum", "ksf"].find((g) => $(g).children.length);
  for (const b of $("games").children) {
    b.setAttribute("aria-pressed", String(b.dataset.game === game));
    $(b.dataset.game).hidden = b.dataset.game !== (only || game);
  }
}
$("games").addEventListener("click", (ev) => ev.target.dataset.game && drawGame(ev.target.dataset.game));

// recent replays: this many, and with "more". (in a low window the pages need the room: only how many there are)
const roomy = matchMedia("(min-height: 800px)"), few = (n) => (roomy.matches ? 2 : n > 1 ? 0 : 1), MOST = 12;
let allRecent = false;
roomy.addEventListener("change", () => surf.state().then(draw));
new ResizeObserver(keepInView).observe($("list"));
new ResizeObserver(keepInView).observe($("rail-pages"));
$("recent-more").addEventListener("click", () => {
  allRecent = !allRecent;
  surf.state().then(draw).then(() => allRecent && $("recent").querySelector("li:last-child")?.scrollIntoView({ block: "nearest" }));
});
$("recent-clear").addEventListener("click", () => surf.forget());

function draw(s) {
  document.body.classList.toggle("folded", !s.sidebar);
  drawNav(s.nav);
  $("back").disabled = !s.back;
  $("forward").disabled = !s.forward;
  at = s.panel ? null : pageAt(s.path);
  // (only when another page is opened: whoever is looking at the other game's list isn't taken away from it)
  let moved = false;
  if (at && at !== markedAt) {
    markedAt = at;
    const its = PAGES.find((p) => p.id === at)?.game;
    if (its) drawGame(its);
    moved = true;
  }
  drawProblem(s.problem);
  unseen.hidden = !s.unseen;
  unseen.textContent = `${s.unseen} new`;
  mark();
  if (moved) keepInView();
  $("who").replaceChildren(...(s.me ? picture(s.me.avatar) : []), el("span", { textContent: s.me?.alias || "who are you?" }));
  $("who").title = s.me ? `${s.me.alias}: whose stats “my stats” are. press to change it` : "say who you are, for your own stats and pbs";
  $("recent").hidden = !s.recent.length;
  const recent = s.recent.slice(0, MOST), FEW = few(recent.length);
  $("recent-more").hidden = recent.length <= FEW;
  // (all of them are shown: nothing goes that wasn't seen)
  $("recent-clear").hidden = recent.length > FEW && !allRecent;
  $("recent-more").textContent = allRecent ? "fewer" : FEW ? `${recent.length - FEW} more` : `show ${recent.length}`;
  $("recent-more").setAttribute("aria-expanded", String(allRecent));
  $("recent-list").replaceChildren(...recent.slice(0, allRecent ? MOST : FEW).map((r) => {
    const a = el("a", { href: r.path, title: `${r.map}\n${r.about}` }, r.map, el("small", { textContent: r.about }));
    if (s.path === r.path) a.setAttribute("aria-current", "page");
    const x = el("button", { type: "button", textContent: "×", title: "take it off the list" });
    x.setAttribute("aria-label", `take ${r.map} off the list`);
    x.addEventListener("click", () => surf.forget(r.path));
    return el("li", {}, a, x);
  }));
  drawMe(s);
  drawUpdate(s.update);
  // (a part of the settings somebody asked for, once: after that it's the one that's picked here)
  if (s.settingsAt && s.settingsAt.at !== askedAt) (askedAt = s.settingsAt.at, pickTab(s.settingsAt.part));
  show(s.panel);
}
$("side").addEventListener("click", (ev) => {
  const a = ev.target.closest("a");
  if (!a) return;
  ev.preventDefault();
  surf.go(a.getAttribute("href"));
});
$("who").addEventListener("click", () => (shown === "ask" ? $("me-q").focus() : surf.changeMe()));
$("fold").addEventListener("click", () => surf.sidebar());
for (const n of ["back", "forward", "reload"]) $(n).addEventListener("click", () => surf[n]());
$("open-file").addEventListener("click", () => surf.openFile());
$("second").addEventListener("click", () => surf.screen());

// ── the search box ──
const q = $("q"), found = $("found");
let picked = -1, asked = 0;
const items = () => [...found.children];
function close() {
  found.hidden = true;
  picked = -1;
  q.setAttribute("aria-expanded", "false");
  q.removeAttribute("aria-activedescendant");
}
function pick(i) {
  picked = i;
  items().forEach((li, j) => li.setAttribute("aria-selected", String(j === i)));
  if (i < 0) q.removeAttribute("aria-activedescendant");
  else q.setAttribute("aria-activedescendant", items()[i].id);
}
function submit(text) {
  close();
  asked++;
  if (!text.trim()) return;
  q.value = "";
  surf.search(text);
}
function take(li) {
  if (!li.dataset.page) return submit(li.dataset.name);
  close();
  asked++;
  q.value = "";
  surf.page(li.dataset.page);
}
q.addEventListener("input", async () => {
  const mine = ++asked, all = await surf.suggest(q.value);
  if (mine !== asked) return;
  if (!all.length) return close();
  found.replaceChildren(...all.map(({ name, page }, i) => {
    const li = el("li", { id: `found-${i}` }, name, page ? el("small", { textContent: "page" }) : "");
    if (page) li.dataset.page = page;
    li.dataset.name = name;
    li.setAttribute("role", "option");
    li.addEventListener("mousedown", (ev) => (ev.preventDefault(), take(li)));
    return li;
  }));
  found.hidden = false;
  q.setAttribute("aria-expanded", "true");
  pick(-1);
});
q.addEventListener("keydown", (ev) => {
  const n = found.hidden ? 0 : items().length;
  if (ev.key === "Escape") return found.hidden ? (q.value = "") : close();
  if (!n || !["ArrowDown", "ArrowUp"].includes(ev.key)) return;
  ev.preventDefault();
  pick(ev.key === "ArrowDown" ? (picked + 1) % n : picked <= 0 ? n - 1 : picked - 1);
});
q.addEventListener("blur", close);
$("find").addEventListener("submit", (ev) => {
  ev.preventDefault();
  if (picked >= 0) take(items()[picked]);
  else submit(q.value);
});
surf.onFocusSearch(() => (q.focus(), q.select()));

// ── the keys, where the buttons are explained ── (src/main.js menu)
const mac = navigator.platform.startsWith("Mac"), keys = { fold: "B", "open-file": "O", settings: ",", "rail-settings": ",", "rail-search": "K", reload: "R", q: "K", back: "[", forward: "]" };
for (const [id, k] of Object.entries(keys)) {
  const said = !mac && k === "[" ? "alt+left" : !mac && k === "]" ? "alt+right" : `${mac ? "cmd" : "ctrl"}+${k.toLowerCase()}`;
  $(id).title = [$(id).title || "search", `(${said})`].join(" ");
}

// ── settings ── in parts, one at a time
const tabs = [...$("tabs").children];
let askedAt = null;
function pickTab(name) {
  const tab = tabs.find((t) => t.dataset.tab === name) || tabs[0];
  for (const t of tabs) {
    t.setAttribute("aria-selected", String(t === tab));
    t.tabIndex = t === tab ? 0 : -1;
    $(`part-${t.dataset.tab}`).hidden = t !== tab;
  }
  $("panel").scrollTo(0, 0);
  return tab;
}
pickTab();
$("tabs").addEventListener("click", (ev) => ev.target.dataset.tab && pickTab(ev.target.dataset.tab));
$("tabs").addEventListener("keydown", (ev) => {
  const i = tabs.indexOf(ev.target), n = tabs.length, to = { ArrowRight: (i + 1) % n, ArrowLeft: (i + n - 1) % n, Home: 0, End: n - 1 }[ev.key];
  if (i < 0 || to === undefined) return;
  ev.preventDefault();
  pickTab(tabs[to].dataset.tab).focus();
});
const size = (bytes) => (bytes < 1e9 ? `${Math.round(bytes / 1e6)} MB` : `${(bytes / 1e9).toFixed(1)} GB`);
async function drawSettings() {
  const s = await surf.settings();
  $("keep").value = String(s.keepGB);
  $("keep-files").value = s.keepFiles ? "yes" : "no";
  $("keep-row").hidden = !s.keepFiles;
  $("files-say").textContent = s.keepFiles ? "replays and maps you've opened stay here, so they open right away next time, even offline." : "replays and maps are deleted when you close the replay, and downloaded again the next time. your own replays, in the game's folder and downloaded ones, are never touched by this.";
  surf.used().then((bytes) => ($("used").textContent = `now: ${size(bytes)}.`)); // (every file is looked at: nothing waits for it)
  $("game").textContent = s.replaysFolder ? `“save it for the game” under a replay puts it in ${s.replaysFolder}. ported maps go in the maps folder next to it.` : "momentum mod wasn't found on this computer. choose the replays (or momtv) folder in its momentum folder and “save it for the game” under a replay puts it there, and ported maps in the maps folder next to it.";
  $("about").textContent = `surf ${s.version}`;
  $("screen-game").value = s.screenGame;
  $("overlay").checked = s.overlay.on;
  $("overlay-at").hidden = !s.overlay.on || !!s.overlay.error;
  $("overlay-url").textContent = s.overlay.url;
  $("overlay-say").textContent = s.overlay.on && s.overlay.error ? `it couldn't be started: ${s.overlay.error}` : "";
  $("start-since").checked = s.startSince;
  drawKeys(s);
  drawDiscord(s.discord);
  drawPages();
  drawAlerts(s);
  drawObs(s);
  $("keep-notices").value = String(s.keepNotices);
  $("quiet").checked = s.quiet.on;
  $("quiet-from").value = s.quiet.from;
  $("quiet-to").value = s.quiet.to;
  $("quiet-game").checked = s.quiet.game;
  $("quiet-game-row").hidden = !s.windows; // (only Windows can tell)
  $("streak").checked = s.streak.on;
  $("streak-at").value = s.streak.at;
  $("day-zone").value = s.dayZone;
  $("reports").checked = s.reports;
  $("auto-backup").checked = s.autoBackup;
  $("auto-say").textContent = s.backups.length ? `the last one: ${s.backups[0].slice(12, 22)}` : s.autoBackup ? "the first one is made a few minutes after the app starts" : "";
  $("show-backups").hidden = !s.backups.length;
}
// ── how many notifications are kept, quiet hours, days in a row, the weekly backup ──
for (const [id, change] of Object.entries({
  "keep-notices": (x) => ({ keepNotices: Number(x.value) }),
  quiet: (x) => ({ quiet: { on: x.checked } }), "quiet-from": (x) => ({ quiet: { from: x.value } }), "quiet-to": (x) => ({ quiet: { to: x.value } }), "quiet-game": (x) => ({ quiet: { game: x.checked } }),
  streak: (x) => ({ streak: { on: x.checked } }), "streak-at": (x) => ({ streak: { at: x.value } }), "auto-backup": (x) => ({ autoBackup: x.checked }),
})) $(id).addEventListener("change", (ev) => surf.set(change(ev.target)));
$("show-backups").addEventListener("click", () => surf.showBackups());
$("before").addEventListener("click", () => surf.page("before"));
// ── how the second screen looks in OBS ──
const obsParts = [...document.querySelectorAll("[data-obs]")];
function drawObs({ obs, overlay }) {
  $("obs").hidden = !overlay.on || !!overlay.error;
  for (const box of obsParts) box.checked = !obs.hide.includes(box.dataset.obs);
  for (const k of ["size", "text", "accent", "back", "solid"]) $(`obs-${k}`).value = obs[k];
  for (const k of ["size", "solid"]) $(`obs-${k}-say`).textContent = `${obs[k]}%`;
}
const obsNow = () => ({ hide: obsParts.filter((b) => !b.checked).map((b) => b.dataset.obs), ...Object.fromEntries(["size", "solid"].map((k) => [k, Number($(`obs-${k}`).value)])), ...Object.fromEntries(["text", "accent", "back"].map((k) => [k, $(`obs-${k}`).value])) });
for (const x of [...obsParts, ...["size", "text", "accent", "back", "solid"].map((k) => $(`obs-${k}`))]) x.addEventListener("change", () => surf.set({ obs: obsNow() }));
for (const k of ["size", "solid"]) $(`obs-${k}`).addEventListener("input", (ev) => ($(`obs-${k}-say`).textContent = `${ev.target.value}%`));
$("obs-reset").addEventListener("click", async () => (await surf.set({ obs: null }), drawSettings()));
// ── which pages are in the sidebar ──
function drawPages() {
  const nav = cleanNav(JSON.parse(navNow)), had = document.activeElement?.id;
  const put = (id, pinned, hidden) => surf.set({ nav: { pinned: pinned ? [...nav.pinned.filter((x) => x !== id), id] : nav.pinned.filter((x) => x !== id), hidden: hidden ? [...nav.hidden, id] : nav.hidden.filter((x) => x !== id) } });
  $("pages").replaceChildren(...[[null, "yours"], ["momentum", "momentum mod"], ["ksf", "ksf"]].map(([part, name]) => el("div", { role: "group", ariaLabel: name }, el("h3", { textContent: name }), ...PAGES.filter((p) => p.game === part).map((p) => {
    const on = !nav.hidden.includes(p.id), up = nav.pinned.includes(p.id);
    const box = el("input", { type: "checkbox", checked: on, id: `show-${p.id}` });
    box.addEventListener("change", () => put(p.id, false, !box.checked));
    const pin = el("button", { type: "button", id: `pin-${p.id}`, textContent: up ? "pinned" : "pin", ariaLabel: `pin ${fullName(p)} to the top`, ariaPressed: String(up) });
    pin.addEventListener("click", () => put(p.id, !up, false));
    return el("div", { className: "page" }, el("label", {}, box, p.name), pin);
  }))));
  $("pages-all").hidden = !nav.hidden.length;
  $("pages-all").onclick = () => surf.set({ nav: { pinned: nav.pinned, hidden: [] } });
  if (/^(?:show|pin)-/.test(had)) $(had)?.focus();
}
$("start-since").addEventListener("change", (ev) => surf.set({ startSince: ev.target.checked }));
// ── where the map of the day's day starts ──
$("day-zone").append(...ZONES.map(([zone, name]) => new Option(name, zone)));
$("day-zone").addEventListener("change", (ev) => surf.set({ dayZone: ev.target.value }));
// ── problems ──
$("reports").addEventListener("change", (ev) => surf.set({ reports: ev.target.checked }));
$("report-send").addEventListener("click", async (ev) => {
  ev.target.disabled = true;
  $("report-say").textContent = "sending…";
  const { error } = await surf.report($("report-note").value);
  ev.target.disabled = false;
  $("report-say").textContent = error ? `couldn't send it: ${error}` : "sent, thank you";
  if (!error) $("report-note").value = "";
});
let problem = null, thanked = null; // the one that's offered now, and the timer of the thanks
function drawProblem(what) {
  if (thanked || what === problem) return;
  problem = what;
  $("problem").hidden = !what;
  $("problem").title = what || "";
  $("problem").firstElementChild.textContent = "something broke";
  $("problem-send").hidden = $("problem-no").hidden = false;
  $("problem-send").disabled = false;
}
$("problem-send").addEventListener("click", async () => {
  $("problem-send").disabled = true;
  thanked = -1;
  const { error } = await surf.report("");
  $("problem").firstElementChild.textContent = error ? `couldn't send it: ${error}` : "sent, thank you";
  $("problem-send").hidden = true;
  $("problem-no").hidden = !error;
  thanked = setTimeout(async () => {
    thanked = null;
    problem = undefined;
    drawProblem((await surf.state()).problem);
  }, error ? 8000 : 3000);
});
$("problem-no").addEventListener("click", () => surf.noReport());
$("screen-game").addEventListener("change", (ev) => surf.set({ screenGame: ev.target.value }));
$("overlay").addEventListener("change", async (ev) => (await surf.set({ overlay: ev.target.checked }), drawSettings()));
$("overlay-copy").addEventListener("click", async () => {
  await surf.copy($("overlay-url").textContent);
  $("overlay-say").textContent = "copied: in OBS, add a browser source with it, 420 wide and 720 high";
});
// ── the second screen's keys: pressed once here ──
let picking = false;
function drawKeys({ screenKey, keysSay }) {
  picking = false;
  $("keys-set").textContent = screenKey ? screenKey.replace(/num/, "numpad ").toLowerCase() : "pick a key";
  $("keys-off").hidden = !screenKey;
  $("keys-say").textContent = keysSay;
}
$("keys-set").addEventListener("click", () => {
  picking = true;
  $("keys-set").textContent = "press it now…";
  $("keys-say").textContent = "like f8, or ctrl + shift + s. esc to leave it as it is";
});
$("keys-set").addEventListener("blur", () => picking && drawSettings());
$("keys-set").addEventListener("keydown", async (ev) => {
  if (!picking) return;
  ev.preventDefault();
  ev.stopPropagation();
  const keys = ev.key === "Escape" ? undefined : keysOf(ev);
  if (keys === null) return;
  if (keys?.error) return void ($("keys-say").textContent = keys.error);
  picking = false;
  if (keys) await surf.set({ screenKey: keys });
  drawSettings();
});
$("keys-off").addEventListener("click", async () => (await surf.set({ screenKey: null }), drawSettings()));
// ── discord ──
const discordParts = [...document.querySelectorAll("[data-part]")];
function drawDiscord({ on, shows, says }) {
  $("discord").checked = on;
  $("discord-parts").hidden = !on;
  for (const box of discordParts) box.checked = shows.includes(box.dataset.part);
  $("discord-say").textContent = on ? says : "";
}
// (it finds out while the settings are open: looked at again)
setInterval(async () => shown === "settings" && $("discord").checked && !document.hidden && ($("discord-say").textContent = await surf.discordSays()), 5000);
$("discord").addEventListener("change", async (ev) => (await surf.set({ discord: ev.target.checked }), drawSettings()));
for (const box of discordParts) box.addEventListener("change", async () => (await surf.set({ discordShows: discordParts.filter((b) => b.checked).map((b) => b.dataset.part) }), drawSettings()));
for (const what of ["backup", "restore"]) $(what).addEventListener("click", async () => {
  $("backup-say").textContent = "";
  $("backup-say").textContent = (await surf[what]()).said;
});
// ── notifications ──
function drawAlerts(s) {
  $("tray").checked = s.tray;
  for (const box of document.querySelectorAll("[data-alert]")) box.checked = s.alerts[box.dataset.alert] !== false;
  $("tiers").replaceChildren(...[1, 2, 3, 4, 5, 6, 7, 8].map((t) => {
    const on = s.serverTiers.includes(t), b = el("button", { type: "button", textContent: t, disabled: !s.me, title: s.me ? `tier ${t}` : "say who you are first: it has to know what you've finished" });
    b.setAttribute("aria-pressed", String(on));
    b.setAttribute("aria-label", `tier ${t}`);
    b.addEventListener("click", async () => {
      await surf.set({ serverTiers: on ? s.serverTiers.filter((x) => x !== t) : [...s.serverTiers, t].sort() });
      await drawSettings();
      $("tiers").children[t - 1].focus();
    });
    return b;
  }));
  $("server-maps").replaceChildren(...s.serverMaps.map((map) => {
    const x = el("button", { type: "button", textContent: `${map} ×`, title: "take it off the list" });
    x.setAttribute("aria-label", `take ${map} off the list`);
    x.addEventListener("click", async () => (await surf.set({ serverMaps: s.serverMaps.filter((m) => m !== map) }), drawSettings()));
    return el("li", {}, x);
  }));
  const full = s.serverMaps.length >= 30; // (src/main.js keeps this many)
  Object.assign($("server-q"), { disabled: full, placeholder: full ? "30 maps is the most" : "surf_…" });
  $("server-form").onsubmit = async (ev) => {
    ev.preventDefault();
    const typed = $("server-q").value.trim().toLowerCase().replace(/\s+/g, "_");
    if (!typed) return;
    $("server-q").value = "";
    await surf.set({ serverMaps: [...new Set([...s.serverMaps, /^surf_/.test(typed) ? typed : `surf_${typed}`])] });
    drawSettings();
  };
}
$("tray").addEventListener("change", (ev) => surf.set({ tray: ev.target.checked }));
for (const box of document.querySelectorAll("[data-alert]")) box.addEventListener("change", () => surf.set({ alert: box.dataset.alert, on: box.checked }));
$("alert-try").addEventListener("click", () => surf.tryAlert());
function drawMe({ me }) {
  $("me").replaceChildren(...(me ? [...picture(me.avatar), me.alias] : ["nobody yet"]));
  $("me-change").textContent = me ? "someone else" : "say who you are";
  $("me-forget").hidden = !me;
  $("skip").textContent = me ? "cancel" : "skip";
  $("skip-note").hidden = !!me;
}

// ── who are you? ──
function clearAsk(say = "") {
  $("me-say").textContent = say;
  $("me-picks").replaceChildren();
}
async function use(me) {
  clearAsk();
  $("me-q").value = "";
  await surf.setMe(me);
}
let look = 0;
$("me-q").addEventListener("input", () => $("me-say").textContent && clearAsk());
$("me-form").addEventListener("submit", async (ev) => {
  ev.preventDefault();
  const mine = ++look, go = $("me-form").querySelector("button");
  go.disabled = true;
  clearAsk("looking…");
  $("me-say").classList.add("busy");
  const r = await surf.findMe($("me-q").value).catch(() => ({ error: "couldn't look that up, try again" }));
  go.disabled = false;
  if (mine !== look) return; // (skipped meanwhile)
  $("me-say").classList.toggle("busy", !!r.matches);
  if (r.me) return use(r.me);
  clearAsk(r.error || "which one?");
  $("me-picks").replaceChildren(...(r.matches || []).map((m) => {
    const b = el("button", { type: "button", className: "me" }, ...picture(m.avatar), el("span", {}, m.alias, el("small", { textContent: m.about })));
    b.addEventListener("click", () => use(m));
    return el("li", {}, b);
  }));
});
const skip = () => {
  look++;
  clearAsk();
  surf.skip();
};
$("skip").addEventListener("click", skip);
$("me-change").addEventListener("click", () => surf.changeMe());
$("me-forget").addEventListener("click", () => surf.setMe(null));

// ── updates ──
function drawUpdate(u) {
  $("updates").hidden = !u?.on;
  $("update").hidden = u?.step !== "ready";
  if (!u?.on) return;
  $("update").textContent = `restart to update to ${u.version}`;
  $("update-say").textContent = {
    looking: "looking for a new version…", newest: "this is the newest version.", loading: `downloading ${u.version}: ${u.percent}%`,
    ready: `${u.version} is downloaded. it goes in when the app restarts.`, making: "a new version is being made. it's ready in a few minutes, and the app looks again by itself.", failed: "couldn't look for a new version. it tries again by itself later.",
  }[u.step] || "new versions are downloaded by themselves.";
  $("update-look").textContent = u.step === "ready" ? "restart now" : "look for one now";
  $("update-look").disabled = ["looking", "loading"].includes(u.step);
}
$("update").addEventListener("click", () => surf.restart());
$("update-look").addEventListener("click", () => ($("update").hidden ? surf.lookForUpdate() : surf.restart()));

// ── what changed ──
const day = (date) => new Date(date).toLocaleDateString("en-US", { timeZone: "UTC", month: "short", day: "numeric", year: "numeric" }).toLowerCase();
async function drawNews(all = false) {
  const { version, updated, list: every, more } = await surf.news(all);
  const list = all || updated ? every : every.slice(0, 3);
  $("news-title").textContent = updated ? "surf was updated" : "what changed";
  $("news-say").textContent = !updated ? "" : list.length > 1 ? `you have ${version} now. here's what's new in the last ${list.length} versions, newest first.` : `you have ${version} now. here's what's new.`;
  $("news-list").replaceChildren(...list.map((v) => el("section", {},
    el("h2", {}, v.version, el("small", { textContent: day(v.date) })),
    el("ul", {}, ...v.changes.map((c) => el("li", { textContent: c }))))));
  $("news-all").hidden = !more && list.length === every.length;
}
$("news-open").addEventListener("click", () => surf.panel("news"));
$("news-done").addEventListener("click", () => surf.panel(null));
$("news-all").addEventListener("click", () => drawNews(true));

// ── what's open over the page ──
function show(name) {
  if (name === shown) return;
  shown = name;
  $("panel").hidden = name !== "settings";
  $("ask").hidden = name !== "ask";
  $("news").hidden = name !== "news";
  for (const b of ["settings", "rail-settings"]) $(b).setAttribute("aria-expanded", String(name === "settings"));
  if (name === "settings") drawSettings(), tabs.find((t) => t.tabIndex === 0).focus();
  if (name === "news") drawNews(), $("news").scrollTo(0, 0);
  if (name === "ask") $("me-q").focus();
}
$("settings").addEventListener("click", () => surf.panel(shown === "settings" ? null : "settings"));
$("done").addEventListener("click", () => surf.panel(null));
addEventListener("keydown", (ev) => {
  if (ev.key !== "Escape" || ev.target === q || !shown) return;
  if (shown === "ask") skip();
  else surf.panel(null);
});
$("keep").addEventListener("change", async (ev) => (await surf.set({ keepGB: Number(ev.target.value) }), drawSettings()));
$("keep-files").addEventListener("change", async (ev) => (await surf.set({ keepFiles: ev.target.value === "yes" }), drawSettings()));
$("clear").addEventListener("click", async () => (await surf.clearFiles(), drawSettings()));
$("game-pick").addEventListener("click", async () => (await surf.pickReplaysFolder(), drawSettings()));

surf.onState(draw);
surf.state().then(draw);
