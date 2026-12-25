// The ksf servers and what they're playing, from ksf.surf's own page (https://ksf.surf/connect), for the alerts.
import { steam64 } from "./following.js";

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
// the same page, a server at a time
export const parts = (text) => String(text).split(/(?="serverID":\d)/);
// who's on one → [{ steam: their 64-bit id, minutes: how long they've been on it }]
export const playersOn = (part) => [...part.matchAll(/"steamid":"(STEAM_[\d:]+)"(.*?)(?="steamid":|$)/gs)].map(([, id, row]) => ({ steam: steam64(id), secs: Number(/"timeconnected":(\d+)/.exec(row)?.[1]) || 0 })).filter((p) => p.steam);
// the players followed who are on one now → [{ …the server, key, who: their name, steam, minutes }]
// people: src/following.js's · keyOf: what they go by there
export function friendsOn(text, people, keyOf, now = Date.now()) {
  const by = new Map(people.filter((p) => p.steam).map((p) => [p.steam, p]));
  if (!by.size) return [];
  return parts(text).flatMap((part) => {
    const here = playersOn(part).filter((p) => by.has(p.steam)), [s] = here.length ? serversIn(part, now) : [];
    return s ? here.map((p) => ({ ...s, key: keyOf(by.get(p.steam)), who: by.get(p.steam).name, steam: p.steam, minutes: Math.floor(p.secs / 60) })) : [];
  });
}
export const joinable = (s) => !LOCKED.test(s.name) && !(s.left != null && s.left < MIN_LEFT);
