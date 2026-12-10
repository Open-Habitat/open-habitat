# text/modelListPicker.ts

Generated from web/src/text/modelListPicker.ts; do not edit.

```tsx
import { catalog } from "../i18n";

// The composer's one-list model picker (components/ModelListPicker.tsx and
// app/PiModelList.tsx): every
// connected route's models in one list under the route's name, grouped by
// how the route is paid, as Settings › Tekoäly groups them. Route names and
// the shared model words are in text/models.tsx.
const fi = {
  groups: {
    subscription: "Tilaukset",
    key: "API-avaimet",
  },
  // External service names on the empty picker's quick buttons.
  short: {
    "openai-codex": "ChatGPT",
    "claude-bridge": "Claude",
    "google-ai-ultra": "Google AI Ultra",
    openai: "OpenAI",
    anthropic: "Anthropic",
    deepseek: "DeepSeek",
    google: "Google Gemini",
  },
  addMore: "Lisää tilaus tai avain",
  emptyTitle: "Agentilla ei ole vielä malleja.",
  emptyText:
    "Kytke tilaus tai API-avain, niin sen mallit tulevat tähän. Painike avaa sen kohdan Tekoäly-asetuksissa.",
  allOptions: "Kaikki vaihtoehdot Tekoäly-asetuksissa",
  // The route a disabled section belongs to cannot be used right now.
  claudeUnconfirmed:
    "Kirjautumista ei ole vahvistettu. Kirjaudu uudelleen Tekoäly-asetuksissa.",
};

export const modelListPickerText = catalog(fi, {
  groups: {
    subscription: "Subscriptions",
    key: "API keys",
  },
  short: {
    "openai-codex": "ChatGPT",
    "claude-bridge": "Claude",
    "google-ai-ultra": "Google AI Ultra",
    openai: "OpenAI",
    anthropic: "Anthropic",
    deepseek: "DeepSeek",
    google: "Google Gemini",
  },
  addMore: "Add a subscription or key",
  emptyTitle: "The agent has no models yet.",
  emptyText:
    "Connect a subscription or an API key and its models appear here. A button opens its place in the AI settings.",
  allOptions: "All options in the AI settings",
  claudeUnconfirmed:
    "The sign-in has not been confirmed. Sign in again in the AI settings.",
});

```
