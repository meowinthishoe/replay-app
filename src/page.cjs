// Runs beside the site's pages in the app: says which replay is open (for "recent") and who "me" is, opens a replay
// file dropped anywhere on the page, and shows the app's messages.
const { ipcRenderer, webUtils } = require("electron");

if (window === window.top) {
  let last = "";
  const look = () => {
    const head = document.querySelector(".rv-head");
    if (!head) return void (last = "");
    const map = head.querySelector(".rv-map")?.textContent || "", about = head.querySelector(".rv-sub")?.textContent || "";
    const path = location.pathname + location.search;
    if (!map || !path.startsWith("/replay/") || last === path + about) return;
    last = path + about;
    ipcRenderer.send("replay-open", { path, map, about });
  };
  // nobody said who they are: a map's page asks where their pb would be, and the list of maps doesn't count theirs
  const nobody = () => {
    const none = document.querySelector(".mp-none:not(.app-ask)"), count = document.querySelector(".mb-count"), up = document.querySelector(".mb-sub a");
    if (up) up.parentNode.textContent = up.parentNode.textContent.replace(/ · [^·]*$/, "");
    if (none) {
      const ask = Object.assign(document.createElement("button"), { type: "button", className: "more", textContent: "[say who you are to see your pb here]" });
      ask.addEventListener("click", () => ipcRenderer.send("ask-me"));
      none.classList.add("app-ask");
      none.replaceChildren(ask);
    }
    const text = count?.textContent.replace(/ · 0 (?:of them )?finished by me$/, "");
    if (text && text !== count.textContent) count.textContent = text;
  };
  addEventListener("DOMContentLoaded", () => {
    const { app } = document.documentElement.dataset;
    new MutationObserver(app === "nobody" ? () => (look(), nobody()) : look).observe(document.body, { childList: true, subtree: true });
  });
  // "that's me" next to a player looked up
  addEventListener("click", (ev) => {
    if (!ev.target.closest?.(".mm-me-btn")) return;
    const me = JSON.parse(localStorage.getItem("surf-me") || "null");
    if (me) ipcRenderer.send("that-is-me", me);
  });

  // Surfport: the finished map can go straight into the game
  if (/^\/port\/?$/.test(location.pathname)) addEventListener("DOMContentLoaded", () => {
    const zip = document.getElementById("download"), how = document.querySelector(".install strong"), what = document.querySelector(".install .sub"), command = document.getElementById("command");
    if (!zip || !how || !what || !command) return;
    document.querySelector(".wordmark").href = "/port";
    const put = Object.assign(document.createElement("button"), { type: "button", id: "app-put", className: "primary" }), both = Object.assign(document.createElement("div"), { className: "app-get" });
    const said = document.createElement("p");
    said.setAttribute("role", "status");
    zip.replaceWith(both);
    both.append(put, zip, said);
    const was = [how.textContent, [...what.childNodes]];
    const fresh = () => {
      put.textContent = "Put it in Momentum Mod";
      put.disabled = false;
      said.textContent = "";
      how.textContent = was[0];
      what.replaceChildren(...was[1]);
    };
    fresh();
    // (another map is ready: the page changes the link)
    new MutationObserver(fresh).observe(zip, { attributes: true, attributeFilter: ["href"] });
    put.addEventListener("click", async () => {
      const url = zip.href, now = () => zip.href === url;
      put.disabled = true;
      put.textContent = "Putting it there…";
      said.textContent = "";
      let r = await ipcRenderer.invoke("port-start", url).catch((err) => ({ error: err.message }));
      if (r?.ready) {
        Object.assign(document.createElement("a"), { href: url, download: zip.download }).click();
        r = await ipcRenderer.invoke("port-result").catch((err) => ({ error: err.message }));
      }
      if (!now()) return;
      if (!r?.map) {
        fresh();
        said.textContent = r?.error || "";
        return;
      }
      put.textContent = r.there ? "Already there" : "It’s in Momentum Mod";
      how.textContent = r.there ? "Momentum Mod already has this map" : r.zones ? "The map and its timer zones are in the game" : "The map is in the game, without timer zones";
      what.textContent = "Open the console in game (~) and run this.";
    });
  });

  // (the replay analyzer has a drop box of its own)
  const mine = (ev) => !location.pathname.startsWith("/replayanalyzer") && [...(ev.dataTransfer?.types || [])].includes("Files");
  addEventListener("dragover", (ev) => mine(ev) && ev.preventDefault());
  addEventListener("drop", (ev) => {
    if (!mine(ev)) return;
    ev.preventDefault();
    const file = [...ev.dataTransfer.files].find((f) => /\.mtv$/i.test(f.name));
    if (file) ipcRenderer.send("replay-drop", webUtils.getPathForFile(file));
    else toast("drop a Momentum Mod replay (.mtv) to watch it");
  });
}

let box = null, timer = null;
function toast(text) {
  if (!document.body) return;
  box ||= document.createElement("div");
  box.setAttribute("role", "status");
  box.style.cssText = "position:fixed;z-index:2147483647;left:50%;bottom:28px;transform:translateX(-50%);max-width:min(560px,90vw);padding:10px 16px;border-radius:10px;background:#2f2b2e;color:#ece5e1;font:13px/1.4 'JetBrains Mono',monospace;box-shadow:0 6px 24px rgba(0,0,0,.5)";
  box.textContent = text;
  // (inside whatever is fullscreen, or it wouldn't show)
  (document.fullscreenElement || document.body).append(box);
  clearTimeout(timer);
  timer = setTimeout(() => box.remove(), 6000);
}
ipcRenderer.on("toast", (_ev, text) => toast(String(text)));
