// Asks ibemeowing.xyz for a player's stats, for profile.js: a page of another website may not read its answers, the extension may.
// Only these two questions, about a player's number, without cookies
const ASK = {
  stats: (id) => `compare=${id}&solo=1`,
  more: (id) => `compare=${id}&solo=1&step=1&t=${Math.floor(Date.now() / 10000)}`, // works out some more ranks (t: not a kept answer)
  completion: (id) => `completion=${id}`,
};
chrome.runtime.onMessage.addListener((msg, from, answer) => {
  if (from.id !== chrome.runtime.id || !Object.hasOwn(ASK, msg?.what) || !/^\d{1,12}$/.test(msg.id)) return;
  fetch(`https://www.ibemeowing.xyz/api/surf?${ASK[msg.what](msg.id)}`, { credentials: "omit", signal: AbortSignal.timeout(60000) })
    .then(async (res) => (res.ok ? res.json() : { error: `ibemeowing.xyz answered ${res.status}` }))
    .catch(() => ({ error: "ibemeowing.xyz didn't answer" }))
    .then(answer);
  return true; // (the answer comes later)
});
