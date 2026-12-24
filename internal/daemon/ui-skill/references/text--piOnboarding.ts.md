# text/piOnboarding.ts

Generated from web/src/text/piOnboarding.ts; do not edit.

```tsx
import { catalog } from "../i18n";

// The onboarding step that signs in to an AI service (app/PiOnboarding.tsx).
const fi = {
  eyebrow: "Käyttöönotto",
  title: "Kirjaudu AI-palveluun",
  fetching: "Haetaan vaihtoehtoja…",
  paused:
    "Ylläpitäjä on keskeyttänyt kaikki tähän kirjautumiseen sopivat AI-palvelut. Pyydä ylläpitäjää sallimaan jokin niistä.",
  noChoices:
    "Tähän kirjautumiseen ei ole määritetty sopivaa AI-palvelua. Pyydä ylläpitäjää tarkistamaan palvelut.",
  rulesUnavailable:
    "AI-palveluiden käyttörajoja ei voitu tarkistaa. Yritä uudelleen tai pyydä ylläpitäjältä apua.",
  back: "Takaisin",
  backToRepos: "Takaisin repojen valintaan",
  abort: "Keskeytä käyttöönotto ja kirjaudu ulos",
};

export const piOnboardingText = catalog(fi, {
  eyebrow: "Getting started",
  title: "Sign in to an AI service",
  fetching: "Fetching the options…",
  paused:
    "The administrator has paused all AI services for this sign-in. Ask them to allow one.",
  noChoices:
    "No AI service is set up for this sign-in. Ask the administrator to check the services.",
  rulesUnavailable:
    "The AI service limits could not be checked. Try again or ask the administrator for help.",
  back: "Back",
  backToRepos: "Back to choosing repositories",
  abort: "Stop setting up and sign out",
});

```
