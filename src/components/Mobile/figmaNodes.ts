import { dsAttrs } from "@/lib/devMode";

/**
 * Where each component lives in the Mobile Design System file. Dev Mode turns
 * these into the "Open in Mobile Design System" link.
 */
const NODES = {
  MobileAppBar: "613:19684",
  MobileAvatar: "757:37479",
  MobileBottomNav: "744:7390",
  MobileButton: "413:404",
  MobileCallTypeAvatar: "757:37700",
  MobileHomeIndicator: "657:11700",
  MobileIconButton: "423:7608",
  MobileInlineButton: "648:4678",
  MobileNumberBadge: "835:1018",
  MobileSearchField: "746:12059",
  MobileStatusBar: "657:11528",
  MobileTabs: "85:827",
  MobileTag: "755:25847",
  MobileToast: "961:1694",
} as const;

export function mobileDs(
  name: keyof typeof NODES,
  props?: Parameters<typeof dsAttrs>[1]
) {
  return dsAttrs(name, props, { ds: "mobile", node: NODES[name] });
}
