// What changed in each version of the app (changes.json, newest first): shown once after an update, and in the settings
import { readFileSync } from "node:fs";

export const CHANGES = JSON.parse(readFileSync(new URL("./changes.json", import.meta.url), "utf8"));

export function newer(a, b) {
  const [x, y] = [a, b].map((v) => String(v).split(".").map((n) => parseInt(n, 10) || 0));
  for (let i = 0; i < 3; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0);
  return false;
}
// every version after the one that was here before (seen), up to this one. used: the app was used before. Versions up to
// 1.2.3 didn't write down which one they were: after those it's all of them. A first start has missed nothing
export function missed(seen, version, used, changes = CHANGES) {
  if (!seen && !used) return [];
  return changes.filter((c) => !newer(c.version, version) && (!seen || newer(c.version, seen)));
}
