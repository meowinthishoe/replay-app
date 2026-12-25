// How the second screen looks in OBS (the setting "obs"): what's on it, how big, and its colours.
export const PARTS = ["run", "next", "session", "tonight", "practice", "points"];
export const LOOK = { hide: [], size: 100, accent: "#e889d8", text: "#ece5e1", back: "#1b1a1b", solid: 78 }; // solid: how much of what's behind it is covered, in %
const COLOUR = /^#[0-9a-f]{6}$/i, between = (v, low, high, or) => (Number.isFinite(v) ? Math.min(high, Math.max(low, Math.round(v))) : or);
// what's kept in the settings, or came from them: always a whole look
export function cleanLook(v) {
  const c = (k) => (COLOUR.test(v?.[k] || "") ? v[k].toLowerCase() : LOOK[k]);
  return { hide: PARTS.filter((p) => Array.isArray(v?.hide) && v.hide.includes(p)), size: between(v?.size, 50, 200, LOOK.size), accent: c("accent"), text: c("text"), back: c("back"), solid: between(v?.solid, 0, 100, LOOK.solid) };
}
