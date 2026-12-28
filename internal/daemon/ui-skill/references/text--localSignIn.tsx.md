# text/localSignIn.tsx

Generated from web/src/text/localSignIn.tsx; do not edit.

```tsx
import type { ReactNode } from "react";
import { catalog } from "../i18n";

const fi = {
  title: "Kirjautuminen",
  organisationIntro: "Kirjaudu organisaatiosi tilillä.",
  organisationSignIn: "Kirjaudu organisaation tilillä",
  ownerSignIn: "Omistajan pääsyavain",
  ownerRecovery: (command: ReactNode) => (
    <>Omistaja voi palauttaa pääsyn komennolla {command}.</>
  ),
  keys: "Laitteet ja pääsyavaimet",
  welcome: "Tervetuloa takaisin",
  signIn: "Kirjaudu pääsyavaimella",
  signInIntro: (host: string) =>
    `Kirjaudu palvelimelle ${host} pääsyavaimella.`,
  recoveryHelp: (command: ReactNode) => (
    <>
      Kadonnut pääsyavain? Omistaja voi palauttaa pääsyn komennolla {command}.
      Jos liityit kutsulla etkä löydä pääsyavainta toiselta laitteelta, pyydä
      palvelimen ylläpitäjältä palautuslinkki.
    </>
  ),
  setup: "Ensimmäinen käyttöönotto",
  invite: "Kutsu",
  inviteTitle: "Luo oma Habitat-tili",
  signInLinkTitle: "Kirjautumislinkki",
  inviteIntro: (host: string, inviter?: string) =>
    inviter
      ? `${inviter} kutsui sinut palvelimelle ${host}. Valitse tilin nimi ja luo pääsyavain.`
      : `Sinut on kutsuttu palvelimelle ${host}. Valitse tilin nimi ja luo pääsyavain.`,
  revoked: "Ylläpitäjä perui kutsun.",
  invitesDisabled: "Palvelin ei tällä hetkellä hyväksy kutsuja.",
  setupTitle: "Ota palvelin käyttöön omistajana",
  setupIntro: (host: string) =>
    `Tämä linkki tekee sinusta palvelimen ${host} omistajan. Salasanaa ei tule: kirjaudut pääsyavaimella.`,
  display: "Nimesi",
  displayHint: "Näkyy Habitatissa ja muille, jotka kutsut.",
  account: "Linux-tilin nimi",
  taken: "Nimi on jo käytössä.",
  invalidName:
    "Valitse tilin nimeksi pienillä kirjaimilla alkava nimi; käytä pieniä kirjaimia, numeroita, yhdysmerkkiä tai alaviivaa.",
  ssh: "Ehdotus tuli SSH-tililtäsi. Omistaja saa oman tilin, jotta selaimen agentit eivät saa SSH-tilisi sudo-oikeuksia.",
  create: "Luo pääsyavain",
  recoverCreate: "Luo uusi pääsyavain",
  freeFirst: "Valitse ensin vapaa tilin nimi.",
  nameFirst: "Kirjoita ensin nimesi.",
  expires: (at: string) =>
    `Linkki toimii ${at} asti ja kuluu vasta, kun pääsyavain on luotu.`,
  sync: "Synkronoidut pääsyavaimet kulkevat mukana saman Apple- tai Google-tilin laitteisiin.",
  recovery: "Pääsyn palautus",
  recoveryTitle: "Luo uusi pääsyavain tilillesi",
  oldTitle: "Poistetaanko vanhat pääsyavaimet?",
  oldHint:
    "Jos pääsyavain katosi tai laite varastettiin, poista se: sillä ei voi enää kirjautua.",
  oldNext:
    "Vanhat pääsyavaimet toimivat edelleen. Seuraavassa vaiheessa voit poistaa kadonneet.",
  keep: "Säilytä kaikki",
  finish: "Poista valitut ja jatka",
  continue: "Jatka",
  loading: "Ladataan…",
  retry: "Yritä uudelleen",
  add: "Lisää pääsyavain",
  rename: "Nimeä uudelleen",
  remove: "Poista",
  save: "Tallenna",
  cancel: "Peruuta",
  keyName: "Pääsyavaimen nimi",
  unnamed: "Pääsyavain",
  current: "tämä istunto",
  currentLink: "tämä istunto · laitelinkin kautta",
  synced: "Voi synkronoitua muihin laitteisiisi",
  deviceBound: "Vain tässä laitteessa",
  never: "Ei vielä käytetty",
  dates: (created: string, used: string) =>
    `Lisätty ${created} · viimeksi käytetty ${used}`,
  last: "Viimeistä pääsyavainta ei voi poistaa. Lisää ensin toinen pääsyavain.",
  verifyTitle: "Vahvista ensin pääsyavaimella",
  verify: "Vahvista ja jatka",
  verifyRemove: "Vahvista ja poista",
  why: "Pääsyavaimen edellisestä käytöstä tässä selaimessa on yli 10 minuuttia, joten Habitat varmistaa, että koneella olet sinä eikä joku, joka käyttää auki jäänyttä selainta.",
  verifyStep: "Vahvista pääsyavaimella, jonka sinulla jo on.",
  createStep: "Valitse, mihin uusi pääsyavain tallennetaan.",
  removeTitle: (name: string) => `Poistetaanko ${name}?`,
  removeHint:
    "Tällä pääsyavaimella ei voi enää kirjautua, ja sillä kirjautuneet selaimet kirjautuvat ulos. Laitteeseen jäävän avaimen voit poistaa laitteen omista asetuksista.",
  removeSelf:
    "Tämä selain kirjautui tällä avaimella, joten kirjaudut ulos myös täältä.",
  oneLeft: "Tämän jälkeen sinulla on vain yksi pääsyavain.",
  linkTitle: "Tämä selain on kirjautunut laitelinkillä",
  linkHint:
    "Toiselta laitteelta siirretty kirjautuminen ei riitä pääsyavainten lisäämiseen tai poistamiseen.",
  signedOut: "Kirjauduit ulos",
  signedOutHint:
    "Avain voi olla yhä laitteen avainnipussa, mutta Habitat ei enää hyväksy sitä.",
  unsupported: "Tämä selain ei osaa pääsyavaimia",
  unsupportedHint:
    "Avaa linkki ajantasaisessa selaimessa. Salasanaa ei voi käyttää tilalla.",
  expired: "Linkki on vanhentunut",
  used: "Linkki on jo käytetty",
  invalid: "Linkki ei toimi",
  cancelled: "Vahvistus keskeytyi. Voit yrittää uudelleen.",
  rejected:
    "Vahvistus ei mennyt läpi. Yritä uudelleen samalla tai toisella pääsyavaimella.",
  unavailable:
    "Vastausta ei saatu. Tarkista pääsyavaimet ennen uutta yritystä.",
  saved: "Pääsyavain tallennettu. Kirjaudu sillä sisään.",
};
export const localSignInText = catalog(
  fi,
  {
    title: "Sign-in",
    keys: "Devices and passkeys",
    welcome: "Welcome back",
    signIn: "Sign in with a passkey",
    signInIntro: (host: string) => `Sign in to ${host} with a passkey.`,
    organisationIntro: "Sign in with your organization account.",
    organisationSignIn: "Sign in with your organization",
    ownerSignIn: "Owner’s passkey",
    ownerRecovery: (command: ReactNode) => (
      <>The owner can recover access with {command}.</>
    ),
    recoveryHelp: (command: ReactNode) => (
      <>
        Lost your passkey? The owner can recover access with {command}. If you
        joined by invitation and have no passkey on another device, ask the
        server operator for a recovery link.
      </>
    ),
    setup: "First setup",
    invite: "Invitation",
    inviteTitle: "Create your Habitat account",
    signInLinkTitle: "Sign-in link",
    inviteIntro: (host: string, inviter?: string) =>
      inviter
        ? `${inviter} invited you to ${host}. Choose an account name and create a passkey.`
        : `You’ve been invited to ${host}. Choose an account name and create a passkey.`,
    revoked: "An administrator revoked this invitation.",
    invitesDisabled: "This server isn’t accepting invitations right now.",
    setupTitle: "Set up the server as its owner",
    setupIntro: (host: string) =>
      `This link makes you the owner of ${host}. No password: you sign in with a passkey.`,
    display: "Your name",
    displayHint: "Shown in Habitat and to people you invite.",
    account: "Linux account name",
    taken: "This name is already in use.",
    invalidName:
      "Start with a lowercase letter; use lowercase letters, numbers, hyphens or underscores.",
    ssh: "The suggestion is your SSH account. Habitat needs a separate account so browser agents do not inherit its sudo rights.",
    create: "Create a passkey",
    recoverCreate: "Create a new passkey",
    freeFirst: "Choose an available account name first.",
    nameFirst: "Enter your name first.",
    expires: (at: string) =>
      `The link works until ${at} and is used only when the passkey is created.`,
    sync: "Synced passkeys follow you to devices using the same Apple or Google account.",
    recovery: "Recover access",
    recoveryTitle: "Create a new passkey for your account",
    oldTitle: "Remove the old passkeys?",
    oldHint:
      "If a passkey was lost or a device stolen, remove it so it can no longer sign in.",
    oldNext:
      "Your old passkeys still work. You can remove lost ones in the next step.",
    keep: "Keep all",
    finish: "Remove selected and continue",
    continue: "Continue",
    loading: "Loading…",
    retry: "Try again",
    add: "Add a passkey",
    rename: "Rename",
    remove: "Remove",
    save: "Save",
    cancel: "Cancel",
    keyName: "Passkey name",
    unnamed: "Passkey",
    current: "this session",
    currentLink: "this session · via device link",
    synced: "Can sync to your other devices",
    deviceBound: "Only on this device",
    never: "Not used yet",
    dates: (created: string, used: string) =>
      `Added ${created} · last used ${used}`,
    last: "You cannot remove your last passkey. Add another passkey first.",
    verifyTitle: "Confirm with a passkey first",
    verify: "Confirm and continue",
    verifyRemove: "Confirm and remove",
    why: "It has been over 10 minutes since you last used a passkey in this browser, so Habitat checks that it is you, not someone using a browser left open.",
    verifyStep: "Confirm with a passkey you already have.",
    createStep: "Choose where to save the new passkey.",
    removeTitle: (name: string) => `Remove ${name}?`,
    removeHint:
      "This passkey will no longer work, and browsers signed in with it will be signed out. You can remove the key left on your device in its settings.",
    removeSelf:
      "This browser signed in with that key, so you will be signed out here too.",
    oneLeft: "You will have only one passkey left.",
    linkTitle: "This browser signed in via a device link",
    linkHint:
      "A sign-in transferred from another device cannot add or remove passkeys.",
    signedOut: "You have signed out",
    signedOutHint:
      "The key may still be in your device’s keychain, but Habitat no longer accepts it.",
    unsupported: "This browser does not support passkeys",
    unsupportedHint:
      "Open the link in an up-to-date browser. A password cannot be used instead.",
    expired: "The link has expired",
    used: "The link has already been used",
    invalid: "This link does not work",
    cancelled: "Confirmation was interrupted. You can try again.",
    rejected:
      "Confirmation failed. Try again with the same or another passkey.",
    unavailable:
      "No reply was received. Check your passkeys before trying again.",
    saved: "Passkey saved. Sign in with it.",
  },
  {
    organisationIntro: "Sign in with your organisation account.",
    organisationSignIn: "Sign in with your organisation",
  },
);

```
