# text/zoom.ts

Generated from web/src/text/zoom.ts; do not edit.

```tsx
import { catalog } from "../i18n";

export const zoomText = catalog(
  {
    ownAccount: "Oma Zoom-tili",
    experiment: "Kokeilu",
    revoke:
      "Habitat yrittää perua käyttöoikeuden myös Zoomissa. Kokoukset säilyvät.",
    revokeFailed:
      "Yhteys poistettiin Habitatista, mutta Zoom ei vahvistanut käyttöoikeuden perumista. Poista sovelluksen käyttöoikeus Zoomissa.",
    setup:
      "Luo yksityinen, käyttäjän valtuuttama Zoom General App. Ota käyttöön Public Client OAuth, lisää paluuosoite julkiselle asiakkaalle ja valitse alla olevat käyttöoikeudet. Liitä tähän vain julkinen asiakastunnus.",
    siteOff:
      "Zoom poistuu käyttäjien asetuksista eivätkä agentit voi enää käyttää sitä. Tämä ei poista kokouksia eikä peru käyttöoikeuksia Zoomissa.",
    invalidID: "Tarkista julkinen asiakastunnus (Public Client ID).",
    replace:
      "Jos tunnus vaihtuu, jokaisen käyttäjän pitää kirjautua Zoomiin uudelleen.",
  },
  {
    ownAccount: "Your Zoom account",
    experiment: "Experimental",
    revoke:
      "Habitat also tries to revoke access in Zoom. Existing meetings stay in Zoom.",
    revokeFailed:
      "The connection was removed from Habitat, but Zoom did not confirm revocation. Remove the app’s access in Zoom.",
    setup:
      "Create a private, user-managed Zoom General App. Enable Public Client OAuth, register the redirect URL on the public client, and select the scopes below. Paste only the public client ID here.",
    siteOff:
      "Zoom disappears from people’s settings and agents can no longer use it. This does not delete meetings or revoke access in Zoom.",
    invalidID: "Check the Public Client ID.",
    replace: "If the ID changes, each person needs to sign in to Zoom again.",
  },
);

```
