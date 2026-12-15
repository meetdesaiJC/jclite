import * as React from "react";
import { cn } from "@/lib/utils";
import { dsAttrs } from "@/lib/devMode";
import { Alert, type AlertProps } from "@/components/Alert";
import { useToastPhase } from "./useToastPhase";

/**
 * Toast — a short confirmation that floats over the page after an action
 * lands somewhere else ("3 team members invited" once the admin is back on the list).
 *
 * It is an `Alert` in the `.toast-panel` motion from base.css: rises in at
 * `moderate`, lifts away at `base`. It dismisses itself after a reading pause
 * and on its ✕; either way it reports through `onClose`, and the caller flips
 * `open`, so the exit always plays.
 */

export interface ToastProps {
  open: boolean;
  /** Called on ✕ and when the dwell runs out. Set `open` false in response. */
  onClose: () => void;
  /** Bold one-liner, e.g. "1 team member invited". */
  title: React.ReactNode;
  /** Optional second line. */
  children?: React.ReactNode;
  variant?: AlertProps["variant"];
  /** Stay up until dismissed. Default `false`. */
  persistent?: boolean;
  /** Positions the toast. Default: top-right, just below the GlobalHeader. */
  className?: string;
}

export function Toast({
  open,
  onClose,
  title,
  children,
  variant = "success",
  persistent = false,
  className,
}: ToastProps) {
  const { phase, ref } = useToastPhase<HTMLDivElement>({ open, onClose, persistent });

  if (!phase) return null;

  return (
    <div
      ref={ref}
      role="status"
      data-state={phase}
      {...dsAttrs("Toast", { variant, persistent })}
      // Below the 60px GlobalHeader, never over it: the header carries the
      // admin's status, profile and live-call controls.
      className={cn("toast-panel fixed top-[72px] right-6 z-50 w-max max-w-[min(100vw-48px,360px)]", className)}
    >
      <Alert variant={variant} title={title} onClose={onClose} className="shadow-300">
        {children}
      </Alert>
    </div>
  );
}
