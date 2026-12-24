# text/toolOutcome.ts

Generated from web/src/text/toolOutcome.ts; do not edit.

```tsx
import { catalog } from "../i18n";

const fi = {
  microsoft_not_allowed:
    "Asetuksesi eivät salli tätä agentille, joten kutsu ei lähtenyt Microsoftille.",
  microsoft_not_granted:
    "Organisaatiosi ei ole antanut tähän lupaa Microsoftissa, joten kutsu ei lähtenyt.",
  microsoft_sign_in_required:
    "Microsoft-kirjautuminen on uusittava, joten kutsu ei lähtenyt Microsoftille.",
  microsoft_write_unknown:
    "Microsoft ei vahvistanut muutosta. Se on voinut toteutua. Tarkista tulos ennen uutta yritystä.",
  microsoft_read_failed: "Microsoftilta ei saatu haettua tietoja.",
  microsoft_start_failed:
    "Microsoft-työkalu ei käynnistynyt. Tarkista tilin yhteys Integraatioista.",
  microsoft_queue_full: "Microsoft-yhteyden kutsujono on täynnä.",
  signal_delivery_unknown:
    "Signal ei vahvistanut lähetystä. Tarkista viesti ennen kuin lähetät uudelleen.",
  whatsapp_delivery_unknown:
    "WhatsApp ei vahvistanut lähetystä. Tarkista viesti ennen kuin lähetät uudelleen.",
};

export type ToolOutcome = keyof typeof fi;

export const toolOutcomeText = catalog(
  fi,
  {
    microsoft_not_allowed:
      "Your settings don't allow the agent to do this, so nothing was sent to Microsoft.",
    microsoft_not_granted:
      "Your organization has not granted this in Microsoft, so nothing was sent.",
    microsoft_sign_in_required:
      "You need to sign in to Microsoft again, so nothing was sent to Microsoft.",
    microsoft_write_unknown:
      "Microsoft did not confirm the change. It may have gone through. Check the result before trying again.",
    microsoft_read_failed: "The read from Microsoft returned no result.",
    microsoft_start_failed:
      "The Microsoft tool could not start. Check the account connection in Integrations.",
    microsoft_queue_full: "The Microsoft connection's request queue is full.",
    signal_delivery_unknown:
      "Signal did not confirm the send. Check the message before sending again.",
    whatsapp_delivery_unknown:
      "WhatsApp did not confirm the send. Check the message before sending again.",
  },
  {
    microsoft_not_granted:
      "Your organisation has not granted this in Microsoft, so nothing was sent.",
  },
);

const actions = {
  microsoft_not_allowed: "Muuta valintaa",
  microsoft_not_granted: "Näytä yhteys",
  microsoft_sign_in_required: "Kirjaudu uudelleen",
};

/** The one next step beside an outcome the person can settle in Settings. */
export const toolOutcomeActionText = catalog(actions, {
  microsoft_not_allowed: "Change the setting",
  microsoft_not_granted: "Show the connection",
  microsoft_sign_in_required: "Sign in again",
});

```
