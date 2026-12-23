import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { CHANGES, missed, newer } from "../src/news.js";

const { version } = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"));
const list = ["1.10.0", "1.3.0", "1.2.5", "1.2.4", "1.2.3"].map((v) => ({ version: v }));
const names = (...a) => missed(...a, list).map((c) => c.version);

test("news: this version says what changed, and the list is in order", () => {
  assert.equal(CHANGES[0].version, version, "src/changes.json needs an entry for this version");
  for (const [i, c] of CHANGES.entries()) {
    assert.match(c.date, /^\d{4}-\d\d-\d\d$/);
    assert.ok(c.changes.length && c.changes.every((x) => typeof x === "string" && x.trim()), c.version);
    if (i) assert.ok(newer(CHANGES[i - 1].version, c.version), `${CHANGES[i - 1].version} goes after ${c.version}`);
  }
  assert.doesNotMatch(JSON.stringify(CHANGES), /\p{Extended_Pictographic}/u);
});

test("news: every version that was missed, not only the newest", () => {
  assert.deepEqual(names("1.2.3", "1.10.0", true), ["1.10.0", "1.3.0", "1.2.5", "1.2.4"]);
  assert.deepEqual(names("1.2.5", "1.3.0", true), ["1.3.0"]); // (nothing from a version that isn't here yet)
  assert.deepEqual(names("1.3.0", "1.10.0", true), ["1.10.0"]); // (10 is more than 3)
  assert.deepEqual(names("1.10.0", "1.10.0", true), []);
  assert.deepEqual(names("1.10.0", "1.2.4", true), []); // (an older one put back)
});

test("news: a first start has none, and after a version that didn't write itself down it's all of them", () => {
  assert.deepEqual(names(null, "1.10.0", false), []);
  assert.deepEqual(names(null, "1.2.4", true), ["1.2.4", "1.2.3"]);
});
