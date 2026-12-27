// The order of my best possible times (src/best.js) on their page (faster-page.js).
// by: "time" (the most seconds to win first) or "points". gain(b): the points it would give, below 0 for a
// faster time of mine that's there already, null: not known (yet). Those are under the ones with points, in the order they came in
export function inOrder(bests, by, gain) {
  if (by === "time") return [...bests].sort((a, b) => b.gap - a.gap);
  const worth = new Map(bests.map((b) => [b, gain(b) ?? 0]));
  return [...bests].sort((a, b) => worth.get(b) - worth.get(a));
}
