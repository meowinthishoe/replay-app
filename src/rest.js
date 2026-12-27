// While nobody can see the window for a few minutes, the app puts the page away and gives its memory back (src/main.js
// rest). It asks appRest() first, and opens the same page again when the window is looked at: this puts it back to
// where it was. What the page keeps for its tab (sessionStorage) is handed over, with BACK in it.
const BACK = "app-back", PATIENCE = 60000; // ms: how long a page may take to be as long as it was
const here = () => location.pathname + location.search;
let replay = null; // the replay that's open (EDITS in scripts/sync.mjs)

// → what to hand over, or null: something here would be lost
window.appRest = () => {
  // (the analyzer and Surfport can have files in them that aren't in their address)
  if (!/^\/(?:surf|replay)(?:\/|$)/.test(location.pathname)) return null;
  // (something half written)
  if ([...document.querySelectorAll("form.goal-form")].some((x) => x.checkVisibility()) || [...document.querySelectorAll(".app-moment-new input")].some((x) => x.value.trim() && x.checkVisibility()) || [...document.querySelectorAll("textarea")].some((x) => x.value !== x.defaultValue)) return null;
  const d = replay?.controls.isConnected ? replay : null;
  if (d) {
    // (a video being made, or ghosts picked by hand: the replays page's race comes back by itself)
    const { others = [] } = JSON.parse(sessionStorage.getItem("app-race") || "{}");
    const ghosts = document.querySelector(".r3-pack-message")?.parentElement.querySelectorAll('button[aria-pressed="true"]').length || 0;
    if (d.view3d.recording || ghosts > others.length) return null;
  }
  sessionStorage.setItem(BACK, JSON.stringify({ path: here(), scroll: scrollY, tall: document.documentElement.scrollHeight, ...(d && { t: d.time(), rate: d.rate.value, playing: d.play.textContent !== "▶" }) }));
  return { ...sessionStorage };
};

let back = null;
try {
  back = JSON.parse(sessionStorage.getItem(BACK));
  sessionStorage.removeItem(BACK);
} catch {}
if (back?.path !== here()) back = null;

addEventListener("app-replay", ({ detail: d }) => {
  replay = d;
  if (back?.t == null) return;
  const { t, rate, playing } = back;
  back = null;
  // (once the viewer is done putting itself together)
  setTimeout(() => {
    if (!d.controls.isConnected) return;
    if (d.rate.value !== rate) {
      d.rate.value = rate;
      d.rate.dispatchEvent(new Event("change"));
    }
    d.seek(t);
    if (playing) d.state.remote?.play();
    else d.state.remote?.pause();
  });
});

// (lists come in after the page itself, and more is put into their rows after that, which moves what's on screen. So it's
// kept at the same place until the page is as long as it was, or somebody scrolls. Not only from "load" on: that waits for
// every picture)
if (back?.scroll > 0 && back.t == null) {
  const { scroll, tall = 0 } = back, until = performance.now() + PATIENCE, stop = new AbortController();
  for (const ev of ["wheel", "pointerdown", "keydown", "touchstart"]) addEventListener(ev, () => stop.abort(), { signal: stop.signal, passive: true });
  const look = () => {
    if (stop.signal.aborted) return;
    const long = document.documentElement.scrollHeight, off = () => Math.abs(scrollY - scroll) >= 2;
    if (off() && long - innerHeight >= scroll) scrollTo({ top: scroll, behavior: "instant" });
    if ((!off() && long >= tall && document.readyState !== "loading") || performance.now() > until) return stop.abort();
    setTimeout(look, 100);
  };
  look();
}
