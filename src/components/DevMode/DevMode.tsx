import * as React from "react";
import { createPortal, flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import { cn } from "@/lib/utils";
import { IS_EMBEDDED } from "@/lib/screenState";
import {
  FIGMA_FILES,
  colorToken,
  figmaNodeUrl,
  radiusToken,
  shadowToken,
  spacingToken,
  textStyle,
  type TokenMatch,
} from "@/lib/figmaTokens";
import { figmaLibraryOf, setInspecting, type FigmaLibrary } from "@/lib/devMode";
import { MobileIcon, mobileIconMeta, type MobileIconName } from "@/components/Mobile";
import {
  IconArrowBackUp,
  IconCheck,
  IconClose,
  IconCopy,
  IconDevelopers,
  IconDownload,
  IconExternalLink,
} from "@/components/Icon";
import type { IconSize } from "@/components/Icon";
import { ICON_META } from "@/components/Icon/icons.meta.generated";

/**
 * DevMode — the prototype's answer to Figma's Dev Mode.
 *
 * Devs build from the prototype, not just the file, and kept having to open
 * browser devtools to find out what an icon was called or which library
 * component a control came from. Switch this on and the prototype becomes
 * inspectable: hover outlines whatever is under the cursor, a click selects
 * it instead of acting on it, and a panel shows the component, its layout,
 * and every icon inside it — each downloadable at 16/20/24 or opened at its
 * exact frame in Figma.
 *
 * It reads labels the design system leaves on its own output (`data-ds` from
 * `dsAttrs`, `data-icon` from the icon generator), so a prototype needs no
 * changes to be inspectable. While off it attaches no listeners at all.
 *
 * While on, toasts stop timing out (`useInspecting`), so one can be raised,
 * frozen with Shift+D, and inspected at leisure.
 *
 * Two Figma libraries feed it. The JustCall mobile screens carry
 * `data-figma-ds="mobile"`, and inside them names and links come from the
 * Mobile Design System; everything else is Design System 2.0.
 */

export interface DevModeProps {
  /** Start switched on (Storybook). Otherwise the last choice is remembered. */
  defaultEnabled?: boolean;
}

const STORAGE_KEY = "jclite:dev-mode";
const SIDE_KEY = "jclite:dev-mode-side";
const SIZES: IconSize[] = [16, 20, 24];
/** How long "Copied" holds before the copy button resets. */
const COPIED_DWELL_MS = 1500;
/** Icons listed for one selection; a whole page can hold hundreds. */
const MAX_ASSETS = 24;

const UI_ATTR = "data-devmode-ui";
/** The panel's `w-80`. */
const PANEL_WIDTH = 320;

type Rect = { top: number; left: number; width: number; height: number };

const round = (n: number) => String(Math.round(n * 10) / 10);
const sameRect = (a: Rect | null, b: Rect | null) =>
  a === b ||
  (!!a &&
    !!b &&
    a.top === b.top &&
    a.left === b.left &&
    a.width === b.width &&
    a.height === b.height);

function rectOf(el: Element | null): Rect | null {
  if (!el || !el.isConnected) return null;
  const r = el.getBoundingClientRect();
  return { top: r.top, left: r.left, width: r.width, height: r.height };
}

/** Whether a toast is on screen where the right-docked panel would cover it. */
function toastUnderRightDock(): boolean {
  return Array.from(document.querySelectorAll(".toast-panel")).some(
    (toast) =>
      toast.getBoundingClientRect().right > window.innerWidth - PANEL_WIDTH,
  );
}

function isDevModeUi(node: EventTarget | null): boolean {
  return node instanceof Element && Boolean(node.closest(`[${UI_ATTR}]`));
}

/**
 * What a click on `node` should select. An icon's paths are never what a dev
 * means — select the whole icon, the way Figma selects a component instance.
 */
function resolveTarget(node: EventTarget | null): Element | null {
  if (!(node instanceof Element)) return null;
  return node.closest("svg[data-icon]") ?? node.closest("svg") ?? node;
}

/** Display name for a layer: its library component, icon, or tag. */
function layerName(el: Element): string {
  if (el.matches("svg[data-icon]"))
    return `Icon · ${el.getAttribute("data-icon")}`;
  const ds = el.getAttribute("data-ds");
  if (ds) return ds;
  return el.tagName.toLowerCase();
}

/** An icon as Dev Mode needs it, whichever library drew it. */
type IconAsset = {
  library: FigmaLibrary;
  name: string;
  figma: Partial<Record<IconSize, string>>;
  render: (size: IconSize) => React.ReactElement;
  /** JSX a dev pastes to get this icon. */
  code: (size: number) => string;
};

/** Phone icons come from their own library (`MobileIcon`), under their own slugs. */
function iconAsset(svg: Element): IconAsset | null {
  const slug = svg.getAttribute("data-icon") ?? "";
  if (svg.getAttribute("data-icon-set") === "mobile") {
    const meta = mobileIconMeta(slug);
    if (!meta) return null;
    return {
      ...meta,
      library: "mobile",
      render: (size) => <MobileIcon name={slug as MobileIconName} size={size} />,
      code: (size) => `<MobileIcon name="${slug}" size={${size}} />`,
    };
  }
  const meta = ICON_META[slug];
  if (!meta) return null;
  return {
    library: "web",
    name: meta.name,
    figma: meta.figma,
    render: (size) => <meta.component size={size} />,
    code: (size) => `<${meta.componentName} size={${size}} />`,
  };
}

function FigmaLink({
  library,
  node,
}: {
  library: FigmaLibrary;
  node: string;
}) {
  return (
    <a
      href={figmaNodeUrl(library, node)}
      target="_blank"
      rel="noreferrer"
      className="inline-flex w-fit items-center gap-1 rounded-sm text-label-sm text-brand outline-none transition-colors hover:text-brand-hover focus-visible:ring-2 focus-visible:ring-brand/24"
    >
      Open in {FIGMA_FILES[library].name}
      <IconExternalLink size={16} />
    </a>
  );
}

/**
 * The icon as a standalone file, matching what Figma's own export gives:
 * same paths, and the default foreground colour baked in instead of
 * `currentColor`, which native asset importers don't understand.
 */
function iconSvgMarkup(icon: IconAsset, size: IconSize): string {
  const host = document.createElement("div");
  const root = createRoot(host);
  flushSync(() => root.render(icon.render(size)));
  const svg = host.querySelector("svg");
  let markup = "";
  if (svg) {
    svg.removeAttribute("aria-hidden");
    svg.removeAttribute("data-icon");
    svg.removeAttribute("data-icon-size");
    svg.removeAttribute("data-icon-set");
    const foreground = getComputedStyle(document.documentElement)
      .getPropertyValue("--color-foreground")
      .trim();
    markup = svg.outerHTML;
    if (foreground) markup = markup.replaceAll("currentColor", foreground);
  }
  root.unmount();
  return markup + "\n";
}

function download(filename: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: "image/svg+xml" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function useCopy() {
  const [copied, setCopied] = React.useState<string | null>(null);
  React.useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(null), COPIED_DWELL_MS);
    return () => window.clearTimeout(timer);
  }, [copied]);
  const copy = React.useCallback((key: string, text: string) => {
    void navigator.clipboard?.writeText(text).then(() => setCopied(key));
  }, []);
  return { copied, copy };
}

/* ── Panel sections ─────────────────────────────────────────────────────── */

function Section({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="flex flex-col gap-3 border-b border-line px-4 py-4 last:border-b-0">
      <h3 className="text-label-xs uppercase tracking-[0.08em] text-muted-foreground">
        {title}
      </h3>
      {children}
    </section>
  );
}

function Row({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <span className="text-paragraph-sm text-muted-foreground">{label}</span>
      <span className="min-w-0 truncate text-right font-mono text-paragraph-sm text-foreground">
        {children}
      </span>
    </div>
  );
}

function ComponentSection({
  el,
  onSelect,
}: {
  el: Element;
  onSelect: (el: Element) => void;
}) {
  const owner = el.closest("[data-ds]");
  if (el.matches("svg[data-icon]")) {
    return (
      <Section title="Component">
        <p className="text-label-md text-foreground">Icon</p>
        <p className="text-paragraph-sm text-muted-foreground">
          From {FIGMA_FILES[iconAsset(el)?.library ?? "web"].name} — see Assets
          below to download it.
        </p>
      </Section>
    );
  }
  // Prototype-only markup has no library component to name; say nothing
  // rather than a line devs learn to skip.
  if (!owner) return null;
  const props =
    owner.getAttribute("data-ds-props")?.split(" ").filter(Boolean) ?? [];
  const [library, node] = owner.getAttribute("data-ds-figma")?.split("/") ?? [];
  return (
    <Section title="Component">
      <div className="flex items-center justify-between gap-2">
        <p className="text-label-md text-foreground">
          {owner.getAttribute("data-ds")}
        </p>
        {owner !== el && (
          <button
            type="button"
            onClick={() => onSelect(owner)}
            className="rounded-sm text-label-sm text-brand outline-none transition-colors hover:text-brand-hover focus-visible:ring-2 focus-visible:ring-brand/24"
          >
            Select component
          </button>
        )}
      </div>
      {props.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {props.map((p) => (
            <span
              key={p}
              className="rounded-sm bg-secondary-bg px-1.5 py-0.5 font-mono text-paragraph-sm text-foreground"
            >
              {p}
            </span>
          ))}
        </div>
      )}
      {node && <FigmaLink library={library as FigmaLibrary} node={node} />}
    </Section>
  );
}

/**
 * One measured value, named the way the Figma design system names it. Click
 * copies the name. A value with no DS name is called out rather than shown
 * raw, since "this 14px gap is off the scale" is what a dev needs to know.
 */
function TokenRow({
  label,
  match,
  swatch,
}: {
  label: string;
  match: TokenMatch;
  swatch?: boolean;
}) {
  const { copied, copy } = useCopy();
  const [name, ...alternates] = match.names;
  return (
    <div className="flex items-start justify-between gap-3">
      <span className="pt-0.5 text-paragraph-sm text-muted-foreground">
        {label}
      </span>
      <div className="flex min-w-0 flex-col items-end gap-0.5">
        {name ? (
          <button
            type="button"
            onClick={() => copy("name", name)}
            title={
              alternates.length
                ? `Same value: ${alternates.join(", ")}`
                : "Copy the Figma name"
            }
            className="inline-flex min-w-0 items-center gap-1.5 rounded-sm text-right font-mono text-label-sm text-foreground outline-none transition-colors hover:text-brand focus-visible:ring-2 focus-visible:ring-brand/24"
          >
            {swatch && (
              <span
                className="size-3 shrink-0 rounded-sm border border-line"
                style={{ background: match.value }}
              />
            )}
            <span className="truncate">{copied ? "Copied" : name}</span>
          </button>
        ) : (
          <span className="inline-flex items-center gap-1.5 text-label-sm text-warning-text">
            {swatch && (
              <span
                className="size-3 shrink-0 rounded-sm border border-line"
                style={{ background: match.value }}
              />
            )}
            Not a DS token
          </span>
        )}
        <span className="font-mono text-paragraph-sm text-muted-foreground">
          {match.value}
          {match.code && match.code !== match.value ? ` · ${match.code}` : ""}
          {alternates.length > 0 ? ` · +${alternates.length} same value` : ""}
        </span>
      </div>
    </div>
  );
}

/** Four sides → the fewest rows that say them, CSS-shorthand style. */
function sideRows(
  label: string,
  [top, right, bottom, left]: string[],
): { label: string; value: string }[] {
  if (top === right && right === bottom && bottom === left)
    return [{ label, value: top }];
  if (top === bottom && left === right)
    return [
      { label: `${label} ↕`, value: top },
      { label: `${label} ↔`, value: left },
    ];
  return [
    { label: `${label} top`, value: top },
    { label: `${label} right`, value: right },
    { label: `${label} bottom`, value: bottom },
    { label: `${label} left`, value: left },
  ];
}

function LayoutSection({ el }: { el: Element }) {
  const library = figmaLibraryOf(el);
  const r = el.getBoundingClientRect();
  const cs = getComputedStyle(el);
  const padding = ["top", "right", "bottom", "left"].map((s) =>
    cs.getPropertyValue(`padding-${s}`),
  );
  const isFlexOrGrid = /flex|grid/.test(cs.display);
  const gaps = isFlexOrGrid
    ? Array.from(new Set([cs.rowGap, cs.columnGap])).filter(
        (g) => g && g !== "normal" && g !== "0px",
      )
    : [];
  return (
    <Section title="Layout">
      <Row label="Size">
        {round(r.width)} × {round(r.height)}
      </Row>
      {padding.some((p) => parseFloat(p) > 0) &&
        sideRows("Padding", padding).map((row) => (
          <TokenRow
            key={row.label}
            label={row.label}
            match={spacingToken(row.value, library)}
          />
        ))}
      {gaps.map((g, i) => (
        <TokenRow
          key={g}
          label={gaps.length > 1 ? (i ? "Column gap" : "Row gap") : "Gap"}
          match={spacingToken(g, library)}
        />
      ))}
      {parseFloat(cs.borderTopLeftRadius) > 0 && (
        <TokenRow label="Radius" match={radiusToken(cs.borderTopLeftRadius, library)} />
      )}
    </Section>
  );
}

const ownsText = (el: Element) =>
  Array.from(el.childNodes).some(
    (n) => n.nodeType === Node.TEXT_NODE && n.textContent?.trim(),
  );

/**
 * The element whose type and colour describe `el`'s text. A Button's label
 * sits in a child span, and selecting the button should still say
 * `Label/Medium | Med` — so when every piece of text inside shares one style,
 * that style answers for the whole selection. Mixed text says so instead of
 * picking one.
 */
function textSource(el: Element): Element | "mixed" | null {
  if (ownsText(el)) return el;
  const owners = Array.from(el.querySelectorAll("*"))
    .filter((n) => !n.closest("svg") && ownsText(n))
    .slice(0, 50);
  if (owners.length === 0) return null;
  const key = (n: Element) => {
    const c = getComputedStyle(n);
    return [c.fontSize, c.lineHeight, c.fontWeight, c.color].join("|");
  };
  const first = key(owners[0]);
  return owners.every((n) => key(n) === first) ? owners[0] : "mixed";
}

function StyleSection({ el }: { el: Element }) {
  const library = figmaLibraryOf(el);
  const cs = getComputedStyle(el);
  const isIcon = el.matches("svg");
  const source = isIcon ? null : textSource(el);
  const textCs = source && source !== "mixed" ? getComputedStyle(source) : null;
  const hasText = Boolean(textCs);
  const fill = colorToken(cs.backgroundColor, "bg", library);
  const borderWidth = parseFloat(cs.borderTopWidth);
  const border =
    borderWidth > 0 && cs.borderTopStyle !== "none"
      ? colorToken(cs.borderTopColor, "border", library)
      : null;
  const fg = isIcon
    ? colorToken(cs.color, "icon", library)
    : textCs
      ? colorToken(textCs.color, "text", library)
      : null;
  const shadow = shadowToken(cs.boxShadow, library);
  if (!hasText && source !== "mixed" && !fill && !border && !fg && !shadow)
    return null;
  return (
    <Section title="Style">
      {textCs && <TokenRow label="Text style" match={textStyle(textCs, library)} />}
      {source === "mixed" && <Row label="Text">Mixed · select a line</Row>}
      {fg && (
        <TokenRow
          label={isIcon ? "Icon colour" : "Text colour"}
          match={fg}
          swatch
        />
      )}
      {fill && <TokenRow label="Fill" match={fill} swatch />}
      {border && (
        <TokenRow
          label={`Border · ${round(borderWidth)}px`}
          match={border}
          swatch
        />
      )}
      {shadow && <TokenRow label="Shadow" match={shadow} />}
      <p className="text-paragraph-sm text-muted-foreground">
        Names as in {FIGMA_FILES[library].name}. Click one to copy it.
      </p>
    </Section>
  );
}

function AssetRow({ svg }: { svg: SVGSVGElement }) {
  const slug = svg.getAttribute("data-icon") ?? "";
  const icon = iconAsset(svg);
  const used = Number(svg.getAttribute("data-icon-size")) as IconSize;
  const { copied, copy } = useCopy();
  if (!icon) return null;
  const code = icon.code(used);
  const usedNode = icon.figma[used];

  return (
    <li className="flex flex-col gap-2 rounded-md border border-line p-3">
      <div className="flex items-center gap-3">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-sm bg-secondary-bg text-foreground">
          {icon.render(SIZES.includes(used) ? used : 24)}
        </span>
        <div className="flex min-w-0 flex-col">
          <span className="truncate text-label-md text-foreground">
            {icon.name}
          </span>
          <span className="text-paragraph-sm text-muted-foreground">
            {SIZES.includes(used)
              ? `${used}px in this layout`
              : `${used}px (no ${used}px drawing)`}
          </span>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        <span className="mr-1 text-paragraph-sm text-muted-foreground">
          SVG
        </span>
        {SIZES.map((size) => (
          <button
            key={size}
            type="button"
            onClick={() =>
              download(`${slug}-${size}.svg`, iconSvgMarkup(icon, size))
            }
            className={cn(
              "inline-flex h-7 items-center gap-1 rounded-sm border px-2 text-label-sm outline-none transition-colors focus-visible:ring-2 focus-visible:ring-brand/24",
              size === used
                ? "border-brand bg-brand-subtle text-brand hover:bg-brand-subtle"
                : "border-line text-foreground hover:bg-surface-hover",
            )}
            aria-label={`Download ${icon.name} ${size}px SVG`}
          >
            <IconDownload size={16} />
            {size}
          </button>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-3">
        {usedNode && <FigmaLink library={icon.library} node={usedNode} />}
        <button
          type="button"
          onClick={() => copy("code", code)}
          className="inline-flex items-center gap-1 rounded-sm text-label-sm text-brand outline-none transition-colors hover:text-brand-hover focus-visible:ring-2 focus-visible:ring-brand/24"
        >
          {copied ? <IconCheck size={16} /> : <IconCopy size={16} />}
          {copied ? "Copied" : "Copy React"}
        </button>
      </div>
    </li>
  );
}

function AssetsSection({ el }: { el: Element }) {
  const icons = el.matches("svg[data-icon]")
    ? [el as SVGSVGElement]
    : Array.from(el.querySelectorAll<SVGSVGElement>("svg[data-icon]"));
  // One row per icon-and-size: a list of ten identical phone icons helps nobody.
  const seen = new Set<string>();
  const unique = icons.filter((svg) => {
    const key = `${svg.getAttribute("data-icon-set") ?? "web"}/${svg.getAttribute("data-icon")}/${svg.getAttribute("data-icon-size")}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
  if (unique.length === 0) return null;
  return (
    <Section title={`Assets · ${unique.length}`}>
      <ul className="flex flex-col gap-2">
        {unique.slice(0, MAX_ASSETS).map((svg, i) => (
          <AssetRow key={`${svg.getAttribute("data-icon")}-${i}`} svg={svg} />
        ))}
      </ul>
      {unique.length > MAX_ASSETS && (
        <p className="text-paragraph-sm text-muted-foreground">
          +{unique.length - MAX_ASSETS} more — select a smaller area to see
          them.
        </p>
      )}
    </Section>
  );
}

/* ── Main ───────────────────────────────────────────────────────────────── */

function Outline({
  rect,
  label,
  selected,
}: {
  rect: Rect;
  label?: string;
  selected?: boolean;
}) {
  return (
    <div
      className={cn(
        "pointer-events-none fixed z-[1000] border border-brand",
        !selected && "border-dashed",
      )}
      style={{
        top: rect.top,
        left: rect.left,
        width: rect.width,
        height: rect.height,
      }}
    >
      {label && (
        <span className="absolute top-full left-0 mt-1 whitespace-nowrap rounded-sm bg-brand px-1.5 py-0.5 font-mono text-label-xs text-white">
          {label}
        </span>
      )}
    </div>
  );
}

export function DevMode({ defaultEnabled }: DevModeProps) {
  const [enabled, setEnabled] = React.useState<boolean>(() => {
    if (defaultEnabled !== undefined) return defaultEnabled;
    try {
      return window.localStorage.getItem(STORAGE_KEY) === "on";
    } catch {
      return false;
    }
  });
  // The panel covers part of the page, so it can sit on either edge —
  // a centered phone prototype on a small laptop needs it out of the way.
  const [preferredSide, setPreferredSide] = React.useState<"left" | "right">(() => {
    try {
      return window.localStorage.getItem(SIDE_KEY) === "left"
        ? "left"
        : "right";
    } catch {
      return "right";
    }
  });
  // Toasts sit top-right, exactly where the panel docks by default. If one is
  // up when Dev Mode opens, dock left this once; the saved choice is untouched.
  const [avoidingToast, setAvoidingToast] = React.useState(false);
  const side = avoidingToast ? "left" : preferredSide;
  React.useLayoutEffect(() => {
    setInspecting(enabled);
    setAvoidingToast(enabled && toastUnderRightDock());
    return () => setInspecting(false);
  }, [enabled]);
  const [hovered, setHovered] = React.useState<Element | null>(null);
  const [selected, setSelected] = React.useState<Element | null>(null);
  const [hoverRect, setHoverRect] = React.useState<Rect | null>(null);
  // Re-rendering on each move keeps the panel's measurements live too.
  const [selectRect, setSelectRect] = React.useState<Rect | null>(null);
  const selectedRef = React.useRef<Element | null>(null);
  selectedRef.current = selected;

  React.useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, enabled ? "on" : "off");
    } catch {
      /* private mode: just don't remember */
    }
    try {
      window.localStorage.setItem(SIDE_KEY, preferredSide);
    } catch {
      /* ignore */
    }
    if (!enabled) {
      setHovered(null);
      setSelected(null);
    }
  }, [enabled, preferredSide]);

  // Shift+D toggles from anywhere except while typing.
  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      const typing =
        t &&
        (t.isContentEditable || /^(input|textarea|select)$/i.test(t.tagName));
      if (
        e.shiftKey &&
        !e.metaKey &&
        !e.ctrlKey &&
        !e.altKey &&
        e.key.toLowerCase() === "d" &&
        !typing
      ) {
        e.preventDefault();
        setEnabled((v) => !v);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // While on, the page is inspected rather than used: clicks select instead
  // of acting, exactly as in Figma's Dev Mode.
  React.useEffect(() => {
    if (!enabled) return;
    const onMove = (e: PointerEvent) => {
      if (isDevModeUi(e.target)) return setHovered(null);
      setHovered(resolveTarget(e.target));
    };
    const swallow = (e: Event) => {
      if (isDevModeUi(e.target)) return;
      e.preventDefault();
      e.stopPropagation();
    };
    const onClick = (e: MouseEvent) => {
      if (isDevModeUi(e.target)) return;
      swallow(e);
      setSelected(resolveTarget(e.target));
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (selectedRef.current) setSelected(null);
      else setEnabled(false);
    };
    const opts = { capture: true };
    window.addEventListener("pointermove", onMove, opts);
    window.addEventListener("pointerdown", swallow, opts);
    window.addEventListener("mousedown", swallow, opts);
    window.addEventListener("mouseup", swallow, opts);
    window.addEventListener("click", onClick, opts);
    window.addEventListener("keydown", onKey, opts);
    return () => {
      window.removeEventListener("pointermove", onMove, opts);
      window.removeEventListener("pointerdown", swallow, opts);
      window.removeEventListener("mousedown", swallow, opts);
      window.removeEventListener("mouseup", swallow, opts);
      window.removeEventListener("click", onClick, opts);
      window.removeEventListener("keydown", onKey, opts);
    };
  }, [enabled]);

  // Follow the outlined elements through scrolling, resizing and re-renders.
  React.useEffect(() => {
    if (!enabled) return;
    let frame = 0;
    let lastHover: Rect | null = null;
    let lastSelect: Rect | null = null;
    const loop = () => {
      const h = rectOf(hovered);
      const s = rectOf(selected);
      if (!sameRect(lastHover, h)) setHoverRect((lastHover = h));
      if (!sameRect(lastSelect, s)) setSelectRect((lastSelect = s));
      if (selected && !selected.isConnected) setSelected(null);
      frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(frame);
  }, [enabled, hovered, selected]);

  // Inside a Canvas frame the frame is inert; inspect it by opening it.
  if (IS_EMBEDDED) return null;

  if (!enabled) {
    return createPortal(
      <button
        type="button"
        {...{ [UI_ATTR]: "" }}
        onClick={() => setEnabled(true)}
        className="fixed right-4 bottom-4 z-[1001] inline-flex h-8 items-center gap-1.5 rounded-full bg-tooltip-dark-bg px-3 text-label-sm text-tooltip-dark-fg shadow-300 outline-none transition-colors hover:bg-foreground focus-visible:ring-4 focus-visible:ring-brand/24"
        aria-label="Turn on Dev Mode (Shift+D)"
      >
        <IconDevelopers size={16} />
        Dev Mode
      </button>,
      document.body,
    );
  }

  const parent = selected?.parentElement
    ? resolveTarget(selected.parentElement)
    : null;
  const hoverLabel =
    hovered && hoverRect && hovered !== selected
      ? `${layerName(hovered)} · ${round(hoverRect.width)}×${round(hoverRect.height)}`
      : undefined;

  return createPortal(
    <>
      {hoverRect && hovered !== selected && (
        <Outline rect={hoverRect} label={hoverLabel} />
      )}
      {selectRect && <Outline rect={selectRect} selected />}

      <aside
        {...{ [UI_ATTR]: "" }}
        aria-label="Dev Mode"
        className={cn(
          "fixed top-0 z-[1001] flex h-full w-80 flex-col border-line bg-white shadow-400",
          side === "right" ? "right-0 border-l" : "left-0 border-r",
        )}
      >
        <header className="flex items-center justify-between gap-2 border-b border-line px-4 py-3">
          <div className="flex items-center gap-2 text-foreground">
            <IconDevelopers size={20} />
            <h2 className="text-heading-lg">Dev Mode</h2>
          </div>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => {
                setPreferredSide(side === "right" ? "left" : "right");
                setAvoidingToast(false);
              }}
              className="rounded-sm text-label-sm text-brand outline-none transition-colors hover:text-brand-hover focus-visible:ring-2 focus-visible:ring-brand/24"
            >
              {side === "right" ? "Dock left" : "Dock right"}
            </button>
            <button
              type="button"
              onClick={() => setEnabled(false)}
              aria-label="Turn off Dev Mode"
              className="-m-1.5 rounded-md p-1.5 text-muted-foreground outline-none transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
            >
              <IconClose size={20} />
            </button>
          </div>
        </header>

        {selected ? (
          <div className="flex-1 overflow-y-auto">
            <div className="flex items-center justify-between gap-2 border-b border-line bg-secondary-bg px-4 py-3">
              <p className="min-w-0 truncate font-mono text-label-md text-foreground">
                {layerName(selected)}
              </p>
              {parent && parent !== document.body && (
                <button
                  type="button"
                  onClick={() => setSelected(parent)}
                  className="inline-flex shrink-0 items-center gap-1 rounded-sm text-label-sm text-brand outline-none transition-colors hover:text-brand-hover focus-visible:ring-2 focus-visible:ring-brand/24"
                >
                  <IconArrowBackUp size={16} />
                  Parent
                </button>
              )}
            </div>
            <ComponentSection el={selected} onSelect={setSelected} />
            <StyleSection el={selected} />
            <LayoutSection el={selected} />
            <AssetsSection el={selected} />
          </div>
        ) : (
          <div className="flex flex-1 flex-col gap-2 px-4 py-6">
            <p className="text-label-md text-foreground">
              Click anything to inspect it
            </p>
            <p className="text-paragraph-md text-muted-foreground">
              See which design-system component it is, its colours, type and
              spacing by their Figma token names, and download any icon inside
              it. The prototype ignores clicks while Dev Mode is on.
            </p>
            <p className="text-paragraph-md text-muted-foreground">
              To inspect a toast, trigger it, then press{" "}
              <kbd className="font-mono">Shift D</kbd> while it shows. It stays
              until you turn Dev Mode off.
            </p>
            <p className="mt-2 text-paragraph-sm text-muted-foreground">
              <kbd className="font-mono">Shift D</kbd> toggles ·{" "}
              <kbd className="font-mono">Esc</kbd> deselects, then exits
            </p>
          </div>
        )}
      </aside>
    </>,
    document.body,
  );
}
