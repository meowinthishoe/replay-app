// Runs beside the site's pages in the app: says which replay is open (for "recent") and who "me" is, opens a replay
// file dropped anywhere on the page, and shows the app's messages.
const { ipcRenderer, webUtils } = require("electron");

if (window === window.top) {
  // (this page was put away for a while: what it kept for its tab, src/rest.js. This runs in the empty page before it as well)
  if (location.protocol === "https:" && process.argv.includes("--surf-back")) for (const [k, v] of Object.entries(ipcRenderer.sendSync("kept") || {})) sessionStorage.setItem(k, v);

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
  // an error on the page ("couldn't load this right now :("): a button next to it sends it to who makes the app (src/reports.js),
  // unless that goes by itself
  const BROKEN = /(?:couldn't|busy|went wrong)[^]*:\(/;
  // (leaving or reloading a page breaks off what it was still loading, and it says so in its last moment: that's no problem.
  // This is gone along with the page before the wait is over)
  const STAYED = 1500;
  const offer = async (at) => {
    const text = at.textContent.trim();
    await new Promise((r) => setTimeout(r, STAYED));
    if (!at.isConnected || at.textContent.trim() !== text) return;
    const inside = at.parentElement?.closest("button, a") || null, by = inside || at.parentElement;
    if (!by || by.closest("textarea, .app-report") || !(await ipcRenderer.invoke("problem", text)) || !at.isConnected) return;
    if ((inside ? inside.parentElement : by).querySelector(":scope > .app-report")) return;
    const b = Object.assign(document.createElement("button"), { type: "button", className: "more app-report", textContent: "[send a report]" });
    b.addEventListener("click", async (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      b.disabled = true;
      b.textContent = "sending…";
      const { error } = (await ipcRenderer.invoke("report-this", text)) || {};
      b.textContent = error ? `[${error}: try again]` : "reported, thank you";
      b.disabled = !error;
    });
    if (inside) inside.after(" ", b);
    else by.append(" ", b);
  };
  const broken = (node) => {
    if (!BROKEN.test(node.textContent)) return;
    if (node.nodeType === Node.TEXT_NODE) return void offer(node);
    if (node.nodeType !== Node.ELEMENT_NODE || /^(?:SCRIPT|STYLE)$/.test(node.tagName)) return;
    const all = document.createTreeWalker(node, NodeFilter.SHOW_TEXT);
    while (all.nextNode()) if (BROKEN.test(all.currentNode.data) && !/^(?:SCRIPT|STYLE)$/.test(all.currentNode.parentElement?.tagName)) offer(all.currentNode);
  };
  // a map's page has nothing on it until Momentum answers: when that takes long it says so, or it looks broken
  const SLOW = 5000, waits = new WeakSet();
  const slow = () => {
    for (const p of document.querySelectorAll(".mp-body > .surf-wait, .mp-groups > .surf-wait")) {
      if (waits.has(p)) continue;
      waits.add(p);
      setTimeout(() => p.isConnected && p.append(" momentum mod is slow to answer right now, this can take up to a minute"), SLOW);
    }
  };
  addEventListener("DOMContentLoaded", () => new MutationObserver((all) => {
    slow();
    for (const m of all) for (const n of m.type === "characterData" ? [m.target] : m.addedNodes) broken(n);
  }).observe(document.body, { childList: true, characterData: true, subtree: true }));
  // (the players followed have new pbs, or were just looked at: following-page.js)
  ipcRenderer.on("following", () => dispatchEvent(new Event("app-following")));
  ipcRenderer.on("notices", () => dispatchEvent(new Event("app-notices")));
  ipcRenderer.on("day", () => dispatchEvent(new Event("app-day")));
  ipcRenderer.on("replays", () => dispatchEvent(new Event("app-replays")));
  // "that's me" next to a player looked up
  addEventListener("click", (ev) => {
    if (!ev.target.closest?.(".mm-me-btn")) return;
    const me = JSON.parse(localStorage.getItem("surf-me") || "null");
    if (me) ipcRenderer.send("that-is-me", me);
  });

  // Surfport: a finished map goes straight into the game, by itself. The button is for when it couldn't
  if (/^\/port\/?$/.test(location.pathname)) addEventListener("DOMContentLoaded", () => {
    const zip = document.getElementById("download"), how = document.querySelector(".install strong"), what = document.querySelector(".install .sub"), command = document.getElementById("command");
    if (!zip || !how || !what || !command) return;
    document.querySelector(".wordmark").href = "/port";
    const put = Object.assign(document.createElement("button"), { type: "button", id: "app-put", className: "primary" }), both = Object.assign(document.createElement("div"), { className: "app-get" });
    const said = document.createElement("p");
    said.setAttribute("role", "status");
    zip.replaceWith(both);
    // (in place of the button, once there's nothing left to press)
    const there = Object.assign(document.createElement("p"), { id: "app-in", hidden: true, innerHTML: '<svg aria-hidden="true"><use href="#i-check"/></svg>It’s in Momentum Mod' });
    both.append(put, there, zip, said);
    const fresh = () => {
      put.textContent = "Put it in Momentum Mod";
      put.disabled = put.hidden = false;
      there.hidden = true;
      said.textContent = "";
      how.textContent = "Not in the game yet";
      what.textContent = "Press the button, or extract the ZIP into the game folder yourself. Then run this in the console.";
    };
    fresh();
    // auto: the app does it, nobody pressed the button (then nothing is asked, and nothing of theirs replaced)
    const go = async (auto) => {
      const url = zip.href, now = () => zip.href === url;
      put.disabled = true;
      put.textContent = "Putting it there…";
      said.textContent = "";
      let r = await ipcRenderer.invoke("port-start", url, auto).catch((err) => ({ error: err.message }));
      if (r?.ready) {
        const end = ipcRenderer.invoke("port-result").catch((err) => ({ error: err.message }));
        Object.assign(document.createElement("a"), { href: url, download: zip.download }).click();
        r = await end;
      }
      if (r?.map) dispatchEvent(new Event("app-ported"));
      if (!now()) return;
      if (!r?.map) {
        fresh();
        const { map, zones, name } = r?.other || {};
        if (r?.missing) said.textContent = "Momentum Mod wasn’t found on this computer. Press the button to show where it is.";
        else if (name) {
          how.textContent = map ? "Momentum Mod has a different version of this map" : "The map is in the game, with other timer zones";
          what.textContent = "To play the one you have, open the console in game (~) and run this.";
          said.textContent = `Your game already has ${map ? `a different ${name}` : `other timer zones for ${name}`}, so nothing was changed. Press the button to replace ${map && zones ? "the map and its zones" : map ? "it" : "them"}.`;
        } else said.textContent = r?.error || "";
        return;
      }
      put.hidden = true;
      there.hidden = false;
      how.textContent = r.there ? "Momentum Mod already has this map" : r.zones ? "The map and its timer zones are in the game" : "The map is in the game, without timer zones";
      what.textContent = "Open the console in game (~) and run this.";
    };
    put.addEventListener("click", () => go(false));
    // (a map is ready: the page changes the link)
    new MutationObserver(() => {
      fresh();
      if (zip.href.startsWith("blob:")) go(true);
    }).observe(zip, { attributes: true, attributeFilter: ["href"] });

    // the page's own words are about a ZIP to unpack
    const intro = document.querySelector(".intro p"), steps = document.querySelectorAll("#guide ol li");
    if (intro) intro.replaceChildren("Paste a KSF link or map name. The Momentum Mod map", Object.assign(document.createElement("br"), { className: "wide" }), " and its timer zones go straight into your game.");
    if (steps.length === 4) {
      steps[0].textContent = "Paste a KSF link or map name and press Get map. The app puts the map and its timer zones into Momentum Mod’s folder by itself.";
      steps[1].textContent = "If you already have a different version of that map, the app leaves yours alone until you press the button to replace it.";
      steps[2].textContent = "If the map lists game assets, make sure those games are installed and mounted in Momentum Mod.";
    }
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
