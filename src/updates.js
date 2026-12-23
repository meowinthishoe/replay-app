// New versions of the app: looked for on its GitHub releases a moment after its window opens and every few hours,
// downloaded in the background, and put in with a restart (or when the app is closed).
import updater from "electron-updater";

const EVERY = 4 * 3600000;

// The installed Windows app updates itself. Straight from this folder there's nothing to replace: SURF_UPDATES=<a file
// like the installed app's app-update.yml> tries it all up to the restart.
export function updaterFor({ installed, file = process.env.SURF_UPDATES }) {
  if (!installed && !file) return null;
  const u = new updater.NsisUpdater();
  if (!installed) Object.assign(u, { forceDevUpdateConfig: true, updateConfigPath: file });
  return u;
}

export class Updates {
  // state: { on, step: "" | "looking" | "newest" | "loading" | "ready" | "failed", version, percent }
  constructor({ updater: u, changed = () => {} }) {
    Object.assign(this, { updater: u, changed, state: { on: !!u, step: "", version: null, percent: 0 } });
    if (!u) return;
    Object.assign(u, { autoDownload: true, autoInstallOnAppQuit: true, logger: null, disableWebInstaller: true });
    u.on("update-available", ({ version }) => this.#set({ step: "loading", version, percent: 0 }));
    u.on("update-not-available", () => this.#set({ step: "newest" }));
    u.on("download-progress", ({ percent }) => Math.floor(percent) > this.state.percent && this.#set({ percent: Math.floor(percent) }));
    u.on("update-downloaded", ({ version }) => this.#set({ step: "ready", version, percent: 100 }));
    // (no connection, or the releases can't be read: tried again later)
    u.on("error", (err) => {
      console.error("couldn't update:", String(err?.message || err).split("\n")[0].slice(0, 200));
      this.#set({ step: "failed" });
    });
  }
  #set(changes) {
    Object.assign(this.state, changes);
    this.changed();
  }
  start() {
    if (this.updater) setInterval(() => this.look(), EVERY).unref?.();
  }
  // its window was opened: by starting it, or again while it was only next to the clock
  opened(after = 8000) {
    if (!this.updater) return;
    clearTimeout(this.soon);
    this.soon = setTimeout(() => this.look(), after);
    this.soon.unref?.();
  }
  look() {
    if (!this.updater || ["looking", "loading", "ready"].includes(this.state.step)) return;
    this.#set({ step: "looking" });
    // (what goes wrong comes as an "error" as well)
    return this.updater.checkForUpdates().then((r) => r?.downloadPromise, () => {})?.catch(() => {});
  }
  // the installer runs by itself, without a window, and opens the new version
  restart() {
    if (this.state.step === "ready") this.updater.quitAndInstall(true, true);
  }
}
