# text/googleSignIn.ts

Generated from web/src/text/googleSignIn.ts; do not edit.

```tsx
import { catalog, formatDate } from "../i18n";

const pilotEnd = () =>
  formatDate(new Date("2027-01-09"), {
    year: "numeric",
    month: "numeric",
    day: "numeric",
    timeZone: "UTC",
  });

// The Google AI Ultra plan sign-in: its Settings › Tekoäly row
// (app/GoogleSignIn.tsx). Google sends the person's browser to an address on
// the server's own loopback, which cannot load there; the person copies that
// address from the browser's address bar and pastes it here.
const fi = {
  label: "Google AI Ultra -kirjautuminen",
  subscription: "Google AI Ultra -tilaus",
  signedOut:
    "Kirjaudu Google AI Ultra -tilauksella, niin Gemini-mallit tulevat mallivalitsimeen. Kirjautuminen tallentuu vain omalle käyttäjällesi tällä palvelimella.",
  signedInModels: (models: string) =>
    `Kirjautunut. ${models ? `${models} ` : ""}Google päättää kirjautumisen 7 päivän kuluttua; silloin kirjaudutaan uudelleen.`,
  terms: () =>
    `Googlen kokeilu kestää ${pilotEnd()} asti. Googlen ohje viittaa maksuttomien palvelujen dataehtoihin, joiden mukaan Google voi käyttää lähettämääsi sisältöä ja mallin vastauksia palvelujensa kehittämiseen.`,
  pending: "Google-kirjautuminen kesken.",
  unavailableLong:
    "Google-kirjautuminen ei ole käytettävissä. Tarkista palvelimen runtime ja oman ~/.pi-hakemiston oikeudet.",
  refusedRow:
    "Google hylkäsi tallennetun kirjautumisen, eikä palvelin voi uusia sitä itse. Kirjaudu uudelleen.",
  signInUnknown: "Google-kirjautumisen tilaa ei saatu varmistettua.",
  signedIn: "Kirjautunut",
  notAvailable: "Ei käytettävissä",
  signIn: "Kirjaudu Googlella",
  signInAgain: "Kirjaudu uudelleen",
  interrupt: "Keskeytä Google-kirjautuminen",
  check: "Tarkista Google-kirjautuminen",
  step1:
    "1. Avaa Googlen sivu ja kirjaudu tilillä, jolla on AI Ultra -tilaus. Salasanaa ei syötetä tänne.",
  open: "Avaa Google-kirjautuminen (uusi välilehti)",
  step2:
    "2. Kirjautumisen jälkeen selain yrittää avata osoitteen, joka alkaa http://127.0.0.1, ja näyttää virhesivun. Se on odotettu. Kopioi koko osoite selaimen osoiteriviltä ja liitä se tähän.",
  confirm: "Vahvista osoite",
  waitingLong:
    "Odotetaan Googlen vahvistusta. Osoitetta ei lähetetä uudelleen.",
  // The sign-in window over a conversation.
  preparing: "Valmistellaan kirjautumista",
  windowStep1: "Kirjaudu Googlen sivulla",
  windowStep2: "Liitä selaimen osoiterivin osoite",
  addressHelp:
    "Kirjautumisen jälkeen selain yrittää avata osoitteen, joka alkaa http://127.0.0.1, ja näyttää virhesivun. Se on odotettu: kopioi koko osoite osoiteriviltä.",
  windowWait: "Odota vahvistusta",
  waiting: "Odotetaan Googlen vahvistusta",
  cancel: "Peruuta",
  checkFailed:
    "Google-yhteyden tarkistus epäonnistui. Tarkistetaan tila uudelleen; osoitetta ei toisteta.",
  rejected:
    "Osoite ei kuulu tähän kirjautumisyritykseen, joten sitä ei käytetty. Kopioi osoite sen Google-kirjautumisen jälkeen, jonka avasit viimeksi.",
};

export const googleSignInText = catalog(fi, {
  label: "Google AI Ultra sign-in",
  subscription: "Google AI Ultra plan",
  signedOut:
    "Sign in with a Google AI Ultra plan to bring the Gemini models into the model picker. The sign-in is saved only for your own user on this server.",
  signedInModels: (models) =>
    `Signed in. ${models ? `${models} ` : ""}Google ends the sign-in after 7 days; sign in again then.`,
  terms: () =>
    `Google’s pilot runs through ${pilotEnd()}. Google’s guide refers to its Unpaid Services data terms, which allow Google to use what you send and the model’s responses to improve its services.`,
  pending: "Google sign-in under way.",
  unavailableLong:
    "Google sign-in is not available. Check the server's runtime and the permissions of your own ~/.pi directory.",
  refusedRow:
    "Google refused the stored sign-in, and the server cannot renew it by itself. Sign in again.",
  signInUnknown: "The Google sign-in could not be verified.",
  signedIn: "Signed in",
  notAvailable: "Not available",
  signIn: "Sign in with Google",
  signInAgain: "Sign in again",
  interrupt: "Stop the Google sign-in",
  check: "Check the Google sign-in",
  step1:
    "1. Open Google's page and sign in with the account that has the AI Ultra plan. No password is entered here.",
  open: "Open the Google sign-in (new tab)",
  step2:
    "2. After signing in, the browser tries to open an address starting with http://127.0.0.1 and shows an error page. That is expected. Copy the whole address from the browser's address bar and paste it here.",
  confirm: "Confirm the address",
  waitingLong:
    "Waiting for Google's confirmation. The address is not sent again.",
  preparing: "Preparing the sign-in",
  windowStep1: "Sign in on Google's page",
  windowStep2: "Paste the address from the browser's address bar",
  addressHelp:
    "After signing in, the browser tries to open an address starting with http://127.0.0.1 and shows an error page. That is expected: copy the whole address from the address bar.",
  windowWait: "Wait for confirmation",
  waiting: "Waiting for Google's confirmation",
  cancel: "Cancel",
  checkFailed:
    "Checking the Google connection failed. The state is checked again; the address is not repeated.",
  rejected:
    "That address does not belong to this sign-in attempt, so it was not used. Copy the address after the Google sign-in you opened last.",
});

```
