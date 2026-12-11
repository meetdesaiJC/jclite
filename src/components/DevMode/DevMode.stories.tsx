import type { Meta, StoryObj } from "@storybook/react-vite";
import { DevMode } from "./DevMode";
import { Button } from "@/components/Button";
import { Tag } from "@/components/Tag";
import { Toggle } from "@/components/Toggle";
import { IconPhone, IconSearch, IconTrash } from "@/components/Icon";

const meta = {
  title: "Components/DevMode",
  component: DevMode,
  parameters: { layout: "fullscreen" },
} satisfies Meta<typeof DevMode>;

export default meta;
type Story = StoryObj<typeof meta>;

/** A small screen to inspect: click the call button, an icon, or the card. */
function Sample() {
  return (
    <div className="flex max-w-md flex-col gap-4 p-8">
      <div className="flex items-center gap-3 rounded-lg border border-line p-4">
        <IconSearch size={20} className="text-muted-foreground" />
        <span className="flex-1 text-paragraph-md text-foreground">(909) 786-2014</span>
        <Tag size="sm" color="red">
          Missed
        </Tag>
      </div>
      <div className="flex gap-2">
        <Button variant="grey-outline" size="sm" leftIcon={<IconPhone size={16} />}>
          Call
        </Button>
        <Button variant="error-grey-outline" size="sm" leftIcon={<IconTrash size={16} />}>
          Delete
        </Button>
      </div>
      <Toggle label="Recording" defaultChecked />
    </div>
  );
}

export const On: Story = {
  args: { defaultEnabled: true },
  render: (args) => (
    <>
      <Sample />
      <DevMode {...args} />
    </>
  ),
};

export const Off: Story = {
  args: { defaultEnabled: false },
  render: (args) => (
    <>
      <Sample />
      <DevMode {...args} />
    </>
  ),
};
