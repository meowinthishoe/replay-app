// Beside the site's replay viewer: runs of my own to race the one that's open (picked on the replays page), a button that
// saves the part between A and B as a clip, my notes on the map, and notes pinned to a moment. The viewer says when it's there with "app-replay" (EDITS in
// scripts/sync.mjs).
import { clock } from "/__app/clock.js";
import { clipBits } from "/__app/viewer-clip.js";

const CDN = "https://cdn.momentum-mod.org/runs/", RACE = "app-race";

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
  // (under the notes in this replay, whichever is there first)
  const stage = controls.closest(".r3-stage") || controls, under = stage.nextElementSibling;
  (under?.matches(".app-notes") ? under : stage).after(box);
}

// notes at a moment of this replay (src/moments.js): a button that pins one where playback is, a word over the view when it
// gets there, and the list under it
const SHOWS = 4; // seconds
const REPLAY = /(?:\/runs\/([0-9a-f]{40})|\/([\w.-]{1,120}\.rec))$/;
async function moments({ state, url, run, play, controls, loop, rate, seek, time }) {
  const m = REPLAY.exec(url || ""), replay = m?.[1] || m?.[2], map = String(run?.map || "").toLowerCase(), stage = controls.closest(".r3-stage");
  if (!replay || !stage || !/^[\w.-]{1,64}$/.test(map)) return;
  const say = async (what) => {
    const d = await (await fetch("/__app/moments", { method: "POST", body: JSON.stringify({ replay, ...what }) })).json();
    if (d.error) throw new Error(d.error);
    return d.moments;
  };
  const make = (tag, props = {}, ...kids) => {
    const n = Object.assign(document.createElement(tag), props);
    n.append(...kids);
    return n;
  };
  let list = await say({});
  const pop = make("div", { className: "app-moment", hidden: true }), under = make("details", { className: "app-notes", open: true });
  pop.setAttribute("role", "status");
  const go = (t) => {
    if (play.textContent !== "▶") state.toggle();
    seek(t);
  };
  const draw = () => {
    under.hidden = !list.length;
    under.replaceChildren(make("summary", { textContent: "notes in this replay" }), ...list.map((x) => {
      const at = make("button", { type: "button", className: "more", textContent: clock(x.t), title: "go there" }), off = make("button", { type: "button", className: "more", textContent: "[remove]" });
      at.addEventListener("click", () => go(x.t));
      off.setAttribute("aria-label", `remove the note at ${clock(x.t)}`);
      off.addEventListener("click", async () => {
        list = await say({ remove: x.id }).catch(() => list);
        draw();
      });
      return make("p", { className: "app-moment-row" }, at, make("span", { textContent: x.text }), off);
    }));
  };
  // (over the view, so it's there in fullscreen too)
  const box = make("input", { type: "text", maxLength: 300, placeholder: "turn earlier here…" }), said = make("span"), at = make("b"), cancel = make("button", { type: "button", textContent: "cancel" });
  const form = make("form", { className: "app-moment app-moment-new", hidden: true, autocomplete: "off" }, at, box, make("button", { type: "submit", textContent: "save" }), cancel, said);
  box.setAttribute("aria-label", "a note at this moment");
  said.setAttribute("role", "status");
  let when = 0;
  const b = make("button", { type: "button", className: "rv-icon app-note-add", textContent: "Add note", title: "pin a note to this moment: it shows up when playback gets here" });
  const close = () => {
    form.hidden = true;
    b.focus();
  };
  b.addEventListener("click", () => {
    if (!form.hidden) return close();
    if (play.textContent !== "▶") state.toggle();
    when = Math.max(0, time());
    at.textContent = clock(when);
    box.value = said.textContent = "";
    form.hidden = false;
    box.focus();
  });
  cancel.addEventListener("click", close);
  // (the viewer has keys of its own)
  for (const ev of ["keydown", "keyup"]) form.addEventListener(ev, (e) => {
    e.stopPropagation();
    if (ev === "keydown" && e.key === "Escape") close();
  });
  form.addEventListener("submit", async (ev) => {
    ev.preventDefault();
    try {
      const track = run.trackType === 1 ? `s${run.trackNum || 1}` : run.trackType === 2 ? `b${run.trackNum || 1}` : "main";
      list = await say({ add: { map, replay, t: when, text: box.value, run: { time: run.time, date: run.date, track } } });
      draw();
      close();
    } catch (err) {
      said.textContent = err.message;
    }
  });
  loop.controls.after(b);
  stage.append(pop, form);
  stage.after(under);
  draw();
  const look = setInterval(() => {
    if (!controls.isConnected) return clearInterval(look);
    const t = time(), long = SHOWS * Math.max(0.25, Math.abs(Number(rate.value)) || 1), x = form.hidden ? list.findLast((x) => t >= x.t - 0.02 && t < x.t + long) : null;
    if (x && pop.textContent !== x.text) pop.textContent = x.text;
    if (pop.hidden !== !x) pop.hidden = !x;
  }, 100);
}

addEventListener("app-replay", ({ detail: d }) => {
  if (window === window.top) setTimeout(() => moments(d).catch(() => {}));
  if (window === window.top) setTimeout(() => notes(d).catch(() => {}));
  const others = racers(d.url);
  if (others.length) d.view3d.race(others.map((r) => ({ replay: CDN + r.hash, label: r.label, by: r.label, time: clock(r.time), seconds: r.time })));
  // (once its buttons are on the page)
  if (d.view3d.recordable) setTimeout(() => d.loop.controls.isConnected && clipButton(d));
});
