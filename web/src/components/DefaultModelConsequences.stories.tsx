import type { Meta, StoryObj } from "@storybook/react-vite";
import { DefaultModelConsequences } from "./DefaultModelConsequences";

const meta = {
  title: "Settings/Default model consequences",
  component: DefaultModelConsequences,
  args: {
    model: "Kimi Code",
    schedules: [
      {
        id: "morning",
        name: "Morning briefing",
        kind: "own",
        model: "DeepSeek",
      },
      { id: "daily", name: "Daily report", kind: "inherits" },
    ],
    onOpen: () => {},
  },
} satisfies Meta<typeof DefaultModelConsequences>;
export default meta;
type Story = StoryObj<typeof meta>;
export const BeforeSaving: Story = {
  args: { onConfirm: () => {}, onCancel: () => {} },
};
export const AfterSaving: Story = { args: { summary: true } };
export const NoSchedules: Story = {
  args: { schedules: [], onConfirm: () => {} },
};
export const Unavailable: Story = {
  args: { schedules: "unavailable", onConfirm: () => {} },
};
