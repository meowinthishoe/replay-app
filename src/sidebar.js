// The pages in the sidebar: which there are, which are pinned to the top or left out (the settings), and finding one by its
// name in the search box. game: whose list it's in, or none: the ones about me.
const page = (id, name, path, game = null) => ({ id, name, path, game });
export const PAGES = [
  page("since", "since last time", "/surf?since"),
  page("following", "following", "/surf?following"),
  page("rivals", "rivals", "/surf?rivals"),
  page("challenge", "challenge", "/surf?challenge"),
  page("tonight", "tonight", "/surf?tonight"),
  page("day", "map of the day", "/surf?map-of-the-day"),
  page("lists", "your map lists", "/surf?map-lists"),
  page("replays", "your replays", "/surf?my-replays"),
  page("faster", "get faster", "/surf?faster"),
  page("points", "points plan", "/surf?points-plan"),
  page("hunter", "bonus hunter", "/surf?bonus-hunter"),
  page("risk", "places at risk", "/surf?at-risk"),
  page("level", "your level", "/surf?my-level"),
  page("tiers", "tier planner", "/surf?tier-planner"),
  page("diary", "map diary", "/surf?diary"),
  page("week", "your week", "/surf?my-week"),
  page("year", "your year", "/surf?year"),
  page("played", "time played", "/surf?time-played"),
  page("milestones", "milestones", "/surf?milestones"),
  page("before", "before 1.0", "/surf?before-1.0"),
  page("notices", "notifications", "/surf?notifications"),
  // (what both games have is in the same order, so it stays put when they're switched)
  page("stats", "my stats", "/surf", "momentum"),
  page("maps", "all maps", "/surf/maps", "momentum"),
  page("player", "look up a player", "/surf?find-your-stats&alone", "momentum"),
  page("compare", "compare", "/surf?compare&alone", "momentum"),
  page("recommend", "recommend", "/surf?recommend&alone", "momentum"),
  page("completion", "completion", "/surf?completion&alone", "momentum"),
  page("in-depth", "in depth", "/surf?in-depth&alone", "momentum"),
  page("mine", "my maps", "/surf?search-my-maps&alone", "momentum"),
  page("finder", "replay finder", "/surf?replay-finder&alone", "momentum"),
  page("analyzer", "replay analyzer", "/replayanalyzer", "momentum"),
  page("ksf-mine", "my stats", "/surf?ksf", "ksf"),
  page("ksf-maps", "all maps", "/surf/ksf-maps", "ksf"),
  page("ksf-player", "look up a player", "/surf?ksf=player&ksf-stats", "ksf"),
  page("ksf-compare", "compare", "/surf?ksf=compare&ksf-compare", "ksf"),
  page("ksf-recommend", "recommend", "/surf?ksf=recommend&ksf-recommend", "ksf"),
  page("ksf-completion", "completion", "/surf?ksf=completion&ksf-completion", "ksf"),
  page("ksf-in-depth", "in depth", "/surf?ksf=in-depth&ksf-in-depth", "ksf"),
  page("ksf-servers", "servers", "/surf?ksf-servers", "ksf"),
  page("ksf-parses", "map parses", "/surf?ksf=parses", "ksf"),
  page("port", "port to momentum", "/port", "ksf"),
];
// what isn't in the list, but opens by its name too (path: what src/main.js openAt takes)
const MORE = [page("second-screen", "second screen", "second-screen"), page("settings", "settings", "settings")];
export const pageOfId = (id) => [...PAGES, ...MORE].find((p) => p.id === id) || null;

// the name on its own, where the two games' pages are together
const inKsf = (p) => p.game === "ksf" && PAGES.some((x) => x.game === "momentum" && x.name === p.name);
export const fullName = (p) => (inKsf(p) ? `ksf ${p.name}` : p.name);

// what's kept in the settings, or came from the page: only pages there are, and one is pinned or hidden, not both
export function cleanNav(nav) {
  const ids = (list) => [...new Set(Array.isArray(list) ? list : [])].filter((id) => PAGES.some((p) => p.id === id));
  const pinned = ids(nav?.pinned);
  return { pinned, hidden: ids(nav?.hidden).filter((id) => !pinned.includes(id)) };
}
// → { pinned, own, momentum, ksf }: the pages of each part, in order
export function sidebar(nav) {
  const { pinned, hidden } = cleanNav(nav), left = PAGES.filter((p) => !pinned.includes(p.id) && !hidden.includes(p.id));
  return { pinned: pinned.map(pageOfId), own: left.filter((p) => !p.game), momentum: left.filter((p) => p.game === "momentum"), ksf: left.filter((p) => p.game === "ksf") };
}

// folded, there's room for icons only: what's pinned, my own pages, and the two main ones of the game that's shown
export function rail(nav, game = "momentum") {
  const s = sidebar(nav), main = game === "ksf" ? ["ksf-mine", "ksf-maps"] : ["stats", "maps"];
  return [s.pinned, s.own, s[game].filter((p) => main.includes(p.id))].filter((part) => part.length);
}

const plain = (text) => String(text || "").trim().toLowerCase().replace(/\s+/g, " ");
// the page with exactly this name, or null ("compare" is momentum's, "ksf compare" ksf's)
export function pageNamed(typed) {
  const t = plain(typed);
  return [...PAGES, ...MORE].find((p) => fullName(p) === t) || PAGES.find((p) => p.game && `${p.game} ${p.name}` === t) || null;
}
// the pages to suggest: every word typed starts one of its name's (or its game's), names that start with it first
export function suggestPages(typed, max = 4) {
  const t = plain(typed);
  if (t.length < 2) return [];
  const words = t.split(" "), starts = (p) => fullName(p).startsWith(t);
  return [...PAGES, ...MORE].filter((p) => {
    const its = `${p.game || ""} ${p.name}`.split(" ");
    return words.every((w) => its.some((x) => x.startsWith(w)));
  }).sort((a, b) => starts(b) - starts(a)).slice(0, max);
}
