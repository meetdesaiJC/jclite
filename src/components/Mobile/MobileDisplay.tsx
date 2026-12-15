import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";
import { useToastPhase } from "@/components/Toast/useToastPhase";
import { mobileDs } from "./figmaNodes";
import { MobileIcon, type MobileIconName } from "./MobileIcon";

const mobileAvatarVariants = cva("flex shrink-0 items-center justify-center rounded-full", {
  variants: {
    size: {
      xs: "size-6 text-mobile-caption",
      md: "size-10 text-mobile-body-md",
      lg: "size-[72px] font-display text-mobile-display",
    },
    tone: {
      neutral: "bg-muted text-disabled-fg",
      /** A teammate — whoever sent or owns the conversation. */
      agent: "bg-mobile-agent-bg text-mobile-agent-fg",
    },
  },
  defaultVariants: { size: "md", tone: "neutral" },
});

/** Initials in a circle, or the person glyph when there's no name to take them from. */
export function MobileAvatar({
  initials,
  size,
  tone,
  className,
}: VariantProps<typeof mobileAvatarVariants> & { initials?: string; className?: string }) {
  return (
    <span
      {...mobileDs("MobileAvatar", { size: size ?? "md", color: tone ?? "neutral" })}
      className={cn(mobileAvatarVariants({ size, tone }), className)}
    >
      {initials ?? <MobileIcon name="user" size={size === "xs" ? 16 : size === "lg" ? 24 : 20} />}
    </span>
  );
}

export type MobileCallType = "outbound" | "missed" | "voicemail";

const CALL_TYPE: Record<MobileCallType, { icon: MobileIconName; color: string }> = {
  outbound: { icon: "phone-outgoing", color: "text-brand" },
  missed: { icon: "phone-off", color: "text-error" },
  voicemail: { icon: "voicemail-drop", color: "text-brand" },
};

const CALL_TYPE_SIZE = {
  xs: { box: "size-4", icon: 16 },
  sm: { box: "size-10", icon: 20 },
  lg: { box: "size-14", icon: 24 },
} as const;

/** What kind of call a row is, as an icon on a grey disc. */
export function MobileCallTypeAvatar({
  type,
  size = "sm",
  className,
}: {
  type: MobileCallType;
  size?: keyof typeof CALL_TYPE_SIZE;
  className?: string;
}) {
  return (
    <span
      {...mobileDs("MobileCallTypeAvatar", { type, size })}
      className={cn(
        "flex shrink-0 items-center justify-center rounded-full bg-secondary-bg",
        CALL_TYPE_SIZE[size].box,
        CALL_TYPE[type].color,
        className
      )}
    >
      <MobileIcon name={CALL_TYPE[type].icon} size={CALL_TYPE_SIZE[size].icon} />
    </span>
  );
}

/** A small outlined label with an optional icon: "Outbound call". */
export function MobileTag({
  icon,
  children,
  className,
}: {
  icon?: MobileIconName;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <span
      {...mobileDs("MobileTag", { color: "Neutral", outline: true })}
      className={cn(
        "inline-flex h-5 items-center gap-1 rounded-sm border border-border bg-white px-1 text-paragraph-sm text-mobile-tag-fg",
        className
      )}
    >
      {icon ? <MobileIcon name={icon} size={16} /> : null}
      {children}
    </span>
  );
}

export interface MobileToastProps {
  open: boolean;
  /** Called when the dwell runs out. Set `open` false in response. */
  onClose: () => void;
  title: React.ReactNode;
  /** Second line: the way forward. */
  children?: React.ReactNode;
  /** Stay up until `open` goes false. Default `false`. */
  persistent?: boolean;
  className?: string;
}

/**
 * The app's error toast — the Mobile Design System's "Alerts", Type=danger.
 * Same motion and dwell as the web Toast, but no ✕: on a phone it leaves by
 * itself. Sits 52px down, over the app bar, 16px from each edge.
 */
export function MobileToast({
  open,
  onClose,
  title,
  children,
  persistent = false,
  className,
}: MobileToastProps) {
  const { phase, ref } = useToastPhase<HTMLDivElement>({ open, onClose, persistent });
  if (!phase) return null;
  return (
    <div
      ref={ref}
      role="alert"
      data-state={phase}
      {...mobileDs("MobileToast", { type: "danger" })}
      className={cn(
        "toast-panel absolute inset-x-4 top-[52px] z-50 flex items-start gap-2 rounded-md border-2 border-error-border bg-error-secondary px-4 py-3 shadow-mobile-2-up",
        className
      )}
    >
      <MobileIcon name="circle-x-filled" size={20} className="shrink-0 text-error-icon" />
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <p className="text-mobile-heading-3 break-words text-foreground">{title}</p>
        {children ? <p className="text-paragraph-sm break-words text-muted-foreground">{children}</p> : null}
      </div>
    </div>
  );
}
