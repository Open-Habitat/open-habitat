import { catalog } from "../i18n";

// Settings › Tiedot agenteille › Microsoft suojatussa säilössä: confirming
// a request a command-line tool printed a code for.
const fi = {
  open: "Vahvista komentorivin pyyntö",
  title: "Komentorivin pyyntö",
  intro:
    "Komentorivityökalu näyttää koodin. Anna se tähän, niin näet, mitä työkalu pyytää. Mitään ei tehdä ennen kuin vahvistat.",
  codeLabel: "Koodi",
  next: "Jatka",
  cancel: "Peruuta",
  close: "Sulje",
  confirm: "Vahvista",
  deny: "Hylkää",
  invalid: "Koodi on kahdeksan merkkiä, esimerkiksi BCDF-2345.",
  status: "Komentorivi pyytää näyttämään suojatun säilön Microsoft-yhteydet.",
  move: (address: string, level: string) =>
    `Komentorivi pyytää siirtämään yhteyden ${address} suojattuun säilöön tasolla ${level}.`,
  moveNotes:
    "Siirto tehdään uudella Microsoft-kirjautumisella, jonka koodin komentorivi näyttää. Nykyinen kirjautuminen, sen välimuistit ja kansiosynkronointi poistetaan kotihakemistostasi.",
  disconnect: (address: string) =>
    `Komentorivi pyytää poistamaan yhteyden ${address} suojatusta säilöstä. Agentit eivät sen jälkeen pääse siihen.`,
  onlyIfYours:
    "Vahvista vain, jos itse käynnistit pyynnön tai pyysit agenttia tekemään sen.",
  webSearchStatus:
    "Komentorivi pyytää näyttämään, onko hakuavain suojatussa säilössä.",
  webSearchKey:
    "Komentorivi pyytää tallentamaan uuden Brave-hakuavaimen suojattuun säilöön. Se korvaa aiemman avaimen, ja kotihakemiston avaintiedostoon jää vain paikkamerkki.",
  webSearchDisconnect:
    "Komentorivi pyytää poistamaan hakuavaimen suojatusta säilöstä. Agenttien verkkohaulla ei sen jälkeen ole avainta.",
  onlyYourKey:
    "Vahvista vain, jos itse annoit avaimen komentoriville. Agentin ei pidä koskaan käsitellä avainta.",
  confirmed: "Vahvistettu. Jatka komentorivillä.",
  confirmedMove:
    "Vahvistettu. Komentorivi näyttää seuraavaksi Microsoftin kirjautumiskoodin.",
  denied: "Pyyntö hylättiin. Mitään ei tehty.",
  failed: {
    notFound:
      "Koodia ei löytynyt. Se voi olla väärin kirjoitettu, vanhentunut tai jo käytetty.",
    tooMany:
      "Liian monta väärää koodia. Yritä uudelleen kymmenen minuutin päästä.",
    mismatch: "Pyyntö muuttui vahvistuksen aikana. Mitään ei tehty.",
    busy: "Toinen kirjautuminen tai muutos on kesken. Yritä hetken päästä uudelleen.",
    refused: "Suojattu säilö kieltäytyi muutoksesta. Mitään ei muuttunut.",
    session_ended: "Kirjautumisesi päättyi. Mitään ei tehty.",
    companion_unavailable:
      "Suojattu säilö ei vastannut. Lue tila ennen uutta yritystä.",
    native_unavailable:
      "Suojattu säilö muuttui, mutta kotihakemiston avaintiedostoa ei voitu päivittää. Lue tila ennen uutta yritystä.",
    unknown:
      "Pyynnön tila jäi epäselväksi. Lue yhteyksien tila ennen uutta yritystä.",
  } as Record<string, string>,
};

const en: typeof fi = {
  open: "Confirm a command-line request",
  title: "Command-line request",
  intro:
    "The command-line tool shows a code. Enter it here to see what the tool asks for. Nothing is done before you confirm.",
  codeLabel: "Code",
  next: "Continue",
  cancel: "Cancel",
  close: "Close",
  confirm: "Confirm",
  deny: "Deny",
  invalid: "The code has eight characters, for example BCDF-2345.",
  status:
    "The command line asks to list the Microsoft connections in protected storage.",
  move: (address: string, level: string) =>
    `The command line asks to move the connection ${address} into protected storage at level ${level}.`,
  moveNotes:
    "The move uses a fresh Microsoft sign-in whose code the command line shows. The current sign-in, its caches and folder sync are removed from your home.",
  disconnect: (address: string) =>
    `The command line asks to remove the connection ${address} from protected storage. Agents can no longer reach it.`,
  onlyIfYours:
    "Confirm only if you started the request yourself or asked your agent to.",
  webSearchStatus:
    "The command line asks to show whether the web search key is in protected storage.",
  webSearchKey:
    "The command line asks to store a new Brave Search key in protected storage. It replaces the earlier key, and the key file in your home keeps only a placeholder.",
  webSearchDisconnect:
    "The command line asks to remove the web search key from protected storage. Agents' web search then has no key.",
  onlyYourKey:
    "Confirm only if you gave the key to the command line yourself. An agent should never handle the key.",
  confirmed: "Confirmed. Continue on the command line.",
  confirmedMove:
    "Confirmed. The command line shows Microsoft's sign-in code next.",
  denied: "The request was denied. Nothing was done.",
  failed: {
    notFound: "No such code. It may be mistyped, expired or already used.",
    tooMany: "Too many wrong codes. Try again in ten minutes.",
    mismatch: "The request changed during confirmation. Nothing was done.",
    busy: "Another sign-in or change is in progress. Try again shortly.",
    refused: "Protected storage refused the change. Nothing changed.",
    session_ended: "Your session ended. Nothing was done.",
    companion_unavailable:
      "Protected storage did not answer. Read the state before another try.",
    native_unavailable:
      "Protected storage changed, but the key file in your home could not be updated. Read the state before another try.",
    unknown:
      "The request's outcome is unknown. Read the connections' state before another try.",
  },
};

export const microsoftCliText = catalog(fi, en);
