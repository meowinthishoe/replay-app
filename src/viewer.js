// Beside the site's replay viewer: runs of my own to race the one that's open (picked on the replays page), a button that
// saves the part between A and B as a clip, and my notes on the map. The viewer says when it's there with "app-replay" (EDITS in
// scripts/sync.mjs).
import { clipBits } from "/__app/viewer-clip.js";

const CDN = "https://cdn.momentum-mod.org/runs/", RACE = "app-race";
const clock = (t) => `${t >= 60 ? `${Math.floor(t / 60)}:` : ""}${(t % 60).toFixed(3).padStart(t >= 60 ? 6 : 1, "0")}`;

// the replays page picked these to race: [{ hash, label, time }] beside the run that's opened
export function race(first, others, more = "") {
  sessionStorage.setItem(RACE, JSON.stringify({ run: first.hash, others }));
  location.assign(`/replay/${encodeURIComponent(first.map)}?run=${first.hash}${more}`);
}
function racers(url) {
  try {
    const { run, others } = JSON.parse(sessionStorage.getItem(RACE) || "{}");
    return url === CDN + run && others.length ? others.slice(0, 5) : [];
  } catch {
    return [];
  }
}

function clipButton({ state, view3d, loop, rate, play, startClip, seek, time }) {
  const b = Object.assign(document.createElement("button"), { type: "button", className: "rv-icon app-clip", textContent: "Save clip" });
  let on = false;
  const draw = () => {
    b.hidden = !loop.active && !on;
    b.disabled = view3d.recording && !on;
    const secs = loop.active ? (loop.b - loop.a) / Math.max(0.1, Math.abs(Number(rate.value))) : 0;
    b.title = `save this part (A to B, ${secs.toFixed(1)} s) as a video${clipBits(secs) ? " that fits on Discord (under 10 MB)" : ". it's too long to fit on Discord without paying (10 MB)"}`;
  };
  b.addEventListener("click", () => {
    if (on) return stop();
    if (!loop.active || play.disabled || view3d.recording) return;
    const { a, b: end } = loop, speed = Number(rate.value);
    if (speed <= 0) rate.value = "1";
    window.appClipBits = clipBits((end - a) / Number(rate.value)) || undefined;
    // (without the loop, or it would start over before it's stopped)
    loop.set(null, null);
    seek(a);
    startClip();
    delete window.appClipBits;
    on = view3d.recording;
    const back = () => {
      on = false;
      b.textContent = "Save clip";
      if (speed <= 0) rate.value = String(speed);
      loop.set(a, end);
      if (!play.disabled && play.textContent !== "▶") state.toggle();
      draw();
    };
    if (!on) return back();
    b.textContent = "Stop";
    draw();
    const look = () => {
      if (!on) return;
      if (!view3d.recording || !b.isConnected) return back();
      if (time() >= end) return stop();
      requestAnimationFrame(look);
    };
    stop = () => {
      on = false;
      state.finishRecording();
      back();
    };
    look();
  });
  let stop = () => {};
  // (A or B set, with the buttons, the keys or beside a stage: each redraws the band)
  new MutationObserver(draw).observe(loop.band, { attributes: true });
  rate.addEventListener("change", draw);
  loop.controls.after(b);
  draw();
}

// what I wrote in the map's diary (src/diary-page.js), under the view
async function notes({ controls, run }) {
  const map = String(run?.map || "").toLowerCase();
  if (!/^[\w.-]{1,64}$/.test(map)) return;
  const d = await (await fetch("/__app/diary", { method: "POST", body: JSON.stringify({ map, note: null }) })).json();
  if (d.error || !controls.isConnected) return;
  const make = (tag, props) => Object.assign(document.createElement(tag), props), box = make("details", { className: "app-notes", open: !!d.note });
  const text = make("p", { textContent: d.note || "nothing yet. " });
  if (!d.note) text.append(make("a", { href: `/surf?diary&map=${encodeURIComponent(map)}`, textContent: "write some in the map diary" }));
  box.append(make("summary", { textContent: `your notes on ${map}` }), text);
  if (d.note) box.append(make("a", { href: `/surf?diary&map=${encodeURIComponent(map)}`, textContent: "open the diary" }));
  (controls.closest(".r3-stage") || controls).after(box);
}

addEventListener("app-replay", ({ detail: d }) => {
  if (window === window.top) setTimeout(() => notes(d).catch(() => {}));
  const others = racers(d.url);
  if (others.length) d.view3d.race(others.map((r) => ({ replay: CDN + r.hash, label: r.label, by: r.label, time: clock(r.time), seconds: r.time })));
  // (once its buttons are on the page)
  if (d.view3d.recordable) setTimeout(() => d.loop.controls.isConnected && clipButton(d));
});
