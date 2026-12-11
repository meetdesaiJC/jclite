/**
 * The build stamp each prototype is compiled with — see scripts/build-info.mjs.
 *
 * Prototype vite configs inject `__BUILD_INFO__` through `define`. Storybook
 * falls back to a stub (as does anything else that doesn't define it), so the
 * design system never depends on a prototype's build to render.
 */

export interface ChangelogEntry {
  /** PR number — the version devs quote in QA notes. */
  pr: number;
  title: string;
  branch: string;
  /** Merge commit on main. */
  sha: string;
  /** ISO timestamp of the merge. */
  mergedAt: string;
  /** Subjects of the PR's own commits, newest first. */
  commits: string[];
  /** Commits beyond those listed. */
  moreCommits: number;
}

export type BuildChannel = "production" | "preview" | "local";

export interface BuildInfo {
  sha: string;
  branch: string;
  /** Set on a Vercel preview of an open, unmerged PR. */
  pr: number | null;
  channel: BuildChannel;
  /** Local build with uncommitted edits: the sha alone doesn't describe it. */
  dirty: boolean;
  committedAt: string | null;
  builtAt: string;
  repoUrl: string;
  /** Merged PRs, newest first. */
  changelog: ChangelogEntry[];
}

declare const __BUILD_INFO__: BuildInfo | undefined;

export const BUILD_INFO: BuildInfo =
  typeof __BUILD_INFO__ !== "undefined"
    ? __BUILD_INFO__
    : {
        sha: "unknown",
        branch: "unknown",
        pr: null,
        channel: "local",
        dirty: false,
        committedAt: null,
        builtAt: new Date().toISOString(),
        repoUrl: "",
        changelog: [],
      };

export const shortSha = (sha: string) => sha.slice(0, 7);

/**
 * Which merged PR this build *is*. A production build sits exactly on a
 * merge commit; anything else (a preview, a local branch) is ahead of the
 * newest merge and has no PR of its own yet.
 */
export function currentEntry(build: BuildInfo): ChangelogEntry | undefined {
  return build.changelog.find((e) => e.sha === build.sha);
}

/** Short name for this build — what goes on the trigger and in a bug report. */
export function buildLabel(build: BuildInfo): string {
  const sha = shortSha(build.sha) + (build.dirty ? "+" : "");
  if (build.pr) return `PR #${build.pr} preview · ${sha}`;
  const entry = currentEntry(build);
  if (entry) return `#${entry.pr} · ${sha}`;
  return `${build.branch} · ${sha}`;
}
