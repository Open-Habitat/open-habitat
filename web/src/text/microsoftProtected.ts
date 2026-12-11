import { catalog } from "../i18n";

const fi = {
  title: "Microsoft suojatussa säilössä",
  intro:
    "Suojatussa säilössä Microsoft-yhteyden kirjautumistiedot ovat erillisellä palvelintilillä, johon agentit ja muut käyttäjätunnuksellasi toimivat ohjelmat eivät pääse. Jokainen lähetys, poisto ja jako kysytään sinulta selaimessa.",
  notIsolated: "Ei eristetty",
  isolated: "Eristetty",
  unavailable: "Ei käytettävissä",
  signInRequired: "Vaatii uuden kirjautumisen",
  signInAgain: "Kirjaudu uudelleen",
  againIntro:
    "Palvelin pysähtyi, kun yhteyden kirjautumistiedot olivat juuri uusiutumassa, eikä ole varmaa, tallentuivatko uudet tiedot. Siksi yhteyttä ei käytetä ennen uutta kirjautumista. Kirjaudu yhteyden omalla tilillä.",
  againDone: "Yhteys on taas käytössä.",
  unfinished: "Siirto kesken",
  protect: "Siirrä suojattuun säilöön",
  finish: "Viimeistele siirto",
  remove: "Poista",
  retry: "Lue uudelleen",
  readFailed: "Suojatun säilön tilaa ei voitu lukea.",
  cancel: "Peruuta",
  close: "Sulje",
  start: "Kirjaudu Microsoftiin",
  confirmRemove: "Poista yhteys",
  moveTitle: "Siirrä suojattuun säilöön",
  freshSignIn:
    "Siirto tehdään uudella kirjautumisella. Nykyisiä kirjautumistietoja ei kopioida, vaan ne poistetaan kotihakemistostasi, kun uusi yhteys on valmis.",
  syncStops:
    "Yhteyden kansiosynkronointi loppuu. Jo synkronoidut tiedostot jäävät kotihakemistoosi tavallisina tiedostoina, eivätkä ne enää päivity.",
  noFileTools:
    "Agentti lataa liitteitä ja tiedostoja tiedostoiksi enintään 32 Mt kerrallaan. Isommat OneDrive- ja SharePoint-tiedostot se hakee latauslinkillä.",
  restart:
    "Avoimet keskustelut käyttävät suojattua yhteyttä, kun ne käynnistetään uudelleen.",
  priorGrant:
    "Aiempi kirjautuminen voi olla voimassa Microsoftilla, kunnes peruutat sen Microsoft-tilisi asetuksista.",
  codeAt: "Avaa osoite ja anna koodi:",
  expires: (seconds: string) => `Koodi vanhenee ${seconds} s kuluttua.`,
  waiting: "Odotetaan kirjautumista…",
  finishing: "Viimeistellään siirtoa…",
  done: "Yhteys on nyt suojatussa säilössä.",
  kept: "Nämä kansiot jäivät kotihakemistoosi. Ne eivät päivity eivätkä ole eristettyjä:",
  noLevel: "Yhteyden tasoa ei voitu lukea. Kirjaudu yhteyteen ensin uudelleen.",
  failed: {
    declined: "Kirjautuminen hylättiin.",
    expired: "Koodi vanheni ennen kirjautumista.",
    consent_required:
      "Organisaatiosi ylläpidon täytyy hyväksyä sovellus ennen kirjautumista.",
    account_mismatch:
      "Kirjauduit eri tilillä. Kirjaudu yhteyden omalla tilillä.",
    nothing_granted: "Kirjautuminen ei antanut yhtään käyttöoikeutta.",
    application_missing:
      "Palvelimella ei ole Microsoft-sovellusta tälle organisaatiolle ja tasolle.",
    failed: "Kirjautuminen ei onnistunut.",
    busy: "Toinen kirjautuminen on kesken. Yritä hetken päästä uudelleen.",
    activate:
      "Suojattua säilöä ei voitu ottaa käyttöön. Nykyinen yhteys toimii edelleen. Yritä myöhemmin uudelleen.",
    notHeld:
      "Suojattu säilö ei vastannut yhteyden puolesta. Nykyinen yhteys toimii edelleen.",
    uncertain:
      "Siirron tila jäi epäselväksi. Lue tila uudelleen ennen uutta yritystä.",
  },
  removeConfirm:
    "Yhteys katkaistaan ja sen kirjautumistiedot poistetaan suojatusta säilöstä. Agentit eivät enää pääse siihen.",
  removed: "Yhteys poistettiin.",
};

const en: typeof fi = {
  title: "Microsoft in protected storage",
  intro:
    "In protected storage a Microsoft connection's sign-in lives in a separate server account that your agents and other programs running as you cannot reach. Every send, deletion and share is asked of you in the browser.",
  notIsolated: "Not isolated",
  isolated: "Isolated",
  unavailable: "Unavailable",
  signInRequired: "Needs a fresh sign-in",
  signInAgain: "Sign in again",
  againIntro:
    "The server stopped just as the connection's sign-in was being renewed, and it is not certain that the renewed sign-in was saved. So the connection is not used until you sign in again. Use the connection's own account.",
  againDone: "The connection works again.",
  unfinished: "Move unfinished",
  protect: "Move to protected storage",
  finish: "Finish the move",
  remove: "Remove",
  retry: "Read again",
  readFailed: "The protected storage could not be read.",
  cancel: "Cancel",
  close: "Close",
  start: "Sign in to Microsoft",
  confirmRemove: "Remove connection",
  moveTitle: "Move to protected storage",
  freshSignIn:
    "The move uses a fresh sign-in. The current sign-in is not copied; it is deleted from your home once the new connection is ready.",
  syncStops:
    "The connection's folder sync stops. Files already synced stay in your home as ordinary files and no longer update.",
  noFileTools:
    "The agent downloads attachments and files to files up to 32 MiB at a time. Larger OneDrive and SharePoint files it fetches through a download link.",
  restart: "Open conversations use the protected connection once restarted.",
  priorGrant:
    "The earlier sign-in may stay valid at Microsoft until you revoke it in your Microsoft account settings.",
  codeAt: "Open the address and enter the code:",
  expires: (seconds: string) => `The code expires in ${seconds} s.`,
  waiting: "Waiting for the sign-in…",
  finishing: "Finishing the move…",
  done: "The connection is now in protected storage.",
  kept: "These folders stayed in your home. They no longer update and are not isolated:",
  noLevel:
    "The connection's level could not be read. Sign in to it again first.",
  failed: {
    declined: "The sign-in was declined.",
    expired: "The code expired before the sign-in.",
    consent_required:
      "Your organization's administrators must approve the application first.",
    account_mismatch:
      "You signed in with another account. Use the connection's own account.",
    nothing_granted: "The sign-in granted no permission.",
    application_missing:
      "The server has no Microsoft application for this organization and level.",
    failed: "The sign-in did not succeed.",
    busy: "Another sign-in is in progress. Try again shortly.",
    activate:
      "Protected storage could not be started. The current connection still works. Try again later.",
    notHeld:
      "Protected storage did not answer for the connection. The current connection still works.",
    uncertain:
      "The move's outcome is unknown. Read the state again before another try.",
  },
  removeConfirm:
    "The connection is disconnected and its sign-in deleted from protected storage. Agents can no longer reach it.",
  removed: "The connection was removed.",
};

export const microsoftProtectedText = catalog(fi, en, {
  failed: {
    consent_required:
      "Your organisation's administrators must approve the application first.",
    application_missing:
      "The server has no Microsoft application for this organisation and level.",
  },
});
