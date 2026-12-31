# text/workspaceSubscriptions.ts

Generated from web/src/text/workspaceSubscriptions.ts; do not edit.

```tsx
import { catalog } from "../i18n";

const fi = {
  title: "Tilaukset",
  personal: "Oma kirjautuminen",
  name: "Tilauksen nimi",
  add: "Lisää ChatGPT-kirjautuminen",
  connect: "Yhdistä uudelleen",
  openDevice: "Avaa ChatGPT ja syötä koodi",
  waiting: "Odotetaan kirjautumista…",
  cancel: "Peruuta",
  empty: "Ei työtiloja",
  workspaceCount: (count: number) =>
    count === 1 ? "1 työtila" : `${count} työtilaa`,
  moveWorkspace: "Siirrä työtila…",
  pickWorkspace: "Valitse työtila",
  pickSignIn: "Valitse kirjautuminen",
  change: (workspace: string) => `Valitse kirjautuminen: ${workspace}`,
  choose: "Valitse työtilan kirjautuminen",
  chooseHint: "Valinnan jälkeen voit aloittaa keskustelun.",
  usage: "Käyttö: Ei tietoa",
  external:
    "Itse VS Codessa tai SSH-päätteessä käynnistämäsi agentit käyttävät omaa kirjautumistasi.",
  busy: "Pysäytä työtilan keskustelut ja muu työ ennen vaihtoa.",
  changed:
    "Työtilan kirjautuminen muuttui. Tarkista valinta ja yritä uudelleen.",
  mismatch: "Kirjauduit eri ChatGPT-tilille. Aiempi kirjautuminen säilyi.",
  duplicate: "Tämä ChatGPT-tili on jo käytössä.",
  blocked: "Tarkista työtilan kirjautuminen asetuksissa.",
  quota: "Tämän kirjautumisen käyttöraja tuli vastaan. Luonnos säilyi.",
  requestFailed:
    "Pyyntö epäonnistui tällä kirjautumisella. Tarkista luonnos ennen uutta lähetystä.",
  readOnly:
    "Keskustelu kuuluu aiempaan kirjautumiseen. Voit lukea sen tai avata uuden keskustelun.",
  experimentOff:
    "Työtila käyttää yhä erillistä kirjautumista. Jos haluat lähettää viestejä, kytke Työtilojen tilaukset päälle kohdassa Asetukset › Kokeelliset ominaisuudet.",
  withheld:
    "Tämä versio ei tarjoa työtilojen tilauksia. Siirrä työtila omalle kirjautumisellesi kohdassa Asetukset › Tekoäly › Tilaukset ja aloita uusi keskustelu.",
  unavailable:
    "Työtilan kirjautumista ei voitu tarkistaa. Mitään ei lähetetty.",
  restricted: "Toiminto ei ole käytettävissä erillisellä kirjautumisella.",
  transfer:
    "Näillä keskusteluilla on eri kirjautumiset. Tekstiä ei voitu siirtää.",
  expired: "Koodi vanheni. Aloita kirjautuminen uudelleen.",
  reconnectRequired: "Kirjaudu uudelleen",
};

export const workspaceSubscriptionsText = catalog(fi, {
  title: "Subscriptions",
  personal: "Personal sign-in",
  name: "Subscription name",
  add: "Add a ChatGPT sign-in",
  connect: "Reconnect",
  openDevice: "Open ChatGPT and enter the code",
  waiting: "Waiting for sign-in…",
  cancel: "Cancel",
  empty: "No workspaces",
  workspaceCount: (count: number) =>
    count === 1 ? "1 workspace" : `${count} workspaces`,
  moveWorkspace: "Move a workspace…",
  pickWorkspace: "Choose a workspace",
  pickSignIn: "Choose a sign-in",
  change: (workspace: string) => `Choose the sign-in for ${workspace}`,
  choose: "Choose the workspace sign-in",
  chooseHint: "Choose a sign-in to start a conversation.",
  usage: "Usage: Unknown",
  external:
    "Agents you start yourself in VS Code or over SSH use your personal sign-in.",
  busy: "Stop the workspace’s conversations and other work before changing its sign-in.",
  changed: "The workspace sign-in changed. Check the choice and try again.",
  mismatch:
    "You signed in to a different ChatGPT account. The old sign-in was kept.",
  duplicate: "This ChatGPT account is already in use.",
  blocked: "Check the workspace sign-in in Settings.",
  quota: "This sign-in reached a usage limit. Your draft was kept.",
  requestFailed:
    "The request failed on this sign-in. Review the draft before sending it again.",
  readOnly:
    "This conversation belongs to a previous sign-in. You can read it or start a new one.",
  experimentOff:
    "This workspace still uses a separate sign-in. To send messages, turn on Workspace subscriptions under Settings › Experimental features.",
  withheld:
    "This release does not offer workspace subscriptions. Move the workspace to your personal sign-in in Settings › AI › Subscriptions, then start a new conversation.",
  unavailable:
    "Habitat could not check the workspace sign-in. Nothing was sent.",
  restricted: "This action is unavailable with a separate sign-in.",
  transfer:
    "These conversations use different sign-ins. The text was not transferred.",
  expired: "The code expired. Start signing in again.",
  reconnectRequired: "Sign in again",
});

```
