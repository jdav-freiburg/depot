#!/usr/bin/env node
// Adds a released docs version (git tag) to the versions.json that lives at
// the root of the gh-pages branch. The version picker in the navbar reads
// that file at runtime. Called by .github/workflows/docs.yml on tag pushes.
//
// Usage: node scripts/update-versions.mjs <path/to/versions.json> <tag>

import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";

const COMMENT =
  "Written by CI (scripts/update-versions.mjs) on every v* tag, do not edit by hand. " +
  "Lists the docs versions published under /depot/<tag>/. " +
  "Why versions work this way: see src/theme/NavbarItem/VersionPicker.tsx.";

function parse(tag) {
  const m = /^v?(\d+)\.(\d+)\.(\d+)(?:-(.+))?$/.exec(tag);
  if (!m) return null;
  return { nums: [Number(m[1]), Number(m[2]), Number(m[3])], pre: m[4] ?? null };
}

// Newest first. A pre-release sorts below its release. Tags that are not
// semver go last, alphabetically.
function compareDesc(a, b) {
  const pa = parse(a);
  const pb = parse(b);
  if (!pa || !pb) return pa ? -1 : pb ? 1 : a.localeCompare(b);
  for (let i = 0; i < 3; i++) {
    if (pa.nums[i] !== pb.nums[i]) return pb.nums[i] - pa.nums[i];
  }
  if (pa.pre === pb.pre) return 0;
  if (pa.pre === null) return -1;
  if (pb.pre === null) return 1;
  return pb.pre.localeCompare(pa.pre, undefined, { numeric: true });
}

export function addVersion(doc, tag) {
  const versions = new Set(doc?.versions ?? []);
  versions.add(tag);
  return { $comment: COMMENT, versions: [...versions].sort(compareDesc) };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [file, tag] = process.argv.slice(2);
  if (!file || !tag) {
    console.error("Usage: update-versions.mjs <versions.json> <tag>");
    process.exit(2);
  }
  const doc = existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : null;
  writeFileSync(file, JSON.stringify(addVersion(doc, tag), null, 2) + "\n");
}
