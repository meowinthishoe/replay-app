// What went wrong while something was asked for. The site's code mostly says "couldn't read that right now", which is right for
// whoever looks at the page but no help in a problem report (src/reports.js): there it says who didn't answer, and how.
import { AsyncLocalStorage } from "node:async_hooks";

export const troubles = new AsyncLocalStorage(); // a Set for one thing the app was asked for

// fetch, with what fails written down. A 404 is an answer. (who and how, not the address: a player can be in it)
export const watched = (fetch) => async (input, init) => {
  const wrong = troubles.getStore();
  if (!wrong) return fetch(input, init);
  const { hostname } = new URL(input?.url || input);
  try {
    const res = await fetch(input, init);
    if (res.status >= 400 && res.status !== 404) wrong.add(`${hostname} answered ${res.status}`);
    return res;
  } catch (err) {
    wrong.add(`${hostname}: ${String(err?.message || err).slice(0, 80)}`);
    throw err;
  }
};

// an answer of the background process → what to write down about it, or null when nothing's wrong with it
export function wrongWith({ status = 200, body, wrong = [] }) {
  // (an error is short. One half of group times can be missing without being one)
  if (!wrong.length && status < 500) return null;
  let error = "";
  if (body?.length < 1000) {
    try {
      error = JSON.parse(Buffer.from(body).toString())?.error || "";
    } catch {}
  }
  if (!error && status < 500) return null;
  return [error || `answered ${status}`, ...wrong.filter((w) => w !== error)].join(", ").slice(0, 300);
}

// what to do with a page that stopped: open it again, or when it keeps doing that the first page, and when that does too
// nothing (it would go on several times a second). → "again", "home" or "stop"
const TWICE = 60000; // ms: this close together it's the same trouble
export function afterCrash(times, now = Date.now()) {
  times.splice(0, times.length, ...times.filter((t) => now - t < TWICE), now);
  return times.length < 3 ? "again" : times.length === 3 ? "home" : "stop";
}

// a process of the app's that stopped (Electron's child-process-gone), in words. card: app.getGPUInfo("basic"), for the
// graphics one. Its exit code 34 isn't a mistake in the code: Chromium ends that process on purpose, and starts it again,
// when the graphics card was reset under it (its driver crashed, hung or was updated, or its memory ran out)
const CARD_RESET = 34;
export function stopped({ type, name, reason, exitCode }, card = null) {
  const cards = card?.gpuDevice || [], c = cards.find((d) => d.active) || cards[0], hex = (n) => Number(n).toString(16).padStart(4, "0");
  return [
    `a background process (${name || type}) stopped: ${reason}, ${exitCode}`,
    type === "GPU" && exitCode === CARD_RESET && "the graphics card was reset",
    c?.vendorId && `card ${hex(c.vendorId)}:${hex(c.deviceId)}${c.driverVersion ? ` driver ${c.driverVersion}` : ""}`,
  ].filter(Boolean).join(", ");
}
