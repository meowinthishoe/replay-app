// Takes the surf parts of the site into site/: `npm run sync` (or `node scripts/sync.mjs <path to musicsite>`).
// The app runs what this writes: site/public is what its window shows, site/api + site/lib work the answers out on
// this computer (src/worker.js). Never edit site/ by hand: change the site, then sync again.
// Anyone can open this repo and the app, so only what the app uses comes along: of the server code, the questions in
// ASKED and the functions in ENTRIES with whatever those need, without comments. The rest is left out without being
// asked, and scripts/private.mjs has the last look (npm test looks again before a version is made).
import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import { cp, mkdir, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { build, transform } from "esbuild";
import { privateIn } from "./private.mjs";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const FROM = resolve(process.argv[2] || join(ROOT, "..", "musicsite"));
const TO = join(ROOT, "site");
if (!existsSync(join(FROM, "api/surf.js"))) {
  console.error(`the site's repo isn't at ${FROM}: node scripts/sync.mjs <path to musicsite>`);
  process.exit(1);
}

// what the pages load (the site's music player, footer and page counter stay behind)
const PAGES = [
  "surf.html", "surf.js", "surf-3d.js", "surf-cards.js", "surf-depth.js", "surf-ghosts.js", "surf-ksf.js", "surf-minimap.js", "surf-mtv.js", "surf-mtv-worker.js",
  "surf-parse-stats.js", "surf-parses.js", "surf-pools.js", "surf-practice.js", "surf-prop-buffers.js", "surf-prop-pages.js",
  "surf-rec.js", "surf-replay.js", "fzstd.js", "lzma.js", "time-toggle.js", "style.css", "fonts", "replayanalyzer.html", "replay-analyzer", "port",
].map((f) => `public/${f}`);
// what the app imports from the server code (src/worker.js, src/maps.js); api/surf.js is the one that answers questions
const ENTRIES = {
  "api/surf.js": ["default"],
  "lib/surf.js": ["getKsf", "parseSteamID"],
  "lib/surf-replay.js": ["getMapMesh", "mapSource"],
  "lib/surf-store.js": ["FULL_PARTS", "PART_FILES", "STORED_PARTS", "hqSuffix"],
};
// the questions the app asks that code (src/answers.js, and a replay's own three in src/worker.js), and what they take
const ASKED = new Set(["ksf-replay", "share", "boards", "board", "mappage", "maps", "run", "completion", "recommend", "recent", "ksf", "ksf-board",
  "ksf-parses", "ksf-records", "ksf-zones", "ksf-maps", "closecalls", "goals", "compare", "runs", "groups", "replay", "file", "proxy", "move", "mm", "cmp"]);
// parts of the server code that aren't surf, or that the app does its own way: a stand-in with the same names. One of
// our own from scripts/stand-ins, or one that does nothing
const OURS = ["analytics.js", "site-settings.js", "songs.js", "surf-reports.js", "surf-runs-archive.js", "r2.js", "r2-public.js"];
const STAND_INS = {
  "lib/dbd.js": ["getDbd", "checkDbdPresence"],
  "lib/fortnite.js": ["getFortnite"],
  "lib/movies.js": ["getMovies"],
  // (the year in review, which isn't in ASKED: nothing calls these, but their imports have to be found)
  "lib/year-review.js": ["getYearReview"],
  "lib/blob-copies.js": ["withCopies"],
};
// what the app does its own way in the pages: [what the site has, what the app gets instead], each found or the sync stops
const EDITS = {
  // (Surfport's relay is there to save the site's bandwidth: the app gets Momentum's files by itself, src/port.js)
  // (and its page is the app's own, src/port.html, which doesn't go by the site's name for it)
  "public/port/app.js": [
    [/^const RELAY = "[^"]*";$/m, 'const RELAY = "";'],
    [/No zones Surfport could check fit this map/, "No zones that could be checked fit this map"],
    [/Surfport estimated the timer zones from a top run on ksf\.surf and fitted them to this map\./, "The timer zones are estimated from a top run on ksf.surf and fitted to this map."],
  ],
  // the replay viewer, for src/viewer.js: races between files of my own, and clips of a loop that fit on Discord
  "public/surf-replay.js": [[/^( *)controls\.append\(gear, full, el\("span", "rv-break"\)\);$/m, '$&\n$1if (!framedReplay) dispatchEvent(new CustomEvent("app-replay", { detail: { state, view3d, loop, url, run, total, rate, play, controls, startClip, seek, time: () => t } }));']],
  "public/surf-3d.js": [
    [/videoBitsPerSecond: (Math\.round\(.*?\* 5\)\)\)) \}/, "videoBitsPerSecond: window.appClipBits || $1 }"],
    [/^( *)recordable,\n(?= *startRecording,)/m, "$&$1race: async (list) => { await openGhosts(); pack?.race(list); },\n"],
  ],
  // reading the movement out of a replay, some 12 times faster: it looks for a tick at every byte, and nearly all of them
  // can't be one by the next byte alone (a tick's first id is 0, or its marker), which is now seen before anything is
  // made for it. It stops at the first thing that's wrong, and a few bits are read in one go. What it finds is the same (test/movement.test.mjs)
  "public/surf-mtv.js": [
    [/^( *)u\(pos, n\) \{$/m, "$&\n$1  if (n <= 24) {\n$1    const { u8 } = this, i = pos >>> 3;\n$1    return (u8[i] | u8[i + 1] << 8 | u8[i + 2] << 16 | u8[i + 3] << 24) >>> (pos & 7) & (1 << n) - 1;\n$1  }"],
    [/^( *)if \(a < 1\) continue;.*$/m, "$&\n$1if (marker ? (data[off + 1] & 63) !== marker : data[off + 1] & 15) continue;"],
    [/(if \(ids\.has\(id\) \|\| .*\)) bad = true;/, "$1 {\nbad = true;\nbreak;\n}"],
    [/(if \(i >= P\.count \|\| seen\.has\(i\)\)) bad = true;/, "$1 {\nbad = true;\nbreak;\n}"],
  ],
  "public/surf-ghosts.js": [[/^( *)return \{\n(?= *get runs\(\))/m, "$&$1  race(list) { for (const r of list) { add(r.replay, r.label, r); choose(choices.at(-1)); } },\n"]],
  "public/surf.js": [
    // goals and "random map for me", which the site shows only its owner: in the app they're for whoever uses it
    [/!!localStorage\.getItem\("ownerPass"\)/g, 'document.documentElement.dataset.app !== "nobody"'],
    // (each player's goals are their own, so somebody else's aren't there after "someone else" in the settings)
    [/(const key = who \? String\(who\.id\) : )"me";/, '$1/^\\d+$/.test(document.documentElement.dataset.app) ? document.documentElement.dataset.app : "me";'],
    [/kept in this browser only`/, "kept on this computer only`"],
    // (every map that's known has its rank, and the beta maps are still being looked through: there's no "rest" then)
    [/(\$\{(\w+\.bestFrom)\} of \$\{(\w+\.bestOf)\} surf maps ranked, )the rest are being filled in/g, '$1${$2 < $3 ? "the rest are being filled in" : "still checking the last ones"}'],
    [/(\$\{fmt\((\w+\.ranked)\)\} of \$\{fmt\((\w+\.of)\)\} maps ranked so far, )the rest are being filled in/g, '$1${$2 < $3 ? "the rest are being filled in" : "still checking the last ones"}'],
    // following: src/following.js keeps the list, for ksf too, and shows it in its own place
    [/const FOLLOW_MAX = 10;/, "const FOLLOW_MAX = 30;"],
    [/`you follow \$\{name\} in this browser: [^`]*`/, "`you follow ${name}: their new pbs show up under “following”. press again to unfollow`"],
    // the next batch of ranks 5 s after the last one instead of 10, as the app doesn't share its server
    [/const FILL_MS = 10000;/, "const FILL_MS = 5000;"],
    [/`follow \$\{name\} \(in this browser only\): [^`]*`/, "`follow ${name}: their new pbs, on momentum mod and ksf, show up under “following”`"],
  ],
};

// api/surf.js with only the questions in ASKED. It answers each in an if of its own, one after the other: one that looks
// at anything else goes, and so does whatever is worked out ahead of them from other questions
const TEST = /q\.(?:has|get)\("([\w-]+)"\)(?: === "\w+")?/g;
const asked = (test) => !/\w/.test(test.replace(TEST, (all, name) => (ASKED.has(name) ? "" : all)));
function answersOnly(text) {
  const start = text.indexOf("\nasync function handler("), end = text.indexOf("\n}\n", start);
  if (start < 0 || end < 0 || !/^export default metered\("surf", handler\);$/m.test(text)) throw new Error("api/surf.js changed: look at answersOnly");
  let kept = 0;
  const body = text.slice(start, end + 3)
    .replace(/^  const \w+ = \(?q\.(?:has|get)\(.*\|\|.*;\n/gm, "")
    .replace(/^  if \((.*)\) \{\n[\s\S]*?^  \}\n/gm, (all, test) => (asked(test) ? (kept++, all) : ""));
  if (kept < 15) throw new Error(`only ${kept} questions left in api/surf.js: look at answersOnly`);
  // (on Vercel the site asks Momentum in a way of its own. The app's questions go through its queue, src/net.js)
  const before = text.slice(0, start).replace(/^if \(process\.env\.VERCEL\) useForMomentum\(momentumFetch\);\n/m, "");
  return before + body + text.slice(end + 3).replace(/^export default .*$/m, "export default handler;");
}

// the server code, put together from ENTRIES: what they don't lead to isn't in it
const fromSite = {
  name: "from the site",
  setup(b) {
    // (nothing runs just because it's imported, so a file nothing is used of is left out whole)
    b.onResolve({ filter: /^entry:/ }, ({ path }) => ({ path: path.slice(6), namespace: "entry" }));
    b.onResolve({ filter: /^\.{1,2}\// }, ({ path, resolveDir }) => {
      const file = relative(FROM, resolve(resolveDir, path)).replaceAll("\\", "/");
      if (file.startsWith("public/")) return { path: `../${file}`, external: true };
      return { path: join(FROM, file), sideEffects: false };
    });
    b.onLoad({ filter: /./, namespace: "entry" }, ({ path }) => ({ contents: `export { ${ENTRIES[path].join(", ")} } from "./${path}";`, resolveDir: FROM }));
    b.onLoad({ filter: /\.js$/ }, async ({ path }) => {
      const file = relative(FROM, path).replaceAll("\\", "/");
      if (OURS.includes(file.slice(4))) return { contents: await readFile(join(ROOT, "scripts/stand-ins", file.slice(4)), "utf8") };
      if (STAND_INS[file]) return { contents: `const none = async () => ({ error: "not in the app" });\nexport { ${STAND_INS[file].map((n) => `none as ${n}`).join(", ")} };` };
      const text = await readFile(path, "utf8");
      if (file === "api/surf.js") return { contents: answersOnly(text) };
      // (imported on the spot, a file comes along whole: up front, only what's used of it)
      return { contents: text.replace(/^ *const (\{ fetchReplay \}) = await import\("\.\/surf-replays\.js"\);\n([\s\S]*)$/m, '$2\nimport $1 from "./surf-replays.js";\n') };
    });
  },
};
const built = await build({
  entryPoints: Object.keys(ENTRIES).map((file) => ({ in: `entry:${file}`, out: file.slice(0, -3) })),
  outdir: TO, chunkNames: "lib/shared-[hash]", bundle: true, splitting: true, format: "esm", platform: "node", target: "node22", charset: "utf8", legalComments: "inline",
  external: ["@vercel/blob", "@vercel/blob/client"], plugins: [fromSite], metafile: true, write: false, logLevel: "warning",
});
const used = new Set(Object.values(built.metafile.outputs).flatMap((o) => Object.entries(o.inputs)).filter(([, i]) => i.bytesInOutput).map(([file]) => file).filter((f) => !f.startsWith("entry:")));
// the JSON files read next to them
const data = new Set();
for (const file of used) {
  const path = resolve(file);
  for (const [, json] of (await readFile(path, "utf8")).matchAll(/new URL\(\s*["'](\.{1,2}\/[^"']+\.json)["']\s*,\s*import\.meta\.url/g)) data.add(relative(FROM, resolve(dirname(path), json)).replaceAll("\\", "/"));
}

// the maps' names, so the search box knows them from the start (the app keeps its own list up to date)
const res = await fetch("https://www.ibemeowing.xyz/api/surf?boards=1");
const listed = await res.json();
const maps = (Array.isArray(listed) ? listed : listed.maps || []).map((m) => m.map).filter(Boolean).sort();
if (maps.length < 500) throw new Error(`the site listed only ${maps.length} maps (it answered ${res.status}): try again`);
// whose site it is (their Momentum ID): a link to "my pb" from there means theirs, whoever uses the app
const { user } = await (await fetch("https://www.ibemeowing.xyz/api/surf?completion=")).json();
if (!Number.isInteger(user?.id)) throw new Error("the site didn't say whose it is: try again");

// a script or stylesheet without its comments, but for a license (/*! … */): shrunk, which takes them all out, then laid
// out again, so a change can be followed in git
const bare = async (text, loader) => {
  const opts = { loader, charset: "utf8", legalComments: "inline" };
  return (await transform((await transform(text, { ...opts, minifyWhitespace: true })).code, opts)).code;
};
await rm(TO, { recursive: true, force: true });
for (const { path, text } of built.outputFiles) {
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, `// Made by scripts/sync.mjs from the site's code: change it there.\n${await bare(text, "js")}`);
}
for (const file of [...data, ...PAGES]) {
  await mkdir(dirname(join(TO, file)), { recursive: true });
  await cp(join(FROM, file), join(TO, file), { recursive: true });
}
// (before the comments go: these are found by how the site writes them)
for (const [file, edits] of Object.entries(EDITS)) {
  let text = await readFile(join(TO, file), "utf8");
  for (const [what, by] of edits) {
    if (text.search(what) < 0) throw new Error(`${file} changed: look at EDITS (${what})`);
    text = text.replace(what, by);
  }
  await writeFile(join(TO, file), text);
}
const files = (await readdir(TO, { recursive: true, withFileTypes: true })).filter((f) => f.isFile()).map((f) => join(f.parentPath, f.name));
for (const path of files.filter((f) => /[\\/]public[\\/].*\.(?:js|css)$/.test(f))) await writeFile(path, await bare(await readFile(path, "utf8"), path.endsWith(".css") ? "css" : "js"));

const git = (...args) => execFileSync("git", ["-C", FROM, ...args], { encoding: "utf8" }).trim();
const version = { commit: git("rev-parse", "HEAD"), date: git("log", "-1", "--format=%cI"), owner: user.id };
await writeFile(join(TO, "version.json"), `${JSON.stringify(version, null, 2)}\n`);
await writeFile(join(TO, "maps.json"), `${JSON.stringify(maps)}\n`);
const found = await privateIn(TO);
if (found.length) {
  await rm(TO, { recursive: true, force: true });
  throw new Error(`this shouldn't leave the site, so site/ wasn't made (git checkout site puts the last one back):\n  ${found.join("\n  ")}`);
}
const bytes = built.outputFiles.reduce((n, f) => n + f.contents.length, 0);
console.log(`site/ is now the site at ${version.commit.slice(0, 7)} (${version.date.slice(0, 10)}): ${used.size} server files put together (${(bytes / 1e6).toFixed(1)} MB), ${PAGES.length} page files, ${maps.length} map names`);
