// Made by scripts/sync.mjs from the site's code: change it there.
var STORED_PARTS = ["surface", "light", "props", "proptex", "sky", "materials"];
var FULL_PARTS = ["materials", "proptex", "sky"];
var hqSuffix = (hq) => hq === 4 ? "-full" : hq === 3 ? "-hd" : hq === 2 ? "-bc" : hq ? "-hq" : "";
var PREVIOUS_PART_FILES = { surface: "surface-4", light: "light-2", props: "props", proptex: "proptex-2", materials: "materials-8", sky: "sky-3" };
var PART_FILES = { light: "light-3", materials: "materials-9", surface: "surface-5", sky: "sky-4", props: "props-2", proptex: "proptex-3" };
var LEGACY_MATERIALS = "materials-7";
var OLD_PART_FILES = [...Object.values(PREVIOUS_PART_FILES), LEGACY_MATERIALS, "proptex", "light", "materials", "materials-hq", "materials-2", "materials-2-hq", "materials-3", "materials-3-hq", "materials-4", "materials-4-hq", "materials-4-bc", "materials-5", "materials-5-hq", "materials-5-bc", "materials-6", "materials-6-hq", "materials-6-bc", "materials-7-hq", "materials-7-bc", "materials-7-hd", "materials-8-hq", "materials-8-bc", "materials-8-hd", "surface", "surface-2", "surface-3", "sky", "sky-2", "sky-3-hd"];
export { STORED_PARTS, FULL_PARTS, hqSuffix, PART_FILES };
