# text/onboardingFrame.ts

Generated from web/src/text/onboardingFrame.ts; do not edit.

```tsx
import { catalog } from "../i18n";

const fi = {
  repositories: "Repot",
  passkey: "Pääsyavain",
  organisation: "Organisaation tili",
  passkeyStep:
    "Jokainen luo ensin pääsyavaimen kutsulinkistä ja kirjautuu sillä. Vaihetta ei voi muuttaa.",
  organisationStep:
    "Jokainen aloittaa kirjautumalla organisaationsa tilillä. Vaihetta ei voi muuttaa.",
  ai: "AI-tili",
  instructions: "Ohjeet agentille",
  steps: "Käyttöönoton vaiheet",
  route: "Oma reittisi",
  now: "Nyt",
  required: "Pakollinen",
  next: "Seuraavaksi",
  skipped: "Ohitettu",
  done: "Valmis",
};

export const onboardingFrameText = catalog(
  fi,
  {
    repositories: "Repositories",
    passkey: "Passkey",
    organisation: "Organization account",
    passkeyStep:
      "Everyone first creates a passkey from their invitation link and signs in with it. The step cannot be changed.",
    organisationStep:
      "Everyone starts by signing in with their organization account. The step cannot be changed.",
    ai: "AI account",
    instructions: "Agent instructions",
    steps: "Getting started",
    route: "Your route",
    now: "Now",
    required: "Required",
    next: "Next",
    skipped: "Skipped",
    done: "Done",
  },
  {
    organisation: "Organisation account",
    organisationStep:
      "Everyone starts by signing in with their organisation account. The step cannot be changed.",
  },
);

```
