# text/github.ts

Generated from web/src/text/github.ts; do not edit.

```tsx
import { catalog } from "../i18n";

// GitHub's connection faults, in the bell and where GitHub is used
// (app/githubConnection.ts).
const fi = {
  expired: {
    title: "GitHub-yhteys on vanhentunut tai peruttu",
    text: "GitHub ei enää hyväksy palvelimen valtuutusta, eikä palvelin voi uusia sitä itse. Yhdistä uudelleen: GitHub palauttaa sinut tänne, yleensä kysymättä mitään.",
    short: "Push ja gh eivät toimi. Palvelin ei voi uusia valtuutusta itse.",
    place:
      "GitHub ei enää hyväksy palvelimelle tallennettua valtuutusta: se on vanhentunut tai peruttu. Repolistaa ei voi hakea eikä repoja kloonata.",
    fix: "Yhdistä uudelleen",
  },
  disconnected: {
    title: "GitHubia ei ole yhdistetty",
    text: "Palvelimella ei ole GitHub-kirjautumistasi, joten push, kloonaus ja gh eivät toimi. Paikallinen työ ja keskustelut toimivat.",
    short: "Push ja gh eivät toimi ennen yhdistämistä.",
    place:
      "Repolistaa ei voi hakea, koska palvelimella ei ole GitHub-kirjautumistasi.",
    fix: "Yhdistä GitHub",
  },
  unreachable: {
    title: "GitHub ei vastaa",
    text: "Valtuutuksesi on tallessa. Habitat tarkistaa yhteyden uudelleen. Voit jatkaa paikallista työtä.",
    short: "Habitat tarkistaa yhteyden uudelleen.",
    place: "Habitat tarkistaa yhteyden uudelleen. Repolistaa ei saatu haettua.",
  },
  oauthTitle: (owner: string) =>
    `Organisaatio ${owner} ei ole hyväksynyt palvelimen GitHub-sovellusta`,
  oauthText: (owner: string) =>
    `Organisaatio ${owner} rajoittaa ulkopuolisten sovellusten pääsyä, joten push, kloonaus ja gh eivät toimi sen repoissa. Pyydä hyväksyntää GitHubin asetuksista (Authorized OAuth Apps): omistaja saa pyynnöstä ilmoituksen, ja varoitus poistuu itsestään hyväksynnän jälkeen.`,
  oauthShort: (owner: string) =>
    `Organisaation ${owner} omistajan pitää hyväksyä sovellus.`,
  oauthPlace: (owner: string) =>
    `Organisaatio ${owner} rajoittaa ulkopuolisten sovellusten pääsyä, joten palvelin ei näe sen repoja. Pyydä hyväksyntää GitHubin asetuksista; organisaation omistaja saa pyynnöstä ilmoituksen.`,
  oauthFix: "Pyydä hyväksyntää GitHubissa",
  samlTitle: (owner: string) =>
    `Organisaatio ${owner} vaatii kertakirjautumisen`,
  samlShort: (owner: string) =>
    `Organisaatio ${owner} vaatii GitHub-valtuutuksen uusimista.`,
  samlSteps: (owner: string) =>
    `Kirjaudu ensin GitHubissa organisaation ${owner} kertakirjautumisella. Habitat ei voi uusia tätä yhteyttä selaimessa. Jos GitHub ilmoittaa, että kyseessä on GitHub CLI, aja päätteessä gh auth refresh --hostname github.com. Muussa tapauksessa uusi käyttöoikeus siellä, missä yhdistit GitHubin.`,
  renew: "Palauta pääsy GitHubiin",
  renewIntro:
    "Kirjaudu ensin organisaatioon ja uusi sitten Habitatin GitHub-yhteys.",
  renewFirst: (owner: string) => `1. Kirjaudu organisaatioon ${owner}`,
  renewReturn:
    "GitHub avautuu uuteen välilehteen. Palaa tänne, kun olet kirjautunut.",
  renewSecond: "2. Jatka GitHubiin",
  renewDeviceInstructions:
    "Avaa GitHub ja syötä koodi samalla GitHub-tilillä kuin aiemmin. Jos organisaatiosi kohdalla näkyy Authorize-painike, paina sitäkin.",
  renewChecking: "Tarkistetaan, pääseekö Habitat lukemaan repositoriota…",
  renewReadable: (repo: string) =>
    `Habitat voi taas lukea repositoriota ${repo}.`,
  renewUnreadable: (repo: string) =>
    `Habitat ei vieläkään pääse lukemaan repositoriota ${repo}. Tarkista käyttöoikeutesi GitHubissa.`,
  renewUnavailable:
    "GitHub-käyttöoikeutta ei voitu tarkistaa. Yritä uudelleen.",
  renewFailure: {
    failed:
      "Pääsyä ei voitu palauttaa. Habitat ei vaihtanut aiempaa GitHub-kirjautumista.",
    expired:
      "Koodi vanheni. Habitat ei vaihtanut aiempaa GitHub-kirjautumista.",
    changed:
      "GitHub-kirjautuminen vaihtui sillä välin. Habitat ei vaihtanut sitä uudelleen.",
    wrongAccount:
      "Valitsit eri GitHub-tilin. Aiempi GitHub-yhteys säilyi. Yritä uudelleen samalla tilillä kuin aiemmin.",
    unknown:
      "Habitat ei voinut varmistaa, palautuiko pääsy. Tarkista repositorio uudelleen.",
  },
};

export const githubText = catalog(
  fi,
  {
    expired: {
      title: "The GitHub connection has expired or been revoked",
      text: "GitHub no longer accepts the server's authorization, and the server cannot renew it itself. Reconnect: GitHub brings you back here, usually without asking anything.",
      short:
        "Push and gh do not work. The server cannot renew the authorization itself.",
      place:
        "GitHub no longer accepts the authorization saved on the server: it has expired or been revoked. The repository list cannot be fetched and repositories cannot be cloned.",
      fix: "Reconnect",
    },
    disconnected: {
      title: "GitHub is not connected",
      text: "The server has no GitHub sign-in of yours, so push, cloning and gh do not work. Local work and conversations work.",
      short: "Push and gh do not work until connected.",
      place:
        "The repository list cannot be fetched because the server has no GitHub sign-in of yours.",
      fix: "Connect GitHub",
    },
    unreachable: {
      title: "GitHub does not answer",
      text: "Your authorization is still saved. Habitat will check the connection again. You can keep working locally.",
      short: "Habitat will check the connection again.",
      place:
        "Habitat will check the connection again. The repository list couldn't be loaded.",
    },
    oauthTitle: (owner) =>
      `The organization ${owner} has not approved the server's GitHub app`,
    oauthText: (owner) =>
      `The organization ${owner} restricts third-party apps' access, so push, cloning and gh do not work in its repositories. Request approval in GitHub's settings (Authorized OAuth Apps): the owner is notified of the request, and the warning goes away by itself after approval.`,
    oauthShort: (owner) =>
      `An owner of the organization ${owner} has to approve the app.`,
    oauthPlace: (owner) =>
      `The organization ${owner} restricts third-party apps' access, so the server does not see its repositories. Request approval in GitHub's settings; an owner of the organization is notified of the request.`,
    oauthFix: "Request approval in GitHub",
    samlTitle: (owner) => `The organization ${owner} requires single sign-on`,
    samlShort: (owner) => `Renew GitHub access for the organization ${owner}.`,
    samlSteps: (owner) =>
      `First, sign in to ${owner} on GitHub. Habitat cannot renew this connection in the browser. If GitHub names GitHub CLI, run gh auth refresh --hostname github.com in the terminal. Otherwise, renew access where you connected to GitHub.`,
    renew: "Restore GitHub access",
    renewIntro:
      "Sign in to your organization first, then renew Habitat's GitHub connection.",
    renewFirst: (owner) => `1. Sign in to ${owner}`,
    renewReturn:
      "GitHub opens in a new tab. Come back here once you've signed in.",
    renewSecond: "2. Continue to GitHub",
    renewDeviceInstructions:
      "Open GitHub and enter the code using the same GitHub account as before. If you see an Authorize button next to your organization, press it too.",
    renewChecking: "Checking whether Habitat can read the repository…",
    renewReadable: (repo) => `Habitat can read ${repo} again.`,
    renewUnreadable: (repo) =>
      `Habitat still cannot read ${repo}. Check your access on GitHub.`,
    renewUnavailable: "Habitat couldn't check GitHub access. Try again.",
    renewFailure: {
      failed:
        "Access couldn't be restored. Habitat did not replace your previous GitHub sign-in.",
      expired:
        "The code expired. Habitat did not replace your previous GitHub sign-in.",
      changed:
        "Your GitHub sign-in changed in the meantime. Habitat left it as it was.",
      wrongAccount:
        "You chose a different GitHub account. Your previous connection was kept. Try again with the same account as before.",
      unknown:
        "Habitat couldn't tell whether access was restored. Check the repository again.",
    },
  },
  {
    expired: {
      text: "GitHub no longer accepts the server's authorisation, and the server cannot renew it itself. Reconnect: GitHub brings you back here, usually without asking anything.",
      short:
        "Push and gh do not work. The server cannot renew the authorisation itself.",
      place:
        "GitHub no longer accepts the authorisation saved on the server: it has expired or been revoked. The repository list cannot be fetched and repositories cannot be cloned.",
    },
    unreachable: {
      text: "Your authorisation is still saved. Habitat will check the connection again. You can keep working locally.",
    },
    oauthTitle: (owner) =>
      `The organisation ${owner} has not approved the server's GitHub app`,
    oauthText: (owner) =>
      `The organisation ${owner} restricts third-party apps' access, so push, cloning and gh do not work in its repositories. Request approval in GitHub's settings (Authorized OAuth Apps): the owner is notified of the request, and the warning goes away by itself after approval.`,
    oauthShort: (owner) =>
      `An owner of the organisation ${owner} has to approve the app.`,
    oauthPlace: (owner) =>
      `The organisation ${owner} restricts third-party apps' access, so the server does not see its repositories. Request approval in GitHub's settings; an owner of the organisation is notified of the request.`,
    samlTitle: (owner) => `The organisation ${owner} requires single sign-on`,
    samlShort: (owner) => `Renew GitHub access for the organisation ${owner}.`,
    renewDeviceInstructions:
      "Open GitHub and enter the code using the same GitHub account as before. If you see an Authorize button next to your organisation, press it too.",
    renewIntro:
      "Sign in to your organisation first, then renew Habitat's GitHub connection.",
  },
);

```
