const { contextBridge, ipcRenderer } = require("electron");

// (whether anybody can see the window: minimized, or all of it behind another one, they can't)
document.addEventListener("visibilitychange", () => ipcRenderer.send("seen", !document.hidden));

const ask = (name) => (...args) => ipcRenderer.invoke(name, ...args);
const hear = (name) => (fn) => ipcRenderer.on(name, (_ev, value) => fn(value));
contextBridge.exposeInMainWorld("surf", {
  ...Object.fromEntries(["state", "go", "search", "suggest", "back", "forward", "reload", "sidebar", "panel", "skip", "forget", "settings", "set", "restart", "news", "screen", "copy", "backup", "restore", "page", "used", "report"].map((n) => [n, ask(n)])),
  openFile: ask("open-file"), pageMenu: ask("page-menu"), findMe: ask("find-me"), setMe: ask("set-me"), changeMe: ask("change-me"), lookForUpdate: ask("look-for-update"), clearFiles: ask("clear-files"), discordSays: ask("discord-says"), showBackups: ask("show-backups"), tryAlert: ask("try-alert"), noReport: ask("no-report"), pickReplaysFolder: ask("pick-replays-folder"),
  onState: hear("state"), onFocusSearch: hear("focus-search"),
});
