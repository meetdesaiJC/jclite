import { cn } from "@/lib/utils";
import { IconClose, IconExternalLink } from "@/components/Icon";

/**
 * Where both licenses actually live. The sign-in page rather than the
 * root: the member was mid-sign-in when they were turned away, so they
 * should land where they finish it, not on a landing page they have to
 * find their way out of.
 */
export const WEB_APP_URL = "https://app.justcall.io/login";

/**
 * Each app's colours for the drawing, spelled out in full so Tailwind sees
 * every class: the desktop app's blue, and Sales Dialer's slate.
 */
export type HandoffTone = "brand" | "slate";

const HANDOFF_TONE: Record<
  HandoffTone,
  {
    wash: string;
    shadow: string;
    panel: string;
    outlineFill: string;
    outlineStroke: string;
    accentFill: string;
  }
> = {
  brand: {
    wash: "fill-handoff-wash",
    shadow: "fill-handoff-shadow",
    panel: "fill-handoff-panel",
    outlineFill: "fill-handoff-outline",
    outlineStroke: "stroke-handoff-outline",
    accentFill: "fill-brand",
  },
  slate: {
    wash: "fill-sales-dialer-handoff-wash",
    shadow: "fill-sales-dialer-handoff-shadow",
    panel: "fill-sales-dialer-handoff-panel",
    outlineFill: "fill-sales-dialer-handoff-outline",
    outlineStroke: "stroke-sales-dialer-handoff-outline",
    accentFill: "fill-sales-dialer-bar",
  },
};

/**
 * The web app, with the globe as its one solid mark: where to go, rather
 * than what went wrong, which is the whole tone of the notice. No device in
 * it, so one drawing serves every app that turns these licenses away — the
 * desktop app, and Sales Dialer on mobile and desktop alike. Drawn inline on
 * tokens rather than shipped as an export, so it follows each app's palette
 * like everything else on its screen.
 */
function WebHandoffIllustration({ tone, className }: { tone: HandoffTone; className?: string }) {
  const t = HANDOFF_TONE[tone];
  return (
    <svg viewBox="18 0 240 184" fill="none" aria-hidden className={className}>
      {/* The viewBox and the wash both centre on the browser and its offset
          shadow, the only thing in the drawing, so it sits square. */}
      <circle cx="138" cy="88" r="82" className={t.wash} />

      {/* Browser window, with a flat offset shadow rather than a blur. */}
      <rect x="60" y="30" width="160" height="116" rx="10" className={t.shadow} />
      <rect x="56" y="26" width="160" height="116" rx="10" strokeWidth="2" className={cn("fill-background", t.outlineStroke)} />
      <path d="M56 46h160" strokeWidth="1.5" className={t.outlineStroke} />
      <circle cx="68" cy="36" r="2.25" className={t.outlineFill} />
      <circle cx="76" cy="36" r="2.25" className={t.outlineFill} />
      <circle cx="84" cy="36" r="2.25" className={t.outlineFill} />
      <rect x="66" y="56" width="34" height="76" rx="4" className="fill-muted" />
      <rect x="72" y="64" width="20" height="3" rx="1.5" className={t.outlineFill} opacity="0.6" />
      <rect x="72" y="73" width="14" height="3" rx="1.5" className={t.outlineFill} opacity="0.6" />
      <rect x="108" y="56" width="98" height="30" rx="4" className={t.panel} />
      <rect x="108" y="94" width="45" height="38" rx="4" className="fill-muted" />
      <rect x="161" y="94" width="45" height="38" rx="4" className="fill-muted" />

      {/* Dead centre of the whole window, title bar included (x 56–216,
          y 26–142): it's the window's one mark, so it is placed against the
          window's outline, not against the tiles inside it. */}
      <circle cx="136" cy="84" r="22" className={t.accentFill} />
      <g strokeWidth="2" strokeLinecap="round" className="stroke-background">
        <circle cx="136" cy="84" r="11" />
        <ellipse cx="136" cy="84" rx="5" ry="11" />
        <path d="M125 84h22M127 78h18M127 90h18" />
      </g>
    </svg>
  );
}

/**
 * The refusal's body, shared by the desktop app's modal and Sales Dialer's
 * full-page sheet so the two read as one rule. It leads with where to go
 * rather than what went wrong — the member did nothing wrong — and the web
 * app is a real link out, since that's exactly what the native app would
 * do: hand off to the browser and stay put.
 *
 * Each app passes its own CTA styling, so the button still looks like that
 * app's Login button rather than a DS 2.0 one dropped into an older screen.
 */
export function WebOnlyNotice({
  appName,
  ctaClassName,
  tone = "brand",
  onClose,
  titleId,
  layout = "dialog",
}: {
  /** "desktop app", "Sales Dialer app" — completes "your license type on the …". */
  appName: string;
  ctaClassName: string;
  /** The app's own colours for the hand-off drawing. */
  tone?: HandoffTone;
  /**
   * The cross in the top corner: back to the login, cleared for a fresh
   * attempt. It is the one way out other than the web app — a second,
   * "different account" action said the same thing in more words.
   */
  onClose: () => void;
  titleId: string;
  /**
   * `page` fills its container, with the whole column — message and
   * actions together — centred in it, so the button reads as the answer to
   * the sentence above it rather than as page chrome. `dialog` is the same
   * column, compact.
   */
  layout?: "dialog" | "page";
}) {
  const page = layout === "page";
  return (
    <div
      className={cn(
        "relative flex flex-col items-center px-8 text-center",
        page ? "h-full justify-center py-12" : "pt-8 pb-6"
      )}
    >
      <button
        type="button"
        onClick={onClose}
        aria-label="Close"
        className="absolute top-3 right-3 flex size-10 items-center justify-center rounded-full text-muted-foreground outline-none transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-brand/40"
      >
        <IconClose size={24} />
      </button>

      {/* One drawing everywhere the door is shut, so the refusal reads as the
          same rule in every app; a touch smaller in the compact dialog. */}
      <WebHandoffIllustration tone={tone} className={cn("h-auto", page ? "w-52" : "w-44")} />

      <h2 id={titleId} className="mt-6 text-heading-lg text-foreground">
        Use JustCall on the web
      </h2>
      <p className="mt-1 text-paragraph-md text-muted-foreground">
        We don’t support your license type on the {appName}. You can continue using
        JustCall on the web.
      </p>

      <a
        href={WEB_APP_URL}
        target="_blank"
        rel="noopener noreferrer"
        className={cn(
          "mt-8 flex h-12 w-full items-center justify-center gap-2 text-paragraph-lg outline-none transition-colors",
          ctaClassName
        )}
      >
        Open web app
        <IconExternalLink size={16} />
        <span className="sr-only">(opens in your browser)</span>
      </a>
    </div>
  );
}
