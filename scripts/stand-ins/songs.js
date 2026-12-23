// The app's own (scripts/stand-ins, put here by scripts/sync.mjs): the site's file of this name is its music player.
export const blobToken = () => "";
export const isBlobUrl = (src) => /^https:\/\/[\w-]+\.public\.blob\.vercel-storage\.com\//.test(String(src));
