import * as React from "react";
import {
  Canvas,
  type CanvasFrame,
  type CanvasFrameStatus,
  type CanvasSection,
} from "@/components/Canvas";
import { screenHref } from "@/lib/screenState";

/**
 * The non-calling licenses prototype as a board: what devs build, and the
 * existing screens around it only where a flow needs them to read.
 *
 * Every frame is tagged New (doesn't exist yet), Changed (exists; this
 * project alters it) or Existing (untouched; on the board for flow context
 * only — the Canvas dims it and can hide it). States of an existing screen
 * that the project didn't touch — the invite step's errors, the CSV preview
 * — are not on the board at all: the prototype rebuilt them so the demo
 * could click through, not because they need building.
 *
 * Each flow is a numbered row; the "new states" row under it holds the other
 * states of the steps that changed. Every frame says what triggers it and
 * carries the dev notes Figma annotations would.
 *
 * Frames are deep links (screenState.ts). `locked=<label>` opens what a
 * locked control says on tap: the tooltip on the web, the toast on mobile.
 */

const WEB = { width: 1440, height: 900 };
const DESKTOP = { width: 1280, height: 800 };
// The phone shell plus the room the prototype keeps around it.
const PHONE = { width: 440, height: 912 };

/** Same path and query as this page, so frames load this very build. */
const base = () => window.location.pathname + window.location.search;

type FrameSpec = {
  title: string;
  status: CanvasFrameStatus;
  /** What the user does to get here. Shown under the title. */
  trigger?: string;
  notes?: string[];
};

function frame(
  view: string,
  params: Record<string, string> | undefined,
  size: { width: number; height: number },
  { title, status, trigger, notes }: FrameSpec,
): CanvasFrame {
  const hash = screenHref(view, params);
  return {
    id: hash,
    title,
    status,
    description: trigger ? `Trigger: ${trigger}` : undefined,
    notes,
    src: base() + hash,
    ...size,
  };
}

const admin = (params: Record<string, string> | undefined, spec: FrameSpec) =>
  frame("license-admin", params, WEB, spec);
const ADD = { page: "team-members", flow: "add" };

const LOCK_TOOLTIP =
  'Every locked control stays visible, muted and aria-disabled; hover, focus or click shows "Not available with your license / Contact your admin for access."';
const LOCK_TOAST =
  "Mobile has no hover: tapping a locked control shows an error toast under the status bar instead. A repeat tap replays it; it dismisses on its own.";

/* ── 01 · Add members ───────────────────────────────────────────────────── */

const addHappyPath: CanvasSection = {
  id: "add-member",
  title: "01 · Admin adds a Lite member",
  description:
    "The License Type step is new: the license is picked before any role. Invite and Assign numbers are the existing steps, shown so the flow reads end to end.",
  frames: [
    admin(
      { page: "team-members" },
      {
        title: "Team members",
        status: "changed",
        trigger: "Teams › Team Members",
        notes: [
          "New: License Type column, and License Type as the first filter.",
          'New: Lite and View-only show "N licenses left": seats in the contract minus seats assigned.',
        ],
      },
    ),
    admin(
      { ...ADD, invites: "2" },
      {
        title: "Invite members",
        status: "existing",
        trigger: "Add Member",
        notes: [
          'Only the stepper changes: step 2 is now "License Type & Role".',
        ],
      },
    ),
    admin(
      { ...ADD, step: "access", license: "lite" },
      {
        title: "License type · Lite",
        status: "new",
        trigger: "Next, then pick Lite",
        notes: [
          "License cards come first; nothing is preselected — the license is a decision, not a default to click past.",
          "Lite and View-only carry fixed access, so they get a pointer to the contract / CSM instead of a role list.",
        ],
      },
    ),
    admin(
      { ...ADD, step: "numbers", license: "lite" },
      { title: "Assign phone numbers", status: "existing", trigger: "Next" },
    ),
    admin(
      { page: "team-members", invited: "2" },
      {
        title: "Members invited",
        status: "changed",
        trigger: "Add Members",
        notes: [
          "Lite and View-only skip the charges notice Standard shows: their seats are already paid for by contract.",
        ],
      },
    ),
  ],
};

const addNewStates: CanvasSection = {
  id: "add-new-states",
  parent: "add-member",
  title: "01a · New states in this flow",
  description:
    "A license card disables when it has fewer seats left than people being invited. Its tooltip says why and points to the CSM; the other cards stay pickable.",
  layout: "set",
  frames: [
    admin(
      { ...ADD, step: "access" },
      {
        title: "License type · nothing picked",
        status: "new",
        trigger: "Next from Invite",
        notes: ["Next is disabled until a license is picked."],
      },
    ),
    admin(
      { ...ADD, step: "access", license: "view-only" },
      {
        title: "License type · View-only",
        status: "new",
        trigger: "Picking View-only",
      },
    ),
    admin(
      { ...ADD, step: "access", license: "standard" },
      {
        title: "License type · Standard",
        status: "changed",
        trigger: "Picking Standard",
        notes: [
          "The role list below is the existing one; it now only appears for Standard.",
        ],
      },
    ),
    admin(
      { ...ADD, step: "access", invites: "3", tip: "view-only" },
      {
        title: "Not enough View-only licenses",
        status: "new",
        trigger:
          "Hovering View-only when inviting more people than it has seats (3 invites, 2 left)",
        notes: [
          'Tooltip: "Only N View-only licenses available for M invites. Contact your CSM…"',
          "The card can't be selected. Lite, with enough seats, still can.",
        ],
      },
    ),
    admin(
      { ...ADD, step: "access", invites: "4", tip: "lite" },
      {
        title: "Not enough Lite or View-only",
        status: "new",
        trigger:
          "Hovering Lite with 4 invites: more than either license has left",
        notes: ["Both fixed licenses disable; only Standard can be picked."],
      },
    ),
    admin(
      { ...ADD, step: "access", invites: "1", full: "lite", tip: "lite" },
      {
        title: "All Lite licenses in use",
        status: "new",
        trigger: "Hovering Lite when no Lite seats are left",
        notes: [
          'Tooltip changes: "All Lite licenses are in use. To add more, contact your CSM…"',
          'The seat tag reads "0 licenses left".',
        ],
      },
    ),
    admin(
      { ...ADD, step: "numbers", license: "view-only" },
      {
        title: "Assign numbers · View-only",
        status: "changed",
        trigger: "Next with View-only picked",
        notes: [
          "View-only can't dial or text, so it can't own a number: the step drops to a number picker.",
        ],
      },
    ),
  ],
};

/* ── 02–03 · Edit and billing ───────────────────────────────────────────── */

const editMember: CanvasSection = {
  id: "edit-member",
  title: "02 · Admin views a member's license",
  frames: [
    admin(
      { page: "team-members", edit: "g2", section: "access" },
      {
        title: "Edit member · Lite",
        status: "changed",
        trigger: "Edit on a Lite member, then License Type & Role",
        notes: [
          "The current license shows selected; the others are disabled.",
          "Changing a license changes the contract, so the note points to the CSM.",
        ],
      },
    ),
    admin(
      { page: "team-members", edit: "g4", section: "access" },
      {
        title: "Edit member · View-only",
        status: "changed",
        trigger: "Edit on a View-only member, then License Type & Role",
      },
    ),
  ],
};

const billing: CanvasSection = {
  id: "billing",
  title: "03 · Admin checks what licenses cost",
  frames: [
    admin(
      { page: "billing" },
      {
        title: "Billing",
        status: "changed",
        trigger: "Profile menu › Billing",
        notes: [
          "New: Lite and View-only seat counts, and a Custom Contract tag on Plan details — seats are set by contract.",
        ],
      },
    ),
    admin(
      { page: "billing", breakdown: "1" },
      {
        title: "Plan details",
        status: "changed",
        trigger: "A charge under Plan details",
        notes: [
          "Team members tab lists each member with their license and monthly charge.",
        ],
      },
    ),
  ],
};

/* ── 04–05 · Member's web app ───────────────────────────────────────────── */

type LockedPage = {
  page?: string;
  title: string;
  locked: string;
  note: string;
};

const lockedSet = (
  license: "lite" | "view-only",
  title: string,
  description: string,
  pages: LockedPage[],
): CanvasSection => ({
  id: `web-${license}`,
  title,
  description,
  layout: "set",
  frames: pages.map(({ page, title: pageTitle, locked, note }) =>
    frame(license, page ? { page, locked } : { locked }, WEB, {
      title: pageTitle,
      // The page exists; the locks on it are what's new.
      status: "changed",
      trigger: `Hovering or clicking "${locked}"`,
      notes: [note],
    }),
  ),
});

const DIALER: LockedPage = {
  title: "Header dialer",
  locked: "Dialer",
  note: "Neither license calls: the header Dialer is locked on every page.",
};

const webLite = lockedSet(
  "lite",
  "04 · Web app · Lite member",
  `Only the pages where Lite loses an action, each with its lock open. ${LOCK_TOOLTIP}`,
  [
    DIALER,
    {
      page: "inbox",
      title: "SMS inbox",
      locked: "New message",
      note: "New message and the reply composer (send, schedule) are locked.",
    },
    {
      page: "contacts",
      title: "Contacts",
      locked: "Call Olivia",
      note: "Row call and SMS are locked. Lite can still add, edit and import.",
    },
    {
      page: "workflows",
      title: "Workflows",
      locked: "Create Workflow",
      note: "Creating and editing Voice workflows is locked; Lite can still delete them and manage Sales Dialer ones.",
    },
    {
      page: "bulk-sms",
      title: "Bulk SMS",
      locked: "Create Campaign",
      note: "Neither license sends campaigns: create, edit, duplicate, follow-ups, delete and payment are locked.",
    },
    {
      page: "campaigns",
      title: "Sales Dialer · campaigns",
      locked: "Start dialing",
      note: "Create, dial, edit, duplicate, assign agents and archive are locked. Lite keeps Review Fixes.",
    },
  ],
);

const webViewOnly = lockedSet(
  "view-only",
  "05 · Web app · View-only member",
  `Read access: every page opens, only the verbs inside are locked. ${LOCK_TOOLTIP}`,
  [
    DIALER,
    {
      page: "team-members",
      title: "Team members",
      locked: "Add Member",
      note: "Add, duplicate and edit are locked.",
    },
    {
      page: "roles-permissions",
      title: "Roles & permissions",
      locked: "Create Role",
      note: "Create, assign, edit, duplicate and delete are locked.",
    },
    {
      page: "inbox",
      title: "SMS inbox",
      locked: "Assign",
      note: "Sending, assign, close, the ⋮ menu and Buy More are locked.",
    },
    {
      page: "contacts",
      title: "Contacts",
      locked: "Add Contact",
      note: "Call, SMS, add, edit, import and integration changes are locked. Export stays open.",
    },
    {
      page: "call-logs",
      title: "Call logs",
      locked: "Archive call",
      note: "Archive and delete transcript are locked; playback and export stay open.",
    },
    {
      page: "phone-numbers",
      title: "Phone numbers",
      locked: "Add Number",
      note: "Add, port, edit, duplicate and delete are locked; list, search and export stay open.",
    },
    {
      page: "live-monitoring",
      title: "Live monitoring",
      locked: "Monitor Call",
      note: "Listen, whisper and barge are all locked.",
    },
    {
      page: "workflows",
      title: "Workflows",
      locked: "Create Workflow",
      note: "Every workflow change is locked. The Edit pencil stays open: it's the only way to view one.",
    },
    {
      page: "bulk-sms",
      title: "Bulk SMS",
      locked: "Create Campaign",
      note: "Campaigns and SMS settings are locked; lists and analytics stay open.",
    },
    {
      page: "integrations",
      title: "Integrations",
      locked: "Configure",
      note: "Connect, manage and sync settings are locked.",
    },
    {
      page: "campaigns",
      title: "Sales Dialer · campaigns",
      locked: "Create Campaign",
      note: "Everything but reading and export is locked, Review Fixes included.",
    },
    {
      page: "ai-agents",
      title: "AI Voice Agent · agents",
      locked: "Create Agent",
      note: "Create, edit, status, test and buy minutes are locked. Testing counts as acting: it spends minutes.",
    },
    {
      page: "ai-knowledge-base",
      title: "AI Voice Agent · knowledge base",
      locked: "Create Knowledge Base",
      note: "Create, assign, retrain and edit are locked.",
    },
  ],
);

/* ── 06, 09 · Sign-in blocks ────────────────────────────────────────────── */

const signIn = (
  id: string,
  title: string,
  view: string,
  size: { width: number; height: number },
  surface: string,
): CanvasSection => ({
  id,
  title,
  description:
    "Lite and View-only can't use this app. The sign-in screen is unchanged; the block that answers a successful sign-in is new.",
  frames: [
    frame(view, { state: "filled" }, size, {
      title: "Sign in",
      status: "existing",
      trigger: "Entering email and password",
    }),
    frame(view, { state: "blocked" }, size, {
      title: "Blocked",
      status: "new",
      trigger:
        "Sign in with valid credentials, or Google / Microsoft SSO, on a Lite or View-only account",
      notes: [
        "Shows only after the credentials check passes. The prototype has no check, so any input (even empty) gets here.",
        "Wrong credentials: not designed in the prototype; keep the app's existing error.",
        `Shown as ${surface}. Closing it clears the form and puts the caret back in email.`,
      ],
    }),
  ],
});

/* ── 07–08 · JustCall mobile app ────────────────────────────────────────── */

const mobile = (
  view: string,
  params: Record<string, string> | undefined,
  spec: FrameSpec,
) => frame(view, params, PHONE, spec);

const mobileLite: CanvasSection = {
  id: "mobile-lite",
  title: "07 · JustCall mobile app · Lite",
  description: `The screens exist; what's new is which controls lock and the toast they show. Lite reads everything, edits the call record and contacts, can't call or text. ${LOCK_TOAST}`,
  frames: [
    mobile("mobile-lite", undefined, {
      title: "Recents",
      status: "changed",
      trigger: "Opening the app",
      notes: ["Call buttons are muted."],
    }),
    mobile(
      "mobile-lite",
      { locked: "Call 1712" },
      { title: "Call locked", status: "new", trigger: "Tapping a call button" },
    ),
    mobile(
      "mobile-lite",
      { call: "r1" },
      {
        title: "Call details",
        status: "changed",
        trigger: "Tapping a call",
        notes: [
          "Send SMS, Call, Add contact and View call transcript are muted.",
          "Outcome, rating, notes and assignee stay editable for Lite — unchanged.",
        ],
      },
    ),
    mobile(
      "mobile-lite",
      { call: "r1", locked: "View call transcript" },
      {
        title: "Transcript locked",
        status: "new",
        trigger: "View call transcript",
        notes: ["Transcripts are web app only for both licenses."],
      },
    ),
    mobile(
      "mobile-lite",
      { tab: "contacts", locked: "Add contact" },
      {
        title: "Add contact locked",
        status: "new",
        trigger: "Add contact icon on Contacts",
        notes: [
          "Adding a contact is web app only, even for Lite. Editing stays open.",
        ],
      },
    ),
    mobile(
      "mobile-lite",
      { tab: "dialer", locked: "Call" },
      { title: "Dialer locked", status: "new", trigger: "Call on the keypad" },
    ),
    mobile(
      "mobile-lite",
      { tab: "sms", thread: "s2", locked: "Send" },
      {
        title: "Composer locked",
        status: "new",
        trigger: "Send or a composer tool",
        notes: [
          "The conversation's ⋮ actions (assign, close, tags…) stay open for Lite — unchanged.",
        ],
      },
    ),
  ],
};

const mobileViewOnly: CanvasSection = {
  id: "mobile-view-only",
  title: "08 · JustCall mobile app · View-only",
  description: `Read only: everything Lite has locked, plus editing. ${LOCK_TOAST}`,
  frames: [
    mobile(
      "mobile-view-only",
      { call: "r1" },
      {
        title: "Call details",
        status: "changed",
        trigger: "Tapping a call",
        notes: [
          "Also muted for View-only: outcome, rating, notes, assignee and the ⋮ actions.",
        ],
      },
    ),
    mobile(
      "mobile-view-only",
      { call: "r1", locked: "Select call outcome" },
      {
        title: "Call outcome locked",
        status: "new",
        trigger: "Call outcome row",
      },
    ),
    mobile(
      "mobile-view-only",
      { tab: "contacts", contact: "c5", locked: "Edit" },
      {
        title: "Contact edit locked",
        status: "new",
        trigger: "Edit on a contact",
      },
    ),
    mobile(
      "mobile-view-only",
      { tab: "sms", thread: "s2", locked: "More options" },
      {
        title: "Conversation actions locked",
        status: "new",
        trigger: "⋮ in a conversation",
        notes: ["View-only reads threads only."],
      },
    ),
  ],
};

const SECTIONS: CanvasSection[] = [
  addHappyPath,
  addNewStates,
  editMember,
  billing,
  webLite,
  webViewOnly,
  signIn(
    "desktop",
    "06 · Desktop app sign-in",
    "desktop-lite",
    DESKTOP,
    "a modal over the sign-in window",
  ),
  mobileLite,
  mobileViewOnly,
  signIn(
    "sales-dialer",
    "09 · Sales Dialer app sign-in",
    "sales-dialer-lite",
    PHONE,
    "a full-page sheet",
  ),
];

export function PrototypeCanvas({
  onHome,
  onOpenFrame,
  initialFrame,
}: {
  onHome: () => void;
  onOpenFrame?: (frame: CanvasFrame) => void;
  initialFrame?: string;
}) {
  React.useEffect(() => {
    const previous = document.title;
    document.title = "Canvas — Non-calling licenses";
    return () => {
      document.title = previous;
    };
  }, []);
  return (
    <Canvas
      title="Non-calling licenses"
      sections={SECTIONS}
      onBack={onHome}
      backLabel="Prototypes"
      onOpenFrame={onOpenFrame}
      initialFrame={initialFrame}
    />
  );
}
