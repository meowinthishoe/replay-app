// Keys that work inside a game too (Electron's globalShortcut), as they're typed in the settings. In the settings' page and
// in src/main.js.
const ALONE = /^(?:F(?:[1-9]|1\d|2[0-4])|Insert|Home|End|PageUp|PageDown|Scrolllock|num(?:\d|add|sub|mult|div|dec))$/;
const NAMES = { NumpadAdd: "numadd", NumpadSubtract: "numsub", NumpadMultiply: "nummult", NumpadDivide: "numdiv", NumpadDecimal: "numdec", ArrowUp: "Up", ArrowDown: "Down", ArrowLeft: "Left", ArrowRight: "Right", Insert: "Insert", Home: "Home", End: "End", PageUp: "PageUp", PageDown: "PageDown", ScrollLock: "Scrolllock", Space: "Space" };
const MODS = ["Ctrl", "Alt", "Shift", "Super"];

// a key press ({ code, ctrlKey, altKey, shiftKey, metaKey }) → "Ctrl+Shift+S", null: more is coming (only Ctrl so far), or
// { error }: it can't be that one
export function keysOf(ev) {
  if (/^(?:Control|Alt|Shift|Meta|OS)/.test(ev.code)) return null;
  const key = /^Key([A-Z])$/.exec(ev.code)?.[1] || /^Digit(\d)$/.exec(ev.code)?.[1] || (/^F\d{1,2}$/.test(ev.code) && ev.code) || (/^Numpad\d$/.test(ev.code) && `num${ev.code.at(-1)}`) || NAMES[ev.code];
  if (!key) return { error: "that key can't be used" };
  const held = [ev.ctrlKey, ev.altKey, ev.shiftKey, ev.metaKey], keys = [...MODS.filter((_, i) => held[i]), key].join("+");
  return isKeys(keys) ? keys : { error: "hold ctrl or alt with it, or take an F key: on its own you'd press it all the time" };
}
export function isKeys(text) {
  if (typeof text !== "string" || text.length > 40) return false;
  const parts = text.split("+"), key = parts.pop();
  if (!/^(?:[A-Z\d]|F(?:[1-9]|1\d|2[0-4])|num(?:\d|add|sub|mult|div|dec))$/.test(key) && !Object.values(NAMES).includes(key)) return false;
  return parts.every((p, i) => MODS.includes(p) && parts.indexOf(p) === i) && (parts.some((p) => p !== "Shift") || ALONE.test(key));
}
