(() => {
  const fmt = (n) => n.toLocaleString("en-US");
  function minutesOf(text) {
    const t = String(text ?? "").toLowerCase().replace(/,/g, "").trim();
    const m = t.match(/^(?:(\d+)\s*d(?:ays?)?)?\s*(?:(\d+)\s*h(?:ours?|rs?)?)?\s*(?:(\d+)\s*m(?:ins?|inutes?)?)?$/);
    if (!m || !(m[1] || m[2] || m[3])) return null;
    return (+m[1] || 0) * 1440 + (+m[2] || 0) * 60 + (+m[3] || 0);
  }
  const inHours = (min) => {
    const h = Math.floor(min / 60);
    const m = min % 60;
    return m ? `${fmt(h)}h ${m}m` : `${fmt(h)} hours`;
  };
  const inDays = (min) => {
    const m = min % 60;
    return `${fmt(Math.floor(min / 1440))}d ${Math.floor(min / 60) % 24}h${m ? ` ${m}m` : ""}`;
  };
  window.timeToggle = (value, minutes) => {
    if (!value) return value;
    const min = Math.round(minutes ?? minutesOf(value.textContent));
    if (!Number.isFinite(min) || min < 1440) return value;
    const shown = [...value.childNodes];
    const other = /\dd\b/.test(value.textContent) ? inHours(min) : inDays(min);
    let flipped = false;
    const flip = () => {
      flipped = !flipped;
      value.replaceChildren(...flipped ? [other] : shown);
      value.setAttribute("aria-pressed", String(flipped));
    };
    value.classList.add("time-toggle");
    value.setAttribute("role", "button");
    value.setAttribute("aria-pressed", "false");
    value.tabIndex = 0;
    if (!value.closest("[title]")) value.title = "tap to switch between hours and days";
    value.addEventListener("click", flip);
    value.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        flip();
      }
    });
    return value;
  };
})();
