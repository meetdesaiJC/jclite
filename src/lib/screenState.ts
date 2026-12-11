/**
 * Deep links into a prototype's screens and states.
 *
 * A prototype's screens live in React state, so the only way to see "call
 * details, disposition picker open" was to click there from the start. A
 * screen can now also be named in the URL hash — `#mobile-lite?tab=recents&call=r3`
 * — and a prototype reads it as its *starting* state. That is what lets the
 * Canvas show every screen side by side, and lets a dev open one directly.
 *
 * The params are read once, at load. After the prototype's first render they
 * are spent (`consumeScreenParams`), so navigating away and back inside the
 * prototype behaves exactly as it always did instead of snapping back to the
 * linked state.
 */

const paramsOf = (hash: string) =>
  new URLSearchParams(hash.split("?")[1] ?? "");
let SNAPSHOT = paramsOf(
  typeof window === "undefined" ? "" : window.location.hash,
);
let consumed = false;

/**
 * Re-arm the params for a screen opened without a page load — the Canvas
 * switching to prototype mode in place. The caller remounts the prototype.
 */
export function loadScreen(hash: string) {
  SNAPSHOT = paramsOf(hash);
  consumed = false;
}

/**
 * A param that describes the *fixture* for this link rather than a starting
 * state (`full=lite`: every Lite seat taken). Never spent, since the screen
 * reads it on every render; it lasts until another screen is loaded.
 */
export function linkParam(key: string): string | null {
  return SNAPSHOT.get(key);
}

/** The hash's view key, without any screen params: `mobile-lite`. */
export function hashView(): string {
  return window.location.hash.slice(1).split("?")[0];
}

/** A starting-state param from the link this page was opened with. */
export function screenParam(key: string): string | null {
  return consumed ? null : SNAPSHOT.get(key);
}

/** Call once the prototype has mounted in its linked state. */
export function consumeScreenParams() {
  consumed = true;
}

/** Link to a view, optionally in a given screen state. */
export function screenHref(
  view: string,
  params?: Record<string, string>,
): string {
  const query =
    params && Object.keys(params).length
      ? `?${new URLSearchParams(params)}`
      : "";
  return `#${view}${query}`;
}

/**
 * True inside a Canvas frame. Prototype chrome that only makes sense in a
 * real window (the Dev Mode pill, the license switch) stays out of frames.
 */
export const IS_EMBEDDED =
  typeof window !== "undefined" && window.self !== window.top;

/**
 * `locked=<label>` opens what a locked control says when someone acts on it:
 * the "not available with your license" tooltip on the web, the lock toast in
 * the mobile app. Both already open on a click of the locked control, so the
 * link clicks it — the first `[data-locked]` control whose label or text
 * contains `<label>` (any locked control when it's empty). Polls briefly,
 * since the control may land a frame or two after mount.
 */
export function revealLinkedLock() {
  const wanted = SNAPSHOT.get("locked");
  if (wanted === null) return;
  const q = wanted.trim().toLowerCase();
  let tries = 0;
  const tick = () => {
    const controls = Array.from(
      document.querySelectorAll<HTMLElement>('[data-locked="true"]'),
    );
    const match = q
      ? controls.find((el) =>
          (el.getAttribute("aria-label") ?? el.textContent ?? "")
            .toLowerCase()
            .includes(q),
        )
      : controls[0];
    if (match) match.click();
    else if (++tries < 40) window.setTimeout(tick, 50);
  };
  tick();
}
