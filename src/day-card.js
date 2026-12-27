// The day's points added up from my pbs (src/day-gain.js) have nothing about the other players in them: the site's card and
// its box would say "+NaN from other players" there.
const NOT = /, \+NaN from [^,]*$/;
function tidy(root) {
  for (const part of root.querySelectorAll(".mm-gc-from-part")) {
    if (part.querySelector("b")?.textContent !== "+NaN") continue;
    part.previousElementSibling?.classList.contains("mm-gc-dot") && part.previousElementSibling.remove();
    part.parentElement.after(Object.assign(document.createElement("p"), { className: "mm-gc-note", textContent: "added up from what each pb gave. what other players' runs took away isn't known for this one" }));
    part.remove();
  }
  for (const box of root.querySelectorAll(':is(.mm-place-points *, .mm-gain-card)[aria-label*="+NaN"]')) box.setAttribute("aria-label", box.getAttribute("aria-label").replace(NOT, ""));
}
export function dayCard() {
  tidy(document.body);
  new MutationObserver((all) => all.some((m) => m.addedNodes.length) && tidy(document.body)).observe(document.body, { childList: true, subtree: true });
}
