import { test } from "node:test";
import assert from "node:assert/strict";
import { addVersion } from "./update-versions.mjs";

test("creates the document when none exists", () => {
  const doc = addVersion(null, "v1.0.0");
  assert.deepEqual(doc.versions, ["v1.0.0"]);
  assert.equal(typeof doc.$comment, "string");
});

test("re-adding an existing tag keeps a single entry", () => {
  const doc = addVersion({ versions: ["v1.0.0"] }, "v1.0.0");
  assert.deepEqual(doc.versions, ["v1.0.0"]);
});

test("sorts numerically, newest first", () => {
  let doc = { versions: ["v1.2.0", "v1.10.0"] };
  doc = addVersion(doc, "v1.9.0");
  assert.deepEqual(doc.versions, ["v1.10.0", "v1.9.0", "v1.2.0"]);
});

test("pre-release sorts below its release and above older releases", () => {
  let doc = { versions: ["v2.0.0", "v1.9.0"] };
  doc = addVersion(doc, "v2.0.0-rc.1");
  assert.deepEqual(doc.versions, ["v2.0.0", "v2.0.0-rc.1", "v1.9.0"]);
});

test("$comment is always present and points to the picker", () => {
  const doc = addVersion({ versions: [] }, "v1.0.0");
  assert.match(doc.$comment, /VersionPicker\.tsx/);
});
