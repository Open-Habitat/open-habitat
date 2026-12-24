# text/modelListPicker.ts

Generated from web/src/text/modelListPicker.ts; do not edit.

```tsx
import { catalog } from "../i18n";

// The shared model picker (components/ModelListPicker.tsx) lists connected
// routes by payment method and server world, as Settings › Tekoäly does.
// Route and account region come from the server's registry; model names
// and supported thinking levels come from Pi's catalog.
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
    "Kytke tilaus tai API-avain Tekoäly-asetuksissa, niin sen mallit tulevat tähän.",
  emptyReason: {
    paused:
      "Ylläpitäjä on keskeyttänyt käytettävissä olevat AI-palvelut. Pyydä ylläpitäjää sallimaan jokin niistä.",
    unknown:
      "AI-palveluiden käyttörajoja ei voitu tarkistaa. Yritä uudelleen tai pyydä ylläpitäjältä apua.",
    not_set_up:
      "Tähän käyttöön ei ole määritetty sopivaa AI-palvelua. Pyydä ylläpitäjää tarkistamaan palvelut.",
  },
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
    "Connect a subscription or an API key in AI settings and its models appear here.",
  emptyReason: {
    paused:
      "The administrator has paused the available AI services. Ask them to allow one.",
    unknown:
      "The AI service limits could not be checked. Try again or ask the administrator for help.",
    not_set_up:
      "No AI service is set up for this use. Ask the administrator to check the services.",
  },
  allOptions: "All options in the AI settings",
  claudeUnconfirmed:
    "The sign-in has not been confirmed. Sign in again in the AI settings.",
});

```
