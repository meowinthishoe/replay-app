// Runs in the site's pages, before their own code (src/pages.js puts it there). <html data-app>: "owner" (the site's
// owner uses the app), a Momentum ID (someone else does), or "nobody" (they didn't say who they are).
import { mirror, start } from "/__app/following-page.js";
import { linkFor } from "/__app/links.js";

const app = document.documentElement.dataset.app;

// who "me" is, is up to the app: a "that's me" pressed on the page is passed on to it (page.cjs)
try {
  localStorage.removeItem("surf-me");
} catch {}

// links copied here are opened on the site, where one that names nobody is its owner's
if (/^\d+$/.test(app)) {
  const { clipboard } = navigator, write = clipboard.writeText.bind(clipboard);
  clipboard.writeText = (text) => write(linkFor(String(text), app));
}

// the players followed: the site's own code reads them from the page's storage when it starts
const { following } = document.documentElement.dataset;
if (following) mirror(JSON.parse(following));
if (window === window.top && /^\/surf(?:\/|$)/.test(location.pathname)) start();

if (app === "nobody") {
  addEventListener("DOMContentLoaded", () => {
    // (compare: two players, as there's no me to compare with)
    const two = document.querySelector(".mm-vs-two"), other = document.getElementById("mm-vs-with");
    if (!two || !other?.hidden) return;
    two.click();
    const first = document.getElementById("mm-vs-input");
    if (new URLSearchParams(location.search).has("compare")) (first.value ? other : first).focus();
    else document.activeElement?.blur?.();
  });
}
