import { catalog } from "../i18n";

// Settings › Tiedot agenteille › Hakuavain suojatussa säilössä: the Brave
// Search key kept in the person's protected storage (experimental).
const fi = {
  title: "Hakuavain suojatussa säilössä",
  card: "Suojatussa säilössä · kotihakemistossa vain paikkamerkki",
  intro:
    "Säilytä Brave-hakuavain erillisellä palvelintilillä, johon agentit eivät pääse. Kotihakemiston avaintiedostoon jää vain paikkamerkki. Tallennettua avainta ei voi lukea takaisin.",
  notYet:
    "Tässä versiossa agenttien verkkohaku ei vielä käytä suojattua avainta. Kun avain on suojatussa säilössä, haku toimii vain malleilla, jotka hakevat itse.",
  absent: "Suojatussa säilössä ei ole avainta.",
  ready: "Avain on suojatussa säilössä, ja sen välityspalvelin on käynnissä.",
  unavailable:
    "Avain on suojatussa säilössä, mutta sen välityspalvelin ei ole käynnissä tällä palvelimella.",
  leftover:
    "Kotihakemiston avaintiedostossa on yhä paikkamerkki, vaikka suojatussa säilössä ei ole avainta. Poista se, niin voit tallentaa avaimen taas kotihakemistoon.",
  readFailed: "Suojatun säilön tilaa ei voitu lukea.",
  retry: "Lue uudelleen",
  store: "Tallenna avain…",
  replace: "Vaihda avain…",
  remove: "Poista suojatusta säilöstä",
  removeLeftover: "Poista paikkamerkki",
  dialogTitle: "Brave-hakuavain suojattuun säilöön",
  dialogIntro:
    "Avain menee suoraan suojattuun säilöön. Sitä ei näytetä enää kenellekään, eikä sitä kokeilla etukäteen.",
  replaces:
    "Avain korvaa kotihakemiston nykyisen avaimen. Käytä mieluiten uutta Bravelta saatua avainta: vanha voi olla yhä varmuuskopioissa.",
  keyLabel: "Brave Search -API-avain",
  notKey: "Avain on 16–256 kirjainta, numeroa, - tai _.",
  save: "Tallenna",
  cancel: "Peruuta",
  saving: "Tallennetaan…",
  failed: {
    companion_unavailable:
      "Suojattu säilö ei vastannut. Lue tila ennen uutta yritystä.",
    native_unavailable:
      "Suojattu säilö muuttui, mutta kotihakemiston avaintiedostoa ei voitu päivittää. Lue tila ennen uutta yritystä.",
    unknown: "Muutoksen tila jäi epäselväksi. Lue tila ennen uutta yritystä.",
  } as Record<string, string>,
};

const en: typeof fi = {
  title: "Web search key in protected storage",
  card: "In protected storage · your home holds only a placeholder",
  intro:
    "Keep the Brave Search key in a separate server account your agents cannot reach. The key file in your home keeps only a placeholder. A stored key cannot be read back.",
  notYet:
    "In this version agents' web search does not use the protected key yet. While the key is in protected storage, search works only with models that search on their own.",
  absent: "No key in protected storage.",
  ready: "The key is in protected storage, and its proxy is running.",
  unavailable:
    "The key is in protected storage, but its proxy is not running on this server.",
  leftover:
    "The key file in your home still holds a placeholder, though protected storage has no key. Remove it to save a key in your home again.",
  readFailed: "The state of protected storage could not be read.",
  retry: "Read again",
  store: "Store a key…",
  replace: "Replace the key…",
  remove: "Remove from protected storage",
  removeLeftover: "Remove the placeholder",
  dialogTitle: "Brave Search key into protected storage",
  dialogIntro:
    "The key goes straight into protected storage. It is never shown to anyone again, and it is not tried beforehand.",
  replaces:
    "The key replaces the current key in your home. Prefer a newly issued key from Brave: the old one may remain in backups.",
  keyLabel: "Brave Search API key",
  notKey: "A key is 16–256 letters, digits, - or _.",
  save: "Save",
  cancel: "Cancel",
  saving: "Saving…",
  failed: {
    companion_unavailable:
      "Protected storage did not answer. Read the state before another try.",
    native_unavailable:
      "Protected storage changed, but the key file in your home could not be updated. Read the state before another try.",
    unknown:
      "The change's outcome is unknown. Read the state before another try.",
  },
};

export const webSearchProtectedText = catalog(fi, en);
