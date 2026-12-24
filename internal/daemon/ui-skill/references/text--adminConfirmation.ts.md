# text/adminConfirmation.ts

Generated from web/src/text/adminConfirmation.ts; do not edit.

```tsx
import { catalog } from "../i18n";

// The sign-in an administrator change waits for (AdminConfirmation.tsx).
const fi = {
  eyebrow: "Ylläpidon muutos",
  title: "Kirjaudu uudelleen",
  waiting: "Muutos tehdään, kun olet kirjautunut:",
  passkey: "Kirjaudu pääsyavaimella",
  github: "Kirjaudu GitHubilla",
  organisation: "Kirjaudu organisaation tilillä",
  cancelledOrganisation: "Palasit kirjautumatta.",
  githubReturn:
    "Käyt GitHubissa ja palaat tähän; muutos odottaa yhtä painallusta.",
  back: "Takaisin",
  nothing: "Mitään ei muutettu.",
  cancelledPasskey: "Pääsyavaimen käyttö peruttiin.",
  cancelledGitHub: "Palasit GitHubista kirjautumatta.",
  noPasskey: "Tällä laitteella ei ole pääsyavaintasi.",
  noPasskeyDetail:
    "Mitään ei muutettu. Käytä laitetta, jolle loit pääsyavaimen.",
  wrongAccount: (other?: string) =>
    other
      ? `Kirjauduit GitHubiin toisella tilillä (@${other}).`
      : "Kirjauduit GitHubiin toisella tilillä.",
  wrongAccountDetail:
    "Vain omalla tililläsi voi vahvistaa. Mitään ei muutettu, ja istuntosi pysyi ennallaan.",
  expired: "Kirjautuminen ehti vanhentua kesken.",
  expiredDetail: "Mitään ei muutettu. Kirjaudu uudelleen; se kestää hetken.",
  failed: "Kirjautuminen ei onnistunut.",
  failedDetail: "Mitään ei muutettu. Yritä hetken päästä uudelleen.",
  returned: "Kirjauduit juuri GitHubilla.",
  make: "Tee muutos",
  cancel: "Peruuta",
  reopen:
    "Avaimia ei tallenneta selaimeen, joten avaa muutos uudelleen ja tee se. Seuraavat kymmenen minuuttia muutokset menevät läpi kysymättä.",
  done: "Selvä",
  replayFailed: "Muutosta ei tehty.",
  replayFailedDetail:
    "Palvelin ei hyväksynyt muutosta. Avaa se uudelleen, niin näet syyn.",
  replayUncertain: "Muutoksen tulos ei varmistunut.",
  replayUncertainDetail:
    "Muutos voi olla tehty kokonaan tai osittain. Sivu luetaan uudelleen, niin näet tilanteen ennen kuin yrität uudestaan.",
  change: "Ylläpidon muutos",
  changes: {
    "/api/v1/server/administration": "Palvelimen asetuksen muutos",
    "/api/v1/server/ai-settings": "AI-asetusten muutos",
    "/api/v1/server/onboarding": "Käyttöönoton muutos",
    "/api/v1/server/onboarding/ai-key/set": "Sivuston AI-avaimen asettaminen",
    "/api/v1/server/onboarding/ai-key/delete": "Sivuston AI-avaimen poisto",
    "/api/v1/server/onboarding/ai-key/seed":
      "Sivuston AI-avaimen antaminen henkilölle",
    "/api/v1/server/speech-key/set": "Puheavaimen asettaminen",
    "/api/v1/server/speech-key/delete": "Puheavaimen poisto",
    "/api/v1/server/search-key/set": "Hakuavaimen asettaminen",
    "/api/v1/server/search-key/delete": "Hakuavaimen poisto",
    "/api/v1/server/integrations/set": "Palvelusovelluksen rekisteröinti",
    "/api/v1/server/integrations/clear": "Palvelusovelluksen poisto",
    "/api/v1/server/integrations/tenants/set": "Organisaation lisäys",
    "/api/v1/server/integrations/tenants/remove": "Organisaation poisto",
    "/api/v1/server/storage": "Tallennustilan rajan muutos",
    "/api/v1/server/conversations": "Keskustelurajan muutos",
    "/api/v1/server/view-publications/delete": "Julkaisun poisto",
    "/api/v1/server/access/add": "Pääsyn myöntäminen",
    "/api/v1/server/access/restore": "Pääsyn palauttaminen",
    "/api/v1/server/access/remove": "Pääsyn poisto",
    "/api/v1/server/access/remove-person": "Henkilön poisto",
    "/api/v1/server/access/cancel-removal": "Poiston peruminen",
    "/api/v1/server/access/role": "Ylläpitäjän nimeäminen tai poisto",
    "/api/v1/server/access/forget": "Ilmoituksen kuittaus",
    "/api/v1/server/access/teams/add": "Tiimin lisäys",
    "/api/v1/server/access/teams/remove": "Tiimin poisto",
    "/api/v1/server/access/invites/mint": "Kutsun luonti",
    "/api/v1/server/access/invites/revoke": "Kutsun peruminen",
  } as Record<string, string>,
};

export const adminConfirmationText = catalog(
  fi,
  {
    eyebrow: "Administrator change",
    title: "Sign in again",
    waiting: "The change is made once you have signed in:",
    passkey: "Sign in with a passkey",
    github: "Sign in with GitHub",
    organisation: "Sign in with your organization",
    cancelledOrganisation: "You came back without signing in.",
    githubReturn:
      "You visit GitHub and come back here; the change then waits for one press.",
    back: "Back",
    nothing: "Nothing was changed.",
    cancelledPasskey: "Using the passkey was canceled.",
    cancelledGitHub: "You came back from GitHub without signing in.",
    noPasskey: "This device does not have your passkey.",
    noPasskeyDetail:
      "Nothing was changed. Use the device you created your passkey on.",
    wrongAccount: (other?: string) =>
      other
        ? `You signed in to GitHub with another account (@${other}).`
        : "You signed in to GitHub with another account.",
    wrongAccountDetail:
      "Only your own account can confirm. Nothing was changed, and your session stayed as it was.",
    expired: "The sign-in expired before it finished.",
    expiredDetail: "Nothing was changed. Sign in again; it takes a moment.",
    failed: "Signing in did not succeed.",
    failedDetail: "Nothing was changed. Try again in a moment.",
    returned: "You just signed in with GitHub.",
    make: "Make the change",
    cancel: "Cancel",
    reopen:
      "Keys are not stored in the browser, so open the change again and make it. For the next ten minutes, changes go through without asking.",
    done: "OK",
    replayFailed: "The change was not made.",
    replayFailedDetail:
      "The server did not accept the change. Open it again to see why.",
    replayUncertain: "The result of the change is not certain.",
    replayUncertainDetail:
      "The change may have been made in full or in part. The page is read again so you can see where things stand before trying again.",
    change: "Administrator change",
    changes: {
      "/api/v1/server/administration": "Server setting change",
      "/api/v1/server/ai-settings": "AI settings change",
      "/api/v1/server/onboarding": "Onboarding change",
      "/api/v1/server/onboarding/ai-key/set": "Setting the site AI key",
      "/api/v1/server/onboarding/ai-key/delete": "Removing the site AI key",
      "/api/v1/server/onboarding/ai-key/seed":
        "Giving the site AI key to a person",
      "/api/v1/server/speech-key/set": "Setting the speech key",
      "/api/v1/server/speech-key/delete": "Removing the speech key",
      "/api/v1/server/search-key/set": "Setting the search key",
      "/api/v1/server/search-key/delete": "Removing the search key",
      "/api/v1/server/integrations/set": "Registering a service app",
      "/api/v1/server/integrations/clear": "Removing a service app",
      "/api/v1/server/integrations/tenants/set": "Adding an organization",
      "/api/v1/server/integrations/tenants/remove": "Removing an organization",
      "/api/v1/server/storage": "Storage limit change",
      "/api/v1/server/conversations": "Conversation limit change",
      "/api/v1/server/view-publications/delete": "Removing a publication",
      "/api/v1/server/access/add": "Granting access",
      "/api/v1/server/access/restore": "Restoring access",
      "/api/v1/server/access/remove": "Removing access",
      "/api/v1/server/access/remove-person": "Removing a person",
      "/api/v1/server/access/cancel-removal": "Canceling a removal",
      "/api/v1/server/access/role": "Designating or removing an administrator",
      "/api/v1/server/access/forget": "Dismissing a notice",
      "/api/v1/server/access/teams/add": "Adding a team",
      "/api/v1/server/access/teams/remove": "Removing a team",
      "/api/v1/server/access/invites/mint": "Creating an invitation",
      "/api/v1/server/access/invites/revoke": "Revoking an invitation",
    },
  },
  {
    organisation: "Sign in with your organisation",
    cancelledPasskey: "Using the passkey was cancelled.",
    changes: {
      "/api/v1/server/integrations/tenants/set": "Adding an organisation",
      "/api/v1/server/integrations/tenants/remove": "Removing an organisation",
      "/api/v1/server/access/cancel-removal": "Cancelling a removal",
    },
  },
);

```
