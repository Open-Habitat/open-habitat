import type { Meta, StoryObj } from "@storybook/react-vite";
import { ChatOnlyMark, ChatOnlyUses } from "./ChatOnlyMark";

const meta = {
  title: "Models/Chat only",
  component: ChatOnlyMark,
} satisfies Meta<typeof ChatOnlyMark>;
export default meta;
type Story = StoryObj<typeof meta>;
export const RouteMark: Story = {
  render: () => (
    <span>
      Kimi Code <ChatOnlyMark />
    </span>
  ),
};
export const InConnectionDialog: Story = { render: () => <ChatOnlyUses /> };
