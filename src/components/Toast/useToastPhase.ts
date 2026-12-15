import * as React from "react";
import { DURATION } from "@/lib/motion";
import { useInspecting } from "@/lib/devMode";

// How long it stays up. A dwell, not a transition, so it isn't on the motion
// scale: long enough to read three or four words, short enough not to linger.
const TOAST_DWELL_MS = 4000;

export type ToastPhase = "entering" | "open" | "exiting";

/**
 * The lifecycle every toast shares, web or mobile: enter, wait out the
 * dwell, report through `onClose`, and stay mounted until the exit has
 * played. The dwell holds while Dev Mode is on, so a dev can inspect the
 * toast for as long as they need. Put `phase` on `data-state` beside the `.toast-panel` class.
 */
export function useToastPhase<T extends HTMLElement>({
  open,
  onClose,
  persistent,
}: {
  open: boolean;
  onClose: () => void;
  persistent: boolean;
}): { phase: ToastPhase | null; ref: React.RefObject<T | null> } {
  const [phase, setPhase] = React.useState<ToastPhase | null>(open ? "entering" : null);
  const ref = React.useRef<T>(null);
  const inspecting = useInspecting();

  React.useEffect(() => {
    if (open) {
      // Leave an already-open toast alone: mounted with `open` true, the
      // layout effect below has moved it to "open" by the time this runs,
      // and resetting it would strand it at "entering" — invisible.
      setPhase((current) => (current === "open" ? current : "entering"));
      return;
    }
    setPhase((current) => (current ? "exiting" : null));
    const timer = window.setTimeout(() => setPhase(null), DURATION.base);
    return () => window.clearTimeout(timer);
  }, [open]);

  // Commit the start state, then move to "open" so there is something to
  // transition from. Reading layout forces the start styles to apply before
  // the switch — unlike waiting a frame, this also works in a background tab,
  // where frames don't run and the toast would sit invisible.
  React.useLayoutEffect(() => {
    if (phase !== "entering") return;
    void ref.current?.offsetWidth;
    setPhase("open");
  }, [phase]);

  React.useEffect(() => {
    if (!open || persistent || inspecting) return;
    const timer = window.setTimeout(onClose, TOAST_DWELL_MS);
    return () => window.clearTimeout(timer);
  }, [open, persistent, inspecting, onClose]);

  return { phase, ref };
}
