import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import type { AIOffer } from "../app/onboardingConfig";
import { currentLanguage } from "../i18n";
import { AIOfferList, type AIOption, suggestionOf } from "./AIOfferList";
import { Button } from "./Primitives";

// The onboarding AI step's option list for each site offer
// (proto-admin-server-onboarding r3–r4, "Ehdotus ja lista"). Each open row
// holds a stand-in button instead of a real sign-in; no host is involved.
function Offer({ offer }: { offer: AIOffer }) {
  const [choice, setChoice] = useState<AIOption>(
    suggestionOf(offer)?.id ?? "openai-codex",
  );
  return (
    <div style={{ maxWidth: 560 }}>
      <AIOfferList
        offer={offer}
        choice={choice}
        onChoose={setChoice}
        body={(o) => (
          <Button
            size="row"
            variant="secondary"
            label={
              currentLanguage() !== "fi"
                ? o.key
                  ? "Save key"
                  : "Sign in…"
                : o.key
                  ? "Tallenna avain"
                  : "Kirjaudu…"
            }
            onPress={() => {}}
          />
        )}
      />
    </div>
  );
}

const meta = {
  title: "Production/Onboarding AI offer",
  component: Offer,
  parameters: {
    docs: {
      description: {
        component:
          "Käyttöönoton AI-vaiheen vaihtoehdot sivuston tarjouksen mukaan: kaikki rinnakkain, tai sivuston ehdotus ja › Käytä muuta AI-palvelua.",
      },
    },
  },
} satisfies Meta<typeof Offer>;
export default meta;
type Story = StoryObj<typeof meta>;

const reveal: Story["play"] = async ({ canvasElement }) => {
  canvasElement
    .querySelector<HTMLButtonElement>('[data-testid="ai-others-toggle"]')
    ?.click();
};

export const All: Story = { args: { offer: "all" } };
export const ChatGPT: Story = { args: { offer: "openai-codex" } };
export const Claude: Story = { args: { offer: "claude-bridge" } };
export const OpenAIKey: Story = { args: { offer: "openai" } };
export const AnthropicKey: Story = { args: { offer: "anthropic" } };
export const DeepSeekKey: Story = { args: { offer: "deepseek" } };
export const ChatGPTOthersRevealed: Story = {
  args: { offer: "openai-codex" },
  play: reveal,
};
export const DeepSeekKeyOthersRevealed: Story = {
  args: { offer: "deepseek" },
  play: reveal,
};
export const ClaudeOthersRevealedNarrow: Story = {
  args: { offer: "claude-bridge" },
  play: reveal,
  parameters: { viewport: { defaultViewport: "mobile1" } },
};
