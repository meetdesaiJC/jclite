import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";
import { mobileDs } from "./figmaNodes";
import { MobileIcon, type MobileIconName } from "./MobileIcon";

/*
 * The phone's controls. Each forwards its props to the element itself and
 * mutes on `data-locked`, so a licence lock can wrap one without restyling it.
 */

type ButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement>;

/** A 48px tap target around a 24px icon; only the inner 40px tints. */
export const MobileIconButton = React.forwardRef<
  HTMLButtonElement,
  ButtonProps & { icon: MobileIconName; "aria-label": string }
>(({ icon, className, ...props }, ref) => (
  <button
    ref={ref}
    type="button"
    {...mobileDs("MobileIconButton", { icon })}
    className={cn(
      "group/icon flex size-12 shrink-0 items-center justify-center text-foreground outline-none data-[locked=true]:text-disabled-fg",
      className
    )}
    {...props}
  >
    <span className="flex size-10 items-center justify-center rounded-sm transition-colors group-hover/icon:bg-secondary-bg group-focus-visible/icon:ring-2 group-focus-visible/icon:ring-brand/24 group-data-[locked=true]/icon:bg-transparent">
      <MobileIcon name={icon} size={24} />
    </span>
  </button>
));
MobileIconButton.displayName = "MobileIconButton";

const mobileButtonVariants = cva(
  "inline-flex h-10 items-center justify-center gap-2 rounded-sm px-4 text-label-md whitespace-nowrap outline-none transition-colors focus-visible:ring-2 focus-visible:ring-brand/24",
  {
    variants: {
      variant: {
        primary:
          "bg-brand text-white hover:bg-brand-hover data-[locked=true]:bg-disabled-bg data-[locked=true]:text-disabled-fg",
        "blue-secondary":
          "border border-brand bg-white text-brand hover:bg-brand-subtle data-[locked=true]:border-line data-[locked=true]:bg-white data-[locked=true]:text-disabled-fg",
      },
    },
    defaultVariants: { variant: "primary" },
  }
);

export const MobileButton = React.forwardRef<
  HTMLButtonElement,
  ButtonProps & VariantProps<typeof mobileButtonVariants> & { icon?: MobileIconName }
>(({ variant, icon, className, children, ...props }, ref) => (
  <button
    ref={ref}
    type="button"
    {...mobileDs("MobileButton", { variant: variant ?? "primary", icon })}
    className={cn(mobileButtonVariants({ variant }), className)}
    {...props}
  >
    {icon ? <MobileIcon name={icon} size={20} /> : null}
    {children}
  </button>
));
MobileButton.displayName = "MobileButton";

/** A text button with no box: "+ Add Contact", "Add notes". */
export const MobileInlineButton = React.forwardRef<
  HTMLButtonElement,
  ButtonProps & { icon?: MobileIconName }
>(({ icon, className, children, ...props }, ref) => (
  <button
    ref={ref}
    type="button"
    {...mobileDs("MobileInlineButton", { icon })}
    className={cn(
      "inline-flex items-center gap-1 text-label-md text-brand outline-none focus-visible:underline data-[locked=true]:text-disabled-fg",
      className
    )}
    {...props}
  >
    {icon ? <MobileIcon name={icon} size={20} /> : null}
    {children}
  </button>
));
MobileInlineButton.displayName = "MobileInlineButton";

export interface MobileTabItem {
  key: string;
  label: React.ReactNode;
  /** Drawn but doesn't open — nothing behind it to show. */
  inert?: boolean;
}

/** Equal underline tabs. Inset 16px from the screen edge unless `fullWidth`. */
export function MobileTabs({
  items,
  value,
  onChange,
  fullWidth,
  className,
}: {
  items: MobileTabItem[];
  value: string;
  onChange: (key: string) => void;
  fullWidth?: boolean;
  className?: string;
}) {
  const cell =
    "relative flex h-full min-w-0 flex-1 items-center justify-center gap-1 text-label-md whitespace-nowrap";
  return (
    <div
      role="tablist"
      {...mobileDs("MobileTabs", { count: items.length })}
      className={cn("flex h-[43px] shrink-0 border-b border-line bg-white", !fullWidth && "px-4", className)}
    >
      {items.map((item) => {
        if (item.inert) {
          return (
            <span key={item.key} aria-hidden className={cn(cell, "cursor-default text-muted-foreground")}>
              {item.label}
            </span>
          );
        }
        const active = item.key === value;
        return (
          <button
            key={item.key}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(item.key)}
            className={cn(
              cell,
              "outline-none transition-colors duration-base focus-visible:bg-secondary-bg",
              active ? "text-brand" : "text-muted-foreground"
            )}
          >
            {item.label}
            {active ? <span className="absolute inset-x-0 -bottom-px h-0.5 bg-brand" /> : null}
          </button>
        );
      })}
    </div>
  );
}

export function MobileSearchField({
  placeholder,
  value,
  onChange,
  className,
}: {
  placeholder: string;
  value: string;
  onChange: (value: string) => void;
  className?: string;
}) {
  return (
    <label
      {...mobileDs("MobileSearchField")}
      className={cn(
        "flex h-12 min-w-0 flex-1 items-center gap-3 rounded-full border border-line bg-white px-4 transition-colors focus-within:border-brand",
        className
      )}
    >
      <MobileIcon name="search" size={24} className="shrink-0 text-muted-foreground" />
      <input
        type="search"
        placeholder={placeholder}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        aria-label={placeholder}
        className="w-full min-w-0 bg-transparent text-paragraph-lg text-foreground outline-none placeholder:text-disabled-fg"
      />
    </label>
  );
}
