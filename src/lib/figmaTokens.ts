import FIGMA from "@/styles/tokens/figma-variables.json";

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
 * variables and styles; see `scripts/tokens/README.md` to re-pull it.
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

export const FIGMA_DS = FIGMA.file;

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
const ROLE_ORDER: Record<ColorRole, string[]> = {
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

function rank(name: string, role: ColorRole) {
  const i = ROLE_ORDER[role].findIndex((prefix) => name.startsWith(prefix));
  return i === -1 ? ROLE_ORDER[role].length : i;
}

/** Null for transparent; `names` is empty when the colour isn't a DS token. */
export function colorToken(css: string, role: ColorRole): TokenMatch | null {
  const hex = toHex(css);
  if (!hex) return null;
  const semantic = FIGMA.colors
    .filter((c) => c.value === hex)
    .sort((a, b) => rank(a.name, role) - rank(b.name, role))
    .map((c) => c.name);
  // A primitive is still a real swatch — better than "off-system" — but a
  // designer should have used a semantic, so it only answers when none does.
  const names = semantic.length
    ? semantic
    : FIGMA.primitives.filter((p) => p.value === hex).map((p) => p.name);
  return { names, value: hex };
}

/* ── Spacing, radius ────────────────────────────────────────────────────── */

const px = (css: string) => Math.round(parseFloat(css) * 10) / 10;

export function spacingToken(css: string): TokenMatch {
  const n = px(css);
  return {
    names: FIGMA.spacing.filter((s) => s.px === n).map((s) => s.name),
    value: `${n}px`,
  };
}

export function radiusToken(css: string): TokenMatch {
  const n = px(css);
  // Figma's Full is 99; a pill in CSS is any radius past half the height,
  // usually written 9999px, so anything that large means the same thing.
  const names = FIGMA.radius
    .filter((r) => r.px === n || (r.name.endsWith("Full") && n >= 99))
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

export function textStyle(cs: CSSStyleDeclaration): TokenMatch {
  const size = px(cs.fontSize);
  const line = cs.lineHeight === "normal" ? NaN : px(cs.lineHeight);
  const weight = Number(cs.fontWeight);
  const hits = FIGMA.text.filter(
    (t) => t.size === size && t.lineHeight === line && t.weight === weight,
  );
  return {
    names: hits.map((t) => t.name),
    code: hits.find((t) => "code" in t)?.code,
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

let shadowCache: Map<string, (typeof FIGMA.effects)[number]> | null = null;

/**
 * Shadows can't be compared by reading the token CSS — the browser rewrites
 * `rgba(48, 49, 51, 0.05) 0 0 1px` into its own order — so each token is
 * rendered once on a probe and its computed value becomes the key.
 */
function shadowTable() {
  if (shadowCache) return shadowCache;
  shadowCache = new Map();
  const probe = document.createElement("div");
  probe.style.position = "absolute";
  probe.style.visibility = "hidden";
  document.body.appendChild(probe);
  for (const effect of FIGMA.effects) {
    probe.style.boxShadow = `var(--${effect.code})`;
    const computed = getComputedStyle(probe).boxShadow;
    if (computed && computed !== "none")
      shadowCache.set(visibleLayers(computed), effect);
  }
  probe.remove();
  return shadowCache;
}

export function shadowToken(css: string): TokenMatch | null {
  const layers = css && css !== "none" ? visibleLayers(css) : "";
  if (!layers) return null;
  const hit = shadowTable().get(layers);
  return hit
    ? { names: [hit.name], value: hit.code, code: hit.code }
    : { names: [], value: "custom" };
}
