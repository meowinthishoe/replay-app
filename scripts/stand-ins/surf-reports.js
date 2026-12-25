// The app's own (scripts/stand-ins, put here by scripts/sync.mjs): a problem report goes to the site (src/worker.js).
const none = async () => {
  throw Object.assign(new Error("not in the app"), { status: 404 });
};
export { none as saveReport, none as getReport, none as saveAppReport };
