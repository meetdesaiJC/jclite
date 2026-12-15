import type { FigmaLibrary } from "@/lib/devMode";
import WEB from "@/styles/tokens/figma-variables.json";
import MOBILE from "@/styles/tokens/figma-variables-mobile.json";

/**
 * Names a computed style the way the design system in Figma names it.
 *
 * Dev Mode reads what the browser rendered — `rgb(16, 24, 40)`, `12px` — and
 * devs then had to work out which Figma variable that was. This answers it
 * with the exact variable or style name from Design System 2.0
 * (`text/primary`, `spacingVerticalM(12)`, `Label/Medium | Med`), and says
 * plainly when a value isn't on the scale at all, which is the case a dev
 * most needs to hear about.
 *
 * The names come from `figma-variables.json`, a snapshot of the Figma file's
 * variables and styles; see `scripts/tokens/README.md` to re-pull it. The
 * JustCall mobile screens are drawn from a second library with its own names
 * (`color/text/primary`, `space/12`, `Heading 3`), so every lookup takes the
 * library to answer from.
 */

export type ColorRole = "text" | "bg" | "border" | "icon";

export type TokenMatch = {
  /** Figma names that resolve to this value, best fit for the role first. */
  names: string[];
  /** The rendered value, as a dev would type it (`#101828`, `12px`). */
  value: string;
  /** Tailwind utility for it, where the code has one. */
  code?: string;
};

type Snapshot = {
  file: { key: string; name: string };
  colors: { name: string; value: string; primitive: string }[];
  primitives: { name: string; value: string }[];
  spacing: { name: string; px: number }[];
  radius: { name: string; px: number }[];
  text: {
    name: string;
    size: number;
    lineHeight: number;
    weight: number;
    code?: string;
  }[];
  effects: { name: string; code: string }[];
};

const SNAPSHOTS: Record<FigmaLibrary, Snapshot> = { web: WEB, mobile: MOBILE };

/** Each library's Figma file: its key and name. */
export const FIGMA_FILES: Record<FigmaLibrary, Snapshot["file"]> = {
  web: WEB.file,
  mobile: MOBILE.file,
};

/** A node in a library's file, opened in Figma's own Dev Mode. */
export function figmaNodeUrl(library: FigmaLibrary, nodeId: string): string {
  const { key, name } = FIGMA_FILES[library];
  return `https://www.figma.com/design/${key}/${name.replace(/\s+/g, "-")}?node-id=${nodeId.replace(":", "-")}&m=dev`;
}

/* ── Colour ─────────────────────────────────────────────────────────────── */

/** `rgb(16 24 40 / 0.5)` or `rgba(…)` → `#101828` (or 8-digit with alpha). */
export function toHex(css: string): string | null {
  const m = css.match(/rgba?\(([^)]+)\)/);
  if (!m) return null;
  const parts = m[1]
    .split(/[\s,/]+/)
    .filter(Boolean)
    .map(Number);
  const [r, g, b, a = 1] = parts;
  if ([r, g, b].some((n) => Number.isNaN(n))) return null;
  if (a === 0) return null;
  const hex = [r, g, b]
    .map((n) => Math.round(n).toString(16).padStart(2, "0"))
    .join("");
  return a < 1
    ? `#${hex}${Math.round(a * 255)
        .toString(16)
        .padStart(2, "0")}`
    : `#${hex}`;
}

// Where a colour is used decides which of several same-valued variables a
// designer would have picked: #98a2b3 is `text/disabled` on text and
// `border/tertiary` on a border. Families that aren't the role's own
// (status, accent) still beat no answer, so they come after it.
const WEB_ROLE_ORDER: Record<ColorRole, string[]> = {
  text: [
    "text/",
    "error/text",
    "warning/text",
    "success/text",
    "info/text",
    "accent/",
  ],
  icon: [
    "icon/",
    "text/",
    "error/",
    "warning/",
    "success/",
    "info/",
    "accent/",
  ],
  bg: ["bg/", "error/", "warning/", "success/", "info/", "accent/", "Inverse/"],
  border: [
    "border/",
    "error/border",
    "warning/border",
    "success/border",
    "info/border",
    "accent/",
  ],
};

// The mobile library names every role outright, so its own family always
// comes first. `support/` holds avatar and tag pairs: right only when no
// plain role has the colour.
const MOBILE_ROLE_ORDER: Record<ColorRole, string[]> = {
  text: ["color/text/", "color/support/"],
  icon: ["color/icon/", "color/text/", "color/support/"],
  bg: ["color/surface/", "color/support/"],
  border: ["color/border/", "color/support/"],
};

const ROLE_ORDER: Record<FigmaLibrary, Record<ColorRole, string[]>> = {
  web: WEB_ROLE_ORDER,
  mobile: MOBILE_ROLE_ORDER,
};

function rank(name: string, role: ColorRole, library: FigmaLibrary) {
  const order = ROLE_ORDER[library][role];
  const i = order.findIndex((prefix) => name.startsWith(prefix));
  return i === -1 ? order.length : i;
}

/** Null for transparent; `names` is empty when the colour isn't a DS token. */
export function colorToken(
  css: string,
  role: ColorRole,
  library: FigmaLibrary = "web",
): TokenMatch | null {
  const hex = toHex(css);
  if (!hex) return null;
  const semantic = SNAPSHOTS[library].colors
    .filter((c) => c.value === hex)
    .sort((a, b) => rank(a.name, role, library) - rank(b.name, role, library))
    .map((c) => c.name);
  // A primitive is still a real swatch — better than "off-system" — but a
  // designer should have used a semantic, so it only answers when none does.
  const names = semantic.length
    ? semantic
    : SNAPSHOTS[library].primitives.filter((p) => p.value === hex).map((p) => p.name);
  return { names, value: hex };
}

/* ── Spacing, radius ────────────────────────────────────────────────────── */

const px = (css: string) => Math.round(parseFloat(css) * 10) / 10;

export function spacingToken(
  css: string,
  library: FigmaLibrary = "web",
): TokenMatch {
  const n = px(css);
  return {
    names: SNAPSHOTS[library].spacing.filter((s) => s.px === n).map((s) => s.name),
    value: `${n}px`,
  };
}

export function radiusToken(
  css: string,
  library: FigmaLibrary = "web",
): TokenMatch {
  const n = px(css);
  // Figma's Full is 99; a pill in CSS is any radius past half the height,
  // usually written 9999px, so anything that large means the same thing.
  const names = SNAPSHOTS[library].radius
    .filter((r) => r.px === n || (/full$/i.test(r.name) && n >= 99))
    .map((r) => r.name);
  return { names, value: `${n}px` };
}

/* ── Typography ─────────────────────────────────────────────────────────── */

const WEIGHT_NAME: Record<number, string> = {
  400: "Regular",
  500: "Medium",
  600: "Semi Bold",
  700: "Bold",
};

export function textStyle(
  cs: CSSStyleDeclaration,
  library: FigmaLibrary = "web",
): TokenMatch {
  const size = px(cs.fontSize);
  const line = cs.lineHeight === "normal" ? NaN : px(cs.lineHeight);
  const weight = Number(cs.fontWeight);
  const hits = SNAPSHOTS[library].text.filter(
    (t) => t.size === size && t.lineHeight === line && t.weight === weight,
  );
  return {
    names: hits.map((t) => t.name),
    code: hits.find((t) => t.code)?.code,
    value: `${size}/${Number.isNaN(line) ? "normal" : line} · ${WEIGHT_NAME[weight] ?? weight}`,
  };
}

/* ── Elevation ──────────────────────────────────────────────────────────── */

/**
 * A box-shadow as its visible layers. Tailwind composes `shadow-300` with
 * empty ring and inset layers (`0 0 #0000`), which the browser keeps in the
 * computed value, so they're dropped before comparing.
 */
function visibleLayers(css: string): string {
  const layers: string[] = [];
  let depth = 0;
  let start = 0;
  for (let i = 0; i <= css.length; i++) {
    const ch = css[i];
    if (ch === "(") depth++;
    else if (ch === ")") depth--;
    else if ((ch === "," && depth === 0) || i === css.length) {
      layers.push(css.slice(start, i).trim());
      start = i + 1;
    }
  }
  return layers.filter((l) => l && !/^rgba\(0, 0, 0, 0\)/.test(l)).join(", ");
}

type Effect = Snapshot["effects"][number];

const shadowCache: Partial<Record<FigmaLibrary, Map<string, Effect>>> = {};

/**
 * Shadows can't be compared by reading the token CSS — the browser rewrites
 * `rgba(48, 49, 51, 0.05) 0 0 1px` into its own order — so each token is
 * rendered once on a probe and its computed value becomes the key.
 */
function shadowTable(library: FigmaLibrary) {
  const cached = shadowCache[library];
  if (cached) return cached;
  const table = new Map<string, Effect>();
  shadowCache[library] = table;
  const probe = document.createElement("div");
  probe.style.position = "absolute";
  probe.style.visibility = "hidden";
  document.body.appendChild(probe);
  for (const effect of SNAPSHOTS[library].effects) {
    probe.style.boxShadow = `var(--${effect.code})`;
    const computed = getComputedStyle(probe).boxShadow;
    if (computed && computed !== "none")
      table.set(visibleLayers(computed), effect);
  }
  probe.remove();
  return table;
}

export function shadowToken(
  css: string,
  library: FigmaLibrary = "web",
): TokenMatch | null {
  const layers = css && css !== "none" ? visibleLayers(css) : "";
  if (!layers) return null;
  const hit = shadowTable(library).get(layers);
  return hit
    ? { names: [hit.name], value: hit.code, code: hit.code }
    : { names: [], value: "custom" };
}
