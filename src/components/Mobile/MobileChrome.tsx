import * as React from "react";
import { cn } from "@/lib/utils";
import { mobileDs } from "./figmaNodes";
import { MobileIcon, type MobileIconName } from "./MobileIcon";

/** iOS status bar with the Dynamic Island. Decorative: a phone reads as a phone. */
export function MobileStatusBar({ className }: { className?: string }) {
  return (
    <div
      aria-hidden
      {...mobileDs("MobileStatusBar")}
      className={cn("relative h-14 w-full shrink-0 bg-white text-foreground", className)}
    >
      {/* 16/21 semibold is iOS's own clock type, not a step on our scale. */}
      <span className="absolute top-4 left-[41px] w-[54px] text-center text-[16px] leading-[21px] font-semibold">
        9:41
      </span>
      <span className="absolute top-2.5 left-1/2 h-[37px] w-[125px] -translate-x-1/2 rounded-full bg-foreground" />
      <svg viewBox="0 0 79 13" className="absolute top-[22px] right-[28px] h-[13px] w-[79px] fill-current">
        <path d="M10 3C10 2.44772 10.4477 2 11 2H12C12.5523 2 13 2.44772 13 3V11C13 11.5523 12.5523 12 12 12H11C10.4477 12 10 11.5523 10 11V3ZM15 1C15 0.447715 15.4477 0 16 0H17C17.5523 0 18 0.447715 18 1V11C18 11.5523 17.5523 12 17 12H16C15.4477 12 15 11.5523 15 11V1ZM5 6.5C5 5.94772 5.44772 5.5 6 5.5H7C7.55228 5.5 8 5.94772 8 6.5V11C8 11.5523 7.55228 12 7 12H6C5.44772 12 5 11.5523 5 11V6.5ZM0 9C0 8.44772 0.447715 8 1 8H2C2.55228 8 3 8.44772 3 9V11C3 11.5523 2.55228 12 2 12H1C0.447715 12 0 11.5523 0 11V9Z" />
        <path d="M32.1152 8.91895C33.535 7.69339 35.6144 7.69352 37.0342 8.91895C37.1056 8.98488 37.1474 9.07847 37.1494 9.17676C37.1514 9.275 37.1136 9.36963 37.0449 9.43848L34.8213 11.7285C34.7562 11.7958 34.6678 11.8339 34.5752 11.834C34.4825 11.834 34.3933 11.7958 34.3281 11.7285L32.1045 9.43848C32.0359 9.3696 31.998 9.27496 32 9.17676C32.002 9.07847 32.0437 8.98483 32.1152 8.91895ZM29.1094 6.17871C32.1685 3.27412 36.9058 3.27412 39.9648 6.17871C40.0339 6.24682 40.0732 6.34049 40.0742 6.43848C40.0751 6.53636 40.0373 6.63075 39.9697 6.7002L38.6846 8.02539C38.5521 8.16068 38.338 8.16398 38.2021 8.03223C37.1977 7.10381 35.8912 6.58982 34.5361 6.58984C33.1818 6.59042 31.876 7.10432 30.8721 8.03223C30.7362 8.16398 30.5221 8.16074 30.3896 8.02539L29.1045 6.7002C29.0367 6.63084 28.9992 6.53641 29 6.43848C29.0009 6.34051 29.0404 6.24681 29.1094 6.17871ZM26.1074 3.44238C30.7993 -1.14723 38.2007 -1.14716 42.8926 3.44238C42.9605 3.51057 42.9994 3.60393 43 3.70117C43.0005 3.79826 42.9625 3.89204 42.8955 3.96094L41.6094 5.28613C41.4768 5.42211 41.2616 5.42382 41.127 5.29004C39.3393 3.55527 36.9666 2.588 34.5 2.58789C32.0334 2.58801 29.6608 3.55527 27.873 5.29004C27.7385 5.42393 27.523 5.42228 27.3906 5.28613L26.1035 3.96094C26.0365 3.89201 25.9995 3.79823 26 3.70117C26.0006 3.60393 26.0395 3.51052 26.1074 3.44238Z" />
        <path d="M51 4C51 1.79086 52.7909 0 55 0H72C74.2091 0 76 1.79086 76 4V9C76 11.2091 74.2091 13 72 13H55C52.7909 13 51 11.2091 51 9V4ZM77 5V9.22034C77.8491 8.86291 78.4012 8.0314 78.4012 7.11017C78.4012 6.18894 77.8491 5.35744 77 5" />
      </svg>
    </div>
  );
}

/** The bar at the foot of an iPhone screen. Floats over content, takes no taps. */
export function MobileHomeIndicator({ className }: { className?: string }) {
  return (
    <div
      aria-hidden
      {...mobileDs("MobileHomeIndicator")}
      className={cn(
        "pointer-events-none absolute inset-x-0 bottom-0 z-30 flex h-[34px] items-end justify-center pb-2",
        className
      )}
    >
      <span className="h-[5px] w-[134px] rounded-full bg-foreground" />
    </div>
  );
}

/** A count on an icon: "99+". */
export function MobileNumberBadge({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <span
      {...mobileDs("MobileNumberBadge", { size: "Small" })}
      className={cn(
        "flex h-4 min-w-4 items-center justify-center rounded-full bg-error px-1 text-label-sm text-white",
        className
      )}
    >
      {children}
    </span>
  );
}

export interface MobileNavItem {
  id: string;
  label: string;
  icon: MobileIconName;
  badge?: string;
  /** Drawn but doesn't open — a prototype with nothing behind that tab. */
  inert?: boolean;
}

/**
 * The app's bottom navigation: full width, flat, five equal tabs. The active
 * one is blue and Medium — there is no pill behind it.
 */
export function MobileBottomNav({
  items,
  value,
  onChange,
  className,
}: {
  items: MobileNavItem[];
  value: string;
  onChange: (id: string) => void;
  className?: string;
}) {
  return (
    <nav
      aria-label="Mobile app"
      {...mobileDs("MobileBottomNav", { active: value })}
      className={cn(
        "relative z-10 flex h-[88px] shrink-0 items-start gap-1 bg-white px-2 pb-4 shadow-mobile-1-up",
        className
      )}
    >
      {items.map((item) => {
        const active = item.id === value;
        const cell = cn(
          "flex min-w-0 flex-1 flex-col items-center gap-1 pt-3 pb-4",
          active ? "text-label-sm text-brand" : "text-paragraph-sm text-muted-foreground"
        );
        const content = (
          <>
            <span className="relative">
              <MobileIcon name={item.icon} size={24} />
              {item.badge ? (
                <MobileNumberBadge className="absolute -top-1 left-[19px]">{item.badge}</MobileNumberBadge>
              ) : null}
            </span>
            {item.label}
          </>
        );
        return item.inert ? (
          <div key={item.id} aria-hidden className={cn(cell, "cursor-default")}>
            {content}
          </div>
        ) : (
          <button
            key={item.id}
            type="button"
            aria-current={active ? "page" : undefined}
            onClick={() => onChange(item.id)}
            className={cn(
              cell,
              "rounded-md outline-none transition-colors duration-base focus-visible:ring-2 focus-visible:ring-brand/24"
            )}
          >
            {content}
          </button>
        );
      })}
    </nav>
  );
}

/**
 * The 64px row under the status bar. `title` alone is a page ("Recents", in
 * the display face); with `leading` it is a pushed screen, and `children`
 * fills the middle.
 */
export function MobileAppBar({
  title,
  leading,
  trailing,
  children,
  className,
}: {
  title?: string;
  leading?: React.ReactNode;
  trailing?: React.ReactNode;
  children?: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      {...mobileDs("MobileAppBar", { type: title ? "page-title" : "nested" })}
      className={cn("flex h-16 shrink-0 items-center bg-white px-1 py-2", className)}
    >
      {leading}
      {title ? (
        <h2 className="font-display min-w-0 flex-1 truncate pl-3 text-mobile-display text-foreground">{title}</h2>
      ) : (
        <div className="flex min-w-0 flex-1 items-center gap-2">{children}</div>
      )}
      {trailing}
    </div>
  );
}
