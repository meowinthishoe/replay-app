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
