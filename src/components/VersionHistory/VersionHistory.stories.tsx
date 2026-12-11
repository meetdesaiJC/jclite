import type { Meta, StoryObj } from "@storybook/react-vite";
import { VersionHistory } from "./VersionHistory";
import type { BuildInfo, ChangelogEntry } from "@/lib/buildInfo";

const CHANGELOG: ChangelogEntry[] = [
  {
    pr: 25,
    title: "Unify the sign-in block drawing and shorten the lock hint",
    branch: "feat/login-block-modal",
    sha: "dba899b750bc32ae419349dbd714eaf6405d8110",
    mergedAt: "2026-12-08T13:28:23+05:30",
    commits: [
      "Drop the repeated sentence from the license-lock hint",
      "Use one web hand-off drawing on every sign-in block",
    ],
    moreCommits: 0,
  },
  {
    pr: 24,
    title: "Finish the sign-in block: copy, close cross, desktop globe, smoother sheet",
    branch: "feat/login-block-modal",
    sha: "67edcedab949993029ee59d610aaedcc8d28d463",
    mergedAt: "2026-11-26T15:02:24+05:30",
    commits: [
      "Soften the Sales Dialer refusal sheet and stop it hijacking .phone-sheet",
      "Close the sign-in block with a cross and give desktop its globe",
      "Reword the sign-in block and drop the sheet's close cross",
    ],
    moreCommits: 4,
  },
  {
    pr: 23,
    title: "Settle the sign-in block on a modal and a full-page sheet",
    branch: "feat/login-block-modal",
    sha: "ace8e67000000000000000000000000000000000",
    mergedAt: "2026-11-26T11:40:00+05:30",
    commits: [],
    moreCommits: 0,
  },
];

const PRODUCTION: BuildInfo = {
  sha: CHANGELOG[0].sha,
  branch: "main",
  pr: null,
  channel: "production",
  dirty: false,
  committedAt: CHANGELOG[0].mergedAt,
  builtAt: "2026-12-08T08:05:00Z",
  repoUrl: "https://github.com/meetdesaiJC/jclite",
  changelog: CHANGELOG,
};

const meta = {
  title: "Components/VersionHistory",
  component: VersionHistory,
  parameters: { layout: "centered" },
  tags: ["autodocs"],
} satisfies Meta<typeof VersionHistory>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Production sits exactly on a merge commit, so the build *is* PR #25. */
export const Production: Story = { args: { build: PRODUCTION } };

/** A Vercel preview of an open PR — not merged, so not in the list yet. */
export const Preview: Story = {
  args: {
    build: {
      ...PRODUCTION,
      sha: "4f1e2a9c00000000000000000000000000000000",
      branch: "feat/version-history",
      pr: 26,
      channel: "preview",
    },
  },
};

/** A local dev build with uncommitted edits — the sha gets a "+". */
export const LocalWithEdits: Story = {
  args: {
    build: { ...PRODUCTION, channel: "local", dirty: true, branch: "feat/version-history" },
  },
};

export const Empty: Story = {
  args: { build: { ...PRODUCTION, changelog: [], repoUrl: "" } },
};
