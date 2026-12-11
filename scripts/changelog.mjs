// Regenerates changelog.json from git's merge history.
//
// Builds read git directly, but Vercel clones shallow and only sees the last
// few merges; everything older comes from this committed file. A stale file
// still shows the newest PRs, it just thins out further back. Refresh it now
// and then from an up-to-date main:
//
//   npm run changelog
//
// `--check` exits non-zero when the file is stale, without writing.

import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { CHANGELOG_PATH, changelogFromGit } from "./build-info.mjs";

const entries = changelogFromGit();
if (entries === null) {
  console.error("changelog: git history is shallow — run `git fetch --unshallow` first.");
  process.exit(1);
}

const next = JSON.stringify(entries, null, 2) + "\n";
const current = existsSync(CHANGELOG_PATH) ? readFileSync(CHANGELOG_PATH, "utf8") : "";

if (process.argv.includes("--check")) {
  if (current !== next) {
    console.error("changelog.json is out of date — run `npm run changelog`.");
    process.exit(1);
  }
  console.log("changelog.json is up to date.");
} else if (current === next) {
  console.log(`changelog.json already up to date (${entries.length} PRs).`);
} else {
  writeFileSync(CHANGELOG_PATH, next);
  console.log(`changelog.json written (${entries.length} PRs).`);
}
