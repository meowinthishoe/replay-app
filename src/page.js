// Runs in the site's pages, before their own code (src/pages.js puts it there). <html data-app>: "owner" (the site's
// owner uses the app), a Momentum ID (someone else does), or "nobody" (they didn't say who they are).
import { dayCard } from "/__app/day-card.js";
import { mirror, start } from "/__app/following-page.js";
import { goals } from "/__app/goals-page.js";
import { ported } from "/__app/ported-page.js";
import { ksfMaps } from "/__app/ksf-maps-page.js";
import { linkFor } from "/__app/links.js";
import { records } from "/__app/records-page.js";
import "/__app/rest.js";
import "/__app/viewer.js";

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

// my stats' own page (surf.js loadMyStats) asks again 15 s after it got an old answer, past the browser's cache: src/main.js
// gets to know which of the two it is, as the old one is on screen by then and it can wait for the new one
const asks = window.fetch.bind(window);
window.fetch = (what, init) => asks(what, what === "/api/surf" && init?.cache === "no-cache" ? { ...init, headers: { ...init.headers, "x-app-again": "1" } } : init);

// the players followed: the site's own code reads them from the page's storage when it starts
const { following } = document.documentElement.dataset;
if (following) mirror(JSON.parse(following));
if (window === window.top && /^\/surf(?:\/|$)/.test(location.pathname)) start();

// (the site's code makes the place for a map's page when it starts)
if (window === window.top && /^\/surf(?:\/|$)/.test(location.pathname) && !records()) addEventListener("DOMContentLoaded", records);
if (window === window.top && /^\/surf(?:\/|$)/.test(location.pathname) && !ksfMaps()) addEventListener("DOMContentLoaded", ksfMaps);
if (window === window.top && /^\/surf(?:\/|$)/.test(location.pathname)) document.body ? dayCard() : addEventListener("DOMContentLoaded", dayCard);

// my goals, which the site's code keeps in the page's storage: the app looks whether they're done, also without a page
if (app !== "nobody" && window === window.top && location.pathname === "/surf") {
  const key = /^\d+$/.test(app) ? app : "me", GOALS = "surf-goals", POINTS = "surf-points-system";
  const send = () => {
    try {
      const list = JSON.parse(localStorage.getItem(GOALS) || "{}")[key] || [];
      fetch("/__app/goals", { method: "POST", body: JSON.stringify({ list, sys: localStorage.getItem(POINTS) || localStorage.getItem("surf-points-default") || "mm" }) }).catch(() => {});
    } catch {}
  };
  const { setItem } = Storage.prototype;
  Storage.prototype.setItem = function (k, v) {
    setItem.call(this, k, v);
    if (this === localStorage && (k === GOALS || k === POINTS)) send();
  };
  send();
  addEventListener("DOMContentLoaded", goals);
}

if (window === window.top && /^\/port\/?$/.test(location.pathname)) addEventListener("DOMContentLoaded", ported);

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
