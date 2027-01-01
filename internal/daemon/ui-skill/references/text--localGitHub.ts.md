# text/localGitHub.ts

Generated from web/src/text/localGitHub.ts; do not edit.

```tsx
import { catalog } from "../i18n";

const fi = {
  connect: "Yhdistä GitHub",
  disconnected: "Ei yhdistetty",
  connected: (login: string) => `Yhdistetty tunnuksella ${login}`,
  lead: "Palvelimen gh kirjautuu GitHubiin tililläsi ja tallentaa kirjautumisen palvelimen käyttäjätunnukseesi, ei Habitatiin.",
  risk: "Tällä tunnuksella toimivat agentit voivat lukea ja kirjoittaa repoihin, joihin tililläsi on pääsy, myös yksityisiin ja organisaatioiden repoihin.",
  scopes:
    "GitHub pyytää oikeudet repoihin, organisaatioiden lukemiseen ja gisteihin. Niitä ei voi rajata yhteen repoon.",
  keeps: "Kirjautumisesi Habitatiin ei muutu.",
  proceed: "Jatka",
  cancel: "Peruuta",
  close: "Sulje",
  retry: "Yritä uudelleen",
  loading: "Tarkistetaan GitHub-yhteyttä…",
  preparing: "Haetaan koodia…",
  noCode: "Koodia ei saatu ajoissa. Yritä uudelleen tai sulje ikkuna.",
  waiting: "Odotetaan hyväksyntää GitHubissa…",
  checking: "Tarkistetaan, onnistuiko yhdistäminen…",
  cancelling: "Peruutetaan yhdistämistä…",
  instructions:
    "Avaa GitHubin sivu, kirjoita koodi ja hyväksy GitHub CLI. Jos organisaatiosi käyttää SSO-kirjautumista, valitse sivulla myös sen Authorize.",
  open: "Avaa github.com/login/device",
  copy: "Kopioi koodi",
  copied: "Koodi kopioitu.",
  copyError:
    "Kopiointi ei onnistunut. Voit valita koodin ja kopioida sen itse.",
  error: "GitHub-toiminto ei onnistunut. Yritä uudelleen.",
  disconnect: "Katkaise yhteys",
  disconnectTitle: "Katkaistaanko GitHub-yhteys?",
  disconnectDetail:
    "Tämä kirjaa GitHubin ulos tältä palvelimelta. GitHubin lupa ja kirjautumisesi Habitatiin säilyvät.",
  confirm: "Vahvista ja katkaise",
  disconnecting: "Vahvista katkaisu pääsyavaimellasi.",
};

export const localGitHubText = catalog(
  fi,
  {
    connect: "Connect GitHub",
    disconnected: "Not connected",
    connected: (login: string) => `Connected as ${login}`,
    lead: "The server's gh signs in to GitHub with your account and saves the login in your server account, not in Habitat.",
    risk: "Agents running in this account can read and write repositories your GitHub account can access, including private and organization repositories.",
    scopes:
      "GitHub asks for repository, read-only organization, and gist permissions. They can't be limited to one repository.",
    keeps: "Your Habitat sign-in doesn't change.",
    proceed: "Continue",
    cancel: "Cancel",
    close: "Close",
    retry: "Try again",
    loading: "Checking the GitHub connection…",
    preparing: "Getting a code…",
    noCode: "A code didn't arrive in time. Try again or close this window.",
    waiting: "Waiting for approval on GitHub…",
    checking: "Checking whether GitHub connected…",
    cancelling: "Canceling the connection attempt…",
    instructions:
      "Open GitHub, enter the code, and approve GitHub CLI. If your organization uses SSO, also select its Authorize option on that page.",
    open: "Open github.com/login/device",
    copy: "Copy code",
    copied: "Code copied.",
    copyError: "Couldn't copy the code. You can select and copy it yourself.",
    error: "The GitHub action didn't work. Try again.",
    disconnect: "Disconnect",
    disconnectTitle: "Disconnect GitHub?",
    disconnectDetail:
      "This signs GitHub out on this server. Your GitHub grant and your Habitat sign-in stay in place.",
    confirm: "Confirm and disconnect",
    disconnecting: "Confirm the disconnect with your passkey.",
  },
  {
    risk: "Agents running in this account can read and write repositories your GitHub account can access, including private and organisation repositories.",
    scopes:
      "GitHub asks for repository, read-only organisation, and gist permissions. They can't be limited to one repository.",
    instructions:
      "Open GitHub, enter the code, and approve GitHub CLI. If your organisation uses SSO, also select its Authorize option on that page.",
    cancelling: "Cancelling the connection attempt…",
  },
);

```
