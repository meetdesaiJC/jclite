import * as React from "react";

/**
 * Labels a design-system component's root element for Dev Mode.
 *
 * Dev Mode tells a dev which library component they clicked and with which
 * settings — the same "Component" section Figma's Dev Mode shows. Component
 * names don't survive a production build (the bundler renames functions), so
 * each component says who it is in two data attributes instead. They render
 * nothing and change no styling.
 *
 *   <button {...dsAttrs("Button", { variant, size })} {...props}>
 *
 * `figma` is the component's own page in Figma. Pass it and Dev Mode shows an
 * "Open in …" link beside the name.
 */
export function dsAttrs(
  name: string,
  props?: Record<string, string | number | boolean | null | undefined>,
  figma?: { ds: FigmaLibrary; node: string }
): { "data-ds": string; "data-ds-props"?: string; "data-ds-figma"?: string } {
  const pairs = Object.entries(props ?? {})
    .filter(([, value]) => value !== undefined && value !== null && value !== false)
    .map(([key, value]) => (value === true ? key : `${key}=${value}`));
  return {
    "data-ds": name,
    ...(pairs.length ? { "data-ds-props": pairs.join(" ") } : {}),
    ...(figma ? { "data-ds-figma": `${figma.ds}/${figma.node}` } : {}),
  };
}

/**
 * Which Figma library a part of the page is built from. Everything is Design
 * System 2.0 unless a root says otherwise: the JustCall mobile screens carry
 * `data-figma-ds="mobile"`, and Dev Mode then names colours, type and spacing
 * the way the Mobile Design System does.
 */
export type FigmaLibrary = "web" | "mobile";

export const FIGMA_LIBRARY_ATTR = "data-figma-ds";

export function figmaLibraryOf(el: Element): FigmaLibrary {
  return el.closest(`[${FIGMA_LIBRARY_ATTR}]`)?.getAttribute(FIGMA_LIBRARY_ATTR) === "mobile"
    ? "mobile"
    : "web";
}

/* Whether Dev Mode is on. A store rather than context: Dev Mode mounts beside
   the prototype, not around it, so there is no shared parent to provide it. */
let inspecting = false;
const listeners = new Set<() => void>();

/** Called by DevMode only. */
export function setInspecting(next: boolean) {
  if (next === inspecting) return;
  inspecting = next;
  listeners.forEach((notify) => notify());
}

function subscribe(notify: () => void) {
  listeners.add(notify);
  return () => {
    listeners.delete(notify);
  };
}

/**
 * True while a dev is inspecting the page. Anything that dismisses itself on
 * a timer must wait while this is true, or it vanishes before it can be
 * selected. `useToastPhase` already does; a hand-rolled toast adds it to its
 * own effect, and the dwell starts over when Dev Mode goes off.
 */
export function useInspecting(): boolean {
  return React.useSyncExternalStore(
    subscribe,
    () => inspecting,
    () => false
  );
}
