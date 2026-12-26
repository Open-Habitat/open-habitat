# text/sideAnswer.ts

Generated from web/src/text/sideAnswer.ts; do not edit.

```tsx
import { catalog } from "../i18n";

const fi = {
  label: "Sivuvastaus",
  private: "Agentti ei näe tätä",
  close: "Sulje sivuvastaus",
  region: "Kysymys ja vastaus",
  ask: "Kysy sivussa",
  askMore: "Kysy muuta sivussa",
  hint: "Sivukysymys. Vastaus tulee tähän kentän ylle eikä keskeytä työtä.",
  cancel: "Peru",
  working: "Etsii vastausta",
  failedTitle: "Vastausta ei saatu",
  failedBody:
    "Mallin palvelin ei vastannut. Kysymyksesi on tallessa, eikä alkuperäinen työ keskeytynyt.",
  retry: "Yritä uudelleen",
  sees: "Näkee keskustelun viimeisimmän osan viimeisimpään valmiiseen vastaukseen asti, ei käynnissä olevaa työtä. Lukee tiedostoja eikä muuta niitä.",
  limited: "Vastaus perustuu keskustelun viimeisimpään osaan.",
  gone: "Häviää, kun suljet sen",
  toDraft: "Vie viestikenttään",
  toDraftLine: (line: string) => `Ota huomioon: ”${line}”`,
  closed: "Sivuvastaus suljettu.",
  reopen: "Avaa uudelleen",
  command: "sivu",
  commandAlt: "aside",
  commandDescription: "Kysy yksi kysymys sivussa kesken työn.",
  unavailable: "Kysy sivussa on käytettävissä, kun agentti työskentelee.",
  busy: "Vastaus on vielä kesken.",
};

export const sideAnswerText = catalog(
  fi,
  {
    label: "Side answer",
    private: "The agent does not see this",
    close: "Close side answer",
    region: "Question and answer",
    ask: "Ask aside",
    askMore: "Ask another aside",
    hint: "Side question. The answer appears above this field and does not interrupt the work.",
    cancel: "Cancel",
    working: "Looking for an answer",
    failedTitle: "No answer was received",
    failedBody:
      "The model server did not answer. Your question is kept, and the original work was not interrupted.",
    retry: "Try again",
    sees: "Sees the latest part of the conversation up to the last finished answer, not the running work. Reads files and changes nothing.",
    limited: "The answer uses the latest part of the conversation.",
    gone: "Gone when you close it",
    toDraft: "Carry to the message field",
    toDraftLine: (line: string) => `Take into account: “${line}”`,
    closed: "Side answer closed.",
    reopen: "Open again",
    command: "aside",
    commandAlt: "sivu",
    commandDescription: "Ask one question beside running work.",
    unavailable: "Ask aside is available while the agent is working.",
    busy: "The answer is still on its way.",
  },
  {
    label: "Side answer",
    private: "The agent doesn’t see this",
    close: "Close side answer",
    region: "Question and answer",
    ask: "Ask aside",
    askMore: "Ask another aside",
    hint: "Side question. The answer appears above this field and doesn’t interrupt the work.",
    cancel: "Cancel",
    working: "Looking for an answer",
    failedTitle: "No answer was received",
    failedBody:
      "The model server didn’t answer. Your question is kept, and the original work wasn’t interrupted.",
    retry: "Try again",
    sees: "Sees the latest part of the conversation up to the last finished answer, not the running work. Reads files and changes nothing.",
    limited: "The answer uses the latest part of the conversation.",
    gone: "Gone when you close it",
    toDraft: "Carry to the message field",
    toDraftLine: (line: string) => `Take into account: “${line}”`,
    closed: "Side answer closed.",
    reopen: "Open again",
    command: "aside",
    commandAlt: "sivu",
    commandDescription: "Ask one question beside running work.",
    unavailable: "Ask aside is available while the agent is working.",
    busy: "The answer is still on its way.",
  },
);

```
