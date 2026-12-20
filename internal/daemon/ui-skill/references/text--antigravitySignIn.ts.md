# text/antigravitySignIn.ts

Generated from web/src/text/antigravitySignIn.ts; do not edit.

```tsx
import { catalog } from "../i18n";

const fi = {
  title: "Antigravity",
  checking: "Tarkistetaan kirjautumista…",
  signed_in: "Kirjautunut sisään",
  signed_out: "Ei kirjautunut sisään",
  pending: "Odotetaan Googlen kirjautumislinkkiä…",
  code: "Kirjaudu Googlessa ja kopioi saamasi kertakäyttöinen koodi tähän.",
  verifying: "Antigravity tarkistaa koodia…",
  cancelled: "Kirjautuminen keskeytettiin.",
  expired: "Kirjautumisaika päättyi. Aloita uudelleen.",
  failed:
    "Kirjautuminen ei onnistunut. Aloita uudelleen ja käytä uutta koodia.",
  unavailable:
    "Antigravityn kirjautumista ei voitu tarkistaa. Pyydä ylläpitäjää tarkistamaan Antigravity CLI:n asennus.",
  upgrade_required:
    "Kirjautuminen asetuksista vaatii Antigravity CLI:n version 1.5.28 tai uudemman. Pyydä ylläpitäjää päivittämään se.",
  busy: "Toinen Antigravityn kirjautumistoiminto on kesken.",
  sign_out_failed:
    "Uloskirjautumista ei voitu varmistaa. Tarkista tila uudelleen.",
  unknown: "Kirjautumisen tilaa ei voitu varmistaa. Tarkista tila uudelleen.",
  start: "Kirjaudu sisään",
  cancel: "Keskeytä",
  check: "Tarkista tila",
  open: "Avaa Googlen kirjautuminen",
  codeLabel: "Kertakäyttöinen koodi",
  send: "Vahvista koodi",
  signOut: "Kirjaudu ulos",
  signOutEffect:
    "Uloskirjautuminen keskeyttää käynnissä olevat Antigravity-keskustelut.",
};

export const antigravitySignInText = catalog(
  fi,
  {
    title: "Antigravity",
    checking: "Checking sign-in…",
    signed_in: "Signed in",
    signed_out: "Signed out",
    pending: "Waiting for the Google sign-in link…",
    code: "Sign in at Google, then paste the one-time code here.",
    verifying: "Antigravity is checking the code…",
    cancelled: "Sign-in was canceled.",
    expired: "Sign-in expired. Start again.",
    failed: "Sign-in didn’t complete. Start again and use a new code.",
    unavailable:
      "Could not check Antigravity sign-in. Ask your operator to check the Antigravity CLI installation.",
    upgrade_required:
      "Signing in from Settings requires Antigravity CLI 1.5.28 or newer. Ask your operator to update it.",
    busy: "Another Antigravity sign-in operation is in progress.",
    sign_out_failed:
      "Sign-out could not be confirmed. Check your status again.",
    unknown: "Sign-in status could not be confirmed. Check your status again.",
    start: "Sign in",
    cancel: "Cancel",
    check: "Check status",
    open: "Open Google sign-in",
    codeLabel: "One-time code",
    send: "Confirm code",
    signOut: "Sign out",
    signOutEffect: "Signing out interrupts running Antigravity conversations.",
  },
  { cancelled: "Sign-in was cancelled." },
);

```
