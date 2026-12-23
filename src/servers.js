// The ksf servers and what they're playing, from ksf.surf's own page (https://ksf.surf/connect), for the alerts.
export const CONNECT = "https://ksf.surf/connect";
const LOCKED = /top\s*\d+|expert|veteran/i; // servers only high ranks can join
const MIN_LEFT = 120; // seconds: a map about to change isn't worth joining

// text: the page's data ("RSC: 1": without the page around it) → [{ name, map, tier, address, players, left, kind }]
export function serversIn(text, now = Date.now()) {
  const out = [];
  for (const [row] of String(text).matchAll(/"serverID":\d+,[^{}]*?(?="players":)/g)) {
    const str = (k) => new RegExp(`"${k}":"([^"]*)"`).exec(row)?.[1] ?? null;
    const num = (k) => {
      const m = new RegExp(`"${k}":(-?[\\d.]+)`).exec(row);
      return m ? Number(m[1]) : null;
    };
    const map = str("map"), address = `${str("ip")}:${num("port")}`, left = num("time_left"), updated = num("updated") || now / 1000;
    // (both end up in a steam:// link and on screen)
    if (!/^[\w.-]{1,64}$/.test(map || "") || !/^\d{1,3}(?:\.\d{1,3}){3}:\d{1,5}$/.test(address)) continue;
    if (/"(?:private|archived)":true/.test(row)) continue;
    out.push({
      name: str("name") || "ksf", map: map.toLowerCase(), tier: num("tier"), address, players: num("playerCount"),
      left: left == null ? null : Math.round(left - Math.max(0, now / 1000 - updated)), kind: /"isLinear":true/.test(row) ? "linear" : `${num("cp_count")} stages`,
    });
  }
  return out;
}
export const joinable = (s) => !LOCKED.test(s.name) && !(s.left != null && s.left < MIN_LEFT);
