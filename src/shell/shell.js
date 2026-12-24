// The sidebar and the settings. window.surf (preload.cjs) is the way to the app itself (src/main.js).
import { partOf } from "../links.js";

const $ = (id) => document.getElementById(id);
const el = (tag, props = {}, ...kids) => {
  const n = Object.assign(document.createElement(tag), props);
  n.append(...kids);
  return n;
};
const picture = (src) => (typeof src === "string" && src.startsWith("https://") ? [el("img", { src, alt: "" })] : []);

// ── pages ──
const pageAt = (path) => {
  const [p, search = ""] = path.split("?"), q = new URLSearchParams(search);
  if (p.startsWith("/replayanalyzer")) return "analyzer";
  if (p.startsWith("/port")) return "port";
  if (/^\/surf\/maps?(?:\/|$)/.test(p) || q.has("map-page")) return "maps";
  if (/^\/surf\/ksf-maps?(?:\/|$)/.test(p)) return "ksf-maps";
  if (!p.startsWith("/surf")) return null; // (a replay)
  if (partOf(path) !== "momentum") return `ksf-${partOf(path)}`;
  for (const [k, name] of [["following", "following"], ["rivals", "rivals"], ["tonight", "tonight"], ["my-replays", "replays"], ["faster", "faster"], ["diary", "diary"], ["year", "year"], ["ksf-servers", "ksf-servers"], ["replay-finder", "finder"], ["compare", "compare"], ["recommend", "recommend"], ["completion", "completion"], ["in-depth", "in-depth"], ["search-my-maps", "mine"], ["find-your-stats", "player"], ["stats", "player"]]) if (q.has(k)) return name;
  return "stats";
};
// momentum's pages or ksf's: the ones of the page that's open, until the other game is picked
let markedAt = null;
function drawGame(game) {
  for (const b of $("games").children) {
    b.setAttribute("aria-pressed", String(b.dataset.game === game));
    $(b.dataset.game).hidden = b.dataset.game !== game;
  }
}
$("games").addEventListener("click", (ev) => ev.target.dataset.game && drawGame(ev.target.dataset.game));

const FEW = 3, MOST = 12; // recent replays: this many, and with "more"
let allRecent = false;
$("recent-more").addEventListener("click", () => {
  allRecent = !allRecent;
  surf.state().then(draw);
});

function draw(s) {
  document.body.classList.toggle("folded", !s.sidebar);
  $("back").disabled = !s.back;
  $("forward").disabled = !s.forward;
  const at = s.panel ? null : pageAt(s.path);
  for (const a of $("nav").querySelectorAll("a")) a.toggleAttribute("aria-current", false), a.dataset.page === at && a.setAttribute("aria-current", "page");
  // (only when another page is opened: whoever is looking at the other game's list isn't taken away from it)
  if (at && at !== markedAt) {
    markedAt = at;
    const game = $("nav").querySelector(`[data-page="${at}"]`)?.closest("#momentum, #ksf");
    if (game) drawGame(game.id);
  }
  $("unseen").hidden = !s.unseen;
  $("unseen").textContent = `${s.unseen} new`;
  $("who").replaceChildren(...(s.me ? [...picture(s.me.avatar), s.me.alias] : ["say who you are"]));
  $("who").title = s.me ? "whose stats “my stats” are: press to change it" : "for your own stats and pbs";
  $("recent").hidden = !s.recent.length;
  const recent = s.recent.slice(0, MOST);
  $("recent-more").hidden = recent.length <= FEW;
  $("recent-more").textContent = allRecent ? "show fewer" : `${recent.length - FEW} more`;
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
q.addEventListener("input", async () => {
  const mine = ++asked, names = await surf.suggest(q.value);
  if (mine !== asked) return;
  if (!names.length) return close();
  found.replaceChildren(...names.map((name, i) => {
    const li = el("li", { id: `found-${i}`, textContent: name });
    li.setAttribute("role", "option");
    li.addEventListener("mousedown", (ev) => (ev.preventDefault(), submit(name)));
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
  submit(picked >= 0 ? items()[picked].textContent : q.value);
});
surf.onFocusSearch(() => (q.focus(), q.select()));

// ── settings ──
const size = (bytes) => (bytes < 1e9 ? `${Math.round(bytes / 1e6)} MB` : `${(bytes / 1e9).toFixed(1)} GB`);
async function drawSettings() {
  const s = await surf.settings();
  $("keep").value = String(s.keepGB);
  $("used").textContent = `now: ${size(s.used)}.`;
  $("game").textContent = s.replaysFolder ? `“save it for the game” under a replay puts it in ${s.replaysFolder}. ported maps go in the maps folder next to it.` : "momentum mod wasn't found on this computer. choose the replays (or momtv) folder in its momentum folder and “save it for the game” under a replay puts it there, and ported maps in the maps folder next to it.";
  $("about").textContent = `surf ${s.version}`;
  $("overlay").checked = s.overlay.on;
  $("overlay-at").hidden = !s.overlay.on || !!s.overlay.error;
  $("overlay-url").textContent = s.overlay.url;
  $("overlay-say").textContent = s.overlay.on && s.overlay.error ? `it couldn't be started: ${s.overlay.error}` : "";
  drawAlerts(s);
}
$("overlay").addEventListener("change", async (ev) => (await surf.set({ overlay: ev.target.checked }), drawSettings()));
$("overlay-copy").addEventListener("click", async () => {
  await surf.copy($("overlay-url").textContent);
  $("overlay-say").textContent = "copied: in OBS, add a browser source with it, 420 wide and 720 high";
});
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
  $("server-form").onsubmit = async (ev) => {
    ev.preventDefault();
    const typed = $("server-q").value.trim().toLowerCase();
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
$("me-form").addEventListener("submit", async (ev) => {
  ev.preventDefault();
  const mine = ++look, go = $("me-form").querySelector("button");
  go.disabled = true;
  clearAsk("looking…");
  const r = await surf.findMe($("me-q").value).catch(() => ({ error: "couldn't look that up, try again" }));
  go.disabled = false;
  if (mine !== look) return; // (skipped meanwhile)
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
    ready: `${u.version} is downloaded. it goes in when the app restarts.`, failed: "couldn't look for a new version. it tries again by itself later.",
  }[u.step] || "new versions are downloaded by themselves.";
  $("update-look").textContent = u.step === "ready" ? "restart now" : "look for one now";
  $("update-look").disabled = ["looking", "loading"].includes(u.step);
}
$("update").addEventListener("click", () => surf.restart());
$("update-look").addEventListener("click", () => ($("update").hidden ? surf.lookForUpdate() : surf.restart()));

// ── what changed ──
const day = (date) => new Date(date).toLocaleDateString("en-US", { timeZone: "UTC", month: "short", day: "numeric", year: "numeric" }).toLowerCase();
async function drawNews(all = false) {
  const { version, updated, list, more } = await surf.news(all);
  $("news-title").textContent = updated ? "surf was updated" : "what changed";
  $("news-say").textContent = !updated ? "" : list.length > 1 ? `you have ${version} now. here's what's new in the last ${list.length} versions, newest first.` : `you have ${version} now. here's what's new.`;
  $("news-list").replaceChildren(...list.map((v) => el("section", {},
    el("h2", {}, v.version, el("small", { textContent: day(v.date) })),
    el("ul", {}, ...v.changes.map((c) => el("li", { textContent: c }))))));
  $("news-all").hidden = !more;
}
$("news-open").addEventListener("click", () => surf.panel("news"));
$("news-done").addEventListener("click", () => surf.panel(null));
$("news-all").addEventListener("click", () => drawNews(true));

// ── what's open over the page ──
let shown = null;
function show(name) {
  if (name === shown) return;
  shown = name;
  $("panel").hidden = name !== "settings";
  $("ask").hidden = name !== "ask";
  $("news").hidden = name !== "news";
  $("settings").setAttribute("aria-expanded", String(name === "settings"));
  if (name === "settings") drawSettings();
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
$("clear").addEventListener("click", async () => (await surf.clearFiles(), drawSettings()));
$("game-pick").addEventListener("click", async () => (await surf.pickReplaysFolder(), drawSettings()));

surf.onState(draw);
surf.state().then(draw);
