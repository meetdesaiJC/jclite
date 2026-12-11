import * as React from "react";
import { cn } from "@/lib/utils";
import {
  buildLabel,
  currentEntry,
  shortSha,
  type BuildInfo,
  type ChangelogEntry,
} from "@/lib/buildInfo";
import { Button } from "@/components/Button";
import { Sidesheet } from "@/components/Sidesheet";
import { Tag } from "@/components/Tag";
import { IconCheck, IconClose, IconCopy, IconExternalLink } from "@/components/Icon";

/**
 * VersionHistory — tells QA which build they are looking at, and what each
 * merged PR changed.
 *
 * Devs test a deployed prototype days after it moved on. The trigger names
 * the build ("#25 · dba899b") so a screenshot carries it, and "Copy build
 * details" puts the same thing in a bug report without anyone retyping a
 * hash. The PR number is the version: it is what GitHub, the changelog and
 * the person filing the bug can all point at.
 */

export interface VersionHistoryProps {
  build: BuildInfo;
  /** Classes for the trigger button, for placing it in a layout. */
  className?: string;
}

/** How long "Copied" holds before the button reads "Copy" again. */
const COPIED_DWELL_MS = 2000;

const CHANNEL_LABEL: Record<BuildInfo["channel"], string> = {
  production: "Production",
  preview: "Preview",
  local: "Local",
};

const dateFormat = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
});
const dateTimeFormat = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  timeZoneName: "short",
});

const formatDate = (iso: string | null) => (iso ? dateFormat.format(new Date(iso)) : "—");
const formatDateTime = (iso: string | null) =>
  iso ? dateTimeFormat.format(new Date(iso)) : "—";

/** The one-line build reference pasted into a QA ticket. */
export function buildReport(build: BuildInfo, url?: string): string {
  return [
    `Build ${buildLabel(build)}`,
    `${CHANNEL_LABEL[build.channel].toLowerCase()} · branch ${build.branch}`,
    `built ${formatDateTime(build.builtAt)}`,
    url,
  ]
    .filter(Boolean)
    .join(" · ");
}

function useCopy() {
  const [copied, setCopied] = React.useState(false);
  React.useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(false), COPIED_DWELL_MS);
    return () => window.clearTimeout(timer);
  }, [copied]);
  const copy = React.useCallback((text: string) => {
    void navigator.clipboard?.writeText(text).then(() => setCopied(true));
  }, []);
  return { copied, copy };
}

function ExternalLink({
  href,
  children,
  className,
}: {
  href: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      className={cn(
        "inline-flex items-center gap-1 rounded-sm text-brand outline-none transition-colors hover:text-brand-hover focus-visible:ring-2 focus-visible:ring-brand/24",
        className
      )}
    >
      {children}
      <IconExternalLink size={16} className="shrink-0" />
    </a>
  );
}

function DetailRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-baseline gap-3">
      <dt className="w-20 shrink-0 text-paragraph-sm text-muted-foreground">{label}</dt>
      <dd className="min-w-0 text-paragraph-md text-foreground">{children}</dd>
    </div>
  );
}

function CurrentBuild({ build }: { build: BuildInfo }) {
  const entry = currentEntry(build);
  const { copied, copy } = useCopy();
  const commitUrl = build.repoUrl && `${build.repoUrl}/commit/${build.sha}`;
  const prUrl = build.repoUrl && build.pr ? `${build.repoUrl}/pull/${build.pr}` : null;

  const heading = build.pr
    ? `Preview of PR #${build.pr}`
    : entry
      ? `#${entry.pr} ${entry.title}`
      : `Unmerged work on ${build.branch}`;

  return (
    <section className="flex flex-col gap-4 rounded-lg border border-line bg-secondary-bg p-4">
      <div className="flex flex-col gap-1">
        <div className="flex items-center gap-2">
          <p className="text-label-sm text-muted-foreground">You're viewing</p>
          <Tag size="sm" color={build.channel === "production" ? "green" : "orange"}>
            {CHANNEL_LABEL[build.channel]}
          </Tag>
        </div>
        <h3 className="text-heading-lg text-foreground">{heading}</h3>
        {!entry && !build.pr && (
          <p className="text-paragraph-sm text-muted-foreground">
            Ahead of the newest merged PR, so it isn't in the list below yet.
          </p>
        )}
      </div>

      <dl className="flex flex-col gap-1.5">
        <DetailRow label="Commit">
          {commitUrl ? (
            <ExternalLink href={commitUrl} className="font-mono">
              {shortSha(build.sha)}
            </ExternalLink>
          ) : (
            <span className="font-mono">{shortSha(build.sha)}</span>
          )}
          {build.dirty && (
            <span className="ml-2 text-muted-foreground">+ uncommitted edits</span>
          )}
        </DetailRow>
        <DetailRow label="Branch">{build.branch}</DetailRow>
        {prUrl && (
          <DetailRow label="PR">
            <ExternalLink href={prUrl}>#{build.pr}</ExternalLink>
          </DetailRow>
        )}
        <DetailRow label="Built">{formatDateTime(build.builtAt)}</DetailRow>
      </dl>

      <Button
        variant="grey-outline"
        size="sm"
        className="self-start"
        leftIcon={copied ? <IconCheck size={16} /> : <IconCopy size={16} />}
        onClick={() => copy(buildReport(build, window.location.href))}
      >
        {copied ? "Copied" : "Copy build details"}
      </Button>
    </section>
  );
}

function ChangelogItem({
  entry,
  repoUrl,
  isCurrent,
}: {
  entry: ChangelogEntry;
  repoUrl: string;
  isCurrent: boolean;
}) {
  return (
    <li className="flex flex-col gap-2 border-b border-line py-4 last:border-b-0">
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-1">
          <div className="flex items-center gap-2">
            <span className="text-label-md text-muted-foreground">#{entry.pr}</span>
            {isCurrent && (
              <Tag size="sm" color="indigo">
                This build
              </Tag>
            )}
          </div>
          <p className="text-label-md text-foreground">{entry.title}</p>
        </div>
        <span className="shrink-0 text-paragraph-sm text-muted-foreground">
          {formatDate(entry.mergedAt)}
        </span>
      </div>

      {entry.commits.length > 0 && (
        <ul className="flex list-disc flex-col gap-0.5 pl-5 text-paragraph-sm text-muted-foreground marker:text-disabled-fg">
          {entry.commits.map((commit, i) => (
            <li key={i}>{commit}</li>
          ))}
          {entry.moreCommits > 0 && <li>+{entry.moreCommits} more</li>}
        </ul>
      )}

      {repoUrl && (
        <ExternalLink href={`${repoUrl}/pull/${entry.pr}`} className="self-start text-label-sm">
          View PR
        </ExternalLink>
      )}
    </li>
  );
}

export function VersionHistory({ build, className }: VersionHistoryProps) {
  const [open, setOpen] = React.useState(false);
  const close = React.useCallback(() => setOpen(false), []);
  const current = currentEntry(build);

  return (
    <>
      <Button
        variant="grey-outline"
        size="xs"
        className={cn("font-mono", className)}
        onClick={() => setOpen(true)}
        aria-label={`Version history — build ${buildLabel(build)}`}
      >
        {buildLabel(build)}
      </Button>

      <Sidesheet open={open} onClose={close} width={480}>
        <header className="flex items-center justify-between gap-4 border-b border-line px-6 py-5">
          <h2 className="text-heading-xl text-foreground">Version history</h2>
          <button
            type="button"
            onClick={close}
            aria-label="Close"
            className="-m-1.5 shrink-0 rounded-md p-1.5 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
          >
            <IconClose size={20} />
          </button>
        </header>

        <div className="flex flex-1 flex-col gap-6 overflow-y-auto px-6 py-5">
          <CurrentBuild build={build} />

          <section className="flex flex-col">
            <h3 className="text-label-sm uppercase tracking-[0.08em] text-muted-foreground">
              Merged changes
            </h3>
            {build.changelog.length > 0 ? (
              <ul>
                {build.changelog.map((entry) => (
                  <ChangelogItem
                    key={entry.pr}
                    entry={entry}
                    repoUrl={build.repoUrl}
                    isCurrent={entry.pr === current?.pr}
                  />
                ))}
              </ul>
            ) : (
              <p className="py-4 text-paragraph-md text-muted-foreground">
                No merged PRs recorded for this build.
              </p>
            )}
          </section>
        </div>
      </Sidesheet>
    </>
  );
}
