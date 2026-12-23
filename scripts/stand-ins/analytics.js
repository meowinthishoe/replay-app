// The app's own (scripts/stand-ins, put here by scripts/sync.mjs): the site's file of this name is its visitor
// counts and dashboard, which aren't part of the app. This is only the way to the database, src/store.js here.
export const redis = (env) => (env.KV_REST_API_URL && env.KV_REST_API_TOKEN ? { url: env.KV_REST_API_URL, token: env.KV_REST_API_TOKEN } : null);
// [[cmd, ...args], …] → their results
export async function pipeline(db, cmds) {
  if (!cmds.length) return [];
  const res = await fetch(`${db.url}/pipeline`, { method: "POST", headers: { Authorization: `Bearer ${db.token}`, "Content-Type": "application/json" }, body: JSON.stringify(cmds) });
  if (!res.ok) throw new Error(`Redis error ${res.status}`);
  return (await res.json()).map((r) => (r && "result" in r ? r.result : null));
}
// (messages to the site's owner)
export const notifyOwner = async () => false;
export const splitMessage = (text) => [text];
