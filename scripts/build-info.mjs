// Build stamp + changelog for the prototypes' version history.
//
// Devs QA a deployed prototype days after it was built, against a URL that
// keeps moving. A note like "the toggle is broken" is only actionable if it
// says *which* build it was seen on, so every build carries its own identity
// (commit, branch, PR, time) and the list of merged PRs up to it.
//
// Consumed by each prototype's vite.config.ts through `define`, so the values
// are baked into the bundle — nothing is fetched at runtime.

import { execFileSync } from "node:child_process";
import { readFileSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
export const CHANGELOG_PATH = path.join(ROOT, "changelog.json");

// Only PRs merged into this repo. The early history was merged in a previous
// repo whose PR numbers restart here, so mixing them would make "#5" ambiguous.
export const REPO = "meetdesaiJC/jclite";
export const REPO_URL = `https://github.com/${REPO}`;

/** Commits listed under a PR before it says "+N more" — enough to scan. */
const MAX_COMMITS_PER_PR = 12;

function git(...args) {
  try {
    return execFileSync("git", args, {
      cwd: ROOT,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    }).trim();
  } catch {
    return "";
  }
}

/**
 * Merged PRs, newest first, read straight from git's merge commits — as far
 * back as this checkout can see.
 */
function readMerges() {
  // First-parent keeps us on main's own line, so a merge *into* a feature
  // branch never shows up as if it had shipped.
  const SEP = "\x1f";
  const REC = "\x1e";
  const log = git(
    "log",
    "--merges",
    "--first-parent",
    `--format=%H${SEP}%cI${SEP}%s${SEP}%b${REC}`
  );
  if (!log) return [];

  const entries = [];
  for (const record of log.split(REC)) {
    const [sha, mergedAt, subject, body = ""] = record.trim().split(SEP);
    const match = /^Merge pull request #(\d+) from ([^/]+)\/(\S+)/.exec(subject ?? "");
    if (!match) continue;
    const [, number, owner, branch] = match;
    if (`${owner}/jclite`.toLowerCase() !== REPO.toLowerCase()) continue;

    // The PR's own commits: everything the merge brought in from its branch.
    const commits = git("log", "--format=%s", `${sha}^1..${sha}^2`)
      .split("\n")
      .filter(Boolean)
      .filter((s) => !s.startsWith("Merge "));

    entries.push({
      pr: Number(number),
      title: body.split("\n").find((l) => l.trim())?.trim() || branch,
      branch,
      sha,
      mergedAt,
      commits: commits.slice(0, MAX_COMMITS_PER_PR),
      moreCommits: Math.max(0, commits.length - MAX_COMMITS_PER_PR),
    });
  }
  return entries;
}

/**
 * The full changelog from git, for writing changelog.json. Null when history
 * is shallow, so the file is never overwritten with a truncated list.
 */
export function changelogFromGit() {
  if (git("rev-parse", "--is-shallow-repository") !== "false") return null;
  return readMerges();
}

function changelogFromFile() {
  if (!existsSync(CHANGELOG_PATH)) return [];
  try {
    return JSON.parse(readFileSync(CHANGELOG_PATH, "utf8"));
  } catch {
    return [];
  }
}

/**
 * Everything the version panel shows. CI env vars win over local git, since
 * Vercel and Actions build from a detached checkout where `git branch` lies.
 */
export function buildInfo() {
  const env = process.env;
  const sha =
    env.VERCEL_GIT_COMMIT_SHA || env.GITHUB_SHA || git("rev-parse", "HEAD") || "unknown";
  const branch =
    env.VERCEL_GIT_COMMIT_REF ||
    env.GITHUB_HEAD_REF ||
    env.GITHUB_REF_NAME ||
    git("rev-parse", "--abbrev-ref", "HEAD") ||
    "unknown";
  const pr = Number(env.VERCEL_GIT_PULL_REQUEST_ID) || null;

  // Where this build will be looked at: a Vercel preview of an open PR reads
  // very differently from the production link, and QA should know which.
  const channel =
    env.VERCEL_ENV === "preview"
      ? "preview"
      : env.VERCEL_ENV === "production" || env.GITHUB_ACTIONS
        ? "production"
        : "local";

  // Uncommitted edits mean the sha alone no longer describes the build.
  const dirty = channel === "local" && git("status", "--porcelain") !== "";

  // The committed file covers the long tail; whatever merges this checkout
  // can see cover the recent end. Vercel clones ~10 commits deep, which is
  // enough to see the PR it is building even though that PR could not have
  // added itself to changelog.json before merging. Git wins on overlap.
  const byPr = new Map(changelogFromFile().map((e) => [e.pr, e]));
  for (const entry of readMerges()) byPr.set(entry.pr, entry);
  const changelog = [...byPr.values()].sort((a, b) => b.pr - a.pr);

  return {
    sha,
    branch,
    pr,
    channel,
    dirty,
    committedAt: git("show", "-s", "--format=%cI", sha) || null,
    builtAt: new Date().toISOString(),
    repoUrl: REPO_URL,
    changelog,
  };
}
