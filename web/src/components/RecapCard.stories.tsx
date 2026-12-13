import type { Meta, StoryObj } from "@storybook/react";
import { ConversationTimeline, UserMessage } from "./Conversation";
import { ConversationFrame, ConversationStream } from "./ConversationFrame";
import { RecapCard } from "./RecapCard";

const message = "Miten kirjautumisen paluureitti toimii?";
const messageId = "synthetic_entry";

const meta = {
  title: "Production/Conversation recap",
  component: RecapCard,
  decorators: [
    (Story) => (
      <ConversationFrame>
        <ConversationStream>
          <ConversationTimeline
            state="ready"
            items={[
              {
                id: messageId,
                kind: "user",
                content: <UserMessage sourceText={message} onCopy={() => {}} />,
              },
            ]}
            recap={{ after: messageId, content: <Story /> }}
            onJumpToLatest={() => {}}
          />
        </ConversationStream>
      </ConversationFrame>
    ),
  ],
} satisfies Meta<typeof RecapCard>;
export default meta;
type Story = StoryObj<typeof meta>;
const recap = {
  recap:
    "Keskustelussa selvitettiin kirjautumisen paluureitti. Testit läpäisivät paikallisen ajon.",
  next: "Tarkista toiminta selaimessa",
  through: messageId,
  generated_at: 1750000000000,
};
export const Current: Story = {
  args: {
    recap,
    // The conversation went quiet 12 minutes before the shown moment.
    latestAt: new Date(1750000000000 - 12 * 60000).toISOString(),
    now: 1750000000000,
    pending: false,
    error: false,
    unavailable: false,
    onRequest: () => {},
  },
};
export const Automatic: Story = {
  args: {
    ...Current.args,
    recap: { ...recap, trigger: "automatic" },
    onDismiss: () => {},
  },
};
// An outdated recap the person asked for: its text is gone, the request stays.
export const Outdated: Story = {
  args: { ...Current.args, recap: null, onDismiss: () => {} },
};
export const Working: Story = {
  args: {
    ...Automatic.args,
    unavailable: true,
    unavailableReason: "Odota agentin vuoron päättymistä.",
  },
};
export const Generating: Story = {
  args: { ...Current.args, recap: null, pending: true },
};
export const Failure: Story = { args: { ...Current.args, error: true } };
