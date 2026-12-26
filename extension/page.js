// A button next to every time on Momentum Mod's dashboard that has a replay: it opens the run in the Surf app.
// The page's own answers from Momentum say which replay a time is, so nothing extra is asked for. (That's why this runs as part
// of the page, "world": "MAIN". It has no access to anything else of the browser's, and sends nothing anywhere.)
(() => {
  const LINK = "surfapp://run/"; // the app's (src/links.js)
  const GET_APP = "https://github.com/meowinthishoe/replay-app/releases/latest";
  const API = "https://api.momentum-mod.org/v1";
  const HASH = /^[0-9a-f]{40}$/;

  // ── what the page was told ──
  let board = []; // the leaderboard that's shown: its runs, in its order
  const pbs = new Map(); // from a player's run history: a run's number → its replay's hash, or null until it's asked for
  function heard(url, text) {
    const path = /^https:\/\/api\.momentum-mod\.org\/v1\/(maps\/\d+\/leaderboard|runs)(?:\?|$)/.exec(url)?.[1];
    if (!path) return;
    const { data } = JSON.parse(text);
    if (!Array.isArray(data)) return;
    if (path !== "runs") board = data;
    // (Momentum only keeps the replays of pbs)
    else for (const run of data) if (run.isPB) pbs.set(String(run.id), run.leaderboardRun?.replayHash || pbs.get(String(run.id)) || null);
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
  // puts a button after `beside`, or takes it away. key: which run it's for
  function place(beside, key, label) {
    const there = beside.nextElementSibling?.matches(".surf-watch") ? beside.nextElementSibling : null;
    if (!key) return void there?.remove();
    if (there?.dataset.run === key) return;
    there?.remove();
    const b = document.createElement("button");
    b.type = "button";
    b.className = "surf-watch";
    b.dataset.run = key;
    b.title = "watch it in the surf app";
    b.setAttribute("aria-label", label);
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg"), path = document.createElementNS("http://www.w3.org/2000/svg", "path");
    svg.setAttribute("viewBox", "0 0 10 10");
    svg.setAttribute("aria-hidden", "true");
    path.setAttribute("d", "M1.5 0v10L10 5z");
    svg.append(path);
    b.append(svg);
    b.addEventListener("click", () => watch(b));
    beside.after(b);
  }
  function draw() {
    [...document.querySelectorAll("m-map-leaderboard m-user")].forEach((user, i) => {
      const who = user.parentElement, row = who?.parentElement;
      if (!row) return;
      const run = runOf(row, i);
      place(who, run?.replayHash, run && `watch ${run.user?.alias || "this"}'s run in the surf app`);
    });
    for (const a of document.querySelectorAll('m-profile-run-history a[href^="/runs/"]')) {
      const id = a.getAttribute("href").slice(6);
      place(a, pbs.has(id) ? id : null, `watch ${a.textContent.trim()} in the surf app`);
    }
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
  async function hashOf(id) {
    if (!pbs.get(id)) {
      const res = await fetch(`${API}/runs/${id}?expand=leaderboardRun`);
      if (!res.ok) throw new Error(`momentum mod answered ${res.status}`);
      pbs.set(id, (await res.json()).leaderboardRun?.replayHash || null);
    }
    return pbs.get(id);
  }
  async function watch(b) {
    const key = b.dataset.run;
    if (b.getAttribute("aria-busy")) return;
    b.setAttribute("aria-busy", "true");
    try {
      const hash = HASH.test(key) ? key : await hashOf(key);
      if (!HASH.test(hash)) return say("momentum mod has no replay of that run any more");
      launch(LINK + hash);
    } catch (err) {
      say(`couldn't look up that replay: ${err.message}`);
    } finally {
      b.removeAttribute("aria-busy");
    }
  }
  // (a page isn't told whether anything opened. When something did, or the browser asks about it, this window isn't in front any more)
  let unsure = 0;
  function launch(link) {
    clearTimeout(unsure);
    const left = () => clearTimeout(unsure);
    addEventListener("blur", left, { once: true });
    unsure = setTimeout(() => {
      removeEventListener("blur", left);
      if (document.hasFocus()) say("nothing opened? it needs the surf app, 1.21.0 or newer, opened at least once: ", GET_APP);
    }, 4000);
    location.href = link;
  }
  let gone = 0;
  function say(text, link) {
    document.querySelector(".surf-say")?.remove();
    const box = document.createElement("div");
    box.className = "surf-say";
    box.setAttribute("role", "status");
    box.append(text);
    if (link) {
      const a = document.createElement("a");
      Object.assign(a, { href: link, target: "_blank", rel: "noopener", textContent: "get it here" });
      box.append(a);
    }
    document.body.append(box);
    clearTimeout(gone);
    gone = setTimeout(() => box.remove(), 12000);
  }
})();
