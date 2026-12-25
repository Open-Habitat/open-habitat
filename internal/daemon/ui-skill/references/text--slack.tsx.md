# text/slack.tsx

Generated from web/src/text/slack.tsx; do not edit.

```tsx
import type { ReactNode } from "react";
import { catalog } from "../i18n";

const fi = {
  title: "Slack",
  setup: (manifest: ReactNode, apps: ReactNode) => (
    <>
      Luo ja asenna työtilan sisäinen sovellus {manifest}. Kopioi sen {apps}
      -sivulta User OAuth Token ja liitä se tähän.
    </>
  ),
  manifest: "mallitiedostosta",
  apps: "OAuth & Permissions",
  token: "Slackin User OAuth Token",
  verify: "Tarkista tunniste",
  verified: (team: string, user: string) =>
    `Tarkistettu: työtila ${team}, käyttäjä ${user}.`,
  workspace: (team: string, user: string) =>
    `Työtila ${team} · käyttäjä ${user}`,
  save: "Yhdistä työtila",
  remove: "Katkaise yhteys",
  retryRemove: "Yritä katkaisua uudelleen",
  pending: "Yhteyden katkaisua ei ole vahvistettu.",
  saved:
    "Työtila yhdistetty lukemista varten. Käytä Slackin työkaluja uudessa keskustelussa.",
  removed: "Yhteys katkesi Habitatissa.",
  revoke: (apps: ReactNode) => (
    <>Voit mitätöidä tunnisteen Slackissa sovelluksen {apps}-sivulla.</>
  ),
  loading: "Luetaan Slack-yhteyksiä…",
  unavailable: "Slack-yhteyttä ei voi juuri nyt käyttää.",
  denied:
    "Slack ei hyväksynyt tunnistetta. Tarkista, että kopioit User OAuth Token -tunnisteen.",
  excess:
    "Tunnisteella on muita kuin sallittuja lukuoikeuksia. Poista ylimääräiset oikeudet Slackissa ja asenna sovellus uudelleen.",
  excessNames: (scopes: string) =>
    `Havaittuja ylimääräisiä oikeuksia: ${scopes}.`,
  missing:
    "Tunnisteella ei ole Slackin lukuoikeuksia. Tarkista sovelluksen oikeudet.",
  changed: "Työtila tai käyttäjä vaihtui. Tarkista tunniste uudelleen.",
  different:
    "Työtila on yhdistetty toisella Slack-tunnuksella. Katkaise aiempi yhteys ennen vaihtoa.",
  limit: "Katkaise jokin Slack-yhteys ennen uuden työtilan yhdistämistä.",
  saveUncertain:
    "Yhdistämistä ei voitu vahvistaa. Tarkista tila ja yhdistä tarvittaessa uudelleen.",
};

export const slackText = catalog(fi, {
  title: "Slack",
  setup: (manifest, apps) => (
    <>
      Create and install an internal app from the {manifest}. Copy its User
      OAuth Token from {apps} and paste it here.
    </>
  ),
  manifest: "app manifest",
  apps: "OAuth & Permissions",
  token: "Slack User OAuth Token",
  verify: "Verify token",
  verified: (team, user) => `Verified: workspace ${team}, user ${user}.`,
  workspace: (team, user) => `Workspace ${team} · user ${user}`,
  save: "Connect workspace",
  remove: "Disconnect",
  retryRemove: "Retry disconnect",
  pending: "Disconnection hasn’t been confirmed.",
  saved:
    "Workspace connected for reading. Use the Slack tools in a new conversation.",
  removed: "Disconnected from Habitat.",
  revoke: (apps) => (
    <>To revoke the token in Slack, open the app’s {apps} page.</>
  ),
  loading: "Reading Slack connections…",
  unavailable: "Slack is unavailable right now.",
  denied:
    "Slack didn’t accept the token. Check that you copied the User OAuth Token.",
  excess:
    "The token has permissions beyond the allowed read scopes. Remove the extra scopes in Slack and reinstall the app.",
  excessNames: (scopes) => `Extra scopes include: ${scopes}.`,
  missing: "The token has no Slack read permissions. Check the app’s scopes.",
  changed: "The workspace or user changed. Verify the token again.",
  different:
    "This workspace is connected as another Slack user. Disconnect it before switching users.",
  limit: "Disconnect a Slack workspace before connecting another.",
  saveUncertain:
    "Habitat couldn’t confirm the connection. Check its status and reconnect if needed.",
});

```
