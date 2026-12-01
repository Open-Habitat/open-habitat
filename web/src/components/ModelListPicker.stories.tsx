import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { ComposerModelPicker } from "./ComposerModelPicker";
import { type ListPick, ModelListPicker } from "./ModelListPicker";
import type { ModelChoice, PiProvider } from "./ModelPicker";

const levels = ["off", "low", "medium", "high"];
const models: ModelChoice[] = [
  { id: "gpt-6-astra", name: "GPT-6 Astra" },
  { id: "gpt-6-sol", name: "GPT-6 Sol" },
  { id: "gpt-6-luna", name: "GPT-6 Luna" },
  { provider: "claude-bridge", id: "claude-opus-5-5", name: "Claude Opus 5.5" },
  {
    provider: "claude-bridge",
    id: "claude-sonnet-5-5",
    name: "Claude Sonnet 5.5",
  },
  { provider: "anthropic", id: "claude-opus-5-5", name: "Claude Opus 5.5" },
  { provider: "deepseek", id: "deepseek-chat", name: "DeepSeek Chat" },
].map((m) => ({ ...m, thinking_levels: levels }) as ModelChoice);

const meta = {
  title: "Conversation/Model picker, one list",
  component: ModelListPicker,
  args: {
    models,
    ready: (_provider: PiProvider): boolean => true,
    selected: { provider: "claude-bridge", model: "claude-sonnet-5-5" },
    thinking: "medium",
    onSelect: () => {},
    onThinking: () => {},
    onCommit: () => {},
  },
} satisfies Meta<typeof ModelListPicker>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Connected: Story = {};
export const ClaudeUnconfirmed: Story = {
  args: { ready: (p: PiProvider) => p !== "claude-bridge" },
};
export const NothingConnected: Story = { args: { models: [] } };
export const Composer: Story = {
  render: function ListStory(args) {
    const [selected, setSelected] = useState<ListPick | undefined>(
      args.selected,
    );
    const [thinking, setThinking] = useState(args.thinking);
    const model = selected
      ? `${selected.provider}/${selected.model}`
      : undefined;
    return (
      <div className="ah-crow" style={{ paddingTop: 560 }}>
        <ComposerModelPicker model={model} thinking={thinking} models={models}>
          {(close) => (
            <ModelListPicker
              {...args}
              selected={selected}
              thinking={thinking}
              onSelect={setSelected}
              onThinking={setThinking}
              onCommit={close}
            />
          )}
        </ComposerModelPicker>
      </div>
    );
  },
};
