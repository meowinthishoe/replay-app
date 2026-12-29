// The app's window: a sidebar (src/shell) next to the site's surf pages. Those come from the copy in site/ and are
// answered on this computer (src/backend.js), at the site's own address, so their links work anywhere.
import { createReadStream, mkdirSync, readFileSync, statSync } from "node:fs";
import { mkdir, readFile, rm, stat, writeFile } from "node:fs/promises";
import { basename, join, sep } from "node:path";
import { Readable } from "node:stream";
import { homedir, release } from "node:os";
import { fileURLToPath } from "node:url";
import { BrowserWindow, Menu, Notification, Tray, WebContentsView, app, clipboard, dialog, globalShortcut, ipcMain, nativeImage, nativeTheme, powerMonitor, screen, session, shell, utilityProcess } from "electron";
import { Alerts } from "./alerts.js";
import { Backend } from "./backend.js";
import { Before, EVERY, LIMIT } from "./before.js";
import { LEVELS } from "./challenge.js";
import { PAGE_KEYS, Weekly, backup, readBackup } from "./backup.js";
import { cleanRules, isZone } from "./day.js";
import { APP as DISCORD_APP, Discord, PARTS, activityOf } from "./discord.js";
import { Files } from "./files.js";
import { Following, keyOf } from "./following.js";
import { GAMES, KsfNow } from "./ksf-now.js";
import { DAYS, sweep } from "./clean.js";
import { clock } from "./clock.js";
import { isKeys } from "./hotkey.js";
import { Grab } from "./grab.js";
import { Library, same } from "./library.js";
import { SCHEME, destination, isAppLink, isAppPath, isOwnRun, isPort, isReplay, isSite, ksfMapPage, needsMe, placed, portPath, suggest, withPlayer } from "./links.js";
import { Lists } from "./lists.js";
import { Look } from "./look.js";
import { Mine } from "./mine.js";
import { Moments } from "./moments.js";
import { SITE } from "./net.js";
import { KEEPS, Notices } from "./notices.js";
import { cleanLook } from "./obs.js";
import { Overlay } from "./overlay.js";
import { pageFile, pageOf } from "./pages.js";
import { Pictures } from "./pictures.js";
import { playing } from "./playing.js";
import { LIST, PortList } from "./port-list.js";
import { gameFolder, portHeaders, portSource, putPort } from "./port.js";
import { Ported, names, version } from "./ported.js";
import { Practice } from "./practice.js";
import { TIME, gameOpen, isQuiet } from "./quiet.js";
import { Settings, withRecent } from "./settings.js";
import { Since } from "./since.js";
import { cleanNav, fullName, pageNamed, pageOfId, suggestPages } from "./sidebar.js";
import { CHANGES, missed } from "./news.js";
import { recap } from "./recap.js";
import { Reports, isAnswer, pageName } from "./reports.js";
import { CONNECT, friendsOn, serversIn } from "./servers.js";
import { dayOf } from "./session.js";
import { momentumReplays, replaysIn } from "./steam.js";
import { Study } from "./study.js";
import { afterCrash, stopped, wrongWith } from "./trouble.js";
import { Updates, updaterFor } from "./updates.js";

const here = (file) => fileURLToPath(new URL(file, import.meta.url));
const mac = process.platform === "darwin";
const SIDEBAR = 236, RAIL = 44;
const OWNER = JSON.parse(readFileSync(here("../site/version.json"), "utf8")).owner; // whose site it is: their Momentum ID
const REPLAY_FILE = /\.mtv$/i;
// how long nobody sees the window before its page is put away (tests: SURF_REST=<seconds>), and when it's tried again
const restAfter = () => Number(process.env.SURF_REST) * 1000 || 5 * 60000, REST_AGAIN = 60000;
const TIDY_EVERY = 3600000; // how often what's saved goes back to the size in the settings
const DISCORD_EVERY = 10000; // how often it's looked where I am on ksf (which is asked twice a minute at most)
const HERE_EVERY = 5 * 60000; // how often it's written down that somebody is at the window

// (tests and a second copy side by side: SURF_DATA=<folder>)
if (process.env.SURF_DATA) app.setPath("userData", process.env.SURF_DATA);
app.setName("Surf");
// (whose notifications they are, for Windows: the installed app's shortcut has the same)
if (process.platform === "win32") app.setAppUserModelId("xyz.ibemeowing.surf");
// the 3D view on the faster of two graphics cards
app.commandLine.appendSwitch("force_high_performance_gpu");
// (nothing of Chromium's own is downloaded in the background: the app doesn't use those parts)
app.commandLine.appendSwitch("disable-component-update");
nativeTheme.themeSource = "dark";

let win = null, page = null, ses = null, backend = null, settings = null, files = null, updates = null, following = null, alerts = null, library = null, pictures = null, look = null, dayRules = null, practice = null, mine = null, overlay = null, since = null, lists = null, moments = null, ported = null, notices = null, weekly = null, grab = null, before = null, reports = null;
let second = null; // the second screen's window
let ksf = null, discord = null, discordSays = ""; // src/ksf-now.js, src/discord.js, and why it isn't shown there
let tray = null; // its icon next to the clock
let kept = null; // while the page is put away: { entries, index, storage }, to open it again as it was
let covered = false; // the window can't be seen, says the sidebar (minimized, or all of it behind another one)
let resting = null; // the timer until the page is put away
let saving = 0; // downloads that aren't done
let maps = JSON.parse(readFileSync(here("../site/maps.json"), "utf8")); // every map's name, for the search box
let full = false; // the page is showing something in fullscreen
let panel = null; // what's open over the page: "settings", "news" (what changed) or "ask" (who are you?)
let settingsAt = null; // the settings' part that was asked for: { part, at: when } (src/shell/shell.js)
let news = null; // after an update: the versions that are new here, while they're shown
let asking = null; // the page to go to once that's answered
let askedIn = null; // what was open when it was asked: back to it when it's skipped
const waiting = []; // files and links to open once the window is there

// ── one app, however often it's started: the second start hands over its file ──
if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on("second-instance", (_ev, argv) => {
    show();
    openArgs(argv.slice(1));
  });
  app.on("open-file", (ev, path) => {
    ev.preventDefault();
    open(path);
  });
  // (macOS gives links this way, Windows as what the app is started with)
  app.on("open-url", (ev, url) => {
    ev.preventDefault();
    if (isAppLink(url)) open(url);
  });
  app.whenReady().then(start).catch((err) => {
    console.error(err);
    dialog.showErrorBox("Surf couldn't start", String(err?.stack || err));
    app.exit(1);
  });
}
// (something broken in here: Electron still shows what it was)
process.on("uncaughtExceptionMonitor", (err) => reports?.saw(`the app itself: ${firstLines(err)}`));
process.on("unhandledRejection", (err) => {
  console.error("nobody waited for this:", err);
  reports?.saw(`the app itself: ${firstLines(err)}`);
});
app.on("child-process-gone", async (_ev, gone) => {
  if (!BROKE.includes(gone.reason)) return;
  // (the page that was open then. The graphics card is asked for a moment at most: that process is only just starting again)
  const url = pageUrl(), card = gone.type === "GPU" ? await Promise.race([app.getGPUInfo("basic").catch(() => null), new Promise((done) => setTimeout(done, 5000, null))]) : null;
  reports?.saw(stopped(gone, card), { page: url });
});
// (closed, the window is really gone, with the 3D view's memory. What's left is small: the tray icon and the checks)
app.on("window-all-closed", () => {
  if (!tray || !settings.get("tray")) return app.quit();
  if (settings.get("trayTold")) return;
  settings.set({ trayTold: true });
  tell({ title: "surf is still running", body: `it's the pink icon ${mac ? "in the menu bar" : "next to the clock"}, and tells you about new pbs, goals and your runs. you can turn that off in its settings.`, open: "settings#general", always: true });
});
app.on("quit", () => (backend?.stop(), overlay?.set(false), discord?.stop(), globalShortcut.unregisterAll()));

async function start() {
  // (its links open the installed app, not one started from its folder. Windows' installer doesn't say so by itself)
  if (app.isPackaged) app.setAsDefaultProtocolClient(SCHEME);
  const dir = app.getPath("userData");
  mkdirSync(join(dir, "surf"), { recursive: true });
  settings = new Settings(join(dir, "settings.json"));
  files = new Files(join(dir, "surf", "files"));
  reports = new Reports({ settings, post: report, version: app.getVersion(), os: `${{ win32: "windows", darwin: "mac" }[process.platform] || process.platform} ${process.getSystemVersion?.() || release()} ${process.arch}`, home: homedir(), changed: () => tellShell() });
  ses = session.fromPartition("persist:surf");
  notices = new Notices({ file: join(dir, "surf", "notices.json"), most: () => settings.get("keepNotices") });
  weekly = new Weekly({ dir: join(dir, "backups"), make: async () => (page ? backup(settings, await pageKept()) : null) });
  for (const s of [ses, session.defaultSession]) s.setSpellCheckerEnabled(false);
  await ses.protocol.handle("https", answer);
  ses.setPermissionRequestHandler((_wc, what, done) => done(["fullscreen", "pointerLock", "clipboard-sanitized-write"].includes(what)));
  ses.setPermissionCheckHandler((_wc, what) => ["fullscreen", "pointerLock", "clipboard-sanitized-write"].includes(what));
  ses.on("will-download", download);
  backend = new Backend({ dir: join(dir, "surf"), me: whoAmI(), fork: (...a) => utilityProcess.fork(...a) });
  pictures = new Pictures({ files, fetch: (url) => outside(url), small: (big, width) => {
    const img = nativeImage.createFromBuffer(big), { width: w } = img.getSize();
    return img.isEmpty() ? null : (w > width ? img.resize({ width, quality: "good" }) : img).toJPEG(80);
  } });
  look = new Look({ file: join(dir, "surf", "look.json"), ask: async () => {
    const res = await outside(`${SITE}/api/songs?surf=1`);
    if (!res.ok) throw new Error(`the site answered ${res.status}`);
    return res.text();
  } });
  dayRules = new Look({ file: join(dir, "surf", "day.json"), every: 5 * 60000, patience: 300, what: "which map of the day it is", changed: () => page?.webContents.send("day"), ask: async () => {
    const res = await outside(`${SITE}/api/songs?surfDay=1`);
    if (!res.ok) throw new Error(`the site answered ${res.status}`);
    const { surfDay } = await res.json();
    if (!surfDay) throw new Error("the site didn't say which map of the day");
    return JSON.stringify(cleanRules(surfDay));
  } });
  updates = new Updates({ updater: updaterFor({ installed: app.isPackaged && process.platform === "win32" }), changed: () => tellShell() });
  following = new Following({
    settings, find: findMe, steamOf, momentumOf: async (steam) => (await backend.job("steam", { text: steam }))?.me?.id ?? null,
    ask: askHere,
    changed: () => {
      tellShell();
      if (!following.busy) alerts?.people();
      page?.webContents.send("following");
    },
  });
  lists = new Lists({ settings });
  moments = new Moments({ settings });
  alerts = new Alerts({
    lists, settings, following, tell, ask: (path) => askHere(path, true), tops: (ids) => backend.job("tops", { ids }),
    servers, newMaps: (known) => backend.job("newMaps", { known }), online: connect, records: (maps, soon) => backend.job("recordsOn", { ...maps, soon }), playedDays,
  });
  ported = new Ported({ settings, tell, game: gameHere, known: names, by: version, look: (what) => backend.study({ ported: what }) });
  since = new Since({ file: join(dir, "surf", "places.json"), settings, ask: (path) => askHere(path), following, alerts });
  setInterval(atWindow, HERE_EVERY).unref();
  // (both in folders that nothing clears, unlike "surf/files". The replays go on to the game's, when it's here)
  const replaysOf = join(dir, "replays");
  grab = new Grab({ dir: replaysOf, game: replaysFolder, saved: (run) => library.saved(run), ready: () => library.scan().catch(() => {}), list: (part) => backend.job("myReplays", { part }), fetch: (url, init) => outside(url, init), done: () => library.scan().catch(() => {}) });
  before = new Before({ dir: join(dir, "before 1.0"), shot: (quiet = false) => backend.job("before", { quiet }), me: () => settings.get("me") });
  library = new Library({
    own: replaysOf, downloaded: (path) => grab.has(path),
    file: join(dir, "surf", "library.json"), folder: replaysFolder, me: () => settings.get("me")?.steam || null, ran,
    changed: () => {
      drawTray();
      page?.webContents.send("replays");
    },
  });
  practice = new Practice({ settings, library, done: practiced });
  const study = new Study({ file: join(dir, "surf", "study.json"), library, look: (what) => backend.study(what), record: (map) => backend.job("record", { map }) });
  ksf = new KsfNow({ settings, connect, times: () => backend.job("ksfTimes"), changed: () => onDiscord() });
  mine = new Mine({
    settings, library, practice, study, recapOf, moments, join: (files) => backend.study({ join: files }), ahead: (what) => backend.job("ahead", what),
    worth: (maps) => backend.job("worth", { maps }), recordStarts: (maps) => backend.job("recordStarts", { maps }),
    history: () => backend.job("history"), ksf, groups: groupsOn,
  });
  overlay = new Overlay({ page: (path) => pageFile(path.split("?")[0], { search: path.slice(path.split("?")[0].length) }), data: async () => ({ ...(await mine.screen()), look: cleanLook(settings.get("obs")) }) });
  overlay.set(settings.get("overlay")).then(() => overlay.error && console.error("the page for OBS:", overlay.error));
  discord = new Discord();
  setInterval(onDiscord, DISCORD_EVERY).unref();
  onDiscord();
  setKey(settings.get("screenKey"));
  Menu.setApplicationMenu(menu());
  drawTray();
  createWindow();
  app.on("activate", () => (win ? show() : createWindow()));
  const busy = openArgs(process.argv.slice(app.isPackaged ? 1 : 2)) || waiting.length > 0;
  for (const x of waiting.splice(0)) open(x);
  tellNews(busy);
  loadMaps().catch(() => {});
  updates.start();
  following.start();
  alerts.start();
  ported.start();
  library.start();
  // (next to the clock it can be open for weeks, and what's downloaded meanwhile counts too)
  const tidy = () => {
    if (!settings.get("keepFiles") && !watching()) files.forget(Date.now() - 60000).catch(() => {});
    files.prune(settings.get("keepGB") * 1e9).catch(() => {});
  };
  setTimeout(tidy, 60000).unref();
  setInterval(tidy, TIDY_EVERY).unref();
  // (and my stats, for when the leaderboards are wiped. Later: it asks momentum mod a lot)
  const stats = () => before.auto(settings.get("statsBackup")).catch((err) => console.error("couldn't back up the stats:", err.message));
  setTimeout(stats, 10 * 60000).unref();
  setInterval(stats, TIDY_EVERY).unref();
  // (what's only here, once a week: the first look is when the page is there)
  const save = () => settings.get("autoBackup") && weekly.check().catch((err) => console.error("couldn't make the week's backup:", err.message));
  setTimeout(save, 3 * 60000).unref();
  setInterval(save, TIDY_EVERY).unref();
}

// somebody is at the window (not: it's open and the computer is on its own) → true: it's another visit than the last
function atWindow() {
  if (!win || covered || powerMonitor.getSystemIdleTime() * 1000 > HERE_EVERY * 2 || !since.here()) return false;
  // (my places are written down on every visit, also when the page about them isn't opened)
  setTimeout(() => since.places().catch(() => {}), 3 * 60000).unref();
  return true;
}

// an answer of /api/surf's, for the app itself. quiet: nobody is waiting for it, and only this computer is asked
async function askHere(path, quiet = false) {
  return JSON.parse(Buffer.from((await backend.request({ method: "GET", url: SITE + path, headers: {}, quiet, here: quiet })).body).toString());
}

// ksf's servers right now (what a few parts of the app want to know at the same time is asked once)
let connected = null;
function connect() {
  if (connected && Date.now() - connected.at < 15000) return connected.text;
  const it = (connected = { at: Date.now(), text: outside(CONNECT, { headers: { RSC: "1" } }).then((res) => {
    if (!res.ok) throw new Error(`ksf.surf answered ${res.status}`);
    return res.text();
  }) });
  it.text.catch(() => connected === it && (connected = null));
  return it.text;
}
const servers = async () => serversIn(await connect());
// the same for the pages, with the players followed who are on one
const serversNow = async () => {
  const text = await connect();
  return { servers: serversIn(text), friends: friendsOn(text, following.people, keyOf), at: Date.now() };
};

// ── the second screen ── a small window of its own, for next to the game
// over: opened with its keys from inside a game, which stays the window that's typed in
function openScreen({ over = false } = {}) {
  if (second) {
    if (second.isMinimized()) second.restore();
    if (second.isVisible()) return second.focus();
    second.setAlwaysOnTop(!!settings.get("screen")?.top); // (its keys hid it, and had put it over everything)
    return second.show();
  }
  const was = settings.get("screen"), seen = was && screen.getAllDisplays().some(({ workArea: a }) => was.x < a.x + a.width - 60 && was.x + was.width > a.x + 60 && was.y >= a.y - 20 && was.y < a.y + a.height - 60);
  second = new BrowserWindow({
    width: was?.width || 420, height: was?.height || 720, ...(seen && { x: was.x, y: was.y }), minWidth: 260, minHeight: 200, title: "Surf: second screen", backgroundColor: "#1b1a1b", autoHideMenuBar: true, alwaysOnTop: over || !!was?.top, show: !over,
    ...(!mac && { icon: here("shell/icon.png") }), webPreferences: { session: ses, sandbox: true, contextIsolation: true, spellcheck: false },
  });
  const w = second, keep = (top = !!settings.get("screen")?.top) => settings.set({ screen: { ...w.getNormalBounds(), top } });
  watchFor(w.webContents, "the second screen");
  w.webContents.on("will-navigate", (ev) => ev.preventDefault());
  w.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
  w.webContents.on("context-menu", () => Menu.buildFromTemplate([
    { label: "Stay over other windows", type: "checkbox", checked: w.isAlwaysOnTop(), click: (item) => (w.setAlwaysOnTop(item.checked), keep(item.checked)) },
    { type: "separator" },
    ...GAMES.map((g) => ({ label: { auto: "The game I'm playing", momentum: "Momentum Mod", ksf: "ksf" }[g], type: "radio", checked: settings.get("screenGame") === g, click: () => settings.set({ screenGame: g }) })),
  ]).popup({ window: w }));
  w.on("close", () => keep());
  w.on("closed", () => (second = null));
  w.loadURL(`${SITE}/surf?second-screen`);
}
// its keys: shown over the game, which goes on as it was, and hidden again
function toggleScreen() {
  if (second?.isVisible() && !second.isMinimized()) return win || tray ? second.hide() : second.minimize(); // (or there'd be nothing left to see of the app)
  if (!second) openScreen({ over: true });
  if (second.isMinimized()) second.restore();
  second.setAlwaysOnTop(true, "screen-saver");
  second.showInactive();
}
let keysSay = ""; // why the keys don't work
function setKey(keys) {
  globalShortcut.unregisterAll();
  keysSay = "";
  if (!isKeys(keys)) return;
  let ok = false;
  try {
    ok = globalShortcut.register(keys, toggleScreen);
  } catch {}
  if (!ok) keysSay = `another program uses ${keys} already: pick something else`;
}

// ── discord ── the ksf map I'm on, on my profile (src/discord.js)
// the map's picture, for discord to show: ksf has one of most maps (asked once each)
const pictured = new Map();
async function pictureFor(map) {
  const url = `https://ksf.surf/images/${encodeURIComponent(map)}.jpg`;
  if (!pictured.has(map)) await outside(url, { method: "HEAD" }).then((res) => (res.ok || res.status === 404) && pictured.set(map, res.ok), () => {});
  return pictured.get(map) ? url : null;
}
let telling = null;
const onDiscord = () => (telling ??= tellDiscord().finally(() => (telling = null)));
async function tellDiscord() {
  if (!settings.get("discord")) return void (discord.stop(), (discordSays = ""));
  try {
    // (nobody to tell: then ksf isn't asked either)
    if (!(await discord.there())) return void (discordSays = "discord isn't open on this computer");
    // (ksf says I'm there for a while after I closed the game)
    const there = ksf.here(), closed = !!there && (await playing()) === false, on = closed ? null : there;
    const activity = activityOf(on, on && (await pictureFor(on.map)), settings.get("discordShows")), open = await discord.show(DISCORD_APP, activity);
    discordSays = !settings.get("me")?.steam ? "say who you are first: ksf goes by your steam account" : closed ? "counter-strike: source isn't open on this computer, so there's nothing on your profile" : !on ? (ksf.checked ? "you're not on a ksf server right now. it can take a minute or two after you join: that's how often ksf says who's on" : "looking which server you're on…") : open ? `on your profile now: ${on.map}, ${activity.state}` : "discord isn't open on this computer";
  } catch (err) {
    discordSays = err.message;
  }
}

// ── next to the clock, and notifications ──
const icon = (size) => nativeImage.createFromPath(here("shell/icon.png")).resize({ width: size, height: size, quality: "best" });
function drawTray() {
  if (!settings.get("tray")) {
    tray?.destroy();
    tray = null;
    return;
  }
  if (!tray) {
    try {
      tray = new Tray(icon(mac ? 18 : 32));
    } catch (err) {
      return console.error("no tray here:", err.message); // (then closing the window closes the app)
    }
    tray.setToolTip("Surf");
    if (!mac) tray.on("click", show);
  }
  const last = lastMap();
  tray.setContextMenu(Menu.buildFromTemplate([
    { label: "Open Surf", click: show },
    { label: "Tonight", click: () => openAt("/surf?tonight") },
    { label: "Your replays", click: () => openAt("/surf?my-replays") },
    { label: "Second screen", click: () => openScreen() },
    ...(last ? [{ label: `Replay finder: ${last}`, click: findLast }] : []),
    { type: "separator" },
    { label: "Settings…", click: openSettings },
    { label: "Quit Surf", click: () => app.quit() },
  ]));
}
function openAt(path) {
  show();
  if (/^settings\b/.test(path)) openSettings(path.split("#")[1]);
  else if (path === "second-screen") openScreen();
  else go(path);
}
// one of the computer's own. open: the page it leads to · join: a ksf server's address, for a button
// own: about the run I've just done, so also while the game is open · always: about the app itself, whatever the time
const told = new Set(); // (one that isn't held on to can't be pressed)
let gameSeen = { at: 0, open: null };
async function keptBack(own) {
  const quiet = settings.get("quiet");
  if (isQuiet(quiet)) return true;
  if (own || !quiet?.game) return false;
  if (Date.now() - gameSeen.at > 20000) gameSeen = { at: Date.now(), open: gameHere().then((game) => gameOpen({ game })).catch(() => null) };
  return (await gameSeen.open) === true;
}
// (its page reads them, and they're seen then: only while somebody can see it. The others are read once the window is back)
let unread = false;
function tellNotices() {
  unread = !(win?.isVisible() && !win.isMinimized());
  if (!unread) page?.webContents.send("notices");
}
async function tell({ kind, title, body, open: to, join, own = false, always = false }) {
  const quiet = !always && (await keptBack(own));
  if (!always) {
    notices.add({ kind, title, body, open: to, quiet });
    tellNotices();
  }
  if (quiet) return;
  if (!Notification.isSupported()) return;
  const n = new Notification({ title, body, icon: icon(128), ...(join && { actions: [{ type: "button", text: "join" }] }) });
  const enter = () => /^[\d.]+:\d+$/.test(join || "") && shell.openExternal(`steam://connect/${join}`);
  told.add(n);
  if (told.size > 30) told.delete(told.values().next().value);
  n.on("click", () => openAt(to || "/surf"));
  n.on("action", enter);
  n.on("failed", (_ev, err) => console.error("couldn't show a notification:", err));
  n.show();
}

// ── my replays (src/library.js) ──
const place = (track) => (track === "main" ? "" : ` ${track[0] === "s" ? "stage" : "bonus"} ${track.slice(1)}`);
const signed = (v) => `${v > 0 ? "+" : v < 0 ? "−" : "±"}${Math.abs(v).toFixed(3)}`;
const recaps = new Map(), RECAP_KEPT = 3600000; // id → { at, d: what recapOf made }. Not for long: the record can be beaten
// a run against my pb (or, when it is the pb, the one before it) and the record
async function recapOf(id) {
  const kept = recaps.get(id);
  if (kept && Date.now() - kept.at < RECAP_KEPT) return kept.d;
  const run = library.find(id);
  if (!run) throw new Error("that replay isn't in the folder any more");
  const { pb, wr } = await backend.job("against", { map: run.map, track: run.track });
  const before = library.before(run), theirs = pb && !same({ ...pb, map: run.map, track: run.track }, run) && (!pb.date || pb.date < run.date) ? pb : null;
  // (the faster of the two: a pb the game didn't keep a file of, or one that never got to Momentum)
  const old = [before, theirs].filter(Boolean).sort((a, b) => a.time - b.time)[0] || null;
  const isWr = !!wr && same({ ...wr, map: run.map, track: run.track }, run);
  const who = (r) => r && { time: r.time, date: r.date, player: r.by || r.player || "", hash: r.hash || null, id: r.id || null };
  const d = { run, pb: who(old), wr: isWr ? null : who(wr), isWr, isPb: !old || run.time < old.time, ...recapRows(run, old, isWr ? null : wr) };
  // (without the record it's asked for again the next time)
  if (wr) recaps.set(id, { at: Date.now(), d });
  if (recaps.size > 50) recaps.delete(recaps.keys().next().value);
  return d;
}
const recapRows = (run, pb, wr) => {
  const r = recap(run, { pb, wr });
  return { rows: r.rows, vsPb: r.pb, vsWr: r.wr, worst: r.worst };
};
// something on the practice list is done (not told about when it was a run from earlier, with the app closed)
function practiced(x) {
  if (Date.now() - x.done.at < 3600000) tell({ kind: "runs", title: `practiced: ${x.map}, ${x.label}`, body: `${clock(x.done.secs)}, ${signed(x.done.secs - x.goal)} on your best before`, open: "/surf?faster", own: true });
}
// that map's page is open: again, where it was, unless something on it would be lost (src/rest.js)
async function pageAfter(map) {
  const wc = page?.webContents, there = () => decodeURIComponent(new URL(wc.getURL()).pathname).toLowerCase() === `/surf/map/${map.toLowerCase()}`;
  try {
    if (wc && !wc.isLoading() && there() && (await wc.executeJavaScript("window.appRest?.()")) && page?.webContents === wc && there()) wc.reload();
  } catch {} // (closed meanwhile)
}
// the game has just saved a run of mine
async function ran(run) {
  practice.check();
  // (what's known about me is from before it now)
  backend.job("ran", { map: run.map }).catch(() => {});
  setTimeout(() => pageAfter(run.map), 8000).unref(); // (Momentum gets it from the game first)
  if (settings.get("alerts").runs === false) return;
  const d = await recapOf(run.id).catch(() => null), worst = d?.worst && d.rows[d.worst.i];
  tell({
    kind: d?.isWr || (d?.pb && d.isPb) ? "pbs" : "runs",
    title: `${run.map}${place(run.track)} · ${clock(run.time)}${d?.isWr ? " · the wr!" : d?.pb && d.isPb ? " · new pb" : ""}`,
    body: [
      [d?.vsPb != null && `${signed(d.vsPb)} vs your ${d.isPb ? "old " : ""}pb`, d?.vsWr != null && `${signed(d.vsWr)} vs the wr`].filter(Boolean).join(" · "),
      worst && `most time lost ${/^to /.test(worst.label) ? `on the way ${worst.label}` : `in ${worst.label}`}: ${signed(d.worst.lost)}`,
    ].filter(Boolean).join("\n") || "saved by the game",
    open: `/surf?my-replays&recap=${run.id}`, own: true,
  });
}
// the replays page (src/replays-page.js): what to do, if anything → the answer
async function replays({ open: ids, recap: id, folder, clean }) {
  if (Array.isArray(ids)) {
    const out = [];
    for (const x of ids.slice(0, 6)) {
      const run = library.find(String(x));
      const { hash, map } = await backend.job("replay", { bytes: await library.read(String(x)) });
      out.push({ hash, map, time: run.time, date: run.date, player: run.player, mine: run.mine });
    }
    return { runs: out };
  }
  if (id) return recapOf(String(id));
  if (clean) return cleaned(clean);
  if (folder) {
    const { filePaths } = await dialog.showOpenDialog(win, { title: "Momentum Mod's replays folder", properties: ["openDirectory"] });
    if (filePaths[0]) settings.set({ replaysFolder: filePaths[0] });
  }
  await library.scan();
  const runs = library.runs.map(({ path, points, steam, mode, size, own, ...r }) => r);
  return { folder: await replaysFolder(), runs, me: !!settings.get("me")?.steam };
}
// making room in the replays folder (src/clean.js). days: only runs older than that · go: to the recycle bin with them
// → { all, mine, runs, bytes, bin, moved, failed }
async function cleaned({ days, go }) {
  if (!DAYS.includes(days)) days = DAYS[1];
  await library.scan();
  const look = () => {
    // (the downloaded ones that aren't in the game's folder stay)
    const { go: runs, ...d } = sweep(library.runs.filter((r) => !r.path.startsWith(grab.dir + sep)), { days, practice: settings.get("practice"), moments: settings.get("moments") });
    return { runs, d: { ...d, days, runs: runs.length, bin: mac ? "trash" : "recycle bin" } };
  };
  const { runs, d } = look();
  if (!go || !runs.length) return d;
  const { response } = await dialog.showMessageBox(win, {
    type: "question", buttons: [`Move to the ${d.bin}`, "Cancel"], defaultId: 1, cancelId: 1, noLink: true, message: `Move ${runs.length.toLocaleString("en-US")} of your old replays to the ${d.bin}?`,
    detail: `They're slower runs from more than ${days} days ago, ${Math.max(1, Math.round(d.bytes / 1e6)).toLocaleString("en-US")} MB in all. The game won't have them any more either. Your pbs and best stages stay. You can put them back from the ${d.bin}.`,
  });
  if (response !== 0) return d;
  let failed = 0;
  for (const r of runs) await shell.trashItem(r.path).catch((err) => (failed++, console.error("couldn't move a replay:", err.message)));
  // (one being looked at already doesn't know yet)
  await library.scan();
  await library.scan();
  return { ...look().d, moved: runs.length - failed, failed };
}
// my replays that Momentum still has, onto this computer (src/grab-page.js). What to do, if anything → how far it is
async function grabbed({ go, stop, folder }) {
  if (folder) await shell.openPath(await grab.folder());
  if (go && !settings.get("me")) throw new Error("say who you are first, in the settings");
  if (go) grab.start();
  if (stop) grab.stop();
  return grab.view();
}
// my stats from before a wipe (src/before-page.js)
async function kept10({ make, update, remove, read, folder, load, now, auto, wait }) {
  if (folder) await shell.openPath(before.dir);
  if (read) return before.read(read);
  if (now) return before.peek();
  if (auto === "off" || EVERY[auto]) settings.set({ statsBackup: auto });
  let made = null, there = false;
  if (make || update) made = await before.make(update || null);
  if (wait) made = await before.wait();
  if (load) {
    const { filePaths } = await dialog.showOpenDialog(win, { title: "Load a backup of your stats", properties: ["openFile"], filters: [{ name: "Stats from before 1.0", extensions: ["json"] }], defaultPath: app.getPath("documents") });
    if (filePaths[0]) ({ name: made, there } = await before.load(filePaths[0]));
  }
  if (remove) await shell.trashItem(before.path(remove));
  return { list: await before.list(), limit: LIMIT, doing: before.doing, auto: settings.get("statsBackup"), made, there, me: settings.get("me")?.id ?? null, bin: mac ? "trash" : "recycle bin" };
}
// a challenge (src/challenge-page.js): who's meant by a name or a link, or the maps and times of a week
async function raced({ find, id, level, back }) {
  if (typeof find === "string") return findMe(find);
  if (!Number.isInteger(id) || !LEVELS[level]) throw new Error("pick somebody first");
  if (id === settings.get("me")?.id) throw new Error("that's you: pick somebody else");
  return backend.job("race", { id, level, back: Number.isInteger(back) && back > 0 && back <= 52 ? back : 0 });
}
// my times on both games, for the one that's to be played (src/both.js)
const onBoth = ({ game, map, again, sys }) => backend.job("both", { game: game === "ksf" ? "ksf" : "momentum", again: !!again, ...(/^(?:ksf1?|mm2)$/.test(sys) && { sys }), ...(typeof map === "string" && { map: map.toLowerCase() }) });
// what a time would get on a map of Momentum's (src/whatif-page.js)
const placeOf = ({ map, secs }) => (/^[\w.-]{1,64}$/.test(map) && secs > 0 && secs < 36000 ? backend.job("place", { map: map.toLowerCase(), secs }) : { error: "that isn't a time on a map" });
// the time I'd likely get on a map (src/predict-page.js)
const predicted = ({ map }) => (/^[\w.-]{1,64}$/.test(map) ? backend.job("predict", { map: map.toLowerCase() }) : { error: "that isn't a map's name" });
// the times at some places on Momentum's leaderboards (src/level-page.js)
const timesAt = ({ asks }) => backend.job("timesAt", { asks: (Array.isArray(asks) ? asks : []).slice(0, 40).filter((x) => Number.isInteger(x?.id) && Number.isInteger(x?.rank) && x.rank > 0) }).then((times) => ({ times }));
// the times of the record, the top 10 and the groups on a map, for the second screen. ksf's own list has what there is of
// them: on a ksf server nothing has to wait for Momentum
async function groupsOn(game, map) {
  if (game === "momentum") return askHere(`/api/surf?groups=${encodeURIComponent(map)}`, true);
  const m = (await askHere("/api/surf?ksf-records=", true)).maps?.find((m) => m.map.toLowerCase() === map);
  return m ? { ksf: { map: m.map, wr: m.wr, r10: m.r10, fin: m.fin } } : { error: "ksf doesn't have it" };
}
// my lists and the maps I watch (src/lists.js). One that's new: its record is looked at now, so what's told about is from now on
function listed(what) {
  const said = lists.do(what);
  if (what.on || what.records || what.add || what.create) alerts.watching();
  return said;
}
// me and who I follow on one map (src/friends-page.js)
const board = ({ map, game }) => (/^[\w.-]{1,64}$/.test(map) ? following.board(map.toLowerCase(), game === "ksf" ? "ksf" : "momentum", (users) => backend.job("timesOf", { map: map.toLowerCase(), users })) : { error: "that isn't a map's name" });
// the days I played, on both games, for the reminder (src/alerts.js). null: one of them couldn't be asked, so it can't be told
async function playedDays() {
  const { runs, all } = await mine.year(), steam = settings.get("me")?.steam;
  if (!all) return null;
  const ksf = steam ? await askHere(`/api/surf?ksf=${steam}&now=1`, true).catch(() => null) : { maps: { list: [] } };
  if (!ksf?.maps?.list && !/hasn't played|played on ksf/.test(ksf?.error || "")) return null;
  return new Set([...runs, ...(ksf.maps?.list || [])].filter((r) => r.date > 0).map((r) => dayOf(r.date)));
}
// my places in the top 10, and who's right behind (src/risk-page.js)
const atRisk = ({ game, again }) => backend.job("atRisk", { game: game === "ksf" ? "ksf" : "momentum", again: !!again });
// tonight's page (src/tonight-page.js): the list is kept here
function tonight({ items, keep }) {
  if (Array.isArray(items)) {
    const ok = items.slice(0, 8).filter((x) => /^[\w.-]{1,64}$/.test(x?.map || "")).map((x) => ({ map: x.map, game: x.game === "ksf" ? "ksf" : "momentum", why: String(x.why || "").slice(0, 120), done: !!x.done }));
    settings.set({ tonight: { at: keep ? settings.get("tonight")?.at : Date.now(), items: ok } });
  }
  return { list: settings.get("tonight"), name: settings.get("me")?.alias || "", runs: library.runs.filter((r) => r.mine).slice(0, 1000).map(({ map, time, date, track }) => ({ map, time, date, track })) };
}
// the map I played last: from the newest replay of mine
const lastMap = () => library?.runs.find((r) => r.mine)?.map || null;
function findLast() {
  const map = lastMap();
  show();
  if (map) go(`/surf?replay-finder=${encodeURIComponent(map)}&alone`);
  else toast("no run of yours in Momentum Mod's replays folder yet, so there's no last map to open");
}

// ── problems (src/reports.js) ──
const BROKE = ["crashed", "oom", "abnormal-exit", "launch-failed", "integrity-failure"];
// (an error with where it was)
const firstLines = (err) => String(err?.stack || err).split("\n").slice(0, 3).map((l) => l.trim().replace(/\(?(?:file|https?):\/\/\S*\/([\w.-]+:\d+:\d+)\)?/, "$1")).join(" ");
async function report(what) {
  const res = await outside(`${SITE}/api/surf?report=app`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(what) }).catch(() => {
    throw new Error("the site can't be reached right now");
  });
  const d = await res.json().catch(() => null);
  if (!res.ok || !d?.sent) throw new Error(d?.error || "the site couldn't take it right now");
}
// a window or page of the app's: what breaks in it
function watchFor(wc, name) {
  wc.on("console-message", (ev) => ev.level === "error" && /^Uncaught /.test(ev.message) && reports.saw(`${name}: ${ev.message.slice(9)} (${String(ev.sourceId).split("/").at(-1).split("?")[0]}:${ev.lineNumber})`, { page: wc.getURL() }));
  wc.on("render-process-gone", (_ev, { reason, exitCode }) => BROKE.includes(reason) && reports.saw(`${name} stopped: ${reason}, ${exitCode}`, { page: wc.getURL() }));
}
const pageUrl = () => page?.webContents.getURL() || "";
const sendReport = async (what) => {
  try {
    await reports.send(what);
    return { sent: true };
  } catch (err) {
    return { error: err.message };
  }
};

// ── who "my stats" are ──
const portList = new PortList({ fetch: (url, init) => outside(url, init), maps: async () => ((await askHere("/api/surf?ksf-maps=all", true)).maps || []).map((m) => m.map) });
const outside = (url, init) => ses.fetch(url, { bypassCustomProtocolHandlers: true, signal: AbortSignal.timeout(12000), ...init });
async function steamOf(id) {
  const res = await outside(`https://api.momentum-mod.org/v1/users/${id}`);
  const steam = res.ok ? (await res.json()).steamID : null;
  return /^\d{17}$/.test(String(steam)) ? String(steam) : null;
}
async function whoAmI() {
  const me = settings.get("me");
  if (!me) return { id: null, steam: null, owner: false };
  // (their Steam ID, which ksf goes by, couldn't be looked up when they said who they are)
  if (!me.steam) {
    const steam = await steamOf(me.id).catch(() => null);
    if (steam && settings.get("me")?.id === me.id) settings.set({ me: { ...me, steam } });
    me.steam = steam;
  }
  return { id: me.id, steam: me.steam, owner: me.id === OWNER };
}
// what's typed under "who are you?" → { me } or { matches } (a name several players have) or { error }
async function findMe(typed) {
  const text = String(typed || "").trim().slice(0, 200);
  if (!text) return { error: "put in your steam id, a link to your profile, or your name" };
  const exact = await backend.job("steam", { text });
  if (exact) return exact;
  const { body } = await backend.request({ method: "GET", url: `${SITE}/api/surf?compare=${encodeURIComponent(text)}&solo=1`, headers: {} });
  const d = JSON.parse(Buffer.from(body).toString());
  if (d.error) return { error: d.error };
  // (several with that name: told apart by when they joined)
  const about = (m) => [/^name/.test(m.how || "name") ? "" : m.how, m.country?.toLowerCase(), m.joined && `joined ${new Date(m.joined).toLocaleDateString("en-US", { month: "short", year: "numeric" }).toLowerCase()}`].filter(Boolean).join(" · ");
  if (d.matches) return { matches: d.matches.slice(0, 12).map((m) => ({ id: m.id, alias: m.alias, avatar: m.avatar, about: about(m) })) };
  return { me: { id: d.user.id, alias: d.user.alias, avatar: d.user.avatar, steam: await steamOf(d.user.id) } };
}
async function setMe(who) {
  const me = who && Number.isInteger(who.id) ? { id: who.id, alias: String(who.alias || "").slice(0, 64), avatar: who.avatar || null, steam: who.steam ?? null } : null;
  const to = asking || "/surf";
  settings.set({ me, asked: true });
  backend.setMe(whoAmI());
  recaps.clear();
  grab.stop();
  following.forgetMine();
  if (me) return go(to);
  load(home());
  tellShell();
}
// "who are you?", then on to the page that needed to know. It can be skipped: only my stats need it
function ask(path) {
  asking = path;
  if (panel !== "ask") askedIn = panel;
  setPanel("ask");
}

// ── what the page asks for ──
// my stats' own page (site/public/surf.js loadMyStats) shows an old answer, and asks again 15 s later (src/page.js
// says so): the first time it gets what's kept at once, the second time it waits for the new one. The app's pages ask for
// the same (src/kit.js), but only once
function myStats({ method, url, headers }) {
  if (method !== "GET" || url !== `${SITE}/api/surf` || headers.has("x-app-page")) return {};
  return headers.has("x-app-again") ? { patient: true } : { soon: true };
}
async function answer(request) {
  const url = new URL(request.url);
  // (Response.error: the page sees a failed request, like in a browser)
  // (Surfport's list of ksf's maps: src/port-list.js)
  if (request.url === LIST) return new Response(await portList.get(), { headers: { "content-type": "text/csv; charset=utf-8", "access-control-allow-origin": "*" } });
  if (!isSite(url.hostname)) return ses.fetch(request, { bypassCustomProtocolHandlers: true }).catch(() => Response.error());
  const path = url.pathname;
  try {
    if (path === "/api/surf" || path === "/api/replay-proxy" || path.startsWith("/surf-runs/")) {
      const body = request.method === "GET" || request.method === "HEAD" ? undefined : await request.text();
      const inner = path === "/api/replay-proxy" ? `${SITE}/api/surf?proxy=1&${url.searchParams}` : request.url;
      const a = await backend.request({ method: request.method, url: inner, headers: { "content-type": request.headers.get("content-type") || "" }, body, ...myStats(request) }), wrong = wrongWith(a);
      // (the page only says that it couldn't: why goes along with a report about it)
      if (wrong && !isAnswer(wrong)) reports.note(`${pageName(inner)}: ${wrong}`, pageUrl());
      return toResponse(a);
    }
    // (the site's page counter: what's opened in the app isn't a visit)
    if (path === "/api/hit") return new Response(null, { status: 204 });
    if (path === "/api/songs") {
      const d = await look.get();
      return d ? Response.json(d) : Response.error();
    }
    if (path === "/_vercel/image") {
      const jpeg = await pictures.get(url);
      return jpeg ? new Response(jpeg, { headers: { "Content-Type": "image/jpeg", "Cache-Control": "max-age=604800" } }) : new Response(null, { status: 404 });
    }
    if (path === "/__app/since") return Response.json(await since.view(JSON.parse(await request.text()).part));
    if (path === "/__app/records") {
      const { map } = JSON.parse(await request.text());
      return Response.json(/^[\w.-]{1,64}$/.test(map) ? await backend.job("records", { map: map.toLowerCase() }) : { error: "that isn't a map's name" });
    }
    if (path === "/__app/following") return Response.json(await followed(request.method === "POST" ? JSON.parse(await request.text()) : {}));
    const own = { faster: (what) => mine.faster(what), diary: (what) => mine.diary(what), year: () => mine.year(), screen: () => mine.screen(), lists: listed, moments: (what) => moments.do(what), risk: atRisk, place: placeOf, predict: predicted, both: onBoth, servers: serversNow, times: timesAt, ported: (what) => ported.view(what), friends: board, warmup: (what) => mine.warmup(what), notices: (what) => notices.view(what), grab: grabbed, before: kept10, tracks: () => backend.job("tracks"), challenge: raced, day: async () => ({ rules: await dayRules.get(), zone: dayZone() }) }[/^\/__app\/(\w+)$/.exec(path)?.[1]];
    if (own) return Response.json(await own(request.method === "POST" ? JSON.parse(await request.text()) : {}));
    const posted = async () => (request.method === "POST" ? JSON.parse(await request.text()) : {});
    if (path === "/__app/replays") return Response.json(await replays(await posted()));
    if (path === "/__app/tonight") return Response.json(tonight(await posted()));
    if (path === "/__app/goals") return alerts.setGoals(await posted()), new Response(null, { status: 204 });
    const from = portSource(path);
    if (from) {
      const res = await ses.fetch(from, { bypassCustomProtocolHandlers: true, signal: request.signal });
      return new Response(res.body, { status: res.status, headers: portHeaders(res.headers) });
    }
    const me = settings.get("me"), file = await pageFile(path, { search: url.search, me: me && { id: me.id, owner: me.id === OWNER }, following: following.list() });
    if (file) return new Response(file.body, { headers: { "Content-Type": file.type, "Cache-Control": "no-cache" } });
    // (nothing else is worth the site's time: what the app doesn't have, its pages do without. Only pictures the site's
    // owner put up are fetched)
    if (request.method === "GET" && /\.(?:png|jpe?g|webp|gif|avif)$/i.test(path)) return await ses.fetch(request, { bypassCustomProtocolHandlers: true });
    return Response.json({ error: "not in the app" }, { status: 404 });
  } catch (err) {
    console.error(path, err.message);
    reports.note(`${path}: ${err.message}`, pageUrl());
    return Response.json({ error: String(err.message || err) }, { status: 502 });
  }
}
// the players followed (following-page.js): what to do with them, if anything → what there is to show now
async function followed({ follow, unfollow, import: before, look, seen }) {
  let said = null;
  if (follow) said = await following.follow(follow);
  else if (unfollow) following.unfollow(unfollow);
  else if (before) await following.import(before);
  else if (look || seen) following.look({ all: !!seen });
  else following.refresh();
  return { ...following.view(), said };
}
function toResponse({ status, headers, body, file }) {
  if (!file) return new Response([204, 304].includes(status) ? null : body, { status, headers });
  return new Response(Readable.toWeb(createReadStream(file)), { status, headers: { ...headers, "content-length": String(statSync(file).size) } });
}

// (the list that comes with the app, brought up to date)
async function loadMaps() {
  const list = await askHere("/api/surf?boards=1", true).catch(() => null);
  const found = (Array.isArray(list) ? list : list?.maps || []).map((m) => m.map).filter(Boolean);
  if (found.length) maps = found;
}

// ── the window ──
function createWindow() {
  const was = settings.get("window");
  // (where it was last time, if that's still on a screen)
  const seen = was && screen.getAllDisplays().some(({ workArea: a }) => was.x < a.x + a.width - 80 && was.x + was.width > a.x + 80 && was.y >= a.y - 20 && was.y < a.y + a.height - 80);
  win = new BrowserWindow({
    width: was?.width || 1280, height: was?.height || 860, ...(seen && { x: was.x, y: was.y }), minWidth: 640, minHeight: 480,
    title: "Surf", backgroundColor: "#1b1a1b", autoHideMenuBar: true, show: false, ...(!mac && { icon: here("shell/icon.png") }),
    webPreferences: { preload: here("shell/preload.cjs"), sandbox: true, contextIsolation: true, spellcheck: false },
  });
  if (was?.maximized) win.maximize();
  win.once("ready-to-show", () => win.show());
  watchFor(win.webContents, "the sidebar");
  win.loadFile(here("shell/index.html"));
  win.webContents.on("will-navigate", (ev) => ev.preventDefault());
  win.webContents.setWindowOpenHandler(() => ({ action: "deny" }));

  createPage();
  for (const ev of ["resize", "enter-full-screen", "leave-full-screen", "maximize", "unmaximize"]) win.on(ev, layout);
  for (const ev of ["minimize", "hide"]) win.on(ev, () => inView(false));
  for (const ev of ["restore", "show", "focus"]) win.on(ev, () => (inView(true), unread && tellNotices()));
  win.on("close", () => settings.set({ window: { ...win.getNormalBounds(), maximized: win.isMaximized() } }));
  win.on("closed", () => {
    clearTimeout(resting);
    page?.webContents?.close();
    if (second && !second.isVisible()) second.close(); // (nobody would know it's still there)
    win = page = kept = null;
    replayClosed();
    covered = full = false;
  });
  layout();
  covered = false;
  load(atWindow() && settings.get("me") && settings.get("startSince") ? "/surf?since" : home());
  if (!settings.get("me") && !settings.get("asked")) ask("/surf");
  updates.opened();
}
const crashes = []; // when a page stopped
// what's next to the sidebar. back: it was put away, and is opened again
function createPage(back = null) {
  page = new WebContentsView({ webPreferences: { session: ses, preload: here("page.cjs"), sandbox: true, contextIsolation: true, spellcheck: false, backgroundThrottling: true, ...(back && { additionalArguments: ["--surf-back"] }) } });
  page.setBackgroundColor("#1b1a1b");
  win.contentView.addChildView(page);
  const wc = page.webContents;
  watchFor(wc, "a page");
  wc.setWindowOpenHandler(({ url }) => {
    follow(url);
    return { action: "deny" };
  });
  wc.on("will-navigate", (ev) => {
    const u = new URL(ev.url), path = u.pathname + u.search, me = !!settings.get("me");
    if (isSite(u.hostname) && isAppPath(u.pathname) && (me || !needsMe(path)) && placed(path, me) === path) return;
    ev.preventDefault();
    follow(ev.url);
  });
  wc.on("did-navigate", () => (tellShell(), replayClosed()));
  wc.on("did-navigate-in-page", (_ev, url, main) => {
    // (a replay closed: the page under it is my stats)
    const { pathname, search } = new URL(url);
    replayClosed();
    if (main && !settings.get("me") && needsMe(pathname + search)) return search ? ask(pathname + search) : load(home());
    tellShell();
  });
  wc.on("page-title-updated", tellShell);
  wc.on("did-finish-load", () => wc.setZoomLevel(settings.get("zoom")));
  wc.on("enter-html-full-screen", () => {
    full = true;
    layout();
  });
  wc.on("leave-html-full-screen", () => {
    full = false;
    layout();
  });
  wc.on("render-process-gone", (_ev, { reason }) => {
    if (reason === "clean-exit") return;
    const what = afterCrash(crashes);
    if (what === "again") wc.reload();
    else if (what === "home") load(home());
  });
  wc.on("context-menu", (_ev, p) => {
    const items = [
      ...(p.linkURL ? [{ label: "Copy link", click: () => clipboard.writeText(p.linkURL) }] : []),
      ...(p.isEditable ? [{ role: "cut" }, { role: "copy" }, { role: "paste" }] : p.selectionText ? [{ role: "copy" }] : []),
    ];
    if (items.length) Menu.buildFromTemplate(items).popup({ window: win });
  });
}

// ── who doesn't want replays and maps kept (keepFiles) ── once a replay is closed they go. (one that's put away with its
// page, below, is still open)
let watched = false;
function watching() {
  try {
    return isReplay(new URL(page ? page.webContents.getURL() : kept.entries[kept.index].url).pathname);
  } catch {
    return false; // (no window, or no page yet)
  }
}
function replayClosed() {
  const was = watched;
  watched = watching();
  if (!was || watched || settings.get("keepFiles")) return;
  // (a bit later, when nothing reads them any more. What's been opened since stays)
  const at = Date.now();
  setTimeout(() => files.forget(at).catch(() => {}), 3000).unref();
  // (parts of its map that were still being made)
  setTimeout(() => !watching() && !settings.get("keepFiles") && files.forget(Date.now()).catch(() => {}), 45000).unref();
}

// ── a page nobody sees ── is most of the app's memory (more with a 3D map in it). After a few minutes it's put away,
// and opened again, where it was, as soon as the window is back
function inView(yes) {
  if (!yes) atWindow();
  covered = !yes;
  if (yes) atWindow();
  clearTimeout(resting);
  if (yes) wake();
  else if (page) resting = setTimeout(rest, restAfter());
}
async function rest() {
  const wc = page?.webContents;
  if (!wc || !covered) return;
  const busy = full || saving || wc.isLoading() || wc.isDevToolsOpened();
  const storage = busy ? null : await Promise.race([wc.executeJavaScript("window.appRest?.()"), new Promise((r) => setTimeout(r, 3000))]).catch(() => null);
  if (page?.webContents !== wc || !covered) return;
  if (!storage) return void (resting = setTimeout(rest, REST_AGAIN));
  kept = { entries: wc.navigationHistory.getAllEntries(), index: wc.navigationHistory.getActiveIndex(), storage };
  win.contentView.removeChildView(page);
  page = null;
  wc.close();
}
function wake() {
  if (!win || page || !kept) return;
  const { entries, index } = kept;
  createPage(kept);
  layout();
  page.webContents.navigationHistory.restore({ entries, index }).catch(() => {}); // (another page asked for meanwhile)
  if (!panel) page.webContents.focus();
}
// after an update: what changed, once. (busy: it was started to open a replay. Then the next time)
function tellNews(busy) {
  const version = app.getVersion(), list = missed(settings.get("seen"), version, !!settings.get("me") || settings.get("asked"));
  if (list.length && (busy || panel)) return;
  if (settings.get("seen") !== version) settings.set({ seen: version });
  if (!list.length) return;
  news = list;
  setPanel("news");
}
function layout() {
  if (!win) return;
  const { width, height } = win.getContentBounds();
  const left = full ? 0 : settings.get("sidebar") ? SIDEBAR : RAIL;
  page?.setBounds({ x: left, y: 0, width: Math.max(0, width - left), height });
  page?.setVisible(full || !panel);
}
function show() {
  if (!win) return createWindow();
  inView(true);
  if (win.isMinimized()) win.restore();
  win.show();
  win.focus();
}
function setPanel(name) {
  if (panel === name) return;
  panel = name;
  if (name !== "news") news = null;
  layout();
  (name ? win : page)?.webContents.focus();
  tellShell();
}

// ── going places ──
const home = () => (settings.get("me") ? "/surf" : "/surf/maps");
function load(path) {
  page?.webContents.loadURL(SITE + placed(path, !!settings.get("me"))).catch(() => {}); // (another page asked for meanwhile)
}
function go(path) {
  if (!page) return;
  if (!settings.get("me") && needsMe(path)) return ask(path);
  asking = null;
  setPanel(null);
  load(path);
}
// a link: a page of the app's here, the rest in the browser (and steam:// to Steam)
function follow(link) {
  let url;
  try {
    url = new URL(link);
  } catch {
    return;
  }
  if (isSite(url.hostname) && isAppPath(url.pathname) && url.protocol === "https:") return go(url.pathname + url.search);
  if (isPort(url.hostname)) return go(portPath(url));
  const ksf = ksfMapPage(url);
  if (ksf) return go(ksf);
  if (/(?:^|\.)ksf\.surf$/.test(url.hostname) && url.hash === "#web") url.hash = "";
  // (a replay file's own link: downloaded, to a folder of your choice)
  if (/^https:\/\/cdn\.momentum-mod\.org\/runs\/[0-9a-f]{40}$/.test(url.href)) return page.webContents.downloadURL(`${SITE}/api/surf?file=${url.pathname.slice(6)}&ask=1`);
  if (["https:", "http:", "steam:"].includes(url.protocol)) shell.openExternal(url.href);
}
const toast = (text) => page?.webContents.send("toast", text);
async function openHash(hash) {
  try {
    const { map } = await backend.job("lookup", { hash });
    go(`/replay/${encodeURIComponent(map)}?run=${hash}`);
  } catch (err) {
    toast(`couldn't open that replay :( ${err.message}`);
  }
}
async function openReplayFile(path) {
  try {
    const { hash, map } = await backend.job("replay", { bytes: await readFile(path) });
    go(`/replay/${encodeURIComponent(map)}?run=${hash}`);
  } catch (err) {
    toast(`couldn't open ${basename(path)} :( ${err.message}`);
  }
}
// a file or a link given to the app
function open(what) {
  if (!backend || (!win && !tray)) return void waiting.push(what);
  show();
  if (REPLAY_FILE.test(what) && !/^https?:/i.test(what)) return openReplayFile(what);
  return search(what);
}
function openArgs(argv) {
  const what = argv.find((a) => !a.startsWith("-") && (REPLAY_FILE.test(a) || /^https:\/\//i.test(a) || isAppLink(a)));
  // (Linux file managers give the file as a link)
  if (what) open(/^file:\/\//i.test(what) ? fileURLToPath(what) : what);
  return !!what;
}
function search(typed) {
  const page = pageNamed(typed);
  if (page) return openAt(page.path);
  const to = destination(typed, maps);
  if (!to) return;
  if (to.hash) openHash(to.hash);
  else if (to.open) follow(to.open);
  // (a link to a run that names nobody: the site's owner's, wherever it's opened)
  else go(settings.get("me")?.id !== OWNER && isOwnRun(to.path) ? withPlayer(to.path, OWNER) : to.path);
}
async function pickReplay() {
  const { filePaths } = await dialog.showOpenDialog(win, { title: "Open a replay", properties: ["openFile"], filters: [{ name: "Momentum Mod replays", extensions: ["mtv"] }], defaultPath: (await replaysFolder()) || undefined });
  if (filePaths[0]) openReplayFile(filePaths[0]);
}

// ── downloads: a replay "saved for the game" goes straight into the game's replays folder ──
let foundReplays;
const replaysFolder = async () => settings.get("replaysFolder") || (foundReplays ??= await momentumReplays());
function download(_ev, item) {
  saving++;
  item.once("done", () => saving--);
  if (porting && item.getURL() === porting.url) return portDone(item);
  const hash = /^https:\/\/(?:www\.)?ibemeowing\.xyz\/api\/surf\?file=([0-9a-f]{40})$/.exec(item.getURL())?.[1];
  const folder = settings.get("replaysFolder") || foundReplays;
  if (!hash || !folder) return; // (asks where to save it)
  try {
    mkdirSync(folder, { recursive: true });
  } catch {} // (then the download says it couldn't)
  item.setSavePath(join(folder, `${hash}.mtv`));
  item.once("done", (_e, state) => toast(state === "completed" ? "saved in Momentum's replays folder: press 2 to play it in game" : "couldn't save the replay :("));
}

// ── Surfport's maps, put into the game (page.cjs) ── the page has the finished ZIP: it says so, "downloads" it, which
// the app takes over, and hears what came of it. auto: nobody pressed anything, so nothing is asked and nothing replaced
const gameHere = async () => (await gameFolder(settings.get("replaysFolder"))) || (await gameFolder((foundReplays ??= await momentumReplays())));
let porting = null; // { url, game, auto, done, result }
async function portStart(url, auto) {
  let game = await gameHere();
  if (!game) {
    if (auto) return { missing: true };
    const { filePaths } = await dialog.showOpenDialog(win, { title: "Where is Momentum Mod? (in Steam: right-click it → Manage → Browse local files)", properties: ["openDirectory"] });
    if (!filePaths[0]) return { cancelled: true };
    game = await gameFolder(filePaths[0]);
    if (!game) return { error: "that isn't momentum mod's folder. in steam, right-click it and choose Manage → Browse local files to see where it is" };
    settings.set({ replaysFolder: await replaysIn(game) });
  }
  porting = { url, game, auto };
  porting.result = new Promise((done) => (porting.done = done));
  return { ready: true };
}
function portDone(item) {
  const { game, auto, done } = porting, zip = join(app.getPath("userData"), "surf", `port-${Date.now()}.zip`);
  porting.url = null;
  item.setSavePath(zip);
  item.once("done", async (_ev, how) => {
    let other = null; // what's there already, and stays
    try {
      if (how !== "completed") throw new Error("the finished map couldn't be saved");
      const put = await putPort(zip, game, { replace: async ({ name, map, zones }) => {
        if (auto && ported.may(name)) return true;
        other = { name, map, zones };
        if (auto) return false;
        const { response } = await dialog.showMessageBox(win, {
          type: "question", buttons: ["Replace", "Keep mine"], defaultId: 1, cancelId: 1, noLink: true, message: `Momentum Mod already has ${map ? `a different ${name}` : `other timer zones for ${name}`}`,
          detail: [map && "Replacing it takes away the one that's there now.", zones && `The old timer zones are kept next to the new ones, as ${name}.json.old.`].filter(Boolean).join("\n"),
        });
        return response === 0;
      } });
      if (put) await ported.put(put.map, game).catch((err) => console.error("couldn't keep what was ported:", err.message));
      done(put ? { ...put, folder: join(game, "maps") } : { other });
    } catch (err) {
      done({ error: String(err.message || err).slice(0, 200) });
    } finally {
      await rm(zip, { force: true }).catch(() => {});
    }
  });
}

// ── the sidebar ──
function state() {
  const wc = page?.webContents, url = wc?.getURL() || "", me = settings.get("me"), path = url.startsWith(SITE) ? url.slice(SITE.length) : "";
  return {
    path: isOwnRun(path) ? withPlayer(path, me?.id) : path,
    back: !!wc?.navigationHistory.canGoBack(), forward: !!wc?.navigationHistory.canGoForward(),
    sidebar: settings.get("sidebar"), nav: settings.get("nav"), recent: settings.get("recent"), me, panel, settingsAt, update: updates?.state, problem: reports?.open?.what || null, unseen: following?.unseen || 0,
  };
}
// (without its page there's nothing to say: it hears it when that's back)
const tellShell = () => page && win?.webContents.send("state", state());
const fromShell = (ev) => win && ev.sender === win.webContents;
const fromPage = (ev) => page && ev.sender === page.webContents && ev.senderFrame === page.webContents.mainFrame;
const on = (name, fn) => ipcMain.handle(name, (ev, ...args) => (fromShell(ev) ? fn(...args) : undefined));

on("state", state);
ipcMain.on("seen", (ev, yes) => fromShell(ev) && inView(yes === true));
ipcMain.on("kept", (ev) => {
  ev.returnValue = (fromPage(ev) && kept?.storage) || null;
  if (fromPage(ev)) kept = null;
});
on("go", (path) => typeof path === "string" && pageOf(path.split("?")[0]) && go(path));
on("search", (text) => search(String(text).slice(0, 500)));
on("suggest", (text) => {
  const typed = String(text).slice(0, 100), pages = suggestPages(typed).map((p) => ({ page: p.id, name: fullName(p) }));
  return [...pages, ...suggest(typed, maps, 8 - pages.length).map((name) => ({ name }))];
});
on("page", (id) => pageOfId(id) && openAt(pageOfId(id).path));
// a page in the sidebar, right-clicked
on("page-menu", (id) => {
  const { pinned, hidden } = cleanNav(settings.get("nav"));
  if (!pageOfId(id)) return;
  const without = (list) => list.filter((x) => x !== id), put = (nav) => (settings.set({ nav: cleanNav(nav) }), tellShell());
  Menu.buildFromTemplate([
    pinned.includes(id) ? { label: "Unpin", click: () => put({ pinned: without(pinned), hidden }) } : { label: "Pin to the top", click: () => put({ pinned: [...pinned, id], hidden: without(hidden) }) },
    { label: "Hide", click: () => put({ pinned: without(pinned), hidden: [...hidden, id] }) },
    { type: "separator" },
    { label: "Choose the pages…", click: () => openSettings("sidebar") },
  ]).popup({ window: win });
});
on("back", () => page.webContents.navigationHistory.goBack());
on("forward", () => page.webContents.navigationHistory.goForward());
on("reload", reload);
on("open-file", pickReplay);
on("sidebar", toggleSidebar);
on("panel", (name) => setPanel(["settings", "news"].includes(name) ? name : null));
on("news", (all) => ({ version: app.getVersion(), updated: !!news && !all, list: (!all && news) || CHANGES, more: !all && !!news && news.length < CHANGES.length }));
on("change-me", () => ask("/surf"));
on("skip", () => {
  settings.set({ asked: true });
  asking = null;
  setPanel(askedIn);
});
on("look-for-update", () => updates.look());
on("restart", () => updates.restart());
on("forget", (path) => {
  settings.set({ recent: path == null ? [] : settings.get("recent").filter((r) => r.path !== path) });
  tellShell();
});
const dayZone = () => (isZone(settings.get("dayZone")) ? settings.get("dayZone") : "UTC");
on("find-me", findMe);
on("set-me", setMe);
on("settings", async () => ({
  keepGB: settings.get("keepGB"), keepFiles: settings.get("keepFiles"), replaysFolder: await replaysFolder(),
  version: app.getVersion(), tray: settings.get("tray"), startSince: settings.get("startSince"), alerts: settings.get("alerts"), serverTiers: settings.get("serverTiers"), serverMaps: settings.get("serverMaps"), me: !!settings.get("me"),
  screenKey: settings.get("screenKey"), keysSay, discord: { on: settings.get("discord"), shows: settings.get("discordShows"), says: discordSays },
  screenGame: settings.get("screenGame"), overlay: { on: settings.get("overlay"), url: overlay.url, error: overlay.error }, obs: cleanLook(settings.get("obs")),
  keepNotices: notices.keeps, quiet: settings.get("quiet"), streak: settings.get("streak"), dayZone: dayZone(), windows: process.platform === "win32", autoBackup: settings.get("autoBackup"), reports: settings.get("reports"), backups: await weekly.list(),
}));
on("show-backups", () => shell.openPath(weekly.dir));
on("used", () => files.size());
on("discord-says", () => discordSays);
on("set", async (changes) => {
  if ([1, 2, 5, 10, 25, 50].includes(changes?.keepGB)) {
    settings.set({ keepGB: changes.keepGB });
    await files.prune(changes.keepGB * 1e9);
  }
  if (typeof changes?.keepFiles === "boolean") {
    settings.set({ keepFiles: changes.keepFiles });
    if (!changes.keepFiles && !watching()) await files.forget(Date.now());
  }
  if (GAMES.includes(changes?.screenGame)) settings.set({ screenGame: changes.screenGame });
  if (changes?.screenKey === null || isKeys(changes?.screenKey)) (settings.set({ screenKey: changes.screenKey }), setKey(changes.screenKey));
  if (typeof changes?.discord === "boolean" || Array.isArray(changes?.discordShows)) {
    settings.set({ ...(typeof changes.discord === "boolean" && { discord: changes.discord }), ...(Array.isArray(changes.discordShows) && { discordShows: PARTS.filter((p) => changes.discordShows.includes(p)) }) });
    await onDiscord();
    await onDiscord();
  }
  if (typeof changes?.overlay === "boolean") {
    settings.set({ overlay: changes.overlay });
    await overlay.set(changes.overlay);
  }
  if (typeof changes?.tray === "boolean") (settings.set({ tray: changes.tray }), drawTray());
  if (["people", "friends", "places", "records", "goals", "maps", "ports", "runs"].includes(changes?.alert)) settings.set({ alerts: { ...settings.get("alerts"), [changes.alert]: !!changes.on } });
  if (changes?.obs === null || typeof changes?.obs === "object") settings.set({ obs: changes.obs && cleanLook(changes.obs) });
  const yes = (v, was) => (typeof v === "boolean" ? v : was), time = (v, was) => (TIME.test(v) ? v : was);
  if (changes?.quiet) {
    const q = changes.quiet, was = settings.get("quiet");
    settings.set({ quiet: { on: yes(q.on, was.on), from: time(q.from, was.from), to: time(q.to, was.to), game: yes(q.game, was.game) } });
  }
  if (KEEPS.includes(changes?.keepNotices)) (settings.set({ keepNotices: changes.keepNotices }), tellNotices());
  if (changes?.streak) settings.set({ streak: { on: yes(changes.streak.on, settings.get("streak").on), at: time(changes.streak.at, settings.get("streak").at) } });
  if (isZone(changes?.dayZone)) (settings.set({ dayZone: changes.dayZone }), page?.webContents.send("day"));
  if (typeof changes?.autoBackup === "boolean") settings.set({ autoBackup: changes.autoBackup });
  if (typeof changes?.reports === "boolean") (settings.set({ reports: changes.reports }), changes.reports && reports.dismiss());
  if (typeof changes?.startSince === "boolean") settings.set({ startSince: changes.startSince });
  if (changes?.nav) (settings.set({ nav: cleanNav(changes.nav) }), tellShell());
  if (Array.isArray(changes?.serverTiers)) settings.set({ serverTiers: changes.serverTiers.filter((t) => t >= 1 && t <= 8) });
  if (Array.isArray(changes?.serverMaps)) settings.set({ serverMaps: changes.serverMaps.map((m) => String(m).toLowerCase()).filter((m) => /^[\w.-]{1,64}$/.test(m)).slice(0, 30) });
});
on("clear-files", () => files.clear());
on("report", (note) => sendReport({ note: String(note || "").slice(0, 500), page: pageUrl() }));
on("no-report", () => reports.dismiss());
// (an error a page shows, page.cjs: is there anything left to press?)
ipcMain.handle("problem", (ev, what) => {
  if (!fromPage(ev)) return false;
  const text = String(what).slice(0, 300), sent = reports.saw(text, { page: pageUrl(), seen: true });
  return !sent && !isAnswer(text);
});
ipcMain.handle("report-this", (ev, what) => (fromPage(ev) ? sendReport({ what: String(what).slice(0, 300), page: pageUrl() }) : null));
on("screen", () => openScreen());
on("copy", (text) => clipboard.writeText(String(text).slice(0, 500)));
// everything that's only here, in a file (src/backup.js). → { said }: what to show
on("backup", async () => {
  const { filePath } = await dialog.showSaveDialog(win, { title: "Save a backup", defaultPath: join(app.getPath("documents"), `surf backup ${new Date().toLocaleDateString("en-CA")}.json`), filters: [{ name: "Surf backup", extensions: ["json"] }] });
  if (!filePath) return { said: "" };
  try {
    await writeFile(filePath, backup(settings, await pageKept()));
    return { said: `saved as ${filePath}` };
  } catch (err) {
    return { said: `couldn't save it: ${err.message}` };
  }
});
on("restore", async () => {
  const { filePaths } = await dialog.showOpenDialog(win, { title: "Open a backup", properties: ["openFile"], filters: [{ name: "Surf backup", extensions: ["json"] }] });
  if (!filePaths[0]) return { said: "" };
  try {
    if ((await stat(filePaths[0])).size > 20e6) throw new Error("that isn't a backup of this app");
    const back = readBackup(await readFile(filePaths[0], "utf8")), n = Object.keys(back.settings).length;
    if (!n) throw new Error("there's nothing in it that can be put back");
    const { response } = await dialog.showMessageBox(win, {
      type: "question", buttons: ["Put it back", "Cancel"], defaultId: 0, cancelId: 1, noLink: true, message: `Put back the backup${back.made ? ` from ${new Date(back.made).toLocaleDateString()}` : ""}?`,
      detail: "Your goals, notes, map lists, practice list, the players you follow and whose app it is now are replaced by the ones in it.",
    });
    if (response !== 0) return { said: "" };
    await putBack(back);
    return { said: `it's all back${back.left.length ? `, except for ${back.left.join(", ")}: that part of the file is damaged` : ""}` };
  } catch (err) {
    return { said: `couldn't put it back: ${err.message}` };
  }
});
// what the pages keep in their own storage (goals)
const inPage = (code) => (page ? page.webContents.executeJavaScript(code) : Promise.reject(new Error("no page is open yet, try again in a moment")));
const pageKept = () => inPage(`Object.fromEntries(${JSON.stringify(PAGE_KEYS)}.map((k) => [k, localStorage.getItem(k)]))`);
async function putBack({ settings: parts, page: kept }) {
  await inPage(`for (const [k, v] of Object.entries(${JSON.stringify(kept)})) localStorage.setItem(k, v)`);
  settings.set({ ...parts, ...(parts.me && { asked: true }) });
  if (parts.me) (backend.setMe(whoAmI()), grab.stop());
  recaps.clear();
  following.forgetMine();
  load(home());
  tellShell();
}
on("try-alert", () => tell({ title: "this is a notification from surf", body: "new pbs, goals and your runs show up like this", open: "settings#notifications", always: true }));
on("pick-replays-folder", async () => {
  const { filePaths } = await dialog.showOpenDialog(win, { title: "Momentum Mod's replays folder", properties: ["openDirectory", "createDirectory"] });
  if (filePaths[0]) settings.set({ replaysFolder: filePaths[0] });
  return replaysFolder();
});
// (from the page: a replay opened, or a replay file dropped on it)
ipcMain.on("replay-open", (ev, r) => {
  if (!fromPage(ev) || !/^\/replay\/[^?]/.test(r?.path || "")) return;
  let path = r.path.replace(/[?&](?:t|s|a|b)=[^&]*/g, "").replace(/^([^?&]*)&/, "$1?").slice(0, 300);
  // (my own run: still mine when someone else uses the app later)
  if (isOwnRun(path)) path = withPlayer(path, settings.get("me")?.id);
  settings.set({ recent: withRecent(settings.get("recent"), { path, map: String(r.map).slice(0, 64), about: String(r.about).slice(0, 140), at: Date.now() }) });
  tellShell();
});
ipcMain.on("that-is-me", (ev, who) => fromPage(ev) && who && Number.isInteger(who.id) && setMe(who));
ipcMain.handle("port-start", (ev, url, auto) => (fromPage(ev) && String(url).startsWith(`blob:${SITE}/`) ? portStart(url, auto === true) : { error: "nothing to put there" }));
ipcMain.handle("port-result", (ev) => (fromPage(ev) ? porting?.result : null));
ipcMain.on("ask-me", (ev) => fromPage(ev) && ask(state().path));
ipcMain.on("replay-drop", (ev, path) => fromPage(ev) && typeof path === "string" && REPLAY_FILE.test(path) && openReplayFile(path));

async function reload() {
  await backend.job("reload").catch(() => {});
  page?.webContents.reload();
}
function toggleSidebar() {
  settings.set({ sidebar: !settings.get("sidebar") });
  layout();
  tellShell();
}
function zoom(by) {
  if (!page) return;
  const level = by ? Math.max(-4, Math.min(5, page.webContents.getZoomLevel() + by)) : 0;
  page.webContents.setZoomLevel(level);
  settings.set({ zoom: level });
}
// part: the one to show, or none: the one that was open last. (a menu gives its item)
function openSettings(part) {
  show();
  if (typeof part === "string") settingsAt = { part, at: Date.now() };
  if (panel === "settings") tellShell();
  else setPanel("settings");
}
function focusSearch() {
  show();
  if (!settings.get("sidebar")) toggleSidebar();
  win.webContents.focus();
  win.webContents.send("focus-search");
}

function menu() {
  const settingsItem = { label: "Settings…", accelerator: "CmdOrCtrl+,", click: openSettings };
  return Menu.buildFromTemplate([
    ...(mac ? [{ label: "Surf", submenu: [{ role: "about" }, { type: "separator" }, settingsItem, { type: "separator" }, { role: "hide" }, { role: "hideOthers" }, { role: "unhide" }, { type: "separator" }, { role: "quit" }] }] : []),
    {
      label: "File",
      submenu: [
        { label: "Search…", accelerator: "CmdOrCtrl+K", click: focusSearch },
        { label: "Replay finder for your last map", accelerator: "CmdOrCtrl+L", click: findLast },
        { label: "Open replay file…", accelerator: "CmdOrCtrl+O", click: pickReplay },
        ...(mac ? [{ type: "separator" }, { role: "close" }] : [{ type: "separator" }, settingsItem, { type: "separator" }, { role: "quit" }]),
      ],
    },
    { role: "editMenu" },
    {
      label: "View",
      submenu: [
        { label: "Back", accelerator: mac ? "Cmd+[" : "Alt+Left", click: () => page?.webContents.navigationHistory.goBack() },
        { label: "Forward", accelerator: mac ? "Cmd+]" : "Alt+Right", click: () => page?.webContents.navigationHistory.goForward() },
        { label: "Reload", accelerator: "CmdOrCtrl+R", click: reload },
        { type: "separator" },
        { label: "Sidebar", accelerator: "CmdOrCtrl+B", click: toggleSidebar },
        { label: "Zoom in", accelerator: "CmdOrCtrl+Plus", click: () => zoom(0.5) },
        { label: "Zoom in", accelerator: "CmdOrCtrl+=", visible: false, acceleratorWorksWhenHidden: true, click: () => zoom(0.5) },
        { label: "Zoom out", accelerator: "CmdOrCtrl+-", click: () => zoom(-0.5) },
        { label: "Normal size", accelerator: "CmdOrCtrl+0", click: () => zoom(0) },
        { role: "togglefullscreen" },
        { type: "separator" },
        { label: "Developer tools", accelerator: mac ? "Alt+Cmd+I" : "Ctrl+Shift+I", click: () => page?.webContents.toggleDevTools() },
      ],
    },
    {
      role: "help",
      submenu: [
        { label: "Report a problem…", click: () => openSettings("general") },
        { label: "This page on the site", click: () => page && shell.openExternal(page.webContents.getURL()) },
        ...(updates?.state.on ? [{ label: "Look for an update", click: () => (openSettings("general"), updates.look()) }] : []),
        { label: "The app's files", click: async () => (await mkdir(app.getPath("userData"), { recursive: true }), shell.openPath(app.getPath("userData"))) },
      ],
    },
  ]);
}
