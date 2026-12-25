// "download my replays", on your replays and before 1.0: my pbs' replays from Momentum Mod onto this computer (src/grab.js).
import { button, el, fmt, many, ask } from "/__app/kit.js";

const say = (what = {}) => ask("/__app/grab", what), LOOK = 1000;
// box: where it goes
export function grabBox(box) {
  const note = el("p", "surf-all-note"), bar = el("div", "week-bar", el("i")), said = el("p", "surf-all-note"), nobody = document.documentElement.dataset.app === "nobody";
  let timer = 0;
  const does = (what) => () => draw(what);
  const go = button("mm-vs-go", "download my replays", does({ go: true })), stop = button("more", "[stop]", does({ stop: true })), folder = button("more", "[open their folder]", does({ folder: true }));
  said.setAttribute("role", "status");
  bar.setAttribute("role", "progressbar");
  bar.setAttribute("aria-label", "replays downloaded");
  note.textContent = "momentum mod keeps the replay of your pb on every map, stage and bonus, also the ones from before you had it on this computer. of slower runs it only keeps the time. they go into the game's replays folder, so you can play them in the game too (without the game here, into a folder of the app's), and show up in your replays, get faster, the map diary and everywhere else that reads your runs. press it again later for the new ones: the old ones stay.";
  const show = (d) => {
    const done = d.all == null ? 0 : d.there + d.got + d.gone + d.failed;
    go.hidden = d.busy;
    go.disabled = nobody;
    stop.hidden = bar.hidden = !d.busy;
    folder.hidden = !d.have;
    go.textContent = d.have ? "look for new ones" : "download my replays";
    bar.firstChild.style.width = `${d.all ? (100 * done) / d.all : 0}%`;
    for (const [k, v] of [["min", 0], ["max", d.all || 1], ["now", done]]) bar.setAttribute(`aria-value${k}`, String(v));
    const here = d.have ? `${many(d.have, "replay")} downloaded so far${d.inGame ? `, ${d.inGame === d.have ? "all" : fmt(d.inGame)} in the game's folder` : ""}` : "";
    said.textContent = nobody ? "say who you are first: press “my stats” on the left"
      : d.busy ? (d.all == null ? "asking momentum mod which there are…" : `${fmt(done)} of ${fmt(d.all)}…${d.looking ? " now looking at the beta maps, which momentum mod has to be asked about one at a time. this can take a minute or two" : ""}`)
        : d.error ? `couldn't download them :( ${d.error}`
          : d.all == null ? here
            : [d.stopped ? "stopped" : d.got ? `${many(d.got, "new replay")}` : d.failed ? "" : d.all ? "you have all of them already" : "momentum mod has no replays of yours", d.failed && `${fmt(d.failed)} couldn't be downloaded right now: press it again for those`, d.gone && `momentum mod has no file of ${fmt(d.gone)}`, d.apart && "the game's folder couldn't be written to, so some are in the app's own folder for now", d.unread && `${many(d.unread, "beta map")} couldn't be looked at right now: press it again for those`, here].filter(Boolean).join(". ");
  };
  async function draw(what) {
    clearTimeout(timer);
    const d = await say(what).catch((err) => ({ error: err.message }));
    show(d);
    if (d.busy) timer = setTimeout(draw, LOOK);
  }
  box.replaceChildren(note, el("div", "lib-actions", go, stop, folder), bar, said);
  draw();
}
