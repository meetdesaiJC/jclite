import * as React from "react";
import { MOBILE_ICONS } from "./mobileIcons.generated";

export type MobileIconName = keyof typeof MOBILE_ICONS;
export type MobileIconSize = 16 | 20 | 24;

export interface MobileIconProps extends React.SVGProps<SVGSVGElement> {
  name: MobileIconName;
  /** Each size is its own drawing in Figma — pick one, don't CSS-scale. */
  size?: MobileIconSize;
}

/**
 * MobileIcon — an icon from the Mobile Design System's Iconography page.
 *
 * A set of its own rather than more names in `@/components/Icon`: the phone
 * library draws some icons the web one doesn't have (dialpad, the voicemail
 * reel, the round SMS bubble), and Dev Mode has to send a dev to the mobile
 * file. `data-icon-set` is how it tells the two apart.
 */
export function MobileIcon({ name, size = 24, ...props }: MobileIconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox={`0 0 ${size} ${size}`}
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      data-icon={name}
      data-icon-size={size}
      data-icon-set="mobile"
      {...props}
    >
      {MOBILE_ICONS[name].paths[size]}
    </svg>
  );
}

/** What Dev Mode shows for a mobile icon, or undefined for an unknown slug. */
export function mobileIconMeta(slug: string) {
  if (!(slug in MOBILE_ICONS)) return undefined;
  const { name, figma } = MOBILE_ICONS[slug as MobileIconName];
  return { name, figma };
}
