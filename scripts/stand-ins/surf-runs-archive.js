// The app's own (scripts/stand-ins, put here by scripts/sync.mjs): the app keeps its runs in its own database.
export const archivedRuns = async () => [];
export const saveArchive = async () => {
  throw new Error("not in the app");
};
