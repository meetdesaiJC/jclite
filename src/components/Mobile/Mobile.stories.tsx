import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import {
  MobileAppBar,
  MobileAvatar,
  MobileBottomNav,
  MobileButton,
  MobileCallTypeAvatar,
  MobileHomeIndicator,
  MobileIcon,
  MobileIconButton,
  MobileInlineButton,
  MobileSearchField,
  MobileStatusBar,
  MobileTabs,
  MobileTag,
  MobileToast,
  type MobileIconName,
  type MobileNavItem,
} from ".";
import { MOBILE_ICONS } from "./mobileIcons.generated";

/**
 * The JustCall mobile app's parts, from the Figma **Mobile Design System**.
 * Phone screens only — web screens use the components without the prefix.
 */
const meta: Meta = {
  title: "Components/Mobile",
  parameters: { layout: "centered" },
};
export default meta;

type Story = StoryObj;

const NAV: MobileNavItem[] = [
  { id: "contacts", label: "Contacts", icon: "contacts" },
  { id: "recents", label: "Recents", icon: "clock" },
  { id: "dialer", label: "Dialer", icon: "dialpad" },
  { id: "sms", label: "SMS", icon: "message-circle", badge: "99+" },
  { id: "you", label: "You", icon: "user" },
];

/** Everything in place: status bar, page title, search, tabs, nav. */
export const Screen: Story = {
  render: () => {
    const [nav, setNav] = useState("recents");
    const [tab, setTab] = useState("all");
    const [query, setQuery] = useState("");
    return (
      <div
        data-figma-ds="mobile"
        className="relative flex h-[600px] w-[375px] flex-col overflow-hidden border border-line bg-secondary-bg"
      >
        <MobileStatusBar />
        <MobileAppBar
          title="Recents"
          trailing={<MobileIconButton icon="filter" aria-label="Filter" />}
        />
        <div className="flex bg-white px-4 pt-2 pb-3">
          <MobileSearchField placeholder="Search for contact" value={query} onChange={setQuery} />
        </div>
        <MobileTabs
          value={tab}
          onChange={setTab}
          items={[
            { key: "all", label: "All" },
            { key: "missed", label: "Missed" },
            { key: "voicemails", label: "Voicemails" },
          ]}
        />
        <div className="flex-1" />
        <MobileBottomNav items={NAV} value={nav} onChange={setNav} />
        <MobileHomeIndicator />
      </div>
    );
  },
};

/** No ✕: it leaves by itself after the dwell. */
export const Toast: Story = {
  render: () => {
    const [open, setOpen] = useState(true);
    return (
      <div data-figma-ds="mobile" className="relative flex h-[220px] w-[375px] items-end justify-center border border-line p-6">
        <MobileToast open={open} onClose={() => setOpen(false)} title="Not available with your license">
          Contact your admin for access.
        </MobileToast>
        <MobileButton onClick={() => setOpen(true)}>Show toast</MobileButton>
      </div>
    );
  },
};

/** The bottom row is how each looks behind a licence lock. */
export const Controls: Story = {
  render: () => (
    <div data-figma-ds="mobile" className="flex flex-col gap-4">
      {[undefined, true].map((locked) => (
        <div key={String(locked)} className="flex items-center gap-4">
          <MobileButton data-locked={locked}>Call</MobileButton>
          <MobileButton variant="blue-secondary" data-locked={locked}>Send SMS</MobileButton>
          <MobileInlineButton icon="plus" data-locked={locked}>Add Contact</MobileInlineButton>
          <MobileIconButton icon="phone" aria-label="Call" data-locked={locked} />
        </div>
      ))}
    </div>
  ),
};

export const AvatarsAndTags: Story = {
  render: () => (
    <div data-figma-ds="mobile" className="flex items-center gap-4">
      <MobileAvatar size="xs" tone="agent" initials="JS" />
      <MobileAvatar initials="EB" />
      <MobileAvatar />
      <MobileAvatar size="lg" initials="AS" />
      <MobileCallTypeAvatar type="outbound" />
      <MobileCallTypeAvatar type="missed" />
      <MobileCallTypeAvatar type="voicemail" />
      <MobileTag icon="phone-outgoing">Outbound call</MobileTag>
    </div>
  ),
};

/** Each size is its own drawing, so pick one rather than scaling. */
export const Icons: Story = {
  render: () => (
    <div data-figma-ds="mobile" className="grid grid-cols-4 gap-x-8 gap-y-4 text-foreground">
      {(Object.keys(MOBILE_ICONS) as MobileIconName[]).map((name) => (
        <div key={name} className="flex items-center gap-2">
          <MobileIcon name={name} size={16} />
          <MobileIcon name={name} size={20} />
          <MobileIcon name={name} size={24} />
          <span className="text-paragraph-sm text-muted-foreground">{name}</span>
        </div>
      ))}
    </div>
  ),
};
