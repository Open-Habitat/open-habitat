# text/siteText.ts

Generated from web/src/text/siteText.ts; do not edit.

```tsx
import { catalog } from "../i18n";

const fi = {
  title: "Palvelimen säännöt",
  limit:
    "Teksti ohjaa ihmisiä ja agentteja. Se ei tunnista eikä estä aineistoa.",
  introduction:
    "Ylläpitäjä on kirjoittanut tämän kaikille palvelimen käyttäjille. Sama teksti tulee Habitatin mukana toimitettujen Pi-agenttien ohjeisiin.",
  beforeOwn: "Ennen omia ohjeitasi",
  acknowledge: "Olen lukenut",
  acknowledged: (when: string) => `Kuittausaika käyttöönotossa: ${when}.`,
  order: "Agentin ohjeiden järjestys",
  habitat: "Habitatin ympäristöohje",
  personal: "Henkilön omat ohjeet",
  project: "Työtilan AGENTS.md",
  preview: "Henkilö näkee",
  previewEmpty: "Tyhjää tekstiä ei näytetä.",
  editor: "Sääntöteksti",
  effect:
    "Uusi henkilö kuittaa tekstin ennen Ohjeet agentille -vaihetta tai ennen kuin avaa ensimmäisen hänelle jaetun tuotoksen. Jo liittyneet näkevät sen kohdassa Asetukset › Tili › Ohjeet agentille ilman uutta kuittausta.",
  reach:
    "Teksti tulee uusiin ja uudelleen käynnistettyihin Pi-keskusteluihin sekä päätteen ja Taskfleetin käynnistämiin istuntoihin, kun ne käyttävät Habitatin mukana toimitettua Pi-käynnistintä. Itse asennetut Pi-versiot ja muut agenttiohjelmat eivät saa tekstiä automaattisesti.",
  save: "Tallenna teksti",
  saving: "Tallennetaan…",
  saved: "Teksti tallennettu.",
  clearHint:
    "Tyhjennä kenttä ja tallenna, jos haluat poistaa tekstin näkyvistä.",
  active: "Julkaistu",
  inactive: "Ei julkaistu",
  loading: "Luetaan tekstiä…",
  unavailable: "Palvelimen tekstiä ei voitu lukea.",
  saveFailed:
    "Tallennusta ei voitu varmistaa. Lue tallennettu teksti ennen kuin yrität uudelleen.",
  saveConflict:
    "Tallennettu teksti tai muu palvelimen sääntö muuttui. Lue tilanne ennen kuin tallennat uudelleen.",
  ackFailed: "Kuittausta ei voitu varmistaa. Yritä uudelleen.",
  ackConflict: "Tilanne muuttui. Lue nyt näkyvä teksti ennen kuittausta.",
  tooLong: "Lyhennä tekstiä. Enimmäispituus on 600 tavua.",
  reload: "Lue tallennettu teksti",
  discardAndReload: "Hylkää luonnos ja lue tallennettu teksti",
};

export const siteTextCopy = catalog(fi, {
  title: "Site rules",
  limit:
    "The text guides people and agents. It does not detect or block material.",
  introduction:
    "An administrator wrote this for everyone on the site. The same text is included in the instructions for the Pi agents shipped with Habitat.",
  beforeOwn: "Before your own instructions",
  acknowledge: "I’ve read this",
  acknowledged: (when) => `Onboarding acknowledgement: ${when}.`,
  order: "Order of the agent’s instructions",
  habitat: "Habitat’s environment guide",
  personal: "The person’s own instructions",
  project: "The workspace’s AGENTS.md",
  preview: "What the person sees",
  previewEmpty: "Empty text is not shown.",
  editor: "Rules text",
  effect:
    "New people acknowledge this just before Agent instructions, or before they first open something shared with them. People who have already joined see it in Settings › Account › Agent instructions without acknowledging it again.",
  reach:
    "New or restarted Habitat Pi conversations get the text, as do terminal sessions and Taskfleet workers that use Habitat’s shipped Pi launcher. Separately installed Pi versions and other agent programs don’t get it automatically.",
  save: "Save text",
  saving: "Saving…",
  saved: "Text saved.",
  clearHint: "Clear the field and save to remove the published text.",
  active: "Published",
  inactive: "Not published",
  loading: "Reading text…",
  unavailable: "Could not read the site text.",
  saveFailed:
    "Could not confirm the save. Read the published text before trying again.",
  saveConflict:
    "The published text or another site rule changed. Read the current state before saving again.",
  ackFailed: "Could not confirm your acknowledgement. Try again.",
  ackConflict:
    "The site’s rules changed. Read the text shown now before acknowledging it.",
  tooLong: "Shorten the text to 600 bytes or less.",
  reload: "Read published text",
  discardAndReload: "Discard draft and read published text",
});

```
