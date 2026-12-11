import type { Meta, StoryObj } from "@storybook/react-vite";
import { Canvas, type CanvasFrame, type CanvasSection } from "./Canvas";

const meta = {
  title: "Components/Canvas",
  component: Canvas,
  parameters: { layout: "fullscreen" },
} satisfies Meta<typeof Canvas>;

export default meta;
type Story = StoryObj<typeof meta>;

const phone = (
  id: string,
  title: string,
  description?: string,
): CanvasFrame => ({
  id,
  title,
  description,
  src: "#",
  width: 423,
  height: 900,
});

const SECTIONS: CanvasSection[] = [
  {
    id: "mobile",
    title: "JustCall mobile app · Lite",
    description: "What a Lite member can and can't do on the phone.",
    frames: [
      { ...phone("recents", "Recents"), status: "existing" },
      {
        ...phone("details", "Call details", "Trigger: tapping a call"),
        status: "changed",
      },
      {
        ...phone("locked", "Call locked", "Trigger: tapping Call"),
        status: "new",
        notes: ["Tapping a locked control shows an error toast."],
      },
    ],
  },
  {
    id: "web",
    title: "Web app · Admin",
    frames: [
      { id: "dash", title: "Dashboard", src: "#", width: 1440, height: 900 },
      { id: "team", title: "Team members", src: "#", width: 1440, height: 900 },
    ],
  },
];

/** Placeholder frames, so the story shows the board without loading a prototype. */
export const Default: Story = {
  args: {
    title: "Non-calling licenses",
    sections: SECTIONS,
    onBack: () => {},
    renderFrame: (frame) => (
      <div className="flex size-full items-center justify-center bg-secondary-bg text-heading-xxl text-muted-foreground">
        {frame.title}
      </div>
    ),
  },
};
