// What the app may carry of the site: scripts/sync.mjs asks before it's done, npm test before a version is made.
// Settings are the other way round: only the ones named here are fine, so a new one of the site's is found by itself.
import { readFile, readdir } from "node:fs/promises";
import { join, relative } from "node:path";

const SETTINGS = new Set(["BETA_WAIT_MS", "DEMO", "KSF_GAME", "KSF_MODE", "KSF_STEAM_ID", "KV_REST_API_TOKEN", "KV_REST_API_URL", "MOMENTUM_STEAM_APPID", "MOMENTUM_USER_ID", "STEAM_ID", "SURF_KSF_CACHE_MB"]);
const NEVER = [
  ["a key", /AKIA[0-9A-Z]{16}|\bgh[pousr]_\w{30,}|github_pat_\w{30,}|\bsk-[\w-]{20,}|AIza[\w-]{30,}|xox[baprs]-[\w-]{10,}|vercel_blob_rw_\w|-----BEGIN [A-Z ]*PRIVATE KEY|\b\d{8,10}:AA[\w-]{33}|\b[MNO][\w-]{23,27}\.[\w-]{6}\.[\w-]{27,}/],
  ["a webhook", /discord(?:app)?\.com\/api\/(?:v\d+\/)?webhooks/i],
  ["an account's own address", /[\w-]+\.(?:workers\.dev|r2\.dev|r2\.cloudflarestorage\.com|upstash\.io|vercel\.app)\b/i],
  ["an email address", /[\w.+-]+@(?:gmail|outlook|hotmail|icloud|proton|yahoo)[\w.]*/i],
  ["the login", /passwordOk|makeSession|sessionOk|ownerPassOk/],
];

// → ["<file>: <what> (<the text>)", …], empty when all is well
export async function privateIn(dir) {
  const out = [];
  for (const f of await readdir(dir, { recursive: true, withFileTypes: true })) {
    if (!f.isFile() || !/\.(?:[cm]?js|html|css|json|csv|svg|txt|md)$/.test(f.name)) continue;
    const path = join(f.parentPath, f.name), text = await readFile(path, "utf8"), file = relative(dir, path).replaceAll("\\", "/");
    for (const [what, is] of NEVER) {
      const found = is.exec(text);
      if (found) out.push(`${file}: ${what} (${found[0].slice(0, 12)}…)`);
    }
    if (/^(?:api|lib)\//.test(file)) for (const name of new Set([...text.matchAll(/\benv\.([A-Z][A-Z0-9_]+)/g)].map((m) => m[1]))) if (!SETTINGS.has(name)) out.push(`${file}: a setting of the site's (${name})`);
  }
  return out;
}
