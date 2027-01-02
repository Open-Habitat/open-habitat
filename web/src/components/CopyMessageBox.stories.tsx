import type { Meta, StoryObj } from "@storybook/react";
import { CopyMessageBox } from "./CopyMessageBox";

const message = {
  head: "Hello Mirva,\n\nplease approve Habitat's Microsoft 365 application for our organisation.\n\n",
  url: "https://login.microsoftonline.com/11111111-2222-4333-8444-555555555555/v2.0/adminconsent?client_id=aaaaaaaa-0001-4000-8000-000000000001&scope=openid%20profile%20offline_access%20User.Read",
  tail: "\n\nThe level is Read only. Agents can read mail, Teams messages, calendar, contacts and files, but cannot change or send anything.\n\nBest regards,\nAlex",
};

const meta = {
  title: "Conversation/Copy message",
  component: CopyMessageBox,
  args: { message },
} satisfies Meta<typeof CopyMessageBox>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Light: Story = { globals: { theme: "light" } };
export const Dark: Story = { globals: { theme: "dark" } };
export const Contrast: Story = { globals: { theme: "contrast" } };
export const WithoutLink: Story = {
  args: { message: { head: "A plain message with no link to copy." } },
};
export const Phone: Story = {
  render: (args) => (
    <div style={{ width: 390, maxWidth: "100%", padding: 12 }}>
      <CopyMessageBox {...args} />
    </div>
  ),
};
