const frame = document.querySelector("iframe.replay-analyzer-frame");
if (frame) {
  window.addEventListener("message", (e) => {
    if (e.origin !== location.origin || e.source !== frame.contentWindow) return;
    if (e.data?.type === "replay-analyzer-address") {
      const path = String(e.data.path || "");
      if (!/^\/replayanalyzer(\/|\?|$)/.test(path)) return;
      for (const a of document.querySelectorAll("a.replay-analyzer-open")) a.href = path;
      return;
    }
    if (e.data?.type === "replay-analyzer-wide") {
      frame.classList.toggle("wide", !!e.data.wide);
      return;
    }
    const h = e.data?.type === "replay-analyzer-height" ? Number(e.data.height) : NaN;
    if (Number.isFinite(h) && h > 0) frame.style.height = `${Math.ceil(h)}px`;
  });
}
if (new URLSearchParams(location.search).has("embed")) {
  document.documentElement.classList.add("embed");
  if (window.parent !== window) {
    const report = () => window.parent.postMessage({ type: "replay-analyzer-height", height: document.documentElement.getBoundingClientRect().height }, location.origin);
    new ResizeObserver(report).observe(document.documentElement);
    report();
    const results = document.getElementById("results");
    if (results) {
      let wide = null;
      const tell = () => {
        const now = !results.classList.contains("hidden");
        if (now === wide) return;
        wide = now;
        window.parent.postMessage({ type: "replay-analyzer-wide", wide }, location.origin);
      };
      new MutationObserver(tell).observe(results, { attributes: true, attributeFilter: ["class"] });
      tell();
    }
  }
}
