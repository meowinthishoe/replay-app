// Under a points goal on my stats: when I'll get there, going by the last four weeks (src/pace.js). The list itself is the
// site's: it's drawn again now and then, and this goes back in.
import { ask, el, stored } from "/__app/kit.js";
import { arrival, pointsIn } from "/__app/pace.js";

let mine = null, asked = 0;
const stats = () => {
  // (no answer: asked again the next time the list is drawn)
  if (Date.now() - asked > 60000) (asked = Date.now()), (mine = ask("/api/surf").catch(() => ((asked = 0), null)));
  return mine;
};
// (which points the page shows can be changed on it)
const system = () => stored("surf-points-system") || stored("surf-points-default") || "mm";
async function put(box) {
  const goals = [...box.querySelectorAll(".goal:not(.done)")].map((li) => [li, /^reach ([\d,]+) points/.exec(li.querySelector(".goal-name")?.textContent || "")]).filter(([li, m]) => m && !li.querySelector(".goal-pace"));
  if (!goals.length) return;
  const p = pointsIn(await stats(), system());
  for (const [li, m] of goals) {
    const text = p && arrival(p.history, p.total, Number(m[1].replace(/,/g, "")));
    if (text && li.isConnected && !li.querySelector(".goal-pace")) li.append(el("p", "goal-sub goal-pace", text));
  }
}
export function goals() {
  const box = document.getElementById("momentum-goals");
  if (!box) return;
  new MutationObserver(() => put(box)).observe(box, { childList: true, subtree: true });
  put(box);
}
