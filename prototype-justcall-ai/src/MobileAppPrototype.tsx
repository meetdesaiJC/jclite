import * as React from "react";
import { cn } from "@/lib/utils";
import { IS_EMBEDDED, screenParam } from "@/lib/screenState";
import { DURATION } from "@/lib/motion";
import { usePresence } from "@/lib/usePresence";
import {
  LICENSE_LOCK_HINT,
  LICENSE_LOCK_REASON,
  NO_ACTIONS_LOCK,
  type Lock,
} from "@/components/LockedControl";
import { Checkbox } from "@/components/Checkbox";
import {
  MobileAppBar,
  MobileAvatar,
  MobileBottomNav,
  MobileButton,
  MobileCallTypeAvatar,
  MobileHomeIndicator,
  MobileIcon,
  MobileIconButton,
  MobileInlineButton,
  MobileSearchField,
  MobileStatusBar,
  MobileTabs,
  MobileTag,
  MobileToast,
  type MobileCallType,
  type MobileNavItem,
} from "@/components/Mobile";
import { mobileAppLocks, type License, type MobileAppLocks } from "./licenseLocks";
import {
  MOBILE_CALL_INSIGHTS,
  MOBILE_CONTACTS,
  MOBILE_INBOX,
  MOBILE_RECENTS,
  MOBILE_TEAM,
  MOBILE_THREADS,
  type MobileContact,
  type MobileRecent,
  type MobileTagTone,
  type MobileThread,
} from "./mobileAppData";
import usFlag from "./assets/dialer/us-flag.svg";

/**
 * Mobile app, as a Lite or View-only member sees it. It has no admin
 * surface, so the license only shows up as locked verbs: every
 * list and record opens, and calling and sending stay visible and muted.
 * Tapping one raises an error toast at the top of the screen, as the app
 * reports every other failed action — not a tooltip, which a phone has no
 * hover to discover and a thumb covers the moment it opens.
 *
 * Drawn from the Mobile Design System in Figma, to the "Non-Calling Licenses"
 * hand-off screens: the bottom nav, toast, icons and controls all come from
 * `@/components/Mobile`, and `data-figma-ds="mobile"` on the phone makes Dev
 * Mode name and link everything inside it to that file. Screens the hand-off
 * doesn't draw (AI Insights, the SMS list, the sheets) use the same parts.
 *
 * It opens on Recents rather than the dialer: the dialer is the one screen
 * where nothing works for these licenses.
 */
type MobileTab = "contacts" | "recents" | "dialer" | "sms";

/* ── Shared bits ────────────────────────────────────────────────────────── */

/**
 * A pushed screen — a thread, a contact — covers the tab bar, as in
 * production. It says so through this rather than the shell tracking every
 * screen's open state.
 */
const FullScreenContext = React.createContext<(on: boolean) => void>(() => {});

function useFullScreen() {
  const set = React.useContext(FullScreenContext);
  React.useEffect(() => {
    set(true);
    return () => set(false);
  }, [set]);
}

/** Raises the lock toast; provided once by the phone frame. */
const LockToastContext = React.createContext<(lock: Lock) => void>(() => {});

/**
 * The mobile take on LockedControl: the same muted, aria-disabled control,
 * but the tap reports through the screen's toast instead of a tooltip. The
 * wrapper matches LockedControl's, so layouts built around it don't shift.
 */
function Gate({
  lock,
  triggerClassName,
  children,
}: {
  lock?: Lock;
  triggerClassName?: string;
  children: React.ReactElement<Record<string, unknown>>;
}) {
  const showLock = React.useContext(LockToastContext);
  if (!lock) return children;
  return (
    <span className={cn("relative inline-flex", triggerClassName)}>
      {React.cloneElement(children, {
        "aria-disabled": true,
        "data-locked": "true",
        onClick: (event: React.MouseEvent) => {
          event.preventDefault();
          event.stopPropagation();
          showLock(lock);
        },
      })}
    </span>
  );
}

/** The grey band between cards on a pushed screen, as a section title. */
function SectionTitle({ children }: { children: React.ReactNode }) {
  return <h4 className="px-4 pt-6 pb-3 text-mobile-heading-3 text-foreground">{children}</h4>;
}

/** Room at the foot of a pushed screen, so the last row clears the home bar. */
function HomeBarSpace() {
  return <div className="h-[58px] shrink-0" />;
}

/** The two actions under a person or a number, locked for both licenses. */
function ContactActions({ locks }: { locks: MobileAppLocks }) {
  return (
    <div className="grid w-full grid-cols-2 gap-4 px-4">
      <Gate lock={locks.sms} triggerClassName="flex">
        <MobileButton variant="blue-secondary" className="w-full">
          Send SMS
        </MobileButton>
      </Gate>
      <Gate lock={locks.call} triggerClassName="flex">
        <MobileButton variant="blue-secondary" className="w-full">
          Call
        </MobileButton>
      </Gate>
    </div>
  );
}

function EmptyList({ children }: { children: React.ReactNode }) {
  return <p className="px-6 py-10 text-center text-mobile-body-md text-muted-foreground">{children}</p>;
}

/* ── Recents ────────────────────────────────────────────────────────────── */

function callType(call: MobileRecent): MobileCallType {
  return call.voicemail ? "voicemail" : call.missed ? "missed" : "outbound";
}

/** "1m 10s" → "01:10", as the call page writes lengths. */
function clock(duration: string): string {
  const part = (unit: string) => (duration.match(new RegExp(`(\\d+)${unit}`))?.[1] ?? "0").padStart(2, "0");
  return `${part("m")}:${part("s")}`;
}

function RecentRow({
  call,
  locks,
  onOpen,
}: {
  call: MobileRecent;
  locks: MobileAppLocks;
  onOpen: () => void;
}) {
  const [playing, setPlaying] = React.useState(false);
  return (
    // Opening a call is reading, so the whole row opens it for both licenses.
    // Its own buttons — play, and the locked call — keep their tap.
    <li
      role="button"
      tabIndex={0}
      onClick={(event) => {
        if ((event.target as HTMLElement).closest("button, [data-locked]")) return;
        onOpen();
      }}
      onKeyDown={(event) => {
        if (event.target !== event.currentTarget) return;
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          onOpen();
        }
      }}
      className="flex cursor-pointer items-center gap-2 border-b border-line bg-white py-4 pr-1 pl-4 outline-none focus-visible:bg-surface-hover"
    >
      <MobileCallTypeAvatar type={callType(call)} className="self-start" />
      <div className="flex min-w-0 flex-1 flex-col">
        <span className={cn("truncate text-mobile-heading-3", call.missed ? "text-error" : "text-foreground")}>
          {call.number}
        </span>
        <span className="truncate text-mobile-body-md text-disabled-fg">{call.subline}</span>
        {/* Listening is reading: recordings and voicemails play for both. */}
        {call.duration ? (
          <button
            type="button"
            aria-pressed={playing}
            aria-label={playing ? "Pause recording" : "Play recording"}
            onClick={() => setPlaying((value) => !value)}
            className={cn(
              "mt-0.5 flex w-fit items-center gap-1.5 rounded-sm text-mobile-body-md outline-none focus-visible:ring-2 focus-visible:ring-brand/24",
              playing ? "text-brand" : "text-muted-foreground"
            )}
          >
            {/* A 7px marker in Figma, smaller than any icon size. */}
            {call.voicemail ? null : (
              <svg aria-hidden viewBox="0 0 7 8" className="h-2 w-[7px] fill-current">
                <path d="M0 0l7 4-7 4z" />
              </svg>
            )}
            {playing ? "Playing…" : call.duration}
            {call.voicemail ? (
              <>
                <span aria-hidden className="text-border">•</span>
                <MobileCallTypeAvatar type="voicemail" size="xs" className="text-muted-foreground" />
              </>
            ) : null}
          </button>
        ) : (
          <span className="mt-0.5 text-mobile-body-md text-muted-foreground">Missed</span>
        )}
      </div>
      <span className="flex h-[60px] shrink-0 flex-col justify-between text-right text-mobile-body-md text-disabled-fg">
        <span>{call.day}</span>
        <span>{call.time}</span>
      </span>
      <Gate lock={locks.call}>
        <MobileIconButton icon="phone" aria-label={`Call ${call.number}`} />
      </Gate>
    </li>
  );
}

const OUTCOMES = ["Interested", "Not interested", "Call back later", "Wrong number"];

/** A row that opens a short list under itself: the outcome, the assignee. */
function PickerOptions({ options, onPick }: { options: string[]; onPick: (option: string) => void }) {
  return (
    <ul className="border-t border-line bg-white">
      {options.map((option) => (
        <li key={option}>
          <button
            type="button"
            onClick={() => onPick(option)}
            className="flex h-12 w-full items-center px-6 text-left text-mobile-body-md text-foreground outline-none hover:bg-surface-hover focus-visible:bg-surface-hover"
          >
            {option}
          </button>
        </li>
      ))}
    </ul>
  );
}

/**
 * A call, opened from Recents — missed calls included. Reading it is open to
 * both licenses: who, when, how long, the recording. Calling back, texting
 * and saving the number lock for both. Outcome, rating, notes and assignee edit
 * the record, so View-only loses them; the transcript is web app only.
 */
function CallDetail({
  call,
  locks,
  onBack,
}: {
  call: MobileRecent;
  locks: MobileAppLocks;
  onBack: () => void;
}) {
  useFullScreen();
  // Starting state can come from a deep link (screenState.ts).
  const [tab, setTab] = React.useState(() => screenParam("detail") ?? "info");
  const [playing, setPlaying] = React.useState(false);
  const [outcome, setOutcome] = React.useState<string | null>(null);
  const [picking, setPicking] = React.useState(() => screenParam("sheet") === "disposition");
  // The picker sits below the fold, so a link that opens it also scrolls to
  // it. By hand, not scrollIntoView: inside an embedded frame that would scroll
  // the board around the frame too.
  const outcomeRef = React.useRef<HTMLDivElement>(null);
  React.useLayoutEffect(() => {
    const el = outcomeRef.current;
    const scroller = el?.closest<HTMLElement>(".overflow-y-auto");
    if (!el || !scroller || !picking) return;
    scroller.scrollTop += el.getBoundingClientRect().top - scroller.getBoundingClientRect().top;
    // Only the linked starting state; later opens are the user's own scroll.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const [rating, setRating] = React.useState(0);
  const [note, setNote] = React.useState("");
  const [writing, setWriting] = React.useState(false);
  const [assignee, setAssignee] = React.useState<string | null>(null);
  const [assigning, setAssigning] = React.useState(false);
  const edit = locks.logDetails;

  const [actionsOpen, setActionsOpen] = React.useState(() => screenParam("sheet") === "actions");
  // Every row but Add to contacts is Lite's; View-only would get a sheet of
  // nothing but locked rows, so its trigger locks instead — and an open sheet
  // closes when you switch to View-only.
  React.useEffect(() => {
    if (locks.conversation) setActionsOpen(false);
  }, [locks.conversation]);
  const moreTrigger = (
    <MobileIconButton icon="dots-vertical" aria-label="More options" onClick={() => setActionsOpen(true)} />
  );
  const more = locks.conversation ? <Gate lock={NO_ACTIONS_LOCK}>{moreTrigger}</Gate> : moreTrigger;
  const length = call.duration ? clock(call.duration) : null;
  const kind = { outbound: "Outbound", missed: "Missed", voicemail: "Voicemail" }[callType(call)];

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-y-auto bg-secondary-bg">
      <MobileAppBar
        leading={<MobileIconButton icon="chevron-left" aria-label="Back to recents" onClick={onBack} />}
        trailing={more}
      />

      <div className="flex flex-col items-center bg-white pb-8">
        <MobileCallTypeAvatar type={callType(call)} size="lg" />
        <h3 className="pt-3 text-heading-xxl text-foreground">{call.number}</h3>
        {/* Saving a number as a contact is web app only, even for Lite. */}
        <Gate lock={locks.addContact} triggerClassName="pt-1">
          <MobileInlineButton icon="plus">Add Contact</MobileInlineButton>
        </Gate>
        <div className="mt-6 w-full">
          <ContactActions locks={locks} />
        </div>
      </div>

      <MobileTabs
        value={tab}
        onChange={setTab}
        items={[
          { key: "info", label: "Call Info" },
          { key: "ai", label: "AI Insights" },
          // CRM sync activity is web app only on the sheet: drawn, not opened.
          { key: "integrations", label: "Integrations", inert: true },
        ]}
      />

      {tab === "info" ? (
        <div className="flex flex-col">
          <div className="mt-6 bg-white">
            <div className="flex items-start justify-between gap-2 border-b border-line px-4 py-5">
              <div className="flex min-w-0 flex-col gap-0.5">
                <span className="text-mobile-heading-3 text-foreground">+{call.number}</span>
                <span className="truncate text-paragraph-sm text-muted-foreground">
                  {kind} · via +{call.line}
                </span>
              </div>
              <div className="flex shrink-0 flex-col items-end gap-1">
                <MobileTag icon={callType(call) === "outbound" ? "phone-outgoing" : callType(call) === "missed" ? "phone-off" : "voicemail-drop"}>
                  {call.voicemail ? "Voicemail" : `${kind} call`}
                </MobileTag>
                <span className="text-paragraph-sm text-muted-foreground">
                  {call.day}, {call.time.toLowerCase()}
                </span>
              </div>
            </div>
            <div className="flex items-center gap-1 px-4 py-3 text-mobile-body-md text-foreground">
              <MobileIcon name="clock" size={16} />
              <span className="flex-1">{call.voicemail ? "Voicemail length:" : "Call duration:"}</span>
              <span>{length ?? "—"}</span>
            </div>
          </div>

          {/* Listening is reading: open to both licenses. A missed call with
              no voicemail has nothing to play, so there's no player. */}
          {length ? (
            <div className="mt-6 bg-white">
              <div className="flex items-center gap-2 border-b border-line px-4 py-5">
                <button
                  type="button"
                  aria-pressed={playing}
                  aria-label={playing ? "Pause recording" : "Play recording"}
                  onClick={() => setPlaying((value) => !value)}
                  className="flex size-7 shrink-0 items-center justify-center rounded-full bg-brand text-white outline-none transition-colors hover:bg-brand-hover focus-visible:ring-2 focus-visible:ring-brand/24"
                >
                  <MobileIcon name={playing ? "player-pause-filled" : "player-play-filled"} size={16} />
                </button>
                <span className="relative h-1 flex-1 overflow-hidden rounded-full bg-line">
                  <span className={cn("absolute inset-y-0 left-0 rounded-full bg-brand", playing ? "w-1/3" : "w-0")} />
                </span>
                <span className="text-paragraph-sm text-muted-foreground">0:00 / {length.replace(/^0/, "")}</span>
              </div>
              <Gate lock={locks.transcript} triggerClassName="flex w-full">
                <button type="button" className="group/row flex w-full items-center gap-2 px-4 py-5 text-left text-mobile-body-md text-foreground outline-none focus-visible:bg-surface-hover">
                  <MobileIcon name="file-text" size={24} />
                  <span className="flex-1 group-data-[locked=true]/row:text-disabled-fg">View call transcript</span>
                  <MobileIcon name={locks.transcript ? "lock" : "chevron-right"} size={20} />
                </button>
              </Gate>
            </div>
          ) : null}

          <div ref={outcomeRef} />
          <SectionTitle>Call outcome</SectionTitle>
          <Gate lock={edit} triggerClassName="flex w-full">
            <button
              type="button"
              aria-expanded={picking}
              onClick={() => setPicking((open) => !open)}
              className="group/row flex h-[54px] w-full items-center bg-white px-4 text-left text-mobile-body-md text-foreground outline-none focus-visible:bg-surface-hover data-[locked=true]:bg-disabled-bg"
            >
              <span className="flex-1 group-data-[locked=true]/row:text-disabled-fg">{outcome ?? "Select call outcome"}</span>
              <MobileIcon
                name={edit ? "lock" : "chevron-right"}
                size={20}
                className={cn("transition-[rotate] duration-fast ease-standard motion-reduce:transition-none", picking && !edit && "rotate-90")}
              />
            </button>
          </Gate>
          {picking && !edit ? (
            <PickerOptions
              options={OUTCOMES}
              onPick={(option) => {
                setOutcome(option);
                setPicking(false);
              }}
            />
          ) : null}

          <SectionTitle>How was the quality of your call?</SectionTitle>
          <Gate lock={edit} triggerClassName="flex w-full">
            <div
              role="radiogroup"
              aria-label="Call quality"
              tabIndex={edit ? 0 : undefined}
              className="flex w-full justify-center gap-4 bg-white px-4 py-3 text-foreground outline-none data-[locked=true]:text-disabled-fg"
            >
              {[1, 2, 3, 4, 5].map((value) => (
                <button
                  key={value}
                  type="button"
                  role="radio"
                  aria-checked={rating === value}
                  aria-label={`${value} star${value > 1 ? "s" : ""}`}
                  disabled={Boolean(edit)}
                  onClick={() => setRating(value)}
                  className={cn(
                    "flex size-12 items-center justify-center rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-brand/24 disabled:pointer-events-none",
                    value <= rating && !edit && "text-warning"
                  )}
                >
                  <MobileIcon name={value <= rating ? "star-filled" : "star"} size={24} />
                </button>
              ))}
            </div>
          </Gate>

          <SectionTitle>Notes</SectionTitle>
          {writing && !edit ? (
            <div className="flex flex-col gap-2 bg-white px-4 py-3">
              <textarea
                autoFocus
                rows={3}
                value={note}
                onChange={(event) => setNote(event.target.value)}
                aria-label="Notes"
                className="w-full resize-none rounded-sm border border-line px-3 py-2 text-mobile-body-md outline-none focus:border-brand"
              />
              <MobileButton onClick={() => setWriting(false)} className="self-end">
                Save
              </MobileButton>
            </div>
          ) : (
            <div className="bg-white px-4 py-4">
              <Gate lock={edit}>
                <MobileInlineButton icon="note" onClick={() => setWriting(true)} className="text-left">
                  {note || "Add notes"}
                </MobileInlineButton>
              </Gate>
            </div>
          )}

          <SectionTitle>Assign to</SectionTitle>
          <div className="bg-white px-4 py-4">
            <Gate lock={edit}>
              <MobileInlineButton icon="user-plus" aria-expanded={assigning} onClick={() => setAssigning((open) => !open)}>
                {assignee ?? "Assign to someone"}
              </MobileInlineButton>
            </Gate>
          </div>
          {assigning && !edit ? (
            <PickerOptions
              options={MOBILE_TEAM.map((member) => member.name)}
              onPick={(option) => {
                setAssignee(option);
                setAssigning(false);
              }}
            />
          ) : null}
          <HomeBarSpace />
        </div>
      ) : (
        <CallAiInsights call={call} locks={locks} />
      )}
      <CallActionSheet
        open={actionsOpen && !locks.conversation}
        locks={locks}
        onClose={() => setActionsOpen(false)}
      />
    </div>
  );
}

/** A small centred sheet: enters at `base`, leaves a step quicker (§4). */
const ACTION_SHEET_EXIT_MS = DURATION.fast;

/**
 * Production's ⋮ sheet on a call — iOS-style, centred, one pill per action.
 * Blacklist, DND and DNM are the number controls the sheet gives Lite on
 * mobile; Add to contacts is web app only, so it stays in the list, locked.
 */
function CallActionSheet({
  open,
  locks,
  onClose,
}: {
  open: boolean;
  locks: MobileAppLocks;
  onClose: () => void;
}) {
  const { mounted, state } = usePresence(open, ACTION_SHEET_EXIT_MS);
  if (!mounted) return null;
  const row =
    "flex h-12 w-full items-center justify-center rounded-full bg-muted text-paragraph-lg text-foreground outline-none transition-colors hover:bg-line focus-visible:ring-2 focus-visible:ring-brand/24 data-[locked=true]:text-disabled-fg data-[locked=true]:hover:bg-muted";
  const action = (label: string, lock?: Lock) => (
    <Gate key={label} lock={lock} triggerClassName="flex w-full">
      <button type="button" onClick={onClose} className={row}>
        {label}
      </button>
    </Gate>
  );
  return (
    <div className="absolute inset-0 z-20 flex items-center justify-center px-8">
      <button
        type="button"
        aria-label="Dismiss"
        onClick={onClose}
        data-state={state}
        className="absolute inset-0 bg-foreground/24 transition-opacity data-[state=closed]:opacity-0 data-[state=closed]:duration-fast data-[state=open]:opacity-100 data-[state=open]:duration-base"
      />
      <div
        role="dialog"
        aria-label="Call options"
        data-state={state}
        className="relative flex w-full flex-col gap-2 rounded-[32px] bg-white p-3 shadow-600 transition-[scale,opacity] data-[state=closed]:scale-95 data-[state=closed]:opacity-0 data-[state=closed]:duration-fast data-[state=closed]:ease-exit data-[state=open]:scale-100 data-[state=open]:opacity-100 data-[state=open]:duration-base data-[state=open]:ease-entrance motion-reduce:scale-100"
      >
        {action("Add to contacts", locks.addContact)}
        {action("Add to black list", locks.conversation)}
        {action("Add to DND", locks.conversation)}
        {action("Add to DNM", locks.conversation)}
        {action("Cancel")}
      </div>
    </div>
  );
}

/**
 * AI Insights for a call. Reading is open to both licenses — the summary, its
 * Copy, the chapters and playing from one. Ticking an action item marks work
 * done on the record, so like the outcome and notes it is Lite's, not
 * View-only's.
 */
function CallAiInsights({ call, locks }: { call: MobileRecent; locks: MobileAppLocks }) {
  const [copied, setCopied] = React.useState(false);
  const [allChapters, setAllChapters] = React.useState(false);
  const [playing, setPlaying] = React.useState<string | null>(null);
  const [done, setDone] = React.useState<Set<number>>(() => new Set());
  const edit = locks.logDetails;

  // Only a connected call has a conversation to read.
  if (!call.duration || (call.missed && !call.voicemail)) {
    return <EmptyList>No AI insights for this call — nothing was recorded.</EmptyList>;
  }

  const { summary, chapters, actionItems } = MOBILE_CALL_INSIGHTS;
  const copy = () => {
    void navigator.clipboard?.writeText(summary).catch(() => {});
    setCopied(true);
  };
  const chapterCard = (chapter: (typeof chapters)[number], wide: boolean) => (
    <button
      key={chapter.id}
      type="button"
      aria-pressed={playing === chapter.id}
      onClick={() => setPlaying((id) => (id === chapter.id ? null : chapter.id))}
      className={cn(
        "flex shrink-0 flex-col gap-2 rounded-md border border-line bg-white p-4 text-left outline-none focus-visible:ring-2 focus-visible:ring-brand/24",
        wide ? "w-full" : "w-[170px]",
        playing === chapter.id && "border-brand"
      )}
    >
      <span className="flex items-center gap-2 text-label-md text-brand">
        <span className="flex size-5 items-center justify-center rounded-full bg-brand text-white">
          <svg aria-hidden viewBox="0 0 7 8" className="h-2 w-[7px] fill-current">
            <path d="M0 0l7 4-7 4z" />
          </svg>
        </span>
        {chapter.range}
      </span>
      <span className="text-mobile-heading-3 text-foreground">{chapter.title}</span>
    </button>
  );

  return (
    <div className="flex flex-col">
      <div className="flex items-center justify-between px-4 pt-6 pb-3">
        <h4 className="text-mobile-heading-3 text-foreground">Call Summary</h4>
        <MobileInlineButton icon={copied ? "check" : "copy"} onClick={copy}>
          {copied ? "Copied" : "Copy"}
        </MobileInlineButton>
      </div>
      <p className="bg-white px-4 py-4 text-mobile-body-md text-foreground">{summary}</p>

      <div className="flex flex-col gap-3">
        <div className="flex items-center justify-between px-4 pt-6">
          <h4 className="text-mobile-heading-3 text-foreground">Smart Chapters</h4>
          <MobileInlineButton onClick={() => setAllChapters((v) => !v)}>
            {allChapters ? "Show less" : "View all"}
          </MobileInlineButton>
        </div>
        {allChapters ? (
          <div className="flex flex-col gap-2 px-4">{chapters.map((c) => chapterCard(c, true))}</div>
        ) : (
          <div className="flex gap-3 overflow-x-auto px-4">{chapters.map((c) => chapterCard(c, false))}</div>
        )}
      </div>

      <SectionTitle>Action Items</SectionTitle>
      <ul className="flex flex-col gap-3 bg-white px-4 py-4">
        {actionItems.map((item, index) => (
          <li key={item}>
            <Gate lock={edit} triggerClassName="flex w-full">
              {/* Label beside the box rather than through `label`, which never
                  shrinks — a long item would run off the screen, not wrap. */}
              <div tabIndex={edit ? 0 : undefined} className="flex w-full items-start gap-2 outline-none focus-visible:ring-2 focus-visible:ring-brand/24">
                <Checkbox
                  id={`action-item-${index}`}
                  className="mt-0.5"
                  disabled={Boolean(edit)}
                  checked={done.has(index)}
                  onCheckedChange={(checked) =>
                    setDone((prev) => {
                      const next = new Set(prev);
                      if (checked) next.add(index);
                      else next.delete(index);
                      return next;
                    })
                  }
                />
                <label
                  htmlFor={`action-item-${index}`}
                  className={cn(
                    "min-w-0 flex-1 text-mobile-body-md",
                    edit ? "text-disabled-fg" : "cursor-pointer text-foreground",
                    done.has(index) && "text-muted-foreground line-through"
                  )}
                >
                  {item}
                </label>
              </div>
            </Gate>
          </li>
        ))}
      </ul>
      <HomeBarSpace />
    </div>
  );
}

function RecentsScreen({ locks }: { locks: MobileAppLocks }) {
  const [tab, setTab] = React.useState(() => screenParam("calls") ?? "all");
  const [query, setQuery] = React.useState("");
  const [open, setOpen] = React.useState<MobileRecent | null>(
    () => MOBILE_RECENTS.find((call) => call.id === screenParam("call")) ?? null
  );
  if (open) return <CallDetail call={open} locks={locks} onBack={() => setOpen(null)} />;
  const q = query.trim();
  const calls = MOBILE_RECENTS.filter((call) => {
    if (tab === "missed" && !call.missed) return false;
    if (tab === "voicemails" && !call.voicemail) return false;
    return !q || call.number.includes(q);
  });
  return (
    <>
      <MobileAppBar
        title="Recents"
        trailing={
          <>
            {/* Opens the archived list — viewing call logs, which the sheet
                gives both licenses on mobile. Only archiving is web app only. */}
            <MobileIconButton icon="archive" aria-label="Archived calls" />
            <MobileIconButton icon="filter" aria-label="Filter" />
          </>
        }
      />
      <div className="flex shrink-0 px-4 pt-2 pb-3">
        <MobileSearchField placeholder="Search for contact name or number" value={query} onChange={setQuery} />
      </div>
      <MobileTabs
        value={tab}
        onChange={setTab}
        items={[
          { key: "all", label: "All" },
          { key: "missed", label: "Missed" },
          { key: "voicemails", label: "Voicemails" },
        ]}
      />
      <div className="min-h-0 flex-1 overflow-y-auto bg-secondary-bg">
        <ScopeBar label="Calls from" value="Last 7 days" />
        {calls.length ? (
          <ul>
            {calls.map((call) => (
              <RecentRow key={call.id} call={call} locks={locks} onOpen={() => setOpen(call)} />
            ))}
          </ul>
        ) : (
          <EmptyList>No calls match your search.</EmptyList>
        )}
      </div>
    </>
  );
}

/** A grey band under the tabs — "Calls from Last 7 days", "View: All". */
function ScopeBar({ label, value }: { label: string; value: string }) {
  return (
    <button
      type="button"
      className="flex w-full shrink-0 items-center gap-1 bg-secondary-bg px-4 py-2.5 text-left text-mobile-body-md text-disabled-fg outline-none focus-visible:bg-muted"
    >
      {label} <span className="text-mobile-heading-3 text-muted-foreground">{value}</span>
      <MobileIcon name="chevron-down" size={20} className="text-foreground" />
    </button>
  );
}

/* ── Contacts ───────────────────────────────────────────────────────────── */

function ContactRow({
  contact,
  locks,
  onOpen,
}: {
  contact: MobileContact;
  locks: MobileAppLocks;
  onOpen?: () => void;
}) {
  const body = (
    <>
      <MobileAvatar initials={contact.initials} />
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="truncate text-mobile-heading-3 text-foreground">{contact.name}</span>
        <span className="truncate text-paragraph-sm text-muted-foreground">
          {contact.number}
          {contact.company ? ` · ${contact.company}` : ""}
        </span>
      </span>
    </>
  );
  return (
    <li className="flex h-[73px] items-center border-b border-line bg-white pr-1">
      {/* Viewing a contact is reading, so the row opens it for both
          licenses. The SMS and call shortcuts sit beside it. */}
      {onOpen ? (
        <button
          type="button"
          onClick={onOpen}
          className="flex h-full min-w-0 flex-1 items-center gap-2 pl-4 text-left outline-none focus-visible:bg-surface-hover"
        >
          {body}
        </button>
      ) : (
        <div className="flex h-full min-w-0 flex-1 items-center gap-2 pl-4">{body}</div>
      )}
      <Gate lock={locks.sms}>
        <MobileIconButton icon="message" aria-label={`Message ${contact.name}`} />
      </Gate>
      <Gate lock={locks.call}>
        <MobileIconButton icon="phone" aria-label={`Call ${contact.name}`} />
      </Gate>
    </li>
  );
}

/** A centred text action at the foot of a contact — Add to DND. */
const DETAIL_ACTION =
  "flex h-[57px] w-full items-center justify-center border-b border-line bg-white px-4 text-label-md text-foreground outline-none transition-colors hover:bg-surface-hover focus-visible:bg-surface-hover data-[locked=true]:text-disabled-fg data-[locked=true]:hover:bg-white";

/**
 * A contact, opened from the list. Reading it is open to both licenses.
 * Send SMS and Call lock for both. Edit, Delete, Blacklist, DND and DNM are
 * Lite's and locked for View-only.
 */
function ContactDetail({
  contact,
  locks,
  onBack,
  onDelete,
}: {
  contact: MobileContact;
  locks: MobileAppLocks;
  onBack: () => void;
  onDelete: () => void;
}) {
  useFullScreen();
  const [blacklisted, setBlacklisted] = React.useState(Boolean(contact.blacklisted));
  const [dnd, setDnd] = React.useState(false);
  const [dnm, setDnm] = React.useState(false);
  const [tab, setTab] = React.useState("basic");
  const field = (label: string, value: string, actions?: React.ReactNode) => (
    <div className="flex items-center border-b border-line bg-white py-3 pr-1 pl-4">
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="text-mobile-body-md text-muted-foreground">{label}</span>
        <span className="truncate text-label-lg text-foreground">{value}</span>
      </div>
      {actions}
    </div>
  );
  const action = (label: string, onClick: () => void, lock?: Lock) => (
    <Gate key={label} lock={lock} triggerClassName="flex w-full">
      <button type="button" onClick={onClick} className={DETAIL_ACTION}>
        {label}
      </button>
    </Gate>
  );
  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-y-auto bg-secondary-bg">
      <MobileAppBar
        leading={<MobileIconButton icon="chevron-left" aria-label="Back to contacts" onClick={onBack} />}
        trailing={
          // Editing a saved contact is open to Lite; adding one is not.
          <Gate lock={locks.editContact}>
            <MobileIconButton icon="edit" aria-label="Edit" />
          </Gate>
        }
      />
      <div className="flex shrink-0 flex-col items-center border-b border-line bg-white pb-6">
        <MobileAvatar size="lg" initials={contact.initials} />
        <h3 className="pt-3 text-heading-xxl text-foreground">{contact.name}</h3>
        <span className="pt-1 text-mobile-body-md text-muted-foreground">{contact.number}</span>
        <div className="mt-6 w-full">
          <ContactActions locks={locks} />
        </div>
      </div>
      <MobileTabs
        fullWidth
        className="mt-6"
        value={tab}
        onChange={setTab}
        items={[
          { key: "basic", label: "Basic Details" },
          { key: "custom", label: "Custom Fields" },
        ]}
      />
      {tab === "basic" ? (
        <div className="shrink-0">
          {field(
            "Mobile",
            contact.number,
            <div className="-my-1 flex">
              <Gate lock={locks.sms}>
                <MobileIconButton icon="message" aria-label="Send SMS" />
              </Gate>
              <Gate lock={locks.call}>
                <MobileIconButton icon="phone" aria-label="Call" />
              </Gate>
            </div>
          )}
          {field("Company", contact.company ?? "—")}
          {field("Email", contact.email ?? "—")}
        </div>
      ) : (
        <div className="shrink-0 bg-white">
          <EmptyList>No custom fields on this contact.</EmptyList>
        </div>
      )}
      <div className="mt-6 shrink-0">
        {action(blacklisted ? "Remove from black list" : "Add to black list", () => setBlacklisted((v) => !v), locks.conversation)}
        {action(dnd ? "Remove from DND" : "Add to DND", () => setDnd((v) => !v), locks.conversation)}
        {action(dnm ? "Remove from DNM" : "Add to DNM", () => setDnm((v) => !v), locks.conversation)}
        {action("Delete contact", onDelete, locks.editContact)}
      </div>
      <HomeBarSpace />
    </div>
  );
}

function ContactsScreen({ locks }: { locks: MobileAppLocks }) {
  const [tab, setTab] = React.useState(() => screenParam("contacts") ?? "list");
  const [query, setQuery] = React.useState("");
  const [open, setOpen] = React.useState<MobileContact | null>(
    () => [...MOBILE_CONTACTS, ...MOBILE_TEAM].find((c) => c.id === screenParam("contact")) ?? null
  );
  const [deleted, setDeleted] = React.useState<Set<string>>(() => new Set());
  if (open)
    return (
      <ContactDetail
        contact={open}
        locks={locks}
        onBack={() => setOpen(null)}
        onDelete={() => {
          setDeleted((ids) => new Set(ids).add(open.id));
          setOpen(null);
        }}
      />
    );
  const q = query.trim().toLowerCase();
  const source = tab === "team" ? MOBILE_TEAM : MOBILE_CONTACTS.filter((c) => !deleted.has(c.id));
  const list = source.filter((c) => !q || c.name.toLowerCase().includes(q) || c.number.includes(q));
  return (
    <>
      <MobileAppBar
        title="Contacts"
        trailing={
          // Adding a contact is web app only, even for Lite.
          <Gate lock={locks.addContact}>
            <MobileIconButton icon="user-plus" aria-label="Add contact" />
          </Gate>
        }
      />
      <div className="flex shrink-0 px-4 pt-2 pb-3">
        <MobileSearchField placeholder="Search for contact" value={query} onChange={setQuery} />
      </div>
      <MobileTabs
        value={tab}
        onChange={setTab}
        items={[
          { key: "list", label: "Contact List" },
          { key: "team", label: "Team" },
          { key: "book", label: "Phone Book" },
        ]}
      />
      <div className="min-h-0 flex-1 overflow-y-auto bg-secondary-bg">
        {tab === "book" ? (
          <EmptyList>Allow access to your phone’s contacts to see them here.</EmptyList>
        ) : list.length ? (
          <ul>
            {list.map((contact) => (
              <ContactRow
                key={contact.id}
                contact={contact}
                locks={locks}
                onOpen={tab === "list" ? () => setOpen(contact) : undefined}
              />
            ))}
          </ul>
        ) : (
          <EmptyList>No contacts match your search.</EmptyList>
        )}
      </div>
    </>
  );
}

/* ── Dialer ─────────────────────────────────────────────────────────────── */

const KEYS: { digit: string; letters?: string }[] = [
  { digit: "1" },
  { digit: "2", letters: "ABC" },
  { digit: "3", letters: "DEF" },
  { digit: "4", letters: "GHI" },
  { digit: "5", letters: "JKL" },
  { digit: "6", letters: "MNO" },
  { digit: "7", letters: "PQRS" },
  { digit: "8", letters: "TUV" },
  { digit: "9", letters: "WXYZ" },
  { digit: "*" },
  { digit: "0", letters: "+" },
  { digit: "#" },
];

/**
 * The keypad, whole and locked: the number bar, the pad, every button under
 * it and Calling from each carry their own lock, so tapping any says why.
 */
function DialerScreen({ locks }: { locks: MobileAppLocks }) {
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="px-6 pt-5 pb-2">
        <Gate lock={locks.dialer} triggerClassName="flex w-full">
          <div
            tabIndex={0}
            aria-label="Phone number"
            className="flex h-[60px] w-full items-center gap-2 rounded-md bg-secondary-bg pr-1.5 pl-3 text-heading-xxl text-foreground outline-none focus-visible:ring-2 focus-visible:ring-brand/24 data-[locked=true]:text-disabled-fg"
          >
            <span className="flex h-8 items-center gap-1 rounded-sm bg-white px-1.5 text-foreground">
              <img src={usFlag} alt="" className="size-5 rounded-full object-cover" />
              <MobileIcon name="chevron-down" size={16} />
            </span>
            +1
            <span className="flex-1" />
            <span className="flex size-12 items-center justify-center">
              <MobileIcon name="contacts" size={24} />
            </span>
          </div>
        </Gate>
      </div>
      <p className="px-6 text-paragraph-sm text-disabled-fg">It’s 02:05 PM there</p>
      <div className="flex min-h-0 flex-1 flex-col items-center justify-end gap-6 pb-6">
        <div className="flex flex-col gap-4">
          <Gate lock={locks.dialer}>
            <div
              tabIndex={0}
              aria-label="Keypad"
              className="grid grid-cols-3 gap-x-6 gap-y-4 rounded-md outline-none focus-visible:ring-2 focus-visible:ring-brand/24"
            >
              {KEYS.map((key) => (
                <span
                  key={key.digit}
                  className="flex size-[76px] flex-col items-center justify-center rounded-full bg-muted"
                >
                  <span className="text-heading-xxl text-foreground">{key.digit}</span>
                  {key.letters ? <span className="text-label-sm text-disabled-fg">{key.letters}</span> : null}
                </span>
              ))}
            </div>
          </Gate>
          <div className="grid grid-cols-3 items-center justify-items-center gap-x-6">
            <Gate lock={locks.dialer}>
              <button
                type="button"
                aria-label="Message this number"
                className="flex size-12 items-center justify-center rounded-full bg-muted text-foreground outline-none focus-visible:ring-2 focus-visible:ring-brand/24 data-[locked=true]:text-disabled-fg"
              >
                <MobileIcon name="message-circle" size={24} />
              </button>
            </Gate>
            <Gate lock={locks.dialer}>
              <button
                type="button"
                aria-label="Call"
                className="flex size-[76px] items-center justify-center rounded-full bg-brand text-white outline-none transition-colors hover:bg-brand-hover focus-visible:ring-4 focus-visible:ring-brand/24 data-[locked=true]:bg-disabled-bg data-[locked=true]:text-disabled-fg"
              >
                <MobileIcon name="phone" size={24} />
              </button>
            </Gate>
            <Gate lock={locks.dialer}>
              {/* Stays dark when locked: it's a key on the pad, like the digits. */}
              <MobileIconButton icon="backspace" aria-label="Delete digit" className="data-[locked=true]:text-foreground" />
            </Gate>
          </div>
        </div>
        <Gate lock={locks.dialer}>
          <button
            type="button"
            className="flex h-[38px] items-center gap-2 rounded-sm border border-line bg-white px-2 text-label-sm text-muted-foreground outline-none focus-visible:ring-2 focus-visible:ring-brand/24"
          >
            Calling from:
            <img src={usFlag} alt="" className="size-5 rounded-full object-cover" />
            <span className="text-foreground">{MOBILE_INBOX.name}</span>
            <MobileIcon name="chevron-down" size={16} className="text-foreground" />
          </button>
        </Gate>
      </div>
    </div>
  );
}

/* ── SMS ────────────────────────────────────────────────────────────────── */

const TAG_TONE: Record<MobileTagTone, string> = {
  dark: "bg-foreground text-white",
  blue: "bg-brand text-white",
  orange: "bg-warning text-white",
  soft: "bg-avatar-indigo-bg text-brand",
};

/** Both ticks either way; delivered ones go dark. */
function Ticks({ delivered }: { delivered: boolean }) {
  return (
    <MobileIcon name="checks" size={16} className={cn("shrink-0", delivered ? "text-foreground" : "text-disabled-fg")} />
  );
}

function ThreadList({ locks, onOpen }: { locks: MobileAppLocks; onOpen: (thread: MobileThread) => void }) {
  const [channel, setChannel] = React.useState(() => screenParam("channel") ?? "sms");
  const [query, setQuery] = React.useState("");
  const q = query.trim();
  const threads = channel === "sms" ? MOBILE_THREADS.filter((t) => !q || t.number.includes(q)) : [];
  return (
    <>
      <div className="flex h-16 shrink-0 items-center gap-3 pr-1 pl-4">
        <img src={usFlag} alt="" className="size-8 rounded-full object-cover" />
        {/* Switching inbox is reading, so it stays open to both. */}
        <button type="button" className="flex min-w-0 flex-1 flex-col items-start text-left outline-none">
          <span className="flex items-center gap-1 text-mobile-heading-3 text-foreground">
            {MOBILE_INBOX.name}
            <MobileIcon name="chevron-down" size={16} />
            <span className="ml-1 size-2 rounded-full bg-brand" />
          </span>
          <span className="text-paragraph-sm text-muted-foreground">{MOBILE_INBOX.number}</span>
        </button>
        <Gate lock={locks.newMessage}>
          <MobileIconButton icon="plus" aria-label="New message" className="text-brand" />
        </Gate>
      </div>
      <MobileTabs
        value={channel}
        onChange={setChannel}
        items={[
          { key: "sms", label: <><MobileIcon name="message-2" size={16} />SMS <Count n={77} /></> },
          { key: "whatsapp", label: <><MobileIcon name="brand-whatsapp" size={16} className="text-success" />WhatsApp <Count n={4} /></> },
          { key: "group", label: <><MobileIcon name="users-group" size={16} className="text-warning" />Group SMS <Count n={1} /></> },
        ]}
      />
      <ScopeBar label="View:" value="All Conversations" />
      <div className="flex shrink-0 items-center py-2 pr-1 pl-4">
        <MobileSearchField placeholder="Search" value={query} onChange={setQuery} />
        <MobileIconButton icon="filter" aria-label="Filter" />
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto">
        {threads.length ? (
          <ul className="flex flex-col">
            {threads.map((thread) => (
              <li key={thread.id}>
                <button
                  type="button"
                  onClick={() => onOpen(thread)}
                  className="flex w-full items-start gap-2 border-b border-line px-4 py-3 text-left outline-none focus-visible:bg-surface-hover"
                >
                  <MobileAvatar />
                  <span className="flex min-w-0 flex-1 flex-col gap-1">
                    <span className="flex items-center justify-between gap-2">
                      <span className="truncate text-mobile-heading-3 text-foreground">{thread.number}</span>
                      <span className="shrink-0 text-paragraph-sm text-muted-foreground">{thread.date}</span>
                    </span>
                    <span className="flex items-center justify-between gap-2">
                      <span className="truncate text-mobile-body-md text-muted-foreground">{thread.preview}</span>
                      <Ticks delivered={thread.delivered} />
                    </span>
                    {thread.tags.length ? (
                      <span className="flex flex-wrap gap-1.5 pt-1">
                        {thread.tags.map((tag) => (
                          <span key={tag.label} className={cn("rounded-sm px-1.5 py-0.5 text-label-sm", TAG_TONE[tag.tone])}>
                            {tag.label}
                          </span>
                        ))}
                        {thread.moreTags ? (
                          <span className="rounded-sm bg-secondary-bg px-1.5 py-0.5 text-label-sm text-muted-foreground">
                            +{thread.moreTags}
                          </span>
                        ) : null}
                      </span>
                    ) : null}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <EmptyList>{channel === "sms" ? "No conversations match your search." : "No conversations here yet."}</EmptyList>
        )}
      </div>
    </>
  );
}

function Count({ n }: { n: number }) {
  return <span className="rounded-full bg-brand-subtle px-1.5 text-label-sm text-brand">{n}</span>;
}

/** Bottom sheet exit takes a step less than its enter (§4 pairing rule). */
const SHEET_EXIT_MS = DURATION.moderate;

/**
 * Production's "More Options" sheet. For Lite everything the sheet holds is a
 * mobile conversation action the license keeps — except Add to Contacts,
 * which is web app only and stays in the list, locked.
 */
function MoreOptionsSheet({
  open,
  locks,
  onClose,
}: {
  open: boolean;
  locks: MobileAppLocks;
  onClose: () => void;
}) {
  const { mounted, state } = usePresence(open, SHEET_EXIT_MS);
  if (!mounted) return null;
  const row =
    "flex h-14 w-full items-center gap-4 border-b border-line px-5 text-left text-paragraph-lg text-foreground outline-none transition-colors hover:bg-secondary-bg focus-visible:bg-secondary-bg data-[locked=true]:text-disabled-fg data-[locked=true]:hover:bg-white";
  return (
    <div className="absolute inset-0 z-20 flex flex-col justify-end">
      <button
        type="button"
        aria-label="Close options"
        onClick={onClose}
        data-state={state}
        className="absolute inset-0 bg-foreground/24 transition-opacity data-[state=closed]:opacity-0 data-[state=closed]:duration-moderate data-[state=open]:opacity-100 data-[state=open]:duration-slow"
      />
      <div
        role="dialog"
        aria-label="More options"
        data-state={state}
        className="relative rounded-t-[32px] bg-white pb-10 shadow-600 transition-[translate,opacity] data-[state=closed]:translate-y-full data-[state=closed]:duration-moderate data-[state=closed]:ease-exit data-[state=open]:translate-y-0 data-[state=open]:duration-slow data-[state=open]:ease-entrance motion-reduce:translate-y-0 motion-reduce:data-[state=closed]:opacity-0"
      >
        <div className="relative flex h-16 items-center justify-center border-b border-line">
          <MobileIconButton icon="close" aria-label="Close" onClick={onClose} className="absolute left-1" />
          <h3 className="text-heading-xl text-foreground">More Options</h3>
        </div>
        <div className="flex gap-3 px-4 py-4">
          <MobileButton variant="blue-secondary" icon="archive" onClick={onClose} className="flex-1">
            Archive
          </MobileButton>
          <MobileButton variant="blue-secondary" icon="circle-check" onClick={onClose} className="flex-1">
            Close
          </MobileButton>
        </div>
        <Gate lock={locks.addContact} triggerClassName="flex w-full">
          <button type="button" className={row}>
            <MobileIcon name="user-plus" size={20} />
            Add to Contacts
          </button>
        </Gate>
        <button type="button" onClick={onClose} className={row}>
          <MobileIcon name="message-2" size={20} />
          Mark as Unread
        </button>
        <button type="button" onClick={onClose} className={row}>
          <MobileIcon name="messages" size={20} />
          Add to DNM
        </button>
        <button type="button" onClick={onClose} className={row}>
          <MobileIcon name="user-x" size={20} />
          Add to Blacklist
        </button>
      </div>
    </div>
  );
}

/** Add Tag and the assignee. Locked, the words mute and the icons stay, as in Figma. */
const TAG_BAR_BUTTON =
  "group/bar flex min-w-0 items-center gap-2 text-paragraph-lg text-foreground outline-none focus-visible:ring-2 focus-visible:ring-brand/24";

function ThreadView({
  thread,
  locks,
  onBack,
}: {
  thread: MobileThread;
  locks: MobileAppLocks;
  onBack: () => void;
}) {
  useFullScreen();
  const [optionsOpen, setOptionsOpen] = React.useState(() => screenParam("sheet") === "options");
  // And forget it, so switching back to Lite doesn't pop the sheet up again.
  React.useEffect(() => {
    if (locks.conversation) setOptionsOpen(false);
  }, [locks.conversation]);
  const more = (
    <MobileIconButton icon="dots-vertical" aria-label="More options" onClick={() => setOptionsOpen(true)} />
  );
  const tool = (icon: "plus" | "paperclip" | "microphone" | "send", label: string) => (
    <Gate lock={locks.composer}>
      <MobileIconButton icon={icon} aria-label={label} />
    </Gate>
  );
  return (
    <>
      <MobileAppBar
        className="border-b border-line"
        leading={<MobileIconButton icon="chevron-left" aria-label="Back to messages" onClick={onBack} />}
        trailing={
          <>
            <Gate lock={locks.call}>
              <MobileIconButton icon="phone" aria-label={`Call ${thread.number}`} />
            </Gate>
            {/* View-only can't act on a conversation, so the trigger locks rather
                than opening a sheet of nothing but locked rows. */}
            {locks.conversation ? <Gate lock={NO_ACTIONS_LOCK}>{more}</Gate> : more}
          </>
        }
      >
        <span className="truncate text-label-lg text-foreground">{thread.number}</span>
      </MobileAppBar>
      <div className="flex h-[49px] shrink-0 items-center justify-between gap-4 border-b border-line bg-secondary-bg px-4">
        <Gate lock={locks.conversation}>
          <button type="button" className={TAG_BAR_BUTTON}>
            <MobileIcon name="tag" size={20} />
            <span className="group-data-[locked=true]/bar:text-disabled-fg">Add Tag</span>
          </button>
        </Gate>
        <Gate lock={locks.conversation}>
          <button type="button" className={TAG_BAR_BUTTON}>
            <MobileAvatar size="xs" tone="agent" initials="JS" />
            <span className="group-data-[locked=true]/bar:text-disabled-fg">{thread.assignee}</span>
            <MobileIcon name="chevron-down" size={16} />
          </button>
        </Gate>
      </div>

      {/* Reading the thread is open to both licenses. */}
      <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-4 py-5">
        <span className="self-center rounded-sm bg-muted px-2 py-1 text-paragraph-sm text-muted-foreground">
          {thread.date}
        </span>
        {thread.messages.map((message) => (
          <React.Fragment key={message.id}>
            <div className="flex items-end gap-2 self-end">
              <div className="flex flex-col gap-1 rounded-md rounded-br-none bg-mobile-agent-bg px-3 py-2">
                <p className="text-paragraph-lg text-foreground">{message.text}</p>
                <span className="flex items-center gap-2 text-paragraph-sm text-muted-foreground">
                  {message.time}
                  <Ticks delivered={message.delivered} />
                </span>
              </div>
              <MobileAvatar size="xs" tone="agent" initials="JS" />
            </div>
            {thread.event?.afterId === message.id ? (
              <span className="flex items-center gap-2 self-center rounded-sm border border-line px-2 py-1 text-paragraph-sm text-muted-foreground">
                <MobileIcon name="user" size={16} className="text-foreground" />
                {thread.event.text}
              </span>
            ) : null}
          </React.Fragment>
        ))}
      </div>

      {/* Writing and every composer tool are one capability, locked for both. */}
      <div className="flex shrink-0 flex-col gap-2 border-t border-line bg-white px-4 pt-3 pb-10">
        <span className="flex items-center gap-2 text-paragraph-sm text-muted-foreground">
          via <img src={usFlag} alt="" className="size-5 rounded-full object-cover" />
          <span className="text-foreground">{MOBILE_INBOX.name}</span>
        </span>
        <Gate lock={locks.composer} triggerClassName="flex w-full">
          <div tabIndex={0} aria-label="Message" className="w-full text-paragraph-lg text-disabled-fg outline-none focus-visible:ring-2 focus-visible:ring-brand/24">
            Type a message
          </div>
        </Gate>
        <div className="flex items-center justify-between">
          <div className="flex items-center">
            {tool("plus", "More tools")}
            {tool("paperclip", "Attach")}
            {tool("microphone", "Voice note")}
          </div>
          {tool("send", "Send")}
        </div>
      </div>
      {/* Gated on the lock as well as the tap: switching to View-only with the
          sheet up must take it away, not leave its actions live. */}
      <MoreOptionsSheet
        open={optionsOpen && !locks.conversation}
        locks={locks}
        onClose={() => setOptionsOpen(false)}
      />
    </>
  );
}

function SmsScreen({ locks }: { locks: MobileAppLocks }) {
  const [open, setOpen] = React.useState<MobileThread | null>(
    () => MOBILE_THREADS.find((t) => t.id === screenParam("thread")) ?? null
  );
  return open ? (
    <ThreadView thread={open} locks={locks} onBack={() => setOpen(null)} />
  ) : (
    <ThreadList locks={locks} onOpen={setOpen} />
  );
}

/* ── Shell ──────────────────────────────────────────────────────────────── */

/**
 * "You" has nothing the license changes, so it is drawn but doesn't open.
 */
const NAV_ITEMS: MobileNavItem[] = [
  { id: "contacts", label: "Contacts", icon: "contacts" },
  { id: "recents", label: "Recents", icon: "clock" },
  { id: "dialer", label: "Dialer", icon: "dialpad" },
  { id: "sms", label: "SMS", icon: "message-circle", badge: "99+" },
  { id: "you", label: "You", icon: "user", inert: true },
];

/** A reload returns to the launcher; there is no window chrome to close. */
export function MobileAppPrototype({ license }: { license: License }) {
  const [tab, setTab] = React.useState<MobileTab>(() => {
    const linked = screenParam("tab");
    return linked === "contacts" || linked === "dialer" || linked === "sms" ? linked : "recents";
  });
  const [fullScreen, setFullScreen] = React.useState(false);
  const locks = mobileAppLocks(license);
  // One toast at a time. Each tap bumps the key, so a repeat tap replays the
  // entrance and restarts the dwell rather than being swallowed silently.
  // Closing only flips `open`, so Toast keeps the lock mounted long enough
  // to play its exit.
  const [lockToast, setLockToast] = React.useState<{ lock: Lock; key: number; open: boolean } | null>(
    null
  );
  const showLock = React.useCallback(
    (lock: Lock) => setLockToast((current) => ({ lock, key: (current?.key ?? 0) + 1, open: true })),
    []
  );
  const closeLockToast = React.useCallback(
    () => setLockToast((current) => (current ? { ...current, open: false } : null)),
    []
  );
  return (
    // Bottom room for the license switch, which starts bottom-centre here.
    <div className="flex h-screen items-center justify-center overflow-hidden bg-secondary-bg px-6 pt-6 pb-16">
      {/* 387×824 with the bezel, so the screen inside it is Figma's 375×812. */}
      <div
        data-figma-ds="mobile"
        className="relative flex h-[824px] max-h-full w-[387px] shrink-0 flex-col overflow-hidden rounded-[50px] border-[6px] border-foreground bg-white shadow-600"
      >
        <MobileStatusBar />
        <LockToastContext.Provider value={showLock}>
          <FullScreenContext.Provider value={setFullScreen}>
            <div className="flex min-h-0 flex-1 flex-col">
              {tab === "recents" && <RecentsScreen locks={locks} />}
              {tab === "contacts" && <ContactsScreen locks={locks} />}
              {tab === "dialer" && <DialerScreen locks={locks} />}
              {tab === "sms" && <SmsScreen locks={locks} />}
            </div>
          </FullScreenContext.Provider>
        </LockToastContext.Provider>
        {fullScreen ? null : (
          <MobileBottomNav items={NAV_ITEMS} value={tab} onChange={(id) => setTab(id as MobileTab)} />
        )}
        <MobileHomeIndicator />
        {lockToast ? (
          <MobileToast
            key={lockToast.key}
            open={lockToast.open}
            onClose={closeLockToast}
            // In an embedded frame the toast is the state being shown, so it stays.
            persistent={IS_EMBEDDED}
            title={lockToast.lock.reason ?? LICENSE_LOCK_REASON}
          >
            {lockToast.lock.hint === undefined ? LICENSE_LOCK_HINT : lockToast.lock.hint}
          </MobileToast>
        ) : null}
      </div>
    </div>
  );
}
