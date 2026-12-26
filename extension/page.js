// A button next to every time on Momentum Mod's leaderboards: it opens the run in the Surf app, or without it on the site.
// The page's own answers from Momentum say which replay a time is, so nothing extra is asked for. (That's why this runs as part
// of the page, "world": "MAIN". It has no access to anything else of the browser's, and sends nothing anywhere.)
(() => {
  const LINK = "surfapp://run/"; // the app's (src/links.js)
  const SITE = "https://www.ibemeowing.xyz/replay/";
  const HAS_APP = "surf-app"; // kept in the browser for this website: the app opened before
  const HASH = /^[0-9a-f]{40}$/;

  // ── what the page was told ──
  let board = []; // the leaderboard that's shown: its runs, in its order
  const maps = new Map(); // a map's number → its name
  function heard(url, text) {
    const path = /^https:\/\/api\.momentum-mod\.org\/v1\/maps\/[\w.-]+(\/leaderboard)?(?:\?|$)/.exec(url);
    if (!path) return;
    const said = JSON.parse(text);
    if (!path[1]) maps.set(said.id, said.name);
    else if (Array.isArray(said.data)) board = said.data;
    soon();
  }
  const open = XMLHttpRequest.prototype.open;
  XMLHttpRequest.prototype.open = function (method, url, ...more) {
    try {
      const { href } = new URL(url, location.href);
      this.addEventListener("load", () => {
        try {
          if (this.status === 200) heard(href, this.responseType === "json" ? JSON.stringify(this.response) : this.responseText);
        } catch {}
      }, { once: true });
    } catch {}
    return open.call(this, method, url, ...more);
  };

  // ── the buttons ──
  // a time as the page writes it (its timing.pipe.ts): rounded down, "1.05", "01:02.03" or "01:02:03"
  const two = (n) => String(Math.trunc(n)).padStart(2, "0");
  function timing(secs) {
    const h = Math.trunc(secs / 3600), m = Math.trunc((secs / 60) % 60), s = Math.trunc(secs % 60), hundredths = two(Math.trunc((secs % 1) * 1000) / 10);
    return h > 0 ? `${two(h)}:${two(m)}:${two(s)}` : m > 0 ? `${two(m)}:${two(s)}.${hundredths}` : `${s}.${hundredths}`;
  }
  // the run a row shows: the one at its place in the list, if it's that player's and that time
  function runOf(row, i) {
    const run = board[i], id = /\/profile\/(\d+)$/.exec(row.querySelector("m-user a")?.getAttribute("href") || "")?.[1];
    if (!run || String(run.userID) !== id || !HASH.test(run.replayHash)) return null;
    return [...row.querySelectorAll("p")].some((p) => p.textContent.trim() === timing(run.time)) ? run : null;
  }
  // puts a run's button after `beside`, or takes it away
  function place(beside, run) {
    const there = beside.nextElementSibling?.matches(".surf-watch") ? beside.nextElementSibling : null;
    if (!run) return void there?.remove();
    if (there?.dataset.run === run.replayHash) return;
    there?.remove();
    const b = document.createElement("button");
    b.type = "button";
    b.className = "surf-watch";
    b.dataset.run = run.replayHash;
    b.title = "watch the replay";
    b.setAttribute("aria-label", `watch ${run.user?.alias || "this player"}'s replay`);
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg"), path = document.createElementNS("http://www.w3.org/2000/svg", "path");
    svg.setAttribute("viewBox", "0 0 10 10");
    svg.setAttribute("aria-hidden", "true");
    path.setAttribute("d", "M1.5 0v10L10 5z");
    svg.append(path);
    b.append(svg);
    b.addEventListener("click", () => watch(run));
    beside.after(b);
  }
  function draw() {
    [...document.querySelectorAll("m-map-leaderboard m-user")].forEach((user, i) => {
      const who = user.parentElement, row = who?.parentElement;
      if (row) place(who, runOf(row, i));
    });
  }
  let waiting = false;
  function soon() {
    if (waiting) return;
    waiting = true;
    requestAnimationFrame(() => {
      waiting = false;
      draw();
    });
  }
  // (its own buttons change the page too: drawing again then finds nothing to do)
  new MutationObserver(soon).observe(document, { childList: true, subtree: true, characterData: true });

  // ── opening one ──
  // A page isn't told whether anything opened, only that its window isn't in front any more. The first time that's right away,
  // when the browser asks whether it may open the app: without that there's no app, and the site has the replay too. Once it
  // may open it without asking, the app can take a few seconds to start: then the site is offered, not opened next to it
  const kept = (yes) => {
    try {
      if (yes === undefined) return localStorage.getItem(HAS_APP) === "1";
      if (yes) localStorage.setItem(HAS_APP, "1");
      else localStorage.removeItem(HAS_APP);
    } catch {}
    return false;
  };
  let unsure = 0, left = null;
  function watch(run) {
    const map = maps.get(run.mapID) || /^\/maps\/([\w.-]+)/.exec(location.pathname)?.[1] || "map";
    const site = `${SITE}${encodeURIComponent(map.toLowerCase())}?run=${run.replayHash}`;
    clearTimeout(unsure);
    removeEventListener("blur", left);
    // (the app is only made for these two. Linux asks whether it may open it also when there's nothing to open)
    if (!/Windows NT|Mac OS X/.test(navigator.userAgent)) return openSite(site);
    const known = kept();
    left = () => {
      clearTimeout(unsure);
      kept(true);
    };
    addEventListener("blur", left, { once: true });
    unsure = setTimeout(() => {
      removeEventListener("blur", left);
      if (!document.hasFocus()) return;
      kept(false);
      if (known) say("nothing opened? ", site);
      else openSite(site);
    }, known ? 6000 : 1500);
    location.href = LINK + run.replayHash;
  }
  // a record on a profile (profile.js): its replay is on the map's leaderboard. Without it there, the site looks for it itself
  document.addEventListener("surf-watch", async (ev) => {
    const { map, mapID, user, gamemode = 1, trackType = 0, trackNum = 1, style = 0 } = JSON.parse(ev.detail);
    const url = `https://api.momentum-mod.org/v1/maps/${Number(mapID)}/leaderboard?gamemode=${Number(gamemode)}&trackType=${Number(trackType)}&trackNum=${Number(trackNum)}&style=${Number(style)}&userIDs=${Number(user)}`;
    let res = await fetch(url).catch(() => null);
    // (Momentum has had too many questions, or didn't answer: once more. Browsers let a click open something for five seconds)
    if (!res || res.status === 429 || res.status >= 500) {
      await new Promise((r) => setTimeout(r, 1500));
      res = await fetch(url).catch(() => null);
    }
    const run = res?.ok ? (await res.json().catch(() => null))?.data?.find((r) => r.userID === user && HASH.test(r.replayHash)) : null;
    maps.set(mapID, map);
    if (run) watch(run);
    else openSite(`${SITE}${encodeURIComponent(map.toLowerCase())}${trackType ? `/${trackType === 1 ? "s" : "b"}${Number(trackNum)}` : ""}?user=${Number(user)}`);
  });
  // (a browser that doesn't let it open a tab: a link to press)
  function openSite(site) {
    const tab = window.open(site, "_blank");
    if (tab) tab.opener = null;
    else say("", site);
  }
  let gone = 0;
  function say(text, link) {
    document.querySelector(".surf-say")?.remove();
    const box = document.createElement("div"), a = document.createElement("a");
    box.className = "surf-say";
    box.setAttribute("role", "status");
    Object.assign(a, { href: link, target: "_blank", rel: "noopener", textContent: "watch it on ibemeowing.xyz" });
    box.append(text, a);
    document.body.append(box);
    clearTimeout(gone);
    gone = setTimeout(() => box.remove(), 12000);
  }
})();
