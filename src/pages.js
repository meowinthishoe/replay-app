// The site's own pages and files, from the copy that comes with the app (site/public). The page thinks it's on the
// site (same address), so links it copies work for everyone; it just never has to be downloaded.
import { readFile } from "node:fs/promises";
import { extname, join, normalize, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { ownPage, partOf } from "./links.js";
import { zonesHere } from "./port-list.js";

const PUBLIC = fileURLToPath(new URL("../site/public/", import.meta.url));
const TYPES = {
  ".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".svg": "image/svg+xml", ".png": "image/png",
  ".woff2": "font/woff2", ".json": "application/json", ".csv": "text/csv; charset=utf-8", ".txt": "text/plain; charset=utf-8",
};
// what's on the site around the surf pages: its page links, music player, footer, page counter
const LEFT_OUT = ["nav", "music", "footer", "heart", "site", "notice"];

// which page an address shows (the same rewrites as the site's vercel.json), or null: not one of the app's
export const pageOf = (path) => (/^\/(?:surf|replay)(?:\/|$)/.test(path) ? "surf.html" : /^\/replayanalyzer(?:\/|$)/.test(path) ? "replayanalyzer.html" : /^\/port\/?$/.test(path) ? "port/index.html" : null);

// the app's own pages (src/links.js ownPage)
const OWN = {
  since: "since.html",
  following: "following.html", rivals: "rivals.html", "my-replays": "replays.html", faster: "faster.html", diary: "diary.html", tonight: "tonight.html", "points-plan": "points.html", "at-risk": "risk.html", "my-level": "level.html", "map-lists": "lists.html", year: "year.html", "my-week": "week.html", "ksf-servers": "servers.html",
  "map-of-the-day": "day.html", "tier-planner": "tiers.html", "time-played": "played.html", notifications: "notices.html", "before-1.0": "before.html", milestones: "milestones.html", "bonus-hunter": "hunter.html", challenge: "challenge.html",
  "ksf-map": "ksf-map.html", "second-screen": "screen.html",
};

const attr = (text) => text.replace(/[&"<>]/g, (c) => `&#${c.charCodeAt(0)};`);

// me: whose app it is ({ id, owner }), or null: nobody said · part: which of /surf's pages (src/links.js partOf)
// following: the players followed (src/following.js list), or null: the app doesn't have them yet
export function appPage(html, { me = null, part = "momentum", following = null } = {}) {
  // (with nobody set, a box left empty can't mean "mine", and there's no "mine" to be like)
  if (!me) html = html.replace(/put in your name, [^<]* to see your stats next to mine/g, "put in two players (a name, a steam or momentum mod profile link, or any steam id) to see their stats next to each other").replace(/ stats like mine:/g, " stats:").replace(/press (?:show|recommend) to see mine, or put in/g, "put in").replace(/ \(empty(?: for|:) mine\)/g, "").replace(/type a map name \([^)]*\) for my pb, paste/g, "paste");
  return html
    .replace(/<html\b/, () => `<html data-app="${me ? (me.owner ? "owner" : Number(me.id)) : "nobody"}" data-part="${part}"${following ? ` data-following="${attr(JSON.stringify(following))}"` : ""}`)
    .replace(/<nav class="site-links"[\s\S]*?<\/nav>\s*/g, "")
    .replace(new RegExp(`\\s*<script (?:defer )?src="/(?:${LEFT_OUT.join("|")})\\.js"[^>]*></script>`, "g"), "")
    .replace(/<\/head>/, '  <link rel="stylesheet" href="/__app/page.css" />\n    <script type="module" src="/__app/page.js"></script>\n</head>');
}

// → { type, body } or null
export async function pageFile(path, { me = null, search = "", following = null } = {}) {
  const own = /^\/__app\/((?:page|screen)\.css|(?:page|links|rest|session|viewer|viewer-clip|clock|order|day-card|kit|chart|pbs|points|both|whatif|level|pace|two|week|day|hours|tiers|csv|target|versus|milestones|hunter|challenge|predict|(?:since|records|following|rivals|replays|faster|diary|tonight|points|risk|level|goals|week|ported|whatif|lists|year|servers|screen|day|tiers|played|notices|friends|random|before|grab|predict|versus|milestones|hunter|challenge|ksf-maps?)-page)\.js)$/.exec(path)?.[1];
  // (what one of them takes from the site's files is at the site's own address in here)
  if (own) return { type: TYPES[extname(own)], body: (await readFile(new URL(own, import.meta.url), "utf8")).replaceAll('from "../site/public/', 'from "/') };
  if (path === "/icon" || path === "/favicon.ico") return { type: TYPES[".png"], body: await readFile(new URL("shell/icon.png", import.meta.url)) };
  // (porting has the app's own page around the site's code for it)
  const page = pageOf(path), its = page && ownPage(path + search), mine = its ? OWN[its] : page === "port/index.html" ? "port.html" : null, from = mine ? new URL(mine, import.meta.url) : page && join(PUBLIC, page);
  // (the second screen has nothing of the site's on it)
  if (its === "second-screen") return { type: TYPES[".html"], body: await readFile(from, "utf8") };
  if (page) return { type: TYPES[".html"], body: appPage(await readFile(from, "utf8"), { me, following, part: partOf(path + search) }) };
  if (path === "/port/zones.json") return { type: TYPES[".json"], body: JSON.stringify(await zonesHere()) };
  const type = TYPES[extname(path).toLowerCase()];
  if (!type) return null;
  let file;
  try {
    file = join(PUBLIC, normalize(decodeURIComponent(path)));
  } catch {
    return null;
  }
  if (!file.startsWith(PUBLIC.endsWith(sep) ? PUBLIC : PUBLIC + sep)) return null;
  const body = await readFile(file).catch(() => null);
  return body && { type, body };
}
