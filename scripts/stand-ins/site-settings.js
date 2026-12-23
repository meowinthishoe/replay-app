// The app's own (scripts/stand-ins, put here by scripts/sync.mjs): the site's file of this name is what its dashboard
// changes. The app has its own settings (src/settings.js, src/worker.js).
export const siteEnv = async (env) => env;
export const getAlerts = async () => ({});
export const surfRebuiltAt = async () => 0;
