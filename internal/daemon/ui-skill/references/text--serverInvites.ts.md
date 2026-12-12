# text/serverInvites.ts

Generated from web/src/text/serverInvites.ts; do not edit.

```tsx
import { catalog } from "../i18n";

export const inviteText = catalog(
  {
    heading: "Kutsut",
    invite: "Kutsu",
    invitation: "Kutsu",
    note: "Kenelle kutsu on? (valinnainen)",
    noteLong: "Lyhennä muistiinpanoa.",
    admin: "Kutsu ylläpitäjäksi",
    adminLink: "Ylläpitäjäkutsu",
    duration: "Linkki toimii kerran ja on voimassa 72 tuntia.",
    mint: "Luo kutsulinkki",
    once: "Kopioi linkki nyt. Sitä ei näytetä uudelleen.",
    address: "Kutsulinkki",
    copy: "Kopioi linkki",
    copied: "Kopioitu",
    done: "Valmis",
    cancel: "Peruuta",
    revoke: "Peru kutsu",
    refresh: "Päivitä kutsut",
    open: "Avoin",
    used: "Käytetty",
    revoked: "Peruttu",
    expires: (date: string) => `voimassa ${date} asti`,
    createdBy: (name?: string) =>
      name ? `Tekijä: ${name}` : "Tekijän nimi ei ole saatavilla",
    disabled: "Palvelimen pääkäyttäjä ei ole sallinut uusia kutsuja.",
    unavailable:
      "Kutsujen tilaa ei voitu varmistaa. Päivitä lista ennen uutta yritystä.",
    full: "Kutsulista on täynnä. Voit luoda uuden linkin, kun aiempi vanhenee.",
  },
  {
    heading: "Invitations",
    invite: "Invite",
    invitation: "Invitation",
    note: "Who is this for? (optional)",
    noteLong: "Shorten the note.",
    admin: "Invite as an administrator",
    adminLink: "Administrator invitation",
    duration: "The link works once and is valid for 72 hours.",
    mint: "Create invitation link",
    once: "Copy the link now. It won’t be shown again.",
    address: "Invitation link",
    copy: "Copy link",
    copied: "Copied",
    done: "Done",
    cancel: "Cancel",
    revoke: "Revoke invitation",
    refresh: "Refresh invitations",
    open: "Open",
    used: "Used",
    revoked: "Revoked",
    expires: (date) => `expires ${date}`,
    createdBy: (name) =>
      name ? `Created by ${name}` : "Creator’s name unavailable",
    disabled: "The operator has not enabled new invitations on this server.",
    unavailable:
      "Could not confirm the invitations. Refresh the list before trying again.",
    full: "The invitation list is full. You can create another link when an earlier one expires.",
  },
);

```
