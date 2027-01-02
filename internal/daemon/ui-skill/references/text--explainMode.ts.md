# text/explainMode.ts

Generated from web/src/text/explainMode.ts; do not edit.

```tsx
import { altKey } from "../components/altKey";
import {
  terminalCopyKey,
  terminalPasteKey,
} from "../components/terminalKeyboard";
import { terminalShortcutHint } from "../components/terminalShortcut";
import { catalog } from "../i18n";

// The explain mode (components/ExplainMode.tsx): the bar, the
// card each part of the screen shows while the mode is on, and the state
// card of a conversation. The cards are also the agent's description of the
// interface: each card's id names a part in components/explainParts.ts,
// which says which element it is (its test id or class), its kind and its
// shortcut.
//
// How a card speaks (proto-explain-mode-r6, style 1):
// - name: the same word as on screen or in the button's tooltip.
// - lead: what the part does for you, starting with a verb or "Shows";
//   never "This button…"; about 12 words at most.
// - know: the one thing worth knowing (what is kept, what does not happen,
//   when it is grey, where it is on a phone); about 20 words; absent when
//   there is nothing to say.
// - keyboard: a desktop-only shortcut hint; omitted on touch screens.
// - try: what a press does, as an imperative; only where a press is safe.
//   Archive, delete and sign out tell how to undo instead.
// - grey: shown only while the part is disabled; menu: shown only when the
//   part is a row of ⋯ instead of the top bar.
// Second person, calm and direct, no internals (paths, protocols, model
// ids). A card does not repeat what the part already says: a settings page
// has one card, its rows describe themselves.
//
// states: the card of the conversation as a whole, by the state the screen
// shows (the header's dot, the latest turn). `can` lists what you can do now,
// each keyed by the card id of the part that does it.
const fi = {
  bar: {
    title: "Selitystila",
    hint: "Osoita mitä tahansa kohtaa; napsautus toimii kuten aina.",
    hintTouch: "Napauta mitä tahansa kohtaa, niin näet, mitä se tekee.",
    now: "Tilanne",
    showState: "Näytä tilanne",
    stop: "Lopeta",
    report: "Ilmoita virheestä",
    reportDescription:
      "Osoita kohtaa ja paina F, niin ilmoitat sen selityksen virheestä. Napsautus avaa yleisen palautteen Habitatista.",
  },
  card: {
    clickHint: (action: string) => `Napsautus: ${action}.`,
    clickOpens: "Napsautus avaa sen; selitystila pysyy päällä.",
    tapAgain: "Napauta uudelleen, niin se tapahtuu.",
    open: "Avaa",
    close: "Sulje kortti",
    waits:
      "Selitystilassa tämä odottaa, jotta mitään ei tapahdu vahingossa. Lopeta tila, niin painike toimii.",
    waited:
      "Selitystilassa tämä ei tee mitään. Lopeta tila (Esc), niin painike toimii.",
    onlyHover:
      "Näkyy vain, kun osoitin on rivillä. Kosketusnäytöllä se näkyy aina.",
    now: "Tilanne nyt",
    can: "Voit nyt",
    pinned: "Kiinnitetty",
  },
  feedback: {
    report: "Ilmoita virheestä",
    reportSub: "Selitys on väärin tai puutteellinen",
    reportKey: "F: ilmoita virheestä tässä selityksessä.",
    dest: "Julkinen GitHub-issue · tarvitset GitHub-tilin",
    label: "Mitä selityksessä pitäisi korjata",
    placeholder: "Mikä on väärin tai mitä puuttuu?",
    needText: "Kirjoita ensin, mitä korjataan.",
    tooLong: (max: string) => `Enintään ${max} merkkiä.`,
    send: "Avaa GitHubissa",
    newTab: "(avautuu uuteen välilehteen)",
    cancel: "Peru",
    facts:
      "Avautuu uuteen välilehteen valmiina issuena. Se lähtee, kun painat GitHubissa Submit, ja on julkinen. Tälle palvelimelle ei jää mitään.",
    what: "Näytä, mitä lähtee",
    whatLead:
      "Avautuu GitHubiin. Mukana on vain tekstisi, kortin nimi ja tunnus, Open Habitatin versio ja kieli:",
    finishFirst: "Lähetä tai peru ilmoitus ensin, niin kirjoittamasi ei katoa.",
    done: "Avattu GitHubissa. Ilmoitus lähtee, kun painat siellä Submit.",
    noAccount:
      "GitHub pyytää tarvittaessa kirjautumaan. Voit kopioida ilmoituksen tekstin tästä.",
    copy: "Kopioi teksti",
    copied: "Teksti kopioitu.",
    copyFailed: "Kopiointi ei onnistunut.",
    reported: "Avasit tästä kortista ilmoituksen GitHubiin.",
  },
  strip: {
    title: "Mitä näytöllä on?",
    text: "Vie osoitin minkä tahansa kohdan päälle, niin näet, mitä se tekee.",
    textTouch: "Napauta mitä tahansa kohtaa, niin näet, mitä se tekee.",
    go: "Selitä nämä mulle",
    end: "Lopeta selitys",
    close: "Sulje nauha",
  },
  entry: "Selitä tämä näkymä",
  shortEntry: "Selitä",
  workerLegend: {
    caption: "Workerien merkit",
    working: "Työskentelee",
    idle: "Odottaa sinua",
    waiting_parent: "Odottaa pääagenttia",
    unknown: "Tila ei tiedossa",
    merged: "Valmis",
    unfinished: "Kesken, työ tallessa",
    failed: "Epäonnistui, ei työtä tallessa",
    unmerged: "Päättyi keskeneräisenä, ei työtä tallessa",
    checking: "Agentti käsittelee pyyntöä",
    answer: "Odottaa vastaustasi",
    reported: "Avustajan uusi kierrosraportti",
    refused: "Avustajan kierros ei käynnistynyt",
    waited: "Kehä: agentti odottaa workeria",
    gone: "Työn jäljet poistettu",
  },
  kinds: {
    panel: "Paneeli",
    once: "Kertatoiminto",
    info: "Tietoa",
    menu: "Valikko",
    nav: "Siirtyminen",
    list: "Luettelo",
    input: "Kirjoitus",
    page: "Asetussivu",
  },
  cards: {
    TP01: {
      name: "Oma Pi-kokeilu",
      lead: "Näyttää keskustelun, jonka vain sinä voit avata.",
      know: "Tähän keskusteluun ei voi kutsua muita. Löydät sen uudelleen samasta osoitteesta.",
    },
    TP02: {
      name: "Aloita oma Pi-kokeilu",
      lead: "Aloittaa erillisen Pi-keskustelun tässä työtilassa.",
      know: "Voit lähettää viestin, kun Pi ilmoittaa odottavansa sitä.",
    },
    TP03: {
      name: "Lähetä",
      lead: "Antaa viestisi Pi:lle, kun se odottaa uutta viestiä.",
      know: "Viestiä ei jätetä jonoon, jos Pi on varattu tai yhteys on poikki.",
    },
    TP04: {
      name: "Pysäytä",
      lead: "Pyytää Pi:tä keskeyttämään tämän vuoron.",
      know: "Keskustelu jää auki. Pysäytys ei peru jo tehtyjä muutoksia.",
    },
    TP05: {
      name: "Päätä keskustelu",
      lead: "Päättää keskustelun ja estää uudet viestit.",
      know: "Voit lukea aiemmat viestit niin kauan kuin työtila näkyy sinulle.",
    },
    TP06: {
      name: "Tarkista toiminnon tila",
      lead: "Tarkistaa, mitä viime pyynnöllesi tapahtui.",
      know: "Tarkistus ei lähetä viestiä uudelleen eikä kohdistu uudempaan vuoroon.",
    },
    TP07: {
      name: "Yritä avata sama keskustelu uudelleen",
      lead: "Yrittää avata saman kokeilukeskustelun luomatta toista.",
      know: "Jos Pi ei vielä vastaa, viestin lähettäminen pysyy poissa käytöstä.",
    },
    TP08: {
      name: "Jatka keskustelua tai palauta yhteys Pi:hin",
      lead: "Herättää lepotilassa olevan Pi:n tai palauttaa yhteyden jo käynnissä olevaan Pi:hin.",
      know: "Sama keskustelu jatkuu. Aiemman viestin lähetys ei toistu.",
    },
    NC01: {
      name: "Uusi keskustelu",
      lead: "Avaa tyhjän kentän, johon voit kirjoittaa ensimmäisen viestin.",
      know: "Keskustelua eikä agenttia aloiteta ennen kuin kirjoitat ja lähetät. Teksti jää luonnokseksi, ja plus löytää sen.",
    },
    NC02: {
      name: "Työtilan valinta",
      lead: "Näyttää, mihin työtilaan viesti menee, ja miten se ehdotettiin.",
      know: "Viisi nappia ovat omat valintasi. Muut näyttää kaikki työtilat. Työtilan vaihtaminen säilyttää tekstin ja liitteet.",
    },
    NC03: {
      name: "Omien nappien muokkaus",
      lead: "Järjestää, lisää ja poistaa työtiloja pikavalintojen napeista.",
      know: "Ensimmäinen on oletus, kun mikään työtila ei ole auki. Kumoa palauttaa edellisen listan.",
    },
    NC04: {
      name: "Työtilan tarjous",
      lead: "Kysyy, lisätäänkö yleistynyt työtila pikavalintoihin.",
      know: "Vastaus muistetaan, eikä samaa työtilaa ehdoteta uudelleen.",
    },
    NC05: {
      name: "Työtila #-merkillä",
      lead: "Valitsee työtilan viestin alusta.",
      know: "Toimii vain ensimmäisen viestin alussa. Muualla # on tavallista tekstiä.",
    },
    NC06: {
      name: "Uusi työtila",
      lead: "Valitsee, mihin työtilaan ensimmäinen viesti menee.",
      know: "Uusi-merkki poistuu, kun lähetät ensimmäisen viestin.",
      try: "Valitse työtila",
    },
    SA01: {
      name: "Palveluavaimet",
      lead: "Anna agenteille pääsy yhteisiin palveluihin näyttämättä niille avaimia.",
      know: "Tallennetut avaimet toimivat, kunnes poistat ne.",
    },
    SA02: {
      name: "Palveluavaimen tiedot",
      lead: "Avaa lomakkeen, jossa voit lisätä avaimen tai muuttaa sen tietoja.",
      know: "Tallennettua avainta ei näytetä. Syötä avain, jos lisäät osoitteen tai muutat otsaketta.",
    },
    SA03: {
      name: "Lähetä testipyyntö",
      lead: "Kokeilee avainta ensimmäisessä sallitussa osoitteessa.",
      know: "Testi ei tallenna asetuksia. Jos muutat kenttiä, lähetä uusi testi.",
    },
    SA04: {
      name: "Tallenna avain",
      lead: "Ottaa testatun avaimen käyttöön sallituissa osoitteissa.",
      grey: "Tallennus avautuu, kun testipyyntö onnistuu näillä asetuksilla.",
    },
    SA05: {
      name: "Poista avain",
      lead: "Katkaisee agenttien pääsyn palveluun tällä avaimella.",
      know: "Poistoa ei voi perua. Voit lisätä avaimen myöhemmin uudelleen.",
    },
    SA06: {
      name: "Rajat",
      lead: "Avaa taulukon, jossa näet jokaisen henkilön tämän päivän käytön ja päivärajan avaimittain.",
      know: "Rajat ovat pyyntöjä vuorokaudessa ja uusiutuvat keskiyöllä.",
    },
    SA07: {
      name: "Muuta rajaa",
      lead: "Tallentaa valitun solun päivärajan.",
      know: "Raja tulee voimaan heti. Raja 0 ottaa palvelun pois henkilöltä.",
    },
    ST01: {
      name: "Palvelimen säännöt",
      lead: "Avaa yhteisen sääntötekstin asetukset.",
      try: "Avaa palvelimen säännöt",
    },
    ST02: {
      name: "Palvelimen säännöt",
      lead: "Näyttää ylläpitäjän kirjoittamat yhteiset ohjeet.",
      know: "Teksti ohjaa ihmisiä ja agentteja. Se ei tunnista eikä estä aineistoa.",
    },
    ST03: {
      name: "Tallenna teksti",
      lead: "Julkaisee tekstin palvelimella.",
      know: "Tyhjän tekstin tallennus poistaa tekstin näkyvistä.",
    },
    ST04: {
      name: "Olen lukenut",
      lead: "Merkitse teksti luetuksi, niin voit jatkaa.",
      know: "Kuittaus tallentuu vasta, kun jatkat.",
    },
    ST05: {
      name: "Jatka",
      lead: "Tallentaa kuittauksen ja avaa Ohjeet agentille -vaiheen.",
    },
    ST06: {
      name: "Lue tallennettu teksti",
      lead: "Lukee palvelimella nyt olevan tekstin.",
      know: "Tallentamaton luonnos korvautuu tallennetulla tekstillä.",
    },
    RU01: {
      name: "Säännöt",
      lead: "Avaa kaikille yhteiset Habitatin rajat ja näyttää, mistä kukin arvo tulee.",
      try: "Avaa säännöt",
    },
    RU02: {
      name: "Säännön arvo",
      lead: "Valitse uusi arvo ja tarkista sen vaikutus ennen tallennusta.",
      know: "Asetustiedostossa määrättyä arvoa ei voi muuttaa täällä.",
    },
    RU03: {
      name: "Palauta oletus",
      lead: "Näyttää, mikä arvo tulee tilalle, jos poistat selaimessa tallennetun valinnan.",
    },
    RU04: {
      name: "Tallenna sääntö",
      lead: "Ottaa tämän yhden muutoksen käyttöön koko palvelimella.",
    },
    RU05: {
      name: "Peruuta",
      lead: "Sulkee esikatselun. Voimassa oleva sääntö ei muutu.",
    },
    SR01: {
      name: "Ajastukset",
      lead: "Avaa työn, jonka agentit tekevät puolestasi toistuvasti.",
      know: "Luku kertoo uudet ajastukset ja epäonnistuneet ajot. Uuden ajastuksen saat pyytämällä agenttia.",
      try: "Avaa Ajastukset",
    },
    SR02: {
      name: "Ajastus",
      lead: "Avaa ajastuksen toistuvuuden, ohjeen ja ajot.",
      know: "Uusi-merkki pysyy, kunnes avaat ajastuksen. Se ajetaan ajallaan avaamattakin.",
      try: "Avaa ajastus",
    },
    SR03: {
      name: "Aja nyt",
      lead: "Aloittaa ajon heti uutena keskusteluna.",
      know: "Seuraava ajastettu ajo pysyy ennallaan. Ajo ei ala, jos edellinen on yhä käynnissä.",
    },
    SR04: {
      name: "Keskeytä",
      lead: "Lopettaa ajot, kunnes jatkat. Ajastus ja sen ajot säilyvät.",
      know: "Jatka laskee seuraavan ajon siitä hetkestä; keskeytyksen aikaisia ajoja ei tehdä jälkikäteen.",
    },
    SR05: {
      name: "Ajastuksen toiminnot",
      lead: "Muuta keskustelussa, kopioi tunniste tai poista ajastus.",
      try: "Avaa valikko",
    },
    SR06: {
      name: "Milloin",
      lead: "Toistuvuus ajastuksen omassa aikavyöhykkeessä ja seuraava ajo laitteesi ajassa.",
    },
    SR07: {
      name: "Ajastimen viesti",
      lead: "Ohje, jolla jokainen ajo alkaa. Agentti kirjoitti sen, kun ajastus tehtiin.",
      know: "Ajon agentti ei näe keskustelua, jossa ajastus tehtiin, vaan vain tämän viestin.",
    },
    SR08: {
      name: "Muuta keskustelussa",
      lead: "Avaa keskustelun, jossa ajastus tehtiin, valmiilla luonnoksella.",
      know: "Ohjetta, aikaa ja mallia muuttaa agentti, kun pyydät.",
      try: "Avaa keskustelu",
    },
    SR09: {
      name: "Ajot",
      lead: "Jokainen ajo uusimmasta alkaen; ajo avaa oman keskustelunsa.",
      know: "Väliin jäänyt ajo kertoo syyn ja sen ajon, joka tehtiin tilalle.",
    },
    SR10: {
      name: "Avaa ajastus",
      lead: "Avaa ajastuksen, jonka ajo tämä keskustelu on.",
      try: "Avaa ajastus",
    },
    SR11: {
      name: "Edellinen ajo",
      lead: "Avaa saman ajastuksen edellisen ajon keskustelun.",
      try: "Avaa edellinen ajo",
    },
    SR12: {
      name: "Poista ajastus",
      lead: "Poistaa ajastuksen vahvistuksen jälkeen. Sen ajot jäävät keskusteluiksi.",
    },
    SR13: {
      name: "Valitse ajastukselle malli",
      lead: "Avaa mallilistan tälle ajastukselle. Oletus näyttää, minkä mallin ajastus perii.",
      know: "Valinta ei muuta keskustelujesi mallia.",
      try: "Avaa mallilista",
    },
    SR15: {
      name: "Mallivalinta",
      lead: "Valitse ajastukselle oma malli tai varamalli, tai jätä varamalli valitsematta.",
      know: "Valinta tallentuu heti. Vain keskusteluihin käyviä malleja ei voi valita. Ajastuksen oma malli ei kelpaa varamalliksi. Keskeytetty ajastus pysyy keskeytettynä, kunnes painat Jatka.",
    },
    SR16: {
      name: "Sulje mallivalinta",
      lead: "Sulkee listan muuttamatta valintaa.",
    },
    SR17: {
      name: "Avaa Tekoäly-asetukset",
      lead: "Avaa asetukset, joissa voit kytkeä ajastettuihin ajoihin sopivan mallin.",
      try: "Avaa Tekoäly-asetukset",
    },
    SR18: {
      name: "Epäonnistunut ajo",
      lead: "Näyttää syyn ja ajankohdat, jotka Habitat tietää tästä ajosta.",
      know: "Jos syytä ei saatu selville, ajon keskustelusta näet, mihin työ jäi.",
    },
    SR19: {
      name: "Kuittaa",
      lead: "Poistaa tämän ajon huomautuksen. Ajo näkyy edelleen Ajot-kohdassa epäonnistuneena.",
      know: "Kuittaus ei käynnistä uutta ajoa eikä muuta ajastusta.",
    },
    SR20: {
      name: "Valitse ajastukselle varamalli",
      lead: "Avaa mallilistan, josta varamalli tekee ajon, kun ajastuksen omaa mallia ei voi käyttää.",
      know: "Voit poistaa varamallin valitsemalla Ei varamallia. Ajastuksen oma malli ei kelpaa varamalliksi.",
      try: "Avaa mallilista",
    },
    SR21: {
      name: "Keskustelu",
      lead: "Valitse, alkaako seuraava ajo uudessa keskustelussa vai jatkaako se edellistä.",
    },
    SR22: {
      name: "Vaihda keskusteluvalinta",
      lead: "Valinta tallentuu heti ja koskee tulevia ajoja.",
      know: "Vanhoja keskusteluja ei yhdistetä. Jaettuun tai arkistoituun keskusteluun ei tule uusia ajoja.",
    },
    SR23: {
      name: "Muistiinpano",
      lead: "Avaa lista siitä, mitä agentti muistaa aiemmasta keskustelusta.",
      know: "Alkuperäiset viestit ovat yhä keskustelussa.",
    },
    SR24: {
      name: "Alkuperäinen kohta",
      lead: "Siirtyy viestiin, johon muistiinpanon rivi perustuu.",
    },
    SR25: {
      name: "Muuta muistiinpanon riviä",
      lead: "Avaa korjaus tai poiston vahvistus. Muisti ei muutu vielä.",
    },
    SR26: {
      name: "Tallenna muutos",
      lead: "Korjaa tai poista tämä rivi agentin muistista.",
      know: "Alkuperäiset viestit eivät muutu.",
    },
    SR28: {
      name: "Claude-kirjautuminen",
      lead: "Claude-kirjautuminen voi vaikuttaa tämän ajastuksen seuraavaan ajoon.",
      know: "Riviltä näet, onko ajolla käytettävissä toinen malli.",
    },
    SR27: {
      name: "Peruuta",
      lead: "Sulkee korjauksen tai poiston muuttamatta muistiinpanoa.",
    },
    WK01: {
      name: "Herätykset",
      lead: "Näyttää seuraavan herätyksen ajan. +N laskee muut odottavat herätykset.",
      know: "Avaa kaikki herätykset. Jokaisen aikaa voi muuttaa tai herätyksen perua erikseen.",
      try: "Avaa herätykset",
    },
    WK02: {
      name: "Odottavat herätykset",
      lead: "Näyttää agentin asettamat ajat ja muistiinpanot aikajärjestyksessä.",
    },
    WK03: {
      name: "Muuta aikaa…",
      lead: "Avaa tämän herätyksen ajan muutettavaksi.",
      know: "Muutos tulee voimaan vasta tallennettaessa.",
      try: "Muuta aikaa",
    },
    WK04: {
      name: "Peru herätys",
      lead: "Poistaa tämän herätyksen. Muut herätykset jäävät voimaan.",
      know: "Agentille kerrotaan perumisesta seuraavan viestisi mukana.",
    },
    WK05: {
      name: "Tallenna",
      lead: "Siirtää tämän herätyksen valitsemaasi tulevaan aikaan.",
    },
    WK06: {
      name: "Älä muuta",
      lead: "Sulkee ajan muokkauksen muuttamatta herätystä.",
    },
    WK07: {
      name: "Sulje herätykset",
      lead: "Sulkee listan. Herätykset pysyvät voimassa.",
    },
    WK08: {
      name: "Uusi herätysaika",
      lead: "Valitse tuleva päivä ja kellonaika laitteesi aikavyöhykkeessä.",
    },
    GH01: {
      name: "GitHub-yhteys",
      lead: "Näyttää, toimiiko agenttien GitHub-yhteys tällä palvelimella.",
      know: "Tunnus on palvelimen käyttämä GitHub-tili. Tuntematon tila ei tarkoita katkennutta yhteyttä.",
    },
    GH02: {
      name: "Oikeudet",
      lead: "Näyttää palvelimen nykyisen GitHub-valtuutuksen oikeudet.",
    },
    GH03: {
      name: "Kirjaudu uudelleen GitHubilla",
      lead: "Uusii palvelimelle tallennetun GitHub-valtuutuksen.",
      know: "Avaa GitHub-kirjautumisen samassa välilehdessä. Sallittu työnkulkujen lupa säilytetään.",
    },
    GH04: {
      name: "Katkaise yhteys…",
      lead: "Avaa ikkunan palvelimen GitHub-yhteyden katkaisemiseksi.",
      know: "Pelkkä ikkunan avaaminen ei poista valtuutusta. Selaimesta uloskirjautuminenkaan ei poista sitä.",
      try: "Avaa katkaisuikkuna",
    },
    GH05: {
      name: "Vahvista GitHubilla",
      lead: "Vahvistaa GitHubissa, että saat katkaista yhteyden.",
      know: "Palaat samaan ikkunaan. Katkaisu vaatii vielä oman painalluksensa.",
    },
    GH06: {
      name: "Katkaise yhteys",
      lead: "Poistaa GitHub-valtuutuksesi tältä palvelimelta.",
      know: "Työtilat ja keskustelut säilyvät. Yhteyden saa takaisin kirjautumalla GitHubilla; lupa jää GitHub-tilillesi.",
    },
    GH07: {
      name: "GitHub Actions -työnkulut",
      lead: "Näyttää, saavatko agentit muuttaa GitHubin työnkulkuja.",
      know: "Työnkulut voivat lukea repon salaisuudet. Puuttuva lupa estää työnkulkua muuttavan pushin.",
    },
    GH08: {
      name: "Salli GitHubissa",
      lead: "Pyytää GitHubilta luvan työnkulkujen muuttamiseen.",
      know: "Kirjautuminen avautuu samassa välilehdessä. Keskeneräisen kirjautumisen voi yrittää uudelleen.",
    },
    GH09: {
      name: "Poista lupa",
      lead: "Kirjaa valinnan pois ja avaa GitHub-kirjautumisen ilman työnkulkujen lupaa.",
      know: "Aiempi valtuutus ei peruunnu GitHubissa.",
    },
    GH10: {
      name: "Älä salli",
      lead: "Unohtaa toiveen sallia työnkulut, kun nykyisestä valtuutuksesta puuttuu lupa.",
      know: "Ei avaa GitHubia eikä muuta nykyistä valtuutusta.",
    },
    GH11: {
      name: "Peru",
      lead: "Poistaa keskeneräisen kirjautumisen merkinnän tältä kortilta.",
      know: "GitHubin oikeudet eivät muutu.",
    },
    GH12: {
      name: "GitHubin asetukset",
      lead: "Avaa GitHubin sovellusluvat uuteen välilehteen.",
      know: "Voit poistaa Open Habitatin luvan siellä itse.",
    },
    GH13: {
      name: "Tarkista uudelleen",
      lead: "Tarkistaa, voiko yhteyden nyt katkaista.",
      know: "Ei katkaise yhteyttä. Katkaisu vaatii erillisen painalluksen.",
    },
    GH14: {
      name: "GitHub-yhteys",
      lead: "Avaa yhdistämis- tai katkaisuikkunan. Painallus ei vielä muuta yhteyttä.",
    },
    GH15: {
      name: "Jatka tai yritä uudelleen",
      lead: "Hakee koodin, jolla annat luvan GitHubissa, tai jatkaa aiempaa yritystä, jos se on vielä kesken.",
    },
    GH16: {
      name: "Kopioi koodi",
      lead: "Kopioi GitHubissa syötettävän kertakoodin.",
    },
    GH17: {
      name: "Avaa GitHub",
      lead: "Avaa koodin syöttösivun uuteen välilehteen.",
    },
    GH18: {
      name: "Peruuta tai sulje",
      lead: "Pääset takaisin asetuksiin myös silloin, kun koodia tai vastausta vielä odotetaan.",
    },
    GH19: {
      name: "Vahvista ja katkaise",
      lead: "Pyytää pääsyavaimen ja kirjaa GitHubin ulos tältä palvelimelta. Et kirjaudu ulos Habitatista.",
    },
    GH20: {
      name: "Palauta pääsy GitHubiin",
      lead: "Avaa kaksi vaihetta, joilla Habitat saa organisaation repositorion taas käyttöönsä.",
    },
    GH21: {
      name: "Kirjaudu organisaatioon",
      lead: "Avaa organisaation kirjautumisen GitHubissa uuteen välilehteen. Palaa tänne, kun olet kirjautunut.",
    },
    GH22: {
      name: "Jatka GitHubiin",
      lead: "Aloittaa GitHub-yhteyden palauttamisen. Jos saat koodin, syötä se GitHubissa. Habitat tarkistaa sitten repositorion.",
      grey: "Avaa ensin organisaation kirjautuminen.",
    },
    J10: {
      name: "Sulje",
      lead: "× sulkee näkymän ja palaa siihen, missä olit.",
      know: "Keskustelu ja kirjoittamasi luonnos säilyvät. Suoraan avattu näkymä palaa tuloon.",
      try: "Sulje näkymä",
    },
    J11: {
      name: "Palvelin",
      lead: "Näyttää palvelimen muistin, suorittimen, levytilan ja oman tallennuskiintiösi.",
      know: "Vain ylläpitäjälle. Näet omat työsi ja koneen historian, et muiden töitä.",
    },
    J12: {
      name: "Keskusteluun",
      lead: "Sulkee palvelimen sivun ja palaa keskusteluun.",
      know: "Kirjoittamasi luonnos säilyy sellaisenaan.",
      try: "Palaa keskusteluun",
    },
    J13: {
      name: "Palvelimen ohje",
      lead: "Kertoo, kannattaako uutta isoa työtä odottaa, ja avaa palvelimen sivun.",
      know: "Ohje kertoo vain, mitä voit tehdä; luvut ovat palvelimen sivulla.",
      try: "Avaa palvelimen sivu",
    },
    J14: {
      name: "Yritä uudelleen",
      lead: "Pyytää palvelimen lukemat heti uudelleen.",
      know: "Sivu yrittää myös itse uudelleen.",
      try: "Yritä uudelleen",
    },
    J16: {
      name: "Prosessin rivi",
      lead: "Avaa prosessin tiedot pysäyttämättä sitä.",
    },
    J17: {
      name: "Prosessin tiedot",
      lead: "Näyttää ohjelman, keskustelun, käyntiajan ja viimeiset lukemat.",
    },
    J18: {
      name: "Pysäytä…",
      lead: "Näyttää työn ohjelmat ja kertoo, mitä voi jäädä kesken, ennen kuin vahvistat.",
    },
    J19: {
      name: "Pysäytä",
      lead: "Pyytää koko työtä pysähtymään, ei vain avattua ohjelmaa.",
      know: "Työ voi jäädä kesken. Selitetilassa pyyntöä ei lähetetä.",
    },
    J20: {
      name: "Takaisin töihin",
      lead: "Palaa työlistaan muuttamatta prosessia.",
    },
    J21: {
      name: "Peruuta",
      lead: "Sulkee vahvistuksen lähettämättä pysäytyspyyntöä.",
    },
    J22: {
      name: "Keskustelu",
      lead: "Avaa keskustelun, johon prosessi kuuluu.",
    },
    J23: {
      name: "Avaa worker",
      lead: "Avaa workerin oman näkymän pysäyttämättä sitä.",
    },
    J24: {
      name: "Pysäytyksen tulos",
      lead: "Kertoo, päättyikö työ ja mitä siitä jäi käyntiin, jos se saatiin selville.",
    },
    J25: {
      name: "Historia",
      lead: "Avaa palvelimen tunnin ja vuorokauden lukemat, varoitukset ja katkot.",
      know: "Vain ylläpitäjä näkee historian. Nyt palaa takaisin eläviin lukemiin.",
    },
    J26: {
      name: "Aikaväli",
      lead: "Valitsee tunnin tai vuorokauden näkyviin lukemiin.",
    },
    J27: {
      name: "Mittausaika",
      lead: "Siirtää ajan kohtaa, jonka lukemat näytetään.",
      know: "Nuolilla liikutaan askel kerrallaan. Sama aika ja luvut luetaan myös näppäimistöltä.",
    },
    J28: {
      name: "Historian tapahtuma",
      lead: "Näyttää lukemat varoituksen tai aiemmin kirjatun suorittimen odotuksen kohdalta.",
    },
    J29: {
      name: "Katko",
      lead: "Siirtää ajan puuttuvan tiedon kohdalle ja kertoo katkon ajan.",
      know: "Katko ei kerro, miksi tieto puuttuu.",
    },
    J30: {
      name: "Keruun sääntö",
      lead: "Avaa sivuston säännöt kohdassa, jossa historian keruu sallitaan.",
      try: "Avaa sääntö",
    },
    J31: {
      name: "Lue historia uudelleen",
      lead: "Pyytää historian lukemat heti uudelleen.",
    },
    J32: {
      name: "Nyt",
      lead: "Palauttaa ajan viimeisimpään lukemaan.",
    },
    J33: {
      name: "Ohjelmat palvelimella",
      lead: "Vertaa tilejä painamalla sarakkeen otsikkoa. Avaa tili, niin näet sen ohjelmat ja niiden määrät.",
      know: "Muiden töitä voi vain katsoa. Viiva tarkoittaa, ettei lukemaa saatu.",
    },
    J01: {
      name: "Tuotokset",
      lead: "Avaa agentin antamat näkymät ja tiedostot keskusteluittain.",
      know: "Mukana ovat yksityiset ja linkillä jaetut tuotokset.",
      try: "Avaa Tuotokset",
    },
    J02: {
      name: "Tuotokset",
      lead: "Näyttää agentin antamat näkymät ja tiedostot sekä valitun tuotoksen sisällön.",
      know: "Tuotos voi olla vain sinulle tai jaettu linkillä. Keskustelut ovat uusimman toiminnan mukaisessa järjestyksessä.",
    },
    J03: {
      name: "Keskustelu",
      lead: "Avaa keskustelun, josta nämä tuotokset ovat peräisin.",
      know: "Päivä kertoo keskustelun viimeisimmän toiminnan, ei jaon päivää.",
      try: "Avaa keskustelu",
    },
    J04: {
      name: "Tuotosten suodatin",
      lead: "Rajaa listan julkisiin, yksityisiin tai päättyneisiin tuotoksiin.",
      know: "Päättyneissä ovat myös osoitteet, joiden kohde on poistettu.",
    },
    J05: {
      name: "Tuotos",
      lead: "Avaa tuotoksen sisällön ja mahdollisen linkkijaon ohjaimet.",
      know: "Luotu-päivä kertoo tuotoksen luomisen. Linkin julkaiseminen ei muuta sitä.",
      try: "Avaa tuotos",
    },
    J06: {
      name: "Jaon tila",
      lead: "Kertoo, kuka voi avata osoitteen ja mihin asti.",
      know: "Vain sinä tarkoittaa omaa kirjautumistasi. Poistettu kohde ei enää aukea.",
    },
    J07: {
      name: "Jaon osoite",
      lead: "Kopioi kentässä näkyvän osoitteen leikepöydälle kuvakkeesta.",
      know: "Anna osoite sille, jolle haluat näyttää julkisen kohteen.",
      try: "Kopioi linkki",
    },
    J09: {
      name: "Tee yksityiseksi",
      lead: "Lopettaa julkisuuden, mutta säilyttää osoitteen.",
      know: "Voit julkaista saman osoitteen uudelleen, kun palvelin sallii jakamisen.",
    },
    J08: {
      name: "Poista osoite",
      lead: "Poistaa osoitteen pysyvästi vahvistuksen jälkeen.",
      know: "Vanha linkki lakkaa toimimasta. Kohteen tiedostot jäävät, mutta osoitetta ei voi palauttaa.",
    },
    X01: {
      name: "Selitä nämä mulle",
      lead: "Avaa selitystilan, jossa näet, mitä mikä tahansa kohta näytöllä tekee.",
      know: "Nauha näkyy ensimmäisellä tyhjällä aloitussivulla. Myöhemmin tila löytyy tilivalikosta ja keskustelun yläpalkista.",
    },
    X02: {
      name: "Selitystila",
      lead: "Kertoo, että näyttö on selitystilassa: osoittamasi kohta selittyy, ja painallus toimii kuten aina.",
      know: "Esc tai Lopeta palauttaa tavallisen näkymän. Arkistointi, poisto ja lähettäminen odottavat, kunnes lopetat.",
    },
    X03: {
      name: "Selitä",
      lead: "Avaa selitystilan siinä näkymässä, jossa olet.",
      know: "Painamalla Selitä uudelleen voit lopettaa. Kapeassa keskustelussa ja puhelimella tila avataan ⋯-valikosta.",
    },
    Y01: {
      name: "Keskustelun nimi",
      lead: "Napsauta nimeä, niin voit kirjoittaa keskustelulle oman nimen.",
      know: "Ensimmäisen viestin jälkeen nimi syntyy itsestään; oma nimesi pysyy, kunnes vaihdat sen.",
      try: "Nimeä uudelleen",
      menu: "Kapeassa keskustelussa ja puhelimella myös ⋯ › Nimeä uudelleen.",
    },
    Y02: {
      name: "Työtila",
      lead: "Vie työtilan sivulle: esittely, Git-tila ja muut avoimet keskustelut.",
      know: "Työtila on kansio palvelimella, yleensä Git-repo, ja agentti työskentelee siinä.",
      try: "Avaa työtila",
      menu: "Puhelimella nimi on ⋯-valikon rivi.",
    },
    Y03: {
      name: "Keskustelun tila",
      lead: "Kertoo yhdellä pisteellä, työskenteleekö agentti, odottaako se sinua vai onko työ valmis.",
      know: "Napauta pistettä, niin tila näkyy sanoina ja vuoron kesto sen vieressä.",
      try: "Näytä tila",
    },
    Y44: {
      name: "Tilauksen nimi",
      lead: "Näet, millä kirjautumisella keskustelu toimii.",
      know: "Nimen takaa näet käytön. Ei tietoa tarkoittaa, ettei käyttöä ole mitattu.",
    },
    Y45: {
      name: "Työtilan kirjautuminen",
      lead: "Valitse, käytätkö työtilassa omaa vai lisättyä kirjautumista.",
      know: "Vaihto vaatii työn pysäyttämistä. Aiemmat keskustelut jäävät luettaviksi.",
    },
    Y46: {
      name: "ChatGPT-kirjautuminen",
      lead: "Lisää erillinen kirjautuminen tai yhdistä se uudelleen ChatGPT:ssä.",
      know: "Kirjautuminen ei vielä muuta työtilan valintaa.",
    },
    Y04: {
      name: "Git-tila",
      lead: "Näyttää työtilan haaran: ↑ lähettämättä, ↓ tulossa ja muuttuneiden tiedostojen määrän.",
      know: "Avaa Git-tiedot, joista näet commitit ja muuttuneet tiedostot. Tietojen katsominen ei muuta mitään.",
      try: "Avaa Git-tiedot",
    },
    Y05: {
      name: "Konteksti",
      lead: "Näyttää, kuinka suuren osan agentin muistista tämä keskustelu jo vie.",
      know: "Kun muisti täyttyy, agentti tiivistää vanhimman osan yhteenvedoksi ja jatkaa. Painallus avaa erittelyn.",
      try: "Avaa erittely",
    },
    Y06: {
      name: "Malli",
      lead: "Malli ja ajattelutaso, joilla agentti vastaa tässä keskustelussa.",
      know: "Painallus kertoo, mihin malli sopii. Malli valitaan ennen ensimmäistä viestiä; uusien keskustelujen oletus on Asetuksissa.",
      try: "Näytä mallin tiedot",
    },
    Y07: {
      name: "Editori",
      lead: "Avaa työtilan tiedostot muokattavaksi keskustelun viereen.",
      know: "Agentin muutokset tulevat auki olevaan tiedostoon; jos muokkaatte samaa riviä, saat valita, kumpi jää.",
      try: "Avaa editori",
    },
    Y08: {
      name: "Pääte",
      lead: "Avaa komentorivin tämän työtilan kansioon, keskustelun alle.",
      know: "Pääte jatkaa palvelimella, vaikka suljet selaimen. Numero kertoo, montako päätettä on auki.",
      try: "Avaa pääte",
    },
    Y11: {
      name: "Arkistoi",
      lead: "Siirtää keskustelun pois listoilta. Mitään ei poisteta.",
      know: "Arkistoidun keskustelun saat takaisin Työtilat-sivun yhteisestä arkistosta tai avaamalla sen ja painamalla Palauta.",
      grey: "Harmaa, kun agentin vuoro on kesken: odota, että se päättyy.",
    },
    Y12: {
      name: "Sulje",
      lead: "Sulkee tämän tyhjän keskustelun.",
      know: "Vain selaimessa aloitetun tyhjän keskustelun voi sulkea; siitä ei jää mitään talteen.",
    },
    Y13: {
      name: "Tiedot",
      lead: "Näyttää keskustelun perustiedot: työtilan, mallin, ajattelutason ja aloitusajan.",
      know: "Tunnisteen voi kopioida, jos haluat jatkaa samaa keskustelua päätteessä.",
      try: "Avaa tiedot",
    },
    Y14: {
      name: "Keskustelun toiminnot",
      lead: "Kokoaa keskustelun toiminnot, kun yläpalkki on kapea: esimerkiksi Selitä, Tiedot, nimeäminen ja arkistointi.",
      know: "Samasta valikosta voit avata myös oppaan, editorin tai päätteen, kun ne ovat käytettävissä.",
      try: "Avaa valikko",
    },
    Y15: {
      name: "Opas",
      lead: "Näyttää tai piilottaa valitun tavoitteen oppaan keskustelun vieressä.",
      know: "Opas kertoo vaiheet ja mitä saat. Se ei seuraa, missä vaiheessa agentti on.",
      try: "Piilota opas",
    },
    Y16: {
      name: "Avaa navigaatio",
      lead: "Avaa sivupalkin, jossa ovat paikat ja keskustelusi.",
      know: "Kun jokin odottaa sinua, se näkyy merkkinä tässä painikkeessa.",
      try: "Avaa sivupalkki",
    },
    Y17: {
      name: "Keskustelun tiedot",
      lead: "Kokoaa puhelimella yhteen työtilan, Git-tilan, kontekstin ja mallin.",
      know: "Rivi avaa saman kuin leveällä näytöllä otsikkorivin vastaava painike.",
    },
    Y18: {
      name: "Ilmoitus",
      lead: "Kertoo, mitä juuri tapahtui, esimerkiksi mikä arkistoitiin tai mikä kuvake otettiin käyttöön.",
      know: "Virhe jää näkyviin, kunnes suljet sen tai yrität uudelleen. × sulkee ilmoituksen; se ei peru tehtyä.",
    },
    Y19: {
      name: "Palauta",
      lead: "Peruu juuri tehdyn muutoksen: palauttaa arkistoidun tai edellisen kuvakkeen.",
      know: "Kuvakkeen ilmoituksessa painikkeen nimi on Kumoa.",
    },
    Y20: {
      name: "Arkistoitu",
      lead: "Kertoo, milloin keskustelu arkistoitiin, ja näyttää sen avustajat.",
      know: "Keskustelua voi lukea, mutta siihen ei voi kirjoittaa ennen kuin palautat sen.",
    },
    Y21: {
      name: "Palauta",
      lead: "Palauttaa keskustelun arkistosta, jotta voit jatkaa sitä.",
      know: "Viestikenttä palaa ja avustajat tulevat mukana käynnistämättä. Keskustelun voi arkistoida uudelleen.",
    },
    Y22: {
      name: "Yhteysilmoitus",
      lead: "Kertoo yhteyden katkeamisesta, kirjautumisen tarpeesta tai uudesta versiosta.",
      know: "Pyörivä merkki tarkoittaa, että Habitat yrittää itse. Ilmoitus pysyy, kunnes tilanne muuttuu.",
    },
    Y23: {
      name: "Yritä yhteyttä uudelleen",
      lead: "Tarkistaa yhteyden ja hakee ajantasaisen tilanteen. Ei lähetä viestejäsi uudelleen.",
      try: "Tarkista yhteys",
    },
    Y24: {
      name: "Lataa uusi versio",
      lead: "Lataa sivun uudelleen, jotta saat palvelimella olevan version käyttöösi.",
      know: "Keskeneräinen viestiluonnos säilyy tässä välilehdessä.",
    },
    Y25: {
      name: "Päätteen ilmoitus",
      lead: "Kertoo päätteen tapahtumasta tai toiminnosta, joka ei onnistunut. Epävarma tulos ei tarkoita, että toiminto jäi tekemättä.",
      know: "Ilmoitus ei katoa ajastimella. × sulkee sen muuttamatta päätteen tilaa.",
    },
    Y26: {
      name: "Ilmoitukset",
      lead: "Avaa tilin ja palvelimen ajankohtaiset ilmoitukset. Numero kertoo, montako niitä on.",
      know: "Uusi palvelinjulkaisu näkyy vain ylläpitäjälle, joka on ottanut kokeilun käyttöön.",
    },
    Y27: {
      name: "Katso julkaisutiedot",
      lead: "Näyttää julkaistun version ja sen, mitä päivityksestä ei ole vielä varmistettu.",
    },
    Y28: {
      name: "Muistuta huomenna",
      lead: "Siirtää tämän julkaisun ilmoituksen huomiseen tässä selaimessa.",
      know: "Voit palauttaa ilmoituksen heti palvelimen ylläpidosta.",
    },
    Y29: {
      name: "Piilota tämä julkaisu",
      lead: "Poistaa tämän julkaisun kellosta tässä selaimessa, ei myöhempiä julkaisuja.",
      know: "Löydät sen edelleen palvelimen ylläpidosta, josta voit palauttaa ilmoituksen.",
    },
    Y30: {
      name: "Palauta ilmoitus",
      lead: "Peruu tämän julkaisun piilotuksen tai muistutuksen siirron tässä selaimessa.",
    },
    Y31: {
      name: "Valmistele päivitys",
      lead: "Avaa ohjeen siitä, mitä ylläpitäjän pitää tarkistaa. Ei käynnistä päivitystä.",
    },
    Y32: {
      name: "Mitä kerron muille?",
      lead: "Näyttää viestipohjan huollosta kertomiseen. Ei lähetä viestiä.",
      try: "Näytä viestipohja",
    },
    Y33: {
      name: "Jos Habitat ei aukea?",
      lead: "Kertoo, miten pyydät ylläpitäjää tarkistamaan jo aloitetun päivityksen tilan.",
      try: "Näytä toimintaohje",
    },
    Y34: {
      name: "Takaisin julkaisutietoihin",
      lead: "Palaa saman julkaisun tietoihin sulkematta ikkunaa.",
      try: "Palaa julkaisutietoihin",
    },
    Y35: {
      name: "Nimen vahvistus viipyy",
      lead: "Kello kertoo, että Habitat odottaa vielä vahvistusta uudelle nimelle.",
    },
    Y36: {
      name: "Nimeä ei vahvistettu",
      lead: "Katkoviivalla merkitty nimi on se, jonka kirjoitit. Avaa varoitus nähdäksesi syyn ja vaihtoehdot.",
    },
    Y37: {
      name: "Yritä uudelleen",
      lead: "Yrittää tallentaa saman nimen uudelleen.",
    },
    Y38: {
      name: "Muokkaa nimeä",
      lead: "Avaa kentän, jossa kirjoittamasi nimi on valmiina. Enter yrittää tallentaa nimen.",
    },
    Y39: {
      name: "Näytä nykyinen nimi",
      lead: "Poistaa näkyvistä nimen, jota ei vahvistettu, ja näyttää keskustelun nykyisen nimen.",
    },
    Y40: {
      name: "Kumoa nimen vaihto",
      lead: "Palauttaa keskustelun edellisen vahvistetun nimen.",
    },
    Y41: {
      name: "Arkistoinnin vahvistus",
      lead: "Kysyy ennen arkistointia, mitkä taustaprosessit pysäytetään. Luettelee jokaisen prosessin nimen ja komennon.",
      know: "Mikään ei pysähdy ennen kuin vahvistat. Peruuta jättää keskustelun ja prosessit ennalleen.",
    },
    Y42: {
      name: "Peruuta",
      lead: "Sulkee kysymyksen pysäyttämättä prosesseja tai arkistoimatta keskustelua.",
    },
    Y47: {
      name: "Kirjaudu uudelleen",
      lead: "Avaa Claude-kirjautumisen tämän sivun päälle.",
      know: "Voit uusia kirjautumisen ennen kuin se päättyy.",
    },
    Y43: {
      name: "Arkistoi ja pysäytä",
      lead: "Pysäyttää luetellut taustaprosessit ja agentin sekä arkistoi keskustelun vasta, kun ne ovat pysähtyneet.",
      know: "Pysäytettyjä prosesseja ei voi palauttaa; keskustelun palauttaminen ei käynnistä niitä uudelleen.",
    },
    SK01: {
      name: "Kysy sivussa",
      lead: "Aloittaa yhden sivukysymyksen kesken agentin työn.",
      know: "Vastaus tulee kentän ylle eikä keskeytä työtä. Käyttää keskustelun mallia ja tasoa sekä omaa kiintiötäsi alkuperäisen työn rinnalla.",
      try: "Kysy sivussa",
    },
    SK02: {
      name: "Sivuvastaus",
      lead: "Näyttää kysymyksen ja vastauksen viestikentän yllä.",
      know: "Ei muuta tiedostoja. Alkuperäinen agentti ei näe kysymystä eikä vastausta.",
    },
    SK03: {
      name: "Sulje sivuvastaus",
      lead: "Piilottaa vastauksen; voit avata sen uudelleen ennen seuraavaa viestiä.",
      know: "Seuraava viesti poistaa vastauksen.",
    },
    SK04: {
      name: "Vie viestikenttään",
      lead: "Kirjoittaa vastauksen ensimmäisen rivin viestikenttään.",
      know: "Vastausta ei lähetetä ennen kuin painat Lähetä.",
    },
    SK05: {
      name: "Yritä uudelleen",
      lead: "Kysyy saman kysymyksen uudelleen.",
      know: "Kysymys säilyy, vaikka vastaus epäonnistui.",
    },
    SK06: {
      name: "Avaa uudelleen",
      lead: "Näyttää suljetun sivuvastauksen uudelleen.",
      know: "Vastaus on käytettävissä seuraavaan viestiin asti.",
    },
    SK07: {
      name: "Peru",
      lead: "Palauttaa kentän tavalliseksi viestiksi agentille.",
    },
    L18: {
      name: "/sivu",
      lead: "Aloittaa sivukysymyksen; kysymyksen voi kirjoittaa heti komennon perään tai kenttään.",
      know: "Toimii, kun agentti työskentelee. Käyttää keskustelun mallia ja tasoa sekä omaa kiintiötäsi alkuperäisen työn rinnalla.",
      try: "Aloita sivukysymys",
    },
    S01: {
      name: "Etusivu",
      lead: "Palaa tilivalikosta siihen, mihin jäit Habitatissa.",
      know: "Palvelimen nimi näkyy tässä ja selaimen välilehdellä.",
    },
    S03: {
      name: "Työtilat",
      lead: "Avaa Työtilat-sivun: siellä odottavat keskustelut, kaikki työtilat ja yhteinen arkisto.",
      try: "Avaa Työtilat",
    },
    S04: {
      name: "Sulje navigaatio",
      lead: "Kaventaa sivupalkin kapeaksi palkiksi, jotta keskustelulle jää enemmän tilaa.",
      know: "Samasta kohdasta saat sivupalkin takaisin; puhelimella se sulkee laatikon.",
    },
    S05: {
      name: "Sinun vuorosi",
      lead: "Keskustelut, joissa agentti odottaa sinua: vastausta, päätöstä tai luettavaa.",
      know: "Keskustelu pysyy tässä, kunnes vastaat tai painat rivin Ei nyt -painiketta. Pelkkä lukeminen ei siirrä sitä pois.",
      keyboard: `${altKey("↑/↓")}: edellinen/seuraava näkyvä keskustelu. ${altKey("↑/↓", true)}: sinua odottavat. Voit jatkaa kirjoittamista heti.`,
    },
    S06: {
      name: "Käynnissä",
      lead: "Keskustelut, joissa agentti tai worker työskentelee juuri nyt, työtiloittain.",
      know: "Kun työ valmistuu, keskustelu siirtyy Sinun vuorosi -listaan.",
    },
    S07: {
      name: "Hiljaiset",
      lead: "Keskustelut, joissa mikään ei odota sinua eikä ole käynnissä.",
      know: "Rivin Nosta-painikkeella siirrät keskustelun Sinun vuoroosi. Otsikko taittaa listan piiloon; auki oleva keskustelu jää silti näkyviin.",
      try: "Taita lista",
    },
    S08: {
      name: "Rajaa ja järjestä Hiljaiset",
      lead: "Näyttää Hiljaisista vain yhden työtilan ja valitsee järjestyksen.",
      know: "Kirjaimet ovat työtilojen lyhenteet. Valinta säilyy kaikilla laitteillasi.",
      try: "Avaa rajaus",
    },
    S09: {
      name: "Keskustelurivi",
      lead: "Avaa keskustelun. Työtilan kuvakkeesta saat sen nimen.",
      know: "Auki olevan keskustelun rivillä on kehys.",
    },
    S10: {
      name: "Tilamerkki",
      lead: "Keskustelun tila Open Habitatin merkillä: kehä on agentin koti, piste agentti ja aukko ovi. Kun ovi kiertää kehää, agentti työskentelee; kun merkki ja piste ovat sinisen (Yössä indigon) värisiä ja paikallaan, on sinun vuorosi.",
      know: "Suljettu kehä on valmis, ontto piste virheen värillä epäonnistunut ja katkoviivakehä tuntematon. Pieni sinisen (Yössä indigon) värinen piste: olet lukenut vastauksen. Himmeä piste: agentti odottaa jotain muuta kuin sinua. Merkin kulmassa oleva kiekko kertoo, että agentti kysyy: avain on lupa, kysymysmerkki kysymys. Kapeassa palkissa kehä on työtilan kuvakkeen ympärillä.",
    },
    S11: {
      name: "Workerit merkissä",
      lead: "Keskustelu on antanut työtä workereille. Jokainen worker on pieni piste agentin ympärillä; kahdeksasta alkaen workerit ovat aalto, jonka harjat ja korkeus kasvavat määrän mukana. Agentin omat prosessit ovat ohut kehrä aivan agentin ympärillä, yksi kaari kutakin prosessia kohti.",
      know: "Sinisen (Yössä indigon) värinen piste odottaa sinua. Workerit avautuvat keskustelun Workerit-sirusta.",
    },
    S12: {
      name: "Nimeä uudelleen",
      lead: "Antaa keskustelulle oman nimen suoraan listasta.",
      know: "Painike näkyy, kun osoitin on rivin päällä.",
    },
    S13: {
      name: "Arkistoi",
      lead: "Siirtää keskustelun pois listoilta. Mitään ei poisteta.",
      know: "Arkistoidun keskustelun saat takaisin Työtilat-sivun yhteisestä arkistosta tai avaamalla sen ja painamalla Palauta.",
    },
    S14: {
      name: "Piilotetut",
      lead: "Näyttää piilotetut työtilat; niiden tiedostot ja keskustelut säilyvät.",
      know: "Palauta tuo työtilan takaisin työtilojen listaan. Keskustelut säilyvät ennallaan.",
    },
    S15: {
      name: "Uusi työtila",
      lead: "Lisää työtilan: kloonaa repo koodipalvelusta tai luo tyhjä kansio.",
      know: "Työtila tulee kotihakemistosi src-kansioon, ja agentti voi aloittaa siinä heti.",
    },
    S16: {
      name: "Työtila",
      lead: "Rajaa arkiston ja haun tulokset yhteen työtilaan.",
      know: "Valitse Kaikki työtilat, niin näet kaikkien työtilojen keskustelut. Piilotetut työtilat näkyvät valinnassa merkinnällä.",
    },
    S18: {
      name: "Työtilarivi",
      lead: "Avaa työtilan sivun: esittely, Git-tila ja avoimet keskustelut.",
      know: "Rivin lopussa näet, odottaako työtila sinua, onko siellä työtä käynnissä vai milloin siellä viimeksi tapahtui.",
      try: "Avaa työtila",
    },
    S19: {
      name: "Uusi keskustelu työtilassa",
      lead: "Aloittaa uuden keskustelun suoraan tähän työtilaan.",
      know: "Uusi keskustelu alkaa työtilan aloitussivulta, jossa on valmiita tavoitteita.",
      try: "Aloita keskustelu",
    },
    S42: {
      name: "Palaute Habitatista…",
      lead: "Avaa palautepaneelin, jossa voit kertoa ongelmasta tai ehdottaa parannusta.",
      know: "Palaute lähetetään julkisena GitHub-issuena. Näet sisällön ennen lähettämistä.",
      try: "Avaa palautepaneeli",
    },
    S21: {
      name: "Tilivalikko",
      lead: "Asetukset, teema, agentin työn näkyvyys ja uloskirjautuminen.",
      know: "Täältä löytyy myös Selitä tämä näkymä, missä tahansa olet.",
      try: "Avaa tilivalikko",
    },
    S43: {
      name: "Käyttö",
      lead: "Renkaat näyttävät tilausten käytön. Ohut viiva näyttää, paljonko jaksosta on kulunut.",
      know: "Oranssi tarkoittaa, että kiintiö loppuu tällä tahdilla ennen uusiutumista. Punainen tarkoittaa, että jakso on täynnä.",
      try: "Avaa tilausten käyttö",
    },
    S44: {
      name: "Kirjaudu Claudeen uudelleen",
      lead: "Avaa Claude-tilauksen asetukset, joissa voit kirjautua uudelleen.",
      try: "Avaa Claude-tilauksen asetukset",
    },
    S22: {
      name: "Asetukset",
      lead: "Avaa omat asetuksesi: tili, mallit, yhteydet palveluihin ja ulkoasu.",
      try: "Avaa asetukset",
    },
    S23: {
      name: "Palvelimen ylläpito",
      lead: "Palvelimen asetukset, jotka koskevat kaikkia sen käyttäjiä.",
      know: "Näkyy vain ylläpitäjälle.",
    },
    S24: {
      name: "Teema",
      lead: "Valitsee vaalean tai tumman ulkoasun, tai seuraa laitteen asetusta.",
      know: "Valinta koskee vain tätä selainta.",
    },
    S25: {
      name: "Agentin työ",
      lead: "Valitsee, näkyvätkö agentin ajattelu ja työkalut keskustelussa auki vai piilossa.",
      know: "Piilossa työ näkyy yhtenä rivinä, jonka saa auki painamalla.",
    },
    S26: {
      name: "Kirjaudu ulos…",
      lead: "Kirjaa sinut ulos tästä selaimesta. Agentit jatkavat työtään palvelimella.",
      know: "Kysyy vahvistuksen ensin; muut laitteesi pysyvät kirjautuneina.",
    },
    S27: {
      name: "Järjestys",
      lead: "Järjestää Hiljaiset uusimman, työtilan tai nimen mukaan.",
    },
    S28: {
      name: "Työtilan ruutu",
      lead: "Näyttää listassa vain tämän työtilan keskustelut; Kaikki palauttaa koko listan.",
      know: "Luku kertoo, montako keskustelua työtilalla on tässä listassa.",
    },
    S29: {
      name: "Valmis",
      lead: "Sulkee rajauksen; valintasi on jo tallessa.",
    },
    S30: {
      name: "Työtilan kuvake",
      lead: "Avaa kortin, jossa on työtilan koko nimi ja mistä sen kuvake tulee.",
      know: "Kortista pääset työtilan sivulle tai aloitat siinä uuden keskustelun.",
    },
    S31: {
      name: "Nosta Sinun vuoroosi",
      lead: "Siirtää hiljaisen keskustelun Sinun vuorosi -listaan muistutukseksi tailspin.",
      know: "Agentin tila ei muutu. Laske-painike vie sen takaisin Hiljaisiin.",
    },
    S32: {
      name: "Laske Hiljaisiin",
      lead: "Palauttaa itse nostamasi keskustelun Hiljaisiin.",
    },
    S33: {
      name: "Ei nyt",
      lead: "Siirtää keskustelun pois Sinun vuorosi -listasta, kun et ehdi vastata.",
      know: "Taustatyö jatkuu Käynnissä-listalla; muuten keskustelu siirtyy Hiljaisiin. Uusi vastaus tuo sen takaisin Sinun vuoroosi.",
    },
    S34: {
      name: "Hae keskusteluista",
      lead: "Avaa haun, joka löytää keskustelun nimestä tai siitä, mitä sinä tai agentti siinä sanoitte.",
      know: "Tyhjä haku näyttää viimeksi avatut, edellinen valmiina valittuna, joten näppäin ja Enter vaihtavat kahden keskustelun välillä. Työkalujen tulosteita ja agentin ajattelua ei haeta.",
      keyboard:
        "⌘K Macilla, Ctrl+K muualla; / tekstikenttien ulkopuolella. Pääte pitää Ctrl+K:n itsellään.",
    },
    S35: {
      name: "Hakutulokset",
      lead: "Rivi on keskustelu ja sen sisällä lause, joka osui. Enter avaa keskustelun juuri sen lauseen kohdalta.",
      know: "Nimiosumat ovat ylimpinä ja arkistoidut viimeisinä. Keskustelun muut osumat ovat määränä, jonka → avaa rivin alle ja ← sulkee.",
      keyboard:
        "↑↓ valitsee, → ja ← avaavat ja sulkevat osumat, Enter avaa ja Esc sulkee.",
    },
    S36: {
      name: "Rajaa työtilan mukaan",
      lead: "Näyttää Sinun vuorosi- tai Käynnissä-listassa vain yhden työtilan keskustelut.",
      know: `Kumpikin lista ja Hiljaiset rajataan erikseen, ja valinta säilyy kaikilla laitteillasi. Rajattuna otsikon luku on muotoa näkyvät/kaikki. Auki oleva keskustelu jää näkyviin rajauksen ulkopuoleltakin, ja ${altKey("↑/↓")} kulkee vain näkyvien läpi.`,
      try: "Avaa rajaus",
    },
    S37: {
      name: "Näytä kaikki",
      lead: "Poistaa listan rajauksen, kun valitussa työtilassa ei ole juuri nyt mitään.",
    },
    S38: {
      name: "Piilossa olevat keskustelut",
      lead: "Kertoo, missä osioissa on keskusteluja ylempänä tai alempana ja kuinka monta. Napautus vierittää osioon.",
      know: "Keskustelut vierivät omassa alueessaan vain, kun ne eivät mahdu näkyviin. Kun sivupalkki on täynnä, Hiljaiset taittuu itsestään, kunnes avaat tai taitat sen itse.",
    },
    S39: {
      name: "Agentin käytössä",
      lead: "Avaa luettelon palveluista ja kansioista, joita agenttisi käyttävät, lajeittain.",
      know: "Kunkin kohdalla lukee, mitä on mukana ja mitä agentti saa tehdä. Kaikki tehdään sinun tunnuksillasi.",
      try: "Avaa Agentin käytössä",
    },
    S46: {
      name: "Aloita keskustelu uudessa työtilassa",
      lead: "Avaa kentän ensimmäistä viestiä varten tässä työtilassa.",
      know: "Keskustelu alkaa vasta, kun lähetät viestin.",
      try: "Avaa viestikenttä",
    },
    S47: {
      name: "Muut uudet työtilat",
      lead: "Näyttää muut uudet työtilat tai piilottaa ne taas.",
      know: "Uudet työtilat ovat työtiloja, joissa ei ole vielä keskustelua.",
      try: "Näytä tai piilota muut",
    },
    S45: {
      name: "Palvelin",
      lead: "Avaa palvelimen tilan: muistin, suorittimen, levytilan ja varoituksen.",
      know: "Punainen piste ja sen keroma syy näkyvät vain, kun palvelin varoittaa. Oma kiintiösi on erillinen palvelimen levystä.",
      try: "Avaa Palvelin",
    },
    S40: {
      name: "Työtilan ruutu",
      lead: "Avaa taitetut Hiljaiset ja näyttää niistä vain tämän työtilan keskustelut.",
      know: "Luku kertoo, montako hiljaista keskustelua työtilassa on. Rajaus säilyy kaikilla laitteillasi.",
      try: "Avaa työtilan Hiljaiset",
    },
    E01: {
      name: "Työtilat",
      lead: "Työtilat kokoaa odottavat keskustelut, kaikki työtilasi ja yhteisen arkiston yhdelle sivulle.",
      know: "Yläreunan yhteenveto kertoo, moniko keskustelu odottaa sinua ja moniko on käynnissä.",
    },
    E03: {
      name: "Keskustelukortti",
      lead: "Keskustelun tila ja viimeisin tilannekatsaus: mitä tehtiin ja mitä seuraavaksi.",
      know: "Katsauksen ansiosta näet tilanteen avaamatta keskustelua.",
    },
    E04: {
      name: "Vain luku",
      lead: "Keskustelua ohjataan nyt muualta, esimerkiksi päätteestä, joten selaimessa voit lukea sitä.",
      know: "Kun muu ohjaus päättyy, voit taas kirjoittaa siihen selaimesta.",
    },
    E05: {
      name: "Katsauksen ikä",
      lead: "Kertoo, kuinka vanha kortin tilannekatsaus on.",
    },
    E06: {
      name: "Avaa",
      lead: "Vie keskusteluun, jossa voit jatkaa siitä, mihin jäätiin.",
      try: "Avaa keskustelu",
    },
    E07: {
      name: "Ei vielä työtiloja",
      lead: "Työtilat-sivu silloin, kun yhtään työtilaa ei vielä ole.",
      know: "Lisää ensimmäinen työtila luo työtilan: kloonaa repositorion tai luo tyhjän kansion.",
    },
    E08: {
      name: "Sulje katsaus",
      lead: "Piilottaa tilannekatsauksen näkyvistä; keskusteluun se ei vaikuta.",
    },
    T01: {
      name: "Työtilan nimi",
      lead: "Työtilan nimi; kansion nimi, ellei sille ole annettu näyttönimeä.",
    },
    T46: {
      name: "Työtilan kansio",
      lead: "Näyttää työtilan kansion sijainnin palvelimella.",
      know: "Kopioi polku -painikkeella saat koko polun leikepöydälle.",
    },
    T02: {
      name: "Kopioi polku",
      lead: "Kopioi työtilan kansion sijainnin leikepöydälle, esimerkiksi päätteeseen liitettäväksi.",
      try: "Kopioi",
    },
    T03: {
      name: "Avaa GitHubissa",
      lead: "Avaa työtilan repon GitHubissa uuteen välilehteen.",
      grey: "Harmaa, kun työtilaa ei ole kloonattu GitHubista.",
    },
    T04: {
      name: "Muuta näyttönimeä…",
      lead: "Antaa työtilalle nimen, joka näkyy vain Habitatissa.",
      know: "Kansion nimi ei muutu, joten päätteessä ja agentilla kaikki toimii kuten ennen.",
    },
    T05: {
      name: "Piilota työtila",
      lead: "Piilottaa työtilan Työtilat-sivun Piilotetut-ryhmään. Tiedostot ja keskustelut säilyvät.",
      know: "Sieltä saat sen takaisin näkyviin Palauta-painikkeella.",
    },
    T06: {
      name: "Poista työtila…",
      lead: "Siirtää työtilan kansion roskakoriin.",
      know: "Kysyy vahvistuksen ensin. Roskakorista sen voi palauttaa: Asetukset › Tallennustila.",
    },
    T07: {
      name: "Uusi worktree-agentti",
      lead: "Aloittaa agentin omassa worktreessä: erillinen kopio ja haara, jotka eivät sotke nykyistä työtä.",
      know: "Sopii, kun haluat kokeilla tai tehdä kahta asiaa yhtä aikaa samassa repossa.",
    },
    T08: {
      name: "Aloita uusi keskustelu",
      lead: "Aloittaa uuden keskustelun tämän työtilan agentin kanssa.",
      try: "Aloita keskustelu",
    },
    T09: {
      name: "Aloitussivu",
      lead: "Työtilan esittely ja ehdotuksia siitä, mitä täällä voi tehdä.",
      know: "Agentti kirjoittaa ja päivittää sen pyynnöstä; sama sivu näkyy uuden keskustelun alussa.",
    },
    T10: {
      name: "Näytä koko esittely",
      lead: "Avaa esittelyn kokonaan; Näytä vähemmän lyhentää sen taas.",
      try: "Näytä koko",
    },
    T11: {
      name: "Tavoite",
      lead: "Aloittaa uuden keskustelun, jonka pyyntö on kirjoitettu valmiiksi.",
      know: "Ennen lähettämistä voit lisätä pyyntöön omat tietosi.",
      try: "Aloita tällä tavoitteella",
    },
    T12: {
      name: "Git",
      lead: "Työtilan haara ja muutosten määrä; painallus avaa Git-tiedot.",
      know: "↑ on lähettämättä, ↓ tulossa etärevosta.",
    },
    T13: {
      name: "Avoimet keskustelut",
      lead: "Tämän työtilan keskustelut, joita ei ole arkistoitu, kortteina.",
    },
    T14: {
      name: "Arkisto",
      lead: "Kaikkien työtilojen arkistoidut keskustelut, ryhmiteltynä ajan mukaan.",
      know: "Avaa arkisto tai siirry siihen. Keskustelun voi lukea tai palauttaa sen alareunasta; mitään ei ole poistettu.",
    },
    T15: {
      name: "Worktreet",
      lead: "Agenttien ja omat Git-työkopiot (worktreet) ja niiden viemä levytila.",
      know: "Työtilan sivulla näkyvät ensin ne, jotka tarvitsevat sinua. Muut hoituvat itsestään.",
    },
    T16: {
      name: "Työkopio",
      lead: "Kertoo, kenen työkopio on, mistä keskustelusta se tuli ja mitä sille tapahtuu seuraavaksi.",
      know: "Avustajan työkopio vapautuu itsestään, kun sen kierrokset on yhdistetty ja se on ollut vuorokauden joutilaana.",
    },
    T17: {
      name: "Git-tiedot",
      lead: "Näyttää työkopion hakemiston, haaran, koon ja ajon tunnuksen.",
      know: "Niillä löydät saman työkopion terminaalista. Katsominen ei muuta mitään.",
      try: "Näytä Git-tiedot",
    },
    T18: {
      name: "Hoituu ilman sinua",
      lead: "Työkopiot, joita agentti vielä käyttää tai jotka vapautuvat itsestään.",
      know: "Niille ei tarvitse tehdä mitään.",
      try: "Näytä ne",
    },
    T19: {
      name: "Palauta keskustelu",
      lead: "Palauttaa keskustelun arkistosta ja avaa sen, jotta agentti voi päättää workerista.",
      know: "Habitat ei itse yhdistä eikä hylkää workeria; sen tekee keskustelun agentti. Keskustelun voi arkistoida uudelleen.",
    },
    T20: {
      name: "Keskustelu",
      lead: "Avaa keskustelun, jossa agentti hoitaa tämän työkopion.",
      try: "Avaa keskustelu",
    },
    T21: {
      name: "Poista…",
      lead: "Poistaa työkopion, jota kukaan ei enää käytä. Ensin näet, mitä häviää.",
      know: "Yhdistämätön työ jää haaraan. Tallenna ja poista commitoi muutokset haaraan ensin.",
    },
    T22: {
      name: "Siivoa merkintä",
      lead: "Poistaa Gitin luettelosta työkopion, jonka hakemisto on jo poistettu.",
      know: "Tiedostoja ei häviä, koska niitä ei enää ole.",
    },
    T23: {
      name: "Siivoa kaikki yhdistetyt",
      lead: "Poistaa kerralla työkopiot, joiden työ on yhdistetty ja joita kukaan ei pidä.",
      know: "Ensin näet listan. Commitoitua työtä ei häviä. Työtilan sivulla painike näkyy vain, kun siivottavaa on.",
    },
    T48: {
      name: "Tarkistuspäivä",
      lead: "Aikaisin päivä, jona tämän työkopion voisi tarkistaa viikon odotuksen jälkeen.",
      know: "Päivä ei ole poistolupaus. Habitat ei poista työkopioita automaattisesti.",
    },
    T49: {
      name: "Pidä",
      lead: "Jättää tämän työkopion siivoussäännön ulkopuolelle.",
      know: "Valinta koskee vain Habitatin sääntöä, ei käsin tehtävää siivousta.",
    },
    T50: {
      name: "Kumoa",
      lead: "Peruu tämän työkopion Pidä-valinnan. Viikko alkaa seuraavasta hyväksytystä tarkistuksesta.",
    },
    T51: {
      name: "Lopeta sääntö",
      lead: "Lopettaa tarkistukset kaikissa työtiloissasi ja peruu odotusajat.",
      know: "Pidä-valinnat säilyvät. Taskfleetin oma siivous ei muutu.",
    },
    T52: {
      name: "Näytä tulos",
      lead: "Näyttää tarkistuksen tuloksen ja kertoo, miksi työkopiot jäivät paikalleen.",
    },
    T53: {
      name: "Palauta…",
      lead: "Avaa vahvistuksen uuden työkopion luomiseen säilyneestä haarasta.",
    },
    T54: {
      name: "Palauta haarasta",
      lead: "Luo haarasta uuden työkopion. Aiemman kansion paikallista ympäristöä ei palauteta.",
    },
    T55: {
      name: "Ota sääntö käyttöön",
      lead: "Aloittaa tarkistukset. Paikalliset tarkistukset läpäissyt työkopio saa oman tarkistuspäivän viikon päähän.",
      know: "Habitat ei poista mitään automaattisesti.",
    },
    T56: {
      name: "Esikatsele sääntöä",
      lead: "Näyttää tämänhetkisten tarkistusten tuloksen ja paikalleen jäämisen syyt.",
      know: "Esikatselu ei ota sääntöä käyttöön.",
    },
    T24: {
      name: "Vaihda kuvake",
      lead: "Avaa työtilan kuvakkeen valinnan: automaattinen, omat kirjaimet tai emoji.",
      know: "Kuvake näkyy sivupalkissa ja työtilasivulla.",
    },
    T25: {
      name: "Kuvakkeen valinta",
      lead: "Ottaa tämän kuvakkeen työtilan käyttöön heti.",
      know: "Valinta tallentuu työtilaan, ja Git-repossa Habitat commitoi sen; ilmoitus kertoo, miten kävi. Kumoa palauttaa edellisen.",
    },
    T26: {
      name: "Kirjaimet",
      lead: "Kirjoita 1–3 kirjainta; Enter ottaa ne kuvakkeeksi heti.",
    },
    T27: {
      name: "Ehdotuksia mallilta…",
      lead: "Pyytää mallia ehdottamaan kuvakkeita työtilan nimen ja esittelyn perusteella.",
      know: "Ehdotukset tulevat työtilan sivulle; mitään ei vaihdu ennen kuin valitset.",
    },
    T28: {
      name: "Kuvake-ehdotus",
      lead: "Mallin ehdottamat kuvakkeet perusteluineen tälle työtilalle.",
      know: "Toive tai pikatoive pyytää uudet ehdotukset; nuolet selaavat aiempia kierroksia. Jos mallia ei saada, tilalla on vaihtoehtoja ilman mallia.",
    },
    T29: {
      name: "Ehdotus",
      lead: "Ottaa tämän ehdotuksen työtilan kuvakkeeksi.",
      know: "Valinta tallentuu työtilaan, ja Git-repossa Habitat commitoi sen. Ilmoituksen Kumoa palauttaa edellisen.",
    },
    T30: {
      name: "Toive mallille",
      lead: "Kerro, millaista kuvaketta haluat, esimerkiksi kettu, sininen tai kirjaimet.",
      know: "Voit liittää kuvan tai tekstin esimerkiksi.",
    },
    T31: {
      name: "Lähetä",
      lead: "Lähettää toiveesi mallille, joka vastaa uusilla kuvake-ehdotuksilla.",
      grey: "Harmaa, kun kentässä ei ole tekstiä tai malli vielä miettii.",
    },
    T32: {
      name: "Pikatoive",
      lead: "Pyytää uudet ehdotukset valmiilla toiveella, esimerkiksi leikkisämpiä.",
    },
    T33: {
      name: "Ei nyt",
      lead: "Piilottaa ehdotukset. Kuvake ei muutu.",
      know: "Ehdotukset saa takaisin kuvakkeen valinnasta: Ehdotuksia mallilta….",
    },
    T34: {
      name: "Valmiit",
      lead: "Työtilan keskustelut, joiden agentti on suljettu eikä mitään ole lukematta.",
      know: "Ne eivät ole arkistossa. Rivi avaa keskustelun.",
      try: "Avaa lista",
    },
    T35: {
      name: "Muuta näyttönimeä",
      lead: "Kirjoita nimi, joka näkyy työtilalle Habitatissa; Tallenna ottaa sen käyttöön.",
      know: "Kansion nimi ei muutu.",
    },
    T36: {
      name: "Poista työtila",
      lead: "Tarkistaa ennen poistoa, käyttääkö jokin työtilaa ja mikä on vain tällä koneella.",
      know: "Keskustelut säilyvät agentin historiassa. Tarkista uudelleen lukee tilanteen, kun olet poistanut esteen.",
    },
    T37: {
      name: "Siirrä roskakoriin",
      lead: "Siirtää työtilan kansion roskakoriin ja poistaa sen listoilta.",
      know: "Roskakorista sen saa takaisin: Asetukset › Tallennustila.",
    },
    T39: {
      name: "Kuvakkeen lähde",
      lead: "Kertoo, mistä työtilan kuvake tulee: nimestä johdettu tunnus, repon logo tai oma valinta.",
    },
    T40: {
      name: "Oma emoji",
      lead: "Kirjoita yksi emoji; Käytä ottaa sen kuvakkeeksi.",
    },
    T41: {
      name: "Yritä uudelleen",
      lead: "Pyytää mallilta ehdotuksia uudelleen, kun edellinen pyyntö epäonnistui.",
    },
    T42: {
      name: "Hae keskusteluista",
      lead: "Hae sanoja keskustelujen nimistä ja viesteistä.",
      know: "Haku katsoo sekä avoimet että arkistoidut keskustelut; Enter avaa ensimmäisen osuman.",
    },
    T43: {
      name: "Arkistoitu keskustelu",
      lead: "Avaa arkistoidun keskustelun luettavaksi sellaisena kuin se jäi.",
      know: "Arkistoituun keskusteluun ei voi kirjoittaa; palauta se avaamalla keskustelu ja painamalla Palauta. Rivin päivä kertoo arkistointipäivän.",
      try: "Avaa keskustelu",
    },
    T44: {
      name: "Palauta työtila",
      lead: "Palauttaa piilotetun työtilan takaisin työtilojen listaan.",
      know: "Työtilan tiedostot ja keskustelut ovat säilyneet koko ajan; arkistoituja keskusteluja ei palauteta tällä.",
    },
    T47: {
      name: "Poista roskakorista",
      lead: "Avaa vahvistuksen, jossa näet poistettavan kohteen ja sen koon.",
      know: "Poista pysyvästi poistaa kohteen lopullisesti. Nimeä ei tarvitse kirjoittaa. Jos roskakori muuttui välillä, avaa vahvistus uudelleen.",
    },
    T38: {
      name: "Poista pysyvästi",
      lead: "Poistaa vahvistuksessa nimetyn kansion ja sen sisällön lopullisesti.",
      know: "Kansiota ei saa takaisin. Etärepossa oleva työ säilyy, ja sen voi kloonata uudelleen.",
    },
    A01: {
      name: "Työtilan esittely",
      lead: "Kertoo, mikä tämä työtila on, ennen kuin kirjoitat ensimmäisen viestin.",
      know: "Esittely katoaa, kun keskustelu alkaa.",
    },
    A02: {
      name: "Tavoite",
      lead: "Kirjoittaa pyynnön valmiiksi viestikenttään ja avaa mahdollisen oppaan viereen.",
      know: "Valmis tavoite voi käynnistää työn heti. Jos pyyntöä pitää täydentää tai kentässä on omaa tekstiäsi, se odottaa Lähetä-painallusta. Selitystilassa pyyntö vain valmistellaan.",
      try: "Valitse tavoite",
    },
    A03: {
      name: "Valittu tavoite",
      lead: "Tavoite, jonka pyyntö lähtee viestisi mukana; painallus näyttää pyynnön.",
    },
    A04: {
      name: "Poista tavoite",
      lead: "Poistaa tavoitteen viestistä; oma tekstisi jää kenttään.",
    },
    A05: {
      name: "Uuden keskustelun malli",
      lead: "Valitsee mallin ja ajattelutason, joilla tämä keskustelu alkaa.",
      know: "Oletuksena on Asetuksissa valittu malli; muutos koskee vain tätä keskustelua.",
      try: "Avaa mallit",
    },
    A06: {
      name: "Aloitussivun rivi",
      lead: "Avaa tai sulkee työtilan aloitussivun.",
      know: "Sivu taittuu riviksi, kun kirjoitat tai ikkunassa on vähän tilaa.",
      try: "Avaa aloitussivu",
    },
    A07: {
      name: "Lisäysviesti",
      lead: "Kysyy, lisätäänkö tavoite viestisi loppuun.",
      know: "Oma tekstisi jää ensin, ja tavoitteen pyyntö tulee sen jälkeen.",
    },
    A08: {
      name: "Lisää loppuun",
      lead: "Lisää tavoitteen pyynnön viestisi loppuun.",
      try: "Lisää loppuun",
    },
    A09: {
      name: "Peru",
      lead: "Sulkee kysymyksen muuttamatta viestiä.",
      try: "Peru",
    },
    A10: {
      name: "Yritä uudelleen",
      lead: "Lukee aloitussivun uudelleen.",
      know: "Kirjoittaminen ja lähettäminen toimivat silti.",
      try: "Yritä uudelleen",
    },
    AM01: {
      name: "Lähetti viestin",
      lead: "Avaa agentin lähettämän viestin ja mahdollisen lainauksen.",
      know: "Rivi kertoo viestin tilan lähetyshetkellä. Se ei vahvista, että viesti on perillä.",
    },
    AM02: {
      name: "Viestin kohde",
      lead: "Avaa saman viestin siinä keskustelussa, johon agentti sen lähetti.",
    },
    AM03: {
      name: "Lainaus",
      lead: "Siirtyy lainattuun viestiin tässä keskustelussa.",
    },
    K01: {
      name: "Sinun viestisi",
      lead: "Viesti, jonka lähetit agentille.",
      know: "Pitkä viesti näkyy lyhennettynä; Näytä koko viesti avaa sen.",
    },
    K02: {
      name: "Kopioi viesti",
      lead: "Kopioi viestin tekstin leikepöydälle muotoiluineen.",
      try: "Kopioi",
    },
    K03: {
      name: "Välivastaus",
      lead: "Agentti kertoo työn lomassa, mitä se on tekemässä.",
      know: "Välivastaus ei vielä ole valmis vastaus; työ jatkuu sen alla.",
    },
    K04: {
      name: "Agentin työ",
      lead: "Agentin työvaiheet yhtenä rivinä: montako työkalua, epäonnistuiko jokin ja kauanko kesti.",
      know: "Painallus avaa jokaisen vaiheen omaksi rivikseen.",
      try: "Avaa työ",
    },
    K05: {
      name: "Komento",
      lead: "Agentti ajoi komennon työtilassa; rivillä on komento ja onnistuiko se.",
      know: "Avaa rivi, niin näet koko tulosteen kuin olisit ajanut komennon itse.",
      try: "Avaa tuloste",
    },
    K06: {
      name: "Luettu tiedosto",
      lead: "Agentti luki tiedoston; rivillä on tiedoston nimi ja montako riviä se luki.",
      know: "Lukeminen ei muuta tiedostoa.",
      try: "Näytä sisältö",
    },
    K07: {
      name: "Kirjoitettu tiedosto",
      lead: "Agentti kirjoitti tiedoston kokonaan; uusi tarkoittaa, ettei sitä ollut ennen.",
      know: "Avaa rivi, niin näet kirjoitetun sisällön.",
      try: "Näytä sisältö",
    },
    K08: {
      name: "Muokattu tiedosto",
      lead: "Agentti muutti tiedostoa; +1 −1 kertoo lisätyt ja poistetut rivit.",
      know: "Avaa rivi, niin näet muutoksen vihreänä ja punaisena.",
      try: "Näytä muutos",
    },
    K09: {
      name: "Taustaprosessi",
      lead: "Agentti käynnisti ohjelman jäämään päälle, esimerkiksi kehityspalvelimen.",
      know: "Käynnissä olevat prosessit näet viestikentän yllä Prosessit-merkistä.",
    },
    K10: {
      name: "Epäonnistunut vaihe",
      lead: "Tämä vaihe ei onnistunut, ja rivi on merkitty punaisella.",
      know: "Avaa rivi, niin näet virheen; agentti yleensä kertoo vastauksessa, mitä teki sen jälkeen.",
      try: "Näytä virhe",
    },
    K11: {
      name: "Vastaus valmis",
      lead: "Agentin vastaus, kun sen vuoro on päättynyt.",
      know: "Nyt on sinun vuorosi: vastaa, jatka tai jätä keskustelu odottamaan.",
    },
    K12: {
      name: "Tiedostolinkki",
      lead: "Avaa mainitun tiedoston editorissa, mainittujen rivien kohdalta.",
      know: "Rivinumerot kertovat, mihin kohtaan editori avautuu.",
      try: "Avaa editorissa",
    },
    K13: {
      name: "Kaavio",
      lead: "Agentti piirsi kaavion; Kaavion lähde näyttää, mistä tekstistä se syntyi.",
    },
    K14: {
      name: "Kaavion lähde",
      lead: "Näyttää kaavion tekstinä, jotta voit kopioida tai muokata sitä.",
    },
    K20: {
      name: "Markdown-esikatselu",
      lead: "Vaihtaa lohkon lähteen ja muotoillun esikatselun välillä. Kopiointi ottaa aina lähteen.",
    },
    K21: {
      name: "Esikatselun pituus",
      lead: "Avaa pitkän luonnoksen kokonaan tai rajaa sen taas lyhyemmäksi.",
    },
    K22: {
      name: "Tiivistys",
      lead: "Kertoo, että agentti tiivistää tai tiivisti vanhimmat viestit yhteenvedoksi, tai miksi tiivistys jäi tekemättä.",
      know: "Vanhat viestit jäävät luettaviksi; agentti näkee niistä enää yhteenvedon. Yhteenveto aukeaa rivin alta.",
    },
    K15: {
      name: "Kopioi koodi",
      lead: "Kopioi laatikon koko sisällön leikepöydälle.",
    },
    K16: {
      name: "Rivitä pitkät rivit",
      lead: "Taittaa pitkät rivit näkyviin, ettei tarvitse vierittää sivuttain.",
    },
    K17: {
      name: "Agentti työskentelee",
      lead: "Kertoo, mitä agentti tekee juuri nyt ja kauanko vuoro on kestänyt.",
      know: "Voit kirjoittaa viestin sillä aikaa: se menee ohjauksena tai työn jälkeen.",
    },
    K18: {
      name: "Näytä työ",
      lead: "Avaa agentin ajattelun ja työkalut näkyviin kesken vuoron.",
      know: "Piilota työ taittaa ne taas yhdeksi riviksi.",
    },
    K19: {
      name: "Tarkista keskustelun tila",
      lead: "Kysyy palvelimelta keskustelun tilan uudelleen, kun se näyttää jääneen jumiin.",
      know: "Tarkistus ei itse lähetä mitään. Jos se osoittaa, ettei agentti saanut viestiäsi, Habitat lähettää viestin kerran uudelleen.",
    },
    K39: {
      name: "Lähetä uudelleen",
      lead: "Tarkistaa saapuiko viesti ja yrittää lähettää sen uudelleen, jos sitä ei löydy.",
      know: "Viesti voi silti olla jo perillä. Lähetys ei käytä luonnoksen muokkauksia.",
    },
    K41: {
      name: "Keskustelun alku ja loppu",
      lead: "Siirry ensimmäiseen tai viimeiseen viestiin näppäimillä. Viestikentässä näppäin siirtää ensin kohdistimen tekstin reunaan.",
    },
    K42: {
      name: "Loppuun",
      lead: "Siirtyy viimeiseen viestiin ja merkitsee siihen asti luetuksi, jos keskustelussa on lukematonta.",
      know: "Merkinnät ja aiemman paikan voi palauttaa hetken ajan.",
    },
    K43: {
      name: "Kumoa",
      lead: "Palauttaa lukemattomat merkinnät ja paikan, jossa olit ennen loppuun siirtymistä.",
    },
    K44: {
      name: "Lopeta haku",
      lead: "Lopettaa keskustelun alun haun ja jättää sinut nykyiseen paikkaan.",
      try: "Lopeta haku",
    },
    K45: {
      name: "Loppuun",
      lead: "Siirtyy keskustelun viimeiseen viestiin.",
      try: "Siirry loppuun",
    },
    K46: {
      name: "Kopioi viesti",
      lead: "Kopioi viestin koko tekstin, linkki mukaan lukien.",
      know: "Viesti on agentin kirjoittamaa tekstiä, ei Habitatin oma ilmoitus.",
    },
    K47: {
      name: "Kopioi vain linkki",
      lead: "Kopioi viestin linkin kokonaisena ilman muuta tekstiä.",
      know: "Näytöllä pitkä linkki on lyhennetty, mutta kopioitu linkki on täysi.",
    },
    K40: {
      name: "Poista lähetysyritys",
      lead: "Poistaa epävarman yrityksen, jotta voit jatkaa kirjoittamista ja lähettää uuden viestin.",
      know: "Perille mennyttä viestiä ei vedetä takaisin. Muokattu luonnos säilyy.",
    },
    K26: {
      name: "Keskustelun koko",
      lead: "Kertoo, kun keskustelu on kasvanut niin suureksi, että se alkaa hidastua.",
      know: "Kokoa kertyy lähinnä kuvista. Yli 512 Mt:n keskustelu aukeaa uusimmista viesteistä. Mitään ei katoa, ja voit yhä jatkaa sitä.",
    },
    K27: {
      name: "Uusi keskustelu",
      lead: "Vie työtilaan, josta aloitat uuden keskustelun puhtaalta pöydältä.",
      know: "Tämä keskustelu jää ennalleen luettavaksi ja arkistoitavaksi.",
      try: "Siirry työtilaan",
    },
    K28: {
      name: "Selvä",
      lead: "Piilottaa kokovaroituksen tästä keskustelusta.",
      know: "Varoitus palaa, kun lataat sivun uudelleen, ja yli 512 Mt:n keskustelussa se näkyy aina.",
      try: "Piilota varoitus",
    },
    K29: {
      name: "Avaa kuvat",
      lead: "Näyttää rivin kuvat; kukin latautuu sitten omasta painikkeestaan.",
      know: "Monta suurta kuvaa on koottu yhdelle riville, jotta muu historia pysyy kevyenä lukea.",
      try: "Avaa kuvat",
    },
    K30: {
      name: "Muutokset",
      lead: "Näyttää vuoron muuttamat tiedostot ja rivimäärät ja avaa listan tähän.",
      know: "Tieto tulee agentin työkalukutsuista. Komennon muuttama tiedosto näkyy vain, jos komento nimeää sen.",
      try: "Avaa muutokset",
    },
    K31: {
      name: "Aikajana",
      lead: "Näyttää vuoron muutokset sen kellolla listan sijaan.",
      know: "Ympyrä on agentin muokkaus ja neliö komento. Merkki avaa juuri sen muutoksen.",
      try: "Näytä aikajana",
    },
    K32: {
      name: "Avaa editorissa",
      lead: "Avaa tiedoston editoriin keskustelun viereen ensimmäisestä muuttuneesta rivistä.",
      know: "Rivi tiedetään, kun vuoro luki tiedoston ennen muutosta. Muuten tiedosto avautuu alusta.",
      try: "Avaa editorissa",
    },
    LR01: {
      name: "Katselmoi",
      lead: "Avaa tämän vuoron muutokset rivinumeroineen keskustelun viereen, puhelimella koko ruudulle.",
      try: "Avaa katselmointi",
    },
    LR02: {
      name: "Muutosten katselmointi",
      lead: "Kerää huomiosi riveiltä ja lähetä ne agentille kerralla.",
      know: "Kommenttiluonnos säilyy tässä välilehdessä, vaikka suljet näkymän tai lataat sivun uudelleen.",
    },
    LR03: {
      name: "Sulje katselmointi",
      lead: "Palaa keskusteluun. Kommentit jäävät luonnokseen.",
      try: "Sulje katselmointi",
    },
    LR04: {
      name: "Kommentoi riviä",
      lead: "Valitse rivi kommentin paikaksi. Numero merkin kohdalla kertoo, mikä kommentti kuuluu riville.",
      try: "Valitse rivi",
    },
    LR05: {
      name: "Kommentti",
      lead: "Kirjoita, mitä haluat agentin huomaavan tai muuttavan tässä kohdassa.",
    },
    LR06: {
      name: "Valitse riviväli",
      lead: "Valitse saman muutoksen osan toinen rivi. Kommentti koskee kaikkia niiden välisiä rivejä samalla puolella muutosta.",
      try: "Valitse riviväli",
    },
    LR07: {
      name: "Tallenna kommentti",
      lead: "Lisää tai päivitä kommentti luonnokseen. Vielä ei lähetetä mitään.",
    },
    LR08: {
      name: "Peruuta",
      lead: "Hylkää tämän kommentin keskeneräinen teksti. Aiemmin tallennettu kommentti jää.",
    },
    LR09: {
      name: "Muokkaa kommenttia",
      lead: "Avaa luonnoksessa oleva kommentti muokattavaksi.",
      try: "Muokkaa kommenttia",
    },
    LR10: {
      name: "Poista kommentti",
      lead: "Poistaa kommentin luonnoksesta. Voit kumota poiston ennen kuin suljet näkymän.",
    },
    LR11: {
      name: "Kumoa poisto",
      lead: "Palauta viimeksi poistettu kommentti luonnokseen.",
    },
    LR12: {
      name: "Siirrä nykyiseen kohtaan",
      lead: "Korvaa kommentin alkuperäinen lainaus tiedoston nykyisillä riveillä. Kommenttisi säilyy.",
      know: "Voit myös lähettää kommentin siirtämättä: viestissä näkyvät sekä alkuperäinen että nykyinen kohta, jos nykyinen kohta löytyi.",
    },
    LR13: {
      name: "Edellinen tai seuraava kommentti",
      lead: "Selaa kommentteja yksi kerrallaan.",
      try: "Vaihda kommenttia",
    },
    LR14: {
      name: "Yhteinen viesti",
      lead: "Kirjoita halutessasi viesti, joka koskee kaikkia kohtia. Voit lähettää myös pelkät kommentit.",
    },
    LR15: {
      name: "Lähetä kommentit",
      lead: "Lähettää kaikki kommentit yhtenä viestinä. Mukana ovat tiedostot, rivinumerot ja lainaukset.",
      grey: "Odota, että agentti on valmis vastaanottamaan uuden viestin, ja tallenna keskeneräinen kommentti.",
    },
    LR16: {
      name: "Yritä uudelleen",
      lead: "Yritä ladata tämän tiedoston muutos uudelleen.",
      try: "Yritä uudelleen",
    },
    K33: {
      name: "Vastaa tähän viestiin",
      lead: "Aloittaa vastauksen juuri tähän agentin viestiin. Lainaus tulee kirjoituskenttään.",
      know: "Agentti saa viestisi mukana viestin ensimmäisen virkkeen, enintään 160 merkkiä, ja tietää siitä, mihin vastaat. Uusi painallus vaihtaa lainauksen.",
      try: "Vastaa",
    },
    K34: {
      name: "Lainaus",
      lead: "Agentin viesti, johon vastaat tai vastasit. Napautus vie viestiin ja korostaa sen hetkeksi.",
      know: "Lainauksessa näkyy sama ote, jonka agentti saa.",
    },
    K35: {
      name: "Poista lainaus",
      lead: "Poistaa lainauksen kentästä. Kirjoittamasi teksti jää.",
      try: "Poista",
    },
    K36: {
      name: "Seuraava lukematon",
      lead: "Vie seuraavaan lukemattomaan viestiin. Luku kertoo, montako lukematonta viestiä on alempana. Jos luit jo muualla loppuun, pääset suoraan sinne.",
      try: "Seuraava lukematon",
    },
    K37: {
      name: "Uutta, kun olit poissa",
      lead: "Tästä alkavat viestit, joita et ole vielä lukenut muualla.",
    },
    K38: {
      name: "Palauta lukemattomaksi",
      lead: "Merkitsee tämän ja sitä uudemmat viestit lukemattomiksi kaikissa ikkunoissa.",
      try: "Palauta lukemattomaksi",
    },
    CL01: {
      name: "Viesti linkistä",
      lead: "Kertoo, että kentän teksti tuli painamastasi keskustelulinkistä eikä sitä ole lähetetty.",
      know: "Lue viesti ennen kuin painat Lähetä: linkin tekijä kirjoitti sen. Voit muokata sitä vapaasti.",
    },
    CL02: {
      name: "Poista linkin viesti",
      lead: "Tyhjentää kentän linkin viestistä. Mitään ei lähetetä.",
      try: "Poista",
    },
    CL03: {
      name: "Lisää viestisi perään",
      lead: "Lisää linkin viestin kentässä jo olevan tekstisi perään.",
      know: "Mitään ei lähetetä. Voit muokata yhdistettyä viestiä ennen lähettämistä.",
      try: "Lisää perään",
    },
    CL04: {
      name: "Korvaa",
      lead: "Vaihtaa kentän tekstin linkin viestiin.",
      know: "Kentässä ollut keskeneräinen tekstisi poistuu.",
      try: "Korvaa",
    },
    CL05: {
      name: "Hylkää",
      lead: "Sulkee linkin viestin. Oma tekstisi jää kenttään.",
      try: "Hylkää",
    },
    CL06: {
      name: "Avaa asetus",
      lead: "Avaa asetuksista keskustelulinkkien rivin, jossa voit sallia linkit.",
      know: "Jos sallit linkit ja suljet asetukset, linkin viesti tulee tämän keskustelun kenttään. Ilman sallimista mitään ei muutu.",
      try: "Avaa asetus",
    },
    CL07: {
      name: "Palauta työtila näkyviin",
      lead: "Palauttaa piilotetun työtilan takaisin työtilojen listaan.",
      know: "Keskustelu toimii samoin, vaikka työtila pysyisi piilotettuna.",
    },
    CL08: {
      name: "Kopioi viesti",
      lead: "Kopioi linkin viestin leikepöydälle.",
      try: "Kopioi",
    },
    CL09: {
      name: "Toinen työtila",
      lead: "Avaa saman linkin uuteen keskusteluun tässä työtilassa.",
      know: "Viesti tulee kenttään lähettämättä, kuten linkki olisi osoittanut tähän työtilaan.",
      try: "Aloita tässä",
    },
    V33: {
      name: "Muut ilmoitukset",
      lead: "Näyttää myös keskustelun ja luonnoksen muut ilmoitukset.",
      know: "Tavallisesti näkyy kaksi ilmoitusta, esteet ensin. Uusi painallus supistaa pinon.",
      try: "Näytä tai piilota muut ilmoitukset",
    },
    V34: {
      name: "Yritä uudelleen",
      lead: "Yrittää tallentaa uudelleen liitteet, joiden tallennus katkesi.",
      know: "Onnistuneet liitteet tulevat luonnokseen. Viestiä ei lähetetä.",
    },
    V36: {
      name: "Liitteen eteneminen",
      lead: "Merkin rengas ja prosentti näyttävät, kuinka paljon tiedostosta on lähtenyt.",
      know: "Suljettu ovi ja Tallessa: tiedosto on tallessa. Lähetä odottaa kaikkia liitteitä, ja viesti lähtee vasta, kun painat sitä.",
    },
    V37: {
      name: "Peru tiedoston liittäminen",
      lead: "× lopettaa tämän tiedoston lähettämisen ja poistaa sen luonnoksesta.",
      know: "Jo tallennetut liitteet jäävät viestiin, ja jonossa olevat jatkavat.",
    },
    V35: {
      name: "Keskustelun ilmoitus",
      lead: "Kertoo, mikä estää työn, on epävarmaa, käynnissä tai korjautui.",
      know: "Tila näkyy, kunnes se muuttuu. Torjunta jää seuraavaan yritykseen tai sulkemiseen asti.",
    },
    V32: {
      name: "Piilota liiteilmoitus",
      lead: "Piilottaa ilmoituksen muuttamatta viestiä tai sen liitteitä.",
      know: "Jos liitteet eivät mahdu viestiin, lähettäminen näyttää varoituksen uudelleen.",
    },
    V01: {
      name: "Viesti agentille",
      lead: "Kirjoita, mitä haluat agentin tekevän; Enter lähettää, Shift+Enter tekee uuden rivin.",
      know: "Luonnos säilyy tällä välilehdellä, vaikka vaihdat keskustelua. Tyhjässä kentässä ↑ palauttaa odottavat viestit muokattaviksi.",
    },
    V02: {
      name: "Liitä",
      lead: "Liittää viestiin tiedostoja tai kuvia omalta laitteeltasi.",
      know: "Voit myös vetää tiedostot kenttään.",
    },
    V03: {
      name: "Komennot",
      lead: "Listaa agentin komennot ja taidot, jotka voit liittää viestin alkuun.",
      know: "Saman listan saat kirjoittamalla / kentän alkuun.",
      try: "Avaa komennot",
    },
    V04: {
      name: "Tiedosto",
      lead: "Lisää viestiin viittauksen työtilan tiedostoon, jotta agentti tietää, mitä tarkoitat.",
      know: "Kirjoita @ kentässä tai paina Ctrl+P, niin sama kansiopuu aukeaa kentän sisään. Tab merkitsee tiedostoja, Enter lisää merkityt.",
      try: "Avaa tiedostot",
    },
    V38: {
      name: "Saneluaikaa jäljellä",
      lead: "Näyttää viimeisellä minuutilla, kauanko mikrofoni vielä kuuntelee.",
      know: "Äänimerkki kuuluu minuutti ja kymmenen sekuntia ennen kahden tunnin rajaa sekä rajalla. Teksti jää kenttään; voit jatkaa sen perään.",
    },
    V39: {
      name: "Agentti pyytää lupaa",
      lead: "Agentti on pysähtynyt kysymään, saako se tehdä toimen yhdistetyllä tililläsi, esimerkiksi poistaa jotain tai jakaa kalenterin.",
      know: "Kysymys on kirjoituskentän paikalla, kunnes vastaat. Keskusteluun jää rivi, joka kertoo päätöksesi. Toimi tehdään vain, jos sallit sen.",
    },
    V67: {
      name: "Tarkistettava teksti",
      lead: "Pitkää tekstiä voi vierittää laatikon sisällä.",
      know: "Lue myös laatikon alla näkyvät huomautukset ennen kuin päätät.",
    },
    V44: {
      name: "Avaa näkymä uudelleen",
      lead: "Avaa näkymätuotoksen uudelleen alusta.",
      know: "Näkymässä tekemäsi valinnat nollautuvat. Jos näkymä yrittää taas avata toisen sivun, sama ilmoitus tulee uudelleen.",
      try: "Avaa näkymä uudelleen",
    },
    V45: {
      name: "Sivu tai lähdekoodi",
      lead: "HTML-tiedosto näkyy sivuna. Lähdekoodi ja tiedot näyttää sen tekstinä sekä tyypin ja koon.",
      know: "Sivu on erillään Habitatista eikä pääse verkkoon. Lataus antaa aina tiedoston sellaisenaan.",
    },
    V46: {
      name: "Vastaus",
      lead: "Agentti pyytää muokkaamaan tekstiä tai kirjoittamaan uuden.",
      know: "Enter vaihtaa riviä. Ctrl+Enter tai ⌘+Enter lähettää tekstin, ja Esc peruu vastauksen.",
    },
    V47: {
      name: "Lähetä",
      lead: "Palauttaa kentän tekstin agentille vastaukseksi.",
    },
    V48: {
      name: "Peruuta kysymys",
      lead: "Sulkee kysymyksen lähettämättä kentän tekstiä agentille.",
    },
    V49: {
      name: "Jatka uudessa keskustelussa",
      lead: "Avaa uuden keskustelun samassa työtilassa. Agentin kirjoittama aloitusviesti käynnistää jatkon.",
      know: "Vanha keskustelu arkistoidaan vasta, kun jatko on varmistunut. Luonnosta ei lähetetä.",
    },
    V50: {
      name: "Näytä aloitusviesti",
      lead: "Näyttää agentin valmisteleman tekstin. Katsominen ei avaa uutta keskustelua.",
    },
    V51: {
      name: "Jatka tässä",
      lead: "Piilottaa ehdotuksen. Keskustelu ja luonnos pysyvät ennallaan.",
    },
    V52: {
      name: "Edellinen keskustelu",
      lead: "Avaa keskustelun, jossa agentti kirjoitti tämän jatkon aloitusviestin.",
    },
    V53: {
      name: "Vastaa",
      lead: "Lisää näkymän tai tiedoston nimen lainaukseksi viestikenttään, jotta agentti tietää, mihin vastaat.",
      know: "Luonnos säilyy. Mitään ei lähetetä ennen kuin lähetät viestin.",
      try: "Lisää lainaus",
    },
    V54: {
      name: "Kuka näkee tämän?",
      lead: "Lukko tarkoittaa vain sinua, henkilöt valittuja vastaanottajia ja maapallo julkista linkkiä.",
      know: "Valikosta voit muuttaa, kuka voi avata tämän version.",
    },
    V55: {
      name: "Jaa tai tallenna",
      lead: "Ottaa henkilölistan muutokset käyttöön. Poistettu henkilö ei voi enää avata tuotosta.",
      try: "Tallenna valinnat",
    },
    V56: {
      name: "Vain sinä",
      lead: "Peruu tämän tuotoksen jaot ja sulkee julkisen linkin, jos se on käytössä.",
      try: "Peru jaot",
    },
    V57: {
      name: "Jaettu sinulle",
      lead: "Avaa version, jonka toinen palvelimen käyttäjä jakoi sinulle.",
    },
    V58: {
      name: "Julkinen linkki",
      lead: "Julkaisee tuotoksen. Linkin saanut voi avata sen kirjautumatta.",
      try: "Julkaise",
    },
    V61: {
      name: "Sinulle jaetut",
      lead: "Avaa sen, mitä muut palvelimen käyttäjät ovat jakaneet sinulle.",
      know: "Käyttöönotto jää odottamaan. Pääset siihen takaisin Tuotoksista.",
    },
    V62: {
      name: "Käyttöönotto",
      lead: "Vie käyttöönottoon, jossa yhdistät AI-tilin.",
      know: "Sinulle jaetut tuotokset pysyvät Tuotoksissa, teitpä käyttöönoton tai et.",
    },
    V40: {
      name: "Salli",
      lead: "Antaa agentin tehdä kysytyn toimen.",
      know: "Lupa koskee vain tätä yhtä toimea. Seuraava toimi kysytään erikseen.",
    },
    V41: {
      name: "Älä salli",
      lead: "Estää kysytyn toimen. Agentti saa tiedon, ettet sallinut sitä, ja jatkaa ilman sitä.",
      know: "Tilillä ei muutu mitään.",
    },
    V42: {
      name: "Tekninen kutsu",
      lead: "Näyttää, minkä työkalun agentti ajaisi ja millä tiedoilla.",
      know: "Tunnisteet ovat palvelun omia. Toimen kuvaus yllä kertoo saman ihmisen sanoin.",
    },
    V43: {
      name: "Pysäytä agentti",
      lead: "Pysäyttää agentin työn heti, myös odottavan kysymyksen.",
      know: "Pysäytys ei salli kysyttyä toimea.",
    },
    V05: {
      name: "Sanele",
      lead: "Kirjoittaa puheesi viestikenttään; napauta aloittaaksesi tai pidä pohjassa puhuessasi.",
      know: "Teksti jää kenttään tarkistettavaksi, ja Esc peruu. Ilman saneluavainta painallus kertoo, mistä sen saa.",
    },
    V06: {
      name: "Lähetä",
      lead: "Lähettää viestin agentille.",
      know: "Kun agentti työskentelee, sama painike lähettää viestin ohjauksena tai työn jälkeen.",
      grey: "Harmaa, kun kentässä ei ole tekstiä.",
    },
    V07: {
      name: "Pysäytä agentti",
      lead: "Pysäyttää agentin työn heti.",
      know: "Jo tehty jää: tiedostoihin tehdyt muutokset eivät peruunnu.",
    },
    V08: {
      name: "Viestin tapa",
      lead: "Valitsee, saako agentti viestisi heti työn lomassa (Ohjaa) vai vasta työn jälkeen.",
      know: "Alt+Enter lähettää kerran toisella tavalla vaihtamatta valintaa.",
    },
    V09: {
      name: "Taustatyö",
      lead: "Viestikentän yllä olevat merkit kertovat workereista ja prosesseista, jotka jatkavat taustalla.",
      know: "Merkki puuttuu, kun taustalla ei ole mitään.",
    },
    V10: {
      name: "Prosessit",
      lead: "Agentin käynnistämät ohjelmat, jotka jäävät päälle, kuten kehityspalvelin.",
      know: "Kysymysmerkki tarkoittaa, ettei tilaa juuri nyt saada; se ei tarkoita, ettei prosesseja ole.",
    },
    V11: {
      name: "Workerit",
      lead: "Workerit, joille agentti antoi työtä tai jotka se otti omikseen toisesta keskustelusta.",
      know: "Agentti voi odottaa workerin valmistumista ja jatkaa itse sen jälkeen.",
      try: "Avaa workerit",
    },
    V12: {
      name: "Workerien merkit",
      lead: "Sama merkki kertoo workerin tilan sirussa, listassa ja sivupalkissa.",
      know: "Kehä kertoo, että agentti odottaa. Kehän puuttuminen ei todista, ettei agentti odota: odotuksen kohdetta ei aina tunnisteta.",
    },
    V13: {
      name: "Näkymät ja tiedostot",
      lead: "Näyttää keskustelun tuotokset, uusin ylimpänä.",
      know: "Saman tiedoston tai kansion uusi versio tulee samalle riville. Samanniminen raportti muualta saa oman rivinsä. Rivi avaa tuotoksen keskustelun viereen, ja uusi painallus sulkee sen.",
      try: "Avaa lista",
    },
    V14: {
      name: "Tuotoskortti",
      lead: "Avaa näkymän tai tiedoston keskustelun viereen. Uusi painallus sulkee sen.",
      know: "Kulman kuvakkeilla voit julkaista tuotoksen, avata sen omalle välilehdelle tai ladata sen. Julkisen tuotoksen voi avata kuka tahansa linkin saanut kirjautumatta. Kansio jaetaan kokonaan.",
    },
    V15: {
      name: "Avustajat",
      lead: "Robottikuvake avaa avustajat. Sen vieressä on kunkin avustajan tilamerkki.",
      know: "Avustajat jäävät odottamaan kierroksen jälkeen. Viestit, kierrosten yhdistäminen ja lopetus kulkevat pääagentin kautta.",
      try: "Avaa avustajat",
    },
    V16: {
      name: "Avustaja",
      lead: "Avaa avustajan keskustelun luettavaksi. Rivillä näkyvät tehtävä, kierrokset ja viimeisin raportti.",
      know: "Kirjoita avustajalle pääagentin kautta. Raportin avaaminen kuittaa sen nähdyksi, ei yhdistä työtä.",
    },
    V59: {
      name: "Vastaa mallivalinnalla",
      lead: "Lähettää agentille mallivalintasi vain tähän tehtävään. Oletukset eivät muutu.",
      know: "Uusi työagentti ei jatka avustajan omaa keskustelua eikä muuta sen raporttia.",
    },
    V63: {
      name: "Valitse muu malli",
      lead: "Avaa työagenteille sopivien mallien valikoiman. Valinta lähtee vasta, kun painat Lähetä valinta.",
      know: "Valinta koskee vain estynyttä tehtävää. Oletukset eivät muutu.",
    },
    V64: {
      name: "Lähetä",
      lead: "Panee toimittamatta jääneen viestin uudelleen jonoon. Agentti saa sen, kun se on vapaa.",
      try: "Lähetä viesti",
    },
    V65: {
      name: "Muokkaa",
      lead: "Palauttaa viestin ja mahdollisen kuvan viestikenttään. Viesti ei lähde ennen kuin lähetät sen kentästä.",
      try: "Palauta viestikenttään",
    },
    V66: {
      name: "Poista",
      lead: "Poistaa toimittamatta jääneen viestin ryhmän keskustelusta. Et voi palauttaa sitä.",
      try: "Poista viesti",
    },
    V60: {
      name: "Katso syy keskustelussa",
      lead: "Yliviivattu rengas kertoo, ettei avustajan seuraava kierros käynnistynyt. Painike vie keskustelussa näkyvään syyhyn.",
    },
    V17: {
      name: "Avaa tuotos",
      lead: "Avaa näkymän tai tiedoston keskustelun viereen. Uusi painallus sulkee sen.",
      know: "Kuvake kertoo tuotoksen tyypin. Kellonaika kertoo, milloin agentti lisäsi sen. Julkisen tuotoksen kohdalla näkyy voimassaoloaika.",
    },
    V18: {
      name: "Versiot",
      lead: "Näyttää tai piilottaa saman näkymän aiemmat versiot.",
      know: "Luku kertoo versioiden kokonaismäärän. Ylin rivi avaa uusimman version.",
    },
    V19: {
      name: "Näytä keskustelussa",
      lead: "Puhekupla vie viestiin, jossa agentti antoi tuotoksen.",
    },
    V20: {
      name: "Julkinen",
      lead: "Maapallo julkaisee kohteen linkillä tai poistaa sen julkisuuden.",
      know: "Julkisen linkin saanut voi avata kohteen kirjautumatta. Voimassaoloajan voi vaihtaa päivämäärästä.",
      grey: "Julkaisutietoa tarkistetaan tai muutos on vielä kesken.",
    },
    V21: {
      name: "Voimassaoloaika",
      lead: "Avaa vaihtoehdot sille, kuinka kauan julkinen linkki toimii.",
      know: "Pelkkä valikon avaaminen ei muuta voimassaoloaikaa.",
    },
    V22: {
      name: "Vaihda voimassaoloaika",
      lead: "Asettaa julkisen linkin uuden päättymisajan.",
    },
    V23: {
      name: "Kopioi linkki",
      lead: "Kopioi julkisen osoitteen leikepöydälle jaettavaksi.",
      try: "Kopioi linkki",
    },
    V24: {
      name: "Avaa omalle välilehdelle",
      lead: "Vinonuoli avaa kohteen omaan selaimen välilehteen.",
      know: "Avaaminen ei julkaise kohdetta.",
    },
    V25: {
      name: "Lataa",
      lead: "Alanuoli lataa kohteen omalle laitteellesi.",
      know: "Palvelimella oleva kohde säilyy ennallaan.",
      try: "Lataa kohde",
    },
    V26: {
      name: "Sulje lista",
      lead: "Sulkee näkymien ja tiedostojen listan poistamatta mitään.",
      try: "Sulje lista",
    },
    V27: {
      name: "Lopeta odotus",
      lead: "Lopettaa pääagentin odotuksen. Avustaja tai workeri jatkaa työtään.",
      know: "Pääagentti ei herää tämän odotuksen kautta työn valmistuessa.",
    },
    V28: {
      name: "Viestiä ei lähetetty",
      lead: "Kertoo, että liitteet eivät mahdu yhteen viestiin, ja montako ja kuinka suuria niitä on.",
      know: "Yhteen viestiin mahtuu 30 tiedostoa ja yhteensä 100 Mt. Poista liitteitä: kun loput mahtuvat, voit lähettää viestin.",
    },
    V29: {
      name: "Käsittele",
      lead: "Lähettää agentille pyynnön käsitellä päättyneiden workerien työt.",
      know: "Agentti voi esimerkiksi jatkaa työtä tai poistaa kopion työstä, joka on jo tallessa muualla. Se kysyy vain, jos vielä yhdistämätön työ vaatii sinulta päätöksen.",
    },
    V30: {
      name: "Päättyneet",
      lead: "Avaa tai taittaa päättyneiden rivit.",
    },
    V31: {
      name: "Kerro agentille",
      lead: "Lähettää agentille pyynnön käsitellä tämän workerin työn.",
      know: "Agentti voi esimerkiksi jatkaa työtä tai poistaa kopion työstä, joka on jo tallessa muualla. Se kysyy vain, jos vielä yhdistämätön työ vaatii sinulta päätöksen.",
    },
    B01: {
      name: "Selain",
      lead: "Kertoo, mitä agentti teki selaimessasi tämän vuoron aikana. Avattuna näet sivut, lataukset ja toiminnot.",
      know: "Kun agentti tarvitsee apuasi, kortissa on sen pyyntö ja Ota ohjaus ja hoida. Kun ohjaat, siinä on Anna takaisin. Lopuksi siitä jää merkintä, ja vain keskustelun uusin selainkortti säilyttää painikkeen, jolla selaimen avaa.",
    },
    B02: {
      name: "Selainmerkki",
      lead: "Kertoo keskustelun rivillä, että sen agentti käyttää selaintasi tai odottaa sinua selaimessa.",
      know: "Ikkunamerkki kertoo työstä. Odotusta osoittava ikkuna kertoo odotuksesta: paina riviä, niin keskustelu ja odottava sivu avautuvat.",
    },
    B03: {
      name: "Avaa selain",
      lead: "Avaa selaimen nykyisen tilan ottamatta ohjausta ja käynnistää sen tarvittaessa.",
      know: "Painike on vain keskustelun uusimmalla selainkortilla. Se ei lataa vanhaa sivua eikä keskeytä toisen agentin työtä.",
    },
    B04: {
      name: "Ota ohjaus",
      lead: "Siirtää selaimen ohjauksen sinulle. Agentti odottaa sillä aikaa.",
      know: "Klikkaus tai näppäin kuvassa ottaa ohjauksen samalla tavalla. Kun olet valmis, paina Valmis.",
      grey: "Ohjauksen vaihto on vielä kesken tai selain ei ole käytettävissä.",
    },
    B05: {
      name: "Anna takaisin",
      lead: "Luovuttaa selaimen ohjauksen takaisin agentille, joka jatkaa työtään.",
      know: "Etäkoneen leikepöytä tyhjennetään. Näkymä jää auki, joten voit jatkaa katsomista.",
    },
    B06: {
      name: "Sulje selain",
      lead: "Sulkee palvelimella olevan selaimen ja sen välilehdet.",
      know: "Agentti avaa selaimen uudelleen, kun tarvitsee sitä. Voit avata sen myös sivupalkin Oma selain -rivistä.",
    },
    B07: {
      name: "Oma selain",
      lead: "Avaa palvelimella olevan selaimesi oikeaan paneeliin ja käynnistää selaimen, jos se ei ole auki.",
      know: "Kun tässä näkyy selaimen odottava merkki, selain odottaa sinua. Painike avaa odottavan sivun vaihtamatta keskustelua.",
    },
    B08: {
      name: "Sulje näkymä",
      lead: "Sulkee selaimen näkymän. Agentti jatkaa, ja selain jää käyntiin palvelimelle.",
      try: "Sulje näkymä",
    },
    B09: {
      name: "Valmis",
      lead: "Antaa selaimen takaisin agentille, tyhjentää etäkoneen leikepöydän ja sulkee näkymän.",
      know: "Näkymän sulkeminen muulla tavalla silloin, kun ohjaat, antaa selaimen takaisin samalla tavalla.",
    },
    B10: {
      name: "Lisää",
      lead: "Avaa valikon: ohjauksen vaihto, leikkaa, kopioi ja liitä, ponnahdusikkunan sulkeminen ja Sulje selain.",
      know: "Valikon lopussa kerrotaan, mitä agentti saa käyttää, ja työpöydällä myös Chromen omat pikanäppäimet.",
    },
    B11: {
      name: "Näppäimistö",
      lead: "Avaa puhelimen näppäimistön. Jokainen merkki menee sivulle näppäilynä.",
      know: "Salasana näkyy vain sivun omassa peitetyssä kentässä. Paina uudelleen, niin näppäimistö sulkeutuu.",
    },
    B12: {
      name: "Vuoro",
      lead: "Kertoo, kuka ohjaa selainta, ja onko agentti kesken tai odottaako se sinua.",
      know: "Kehyksen yhtenäinen reuna tarkoittaa, että sinä ohjaat. Katkoviiva tarkoittaa, että agentti ohjaa.",
    },
    B13: {
      name: "Käynnistä selain",
      lead: "Käynnistää palvelimen selaimen tässä avoimessa paneelissa.",
    },
    B14: {
      name: "Näytä",
      lead: "Näyttää kohdan, johon agentti viittasi vastauksessaan.",
      know: "Selain avautuu katseltavaksi. Jos kohta on painike, sen viereen avautuu selitys eikä painike tee mitään.",
    },
    B15: {
      name: "Näytä vaiheet",
      lead: "Näyttää yhden ohjeen kerrallaan siinä kohdassa, jossa toimit.",
      know: "Opastus etenee, kun teet vaiheen itse. Agentti ei paina mitään puolestasi.",
    },
    B16: {
      name: "Lopeta opastus",
      lead: "Sulkee vaiheittaisen ohjeen. Tekemäsi valinnat ja luonnos säilyvät.",
    },
    B17: {
      name: "Näytä kohta",
      lead: "Vierittää ohjeen tämänhetkisen kohdan takaisin näkyviin.",
    },
    B18: {
      name: "Selain odottaa",
      lead: "Agentti tarvitsee sinua selaimessa. Merkki avaa odottavan sivun tämän keskustelun rinnalle.",
      know: "Katsominen ei ota ohjausta. Kun haluat toimia sivulla, paina Ota ohjaus.",
    },
    H01: {
      name: "Keskustelun avustaja",
      lead: "Näyttää avustajan kierroksen tilan ja onko työ yhdistetty.",
      know: "Haaramerkki kertoo keskeneräisestä tai varmistamattomasta työstä; valintamerkki yhdistetystä. Arkistointi ei lopeta avustajaa eikä yhdistä työtä; keskeneräinen kierros keskeytetään, jos sen hyväksyt.",
    },
    H02: {
      name: "Näytä haara",
      lead: "Avaa avustajan työn haaratiedot tarkasteltavaksi.",
      know: "Tietojen katsominen ei yhdistä eikä poista työtä.",
    },
    L01: {
      name: "Hae komentoa tai taitoa",
      lead: "Rajaa listan kirjoittamasi mukaan; Enter lisää ylimmän viestin alkuun.",
    },
    L02: {
      name: "Taito",
      lead: "Agentin osaama työtapa, esimerkiksi commitointi tai testin korjaaminen.",
      know: "Oma taito on sinun, projektin taito tulee tästä reposta.",
    },
    L03: {
      name: "Komento",
      lead: "Valmis pyyntöpohja tai agentin oma komento, joka ajetaan viestin alussa.",
      know: "Päätteen valikkoja käyttävää komentoa ei voi ajaa selaimesta; lista kertoo sen.",
    },
    L04: {
      name: "Tiedostorivi",
      lead: "Työtilan tiedosto; valinta lisää sen nimen viestiin.",
      know: "Muutetut tiedostot ovat ylimpänä, koska niistä puhutaan useimmin.",
    },
    L05: {
      name: "Muutoksen merkki",
      lead: "Kertoo, miten tiedosto on muuttunut: U uusi, M muutettu, D poistettu.",
    },
    L06: {
      name: "Palvelu ja alue",
      lead: "Kertoo, minkä palvelun ja alueen kautta nämä mallit toimivat.",
      know: "Palvelut on ryhmitelty maksutavan mukaan. Jos palvelu ei toimi tältä palvelimelta, syy näkyy sen nimen alla.",
    },
    L07: {
      name: "Malli",
      lead: "Malli, jolla agentti vastaa; ylimpänä kyvykkäin, ja kuvaus kertoo, mihin kukin sopii.",
    },
    L08: {
      name: "Vanhemmat mallit",
      lead: "Näyttää myös vanhemmat mallit, jotka ovat yhä käytettävissä.",
    },
    L09: {
      name: "Ajattelutaso",
      lead: "Kuinka paljon malli miettii ennen vastaamista: korkeampi on perusteellisempi mutta hitaampi.",
      know: "Vain mallin tukemat tasot ovat valittavissa.",
    },
    L10: {
      name: "Oletusmallin asetukset",
      lead: "Vie Asetuksiin, jossa valitset uusien keskustelujen oletusmallin.",
    },
    L11: {
      name: "Valitse",
      lead: "Ottaa valitun mallin ja tason käyttöön tälle keskustelulle.",
    },
    L12: {
      name: "Tekoäly-asetukset",
      lead: "Avaa asetukset, joissa kirjaudut mallipalveluun tai lisäät avaimen.",
    },
    L13: {
      name: "/compact",
      lead: "Tiivistää aiemmat viestit yhteenvedoksi ja vapauttaa tilaa keskusteluun.",
      know: "Toimii vain agentin odottaessa viestiäsi. Aiemmat viestit säilyvät historiassa.",
    },
    L14: {
      name: "/new",
      lead: "Avaa uuden keskustelun samassa työtilassa.",
      know: "Nykyinen keskustelu säilyy. Käynnissä oleva työ ei pysähdy.",
      try: "Avaa uusi keskustelu",
    },
    L15: {
      name: "Kytke palvelu",
      lead: "Vie Tekoäly-asetuksiin kohtaan, jossa kirjaudut tähän tilaukseen tai lisäät tämän avaimen.",
      know: "Kun se on kytketty, sen mallit tulevat mallivalitsimeen.",
    },
    L16: {
      name: "Lisää tilaus tai avain",
      lead: "Avaa Tekoäly-asetukset, joissa kytket uuden tilauksen tai API-avaimen.",
    },
    L17: {
      name: "/reload",
      lead: "Lue uudet taidot, laajennukset ja ohjeet samaan keskusteluun.",
      know: "Toimii, kun agentti odottaa viestiäsi. Jos taustatöitä on käynnissä, saat päättää, pysäytetäänkö ne.",
    },
    P01: {
      name: "Git-tila",
      lead: "Työtilan haara verrattuna etärepoon ja pohjahaaraan, sekä muuttuneet tiedostot.",
      know: "Paneeli vain näyttää; muutokset haaraan teet agentin tai päätteen kautta.",
    },
    P02: {
      name: "Seurantahaara",
      lead: "Etärepon haara, johon tämä haara pushaa ja josta se hakee muutokset.",
      know: "↑ on lähettämättä, ↓ tulossa.",
    },
    P03: {
      name: "Lähettämättä",
      lead: "Commitit, jotka ovat tällä koneella mutta eivät vielä etärepossa.",
      know: "Pyydä agenttia pushaamaan, kun haluat ne talteen etärepoon.",
    },
    P04: {
      name: "Tulossa",
      lead: "Commitit, jotka ovat etärepossa mutta eivät vielä tässä haarassa.",
      know: "Luku on viimeisimmän haun tieto; Päivitä tila hakee uudet.",
    },
    P05: {
      name: "Pohjahaara",
      lead: "Haara, josta tämä haara tehtiin, yleensä main.",
      know: "Edellä ja jäljessä kertovat, kuinka kauas haarat ovat erkaantuneet.",
    },
    P06: {
      name: "Edellä pohjahaaraa",
      lead: "Tämän haaran commitit, joita pohjahaarassa ei vielä ole.",
      know: "Ne ovat se työ, joka yhdistetään, kun haara viedään pohjahaaraan.",
    },
    P07: {
      name: "Jäljessä pohjahaarasta",
      lead: "Pohjahaaraan tulleet commitit, joita tässä haarassa ei vielä ole.",
      know: "Pyydä agenttia tuomaan ne, jos tarvitset niitä ennen yhdistämistä.",
    },
    P08: {
      name: "Muutokset",
      lead: "Tiedostot, jotka ovat muuttuneet viimeisimmän commitin jälkeen, ja muutettujen rivien määrä.",
      know: "Kirjain kertoo laadun: M muutettu, U uusi, D poistettu.",
    },
    P09: {
      name: "Päivitä tila",
      lead: "Hakee etärepon uusimmat tiedot ja lukee haaran tilan uudelleen.",
      know: "Ei muuta haaraa eikä tiedostoja; muutokset tuot pyytämällä agenttia.",
    },
    P10: {
      name: "Tiedot",
      lead: "Keskustelun työtila, malli, ajattelutaso, ohjaus ja aloitusaika.",
      know: "Kopioi-painikkeet antavat tiedon täsmälleen, esimerkiksi päätteeseen liitettäväksi.",
    },
    P11: {
      name: "Keskustelun malli",
      lead: "Kertoo keskustelun mallin ja ajattelutason ja mihin ne sopivat.",
      know: "Tässä ei voi vaihtaa mitään. Selaimessa malli valitaan ennen ensimmäistä viestiä viestikentän vasemmasta reunasta.",
    },
    P12: {
      name: "Opas",
      lead: "Valitun tavoitteen vaiheet ja mitä saat, keskustelun vieressä.",
      know: "Ohje, ei agentin edistyminen: Habitat ei tiedä, missä vaiheessa agentti on.",
    },
    P13: {
      name: "Leveys",
      lead: "Vedä reunasta, niin keskustelun ja paneelin leveys muuttuu.",
    },
    P14: {
      name: "Taustatyön välilehdet",
      lead: "Vaihtaa paneelissa workereiden ja prosessien välillä.",
    },
    P15: {
      name: "Workerin rivi",
      lead: "Yksi worker: sen tehtävä, kesto ja odottaako agentti sitä. Painallus avaa sen näkymän.",
      try: "Avaa worker",
    },
    P16: {
      name: "Sulje",
      lead: "Sulkee paneelin, valikon tai ilmoituksen. Mitään ei muutu.",
    },
    P17: {
      name: "Takaisin keskusteluun",
      lead: "Palaa keskusteluun, josta avasit kontekstin erittelyn.",
      try: "Takaisin",
    },
    P18: {
      name: "Kontekstin erittely",
      lead: "Näyttää, mistä agentin muisti tässä keskustelussa koostuu ja milloin se seuraavaksi tiivistyy.",
      know: "Vuorot-taulukossa näkyy, miten konteksti kasvoi vuoro vuorolta. Sivun katsominen ei muuta keskustelua.",
    },
    P19: {
      name: "Takaisin",
      lead: "Avaa uudelleen sen, mikä oli tässä paneelissa juuri ennen nykyistä sisältöä.",
      try: "Palaa edelliseen",
    },
    P20: {
      name: "Keskustelu",
      lead: "Tuo keskustelun näkyviin sulkematta paneelin sisältöä.",
      try: "Näytä keskustelu",
    },
    P21: {
      name: "Avoimet kysymykset",
      lead: "Näet, montako kysymystä odottaa vastaustasi. Tästä löydät myös luonnoksen, jos kysymys ehti sulkeutua.",
      know: "Jos Pi ei voi jatkaa ilman vastausta, rivi näyttää myös pysäyttäneen kysymyksen.",
    },
    P22: {
      name: "Avoimet kysymykset",
      lead: "Katso tämän keskustelun kysymykset, joihin ei ole vielä vastattu.",
      know: "Takaisin palauttaa sen, mikä paneelissa oli ennen kysymyksiä.",
    },
    P23: {
      name: "Vastaa",
      lead: "Lainaa kysymyksen viestikenttään. Kirjoita vastauksesi ja lähetä se.",
      know: "Lähetetty vastaus poistaa kysymyksen avoimista. Muut kysymykset jäävät näkyviin.",
      try: "Lainaa kysymys",
    },
    P24: {
      name: "Siirry kysymykseen",
      lead: "Vie kysymykseen, jonka kohdalla voit jatkaa vastaamista.",
      try: "Siirry kysymykseen",
    },
    P25: {
      name: "Lisätietoa",
      lead: "Avaa agentin selityksen ja vastaukset omalle sivulleen.",
    },
    P26: {
      name: "Lista",
      lead: "Palaa avoimien kysymysten listaan.",
      try: "Palaa listaan",
    },
    P27: {
      name: "Vastausvaihtoehto",
      lead: "Lähettää tämän vastauksen. Kysymys sulkeutuu, kun agentti saa vastauksen.",
      know: "Rivillä lukee, mitä valinnasta seuraa. Jos muutat mielesi, lähetä viesti.",
    },
    P28: {
      name: "Oma vastaus",
      lead: "Avaa kentän, jossa voit kirjoittaa tai jatkaa omaa vastaustasi.",
    },
    P29: {
      name: "Lähetä vastaus",
      lead: "Lähettää kirjoittamasi vastauksen. Kysymys sulkeutuu, kun agentti saa vastauksen.",
      know: "Enter vaihtaa riviä. Ctrl/⌘+Enter lähettää. Esc sulkee kentän pysäyttämättä agenttia.",
    },
    P30: {
      name: "Valmis vastaus",
      lead: "Avaa vastauksen, jonka agentti kirjoitti etukäteen.",
    },
    P31: {
      name: "Kysymyksen tuotos",
      lead: "Avaa kysymykseen liittyvän tuotoksen keskustelun viereen.",
    },
    P32: {
      name: "Avaa välilehdessä",
      lead: "Avaa linkin tai tuotoksen uudessa välilehdessä. Kysymys jää auki.",
    },
    P33: {
      name: "Kysy selvennystä",
      lead: "Avaa kentän, jossa voit kysyä agentilta lisää vastaamatta avoimeen kysymykseen.",
    },
    P34: {
      name: "Kysy",
      lead: "Lähettää selvennyspyynnön keskusteluun. Avoin kysymys jää auki.",
      know: "Jos agentti tekee muuta, pyyntö odottaa vuoroaan. Lähetettyä pyyntöä ei voi ottaa takaisin.",
      try: "Lähetä selvennyspyyntö",
    },
    P35: {
      name: "Taidot",
      lead: "Lisää valitsemasi taidon nimen vastaukseen kursorin kohdalle.",
      know: "Valinta ei aja komentoa. Agentti näkee maininnan, kun lähetät vastauksen.",
    },
    P36: {
      name: "Siirrä viestikenttään",
      lead: "Siirtää lähettämättä jääneen tekstin ja liitteet viestiluonnokseen lähettämättä niitä.",
      try: "Siirrä viestikenttään",
    },
    P37: {
      name: "Kirjoita viesti",
      lead: "Palaa keskustelun viestikenttään. Kysymyksen luonnos jää talteen.",
      try: "Palaa viestikenttään",
    },
    P38: {
      name: "Selvennys",
      lead: "Avaa tai sulje agentin vastaus tähän selvennyspyyntöön.",
    },
    R01: {
      name: "Pääte",
      lead: "Tavallinen komentorivi työtilan kansiossa omana käyttäjänäsi.",
      know: `Tab ja Esc kuuluvat päätteelle; ${terminalShortcutHint} vie fokuksen välilehtiin ja takaisin.`,
    },
    R02: {
      name: "Päätteen välilehti",
      lead: "Yksi auki oleva pääte; nimi kertoo, mitä siinä on käynnissä.",
      know: "Piste kertoo, että pääte odottaa kehotteessa; muuten siinä on ohjelma ajossa.",
    },
    R03: {
      name: "Lopeta pääte",
      lead: "Sulkee päätteen ja lopettaa siinä käynnissä olevan ohjelman.",
    },
    R04: {
      name: "Uusi pääte",
      lead: "Avaa uuden päätteen samaan työtilaan omaksi välilehdekseen.",
    },
    R05: {
      name: "Suurenna",
      lead: "Antaa päätteelle koko näkymän; Palauta koko tuo keskustelun takaisin.",
    },
    R06: {
      name: "Piilota paneeli",
      lead: "Piilottaa päätepaneelin; päätteet jatkavat ja löytyvät Pääte-painikkeesta.",
      know: "Puhelimella sama on Takaisin keskusteluun -nuoli.",
    },
    R07: {
      name: "Paneelin korkeus",
      lead: "Vedä reunasta, niin päätteen ja keskustelun välinen raja liikkuu.",
    },
    R08: {
      name: "Päätteen näppäimet",
      lead: `Muistilista: valitse tekstiä Shift pohjassa vetämällä, ${terminalCopyKey} kopioi ja ${terminalPasteKey} liittää.`,
    },
    R09: {
      name: "Näppäinrivi",
      lead: "Puhelimen näppäimistöstä puuttuvat näppäimet: Esc, Tab, Ctrl, Alt ja nuolet.",
      know: "Ctrl ja Alt jäävät pohjaan seuraavaa näppäintä varten.",
    },
    R10: {
      name: "Valinta",
      lead: "Kopioi päätteessä valitun tekstin tai vie sen keskustelun kirjoituskenttään.",
      know: `${terminalCopyKey} kopioi saman.`,
    },
    R11: {
      name: "Osoite päätteestä",
      lead: "Päätteen ohjelma pyysi avaamaan verkko-osoitteen; kortti näyttää, mihin se vie.",
      know: "Osoite avautuu uuteen välilehteen vasta, kun painat. Ohita sulkee kortin.",
    },
    D01: {
      name: "Editori",
      lead: "Muokkaa työtilan tiedostoa keskustelun vieressä. Vaihda tiedostoa editorin polusta.",
      know: "CodeMirrorissa agentin muutokset tulevat auki olevaan tiedostoon. Ristiriidassa valitset, mikä jää.",
    },
    D02: {
      name: "Tiedoston polku",
      lead: "Paina polun osaa avataksesi sen kansion tiedostot. Tiedoston nimestä pääset viereisiin tiedostoihin.",
    },
    D03: {
      name: "Tallenna",
      lead: "Tallentaa muutoksesi tiedostoon.",
      grey: "Harmaa, kun tiedostossa ei ole tallentamattomia muutoksia.",
    },
    D04: {
      name: "Editori koko ikkunaan",
      lead: "Antaa editorille koko ikkunan; Palauta rinnakkain tuo keskustelun takaisin viereen.",
    },
    D05: {
      name: "Sulje editori",
      lead: "Sulkee editorin; tallentamattomista muutoksista kysytään ensin.",
    },
    D06: {
      name: "Kansion sisältö",
      lead: "Paina kansiota selataksesi sitä tai tiedostoa avataksesi sen. Ylös-rivi vie ylempään kansioon.",
    },
    D07: {
      name: "Uusi tiedosto tähän kansioon",
      lead: "Anna nimi uuden tiedoston luomista varten.",
      know: "Jos nimi on jo käytössä, olemassa oleva tiedosto avataan muuttamatta sitä.",
    },
    D16: {
      name: "Luo ja avaa",
      lead: "Luo tyhjän tiedoston tähän kansioon ja avaa sen editorissa.",
    },
    D09: {
      name: "YAML- ja JSON-esikatselu",
      lead: "Näyttää sisäkkäiset tiedot kokonaan auki, listat kortteina tai luetteloina.",
      know: "Esikatselu seuraa muokkauksiasi. Palaa Teksti-näkymään muokkaamaan; virheellinen sisältö näkyy lähteenä.",
    },
    D10: {
      name: "Aloitussivun tarkistus",
      lead: "Kertoo, voiko muokkaamasi sisällön näyttää aloitussivuna.",
      know: "Virheen kohdalla näet korjattavan tiedon. Tarkistus ei tallenna sivua.",
    },
    D11: {
      name: "Esikatselun esitystapa",
      lead: "Vaihtaa aloitussivun ja tavallisen asiakirjan välillä muuttamatta sisältöä.",
      try: "Vaihda esitystapaa",
    },
    D12: {
      name: "Tavoitteen esikatselu",
      lead: "Siirtyy tavoitteen ohjeeseen esikatselun alla.",
      know: "Ei aloita keskustelua eikä lähetä pyyntöä.",
      try: "Katso tavoitteen ohje",
    },
    D13: {
      name: "Tavoitteiden ohjeet",
      lead: "Näyttää tavoitteen vaiheet ja agentille tarkoitetun aloituspyynnön.",
      know: "Muokkaa ohjetta Teksti-näkymässä. Esikatselu ei suorita sitä.",
    },
    D14: {
      name: "Kuvan koko",
      lead: "Vaihtaa kokonaisen kuvan ja täysikokoisten yksityiskohtien välillä.",
      know: "Täydessä koossa voit vierittää kuvaa. Tiedosto ei muutu.",
      try: "Vaihda kuvan kokoa",
    },
    D15: {
      name: "Vain luku",
      lead: "Näyttää linkitetyn tiedoston tai kansion editoripaneelissa.",
      know: "Kansion luettelo näyttää vain tämän tason. Tässä näkymässä ei voi muokata tiedostoja.",
    },
    D17: {
      name: "Takaisin editoriin",
      lead: "Palaa editoriin siihen, mihin jäit.",
      try: "Palaa editoriin",
    },
    D08: {
      name: "Ei tiedostoa auki",
      lead: "Avaa tiedosto työtilan polusta tai keskustelun tiedostolinkistä.",
    },
    W01: {
      name: "Worker",
      lead: "Katsot workeria: agenttia, jolle pääkeskustelu antoi tehtävän omaan worktreehensä.",
      know: "Workerin työ näkyy tässä, mutta ohjaat sitä pääkeskustelun kautta.",
    },
    W02: {
      name: "Pääkeskusteluun",
      lead: "Palaa keskusteluun, josta tämä worker sai tehtävänsä.",
      try: "Palaa pääkeskusteluun",
    },
    W03: {
      name: "Agentti ja profiili",
      lead: "Millä agentilla ja asetuksilla worker tekee työtään.",
    },
    W04: {
      name: "Vain luku · kysy pääagentin kautta",
      lead: "Workerille ei kirjoiteta suoraan; tämä vie pääkeskusteluun, jossa voit kysyä siitä.",
      try: "Kysy pääagentilta",
    },
    W05: {
      name: "Pääagentti · tehtävä",
      lead: "Tehtävä, jonka pääagentti antoi workerille, sanatarkasti.",
    },
    PK01: {
      name: "Kirjautuminen",
      lead: "Pääsyavaimet, joilla kirjaudut tähän palvelimeen.",
      know: "Tämä istunto -merkki kertoo, millä avaimella nykyinen kirjautuminen tehtiin.",
    },
    PK02: {
      name: "Lisää pääsyavain",
      lead: "Avaa selaimen ikkunan, jossa valitset uuden avaimen tallennuspaikan.",
      know: "Tarvittaessa vahvistat ensin nykyisellä pääsyavaimella.",
    },
    PK03: {
      name: "Nimeä uudelleen",
      lead: "Anna avaimelle nimi, josta tunnistat sen listassa.",
      know: "Nimi ei muuta avaimen toimintaa.",
    },
    PK04: {
      name: "Poista pääsyavain",
      lead: "Avaa poistokysymyksen tämän avaimen alle.",
      know: "Poisto kirjaa sillä kirjautuneet selaimet ulos, myös tämän, jos se käytti samaa avainta.",
      grey: "Viimeistä avainta ei voi poistaa. Laitelinkillä kirjautuminen ei riitä poistoon.",
    },
    PK05: {
      name: "Vahvista muutos",
      lead: "Tallentaa valitsemasi muutoksen pääsyavaimiin.",
      know: "Poistettu avain ei enää kelpaa kirjautumiseen.",
    },
    PK06: {
      name: "Kirjaudu pääsyavaimella",
      lead: "Avaa selaimen oman pääsyavainikkunan.",
      know: "Voit käyttää myös toisessa laitteessa olevaa avainta selaimen tarjoamalla tavalla.",
    },
    PK07: {
      name: "Kirjaudu organisaation tilillä",
      lead: "Avaa organisaatiosi kirjautumissivun ja palaa sen jälkeen Habitatiin.",
      know: "Jos olet jo käyttänyt Habitatia samalla vahvistetulla sähköpostiosoitteella, pääset nykyiselle tilillesi.",
    },
    M01: {
      name: "Hae asetuksista",
      lead: "Löytää asetuksen nimellä tai sen kuvauksen sanalla, kaikilta sivuilta kerralla.",
    },
    M02: {
      name: "Sulje asetukset",
      lead: "Palaa siihen näkymään, josta avasit asetukset.",
    },
    M03: {
      name: "Tili",
      lead: "Nimesi ja kuvasi, Git-identiteetti ja uloskirjautuminen.",
    },
    M04: {
      name: "Laitteet",
      lead: "Kirjaudu puhelimella koodin avulla ja katso, millä laitteilla olet kirjautunut.",
    },
    M05: {
      name: "Avaimet",
      lead: "Tilisi julkiset SSH- ja age-avaimet, joita ylläpitäjä tarvitsee pääsyyn tai salaisuuksiin.",
    },
    M06: {
      name: "Tekoäly",
      lead: "Oletusmalli, agentin työn näkyvyys sekä tilaukset ja avaimet, joilla mallit saadaan.",
    },
    M07: {
      name: "Tilannekatsaus",
      lead: "Milloin ja millä mallilla katsaus tehdään, ja kuinka paljon se lukee ja kirjoittaa.",
    },
    M08: {
      name: "Sanelu",
      lead: "Avain, jolla sanelu kirjoittaa puheesi viestikenttään.",
    },
    M09: {
      name: "Koodipalvelut",
      lead: "GitHub, Gitea ja GitLab: mistä työtilat kloonataan ja minne agentit pushaavat.",
    },
    M10: {
      name: "Tiedot agenteille",
      lead: "Sähköposti, kalenterit, yhteystiedot ja tiedostot, joita agenttisi saavat käyttää.",
    },
    M11: {
      name: "Omat koneet",
      lead: "Omat tietokoneesi, joille agentti pääsee Tailscalen kautta.",
    },
    M12: {
      name: "Ulkoasu",
      lead: "Teema tälle selaimelle ja käyttöliittymän kieli kaikille laitteillesi.",
    },
    M13: {
      name: "Editori",
      lead: "Millä editorilla työtilan tiedostot avautuvat.",
    },
    M14: {
      name: "Tallennustila",
      lead: "Kuinka paljon tilaa käytät, ja roskakori, josta poistetut työtilat palautetaan.",
    },
    M15: {
      name: "Kokeelliset ominaisuudet",
      lead: "Keskeneräiset ominaisuudet, jotka voit ottaa käyttöön itse.",
      know: "Ne voivat muuttua tai poistua; ne ovat oletuksena pois päältä.",
    },
    M16: {
      name: "Palvelimen ylläpito",
      lead: "Ylläpitäjän sivut: asetukset, jotka koskevat kaikkia palvelimen käyttäjiä.",
    },
    M17: {
      name: "Palvelin",
      lead: "Palvelimen nimi, oletuskieli, tekoälyasetukset ja käynnissä oleva versio.",
    },
    M31: {
      name: "Palvelimen sijainti",
      lead: "Valitse, onko palvelin Manner-Kiinassa. Sijainti määrää uuden käyttäjän oletusalueen, kun tilillä on aluevaihtoehtoja.",
    },
    M32: {
      name: "Mallien maailma",
      lead: "Valitse, mitä AI-tilejä uusille käyttäjille tarjotaan. Jo käytössä olevat mallit eivät muutu.",
      grey: "Manner-Kiinassa voit valita vain kiinalaiset mallit.",
    },
    M33: {
      name: "Tallenna",
      lead: "Tallentaa sijainnin ja mallien maailman koko palvelimelle.",
      know: "Jos käyttöönoton ehdotus tai sivuston avain ei kuulu valittuun maailmaan, muuta se ensin.",
    },
    M34: {
      name: "Muuta palvelimen asetuksissa",
      lead: "Avaa palvelimen asetukset, joissa ylläpitäjä valitsee sijainnin ja mallien maailman.",
    },
    M35: {
      name: "Sivuston avaimen palvelu",
      lead: "Valitse palvelu ja alue, jolta sivuston yhteinen avain on hankittu.",
    },
    M36: {
      name: "Tilin alue",
      lead: "Valitse alue, jolta hankit tilauksesi tai avaimesi. Palvelimen sijainti antaa oletusarvon.",
    },
    M37: {
      name: "Lue uudelleen",
      lead: "Hakee tekoälyasetukset uudelleen. Mitään ei tallenneta.",
    },
    M38: {
      name: "Avaa palvelun sivu",
      lead: "Avaa palveluntarjoajan sivun valitsemallasi alueella uuteen välilehteen.",
    },
    M39: {
      name: "Kytke palvelu avaimella",
      lead: "Avaa suoraan tämän palvelun avainikkunan. Valitse ensin alue, jos palvelulla on useita alueita.",
    },
    M40: {
      name: "Muut palvelut",
      lead: "Avaa lista ja katso, miksi palvelut eivät näy pikavalinnoissa.",
      know: "Palvelimen oletus ei estä oman tilin käyttöä. Manner-Kiinassa osa palveluista ei kuitenkaan toimi tältä palvelimelta.",
    },
    M41: {
      name: "Tilin alue ja paketti",
      lead: "Valitse alue, jolta hankit avaimen, ja tarvittaessa paketti. Valinnan vaihtaminen tyhjentää avainkentän.",
    },
    M42: {
      name: "Tallenna avain",
      lead: "Kytkee avaimen valitulle palvelulle ja alueelle. Jos samalla reitillä oli jo avain, uusi korvaa sen.",
    },
    M43: {
      name: "Poista",
      lead: "Avaa vahvistuksen tämän avaimen poistamista varten. Avain on vielä käytössä.",
    },
    M44: {
      name: "Poista avain",
      lead: "Poistaa avaimen Habitatin käytöstä. Palveluntarjoajan tilillä avain säilyy.",
    },
    M45: {
      name: "Palvelun sivu",
      lead: "Avaa palveluntarjoajan sivun valitulla alueella uuteen välilehteen.",
    },
    M46: {
      name: "Tilaus avaimella",
      lead: "Palvelu laskuttaa tilauksesta. Kytke se tilaukselle annetulla avaimella tavallisen API-avaimen sijaan.",
    },
    M47: {
      name: "Avain",
      lead: "Liitä valitsemasi palvelun ja alueen avain. Avainta ei näytetä kokonaan tallennuksen jälkeen.",
    },
    M48: {
      name: "Tarkista uudelleen",
      lead: "Tarkistaa palvelut ja kytkennät uudelleen. Mitään ei tallenneta.",
    },
    M49: {
      name: "Kirjaudu tilauksella",
      lead: "Aloittaa tämän palvelun kirjautumisen. Palvelu laskuttaa tilauksesta.",
    },
    M50: {
      name: "SuperGrok",
      lead: "SuperGrok-tilausta ei tarjota. Voit kytkeä Grokin API-avaimella, jos palvelu toimii tältä palvelimelta.",
    },
    M51: {
      name: "Vahvista kirjautuminen",
      lead: "Lähettää kirjautumistiedon. Jos palvelu hyväksyy sen, tilaus näkyy kytkettynä.",
    },
    M52: {
      name: "Peruuta",
      lead: "Sulkee ikkunan muuttamatta kytkentää.",
    },
    M53: {
      name: "Qwen Token Plan",
      lead: "Voit kytkeä yhden paketin aluetta kohden. Jos haluat vaihtaa pakettia samalla alueella, poista ensin nykyinen avain.",
    },
    M18: {
      name: "Integraatiot",
      lead: "Mitkä palvelut ovat käyttäjien käytettävissä tällä palvelimella.",
    },
    M19: {
      name: "AI-avain",
      lead: "Yhteinen avain niille, joilla ei ole omaa tilausta tai avainta.",
    },
    M20: {
      name: "Saneluavain",
      lead: "Yhteinen saneluavain kaikille, joilla ei ole omaa.",
    },
    M21: {
      name: "Käyttöönotto",
      lead: "Mitä uusi käyttäjä käy läpi ensimmäisellä kirjautumisella, ja miltä se hänestä näyttää.",
    },
    M22: {
      name: "Käyttäjät ja pääsy",
      lead: "Ketkä saavat kirjautua, liittyneet käyttäjät ja jaetut linkit.",
    },
    M54: {
      name: "Kutsu",
      lead: "Avaa lomakkeen, jolla kutsut uuden henkilön palvelimelle.",
    },
    M55: {
      name: "Luo kutsulinkki",
      lead: "Luo kertakäyttöisen kutsulinkin, joka on voimassa 72 tuntia.",
      know: "Kopioi linkki ennen sulkemista. Sitä ei näytetä uudelleen.",
    },
    M56: {
      name: "Peru kutsu",
      lead: "Estää käyttämättömällä kutsulinkillä liittymisen.",
      know: "Jos kutsu on jo käytetty, poista henkilö sen sijaan.",
    },
    M95: {
      name: "Kirjaudu sisään",
      lead: "Pyytää Antigravityltä linkin, jolla voit kirjautua Googlessa.",
    },
    M96: {
      name: "Avaa Googlen kirjautuminen",
      lead: "Avaa Googlen uuteen välilehteen. Palaa tänne, kun olet saanut kertakäyttöisen koodin.",
    },
    M97: {
      name: "Vahvista koodi",
      lead: "Lähettää kertakäyttöisen koodin Antigravitylle, joka viimeistelee kirjautumisen.",
    },
    M98: {
      name: "Keskeytä",
      lead: "Pysäyttää Antigravityn kirjautumisyrityksen. Voit aloittaa uuden samasta kohdasta.",
    },
    M99: {
      name: "Kirjaudu ulos",
      lead: "Kirjaa Antigravityn ulos tältä palvelimelta. Käynnissä olevat Antigravity-keskustelut keskeytyvät.",
    },
    M100: {
      name: "Avaa Antigravityn kirjautumisasetukset",
      lead: "Siirtyy asetusten kohtaan, jossa voit kirjautua Antigravityyn.",
    },
    M101: {
      name: "Kertakäyttöinen koodi",
      lead: "Liitä Googlen näyttämä koodi, älä salasanaasi.",
    },
    M102: {
      name: "Tilauksen varoituskolmio",
      lead: "Tilaus käy vain keskusteluihin. Kolmio näyttää rajan avaamatta kytkentäikkunaa.",
      know: "Näet selityksen myös, kun siirryt sarkaimella tilauksen nimeen. Kytkentäikkuna kertoo ennen tallennusta, mihin tilaus käy.",
      try: "Näytä rajoitus",
    },
    M23: {
      name: "Levytila",
      lead: "Kotihakemistojen levy ja kunkin käyttäjän tilaraja.",
    },
    M24: {
      name: "Muokkaa Git-identiteettiä",
      lead: "Asettaa nimen ja sähköpostin, jotka tulevat agentin ja sinun commiteihisi.",
    },
    M83: {
      name: "Pyydä agenttia siivoamaan",
      lead: "Avaa valinnoistasi tehdyn pyynnön uuden keskustelun kirjoituskenttään.",
      know: "Voit muokata pyyntöä ennen lähettämistä. Mitään ei siivota vielä.",
      try: "Avaa pyyntö",
    },
    M84: {
      name: "Näytä tarkemmin",
      lead: "Näyttää ryhmän kansiot ja niiden koot.",
      know: "Välimuisteista ja käännöstiedostoista voit valita yksittäisiä kansioita. Muut ryhmät ovat vain katseltavissa.",
      try: "Näytä tai piilota kansiot",
    },
    M85: {
      name: "Oletusmallin seuraukset",
      lead: "Näet, mihin ajastuksiin oletusmalli voi vaikuttaa. Ajastuksen oma tai työtilan malli ohittaa tämän oletuksen.",
      know: "Oletus muuttuu vasta, kun vahvistat valinnan. Peru palaa nykyiseen malliin.",
    },
    M86: {
      name: "Tee oletukseksi",
      lead: "Tallentaa tämän mallin oletukseksi. Se käy vain keskusteluihin.",
      know: "Oletusta perivät ajastukset voivat keskeytyä seuraavalla ajokerralla. Käynnissä oleva työ jatkuu.",
    },
    M87: {
      name: "Avaa ajastus",
      lead: "Avaa tämän ajastuksen. Voit valita sille oman mallin vaihtamatta oletusta.",
      try: "Avaa ajastus",
    },
    M88: {
      name: "Vain keskusteluihin",
      lead: "Voit valita tämän tilauksen mallin omaan keskusteluusi, mutta et workeriin, avustajan kierrokseen tai ajastukseen.",
      know: "Malli ei myöskään tee taustalla kuvakkeita tai tilannekatsauksia.",
    },
    M25: {
      name: "Versio",
      lead: "Palvelimen Habitat-versio ja onko tämä välilehti ajan tasalla sen kanssa.",
      know: "Jos ei ole, sivun lataaminen uudelleen tuo uuden version.",
    },
    M26: {
      name: "Keskustelut",
      lead: "Raja sille, montako keskustelua saa työskennellä yhtä aikaa, kaikille ja henkilöittäin.",
    },
    M27: {
      name: "Asetukset",
      lead: "Palaa puhelimella asetusten luetteloon tai hakutuloksiin.",
    },
    M28: {
      name: "Omat asetukset",
      lead: "Palaa ylläpidosta omiin asetuksiisi.",
    },
    M29: {
      name: "Äänet",
      lead: "Huomioääni: soiko se, millä äänellä ja pituudella, milloin se on hiljaa, työtilojen omat äänet ja tämän laitteen mykistys ja voimakkuus. Usealla laitteella ääni soi vain siinä, jota käytit viimeksi.",
      know: "Kokeellinen. Ääni soi kerran, kun keskustelu siirtyy Sinun vuorosi -osioon. Laatan painallus soittaa äänen ja valitsee sen; kuuntelu soi myös, kun äänet ovat pois.",
    },
    M30: {
      name: "Vaaralliset toiminnot",
      lead: "Toiminnot, jotka avaavat agenttiisi reitin Habitatin ulkopuolelta ja jotka sallit itse.",
      know: "Oletuksena pois. Vain sinä voit sallia ne tässä; agentti ei voi. Käytöstä poisto tapahtuu heti kaikilla laitteillasi.",
    },
    RK01: {
      name: "Salli…",
      lead: "Avaa varoituksen, joka kertoo, mitä toiminto sallii ja kenelle.",
      know: "Toiminto tulee päälle vasta, kun vahvistat sen ikkunassa.",
    },
    RK02: {
      name: "Poista käytöstä",
      lead: "Poistaa toiminnon käytöstä heti kaikilla laitteillasi.",
      know: "Ei kysy vahvistusta. Voit sallia sen myöhemmin uudelleen varoituksen kautta.",
    },
    RK03: {
      name: "Salli",
      lead: "Sallii toiminnon tilillesi kaikilla laitteilla.",
      know: "Rivi näyttää sen jälkeen, milloin sallit sen. Voit poistaa sen käytöstä milloin tahansa.",
    },
    RK04: {
      name: "Peru",
      lead: "Sulkee varoituksen, ja toiminto pysyy pois.",
      try: "Sulje varoitus",
    },
    AS07: {
      name: "Äänten hiljaisuus",
      lead: "Näyttää kaikki syyt, joiden takia tämä laite on hiljaa.",
      know: "Jokaisella syyllä on oma korjauksensa. Yö seuraa laitteen paikallista kelloa, ei tummaa teemaa.",
    },
    AS08: {
      name: "Ota yöhiljaisuus pois",
      lead: "Poistaa yöhiljaisuuden kaikilta laitteiltasi, myös tulevilta öiltä.",
      know: "Voit palauttaa sen Hiljennä yöllä -valinnasta. Laitteen mykistys ei muutu.",
    },
    AS09: {
      name: "Muuta aikaa",
      lead: "Vie yön alkamis- ja päättymisajan valintaan.",
      try: "Näytä yön asetukset",
    },
    AS10: {
      name: "Laita äänet päälle",
      lead: "Palauttaa huomioäänet kaikille laitteillesi.",
      know: "Laitteen mykistys ja yöhiljaisuus pysyvät ennallaan. Voit sammuttaa äänet Äänet-valinnasta.",
    },
    AS11: {
      name: "Poista mykistys",
      lead: "Poistaa mykistyksen vain tältä laitteelta.",
      know: "Yöhiljaisuus ja kaikkien laitteiden Äänet-valinta eivät muutu. Voit mykistää laitteen uudelleen Äänet-riviltä.",
    },
    AS01: {
      name: "Äänet tällä laitteella",
      lead: "Hiljentää huomioäänen vain tässä selaimessa tai palauttaa sen.",
      know: "Rivin alla näkyy hiljaisuuden pääsyy; kaikki syyt korjauksineen ovat Asetusten Äänet-osiossa. Laitteen mykistys koskee vain tätä selainta; äänten ja yöhiljaisuuden valinnat koskevat kaikkia laitteitasi.",
    },
    AS12: {
      name: "Ääniasetukset",
      lead: "Avaa Asetusten Äänet-osion, jossa näkyvät kaikki hiljaisuuden syyt ja niiden korjaukset.",
    },
    AS02: {
      name: "Laite hiljaa",
      lead: "Merkki tilin kuvassa: tämä laite on mykistetty.",
      know: "Ääni palautuu tilivalikon Äänet-rivillä tai Asetuksissa.",
    },
    AS03: {
      name: "Työtilan asetukset",
      lead: "Työtilan kuvake, nimi ja ääni samassa nauhassa.",
      know: "Kokeellinen. Nauha on näiden ainoa muutospaikka, kun se näkyy.",
    },
    AS04: {
      name: "Kuvake",
      lead: "Avaa työtilan kuvakkeen valinnan: automaattinen, kirjaintunnus tai emoji.",
      know: "Alla lukee, mistä kuvake tulee. Valinta tallentuu työtilan asetustiedostoon heti.",
    },
    AS05: {
      name: "Nimi",
      lead: "Muuttaa työtilan näyttönimeä suoraan ruudussa.",
      know: "Enter tai muualle klikkaus tallentaa, Esc peruu. Kansio ei muutu, ja tyhjä nimi palauttaa kansion nimen.",
    },
    WM01: {
      name: "Työtilan malli",
      lead: "Valitse malli ja ajattelutaso työtilan uusiin keskusteluihin.",
      know: "Valinta on omasi. Jos työtilalla ei ole valintaa, käytössä on oma oletuksesi.",
    },
    WM02: {
      name: "Palaa omaan oletukseen",
      lead: "Poistaa työtilan mallivalinnan. Käynnissä olevat keskustelut eivät vaihda mallia.",
    },
    AS06: {
      name: "Työtilan ääni",
      lead: "Valitsee äänen, joka soi, kun tämän työtilan keskustelu valmistuu.",
      know: "Painallus valitsee ja soittaa, ▶ soittaa valitsematta. Sama kuin oletus seuraa Asetusten ääntä.",
    },
    M70: {
      name: "Atlassian",
      lead: "Yhdistä Jira ja Confluence omalla tililläsi.",
      know: "Valitse pyydettävät oikeudet. Yhteys näyttää myönnetyn luvan, joka voi olla pyyntöä laajempi.",
    },
    M71: {
      name: "Pyyntö ylläpitäjälle",
      lead: "Kopioi koko pyyntö ja toimita se ylläpitäjällesi.",
      know: "Habitat ei lähetä mitään. Odottaminen ei yksin tarkoita, että ylläpitäjä käsittelee pyyntöä.",
    },
    M73: {
      name: "Kirjautuminen Atlassianiin",
      lead: "Aloittaa kirjautumisen tai viimeistelee sen liittämälläsi paluuosoitteella.",
      know: "Tason vaihtaminen poistaa vanhan kirjautumisen ennen uuden luvan pyytämistä.",
    },
    M74: {
      name: "Pyydettävät oikeudet",
      lead: "Valitse luku tai luku ja muokkaus ennen kirjautumista.",
      know: "Valinta ei vielä muuta yhteyttä. Tarkista myönnetyt oikeudet kirjautumisen jälkeen.",
    },
    M75: {
      name: "Poista Atlassian-yhteys",
      lead: "Poistaa tämän yhteyden kirjautumisen agenttien käytöstä.",
      know: "Jira-tehtäviä ja Confluence-sivuja ei poisteta. Voit yhdistää tilin uudelleen.",
    },
    M76: {
      name: "Trello",
      lead: "Yhdistä Trellon taulut ja kortit omalla tililläsi.",
      know: "Jokainen yhteys on oma kirjautumisensa. Se näyttää myönnetyn luvan, joka voi olla pyyntöä laajempi.",
    },
    M77: {
      name: "Lisää toinen Trello-yhteys",
      lead: "Lisää uuden Trello-kirjautumisen esimerkiksi toista Workspacea varten.",
      know: "Aiemmat yhteydet säilyvät ennallaan.",
    },
    M78: {
      name: "Pyyntö ylläpitäjälle",
      lead: "Kopioi koko pyyntö ja toimita se ylläpitäjällesi.",
      know: "Habitat ei lähetä mitään. Vain ylläpitäjä voi rajata Trellon varmasti pelkkään lukuun.",
    },
    UA01: {
      name: "Henkilön rivi",
      lead: "Tunnus ja yksi tilarivi. Avaa paikalleen henkilön tiedot ja toiminnot: rooli, pääsyn palautus ja Poista….",
      know: "Käyttöönotossa saamatta jääneet oletusrepot näkyvät rivillä lukuna, ja nimet saa auki tiedoista.",
    },
    UA02: {
      name: "Poista…",
      lead: "Kysyy, poistetaanko vain pääsy vai henkilö kokonaan. Oletus on vain pääsy.",
      know: "Vain pääsy: henkilö ei voi kirjautua, Unix-tili lukitaan (SSH ja taustatyöt päättyvät, ellet jätä tiliä käyttöön), tiedostot jäävät ja pääsyn voi palauttaa. Henkilö kokonaan: palvelut ja linkit loppuvat ja kotihakemisto poistetaan, 14 päivän päästä tai heti, kun tunnus on kirjoitettu.",
    },
    MP01: {
      name: "Keskustelun ihmiset",
      lead: "Näyttää, ketkä ovat mukana keskustelussasi ja ketkä ovat paikalla. Avaa paneelin, jossa voit muuttaa heidän oikeuksiaan.",
      know: "Agentti, malli, kiintiö ja yhteydet ovat sinun. Osallistujan viesteihin agentti vastaa ilman työkaluja, kunnes päästät sen jatkamaan.",
    },
    MP02: {
      name: "Kutsu",
      lead: "Kutsu keskusteluun joku, joka on kirjautunut tälle palvelimelle.",
      know: "Kutsuttu näkee keskustelun vasta liityttyään. Valitsimessa näkyvät kaikki palvelimelle kirjautuneet.",
    },
    MP03: {
      name: "Anna täydet oikeudet",
      lead: "Hänen viesteihinsä agentti vastaa samoilla työkaluilla kuin sinun viesteihisi.",
      know: "Agentti toimii silloin sinun käyttäjänäsi: tiedostosi, GitHub, yhdistetyt palvelut ja omat koneesi. Vahvistus luettelee, mitä lainaat.",
    },
    MP04: {
      name: "Ota oikeudet pois",
      lead: "Palauttaa hänet heti osallistujaksi. Käynnissä oleva ajo jatkuu vain tekstinä.",
      know: "Prosesseja ei pysäytetä itsestään. Kortti näyttää ne pysäytettäviksi.",
    },
    MP05: {
      name: "Poista keskustelusta",
      lead: "Hän ei enää näe keskustelua eikä voi kirjoittaa siihen.",
      know: "Odottava pyyntö jää sinulle päätettäväksi. Voit kutsua hänet uudelleen.",
    },
    MP06: {
      name: "Pysähtynyt pyyntö",
      lead: "Agentti vastasi osallistujalle vain tekstillä. Päätä, saako se jatkaa sinun työkaluillasi.",
      know: "Salli kaikki päästää agentin jatkamaan, Hyväksy yksitellen kysyy jokaisesta työkalukutsusta ja Älä salli jättää pyynnön tekemättä.",
    },
    MP07: {
      name: "Työkalukutsun hyväksyntä",
      lead: "Näyttää kutsun kokonaan ennen kuin se ajetaan.",
      know: "Salli ajaa tämän kutsun, Älä salli estää sen ja Salli kaikki päästää loput tämän ajon kutsut kysymättä.",
    },
    MP08: {
      name: "Oikeudet otettu pois",
      lead: "Näyttää käynnissä olevan ajon ja prosessit sen jälkeen, kun otit oikeudet pois tai poistit osallistujan.",
      know: "Mitään ei pysäytetä itsestään. Pysäytä vain se, minkä tunnistat hänen pyynnökseen.",
    },
    MP09: {
      name: "Jaettu kanssasi",
      lead: "Keskustelut, joihin tämän palvelimen muut käyttäjät ovat kutsuneet sinut.",
      know: "Kutsusta näet vain kutsujan ja keskustelun nimen, kunnes liityt.",
    },
    MP10: {
      name: "Vuoron tila",
      lead: "Kertoo, vastaako agentti sinulle vain tekstillä vai saako se käyttää työkaluja, ja mitkä pyyntösi odottavat omistajaa.",
      know: "Tilan päättää omistajan palvelin. Odottavat viestisi voit perua ennen kuin agentti saa ne.",
    },
    MP11: {
      name: "Liity",
      lead: "Liityt keskusteluun ja näet sen kokonaan.",
      know: "Agentti on kutsujan: hänen mallinsa, kiintiönsä ja yhteytensä.",
    },
    MP12: {
      name: "Pysäytä vuoro",
      lead: "Pysäyttää agentin käynnissä olevan vuoron, kenen tahansa aloittaman.",
    },
    TS02: {
      name: "Teams",
      lead: "Hallitse agentin Teams-viestien allekirjoitusta Microsoft-tileittäin.",
    },
    TS01: {
      name: "Agentin allekirjoitus",
      lead: "Valitse, lisääkö Habitat allekirjoituksen tämän tilin Teams-viesteihin. Voit kirjoittaa omat sanasi.",
      know: "Sanat säilyvät, vaikka otat allekirjoituksen pois käytöstä.",
    },
    FP01: {
      name: "Kansio palvelimella",
      lead: "Näet Microsoft-tilin kiinnitetyn kansion ja sen tilan.",
      know: "Lisää kansio tai avaa lopetusvalinta. Kokeilun piilottaminen ei lopeta synkronointia.",
    },
    FP02: {
      name: "Kansion valinta",
      lead: "Selaa kirjastoja ja kansioita tai tarkista paljonko valittu kansio vie tilaa.",
      know: "Valinnan selaaminen ei aloita kopiointia.",
    },
    FP03: {
      name: "Vahvista kansion toiminto",
      lead: "Painike vahvistaa ikkunassa näkyvän toiminnon: kopioinnin aloituksen tai jatkamisen, synkronoinnin lopetuksen tai arkistoinnin.",
      know: "Pilvessä olevia tiedostoja ei poisteta eikä korvata.",
    },
    FP04: {
      name: "Jatka kopiointia…",
      lead: "Avaa kesken jääneen kopioinnin jatkamisvalinnan.",
      know: "Valmiit tiedostot tarkistetaan, eikä niitä tarvitse ladata uudelleen.",
    },
    FP05: {
      name: "Tarkista pilvestä…",
      lead: "Avaa epävarman lähetyksen tarkistus.",
      know: "Tarkistus vertaa pilvitiedostoa lähetettyyn versioon. Se ei lähetä tiedostoa uudelleen.",
    },
    FP06: {
      name: "Arkistot…",
      lead: "Näe tämän yhteyden arkistoidut kansiot palvelimella.",
      know: "Näet polut myös silloin, kun arkistoinnin kuittaus ei tullut perille.",
    },
    FP07: {
      name: "Ota muokkaukset talteen…",
      lead: "Näyttää erillisten tiedostojen polut ja ohjeen niiden siirtämiseen talteen.",
      know: "Ohjeen avaaminen ei siirrä tiedostoja.",
    },
    FP08: {
      name: "Tarkista pilvestä",
      lead: "Tarkista, löytyykö lähetetty versio pilvestä.",
      know: "Jos sisältöä ei voida vahvistaa, lähetyksen tulos jää epävarmaksi.",
    },
    FP09: {
      name: "Kirjaudu uudelleen",
      lead: "Uusi tämän Microsoft-tilin kirjautuminen.",
      know: "Jos kansio ei vieläkään avaudu, tarkista tilin oikeudet kansioon Microsoftissa.",
    },
    FP10: {
      name: "Avaa Tallennustila",
      lead: "Katso, paljonko palvelimella on tilaa ja mikä sitä vie.",
      know: "Avaaminen ei poista tiedostoja. Voit palata kansion valintaan tai jatkaa kesken jäänyttä kopiointia.",
    },
    M80: {
      name: "Kirjautuminen Trelloon",
      lead: "Aloittaa kirjautumisen tai viimeistelee sen liittämälläsi paluuosoitteella.",
      know: "Trello kysyy kirjautuessa, mihin Workspaceen yhteys pääsee.",
    },
    M81: {
      name: "Pyydettävät oikeudet",
      lead: "Valitse luku tai luku ja muokkaus ennen kirjautumista.",
      know: "Trello voi myöntää pyydettyä enemmän. Tarkista myönnetty lupa kirjautumisen jälkeen.",
    },
    M82: {
      name: "Poista Trello-yhteys",
      lead: "Poistaa tämän yhteyden kirjautumisen agenttien käytöstä.",
      know: "Tauluja ja kortteja ei poisteta. Muut Trello-yhteydet säilyvät.",
    },
    M89: {
      name: "Käyttö",
      lead: "Katso tekoälytilaustesi käyttö ja palvelimen avainten käyttö omissa keskusteluissasi.",
      try: "Avaa Käyttö",
    },
    IP01: {
      name: "IPRally",
      lead: "Yhdistä IPRally-patenttihaku agenttien käyttöön omalla IPRally-tililläsi.",
      know: "Agentti hakee ja lukee, mutta ei muuta mitään IPRallyssa. Tulokset ovat tutkimusaineistoa, eivät oikeudellinen arvio.",
    },
    IP02: {
      name: "Pyyntö IPRally-ylläpitäjälle",
      lead: "Katso tai kopioi pyyntö ja toimita se yrityksesi IPRally-ylläpitäjälle.",
      know: "MCP-käyttö vaatii lisenssin ja ylläpitäjän myöntämän oikeuden. Habitat ei lähetä mitään.",
    },
    IP03: {
      name: "Kirjautuminen IPRallyyn",
      lead: "Aloittaa kirjautumisen tai viimeistelee sen liittämälläsi paluuosoitteella.",
      know: "Kirjaudut omalla IPRally-tililläsi. Kirjautuminen on vain sinun, eikä muut palvelimen käyttäjät näe sitä.",
    },
    IP04: {
      name: "Poista IPRally-yhteys",
      lead: "Poistaa IPRally-kirjautumisen agenttien käytöstä.",
      know: "IPRallyyn tallennettuja töitäsi ei poisteta. Voit yhdistää tilin uudelleen.",
    },
    IP06: {
      name: "Ongelmia kirjautumisessa?",
      lead: "Valitse tilannettasi vastaava ohje. Ohjeen avaaminen ei aloita uutta kirjautumista.",
    },
    IP07: {
      name: "Aloita alusta tai yritä uudelleen",
      lead: "Aloittaa uuden IPRally-kirjautumisen. Aiemman sivun osoite ei käy uuteen kirjautumiseen.",
    },
    IM01: {
      name: "Lähetysasetukset",
      lead: "Avaa tilin lähetyspalvelimen ja lähetykseen käytetyn tunnuksen asetukset.",
      know: "Postin lukemiseen käytetty tunnus ja salasana eivät muutu.",
    },
    IM03: {
      name: "Tallenna",
      lead: "Tarkistaa kirjautumisen lähetyspalvelimeen ja tallentaa toimivat asetukset.",
      know: "Tarkistus ei lähetä viestiä.",
    },
    IM02: {
      name: "Eri tunnus lähettämiseen",
      lead: "Avaa lähetyspalvelimen käyttäjätunnuksen ja salasanan kentät.",
      know: "Valitse tämä, jos lähetyspalvelin käyttää eri tunnusta tai salasanaa.",
    },
    IP05: {
      name: "Kirjautumisen voimassaolo",
      lead: "Kertoo, mihin asti pääsy on voimassa ja uusiutuuko se itsestään.",
      know: "Uusiutuva pääsy uusitaan, kun agentti seuraavaksi käyttää yhteyttä. Jos palvelu ei enää hyväksy sitä, kortti pyytää kirjautumaan uudelleen.",
    },
    SL01: {
      name: "Slack",
      lead: "Anna agentin lukea valitsemasi Slack-työtilan kanavia ja viestejä.",
      know: "Agentti näkee sen, minkä antamasi lukuoikeudet sallivat, myös yksityisviestejä. Se ei voi lähettää viestejä.",
    },
    SL02: {
      name: "Tarkista tunniste",
      lead: "Näet, mihin Slack-työtilaan ja käyttäjään tunniste kuuluu.",
      know: "Tarkistus ei vielä yhdistä työtilaa. Muita kuin sallittuja lukuoikeuksia sisältävä tunniste ei käy.",
    },
    SL03: {
      name: "Yhdistä työtila",
      lead: "Yhdistää tarkistetun Slack-työtilan lukemista varten.",
      know: "Käytä Slackin työkaluja uudessa keskustelussa.",
    },
    SL04: {
      name: "Katkaise yhteys",
      lead: "Estää agenttia lukemasta tätä työtilaa Habitatissa.",
      know: "Jos haluat mitätöidä tunnisteen, tee se erikseen Slackissa.",
    },
    PM01: {
      name: "Suojattu Microsoft-yhteys",
      lead: "Microsoft-tili, jonka kirjautumista agentti ei näe. Se saa vain ne toiminnot, jotka olet sallinut.",
      know: "Rajaus koskee kaikkia käyttäjätunnuksellasi toimivia ohjelmia: keskusteluja, työntekijöitä ja komentotulkkia.",
    },
    PM02: {
      name: "Yhdistäminen",
      lead: "Avaa ikkunan, josta jatkat Microsoftin kirjautumissivulle. Aluksi agentti ei saa tehdä mitään.",
    },
    PM03: {
      name: "Kirjautuminen Microsoftiin",
      lead: "Vie sinut Microsoftin omalle sivulle ja tuo sieltä takaisin tähän.",
      know: "Saman tilin uusi kirjautuminen säilyttää valintasi.",
    },
    PM04: {
      name: "Palvelun tila",
      lead: "Oikomerkki: sallittu. Vinoviiva: estetty. Lukko: Microsoft ei myönnä. Kolmio: ei käytössä. Painallus näyttää, mitä agentti palvelussa saa.",
    },
    PM05: {
      name: "Agentin käyttö",
      lead: "Kertoo, montako toimintoa on sallittu. Painallus avaa valinnat.",
    },
    PM06: {
      name: "Salli tai estä",
      lead: "Muutos tulee voimaan heti. Kun estät toiminnon, myös kesken olevat kutsut keskeytyvät.",
      know: "Microsoftin jo vastaanottamaa pyyntöä ei voi perua, ja keskusteluun jo haetut tiedot jäävät siihen.",
    },
    PM07: {
      name: "Katkaise yhteys",
      lead: "Avaa vahvistuksen yhteyden katkaisemiselle.",
    },
    PM08: {
      name: "Vahvista katkaisu",
      lead: "Poistaa kirjautumisen ja valinnat tältä palvelimelta. Tiedostoihisi se ei koske.",
      know: "Sovellus voi yhä näkyä Microsoft-tilisi sovelluksissa. Voit poistaa sen sieltä.",
    },
    PM09: {
      name: "Tarkista tila",
      lead: "Lukee yhteyden tilan uudelleen.",
    },
    PM10: {
      name: "Microsoft-yhteyden ikkuna",
      lead: "Yhdistäminen, agentin valinnat tai yhteyden katkaisu. Sulkeminen ei peru jo tehtyjä valintoja.",
    },
    PM11: {
      name: "Asetukset estetystä kutsusta",
      lead: "Vie yhteyden asetuksiin, joissa voit muuttaa valintaa tai kirjautua uudelleen.",
    },
    MG01: {
      name: "Viestisovellus",
      lead: "Signal tai WhatsApp linkitettynä laitteena: agentti voi lukea valitsemiasi keskusteluja ja lähettää niihin viestejä nimissäsi.",
      know: "Yhteys on epävirallinen. Tila kertoo, onko yhteys käytössä, kesken, tilapäisesti poissa vai ylläpitäjän korjattavana.",
    },
    MG02: {
      name: "Yhdistäminen QR-koodilla",
      lead: "Näyttää koodin, jonka luet puhelimen Linkitetyt laitteet -kohdassa. Uusi koodi mitätöi edellisen.",
      know: "Koodi näkyy vain tälle kirjautumiselle. Uloskirjautuminen peruu kesken olevan yhdistämisen; jos laite ehti linkittyä, se näkyy täällä ja sen voi katkaista.",
    },
    MG03: {
      name: "Koodin voimassaolo",
      lead: "Koodi on voimassa lyhyen ajan. Kun aika loppuu, pyydä uusi koodi.",
    },
    MG04: {
      name: "Valitut keskustelut",
      lead: "Agentti näkee vain valitsemasi suorat keskustelut. Aluksi mitään ei ole valittu.",
      know: "Ryhmiä ei voi valita. Valinta koskee kaikkia käyttäjätunnuksellasi toimivia ohjelmia.",
    },
    MG05: {
      name: "Tallenna valinnat",
      lead: "Ottaa valinnat käyttöön. Jos ne muuttuivat toisessa välilehdessä, mitään ei muuteta ja näet ajantasaisen luettelon.",
    },
    MG06: {
      name: "Katkaise yhteys",
      lead: "Avaa vahvistuksen yhteyden katkaisemiselle. Toimii myös, kun tilaa ei saada luettua.",
    },
    MG07: {
      name: "Vahvista katkaisu",
      lead: "Poistaa laitteen tiedot ja valinnat tältä palvelimelta ja estää uudet luku- ja lähetyspyynnöt.",
      know: "Poista Open Habitat myös puhelimen linkitetyistä laitteista.",
    },
    MG08: {
      name: "Lue tila uudelleen",
      lead: "Yrittää lukea yhteyden tilan uudelleen.",
    },
    MG09: {
      name: "Viestisovelluksen ikkuna",
      lead: "Yhdistäminen, keskustelujen valinta tai yhteyden katkaisu. Peruuta sulkee ikkunan ja peruu kesken olevan koodin.",
    },
    MG10: {
      name: "Hae keskusteluja",
      lead: "Rajaa listaa. Signalissa voit hakea nimellä, Signal-nimellä tai vähintään kolmella numerolla.",
      know: "Haku ei poista valintoja, vaikka ne eivät näkyisi tuloksissa.",
    },
    MG11: {
      name: "Havaittu viestiaika",
      lead: "Rajaa listan keskusteluihin, joissa on nähty viesti viimeisten 7 tai 30 päivän aikana.",
      know: "Jos aikaa ei ole havaittu, keskustelu voi silti olla aktiivinen. Näet nämä kohdasta Ei havaittua aikaa.",
    },
    MG12: {
      name: "Valitse kaikki osumat",
      lead: "Valitsee tämän rajauksen keskustelut. Aiemmat valinnat pysyvät, eikä uusia osumia lisätä itsestään.",
      know: "Voit poistaa yksittäisiä valintoja ennen tallentamista.",
    },
    MG13: {
      name: "Kumoa",
      lead: "Peruu viimeksi kerralla tehdyt valinnat. Muut valinnat pysyvät.",
    },
    MG14: {
      name: "Poista keskustelun valinta",
      lead: "× poistaa tämän keskustelun valinnan. Muutos tulee voimaan vasta, kun tallennat.",
      know: "Samannimisen keskustelun erottaa numeron lopusta, jos numero on tiedossa.",
    },
    MG15: {
      name: "Tallennetut keskustelut",
      lead: "Näyttää tallennetut valinnat. Samannimisen keskustelun erottaa numeron lopusta, jos numero on tiedossa.",
    },
    MS01: {
      name: "Organisaatiot",
      lead: "Näyttää organisaatiot, joiden ihmiset voivat yhdistää Microsoft 365:n tällä palvelimella.",
      know: "Luku kertoo, montako niitä on. Ikkunassa lisäät organisaation, haet sen hyväksyntäviestin tai poistat sen.",
    },
    MS02: {
      name: "Tasot",
      lead: "Näyttää Microsoft 365:n tasot ja niiden sovellukset.",
      know: "Luku kertoo, montako neljästä tasosta on asetettu. Jos jokin puuttuu, painike pyytää huomiota ja ikkunassa asetat puuttuvat.",
    },
    MS03: {
      name: "Hyväksyntä",
      lead: "Näyttää viestin ja linkit, joilla organisaation pääkäyttäjä hyväksyy sovellukset.",
      know: "Palvelin ei näe, onko organisaatio jo hyväksynyt. Ensimmäinen kirjautuminen kertoo sen.",
    },
    MS04: {
      name: "Poista organisaatio",
      lead: "Kysyy, poistetaanko organisaatio listalta.",
      know: "Mitään ei vielä poisteta: vahvistus kertoo, mitä poisto tekee.",
    },
    MS05: {
      name: "Poista",
      lead: "Pysäyttää organisaation Microsoft-yhteydet tällä palvelimella.",
      know: "Microsoftissa ei peruta mitään, ja tiedostot jäävät. Jos lisäät organisaation takaisin, yhteydet jatkuvat ilman kirjautumista.",
    },
    MS06: {
      name: "Lisää organisaatio",
      lead: "Lisää organisaation nimen ja tenant ID:n listalle.",
      know: "Nimi näkyy kaikille palvelimen käyttäjille. Tallennuksen jälkeen saat viestin organisaation pääkäyttäjälle.",
    },
    MS07: {
      name: "Lisää",
      lead: "Tallentaa organisaation listalle.",
      know: "Sen ihmiset voivat yhdistää, kun organisaation pääkäyttäjä on hyväksynyt sovellukset.",
    },
    MS08: {
      name: "Yhdistä organisaatio",
      lead: "Yhdistää Microsoft 365:n tämän organisaation tietoihin.",
      know: "Vieraana kirjaudut omalla työtililläsi. Jokainen organisaatio on oma yhteytensä ja korttinsa.",
    },
    MS09: {
      name: "Organisaatio",
      lead: "Valitse, minkä organisaation tiedot yhteys tuo agenteille.",
      know: "Samalla osoitteella voi yhdistää usean organisaation tiedot, kunkin omana korttinaan.",
    },
    MS10: {
      name: "Teams-viestit",
      lead: "Valitse, pyytävätkö hyväksyntälinkit myös Teams-keskustelujen ja -kanavien lukuoikeuden.",
      know: "Ilman sitä posti ja tiedostot toimivat, ja ihmisten korteilla Teams näkyy hyväksymättömänä.",
    },
    MS11: {
      name: "Tallennettu",
      lead: "Näyttää tallennetut tasot ja sen, ovatko ne omia vai jaettuja.",
      know: "Habitat ei näe Entran hyväksyntöjä eikä kokeile kirjautumista. Kesken jäänyt ohje jatkuu Tasot-painikkeesta.",
    },
    MS12: {
      name: "Kun tallennat",
      lead: "Kertoo, minkä sovelluksen ja organisaatiotiedon Habitat tallentaa tai on jo tallentanut.",
      know: "Tallennus ei muuta Entran asetuksia eikä anna pääkäyttäjän hyväksyntää.",
    },
    MS13: {
      name: "Kopioi hakemistotunnus",
      lead: "Kopioi hakemistotunnuksen Entran sallittujen hakemistojen listaa varten.",
      know: "Kopiointi ei muuta Habitatin eikä Entran listaa.",
      try: "Kopioi hakemistotunnus",
    },
    MS14: {
      name: "Kalenterin luku",
      lead: "Sallii oman kalenterisi lukemisen, myös yksityiset tapahtumat. Agentti ei voi muuttaa tapahtumia.",
      grey: "Lukko tarkoittaa, ettei organisaatiosi ole antanut lupaa kalenterin lukemiseen.",
    },
    MS15: {
      name: "Viesti pääkäyttäjälle",
      lead: "Näyttää valmiin pyynnön Microsoftin pääkäyttäjälle.",
      know: "Viesti kopioidaan sellaisenaan. Habitat ei lähetä sitä itse.",
    },
    MS16: {
      name: "Anna agentin hoitaa",
      lead: "Avaa keskustelun, jossa agentti hoitaa hyväksynnän.",
      know: "Peruu käynnissä olevan kirjautumisen ensin, koska se estäisi agentin kirjautumisen. Näkyy vain, kun agentti on käytettävissä.",
      try: "Anna agentin hoitaa",
    },
    MS17: {
      name: "Näytä viesti",
      lead: "Näyttää valmiin viestin ja linkin pääkäyttäjälle.",
      know: "Voit kopioida viestin tai pelkän linkin.",
    },
    MS18: {
      name: "Avaa hyväksyntäsivu",
      lead: "Avaa Microsoftin hyväksyntäsivun uuteen välilehteen.",
    },
    MS19: {
      name: "Takaisin koodiin tai alusta",
      lead: "Palauttaa kirjautumisikkunaan.",
    },
    MS20: {
      name: "Sulje kirjautumisikkuna",
      lead: "Sulkee ikkunan ja peruu keskeneräisen kirjautumisen.",
    },
    MS21: {
      name: "Avaa keskustelu",
      lead: "Avaa luodun keskustelun, johon tehtävää ei voitu vahvistaa lähetetyksi.",
    },
    N01: {
      name: "Työtilan lähde",
      lead: "Valitse, kloonataanko työtila valmiista reposta vai luodaanko uusi tyhjä hakemisto.",
    },
    N02: {
      name: "Hae repoa",
      lead: "Rajaa listaa nimellä. Kirjoita omistaja/repo, niin muukin repo haetaan.",
    },
    N03: {
      name: "Päivitetty",
      lead: "Näyttää vain repot, joihin on tullut muutoksia valitulla aikavälillä.",
    },
    N04: {
      name: "Repo",
      lead: "Valitsee repon ja näyttää sen tiedot. Mitään ei vielä kloonata.",
      know: "Rivillä ovat viimeisin muutos ja koko; lukko tarkoittaa yksityistä repoa.",
    },
    N05: {
      name: "Omistaja",
      lead: "Repot ryhmiteltyinä omistajan mukaan: omat, ryhmiesi ja yhteistyörepot.",
    },
    N06: {
      name: "Näytä kaikki",
      lead: "Näyttää ryhmän kaikki repot; Näytä vähemmän lyhentää listan taas.",
    },
    N07: {
      name: "Repon tiedot",
      lead: "Valitun repon tiedot ennen kloonausta: koko, oletushaara ja minne se tulee.",
      know: "Jos repo on jo työtilana, tästä pääset avaamaan sen.",
    },
    N08: {
      name: "Kloonaus",
      lead: "Valitse koko historia tai kevyt klooni, joka hakee vanhat tiedostoversiot vasta tarvittaessa.",
      know: "Kevyt klooni on nopeampi ja pienempi, mutta osa historian katselusta vaatii yhteyden.",
    },
    N09: {
      name: "Kloonaa työtilaksi",
      lead: "Aloittaa kloonauksen. Valmis repo näkyy työtilana.",
      know: "GitHub-repo kloonataan yhdistetyllä GitHub-tilillä. Kloonaus jatkuu, vaikka poistut sivulta.",
    },
    N10: {
      name: "Kloonaukset",
      lead: "Käynnissä, jonossa ja äskettäin päättyneet kloonaukset.",
      know: "Kloonaus jatkuu, vaikka poistut sivulta; valmistuttuaan työtila ilmestyy työtiloihin.",
    },
    N11: {
      name: "Keskeytä tai poista",
      lead: "Keskeyttää kloonauksen, poistaa sen jonosta tai poistaa keskeneräisen hakemiston.",
      know: "Habitat poistaa keskeneräisen hakemiston, kun se onnistuu turvallisesti; ilmoitus kertoo, jäikö jotain levylle.",
    },
    N12: {
      name: "Nimi",
      lead: "Uuden työtilan kansion nimi: pienet kirjaimet, numerot sekä . _ -.",
    },
    N14: {
      name: "Keskeytä",
      lead: "Kysyy ensin, keskeytetäänkö kloonaus, ja kertoo, mitä siitä poistetaan.",
    },
    N15: {
      name: "Yritä uudelleen",
      lead: "Aloittaa kloonauksen uudelleen, kun se epäonnistui tai ei alkanut.",
      know: "Keskeytyneessä kloonauksessa sama painike on Aloita alusta.",
    },
    NP01: {
      name: "Muistilappu agentille",
      lead: "Keskustele siitä, miten haluat agentin työskentelevän. Voit myös palata myöhemmin.",
      know: "Agentti näyttää ehdotuksensa ja odottaa hyväksyntääsi ennen lapun kirjoittamista.",
    },
    NP02: {
      name: "Aloita keskustelu",
      lead: "Lähettää agentille pyynnön keskustella toiveistasi sekä mahdollisen ylläpitäjän ohjeen.",
      know: "Käyttää omaa työtilaasi tai luo paikallisen työtilan. Ei tarvitse GitHubia.",
    },
    N16: {
      name: "Agentti",
      lead: "Valitse, käytätkö uudessa keskustelussa Pi:tä vai Antigravityä.",
      know: "Valinta koskee vain tätä uutta keskustelua. Pi säilyy oletuksena.",
    },
    N17: {
      name: "Aloita Antigravityllä",
      lead: "Avaa uuden henkilökohtaisen Antigravity-keskustelun tässä työtilassa.",
      know: "Viestit eivät lähde ennen kuin lähetät ne itse. Kirjaudu tarvittaessa Antigravityn omalla työkalulla.",
    },
    N18: {
      name: "Malli ja ajattelun taso",
      lead: "Valitse, miten Antigravity vastaa seuraavaan viestiin.",
      know: "Tarjolla ovat tämän keskustelun vaihtoehdot. Voit vaihtaa niitä vuorojen välissä.",
    },
    N19: {
      name: "Avaa historia uudelleen",
      lead: "Lukee keskustelun uudelleen Antigravitystä.",
      know: "Ei lähetä viestejä eikä käynnistä keskeytynyttä vuoroa uudelleen.",
    },
    N20: {
      name: "Yhdistä GitHub",
      lead: "Avaa asetukset, joissa voit yhdistää GitHubin ja palata sitten kloonaamaan repon.",
    },
    N13: {
      name: "Luo työtila",
      lead: "Luo tyhjän kansion, alustaa sen Git-repoksi ja lisää sen työtiloihin.",
      grey: "Harmaa, kun nimi puuttuu tai työtiloja ei voi juuri nyt luoda.",
    },
    QM01: {
      name: "Mallit",
      lead: "Muokkaa omaa mallilistaasi ja näet kaikki mallit rinnalla.",
      know: "Näet muutokset heti ja voit jatkaa muokkaamista tallennuksen aikana. Jos jokin muutos jää tallentamatta, saat siitä ilmoituksen.",
    },
    QM02: {
      name: "Oma lista",
      lead: "Valitse mallisi ja ajattelutasonsa yhdellä painalluksella.",
      know: "Oma lista säilyy valitsemassasi järjestyksessä. Kaikki mallit löytyvät sen lopusta.",
    },
    QM03: {
      name: "Nopeus ja kulutus",
      lead: "Näyttää mallin nopeuden ja kulutuksen saman palvelun muihin malleihin verrattuna.",
      know: "Kulutus on tilauksen kiintiötä, Hinta avaimella laskutettavaa käyttöä. Palkit ovat suhteellisia saman palvelun sisällä.",
    },
    QM04: {
      name: "Ajattelutaso",
      lead: "Valitsee, kuinka paljon malli miettii ennen vastausta.",
      know: "Suurempi taso on perusteellisempi mutta hitaampi ja kalliimpi. Mallit-sivulla asetat mallin oletustason. Mallivalitsimessa taso kuuluu siihen, mitä olet valitsemassa.",
    },
    QM05: {
      name: "Yritä uudelleen",
      lead: "Yrittää tallentaa mallilistassa vielä odottavat muutokset.",
      try: "Yritä tallentaa mallilista uudelleen",
    },
    QM06: {
      name: "Hylkää odottavat muutokset",
      lead: "Jättää odottavat muutokset lähettämättä ja näyttää tallennetun listan.",
      know: "Ei kumoa muutoksia, jotka ovat jo tallentuneet.",
      try: "Hylkää odottavat muutokset",
    },
    QM07: {
      name: "Oletusmallin päivitys",
      lead: "Kertoo uudesta oletusmallista tai tarjoaa uudempaa versiota nykyisestä mallistasi.",
      know: "Habitat päivittää vain itse asettamansa oletuksen. Käynnissä olevien keskustelujen, työtilojen ja ajastusten omat mallivalinnat säilyvät.",
    },
    QM08: {
      name: "Vaihda oletusmalli",
      lead: "Valitsee uudemman mallin uusien keskustelujen oletukseksi.",
      try: "Vaihda oletusmalli",
    },
    QM09: {
      name: "Palauta aiempi malli",
      lead: "Palauttaa aiemman oletusmallin uutena omana valintanasi. Habitat ei enää päivitä sitä automaattisesti.",
      try: "Palauta aiempi malli",
    },
    QM10: {
      name: "Sulje ilmoitus",
      lead: "Sulkee ilmoituksen muuttamatta oletusmallia. Jos suljet tarjouksen, samaa versiota ei tarjota uudelleen.",
      try: "Sulje ilmoitus",
    },
  },
  states: {
    notStarted: {
      name: "Ei vielä alkanut",
      lead: "Keskustelu alkaa, kun lähetät ensimmäisen viestin.",
      know: "Ennen sitä mitään ei tallennu: jos suljet sivun, tyhjää keskustelua ei jää listoille.",
      can: {
        V01: "Kirjoita, mitä haluat agentin tekevän",
        A02: "Tai valitse tavoite, niin pyyntö kirjoitetaan valmiiksi",
        A05: "Vaihda malli tälle keskustelulle",
      },
    },
    working: {
      name: "Työskentelee",
      lead: "Agentti tekee pyytämääsi: se ajaa komentoja ja lukee tiedostoja tässä työtilassa.",
      know: "Työ jatkuu palvelimella, vaikka suljet selaimen; sivupalkin pallo kertoo, kun se on valmis.",
      can: {
        V01: "Kirjoita jo seuraava viesti: se menee ohjauksena tai työn jälkeen",
        K18: "Katso, mitä agentti tekee juuri nyt",
        V07: "Pysäytä, jos työ on menossa väärään suuntaan",
      },
    },
    yourTurn: {
      name: "Odottaa sinua",
      lead: "Agentti on vastannut, ja vuoro on sinun.",
      know: "Keskustelu odottaa niin kauan kuin haluat. Jos et palaa siihen, se siirtyy sivupalkissa Hiljaisiin.",
      can: {
        K04: "Avaa agentin työ, niin näet, mitä se teki",
        V01: "Vastaa tai pyydä seuraava asia",
        Y04: "Katso, mitä työtilassa muuttui",
      },
    },
    stopped: {
      name: "Pysäytit vuoron",
      lead: "Agentti lopetti kesken eikä kirjoittanut vastausta.",
      know: "Se, minkä agentti ehti tehdä, jäi työtilaan. Agentti muistaa tähänastisen, joten voit jatkaa siitä.",
      can: { K04: "Katso, mihin agentti jäi", V01: "Kerro, miten jatketaan" },
    },
    failed: {
      name: "Vuoro epäonnistui",
      lead: "Agentti ei saanut vastausta valmiiksi, ja vuoro päättyi virheeseen.",
      know: "Viestisi on tallessa. Usein riittää, että lähetät sen hetken päästä uudelleen.",
      can: {
        V01: "Lähetä uudelleen tai kirjoita jatko",
        Y06: "Vaihda malli, jos sama virhe toistuu",
      },
    },
    background: {
      name: "Odottaa sinua, työ jatkuu taustalla",
      lead: "Agentti on vastannut, mutta sen käynnistämä worker tekee vielä omaa osaansa.",
      know: "Voit jatkaa keskustelua sillä aikaa; workerin valmistuminen näkyy viestikentän yllä.",
      can: {
        V11: "Katso, mitä worker tekee",
        V01: "Jatka keskustelua sillä aikaa",
      },
    },
  },
};

export const explainModeText = catalog(
  fi,
  {
    bar: {
      title: "Explain mode",
      hint: "Point at any part; a click works as always.",
      hintTouch: "Tap any part to see what it does.",
      now: "Now",
      showState: "Show the state",
      stop: "Stop",
      report: "Report a mistake",
      reportDescription:
        "Point at a part and press F to report a mistake in its explanation. A click opens general feedback about Habitat.",
    },
    card: {
      clickHint: (action: string) => `A click: ${action}.`,
      clickOpens: "A click opens it; the explain mode stays on.",
      tapAgain: "Tap again to do it.",
      open: "Open",
      close: "Close the card",
      waits:
        "In explain mode this waits, so nothing happens by accident. Stop the mode and the button works.",
      waited:
        "In explain mode this does nothing. Stop the mode (Esc) and the button works.",
      onlyHover:
        "Shows only while the pointer is on the row. A touch screen always shows it.",
      now: "Right now",
      can: "You can now",
      pinned: "Pinned",
    },
    feedback: {
      report: "Report a mistake",
      reportSub: "The explanation is wrong or incomplete",
      reportKey: "F: report a mistake in this explanation.",
      dest: "Public GitHub issue · needs a GitHub account",
      label: "What should be fixed in the explanation",
      placeholder: "What is wrong, or what is missing?",
      needText: "Write first what should be fixed.",
      tooLong: (max: string) => `At most ${max} characters.`,
      send: "Open in GitHub",
      newTab: "(opens in a new tab)",
      cancel: "Cancel",
      facts:
        "Opens in a new tab as a ready issue. It is sent when you press Submit in GitHub, and it is public. Nothing stays on this server.",
      what: "Show what is sent",
      whatLead:
        "Opens in GitHub. It holds only your text, the card's name and id, the Open Habitat version and the language:",
      finishFirst:
        "Send or cancel the report first, so what you wrote is not lost.",
      done: "Opened in GitHub. The report is sent when you press Submit there.",
      noAccount:
        "GitHub asks you to sign in if needed. You can copy the report text here.",
      copy: "Copy text",
      copied: "Text copied.",
      copyFailed: "Copying did not work.",
      reported: "You opened a report about this card in GitHub.",
    },
    strip: {
      title: "What is on the screen?",
      text: "Point at any part to see what it does.",
      textTouch: "Tap any part to see what it does.",
      go: "Explain these to me",
      end: "Stop explaining",
      close: "Close the strip",
    },
    entry: "Explain this view",
    shortEntry: "Explain",
    workerLegend: {
      caption: "Worker marks",
      working: "Working",
      idle: "Waiting for you",
      waiting_parent: "Waiting for the parent agent",
      unknown: "State unknown",
      merged: "Done",
      unfinished: "Unfinished, work kept",
      failed: "Failed, no work kept",
      unmerged: "Ended unfinished, no work kept",
      checking: "Agent handling the request",
      answer: "Waiting for your answer",
      reported: "A helper's new round report",
      refused: "A helper's round didn't start",
      waited: "Outer ring: agent waiting for the worker",
      gone: "Work cleaned up",
    },
    kinds: {
      panel: "Panel",
      once: "One-off action",
      info: "Information",
      menu: "Menu",
      nav: "Navigation",
      list: "List",
      input: "Writing",
      page: "Settings page",
    },
    cards: {
      TP01: {
        name: "Private Pi trial",
        lead: "Shows a conversation that only you can open.",
        know: "You can't invite other people. Open the same address to come back.",
      },
      TP02: {
        name: "Start a private Pi trial",
        lead: "Starts a separate Pi conversation in this workspace.",
        know: "You can send a message once Pi says it's waiting for one.",
      },
      TP03: {
        name: "Send",
        lead: "Gives Pi your message while it's waiting for one.",
        know: "Your message isn't queued if Pi is busy or the connection is down.",
      },
      TP04: {
        name: "Stop",
        lead: "Asks Pi to stop its current turn.",
        know: "The conversation stays open. Stopping doesn't undo changes already made.",
      },
      TP05: {
        name: "End conversation",
        lead: "Ends this conversation and prevents new messages.",
        know: "You can still read past messages while the workspace is visible to you.",
      },
      TP06: {
        name: "Check action status",
        lead: "Checks what happened to your last request.",
        know: "Checking doesn't resend a message or act on a newer turn.",
      },
      TP07: {
        name: "Try opening the same conversation again",
        lead: "Tries to open the same trial conversation without starting another one.",
        know: "Sending stays unavailable if Pi isn't ready.",
      },
      TP08: {
        name: "Resume conversation or reconnect to Pi",
        lead: "Wakes a resting Pi or reconnects to a Pi that's still running.",
        know: "You stay in the same conversation. No previous message is sent again.",
      },
      NC01: {
        name: "New conversation",
        lead: "Opens an empty field where you can write the first message.",
        know: "No conversation or agent starts before you write and send. The text stays as a draft that the plus finds.",
      },
      NC02: {
        name: "Workspace choice",
        lead: "Shows which workspace the message goes to and why it was suggested.",
        know: "The five buttons are your own choices. Others shows every workspace. Changing it keeps your text and attachments.",
      },
      NC03: {
        name: "Edit your buttons",
        lead: "Orders, adds and removes workspaces from the quick buttons.",
        know: "The first is the default when no workspace is open. Undo brings back the previous list.",
      },
      NC04: {
        name: "Workspace offer",
        lead: "Asks whether to add a workspace that has become common to the quick buttons.",
        know: "The answer is remembered and the same workspace is not offered again.",
      },
      NC05: {
        name: "Workspace with #",
        lead: "Chooses the workspace at the start of the message.",
        know: "Works only at the start of the first message. Elsewhere # is ordinary text.",
      },
      NC06: {
        name: "New workspace",
        lead: "Chooses where your first message goes.",
        know: "The new mark goes away when you send the first message.",
        try: "Choose workspace",
      },
      SA01: {
        name: "Site API keys",
        lead: "Give agents access to shared services without showing them the keys.",
        know: "Saved keys keep working until you remove them.",
      },
      SA02: {
        name: "Site API key details",
        lead: "Opens the form to add a key or change its settings.",
        know: "The saved key isn't shown. Enter it if you add a host or change the header.",
      },
      SA03: {
        name: "Send test request",
        lead: "Tries the key on the first allowed host.",
        know: "Testing doesn't save the settings. If you change a field, run the test again.",
      },
      SA04: {
        name: "Save key",
        lead: "Makes the tested key available on its allowed hosts.",
        grey: "You can save after a test succeeds with these settings.",
      },
      SA05: {
        name: "Remove key",
        lead: "Stops agents from using this key to access the service.",
        know: "You can't undo removal. You can add the key again later.",
      },
      SA06: {
        name: "Limits",
        lead: "Opens the table showing each person's use today and their daily limit for every key.",
        know: "Limits are requests per day and renew at midnight.",
      },
      SA07: {
        name: "Change limit",
        lead: "Saves the daily limit of the selected cell.",
        know: "The limit applies at once. A limit of 0 takes the service away from the person.",
      },
      ST01: {
        name: "Site rules",
        lead: "Opens the shared rules settings.",
        try: "Open site rules",
      },
      ST02: {
        name: "Site rules",
        lead: "Shows the instructions written by the site administrator.",
        know: "The text guides people and agents. It does not detect or block material.",
      },
      ST03: {
        name: "Save text",
        lead: "Publishes the text on the site.",
        know: "Saving an empty field removes the published text.",
      },
      ST04: {
        name: "I’ve read this",
        lead: "Mark the text as read so you can continue.",
        know: "Your acknowledgement is saved only when you continue.",
      },
      ST05: {
        name: "Continue",
        lead: "Saves your acknowledgement and opens the Agent instructions step.",
      },
      ST06: {
        name: "Read published text",
        lead: "Reads the text currently published on the site.",
        know: "The published text replaces any unsaved draft.",
      },
      RU01: {
        name: "Rules",
        lead: "Open the Habitat limits that apply to everyone and see where each value comes from.",
        try: "Open rules",
      },
      RU02: {
        name: "Rule value",
        lead: "Choose a new value and check its effect before saving.",
        know: "A value set in the configuration file can't be changed here.",
      },
      RU03: {
        name: "Restore default",
        lead: "See what value will take effect if you remove the choice saved in the browser.",
      },
      RU04: {
        name: "Save rule",
        lead: "Apply this one change to the whole server.",
      },
      RU05: {
        name: "Cancel",
        lead: "Close the preview without changing the rule in effect.",
      },
      SR01: {
        name: "Schedules",
        lead: "Opens the work agents do for you on a schedule.",
        know: "The count shows new schedules and failed runs. To get a new schedule, ask an agent.",
        try: "Open Schedules",
      },
      SR02: {
        name: "Schedule",
        lead: "Opens the schedule's cadence, prompt and runs.",
        know: "The New badge stays until you open the schedule. It runs on time even unopened.",
        try: "Open schedule",
      },
      SR03: {
        name: "Run now",
        lead: "Starts a run at once as a new conversation.",
        know: "The next scheduled run stays as it was. No run starts while the previous one still goes.",
      },
      SR04: {
        name: "Pause",
        lead: "Stops the runs until you resume. The schedule and its runs are kept.",
        know: "Resume counts the next run from that moment; runs due while paused are not made up.",
      },
      SR05: {
        name: "Schedule actions",
        lead: "Change in a conversation, copy the id or delete the schedule.",
        try: "Open the menu",
      },
      SR06: {
        name: "When",
        lead: "The cadence in the schedule's own time zone and the next run in your device's time.",
      },
      SR07: {
        name: "The Scheduler's message",
        lead: "The prompt every run starts with. An agent wrote it when the schedule was made.",
        know: "The run's agent does not see the conversation where the schedule was made, only this message.",
      },
      SR08: {
        name: "Change in a conversation",
        lead: "Opens the conversation where the schedule was made, with a draft ready.",
        know: "The agent changes the prompt, time and model when you ask.",
        try: "Open conversation",
      },
      SR09: {
        name: "Runs",
        lead: "Every run, newest first; a run opens its own conversation.",
        know: "A skipped run says why and which run was made instead.",
      },
      SR10: {
        name: "Open schedule",
        lead: "Opens the schedule this conversation is a run of.",
        try: "Open schedule",
      },
      SR11: {
        name: "Previous run",
        lead: "Opens the conversation of the same schedule's previous run.",
        try: "Open previous run",
      },
      SR12: {
        name: "Delete schedule",
        lead: "Deletes the schedule after you confirm. Its runs stay as conversations.",
      },
      SR13: {
        name: "Choose a model for this schedule",
        lead: "Opens the model list for this schedule. Default shows which model the schedule inherits.",
        know: "This choice does not change your chat model.",
        try: "Open model list",
      },
      SR15: {
        name: "Model choice",
        lead: "Choose the schedule’s own model or its fallback, or leave the fallback unset.",
        know: "The choice is saved at once. Models that are only for chat cannot be chosen. The schedule’s own model cannot be its fallback. A paused schedule stays paused until you choose Resume.",
      },
      SR16: {
        name: "Close model picker",
        lead: "Closes the list without changing the choice.",
      },
      SR17: {
        name: "Open AI Settings",
        lead: "Opens the settings where you can connect a model that supports scheduled runs.",
        try: "Open AI Settings",
      },
      SR18: {
        name: "Failed run",
        lead: "Shows what Habitat knows about why the run failed and when it happened.",
        know: "If the reason is unknown, the run’s conversation may show how far it got.",
      },
      SR19: {
        name: "Acknowledge",
        lead: "Removes this run’s notice. The run is still listed as failed under Runs.",
        know: "Acknowledging does not start another run or change the schedule.",
      },
      SR20: {
        name: "Choose a fallback model",
        lead: "Opens a list of models that can run the schedule when its own model cannot be used.",
        know: "Choose No fallback to clear it. The schedule’s own model cannot be its fallback.",
        try: "Open model list",
      },
      SR21: {
        name: "Conversation",
        lead: "Choose whether the next run starts a new conversation or returns to the last one.",
      },
      SR22: {
        name: "Change conversation setting",
        lead: "Saves the choice for future runs.",
        know: "It doesn't combine old conversations. New runs don't enter a shared or archived conversation.",
      },
      SR23: {
        name: "Memory note",
        lead: "Opens a list of what the agent remembers from earlier in the conversation.",
        know: "The original messages are still in the conversation.",
      },
      SR24: {
        name: "Original entry",
        lead: "Goes to the message the row was based on.",
      },
      SR25: {
        name: "Change a row in the note",
        lead: "Opens a correction or asks you to confirm removal. The note stays unchanged for now.",
      },
      SR26: {
        name: "Save change",
        lead: "Corrects or removes this row from the agent's memory.",
        know: "The original messages don't change.",
      },
      SR28: {
        name: "Claude sign-in",
        lead: "Your Claude sign-in could affect this schedule's next run.",
        know: "The row tells you whether the run has a fallback model.",
      },
      SR27: {
        name: "Cancel",
        lead: "Closes the correction or removal without changing the note.",
      },
      WK01: {
        name: "Wakes",
        lead: "Shows the next wake’s time. +N counts the other pending wakes.",
        know: "Opens all wakes. Change each time or cancel a wake individually.",
        try: "Open wakes",
      },
      WK02: {
        name: "Pending wakes",
        lead: "Shows the agent’s scheduled times and notes in time order.",
      },
      WK03: {
        name: "Change time…",
        lead: "Opens this wake’s time for editing.",
        know: "The change takes effect only when saved.",
        try: "Change time",
      },
      WK04: {
        name: "Cancel wake",
        lead: "Removes this wake. Other wakes remain scheduled.",
        know: "The agent is told about the cancellation with your next message.",
      },
      WK05: {
        name: "Save",
        lead: "Moves this wake to the future time you chose.",
      },
      WK06: {
        name: "Keep",
        lead: "Closes the time editor without changing the wake.",
      },
      WK07: {
        name: "Close wakes",
        lead: "Closes the list. Wakes remain scheduled.",
      },
      WK08: {
        name: "New wake time",
        lead: "Choose a future date and time in your device’s time zone.",
      },
      GH01: {
        name: "GitHub connection",
        lead: "Shows whether the agents’ GitHub connection works on this server.",
        know: "The account is the GitHub account used by the server. Unknown does not mean disconnected.",
      },
      GH02: {
        name: "Permissions",
        lead: "Shows the permissions of the server’s current GitHub grant.",
      },
      GH03: {
        name: "Sign in with GitHub again",
        lead: "Renews the GitHub grant saved on the server.",
        know: "Opens GitHub sign-in in the same tab. Allowed workflow permission is retained.",
      },
      GH04: {
        name: "Disconnect…",
        lead: "Opens a dialog for disconnecting the server from GitHub.",
        know: "Opening the dialog does not remove the grant. Signing out of the browser does not remove it either.",
        try: "Open the disconnect dialog",
      },
      GH05: {
        name: "Confirm with GitHub",
        lead: "Confirms on GitHub that you may disconnect.",
        know: "You return to the same dialog. Disconnecting still needs a separate press.",
      },
      GH06: {
        name: "Disconnect",
        lead: "Removes your GitHub grant from this server.",
        know: "Workspaces and conversations stay. Sign in with GitHub to reconnect; the grant stays on your GitHub account.",
      },
      GH07: {
        name: "GitHub Actions workflows",
        lead: "Shows whether agents may change GitHub workflows.",
        know: "Workflows can read repository secrets. A missing permission blocks pushes that change workflows.",
      },
      GH08: {
        name: "Allow on GitHub",
        lead: "Asks GitHub for permission to change workflows.",
        know: "Sign-in opens in the same tab. You can retry an unfinished sign-in.",
      },
      GH09: {
        name: "Remove permission",
        lead: "Clears the choice and opens GitHub sign-in without workflow permission.",
        know: "The previous grant is not revoked on GitHub.",
      },
      GH10: {
        name: "Don’t allow",
        lead: "Forgets the wish to allow workflows when the current grant lacks permission.",
        know: "Does not open GitHub or change the current grant.",
      },
      GH11: {
        name: "Cancel",
        lead: "Clears this card’s unfinished sign-in mark.",
        know: "GitHub permissions do not change.",
      },
      GH12: {
        name: "GitHub settings",
        lead: "Opens GitHub’s application grants in a new tab.",
        know: "You can remove Open Habitat’s grant there yourself.",
      },
      GH13: {
        name: "Check again",
        lead: "Checks whether the connection can now be removed.",
        know: "Does not disconnect. Disconnecting needs a separate press.",
      },
      GH14: {
        name: "GitHub connection",
        lead: "Opens the connect or disconnect dialog. Pressing it doesn't change your connection yet.",
      },
      GH15: {
        name: "Continue or try again",
        lead: "Gets a code to approve the connection on GitHub, or resumes a sign-in that's still in progress.",
      },
      GH16: {
        name: "Copy code",
        lead: "Copies the one-time code to enter on GitHub.",
      },
      GH17: {
        name: "Open GitHub",
        lead: "Opens the page for entering the code in a new tab.",
      },
      GH18: {
        name: "Cancel or close",
        lead: "Lets you return to Settings even while waiting for a code or a reply.",
      },
      GH19: {
        name: "Confirm and disconnect",
        lead: "Asks for your passkey and signs GitHub out on this server. You stay signed in to Habitat.",
      },
      GH20: {
        name: "Restore GitHub access",
        lead: "Opens the two steps that let Habitat read the repository again.",
      },
      GH21: {
        name: "Sign in to your organization",
        lead: "Opens your organization's GitHub sign-in in a new tab. Come back here once you've signed in.",
      },
      GH22: {
        name: "Continue to GitHub",
        lead: "Starts restoring the GitHub connection. If you get a code, enter it on GitHub. Habitat then checks the repository.",
        grey: "Open the organization's sign-in first.",
      },
      J10: {
        name: "Close",
        lead: "× closes this view and returns to where you were.",
        know: "Your conversation and draft stay intact. A view opened directly returns to where you arrive.",
        try: "Close view",
      },
      J11: {
        name: "Server",
        lead: "Shows the server's memory, processor, disk space and your own storage quota.",
        know: "Only administrators see this page. You can see your own work and the machine’s history, not anyone else’s work.",
      },
      J12: {
        name: "Conversation",
        lead: "Closes the server page and returns to the conversation.",
        know: "Your draft stays as you wrote it.",
        try: "Return to conversation",
      },
      J13: {
        name: "Server advice",
        lead: "Tells you whether to wait before new heavy work and opens the server page.",
        know: "The advice says only what to do; the readings are on the server page.",
        try: "Open the server page",
      },
      J14: {
        name: "Try again",
        lead: "Asks for the server readings again at once.",
        know: "The page also tries again by itself.",
        try: "Try again",
      },
      J16: {
        name: "Process row",
        lead: "Opens the process details without stopping it.",
      },
      J17: {
        name: "Process details",
        lead: "Shows the program, its conversation, running time, and last readings.",
      },
      J18: {
        name: "Stop…",
        lead: "Shows the job's programs and what could be left unfinished before you confirm.",
      },
      J19: {
        name: "Stop",
        lead: "Asks the whole job to stop, not just the program you opened.",
        know: "Work may be left unfinished. Explain mode does not send the request.",
      },
      J20: {
        name: "Back to work list",
        lead: "Returns to the list without changing the process.",
      },
      J21: {
        name: "Cancel",
        lead: "Closes the question without sending a stop request.",
      },
      J22: {
        name: "Conversation",
        lead: "Opens the conversation this process belongs to.",
      },
      J23: {
        name: "Open worker",
        lead: "Opens the worker's own view without stopping it.",
      },
      J24: {
        name: "Stop result",
        lead: "Shows whether the job ended and what is still running, if known.",
      },
      J25: {
        name: "History",
        lead: "Opens the server's hour and day of readings, warnings and gaps.",
        know: "Only an administrator sees history. Now returns to the live readings.",
      },
      J26: {
        name: "Time range",
        lead: "Chooses the hour or the day shown in the readings.",
      },
      J27: {
        name: "Reading time",
        lead: "Moves the moment whose readings are shown.",
        know: "Arrow keys move one step at a time. The same time and figures can be read from the keyboard.",
      },
      J28: {
        name: "History event",
        lead: "Shows readings at the time of a warning or a previously recorded processor wait.",
      },
      J29: {
        name: "Gap",
        lead: "Moves to missing data and tells the gap with its time.",
        know: "A gap does not say why data is missing.",
      },
      J30: {
        name: "Collection rule",
        lead: "Opens the site rules at the row that allows history collection.",
        try: "Open the rule",
      },
      J31: {
        name: "Read history again",
        lead: "Asks for the history readings again at once.",
      },
      J32: {
        name: "Now",
        lead: "Returns to the latest reading.",
      },
      J33: {
        name: "Programs on the server",
        lead: "Press a column heading to compare accounts. Open an account to see its programs and their counts.",
        know: "You can look at other people’s work but cannot stop it. A dash means no reading.",
      },
      J01: {
        name: "Outputs",
        lead: "Opens views and files the agent gave you, grouped by conversation.",
        know: "Includes private outputs and those shared by link.",
        try: "Open Outputs",
      },
      J02: {
        name: "Outputs",
        lead: "Shows views and files the agent gave you and the selected output's content.",
        know: "An output may be private or shared by link. Conversations follow latest activity.",
      },
      J03: {
        name: "Conversation",
        lead: "Opens the conversation these outputs came from.",
        know: "The date is the conversation's latest activity, not when it was shared.",
        try: "Open conversation",
      },
      J04: {
        name: "Output filter",
        lead: "Narrows the list to public, private or expired outputs.",
        know: "Expired also includes addresses whose item has been removed.",
      },
      J05: {
        name: "Output",
        lead: "Opens the output's content and controls for sharing it by link.",
        know: "The created date records the output's creation. Publishing a link does not change it.",
        try: "Open output",
      },
      J06: {
        name: "Share status",
        lead: "Shows who can open the address and until when.",
        know: "Only you requires your own sign-in. A removed item no longer opens.",
      },
      J07: {
        name: "Share address",
        lead: "Use the icon to copy the field's address to the clipboard.",
        know: "Give the address to anyone you want to show the public item to.",
        try: "Copy link",
      },
      J09: {
        name: "Make private",
        lead: "Ends publication while keeping the address.",
        know: "You can publish the same address again when the server allows sharing.",
      },
      J08: {
        name: "Delete address",
        lead: "Permanently deletes the address after confirmation.",
        know: "The old link stops working. The item's files stay, but its address cannot be restored.",
      },
      X01: {
        name: "Explain these to me",
        lead: "Opens the explain mode, which shows what any part of the screen does.",
        know: "The strip shows on your first empty start page. Later you can find it in the account menu and the conversation header.",
      },
      X02: {
        name: "Explain mode",
        lead: "Tells you the screen is in explain mode: what you point at is explained, and a press works as always.",
        know: "Esc or Stop returns to the normal view. Archiving, deleting and sending wait until you stop.",
      },
      X03: {
        name: "Explain",
        lead: "Opens explain mode in the view you are in.",
        know: "Press Explain again to stop. In a narrow conversation or on a phone, open it from the ⋯ menu.",
      },
      Y01: {
        name: "Conversation name",
        lead: "Click the name to give the conversation a name of your own.",
        know: "After the first message a name appears by itself; yours stays until you change it.",
        try: "Rename",
        menu: "In a narrow conversation or on a phone, also ⋯ › Rename.",
      },
      Y02: {
        name: "Workspace",
        lead: "Takes you to the workspace page: introduction, Git state and other open conversations.",
        know: "A workspace is a folder on the server, usually a Git repository, and the agent works in it.",
        try: "Open the workspace",
        menu: "On a phone the name is a row of ⋯.",
      },
      Y03: {
        name: "Conversation state",
        lead: "Shows with one dot whether the agent is working, waiting for you or done.",
        know: "Tap the dot to see the state in words, with how long the turn has taken.",
        try: "Show the state",
      },
      Y44: {
        name: "Subscription name",
        lead: "Shows the sign-in this conversation uses.",
        know: "Open the name to see usage. Unknown means usage has not been measured.",
      },
      Y45: {
        name: "Workspace sign-in",
        lead: "Choose your personal or added sign-in for this workspace.",
        know: "Stop work before switching. Earlier conversations remain readable.",
      },
      Y46: {
        name: "ChatGPT sign-in",
        lead: "Add or reconnect a separate sign-in in ChatGPT.",
        know: "Signing in does not change any workspace choice.",
      },
      Y04: {
        name: "Git state",
        lead: "Shows the workspace's branch: ↑ not yet pushed, ↓ incoming, and how many files changed.",
        know: "Opens the Git details with the commits and changed files. Looking changes nothing.",
        try: "Open Git details",
      },
      Y05: {
        name: "Context",
        lead: "Shows how much of the agent's memory this conversation already takes.",
        know: "As it fills, the agent condenses the oldest part into a summary and carries on. A press opens the breakdown.",
        try: "Open the breakdown",
      },
      Y06: {
        name: "Model",
        lead: "The model and thinking level the agent answers with in this conversation.",
        know: "A press tells what the model is good for. The model is chosen before the first message; the default for new ones is in Settings.",
        try: "Show the model details",
      },
      Y07: {
        name: "Editor",
        lead: "Opens the workspace's files for editing beside the conversation.",
        know: "The agent's changes arrive in the open file; if you both edit the same line, you choose which stays.",
        try: "Open the editor",
      },
      Y08: {
        name: "Terminal",
        lead: "Opens a command line in this workspace's folder, below the conversation.",
        know: "The terminal keeps running on the server when you close the browser. The number is how many are open.",
        try: "Open the terminal",
      },
      Y11: {
        name: "Archive",
        lead: "Moves the conversation off the lists. Nothing is deleted.",
        know: "Bring an archived conversation back from the shared archive on the Workspaces page, or open it and press Restore.",
        grey: "Grey while the agent's turn is on: wait for it to end.",
      },
      Y12: {
        name: "Close",
        lead: "Closes this empty conversation.",
        know: "Only an empty conversation started in the browser can be closed; nothing of it is kept.",
      },
      Y13: {
        name: "Details",
        lead: "Shows the conversation's basics: workspace, model, thinking level and when it started.",
        know: "Copy the identifier if you want to continue the same conversation in a terminal.",
        try: "Open details",
      },
      Y14: {
        name: "Conversation actions",
        lead: "Holds conversation actions when the header is narrow: Explain, Details, Rename and Archive, for example.",
        know: "You can also open the guide, editor or terminal from here when they are available.",
        try: "Open the menu",
      },
      Y15: {
        name: "Guide",
        lead: "Shows or hides the chosen goal's guide beside the conversation.",
        know: "The guide lists the steps and what you get. It does not track where the agent is.",
        try: "Hide the guide",
      },
      Y16: {
        name: "Open navigation",
        lead: "Opens the sidebar with the places and your conversations.",
        know: "When something waits for you, it shows as a mark on this button.",
        try: "Open the sidebar",
      },
      Y17: {
        name: "Conversation details",
        lead: "Gathers the workspace, Git state, context and model in one place on a phone.",
        know: "Each row opens what the matching header button opens on a wide screen.",
      },
      Y18: {
        name: "Notice",
        lead: "Tells you what just happened, such as what was archived or which icon is now in use.",
        know: "An error stays until you dismiss it or try again. × closes the notice; it does not undo anything.",
      },
      Y19: {
        name: "Restore",
        lead: "Takes back the change you just made: brings back what was archived or the previous icon.",
        know: "In the icon notice the button is called Undo.",
      },
      Y20: {
        name: "Archived",
        lead: "Says when the conversation was archived and shows its helpers.",
        know: "You can read the conversation but not write in it until you restore it.",
      },
      Y21: {
        name: "Restore",
        lead: "Brings the conversation back from the archive so you can continue it.",
        know: "The message field returns and its helpers come back without starting. You can archive the conversation again.",
      },
      Y22: {
        name: "Connection notice",
        lead: "Reports a lost connection, a required sign-in or a new version.",
        know: "A spinning mark means Habitat is trying by itself. The notice stays until the situation changes.",
      },
      Y23: {
        name: "Try connecting again",
        lead: "Checks the connection and reads the current state. Does not send your messages again.",
        try: "Check connection",
      },
      Y24: {
        name: "Load new version",
        lead: "Reloads the page so you can use the version on the server.",
        know: "Your unfinished message draft stays in this tab.",
      },
      Y25: {
        name: "Terminal notice",
        lead: "Reports a terminal event or an action that did not succeed. An uncertain result does not mean nothing happened.",
        know: "The notice does not expire on a timer. × dismisses it without changing the terminal's state.",
      },
      Y26: {
        name: "Notifications",
        lead: "Opens active account and server notices. The number tells you how many there are.",
        know: "A new server release only appears for administrators who turned on the experiment.",
      },
      Y27: {
        name: "See release details",
        lead: "Shows the published version and what has not yet been verified about upgrading.",
      },
      Y28: {
        name: "Remind me tomorrow",
        lead: "Puts off the notice for this release until tomorrow in this browser.",
        know: "You can restore the notice immediately in Server administration.",
      },
      Y29: {
        name: "Dismiss this release",
        lead: "Hides this release from the bell in this browser, but not later releases.",
        know: "You can still find the release and restore the notice in Server administration.",
      },
      Y30: {
        name: "Restore notice",
        lead: "Undoes hiding or postponing the notice for this release in this browser.",
      },
      Y31: {
        name: "Prepare update",
        lead: "Shows what the operator needs to check. Does not start an update.",
      },
      Y32: {
        name: "What should I tell others?",
        lead: "Shows an example maintenance notice. It does not send anything.",
        try: "Show the example message",
      },
      Y33: {
        name: "What if Habitat doesn’t open?",
        lead: "Explains how to ask the operator to check an upgrade already in progress.",
        try: "Show what to do",
      },
      Y34: {
        name: "Back to release details",
        lead: "Returns to the same release without closing the dialog.",
        try: "Go back to release details",
      },
      Y35: {
        name: "Waiting for the name to be confirmed",
        lead: "The clock means Habitat is still waiting for confirmation of the new name.",
      },
      Y36: {
        name: "The name wasn’t confirmed",
        lead: "The dashed underline marks the name you typed. Open the warning to see why and what you can do next.",
      },
      Y37: {
        name: "Try again",
        lead: "Tries to save the same name again.",
      },
      Y38: {
        name: "Edit name",
        lead: "Opens the field with the name you typed. Press Enter to try to save the name.",
      },
      Y39: {
        name: "Show current name",
        lead: "Dismisses the unconfirmed name and shows the conversation’s current name.",
      },
      Y40: {
        name: "Undo rename",
        lead: "Restores the last confirmed name of this conversation.",
      },
      Y41: {
        name: "Archive confirmation",
        lead: "Asks which background processes will stop before archiving. Lists each process's name and command.",
        know: "Nothing stops until you confirm. Cancel leaves the conversation and its processes as they were.",
      },
      Y42: {
        name: "Cancel",
        lead: "Closes the question without stopping processes or archiving the conversation.",
      },
      Y47: {
        name: "Sign in again",
        lead: "Opens the Claude sign-in dialog over this page.",
        know: "You can renew your sign-in before it ends.",
      },
      Y43: {
        name: "Archive and stop",
        lead: "Stops the listed background processes and the agent, and archives the conversation only after they have stopped.",
        know: "Stopped processes cannot be brought back; restoring the conversation does not start them again.",
      },
      SK01: {
        name: "Ask aside",
        lead: "Starts one side question while the agent works.",
        know: "The answer appears above the field without interrupting the work. It uses the conversation's model and level and your own allowance beside the original work.",
        try: "Ask aside",
      },
      SK02: {
        name: "Side answer",
        lead: "Shows the question and answer above the message field.",
        know: "Does not change files. The original agent does not see the question or the answer.",
      },
      SK03: {
        name: "Close side answer",
        lead: "Hides the answer; you can open it again before the next message.",
        know: "The next message removes the answer.",
      },
      SK04: {
        name: "Carry to the message field",
        lead: "Writes the first line of the answer into the message field.",
        know: "Nothing is sent until you press Send.",
      },
      SK05: {
        name: "Try again",
        lead: "Asks the same question again.",
        know: "Your question stays even when the answer failed.",
      },
      SK06: {
        name: "Open again",
        lead: "Shows the closed side answer again.",
        know: "The answer stays available until the next message.",
      },
      SK07: {
        name: "Cancel",
        lead: "Returns the field to an ordinary message for the agent.",
      },
      L18: {
        name: "/aside",
        lead: "Starts a side question; write the question after the command or in the field.",
        know: "Works while the agent is working. It uses the conversation's model and level and your own allowance beside the original work.",
        try: "Start a side question",
      },
      S01: {
        name: "Home",
        lead: "Go back to where you left off in Habitat from the account menu.",
        know: "The server name appears here and in the browser tab.",
      },
      S03: {
        name: "Workspaces",
        lead: "Opens the Workspaces page: waiting conversations, all your workspaces and the shared archive.",
        try: "Open Workspaces",
      },
      S04: {
        name: "Close navigation",
        lead: "Narrows the sidebar to a slim edge so the conversation gets more room.",
        know: "The same spot brings the sidebar back; on a phone it closes the drawer.",
      },
      S05: {
        name: "Your turn",
        lead: "Conversations where the agent waits for you: an answer, a decision or something to read.",
        know: "The conversation stays here until you reply or press Not now on its row. Reading it does not move it away.",
        keyboard: `${altKey("↑/↓")}: previous/next visible conversation. ${altKey("↑/↓", true)}: conversations waiting for you. Keep typing straight away.`,
      },
      S06: {
        name: "Running",
        lead: "Conversations where an agent or a worker is working right now, by workspace.",
        know: "When the work is done, the conversation moves to Your turn.",
      },
      S07: {
        name: "Quiet",
        lead: "Conversations where nothing waits for you and nothing runs.",
        know: "Raise on a row moves the conversation to Your turn. The heading folds the list away; the open conversation stays in view.",
        try: "Fold the list",
      },
      S08: {
        name: "Filter and sort Quiet",
        lead: "Shows only one workspace in Quiet and chooses the order.",
        know: "The letters stand for workspaces. Your choice follows you to every device.",
        try: "Open the filter",
      },
      S09: {
        name: "Conversation row",
        lead: "Opens the conversation. The workspace icon tells you its name.",
        know: "The open conversation's row has a frame around it.",
      },
      S10: {
        name: "State mark",
        lead: "The conversation's state as the Open Habitat mark: the ring is the agent's home, the dot the agent and the gap its door. A door travelling round the ring means working; a mark and dot in blue (indigo at night), standing still, mean it is your turn.",
        know: "A closed ring is done, a hollow dot in the error colour failed and a dashed ring unknown. A small blue (indigo at night) dot: you have read the reply. A faint dot: the agent waits for something other than you. A disc in the mark's corner means the agent asks: a key is a permission, a question mark a question. In the narrow rail the ring goes round the workspace icon.",
      },
      S11: {
        name: "Workers in the mark",
        lead: "The conversation has handed work to workers. Each worker is a small dot around the agent; from eight they are a wave whose crests and height grow with the number. The agent's own processes are a thin spindle right round the agent, one arc for each.",
        know: "A blue (indigo at night) dot waits for you. Open them from the conversation's Workers badge.",
      },
      S12: {
        name: "Rename",
        lead: "Gives the conversation a name of your own straight from the list.",
        know: "The button shows while the pointer is over the row.",
      },
      S13: {
        name: "Archive",
        lead: "Moves the conversation off the lists. Nothing is deleted.",
        know: "Bring an archived conversation back from the shared archive on the Workspaces page, or open it and press Restore.",
      },
      S14: {
        name: "Hidden",
        lead: "Shows hidden workspaces; their files and conversations are kept.",
        know: "Restore brings the workspace back to the workspaces list. Its conversations stay as they were.",
      },
      S15: {
        name: "New workspace",
        lead: "Adds a workspace: clone a repository from a code host or create an empty folder.",
        know: "It goes in your home directory's src folder, and an agent can start in it at once.",
      },
      S16: {
        name: "Workspace",
        lead: "Narrows the archive and search results to one workspace.",
        know: "Choose All workspaces to see every workspace's conversations. Hidden workspaces carry a note in the list.",
      },
      S18: {
        name: "Workspace row",
        lead: "Opens the workspace page: its introduction, Git state and open conversations.",
        know: "The end of the row shows whether a conversation waits for you, work is running there, or when something last happened.",
        try: "Open the workspace",
      },
      S19: {
        name: "New conversation in workspace",
        lead: "Starts a new conversation right in this workspace.",
        know: "It opens on the workspace's start page, with ready-made goals.",
        try: "Start a conversation",
      },
      S42: {
        name: "Feedback about Habitat…",
        lead: "Opens a feedback panel to report a problem or suggest an improvement.",
        know: "Feedback is submitted as a public GitHub issue. You can preview its contents before submitting.",
        try: "Open feedback panel",
      },
      S21: {
        name: "Account menu",
        lead: "Settings, theme, how much of the agent's work shows, and sign out.",
        know: "Explain this view is here too, wherever you are.",
        try: "Open the account menu",
      },
      S43: {
        name: "Usage",
        lead: "The rings show subscription usage. The thin line marks how much of the period has passed.",
        know: "Amber means your quota will run out before renewal at this pace. Red means the period is full.",
        try: "Open subscription usage",
      },
      S44: {
        name: "Sign in to Claude again",
        lead: "Opens your Claude subscription settings, where you can sign in again.",
        try: "Open Claude subscription settings",
      },
      S22: {
        name: "Settings",
        lead: "Opens your settings: account, models, connected services and appearance.",
        try: "Open Settings",
      },
      S23: {
        name: "Server administration",
        lead: "The server's settings, which apply to everyone who uses it.",
        know: "Only administrators see this.",
      },
      S24: {
        name: "Theme",
        lead: "Chooses the light or dark look, or follows the device.",
        know: "The choice applies to this browser only.",
      },
      S25: {
        name: "Agent's work",
        lead: "Chooses whether the agent's thinking and tools show open or hidden in conversations.",
        know: "Hidden, the work is one row that opens with a press.",
      },
      S26: {
        name: "Sign out…",
        lead: "Signs you out of this browser. Agents keep working on the server.",
        know: "It asks first; your other devices stay signed in.",
      },
      S27: {
        name: "Order",
        lead: "Sorts Quiet by newest, by workspace or by name.",
      },
      S28: {
        name: "Workspace tile",
        lead: "Shows only this workspace's conversations in the list; All brings back the whole list.",
        know: "The number is how many of the list's conversations belong to the workspace.",
      },
      S29: {
        name: "Done",
        lead: "Closes the filter; your choice is already saved.",
      },
      S30: {
        name: "Workspace icon",
        lead: "Opens a card with the workspace's full name and where its icon comes from.",
        know: "From the card you can go to the workspace's page or start a new conversation there.",
      },
      S31: {
        name: "Raise to Your turn",
        lead: "Moves a quiet conversation to Your turn as a reminder to yourself.",
        know: "The agent's state does not change. Lower moves it back to Quiet.",
      },
      S32: {
        name: "Lower to Quiet",
        lead: "Moves a conversation you raised back to Quiet.",
      },
      S33: {
        name: "Not now",
        lead: "Moves the conversation out of Your turn when you cannot reply now.",
        know: "Background work stays in Running; otherwise the conversation moves to Quiet. A new reply brings it back to Your turn.",
      },
      S34: {
        name: "Search conversations",
        lead: "Opens a search that finds a conversation by its name or by what you or the agent said in it.",
        know: "An empty search lists recently opened conversations with the previous one chosen, so the key and Enter swap between two. Tool output and the agent's thinking are not searched.",
        keyboard:
          "⌘K on a Mac, Ctrl+K elsewhere; / outside text fields. The terminal keeps Ctrl+K for itself.",
      },
      S35: {
        name: "Search results",
        lead: "A row is a conversation with the sentence that matched inside it. Enter opens the conversation right at that sentence.",
        know: "Name matches come first and archived conversations last. A conversation's other hits are a count that → opens under the row and ← closes.",
        keyboard:
          "↑↓ choose, → and ← open and close the hits, Enter opens and Esc closes.",
      },
      S36: {
        name: "Filter by workspace",
        lead: "Shows only one workspace's conversations in Your turn or Running.",
        know: `Each list and Quiet keep their own filter, and your choice follows you to every device. While filtered, the heading's number reads shown/total. The open conversation stays in view even outside the filter, and ${altKey("↑/↓")} steps only through what is shown.`,
        try: "Open the filter",
      },
      S37: {
        name: "Show all",
        lead: "Removes the list's filter when the chosen workspace has nothing in it right now.",
      },
      S38: {
        name: "Conversations out of sight",
        lead: "Says which sections have conversations further up or down, and how many. A press scrolls to the section.",
        know: "The conversations scroll in their own area only when they do not fit. When the rail is full, Quiet folds itself until you open or fold it yourself.",
      },
      S39: {
        name: "Agent resources",
        lead: "Opens the services and folders your agents use, by kind.",
        know: "Each one says what is included and what the agent may do. Everything is done with your own accounts.",
        try: "Open Agent resources",
      },
      S46: {
        name: "Start a conversation in a new workspace",
        lead: "Opens a message field in this workspace.",
        know: "The conversation only starts when you send a message.",
        try: "Open message field",
      },
      S47: {
        name: "Other new workspaces",
        lead: "Shows the other new workspaces or hides them again.",
        know: "New workspaces are workspaces with no conversation yet.",
        try: "Show or hide the rest",
      },
      S45: {
        name: "Server",
        lead: "Opens the server's state: memory, processor, disk space and the warning.",
        know: "The red dot and its reason show only when the server warns. Your quota is separate from the server's disk.",
        try: "Open Server",
      },
      S40: {
        name: "Workspace tile",
        lead: "Opens the folded Quiet list showing only this workspace's conversations.",
        know: "The number is how many quiet conversations the workspace has. The choice stays on all your devices.",
        try: "Open this workspace's Quiet",
      },
      E01: {
        name: "Workspaces",
        lead: "Workspaces gathers waiting conversations, all your workspaces and the shared archive on one page.",
        know: "The summary at the top says how many conversations wait for you and how many are running.",
      },
      E03: {
        name: "Conversation card",
        lead: "The conversation's state and latest recap: what was done and what comes next.",
        know: "The recap lets you see where things stand without opening the conversation.",
      },
      E04: {
        name: "Read only",
        lead: "The conversation is being driven elsewhere, for example from a terminal, so here you can read it.",
        know: "When that ends, you can write to it from the browser again.",
      },
      E05: { name: "Recap age", lead: "Shows how old the card's recap is." },
      E06: {
        name: "Open",
        lead: "Takes you into the conversation, to carry on where it left off.",
        try: "Open the conversation",
      },
      E07: {
        name: "No workspaces yet",
        lead: "The Workspaces page when there is no workspace yet.",
        know: "Add the first workspace creates one: clone a repository or make an empty folder.",
      },
      E08: {
        name: "Close recap",
        lead: "Hides the recap from view; the conversation is not affected.",
      },
      T01: {
        name: "Workspace name",
        lead: "The workspace's name; the folder's name unless it has been given a display name.",
      },
      T46: {
        name: "Workspace folder",
        lead: "Shows where the workspace's folder is on the server.",
        know: "Use Copy path to copy the full path to the clipboard.",
      },
      T02: {
        name: "Copy path",
        lead: "Copies where the workspace's folder is, to paste into a terminal, for example.",
        try: "Copy",
      },
      T03: {
        name: "Open on GitHub",
        lead: "Opens the workspace's repository on GitHub in a new tab.",
        grey: "Grey when the workspace was not cloned from GitHub.",
      },
      T04: {
        name: "Change display name…",
        lead: "Gives the workspace a name that shows only in Habitat.",
        know: "The folder keeps its name, so the terminal and the agent work as before.",
      },
      T05: {
        name: "Hide workspace",
        lead: "Hides the workspace in the Hidden group on the Workspaces page. Files and conversations stay.",
        know: "Bring it back into view there with Restore.",
      },
      T06: {
        name: "Delete workspace…",
        lead: "Moves the workspace's folder to the trash.",
        know: "It asks first. You can restore it from the trash: Settings › Storage.",
      },
      T07: {
        name: "New worktree agent",
        lead: "Starts an agent in its own worktree: a separate copy and branch that leave your current work alone.",
        know: "Good for trying something out, or doing two things at once in the same repository.",
      },
      T08: {
        name: "Start a new conversation",
        lead: "Starts a new conversation with an agent in this workspace.",
        try: "Start a conversation",
      },
      T09: {
        name: "Start page",
        lead: "The workspace's introduction and suggestions for what you can do here.",
        know: "The agent writes and updates it on request; the same page opens every new conversation.",
      },
      T10: {
        name: "Show the whole introduction",
        lead: "Opens the whole introduction; Show less shortens it again.",
        try: "Show it all",
      },
      T11: {
        name: "Goal",
        lead: "Starts a new conversation with the request already written.",
        know: "Before sending you can add your own details to the request.",
        try: "Start with this goal",
      },
      T12: {
        name: "Git",
        lead: "The workspace's branch and how many changes; a press opens the Git details.",
        know: "↑ is not yet pushed, ↓ is incoming from the remote.",
      },
      T13: {
        name: "Open conversations",
        lead: "This workspace's conversations that are not archived, as cards.",
      },
      T14: {
        name: "Archive",
        lead: "Archived conversations from every workspace, grouped by time.",
        know: "Opens the archive or jumps to it. Read a conversation or restore it from its foot; nothing is deleted.",
      },
      T15: {
        name: "Worktrees",
        lead: "The agents' and your own Git working copies (worktrees) and the disk they take.",
        know: "On a workspace page the ones that need you come first. The rest take care of themselves.",
      },
      T16: {
        name: "Working copy",
        lead: "Says whose working copy it is, which conversation it came from and what happens to it next.",
        know: "A helper's working copy releases itself once its rounds are merged and it has been idle for a day.",
      },
      T17: {
        name: "Git details",
        lead: "Shows the working copy's directory, branch, size and run ID.",
        know: "With them you find the same working copy in a terminal. Looking changes nothing.",
        try: "Show Git details",
      },
      T18: {
        name: "Takes care of itself",
        lead: "Working copies an agent is still using, or that release themselves.",
        know: "You do not need to do anything with them.",
        try: "Show them",
      },
      T19: {
        name: "Restore conversation",
        lead: "Brings the conversation back from the archive and opens it, so the agent can decide about the worker.",
        know: "Habitat does not merge or discard the worker itself; the conversation's agent does. You can archive the conversation again.",
      },
      T20: {
        name: "Conversation",
        lead: "Opens the conversation where the agent looks after this working copy.",
        try: "Open the conversation",
      },
      T21: {
        name: "Delete…",
        lead: "Deletes a working copy nobody uses any more. First you see what would be lost.",
        know: "Unmerged work stays on the branch. Save and delete commits the changes to the branch first.",
      },
      T22: {
        name: "Clean up entry",
        lead: "Removes a working copy whose directory is already gone from Git's list.",
        know: "No files are lost, because they no longer exist.",
      },
      T23: {
        name: "Clean up all merged",
        lead: "Deletes at once the working copies whose work is merged and that nobody keeps.",
        know: "First you see the list. No committed work is lost. On a workspace page the button shows only when there is something to clean up.",
      },
      T48: {
        name: "Review date",
        lead: "The earliest this checkout could be reviewed after its week-long wait.",
        know: "This is not a removal deadline. Habitat doesn't remove checkouts automatically.",
      },
      T49: {
        name: "Keep",
        lead: "Excludes this checkout from Habitat's cleanup rule.",
        know: "This doesn't change what you can clean up by hand.",
      },
      T50: {
        name: "Undo",
        lead: "Undoes Keep for this checkout. The week starts again at the next check it passes.",
      },
      T51: {
        name: "Stop rule",
        lead: "Stops checks in all your workspaces and cancels pending dates.",
        know: "Keep exceptions stay. Taskfleet's own cleanup is unaffected.",
      },
      T52: {
        name: "Show results",
        lead: "Shows what the check found and why checkouts stayed.",
      },
      T53: {
        name: "Restore…",
        lead: "Opens a confirmation to create a fresh checkout from the retained branch.",
      },
      T54: {
        name: "Restore from branch",
        lead: "Creates a new checkout from the branch. It doesn't restore the old directory's local environment.",
      },
      T55: {
        name: "Enable rule",
        lead: "Starts the checks and gives each checkout that passes the local checks a review date a week out.",
        know: "Habitat doesn't remove anything automatically.",
      },
      T56: {
        name: "Preview rule",
        lead: "Shows the current check results and why checkouts stay.",
        know: "Previewing doesn't enable the rule.",
      },
      T24: {
        name: "Change icon",
        lead: "Opens the choice of the workspace's icon: automatic, your own letters or an emoji.",
        know: "The icon shows in the sidebar and on the workspace page.",
      },
      T25: {
        name: "Icon choice",
        lead: "Puts this icon to use for the workspace right away.",
        know: "The choice is saved in the workspace, and in a Git repository Habitat commits it; the notice says how it went. Undo restores the previous one.",
      },
      T26: {
        name: "Letters",
        lead: "Type 1–3 letters; Enter makes them the icon right away.",
      },
      T27: {
        name: "Suggestions from a model…",
        lead: "Asks a model to suggest icons from the workspace's name and introduction.",
        know: "The suggestions appear on the workspace page; nothing changes until you choose one.",
      },
      T28: {
        name: "Icon suggestion",
        lead: "Icons a model suggests for this workspace, each with its reason.",
        know: "A wish or a quick wish asks for new suggestions; the arrows go through earlier rounds. If no model can be reached, choices without a model show instead.",
      },
      T29: {
        name: "Suggestion",
        lead: "Makes this suggestion the workspace's icon.",
        know: "The choice is saved in the workspace, and in a Git repository Habitat commits it. Undo in the notice restores the previous one.",
      },
      T30: {
        name: "Wish for the model",
        lead: "Say what kind of icon you would like, such as a fox, blue or letters.",
        know: "You can attach an image or text as an example.",
      },
      T31: {
        name: "Send",
        lead: "Sends your wish to the model, which answers with new icon suggestions.",
        grey: "Grey while the field is empty or the model is still thinking.",
      },
      T32: {
        name: "Quick wish",
        lead: "Asks for new suggestions with a ready-made wish, such as more playful.",
      },
      T33: {
        name: "Not now",
        lead: "Hides the suggestions. The icon stays as it is.",
        know: "Bring the suggestions back from the icon choice: Suggestions from a model….",
      },
      T34: {
        name: "Done",
        lead: "The workspace's conversations whose agent has closed and that have nothing unread.",
        know: "They are not archived. A row opens the conversation.",
        try: "Open the list",
      },
      T35: {
        name: "Change display name",
        lead: "Type the name Habitat shows for the workspace; Save puts it to use.",
        know: "The folder keeps its name.",
      },
      T36: {
        name: "Delete workspace",
        lead: "Checks before deleting whether anything is using the workspace and what exists only on this machine.",
        know: "Conversations stay in the agent's history. Check again reads the situation once you have removed what is in the way.",
      },
      T37: {
        name: "Move to Trash",
        lead: "Moves the workspace's folder to the trash and takes it off the lists.",
        know: "You can restore it from the trash: Settings › Storage.",
      },
      T39: {
        name: "Icon source",
        lead: "Says where the workspace's icon comes from: letters from the name, the repository's logo or your own choice.",
      },
      T40: {
        name: "Your own emoji",
        lead: "Type a single emoji; Use makes it the icon.",
      },
      T41: {
        name: "Try again",
        lead: "Asks the model for suggestions again after the last request failed.",
      },
      T42: {
        name: "Search conversations",
        lead: "Searches the words of conversation names and messages.",
        know: "It looks in both open and archived conversations; Enter opens the first hit.",
      },
      T43: {
        name: "Archived conversation",
        lead: "Opens an archived conversation to read, as it was left.",
        know: "You cannot write in an archived conversation; open it and press Restore to continue. The row's date says when it was archived.",
        try: "Open conversation",
      },
      T44: {
        name: "Restore workspace",
        lead: "Brings a hidden workspace back to the workspaces list.",
        know: "Its files and conversations were kept all along; this does not restore archived conversations.",
      },
      T47: {
        name: "Delete from Trash",
        lead: "Opens a confirmation showing the item to delete and its size.",
        know: "Delete permanently removes the item for good. No need to type its name. If the Trash changed meanwhile, open the confirmation again.",
      },
      T38: {
        name: "Delete permanently",
        lead: "Permanently deletes the folder named in the confirmation and its content.",
        know: "The folder cannot be restored. Work that is on the remote stays there and can be cloned again.",
      },
      A01: {
        name: "Workspace introduction",
        lead: "Says what this workspace is before you write your first message.",
        know: "It goes away once the conversation starts.",
      },
      A02: {
        name: "Goal",
        lead: "Writes the request into the message field and opens any accompanying guide.",
        know: "A ready goal can start work immediately. If the request needs input or the field has your own text, it waits for Send. In Explain mode the request is only prepared.",
        try: "Choose the goal",
      },
      A03: {
        name: "Chosen goal",
        lead: "The goal whose request goes with your message; a press shows the request.",
      },
      A04: {
        name: "Remove goal",
        lead: "Takes the goal out of the message; your own text stays in the field.",
      },
      A05: {
        name: "New conversation's model",
        lead: "Chooses the model and thinking level this conversation starts with.",
        know: "It defaults to the model chosen in Settings; a change applies to this conversation only.",
        try: "Open the models",
      },
      A06: {
        name: "Start page line",
        lead: "Opens or closes the workspace start page.",
        know: "The page folds to a line while you write or when the window is short.",
        try: "Open the start page",
      },
      A07: {
        name: "Add to message",
        lead: "Asks whether to add the goal to the end of your message.",
        know: "Your own text stays first and the goal's request follows it.",
      },
      A08: {
        name: "Add to the end",
        lead: "Adds the goal's request to the end of your message.",
        try: "Add to the end",
      },
      A09: {
        name: "Cancel",
        lead: "Closes the question without changing the message.",
        try: "Cancel",
      },
      A10: {
        name: "Try again",
        lead: "Reads the start page again.",
        know: "Writing and sending still work.",
        try: "Try again",
      },
      AM01: {
        name: "Sent a message",
        lead: "Opens the message the agent sent, including any quote.",
        know: "The row shows the status at the time of sending. It does not confirm delivery.",
      },
      AM02: {
        name: "Message destination",
        lead: "Opens the same message in the conversation the agent sent it to.",
      },
      AM03: {
        name: "Quote",
        lead: "Goes to the quoted message in this conversation.",
      },
      K01: {
        name: "Your message",
        lead: "A message you sent to the agent.",
        know: "A long message shows shortened; Show the whole message opens it.",
      },
      K02: {
        name: "Copy message",
        lead: "Copies the message's text to the clipboard, formatting included.",
        try: "Copy",
      },
      K03: {
        name: "Interim reply",
        lead: "The agent says what it is doing while it works.",
        know: "It is not the finished answer yet; the work continues below it.",
      },
      K04: {
        name: "Agent's work",
        lead: "The agent's steps as one row: how many tools, whether any failed and how long it took.",
        know: "A press opens each step as a row of its own.",
        try: "Open the work",
      },
      K05: {
        name: "Command",
        lead: "The agent ran a command in the workspace; the row shows the command and whether it worked.",
        know: "Open the row to see the whole output, as if you had run it yourself.",
        try: "Open the output",
      },
      K06: {
        name: "File read",
        lead: "The agent read a file; the row shows its name and how many lines it read.",
        know: "Reading does not change the file.",
        try: "Show the content",
      },
      K07: {
        name: "File written",
        lead: "The agent wrote a whole file; new means it did not exist before.",
        know: "Open the row to see what was written.",
        try: "Show the content",
      },
      K08: {
        name: "File edited",
        lead: "The agent changed a file; +1 −1 counts the lines added and removed.",
        know: "Open the row to see the change in green and red.",
        try: "Show the change",
      },
      K09: {
        name: "Background process",
        lead: "The agent started a program that stays running, such as a development server.",
        know: "See running processes in the Processes badge above the message field.",
      },
      K10: {
        name: "Failed step",
        lead: "This step did not work, and the row is marked red.",
        know: "Open the row to see the error; the agent usually says in its reply what it did next.",
        try: "Show the error",
      },
      K11: {
        name: "Reply done",
        lead: "The agent's answer once its turn has ended.",
        know: "It is your turn now: reply, carry on, or leave the conversation for later.",
      },
      K12: {
        name: "File link",
        lead: "Opens the mentioned file in the editor, at the mentioned lines.",
        know: "The line numbers say where the editor opens.",
        try: "Open in the editor",
      },
      K13: {
        name: "Diagram",
        lead: "The agent drew a diagram; Diagram source shows the text it was drawn from.",
      },
      K14: {
        name: "Diagram source",
        lead: "Shows the diagram as text, so you can copy or change it.",
      },
      K20: {
        name: "Markdown preview",
        lead: "Switches between the block's source and formatted preview. Copy always takes the source.",
      },
      K21: {
        name: "Preview length",
        lead: "Expands a long draft or limits its height again.",
      },
      K22: {
        name: "Compaction",
        lead: "Shows that the agent is compacting or compacted the oldest messages into a summary, or why it did not.",
        know: "The old messages stay readable; the agent now sees only their summary. The summary opens under the row.",
      },
      K15: {
        name: "Copy code",
        lead: "Copies the whole box to the clipboard.",
      },
      K16: {
        name: "Wrap long lines",
        lead: "Wraps long lines into view so you need not scroll sideways.",
      },
      K17: {
        name: "Agent working",
        lead: "Says what the agent is doing right now and how long the turn has taken.",
        know: "You can write meanwhile: the message goes as steering or after the work.",
      },
      K18: {
        name: "Show work",
        lead: "Opens the agent's thinking and tools during the turn.",
        know: "Hide work folds them back into one row.",
      },
      K19: {
        name: "Check the conversation's state",
        lead: "Asks the server for the conversation's state again when it seems stuck.",
        know: "The check itself sends nothing. If it shows that the agent never got your message, Habitat sends it once more.",
      },
      K39: {
        name: "Send again",
        lead: "Checks whether the message arrived and tries sending it again if it isn't found.",
        know: "The message may already have arrived. This sends the original, not your edited draft.",
      },
      K41: {
        name: "Start and end of the conversation",
        lead: "Use the shortcuts to jump to the first or last message. In the message field, the shortcut moves the cursor to the edge of the text first.",
      },
      K42: {
        name: "To the end",
        lead: "Goes to the last message and marks everything up to it as read if anything is unread.",
        know: "For a few seconds you can restore the unread marks and your previous place.",
      },
      K43: {
        name: "Undo",
        lead: "Restores the unread marks and the place you were before jumping to the end.",
      },
      K44: {
        name: "Stop looking",
        lead: "Stops looking for the start and leaves you where you are.",
        try: "Stop looking",
      },
      K45: {
        name: "To the end",
        lead: "Goes to the last message in the conversation.",
        try: "Go to the end",
      },
      K46: {
        name: "Copy message",
        lead: "Copies the whole message, link included.",
        know: "The message is text the agent wrote, not a notice from Open Habitat.",
      },
      K47: {
        name: "Copy only the link",
        lead: "Copies the message's link whole, without the surrounding text.",
        know: "The long link is shortened on screen, but the copied link is complete.",
      },
      K40: {
        name: "Remove attempt",
        lead: "Clears the uncertain attempt so you can write and send a new message.",
        know: "This won't recall a message that arrived. Your edited draft stays.",
      },
      K26: {
        name: "Conversation size",
        lead: "Tells you when the conversation has grown large enough to start slowing down.",
        know: "Size comes mostly from pictures. Past 512 MB the conversation opens from the newest messages. Nothing is lost, and you can still continue it.",
      },
      K27: {
        name: "New conversation",
        lead: "Takes you to the workspace, where you start a fresh conversation.",
        know: "This conversation stays as it is, readable and ready to archive.",
        try: "Go to the workspace",
      },
      K28: {
        name: "Got it",
        lead: "Hides the size warning for this conversation.",
        know: "The warning returns when you reload the page, and past 512 MB it always shows.",
        try: "Hide the warning",
      },
      K29: {
        name: "Open pictures",
        lead: "Shows the row's pictures; each then loads from its own button.",
        know: "Many large pictures are gathered on one row so the rest of the history stays light to read.",
        try: "Open pictures",
      },
      K30: {
        name: "Changes",
        lead: "Shows the files this turn changed and their line counts, and opens the list here.",
        know: "It comes from the agent's tool calls. A file a command changed shows only when the command names it.",
        try: "Open the changes",
      },
      K31: {
        name: "Timeline",
        lead: "Shows the turn's changes on its clock instead of the list.",
        know: "A circle is the agent's edit and a square a command. A mark opens that change.",
        try: "Show the timeline",
      },
      K32: {
        name: "Open in editor",
        lead: "Opens the file in the editor beside the conversation at its first changed line.",
        know: "The line is known when the turn read the file before changing it. Otherwise the file opens at the top.",
        try: "Open in editor",
      },
      LR01: {
        name: "Review",
        lead: "Open this turn’s numbered changes beside the conversation, or full screen on a phone.",
        try: "Open review",
      },
      LR02: {
        name: "Review changes",
        lead: "Collect comments on lines and send them to the agent together.",
        know: "Your review draft stays in this tab when you close the review or reload the page.",
      },
      LR03: {
        name: "Close review",
        lead: "Return to the conversation. Your comments stay in the draft.",
        try: "Close review",
      },
      LR04: {
        name: "Comment on a line",
        lead: "Choose a line to comment on. The badge number shows which comment belongs to that line.",
        try: "Choose a line",
      },
      LR05: {
        name: "Comment",
        lead: "Write what you want the agent to notice or change here.",
      },
      LR06: {
        name: "Select a line range",
        lead: "Choose another line in the same part of the diff. The comment covers all lines between them on that side.",
        try: "Select a line range",
      },
      LR07: {
        name: "Save comment",
        lead: "Add or update the comment in the draft. Nothing is sent yet.",
      },
      LR08: {
        name: "Cancel",
        lead: "Discard your current edit. A previously saved comment stays in the draft.",
      },
      LR09: {
        name: "Edit comment",
        lead: "Open the draft comment for editing.",
        try: "Edit comment",
      },
      LR10: {
        name: "Remove comment",
        lead: "Remove this comment from the draft. You can undo removal before closing the review.",
      },
      LR11: {
        name: "Undo removal",
        lead: "Put the last removed comment back in the draft.",
      },
      LR12: {
        name: "Move to current location",
        lead: "Replace the original quote with the current lines. Your comment stays as written.",
        know: "You can also send without moving it: the message shows both versions if the current location was found.",
      },
      LR13: {
        name: "Previous or next comment",
        lead: "Browse the comments one at a time.",
        try: "Go to another comment",
      },
      LR14: {
        name: "Shared message",
        lead: "Add a message about all the locations if you want to. You can also send the comments on their own.",
      },
      LR15: {
        name: "Send comments",
        lead: "Send all comments in one message, with file names, line numbers and quotes.",
        grey: "Wait until the agent is ready for another message and save any comment you are editing.",
      },
      LR16: {
        name: "Try again",
        lead: "Try to load this file’s changes again.",
        try: "Try again",
      },
      K33: {
        name: "Reply to this message",
        lead: "Starts a reply to exactly this agent message. A quote goes into the message field.",
        know: "With your message the agent gets the message's first sentence, at most 160 characters, so it knows what you are answering. Another press changes the quote.",
        try: "Reply",
      },
      K34: {
        name: "Quote",
        lead: "The agent message you are replying or replied to. Tapping it takes you to the message and highlights it for a moment.",
        know: "The quote shows the same excerpt the agent gets.",
      },
      K35: {
        name: "Remove quote",
        lead: "Removes the quote from the field. Your text stays.",
        try: "Remove",
      },
      K36: {
        name: "Next unread",
        lead: "Jumps to the next unread message. The number tells you how many unread messages are below. If you already read to the end elsewhere, it takes you there instead.",
        try: "Next unread",
      },
      K37: {
        name: "New while you were away",
        lead: "The messages you have not read elsewhere start here.",
      },
      K38: {
        name: "Mark unread",
        lead: "Marks this message and newer ones unread in every window.",
        try: "Mark unread from here",
      },
      CL01: {
        name: "Message from a link",
        lead: "Says the field's text came from a conversation link you pressed and has not been sent.",
        know: "Read the message before you press Send: whoever made the link wrote it. You can edit it freely.",
      },
      CL02: {
        name: "Remove the link's message",
        lead: "Clears the link's message from the field. Nothing is sent.",
        try: "Remove",
      },
      CL03: {
        name: "Add after your message",
        lead: "Adds the link's message after the text already in the field.",
        know: "Nothing is sent. You can edit the combined message before sending it.",
        try: "Add after",
      },
      CL04: {
        name: "Replace",
        lead: "Changes the field's text to the link's message.",
        know: "Your unfinished text in the field is removed.",
        try: "Replace",
      },
      CL05: {
        name: "Discard",
        lead: "Closes the link's message. Your own text stays in the field.",
        try: "Discard",
      },
      CL06: {
        name: "Open the setting",
        lead: "Opens the conversation links row in Settings, where you can allow links.",
        know: "If you allow links and close Settings, the link's message goes into this conversation's field. Without allowing, nothing changes.",
        try: "Open the setting",
      },
      CL07: {
        name: "Show the workspace again",
        lead: "Brings the hidden workspace back to the workspaces list.",
        know: "The conversation works the same even if the workspace stays hidden.",
      },
      CL08: {
        name: "Copy message",
        lead: "Copies the link's message to the clipboard.",
        try: "Copy",
      },
      CL09: {
        name: "Another workspace",
        lead: "Opens the same link as a new conversation in this workspace.",
        know: "The message goes into the field unsent, as if the link had pointed to this workspace.",
        try: "Start here",
      },
      V33: {
        name: "More notices",
        lead: "Shows the other notices for this conversation and draft.",
        know: "Normally two notices show, blockers first. Press again to collapse the stack.",
        try: "Show or hide other notices",
      },
      V34: {
        name: "Try again",
        lead: "Tries saving attachments again after an interrupted upload.",
        know: "Saved attachments appear in the draft. This does not send the message.",
      },
      V36: {
        name: "Attachment progress",
        lead: "The mark's ring and percentage show how much of the file has left.",
        know: "A shut door and Saved: the file is safe. Send waits for every attachment, and the message leaves only when you press it.",
      },
      V37: {
        name: "Cancel attaching a file",
        lead: "× stops uploading this file and removes it from the draft.",
        know: "Saved attachments stay in the message, and queued files continue.",
      },
      V35: {
        name: "Conversation notice",
        lead: "Shows what blocks work, is uncertain, is underway or has recovered.",
        know: "Conditions stay until they change. Refusals stay until the next attempt or dismissal.",
      },
      V32: {
        name: "Dismiss attachment notice",
        lead: "Hides the notice without changing your message or its attachments.",
        know: "If the attachments do not fit in one message, sending shows the warning again.",
      },
      V01: {
        name: "Message to the agent",
        lead: "Write what you want the agent to do; Enter sends, Shift+Enter starts a new line.",
        know: "The draft stays in this tab even if you switch conversations. In an empty field, ↑ brings waiting messages back to edit.",
      },
      V02: {
        name: "Attach",
        lead: "Attaches files or pictures from your own device to the message.",
        know: "You can also drag files into the field.",
      },
      V03: {
        name: "Commands",
        lead: "Lists the agent's commands and skills you can put at the start of a message.",
        know: "Typing / at the start of the field opens the same list.",
        try: "Open commands",
      },
      V04: {
        name: "File",
        lead: "Adds a reference to a workspace file, so the agent knows what you mean.",
        know: "Type @ in the field or press Ctrl+P to open the same folder tree inside the field. Tab marks files; Enter adds the marked files.",
        try: "Open files",
      },
      V38: {
        name: "Dictation time left",
        lead: "Shows how much longer the microphone listens during the final minute.",
        know: "A tone sounds one minute and ten seconds before the two-hour limit, and at the limit. Your text stays; you can continue after it.",
      },
      V39: {
        name: "The agent asks for permission",
        lead: "The agent has stopped to ask whether it may act on your connected account, for example delete something or share a calendar.",
        know: "The question takes the message field's place until you answer. A line in the conversation keeps your decision. The action runs only if you allow it.",
      },
      V67: {
        name: "Text to review",
        lead: "If the text is long, scroll inside the box.",
        know: "Read any warnings below the box before you decide.",
      },
      V44: {
        name: "Reopen the view",
        lead: "Opens the agent's original view again from the start.",
        know: "Choices made inside the view reset. If the view tries to open another page again, the same notice returns.",
        try: "Reopen the view",
      },
      V45: {
        name: "Page or source",
        lead: "An HTML file the agent offered shows as its page. Source and details shows it as text, with its type and size.",
        know: "The page is kept apart from Habitat and cannot reach the network. Downloading always gives the file as it is.",
      },
      V46: {
        name: "Answer",
        lead: "The agent is asking you to edit the text or write your own.",
        know: "Enter starts a new line. Ctrl+Enter or ⌘+Enter sends the text, and Esc cancels the answer.",
      },
      V47: {
        name: "Send",
        lead: "Returns the text in the field to the agent as your answer.",
      },
      V48: {
        name: "Cancel the question",
        lead: "Closes the question without sending the text to the agent.",
      },
      V49: {
        name: "Continue in a new conversation",
        lead: "Opens a fresh conversation in the same workspace. The agent's prepared prompt starts it.",
        know: "The previous conversation is archived only once the continuation is confirmed. Your draft is not sent.",
      },
      V50: {
        name: "Show opening prompt",
        lead: "Shows what the agent prepared. Reading it does not start a conversation.",
      },
      V51: {
        name: "Continue here",
        lead: "Dismisses the offer and leaves this conversation and your draft as they are.",
      },
      V52: {
        name: "Previous conversation",
        lead: "Opens the conversation where the agent wrote this opening message.",
      },
      V53: {
        name: "Reply",
        lead: "Quotes the view or file by name in the message field, so the agent knows what you're replying to.",
        know: "Keeps your draft. Nothing is sent until you send the message.",
        try: "Add quote",
      },
      V54: {
        name: "Who can see this?",
        lead: "The lock means only you, the people mean selected recipients, and the globe means a public link.",
        know: "Use the menu to change who can open this version.",
      },
      V55: {
        name: "Share or save",
        lead: "Applies the changes to the people list. People you remove can no longer open the output.",
        try: "Save your choices",
      },
      V56: {
        name: "Only you",
        lead: "Withdraws this output’s shares and turns off its public link if it has one.",
        try: "Withdraw shares",
      },
      V57: {
        name: "Shared with you",
        lead: "Opens the version another person on this server shared with you.",
      },
      V58: {
        name: "Public link",
        lead: "Publishes the output. Anyone with the link can open it without signing in.",
        try: "Publish",
      },
      V61: {
        name: "Shared with you",
        lead: "Opens what other people on this server have shared with you.",
        know: "Setup waits for you. You can go back to it from Outputs.",
      },
      V62: {
        name: "Setup",
        lead: "Takes you to setup, where you connect an AI account.",
        know: "What’s shared with you stays in Outputs whether or not you finish setup.",
      },
      V40: {
        name: "Allow",
        lead: "Lets the agent take the action it asked about.",
        know: "The permission covers this one action. The next one is asked separately.",
      },
      V41: {
        name: "Don't allow",
        lead: "Blocks the action. The agent is told you did not allow it and goes on without it.",
        know: "Nothing changes on the account.",
      },
      V42: {
        name: "Technical call",
        lead: "Shows which tool the agent would run, and with what.",
        know: "The identifiers are the service's own. The description above says the same in plain words.",
      },
      V43: {
        name: "Stop the agent",
        lead: "Stops the agent's work at once, including the open question.",
        know: "Stopping does not allow the action.",
      },
      V05: {
        name: "Dictate",
        lead: "Writes what you say into the field; tap to start, or hold while you speak.",
        know: "The text stays in the field for you to check, and Esc cancels. Without a dictation key, a press says where to get one.",
      },
      V06: {
        name: "Send",
        lead: "Sends the message to the agent.",
        know: "While the agent works, the same button sends it as steering or for after the work.",
        grey: "Grey while the field is empty.",
      },
      V07: {
        name: "Stop the agent",
        lead: "Stops the agent's work at once.",
        know: "What is done stays done: changes to files are not undone.",
      },
      V08: {
        name: "How the message goes",
        lead: "Chooses whether the agent gets your message during its work (Steer) or after it.",
        know: "Alt+Enter sends once the other way without changing the choice.",
      },
      V09: {
        name: "Background work",
        lead: "The badges above the field show workers and processes that carry on in the background.",
        know: "A badge is missing when nothing runs in the background.",
      },
      V10: {
        name: "Processes",
        lead: "Programs the agent started that stay running, such as a development server.",
        know: "A question mark means the state cannot be read right now, not that none run.",
      },
      V11: {
        name: "Workers",
        lead: "Workers the agent handed work to, or took over from another conversation.",
        know: "The agent can wait for a worker to finish and carry on by itself afterwards.",
        try: "Open workers",
      },
      V12: {
        name: "Worker marks",
        lead: "The same mark shows a worker’s state in the chip, list and sidebar.",
        know: "The outer ring means the agent is waiting. No ring does not prove it is not waiting: the worker being waited for is not always known.",
      },
      V13: {
        name: "Views and files",
        lead: "Everything the agent has offered in this conversation: views and files, newest first.",
        know: "When the agent offers the same file or folder again, the new version joins its row; a report of the same name from elsewhere gets its own. A row opens the item beside the conversation, and the same row closes it.",
        try: "Open the list",
      },
      V14: {
        name: "Offered item",
        lead: "A view or file the agent offered. The card opens it beside the conversation, and another press closes it.",
        know: "The corner icons publish the item, open it in a new tab and download it. Anyone who receives a public item's link can open it without signing in; a folder is shared whole.",
      },
      V15: {
        name: "Helpers",
        lead: "The robot icon opens your helpers. Each has a state mark beside it.",
        know: "Helpers wait after each round. Messages, landing rounds and stopping go through the main agent.",
        try: "Open helpers",
      },
      V16: {
        name: "Helper",
        lead: "Opens the helper's conversation to read. The row shows its task, rounds and latest report.",
        know: "Write to helpers through the main agent. Opening a report marks it as seen, without landing the work.",
      },
      V59: {
        name: "Reply with a model",
        lead: "Sends your model choice to the agent for this task only. Defaults stay as they are.",
        know: "A new worker doesn't resume the helper's conversation or change its report.",
      },
      V63: {
        name: "Choose another model",
        lead: "Opens the picker for models that can run workers. Nothing is sent until you press Send choice.",
        know: "Your choice is only for the blocked task. Defaults stay as they are.",
      },
      V64: {
        name: "Send",
        lead: "Puts the undelivered message back in line. The agent gets it when it is free.",
        try: "Send the message",
      },
      V65: {
        name: "Edit",
        lead: "Returns the message and any image to the message field. Nothing is sent until you send it from there.",
        try: "Return to the message field",
      },
      V66: {
        name: "Remove",
        lead: "Removes the undelivered message from the shared conversation. You can't undo this.",
        try: "Remove the message",
      },
      V60: {
        name: "See why in the conversation",
        lead: "A crossed-out ring means the helper's next round didn't start. This button takes you to the reason in the conversation.",
      },
      V17: {
        name: "Open item",
        lead: "Opens the view or file beside the conversation. Press again to close it.",
        know: "The list icon shows the kind of item; the time says when it was offered. Public items show their expiry.",
      },
      V18: {
        name: "Versions",
        lead: "Shows or hides earlier versions of the same view.",
        know: "The number counts all versions. The top row opens the latest one.",
      },
      V19: {
        name: "Show in the conversation",
        lead: "The speech bubble takes you to the message where the agent offered the item.",
      },
      V20: {
        name: "Public",
        lead: "The globe publishes the item by link or makes it private again.",
        know: "Anyone with a public link can open the item without signing in. Change its expiry from the date.",
        grey: "Publication details are being checked or a change is still in progress.",
      },
      V21: {
        name: "Expiry",
        lead: "Opens choices for how long the public link works.",
        know: "Opening the menu does not change the expiry.",
      },
      V22: {
        name: "Change expiry",
        lead: "Sets a new expiry for the public link.",
      },
      V23: {
        name: "Copy link",
        lead: "Copies the public address to your clipboard to share.",
        try: "Copy link",
      },
      V24: {
        name: "Open in a new tab",
        lead: "The diagonal arrow opens the item in its own browser tab.",
        know: "Opening it does not publish it.",
      },
      V25: {
        name: "Download",
        lead: "The downward arrow downloads the item to your device.",
        know: "The item on the server stays unchanged.",
        try: "Download item",
      },
      V26: {
        name: "Close list",
        lead: "Closes the views and files list without removing anything.",
        try: "Close list",
      },
      V27: {
        name: "Stop waiting",
        lead: "Stops the main agent's wait. The helper or worker keeps working.",
        know: "This wait will no longer wake the main agent when the work finishes.",
      },
      V28: {
        name: "The message was not sent",
        lead: "Tells you the attachments do not fit in one message, and how many and how large they are.",
        know: "One message holds 30 files and 100 MB in total. Remove attachments: once the rest fit, you can send the message.",
      },
      V29: {
        name: "Handle",
        lead: "Sends the agent a request to handle the ended workers' work.",
        know: "The agent can continue work or remove copies of work already kept elsewhere. It asks only if unlanded work needs your decision.",
      },
      V30: {
        name: "Ended",
        lead: "Opens or folds the rows that have ended.",
      },
      V31: {
        name: "Tell the agent",
        lead: "Sends the agent a request to handle this worker's work.",
        know: "The agent can continue work or remove a copy of work already kept elsewhere. It asks only if unlanded work needs your decision.",
      },
      B01: {
        name: "Browser",
        lead: "Shows what the agent did in your browser during this turn. Opened, it lists the pages, downloads and actions.",
        know: "When the agent needs your help, the card carries its request and Take control and do it. While you control, it has Give back. Afterwards it stays as the record, and only the newest browser card in the conversation keeps the button that opens the browser.",
      },
      B02: {
        name: "Browser mark",
        lead: "Shows on a conversation's row that its agent is using your browser or waits for you there.",
        know: "A window means the agent is working. A window with an exclamation mark means it is waiting: press the row to open the conversation and the page that needs you.",
      },
      B03: {
        name: "Open browser",
        lead: "Opens the browser as it is now without taking control, and starts it if needed.",
        know: "Only the newest browser card in the conversation has the button. It does not reload the old page or interrupt another agent's work.",
      },
      B04: {
        name: "Take control",
        lead: "Hands browser control to you. The agent waits meanwhile.",
        know: "A click or a key on the picture takes control the same way. When you are finished, press Done.",
        grey: "Control is still changing or the browser is unavailable.",
      },
      B05: {
        name: "Give back",
        lead: "Hands browser control back to the agent, which carries on.",
        know: "The remote clipboard is cleared. The view stays open, so you can keep watching.",
      },
      B06: {
        name: "Close browser",
        lead: "Closes the browser on the server and its tabs.",
        know: "The agent opens the browser again when it needs it. You can also open it from Your browser in the sidebar.",
      },
      B07: {
        name: "Your browser",
        lead: "Opens your browser on the server in the right-hand panel, and starts the browser if it is off.",
        know: "A window mark means the browser needs you. Press it to open the waiting page without switching conversations.",
      },
      B08: {
        name: "Close view",
        lead: "Closes the browser view. The agent carries on, and the browser keeps running on the server.",
        try: "Close view",
      },
      B09: {
        name: "Done",
        lead: "Gives the browser back to the agent, clears the remote clipboard and closes the view.",
        know: "Closing the view any other way while you are in control gives the browser back the same way.",
      },
      B10: {
        name: "More",
        lead: "Opens a menu: switching control, cut, copy and paste, closing a popup, and Close browser.",
        know: "The end of the menu says what the agent may use and, on a desktop, Chrome's own shortcuts.",
      },
      B11: {
        name: "Keyboard",
        lead: "Opens your phone's keyboard. Each character goes to the page as a keystroke.",
        know: "A password shows only in the page's own masked field. Press again to close the keyboard.",
      },
      B12: {
        name: "Turn",
        lead: "Shows who controls the browser, and whether the agent is mid-step or waiting for you.",
        know: "A solid frame means you are in control. A dashed one means the agent is.",
      },
      B13: {
        name: "Start browser",
        lead: "Starts the server browser in this open panel.",
      },
      B14: {
        name: "Show",
        lead: "Shows the place the agent pointed to in its reply.",
        know: "The Browser opens for viewing. If the item is a button, an explanation opens beside it without pressing it.",
      },
      B15: {
        name: "Show steps",
        lead: "Shows one instruction at a time beside the control you need.",
        know: "Guidance moves on when you do the step yourself. The agent doesn’t press anything for you.",
      },
      B16: {
        name: "Stop guidance",
        lead: "Closes the guide without undoing your choices or clearing your draft.",
      },
      B17: {
        name: "Show this step",
        lead: "Scrolls the control for this step back into view.",
      },
      B18: {
        name: "Browser waiting",
        lead: "The agent needs you in the browser. The mark opens the waiting page beside this conversation.",
        know: "Looking does not take control. To act on the page, press Take control.",
      },
      H01: {
        name: "Conversation's helper",
        lead: "Shows the helper's round state and whether its work has been landed.",
        know: "A branch marks unfinished or unconfirmed work; a check marks landed work. Archiving does not end the helper or land its work; a round in progress is interrupted if you agree.",
      },
      H02: {
        name: "Show branch",
        lead: "Opens the helper's branch details for inspection.",
        know: "Looking neither lands nor removes the work.",
      },
      L01: {
        name: "Search commands and skills",
        lead: "Narrows the list as you type; Enter puts the top one at the start of the message.",
      },
      L02: {
        name: "Skill",
        lead: "A way of working the agent knows, such as committing or fixing a test.",
        know: "A personal skill is yours; a project skill comes with this repository.",
      },
      L03: {
        name: "Command",
        lead: "A ready request template or one of the agent's own commands, run at the start of a message.",
        know: "A command that needs the terminal's menus cannot run from the browser; the list says so.",
      },
      L04: {
        name: "File row",
        lead: "A file in the workspace; choosing it adds its name to the message.",
        know: "Changed files come first, since they are the ones most often talked about.",
      },
      L05: {
        name: "Change mark",
        lead: "Shows how the file has changed: U new, M modified, D deleted.",
      },
      L06: {
        name: "Service and region",
        lead: "Shows which service and region provide these models.",
        know: "Services are grouped by how you pay. If a service is unavailable from this server, the reason appears below its name.",
      },
      L07: {
        name: "Model",
        lead: "A model the agent answers with; the most capable first, and its description tells what each is good for.",
      },
      L08: {
        name: "Older models",
        lead: "Also shows older models that are still available.",
      },
      L09: {
        name: "Thinking level",
        lead: "How much the model thinks before answering: higher is more thorough but slower.",
        know: "Only levels the model supports can be chosen.",
      },
      L10: {
        name: "Default model settings",
        lead: "Takes you to Settings, where you choose the default model for new conversations.",
      },
      L11: {
        name: "Choose",
        lead: "Uses the chosen model and level for this conversation.",
      },
      L12: {
        name: "AI settings",
        lead: "Opens the settings where you sign in to a model service or add a key.",
      },
      L13: {
        name: "/compact",
        lead: "Turns earlier messages into a summary to free space in the conversation.",
        know: "Runs immediately while the agent waits for your message. Earlier messages stay in history.",
      },
      L14: {
        name: "/new",
        lead: "Opens a new conversation in the same workspace.",
        know: "The current conversation is kept. Work in progress does not stop.",
        try: "Open a new conversation",
      },
      L15: {
        name: "Connect a service",
        lead: "Takes you to the place in the AI settings where you sign in to this subscription or add this key.",
        know: "Once it is connected, its models appear in the model picker.",
      },
      L16: {
        name: "Add a subscription or key",
        lead: "Opens the AI settings, where you connect another subscription or API key.",
      },
      L17: {
        name: "/reload",
        lead: "Pick up new skills, extensions and instructions in the same conversation.",
        know: "Works while the agent waits for your message. If jobs are running in the background, you decide whether to stop them.",
      },
      P01: {
        name: "Git state",
        lead: "The workspace's branch compared with the remote and the base branch, and the changed files.",
        know: "The panel only shows; changes to the branch go through the agent or the terminal.",
      },
      P02: {
        name: "Upstream branch",
        lead: "The remote's branch this branch pushes to and pulls changes from.",
        know: "↑ is not yet pushed, ↓ is incoming.",
      },
      P03: {
        name: "Not pushed",
        lead: "Commits that are on this machine but not yet in the remote.",
        know: "Ask the agent to push when you want them in the remote.",
      },
      P04: {
        name: "Incoming",
        lead: "Commits that are in the remote but not yet in this branch.",
        know: "The number is from the last fetch; Update state fetches again.",
      },
      P05: {
        name: "Base branch",
        lead: "The branch this one was made from, usually main.",
        know: "Ahead and behind say how far the two have drifted apart.",
      },
      P06: {
        name: "Ahead of the base",
        lead: "This branch's commits that the base branch does not have yet.",
        know: "They are the work that goes in when the branch is merged.",
      },
      P07: {
        name: "Behind the base",
        lead: "Commits that reached the base branch and are not in this branch yet.",
        know: "Ask the agent to bring them in if you need them before merging.",
      },
      P08: {
        name: "Changes",
        lead: "Files changed since the latest commit, and how many lines changed.",
        know: "The letter says how: M modified, U new, D deleted.",
      },
      P09: {
        name: "Update state",
        lead: "Fetches the remote's latest and reads the branch's state again.",
        know: "It changes neither the branch nor the files; ask the agent to bring changes in.",
      },
      P10: {
        name: "Details",
        lead: "The conversation's workspace, model, thinking level, control and start time.",
        know: "The copy buttons give each value exactly, for pasting into a terminal for example.",
      },
      P11: {
        name: "Conversation's model",
        lead: "Tells the conversation's model and thinking level and what they are good for.",
        know: "Nothing can be changed here. In the browser the model is chosen before the first message, at the left edge of the message box.",
      },
      P12: {
        name: "Guide",
        lead: "The chosen goal's steps and what you get, beside the conversation.",
        know: "Instructions, not progress: Habitat does not know which step the agent is at.",
      },
      P13: {
        name: "Width",
        lead: "Drag the edge to change how wide the conversation and the panel are.",
      },
      P14: {
        name: "Background tabs",
        lead: "Switches the panel between workers and processes.",
      },
      P15: {
        name: "Worker row",
        lead: "One worker: its task, how long it has run, and whether the agent waits for it. A press opens its view.",
        try: "Open the worker",
      },
      P16: {
        name: "Close",
        lead: "Closes the panel, menu or notice. Nothing changes.",
      },
      P17: {
        name: "Back to the conversation",
        lead: "Returns to the conversation you opened the context breakdown from.",
        try: "Go back",
      },
      P18: {
        name: "Context breakdown",
        lead: "Shows what the agent's memory in this conversation is made of and when it is compacted next.",
        know: "The Turns table shows how the context grew turn by turn. Looking changes nothing in the conversation.",
      },
      P19: {
        name: "Back",
        lead: "Reopens what was in this panel just before the current content.",
        try: "Go back",
      },
      P20: {
        name: "Conversation",
        lead: "Shows the conversation without closing the panel's content.",
        try: "Show conversation",
      },
      P21: {
        name: "Open questions",
        lead: "See how many questions need an answer. Open this row to find a draft left behind when a question closed.",
        know: "If Pi cannot continue without an answer, the row also shows the question holding it up.",
      },
      P22: {
        name: "Open questions",
        lead: "See which questions in this conversation still need an answer.",
        know: "Back returns to what was in the panel before the questions.",
      },
      P23: {
        name: "Reply",
        lead: "Quote the question in the message field. Write your answer and send it.",
        know: "Sending your answer clears this question from the list. Other questions stay open.",
        try: "Quote the question",
      },
      P24: {
        name: "Go to question",
        lead: "Takes you to the question so you can answer it there.",
        try: "Go to question",
      },
      P25: {
        name: "More details",
        lead: "Opens a page with the agent’s explanation and the ways you can answer.",
      },
      P26: {
        name: "List",
        lead: "Returns to the list of open questions.",
        try: "Return to the list",
      },
      P27: {
        name: "Answer option",
        lead: "Sends this answer. The question closes when the agent gets it.",
        know: "The row says what the choice would do. If you change your mind, send a message.",
      },
      P28: {
        name: "Answer in your own words",
        lead: "Opens a field where you can write or continue your own answer.",
      },
      P29: {
        name: "Send answer",
        lead: "Sends your written answer. The question closes when the agent gets it.",
        know: "Enter starts a new line. Ctrl/⌘+Enter sends. Esc closes the field without stopping the agent.",
      },
      P30: {
        name: "Prepared answer",
        lead: "Opens an answer the agent wrote in advance.",
      },
      P31: {
        name: "Output for this question",
        lead: "Opens the output this question refers to beside the conversation.",
      },
      P32: {
        name: "Open in a new tab",
        lead: "Opens this link or output in a new tab. The question stays open.",
      },
      P33: {
        name: "Ask for clarification",
        lead: "Opens a field where you can ask the agent for more information without answering the open question.",
      },
      P34: {
        name: "Ask",
        lead: "Sends your clarification request to the conversation. The question stays open.",
        know: "If the agent is busy, the request waits. You can’t take back a sent request.",
        try: "Send clarification request",
      },
      P35: {
        name: "Skills",
        lead: "Inserts the skill’s name at the cursor in your answer.",
        know: "Choosing a skill doesn’t run a command. The agent sees the mention when you send the answer.",
      },
      P36: {
        name: "Move to message field",
        lead: "Moves your unsent text and attachments into the message draft without sending them.",
        try: "Move to message field",
      },
      P37: {
        name: "Write a message",
        lead: "Returns to the conversation’s message field and keeps your question draft.",
        try: "Return to message field",
      },
      P38: {
        name: "Clarification",
        lead: "Opens or closes the agent’s reply to this clarification request.",
      },
      R01: {
        name: "Terminal",
        lead: "An ordinary command line in the workspace's folder, as your own user.",
        know: `Tab and Esc belong to the terminal; ${terminalShortcutHint} moves focus to the tabs and back.`,
      },
      R02: {
        name: "Terminal tab",
        lead: "One open terminal; the name says what is running in it.",
        know: "A dot means it waits at the prompt; otherwise a program is running.",
      },
      R03: {
        name: "End terminal",
        lead: "Closes the terminal and ends whatever runs in it.",
      },
      R04: {
        name: "New terminal",
        lead: "Opens another terminal in the same workspace, in a tab of its own.",
      },
      R05: {
        name: "Maximize",
        lead: "Gives the terminal the whole view; Restore size brings the conversation back.",
      },
      R06: {
        name: "Hide panel",
        lead: "Hides the terminal panel; the terminals keep running behind the Terminal button.",
        know: "On a phone this is the Back to conversation arrow.",
      },
      R07: {
        name: "Panel height",
        lead: "Drag the edge to move the line between the terminal and the conversation.",
      },
      R08: {
        name: "Terminal keys",
        lead: `A reminder: select text by dragging with Shift held, ${terminalCopyKey} copies and ${terminalPasteKey} pastes.`,
      },
      R09: {
        name: "Key row",
        lead: "The keys a phone keyboard lacks: Esc, Tab, Ctrl, Alt and the arrows.",
        know: "Ctrl and Alt stay down for the next key.",
      },
      R10: {
        name: "Selection",
        lead: "Copies the text selected in the terminal or puts it in the conversation's message field.",
        know: `${terminalCopyKey} copies the same.`,
      },
      R11: {
        name: "Address from the terminal",
        lead: "A program in the terminal asked to open a web address; the card shows where it leads.",
        know: "The address opens in a new tab only when you press. Dismiss closes the card.",
      },
      D01: {
        name: "Editor",
        lead: "Edit a workspace file beside the conversation. Use the path to switch files.",
        know: "In CodeMirror, the agent's changes appear in the open file. If they conflict, you choose what stays.",
      },
      D02: {
        name: "File path",
        lead: "Press a part of the path to browse that folder. Press the file name to see nearby files.",
      },
      D03: {
        name: "Save",
        lead: "Saves your changes to the file.",
        grey: "Grey when the file has no unsaved changes.",
      },
      D04: {
        name: "Editor full window",
        lead: "Gives the editor the whole window; Restore side by side brings the conversation back.",
      },
      D05: {
        name: "Close editor",
        lead: "Closes the editor; it asks first about unsaved changes.",
      },
      D06: {
        name: "Folder contents",
        lead: "Press a folder to browse it or a file to open it. The up row takes you to the parent folder.",
      },
      D07: {
        name: "New file in this folder",
        lead: "Enter a name for the new file.",
        know: "If the name is already in use, the existing file opens unchanged.",
      },
      D16: {
        name: "Create and open",
        lead: "Creates an empty file in this folder and opens it in the editor.",
      },
      D09: {
        name: "YAML and JSON preview",
        lead: "Shows nested data fully open, with lists as cards or bullets.",
        know: "The preview follows your edits. Return to Text to edit; invalid content appears as source.",
      },
      D10: {
        name: "Start page check",
        lead: "Shows whether your edited content can be displayed as a start page.",
        know: "An error names the field to correct. Checking does not save the page.",
      },
      D11: {
        name: "Preview presentation",
        lead: "Switches between the start page and a plain document without changing content.",
        try: "Switch presentation",
      },
      D12: {
        name: "Goal preview",
        lead: "Moves to the goal's guide below the preview.",
        know: "Does not start a conversation or send a request.",
        try: "See the goal guide",
      },
      D13: {
        name: "Goal guides",
        lead: "Shows the goal's steps and the starting request intended for the agent.",
        know: "Edit the guide in Text view. The preview does not run it.",
      },
      D14: {
        name: "Image size",
        lead: "Switches between the whole image and full-size detail.",
        know: "Scroll the image at full size. The file stays unchanged.",
        try: "Change image size",
      },
      D15: {
        name: "Read only",
        lead: "Shows a linked file or folder in the editor pane.",
        know: "The folder list shows one level. You cannot edit files in this view.",
      },
      D17: {
        name: "Back to the editor",
        lead: "Returns to the editor where you left off.",
        try: "Return to the editor",
      },
      D08: {
        name: "No file open",
        lead: "Open a file from the workspace path or from a file link in the conversation.",
      },
      W01: {
        name: "Worker",
        lead: "You are looking at a worker: an agent the main conversation gave a task, in its own worktree.",
        know: "Its work shows here, but you steer it through the main conversation.",
      },
      W02: {
        name: "To the main conversation",
        lead: "Goes back to the conversation this worker got its task from.",
        try: "Back to the main conversation",
      },
      W03: {
        name: "Agent and profile",
        lead: "Which agent and settings the worker does its work with.",
      },
      W04: {
        name: "Read only · ask through the main agent",
        lead: "You do not write to a worker directly; this takes you to the main conversation to ask about it.",
        try: "Ask the main agent",
      },
      W05: {
        name: "Main agent · task",
        lead: "The task the main agent gave the worker, word for word.",
      },
      PK01: {
        name: "Sign-in",
        lead: "The passkeys you use to sign in to this server.",
        know: "The this session mark identifies the key used for the current sign-in.",
      },
      PK02: {
        name: "Add a passkey",
        lead: "Opens the browser window where you choose where to save the key.",
        know: "You may need to confirm with an existing passkey first.",
      },
      PK03: {
        name: "Rename",
        lead: "Give the key a name you can identify in the list.",
        know: "The name does not change how the key works.",
      },
      PK04: {
        name: "Remove a passkey",
        lead: "Opens a removal question below this key.",
        know: "Removal signs out browsers that used it, including this one if it used the same key.",
        grey: "You cannot remove your last key. A device-link session cannot remove keys.",
      },
      PK05: {
        name: "Confirm change",
        lead: "Saves the change you chose for your passkeys.",
        know: "A removed key can no longer sign in.",
      },
      PK06: {
        name: "Sign in with a passkey",
        lead: "Opens the browser’s own passkey window.",
        know: "You can also use a key on another device through the browser’s choices.",
      },
      PK07: {
        name: "Sign in with your organization",
        lead: "Opens your organization’s sign-in page and then returns to Habitat.",
        know: "If you already use Habitat with the same verified email address, you’ll return to your existing account.",
      },
      M01: {
        name: "Search settings",
        lead: "Finds a setting by its name or a word from its description, across every page.",
      },
      M02: {
        name: "Close settings",
        lead: "Goes back to the view you opened Settings from.",
      },
      M03: {
        name: "Account",
        lead: "Your name and picture, Git identity, and signing out.",
      },
      M04: {
        name: "Devices",
        lead: "Sign in on a phone with a code, and see which devices are signed in.",
      },
      M05: {
        name: "Keys",
        lead: "Your account's public SSH and age keys, which an administrator needs for access or secrets.",
      },
      M06: {
        name: "AI",
        lead: "The default model, how the agent's work shows, and the subscriptions and keys that provide models.",
      },
      M07: {
        name: "Recap",
        lead: "When and with which model recaps are made, and how much they read and write.",
      },
      M08: {
        name: "Dictation",
        lead: "The key with which dictation writes your speech into the message field.",
      },
      M09: {
        name: "Code hosts",
        lead: "GitHub, Gitea and GitLab: where workspaces are cloned from and where agents push.",
      },
      M10: {
        name: "Data for agents",
        lead: "Email, calendars, contacts and files your agents may use.",
      },
      M11: {
        name: "Own machines",
        lead: "Your own computers that the agent can reach through Tailscale.",
      },
      M12: {
        name: "Appearance",
        lead: "The theme for this browser and the interface language for all your devices.",
      },
      M13: {
        name: "Editor",
        lead: "Which editor opens the workspace's files.",
      },
      M14: {
        name: "Storage",
        lead: "How much space you use, and the trash that deleted workspaces are restored from.",
      },
      M15: {
        name: "Experimental features",
        lead: "Features still in the works that you can turn on yourself.",
        know: "They may change or go away; they are off by default.",
      },
      M16: {
        name: "Server administration",
        lead: "Administrator pages: settings that apply to everyone on the server.",
      },
      M17: {
        name: "Server",
        lead: "The server's name, default language, AI settings and running version.",
      },
      M31: {
        name: "Server location",
        lead: "Choose whether the server is in mainland China. This sets the default account region for new users when a service offers a choice.",
      },
      M32: {
        name: "Model world",
        lead: "Choose which AI accounts new users are offered. Models already in use stay as they are.",
        grey: "In mainland China you can choose only Chinese models.",
      },
      M33: {
        name: "Save",
        lead: "Saves the location and model world for the whole server.",
        know: "If the current suggestion or site key is outside the chosen model world, change it first.",
      },
      M34: {
        name: "Change in Server settings",
        lead: "Opens the server settings where the administrator chooses the location and model world.",
      },
      M35: {
        name: "Site key provider",
        lead: "Choose the service and region you got the shared site key from.",
      },
      M36: {
        name: "Account region",
        lead: "Choose the region your subscription or key comes from. The server location sets the default.",
      },
      M37: {
        name: "Read again",
        lead: "Reads the AI settings again without saving anything.",
      },
      M38: {
        name: "Open the provider's site",
        lead: "Opens the provider's site for the selected region in a new tab.",
      },
      M39: {
        name: "Connect with a key",
        lead: "Opens the key dialog for this provider. Choose the region first if the provider has more than one.",
      },
      M40: {
        name: "Other providers",
        lead: "Open the list to see why these providers are not in the quick choices.",
        know: "The server's default does not stop you from using your own account. Some providers do not work from a server in Mainland China, though.",
      },
      M41: {
        name: "Account region and plan",
        lead: "Choose the region you got your key from and, if asked, the plan. Changing your choice clears the key field.",
      },
      M42: {
        name: "Save key",
        lead: "Connects the key for this provider and region. If there is already a key for that route, the new one replaces it.",
      },
      M43: {
        name: "Remove",
        lead: "Opens a confirmation before removing this key. The key is still in use.",
      },
      M44: {
        name: "Remove key",
        lead: "Removes the key from Habitat. The key stays in your account with the provider.",
      },
      M45: {
        name: "Provider website",
        lead: "Opens the provider's website for the selected region in a new tab.",
      },
      M46: {
        name: "Subscription with a key",
        lead: "The provider bills you for a subscription. Connect it with the key issued for the plan, not an ordinary API key.",
      },
      M47: {
        name: "Key",
        lead: "Paste the key for the selected provider and region. After saving, the full key is not shown.",
      },
      M48: {
        name: "Check again",
        lead: "Checks the providers and connections again. Nothing is saved.",
      },
      M49: {
        name: "Sign in with a subscription",
        lead: "Starts sign-in for this provider. The provider bills you for the subscription.",
      },
      M50: {
        name: "SuperGrok",
        lead: "SuperGrok subscriptions are not offered. You can connect Grok with an API key if it works from this server.",
      },
      M51: {
        name: "Confirm sign-in",
        lead: "Submits your sign-in details. If the provider accepts them, the subscription shows as connected.",
      },
      M52: {
        name: "Cancel",
        lead: "Closes the dialog without changing your connection.",
      },
      M53: {
        name: "Qwen Token Plan",
        lead: "You can connect one plan per region. To switch plans in the same region, remove the current key first.",
      },
      M18: {
        name: "Integrations",
        lead: "Which services people can use on this server.",
      },
      M19: {
        name: "AI key",
        lead: "A shared key for people without a subscription or key of their own.",
      },
      M20: {
        name: "Dictation key",
        lead: "A shared dictation key for everyone without their own.",
      },
      M21: {
        name: "Onboarding",
        lead: "What a new person goes through on first sign-in, and how it looks to them.",
      },
      M22: {
        name: "Users and access",
        lead: "Who may sign in, the people who have joined, and shared links.",
      },
      M54: {
        name: "Invite",
        lead: "Opens the form for inviting someone to this server.",
      },
      M55: {
        name: "Create invitation link",
        lead: "Creates a single-use invitation link valid for 72 hours.",
        know: "Copy the link before closing it. It won't be shown again.",
      },
      M56: {
        name: "Revoke invitation",
        lead: "Stops anyone joining with this unused invitation link.",
        know: "If someone already used it, remove that person instead.",
      },
      M95: {
        name: "Sign in",
        lead: "Asks Antigravity for a link to sign in at Google.",
      },
      M96: {
        name: "Open Google sign-in",
        lead: "Opens Google in a new tab. Come back here when you have the one-time code.",
      },
      M97: {
        name: "Confirm code",
        lead: "Sends the one-time code to Antigravity so it can finish signing in.",
      },
      M98: {
        name: "Cancel",
        lead: "Stops this Antigravity sign-in attempt. You can start again from the same setting.",
      },
      M99: {
        name: "Sign out",
        lead: "Signs Antigravity out on this server and interrupts running Antigravity conversations.",
      },
      M100: {
        name: "Open Antigravity sign-in settings",
        lead: "Takes you to the setting where you can sign in to Antigravity.",
      },
      M101: {
        name: "One-time code",
        lead: "Paste the code Google shows you, not your password.",
      },
      M102: {
        name: "Subscription warning triangle",
        lead: "This subscription is for chat only. The triangle shows the restriction without opening the connection dialog.",
        know: "You can also see the explanation by tabbing to the subscription name. The connection dialog lists what the subscription supports before you save.",
        try: "Show restriction",
      },
      M23: {
        name: "Disk space",
        lead: "The home directories' disk and each person's storage limit.",
      },
      M24: {
        name: "Edit Git identity",
        lead: "Sets the name and email that go into your and your agents' commits.",
      },
      M83: {
        name: "Ask an agent to clean up",
        lead: "Opens a request built from your selections in a new conversation's composer.",
        know: "You can edit the request before sending it. Nothing is cleaned up yet.",
        try: "Open the request",
      },
      M84: {
        name: "Show details",
        lead: "Shows the group's folders and their sizes.",
        know: "You can select individual cache and build folders. Other groups are read-only.",
        try: "Show or hide folders",
      },
      M85: {
        name: "Default model consequences",
        lead: "Shows which schedules the default might affect. A schedule or workspace model overrides this default.",
        know: "The default changes only when you confirm. Cancel returns to the current model.",
      },
      M86: {
        name: "Make default",
        lead: "Saves this model as the default. It supports chat only.",
        know: "Schedules that inherit it may pause at their next run. Work already running continues.",
      },
      M87: {
        name: "Open schedule",
        lead: "Opens this schedule. You can give it its own model without changing the default.",
        try: "Open schedule",
      },
      M88: {
        name: "Chat only",
        lead: "You can use a model on this plan in your own conversation, but not for a worker, a helper round, or a schedule.",
        know: "The model also doesn't generate icons or recaps in the background.",
      },
      M25: {
        name: "Version",
        lead: "The server's Habitat version, and whether this tab is up to date with it.",
        know: "If not, reloading the page brings the new version.",
      },
      M26: {
        name: "Conversations",
        lead: "How many conversations may work at once, for everyone and per person.",
      },
      M27: {
        name: "Settings",
        lead: "On a phone, returns to the list of settings or to the search results.",
      },
      M28: {
        name: "Your settings",
        lead: "Returns from administration to your own settings.",
      },
      M29: {
        name: "Sounds",
        lead: "The attention sound: whether it plays, which sound and length, when it stays quiet, workspaces' own sounds and this device's mute and volume. With several devices, it plays only on the device used last.",
        know: "Experimental. The sound plays once when a conversation moves to Your turn. Pressing a tile plays the sound and chooses it; listening plays even when sounds are off.",
      },
      M30: {
        name: "Risky features",
        lead: "Features that open a route to your agent from outside Habitat, which you allow yourself.",
        know: "Off by default. Only you can allow them here; your agent cannot. Turning one off takes effect at once on all your devices.",
      },
      RK01: {
        name: "Allow…",
        lead: "Opens a warning that says what the feature allows and to whom.",
        know: "The feature turns on only when you confirm it in the window.",
      },
      RK02: {
        name: "Turn off",
        lead: "Turns the feature off at once on all your devices.",
        know: "It does not ask for confirmation. You can allow it again later through the warning.",
      },
      RK03: {
        name: "Allow",
        lead: "Allows the feature for your account on all your devices.",
        know: "The row then shows when you allowed it. You can turn it off at any time.",
      },
      RK04: {
        name: "Cancel",
        lead: "Closes the warning; the feature stays off.",
        try: "Close the warning",
      },
      AS07: {
        name: "Silent sounds",
        lead: "Shows every reason this device is quiet.",
        know: "Each reason has its own fix. Night follows the device's local clock, not its dark theme.",
      },
      AS08: {
        name: "Turn off night quiet",
        lead: "Turns night quiet off on all your devices, including future nights.",
        know: "Turn it back on with Quiet at night. Device mute stays unchanged.",
      },
      AS09: {
        name: "Change hours",
        lead: "Takes you to the night start and end times.",
        try: "Show night settings",
      },
      AS10: {
        name: "Turn sounds on",
        lead: "Restores attention sounds on all your devices.",
        know: "Device mute and night quiet stay unchanged. You can turn sounds off again with Sounds.",
      },
      AS11: {
        name: "Unmute",
        lead: "Unmutes this device only.",
        know: "Night quiet and the all-device Sounds choice stay unchanged. You can mute this device again on the Sounds row.",
      },
      AS01: {
        name: "Sounds on this device",
        lead: "Mutes the attention sound in this browser only, or brings it back.",
        know: "Below the row is the main reason for silence; every reason with its fix is in Settings › Sounds. Device mute affects only this browser; sounds and night quiet choices affect all your devices.",
      },
      AS12: {
        name: "Sound settings",
        lead: "Opens Settings › Sounds, which lists every reason for silence and its fix.",
      },
      AS02: {
        name: "Device quiet",
        lead: "A mark on the account picture: this device is muted.",
        know: "Bring the sound back on the Sounds row of the account menu or in Settings.",
      },
      AS03: {
        name: "Workspace settings",
        lead: "The workspace's icon, name and sound in one strip.",
        know: "Experimental. While it shows, the strip is the one place to change them.",
      },
      AS04: {
        name: "Icon",
        lead: "Opens the workspace icon choice: automatic, letters or an emoji.",
        know: "Below it says where the icon comes from. A choice is saved to the workspace's settings file at once.",
      },
      AS05: {
        name: "Name",
        lead: "Changes the workspace's display name right in its box.",
        know: "Enter or a click elsewhere saves, Esc cancels. The folder stays the same, and an empty name brings back the folder's name.",
      },
      WM01: {
        name: "Workspace model",
        lead: "Choose the model and thinking level for new conversations in this workspace.",
        know: "The choice is yours alone. When the workspace has no choice, your personal default applies.",
      },
      WM02: {
        name: "Use my personal default",
        lead: "Clears the workspace model choice. Existing conversations keep their models.",
      },
      AS06: {
        name: "Workspace sound",
        lead: "Chooses the sound that plays when a conversation in this workspace finishes.",
        know: "A press chooses and plays, ▶ plays without choosing. Same as the default follows the sound in Settings.",
      },
      M70: {
        name: "Atlassian",
        lead: "Connect Jira and Confluence with your own account.",
        know: "Choose requested permissions. The connection shows the actual grant, which may be broader than requested.",
      },
      M71: {
        name: "Request for your administrator",
        lead: "Copy the full request and give it to your administrator.",
        know: "Habitat sends nothing. Waiting alone does not mean an administrator is reviewing the request.",
      },
      M73: {
        name: "Atlassian sign-in",
        lead: "Starts sign-in or completes it with the return URL you pasted.",
        know: "Changing the level removes the previous sign-in before requesting a new grant.",
      },
      M74: {
        name: "Requested permissions",
        lead: "Choose read or read and write before signing in.",
        know: "The choice does not change the connection yet. Check granted permissions after sign-in.",
      },
      M75: {
        name: "Remove Atlassian connection",
        lead: "Removes this connection's sign-in from agents' use.",
        know: "Jira issues and Confluence pages are not deleted. You can connect the account again.",
      },
      M76: {
        name: "Trello",
        lead: "Connect Trello boards and cards with your own account.",
        know: "Each connection is its own sign-in. It shows the actual grant, which may be broader than requested.",
      },
      M77: {
        name: "Add another Trello connection",
        lead: "Adds a new Trello sign-in, for example for another Workspace.",
        know: "Your existing connections stay as they are.",
      },
      M78: {
        name: "Request for your administrator",
        lead: "Copy the full request and give it to your administrator.",
        know: "Habitat sends nothing. Only an administrator can reliably limit Trello to reading.",
      },
      UA01: {
        name: "A person's row",
        lead: "The login and one status line. Opens the person's details and actions in place: role, restoring access and Remove….",
        know: "Default repositories the onboarding could not hand over show on the row as a count; their names open in the details.",
      },
      UA02: {
        name: "Remove…",
        lead: "Asks whether only the access goes or the whole person. The default is only the access.",
        know: "Only access: the person cannot sign in, the Unix account is locked (SSH and background work end unless you keep the account usable), the files stay and access can be restored. The whole person: services and links end and the home directory is deleted, in 14 days or now, once the login is typed.",
      },
      MP01: {
        name: "People in the conversation",
        lead: "Shows who is in your conversation and who is here. Opens the panel where you change what they may do.",
        know: "The agent, model, quota and connections are yours. The agent answers a participant without tools until you let it continue.",
      },
      MP02: {
        name: "Invite",
        lead: "Invite someone who has signed in to this server.",
        know: "The person sees the conversation only after joining. The picker lists everyone who has signed in here.",
      },
      MP03: {
        name: "Give full rights",
        lead: "The agent answers their messages with the same tools as yours.",
        know: "The agent then acts as your user: your files, GitHub, connected services and own machines. The confirmation lists what you lend.",
      },
      MP04: {
        name: "Take rights back",
        lead: "Makes them a participant again at once. A run in progress continues as text only.",
        know: "Processes are not stopped by themselves. A card lists them for stopping.",
      },
      MP05: {
        name: "Remove from conversation",
        lead: "They no longer see the conversation or write in it.",
        know: "A waiting request stays for you to decide. You can invite them again.",
      },
      MP06: {
        name: "Stopped request",
        lead: "The agent answered a participant with text only. Decide whether it may continue with your tools.",
        know: "Allow all lets the agent continue, Approve one by one asks about each tool call, and Don't allow leaves the request undone.",
      },
      MP07: {
        name: "Tool call approval",
        lead: "Shows the whole call before it runs.",
        know: "Allow runs this call, Don't allow blocks it, and Allow all lets the rest of this run's calls through without asking.",
      },
      MP08: {
        name: "Rights taken back",
        lead: "Shows the run in progress and the processes after you took rights back or removed a participant.",
        know: "Nothing is stopped by itself. Stop only what you recognise as their request.",
      },
      MP09: {
        name: "Shared with you",
        lead: "Conversations other people on this server invited you to.",
        know: "Until you join, an invitation shows only who invited you and the conversation's name.",
      },
      MP10: {
        name: "Turn mode",
        lead: "Says whether the agent answers you with text only or may use tools, and which of your requests wait for the owner.",
        know: "The owner's server decides the mode. You can cancel your waiting messages before the agent gets them.",
      },
      MP11: {
        name: "Join",
        lead: "You join the conversation and see all of it.",
        know: "The agent belongs to the person who invited you: their model, quota and connections.",
      },
      MP12: {
        name: "Stop the turn",
        lead: "Stops the agent's turn in progress, whoever started it.",
      },
      TS02: {
        name: "Teams",
        lead: "Manage the signature on your agent’s Teams messages for each Microsoft account.",
      },
      TS01: {
        name: "Agent signature",
        lead: "Choose whether Habitat adds a signature to Teams messages from this account. You can write your own words.",
        know: "Turning the signature off keeps your wording.",
      },
      FP01: {
        name: "Folder on the server",
        lead: "See this Microsoft account’s pinned folder and its status.",
        know: "Add a folder or open the stop options. Hiding the experiment does not stop syncing.",
      },
      FP02: {
        name: "Choose a folder",
        lead: "Browse libraries and folders or check how much room the selected folder needs.",
        know: "Browsing does not start the copy.",
      },
      FP03: {
        name: "Confirm the folder action",
        lead: "The button confirms what the dialog shows: start or resume copying, stop syncing, or archive.",
        know: "Existing cloud files are not deleted or replaced.",
      },
      FP04: {
        name: "Resume copy…",
        lead: "Open the option to resume the interrupted copy.",
        know: "Files already copied are checked instead of downloaded again.",
      },
      FP05: {
        name: "Check the cloud…",
        lead: "Open the check for an upload with an unknown outcome.",
        know: "The check compares the cloud file with the version sent. It won’t resend the file.",
      },
      FP06: {
        name: "Archives…",
        lead: "Find this connection’s archived folders on the server.",
        know: "The paths are shown even if you didn’t get a reply when you archived the folder.",
      },
      FP07: {
        name: "Recover edits…",
        lead: "See the paths to separate files and how to move them somewhere safe.",
        know: "Opening the instructions doesn’t move any files.",
      },
      FP08: {
        name: "Check the cloud",
        lead: "Check whether the version sent is in the cloud.",
        know: "If the content can’t be verified, the upload outcome stays unknown.",
      },
      FP09: {
        name: "Sign in again",
        lead: "Renew the sign-in for this Microsoft account.",
        know: "If the folder still won’t open, check the account’s folder permissions in Microsoft.",
      },
      FP10: {
        name: "Open Storage",
        lead: "See how much server storage is free and what’s using it.",
        know: "Opening Storage doesn’t delete files. You can return to choose a folder or resume a copy that stopped.",
      },
      M80: {
        name: "Trello sign-in",
        lead: "Starts sign-in or completes it with the return URL you pasted.",
        know: "Trello asks at sign-in which Workspace the connection may reach.",
      },
      M81: {
        name: "Requested permissions",
        lead: "Choose read or read and write before signing in.",
        know: "Trello may grant more than requested. Check the actual grant after sign-in.",
      },
      M82: {
        name: "Remove Trello connection",
        lead: "Removes this connection's sign-in from agents' use.",
        know: "Boards and cards are not deleted. Your other Trello connections stay.",
      },
      M89: {
        name: "Usage",
        lead: "See your AI subscription usage and the use of server keys in your conversations.",
        try: "Open Usage",
      },
      IP01: {
        name: "IPRally",
        lead: "Connect IPRally patent search for your agents with your own IPRally account.",
        know: "The agent searches and reads but changes nothing in IPRally. Results are research material, not a legal opinion.",
      },
      IP02: {
        name: "Request to the IPRally administrator",
        lead: "Preview or copy the request and give it to your company's IPRally administrator.",
        know: "MCP use needs a licence and access granted by the administrator. Habitat sends nothing.",
      },
      IP03: {
        name: "IPRally sign-in",
        lead: "Starts the sign-in or finishes it with the return address you paste.",
        know: "You sign in with your own IPRally account. The sign-in is yours alone; other people on the server do not see it.",
      },
      IP04: {
        name: "Remove IPRally connection",
        lead: "Removes the IPRally sign-in from agents' use.",
        know: "Work you saved in IPRally is not deleted. You can connect the account again.",
      },
      IP06: {
        name: "Having trouble?",
        lead: "Choose the help that fits what happened. Opening help doesn't start a new sign-in.",
      },
      IP07: {
        name: "Start over or try again",
        lead: "Starts a new IPRally sign-in. The address from the previous sign-in won't work for the new one.",
      },
      IM01: {
        name: "Sending settings",
        lead: "Opens this account’s sending server and sign-in settings.",
        know: "The sign-in for reading mail stays the same.",
      },
      IM03: {
        name: "Save",
        lead: "Checks the sending login and saves the settings if they work.",
        know: "The check does not send mail.",
      },
      IM02: {
        name: "Use a separate sending login",
        lead: "Shows the username and password fields for the sending server.",
        know: "Select this if the sending server uses a different username or password.",
      },
      IP05: {
        name: "Sign-in validity",
        lead: "Shows until when access lasts and whether it renews by itself.",
        know: "Renewable access is renewed the next time an agent uses the connection. If the service no longer accepts it, the card asks you to sign in again.",
      },
      SL01: {
        name: "Slack",
        lead: "Let your agent read channels and messages in the Slack workspace you connect.",
        know: "Your agent can see what the read permissions allow, including direct messages. It can’t send messages.",
      },
      SL02: {
        name: "Verify token",
        lead: "Shows which Slack workspace and user the token belongs to.",
        know: "Verification doesn’t connect the workspace yet. Tokens with permissions beyond the allowed read scopes are refused.",
      },
      SL03: {
        name: "Connect workspace",
        lead: "Connects the verified Slack workspace for reading.",
        know: "Start a new conversation to use the Slack tools.",
      },
      SL04: {
        name: "Disconnect",
        lead: "Stops your agent from reading this workspace through Habitat.",
        know: "To revoke the token itself, do that separately in Slack.",
      },
      PM01: {
        name: "Protected Microsoft connection",
        lead: "A Microsoft account whose sign-in the agent never sees. The agent gets only what you have allowed.",
        know: "This applies to every program running under your user account: conversations, workers and the shell.",
      },
      PM02: {
        name: "Connecting",
        lead: "Opens a window that takes you on to Microsoft's sign-in page. At first the agent may not do anything.",
      },
      PM03: {
        name: "Signing in to Microsoft",
        lead: "Takes you to Microsoft's own page and brings you back here.",
        know: "Signing in again with the same account keeps your choices.",
      },
      PM04: {
        name: "Service status",
        lead: "Check mark: allowed. Slash: blocked. Lock: not granted by Microsoft. Triangle: not in use. Press to see what the agent gets from the service.",
      },
      PM05: {
        name: "Agent access",
        lead: "Shows how many operations are allowed. Press to open the choices.",
      },
      PM06: {
        name: "Allow or block",
        lead: "The change takes effect immediately. Blocking also stops calls already under way.",
        know: "A request Microsoft has already received can't be taken back, and what was already fetched into a conversation stays there.",
      },
      PM07: {
        name: "Disconnect",
        lead: "Opens the confirmation to disconnect.",
      },
      PM08: {
        name: "Confirm disconnect",
        lead: "Removes the sign-in and your choices from this server. Your files are not touched.",
        know: "The app may still be listed among your Microsoft account's apps. You can remove it there.",
      },
      PM09: {
        name: "Check status",
        lead: "Reads the connection's status again.",
      },
      PM10: {
        name: "Microsoft connection window",
        lead: "Connecting, the agent's choices, or disconnecting. Closing it doesn't undo choices already made.",
      },
      PM11: {
        name: "Settings for a blocked call",
        lead: "Takes you to the connection's settings, where you can change the choice or sign in again.",
      },
      MG01: {
        name: "Messaging app",
        lead: "Signal or WhatsApp as a linked device: the agent can read the chats you choose and send messages to them in your name.",
        know: "The connection is unofficial. The status says whether it is working, connecting, temporarily unavailable or needs the operator.",
      },
      MG02: {
        name: "Connect with a QR code",
        lead: "Shows a code to scan under Linked Devices on your phone. A new code invalidates the previous one.",
        know: "Only this sign-in sees the code. Signing out cancels a pending connection; if the device linked first, it appears here and you can disconnect it.",
      },
      MG03: {
        name: "Code validity",
        lead: "The code is valid for a short time. When it runs out, ask for a new code.",
      },
      MG04: {
        name: "Chosen chats",
        lead: "The agent sees only the direct chats you choose. Nothing is chosen at first.",
        know: "Groups can't be chosen. The choice applies to every program running under your user account.",
      },
      MG05: {
        name: "Save choices",
        lead: "Applies your choices. If they changed in another tab, nothing changes and you see the current list.",
      },
      MG06: {
        name: "Disconnect",
        lead: "Opens the confirmation to disconnect. Works even when the status can't be read.",
      },
      MG07: {
        name: "Confirm disconnect",
        lead: "Deletes the device data and choices on this server and stops new read and send requests.",
        know: "Also remove Open Habitat from Linked Devices on your phone.",
      },
      MG08: {
        name: "Read status again",
        lead: "Tries to read the connection status again.",
      },
      MG09: {
        name: "Messaging app dialog",
        lead: "Connecting, choosing chats or disconnecting. Cancel closes the dialog and cancels a pending code.",
      },
      MG10: {
        name: "Search chats",
        lead: "Narrows the list. In Signal, search by contact name, Signal profile name, or at least three digits.",
        know: "Searching doesn't change choices, even if they aren't in the results.",
      },
      MG11: {
        name: "Observed message time",
        lead: "Show chats with a message seen in the last 7 or 30 days.",
        know: "Chats with no observed time can still be active. Find them under No observed time.",
      },
      MG12: {
        name: "Select all matches",
        lead: "Selects the chats that match now. Earlier choices stay selected, and new matches aren't added automatically.",
        know: "You can deselect individual chats before saving.",
      },
      MG13: {
        name: "Undo",
        lead: "Reverses the last bulk selection. Other choices stay selected.",
      },
      MG14: {
        name: "Deselect chat",
        lead: "× deselects this chat. The change only takes effect when you save.",
        know: "When two chats have the same name, look for the last digits of the number, if known.",
      },
      MG15: {
        name: "Saved chats",
        lead: "Shows saved choices. When two chats have the same name, look for the last digits of the number, if known.",
      },
      MS01: {
        name: "Organizations",
        lead: "Shows the organizations whose people can connect Microsoft 365 on this server.",
        know: "The number says how many there are. In the dialog you add one, get its approval message or remove it.",
      },
      MS02: {
        name: "Levels",
        lead: "Shows Microsoft 365's levels and their apps.",
        know: "The number says how many of the four levels are set. With one missing, the button asks for attention and the dialog sets the rest.",
      },
      MS03: {
        name: "Approval",
        lead: "Shows the message and links with which the organization's administrator approves the apps.",
        know: "The server cannot see whether the organization has approved. The first sign-in shows it.",
      },
      MS04: {
        name: "Remove organization",
        lead: "Asks whether to take the organization off the list.",
        know: "Nothing is removed yet: the confirmation says what removing does.",
      },
      MS05: {
        name: "Remove",
        lead: "Stops the organization's Microsoft connections on this server.",
        know: "Nothing is revoked at Microsoft and files stay. Adding the organization back resumes the connections without a sign-in.",
      },
      MS06: {
        name: "Add organization",
        lead: "Adds an organization's name and tenant ID to the list.",
        know: "The name is visible to everyone on this server. After saving you get a message for the organization's administrator.",
      },
      MS07: {
        name: "Add",
        lead: "Saves the organization to the list.",
        know: "Its people can connect once the organization's administrator has approved the apps.",
      },
      MS08: {
        name: "Connect organization",
        lead: "Connects Microsoft 365 to this organization's data.",
        know: "As a guest, you sign in with your own work account. Each organization is its own connection and card.",
      },
      MS09: {
        name: "Organization",
        lead: "Choose which organization's data the connection brings to agents.",
        know: "One address can connect several organizations' data, each as its own card.",
      },
      MS10: {
        name: "Teams messages",
        lead: "Choose whether the approval links also ask to read Teams chats and channels.",
        know: "Without it mail and files work, and Teams shows as not approved on people's cards.",
      },
      MS11: {
        name: "Saved",
        lead: "Shows the saved levels and whether they are own or shared apps.",
        know: "Habitat cannot see Entra approvals and does not try to sign in. Use Levels to resume an interrupted guide.",
      },
      MS12: {
        name: "When you save",
        lead: "Shows the app and organization details Habitat will save or has already saved.",
        know: "Saving does not change Entra settings or grant administrator approval.",
      },
      MS13: {
        name: "Copy directory ID",
        lead: "Copies the directory ID for Entra's allowed tenants list.",
        know: "Copying does not change either the Habitat or Entra list.",
        try: "Copy directory ID",
      },
      MS14: {
        name: "Calendar reading",
        lead: "Lets the agent read your own calendar, including private events. It cannot change events.",
        grey: "A lock means your organization has not granted calendar read access.",
      },
      MS15: {
        name: "Message for the administrator",
        lead: "Shows the ready request for Microsoft's administrator.",
        know: "The message is copied as it is. Habitat does not send it itself.",
      },
      MS16: {
        name: "Let an agent handle it",
        lead: "Opens a conversation where an agent handles the approval.",
        know: "It first cancels the running sign-in, because that would block the agent's sign-in. Shown only while an agent is available.",
        try: "Let an agent handle it",
      },
      MS17: {
        name: "Show the message",
        lead: "Shows the ready message and link for the administrator.",
        know: "You can copy the message or only the link.",
      },
      MS18: {
        name: "Open the approval page",
        lead: "Opens Microsoft's approval page in a new tab.",
      },
      MS19: {
        name: "Back to the code or start over",
        lead: "Returns to the sign-in dialog.",
      },
      MS20: {
        name: "Close the sign-in dialog",
        lead: "Closes the dialog and cancels a sign-in in progress.",
      },
      MS21: {
        name: "Open the conversation",
        lead: "Opens the created conversation to which the task could not be confirmed as sent.",
      },
      N01: {
        name: "Workspace source",
        lead: "Choose whether to clone the workspace from an existing repository or create a new empty folder.",
      },
      N02: {
        name: "Search repositories",
        lead: "Narrows the list by name. Type owner/repo to look up any other repository.",
      },
      N03: {
        name: "Updated",
        lead: "Shows only the repositories that changed in the chosen period.",
      },
      N04: {
        name: "Repository",
        lead: "Selects the repository and shows its details. Nothing is cloned yet.",
        know: "The row shows the latest change and the size; a lock means a private repository.",
      },
      N05: {
        name: "Owner",
        lead: "Repositories grouped by owner: your own, your groups' and those you collaborate on.",
      },
      N06: {
        name: "Show all",
        lead: "Shows every repository in the group; Show less shortens the list again.",
      },
      N07: {
        name: "Repository details",
        lead: "The selected repository before cloning: its size, default branch and where it will go.",
        know: "If the repository is already a workspace, you can open it from here.",
      },
      N08: {
        name: "Cloning",
        lead: "Choose the full history or a light clone that fetches old file versions only when needed.",
        know: "A light clone is faster and smaller, but some ways of looking at history need a connection.",
      },
      N09: {
        name: "Clone as a workspace",
        lead: "Starts cloning. The finished repository shows up as a workspace.",
        know: "GitHub repositories use the connected GitHub account. Cloning continues if you leave the page.",
      },
      N10: {
        name: "Clones",
        lead: "Clones under way, queued and recently ended.",
        know: "Cloning continues if you leave the page; the finished workspace appears among your workspaces.",
      },
      N11: {
        name: "Cancel or remove",
        lead: "Cancels a clone, takes it off the queue or removes an unfinished folder.",
        know: "Habitat removes the unfinished folder when it can do so safely; the notice says whether anything was left on disk.",
      },
      N12: {
        name: "Name",
        lead: "The new workspace's folder name: lowercase letters, numbers and . _ -.",
      },
      N14: {
        name: "Cancel",
        lead: "Asks first whether to cancel the clone and says what of it is removed.",
      },
      N15: {
        name: "Try again",
        lead: "Starts the clone again when it failed or did not start.",
        know: "For an interrupted clone the same button is Start over.",
      },
      NP01: {
        name: "A note for your agent",
        lead: "Discuss how you want the agent to work. You can also come back later.",
        know: "The agent shows its proposal and waits for your approval before writing the note.",
      },
      NP02: {
        name: "Start the conversation",
        lead: "Sends the agent a request to discuss your preferences, including any administrator guidance.",
        know: "Uses your workspace or creates a local one. GitHub is not needed.",
      },
      N16: {
        name: "Agent",
        lead: "Choose Pi or Antigravity for the new conversation.",
        know: "This choice applies only to the new conversation. Pi stays the default.",
      },
      N17: {
        name: "Start with Antigravity",
        lead: "Opens a new personal Antigravity conversation in this workspace.",
        know: "No message goes out until you send one. If you need to sign in, use Antigravity's own tool.",
      },
      N18: {
        name: "Model and thinking level",
        lead: "Choose how Antigravity will answer the next message.",
        know: "These are the choices available in this conversation. You can change them between turns.",
      },
      N19: {
        name: "Reload history",
        lead: "Reads the conversation again from Antigravity.",
        know: "Doesn't send any messages or restart an interrupted turn.",
      },
      N20: {
        name: "Connect GitHub",
        lead: "Opens Settings so you can connect GitHub, then return to clone a repository.",
      },
      N13: {
        name: "Create workspace",
        lead: "Creates an empty folder, sets it up as a Git repository and adds it to your workspaces.",
        grey: "Grey while the name is missing or workspaces cannot be created right now.",
      },
      QM01: {
        name: "Models",
        lead: "Edit your own model list and see all models beside it.",
        know: "Changes show immediately. Keep editing while they save; you'll see a warning if any edits are still waiting after a failed save.",
      },
      QM02: {
        name: "My list",
        lead: "Choose one of your models and its thinking level in one press.",
        know: "Your list stays in the order you set. All models are at its end.",
      },
      QM03: {
        name: "Speed and usage",
        lead: "Shows the model's speed and usage against the same provider's other models.",
        know: "Usage is a subscription's quota; Price is use billed to a key. The bars are relative within one provider.",
      },
      QM04: {
        name: "Thinking level",
        lead: "Chooses how much the model thinks before answering.",
        know: "Higher is more thorough but slower and costlier. On the Models page you set the model's default level. In a picker the level applies to what you're choosing there.",
      },
      QM05: {
        name: "Try again",
        lead: "Tries to save the model list edits that are still pending.",
        try: "Try saving the model list again",
      },
      QM06: {
        name: "Discard pending edits",
        lead: "Leaves pending edits unsent and shows the saved list.",
        know: "Does not undo changes that were already saved.",
        try: "Discard pending edits",
      },
      QM07: {
        name: "Default model update",
        lead: "Tells you about a new default or offers a newer version of your model.",
        know: "Habitat only updates a default it set itself. It keeps existing conversation models and any choices made for workspaces or schedules.",
      },
      QM08: {
        name: "Switch default model",
        lead: "Makes the newer model the default for new conversations.",
        try: "Switch default model",
      },
      QM09: {
        name: "Restore previous model",
        lead: "Makes the previous model your own choice. Habitat won't update it automatically.",
        try: "Restore previous model",
      },
      QM10: {
        name: "Dismiss notice",
        lead: "Closes the notice without changing your default. If you dismiss an offer, you won't see it for the same version again.",
        try: "Dismiss notice",
      },
    },
    states: {
      notStarted: {
        name: "Not started yet",
        lead: "The conversation starts when you send the first message.",
        know: "Nothing is kept before that: close the page and no empty conversation is left on the lists.",
        can: {
          V01: "Write what you want the agent to do",
          A02: "Or choose a goal to have the request written for you",
          A05: "Change the model for this conversation",
        },
      },
      working: {
        name: "Working",
        lead: "The agent is doing what you asked: running commands and reading files in this workspace.",
        know: "The work goes on on the server when you close the browser; the sidebar's ball tells you when it is done.",
        can: {
          V01: "Write your next message now: it goes as steering or after the work",
          K18: "See what the agent is doing right now",
          V07: "Stop it if the work is heading the wrong way",
        },
      },
      yourTurn: {
        name: "Waiting for you",
        lead: "The agent has answered, and it is your turn.",
        know: "The conversation waits as long as you like. If you do not come back, it moves to Quiet in the sidebar.",
        can: {
          K04: "Open the agent's work to see what it did",
          V01: "Reply or ask for the next thing",
          Y04: "See what changed in the workspace",
        },
      },
      stopped: {
        name: "You stopped the turn",
        lead: "The agent stopped midway and wrote no reply.",
        know: "What the agent had done stays in the workspace. It remembers the conversation so far, so you can carry on from there.",
        can: { K04: "See where the agent stopped", V01: "Say how to carry on" },
      },
      failed: {
        name: "The turn failed",
        lead: "The agent could not finish its reply, and the turn ended in an error.",
        know: "Your message is kept. Sending it again in a moment is often enough.",
        can: {
          V01: "Send it again or write what comes next",
          Y06: "Change the model if the same error repeats",
        },
      },
      background: {
        name: "Waiting for you, work goes on in the background",
        lead: "The agent has answered, but a worker it started is still doing its part.",
        know: "You can carry on meanwhile; the worker finishing shows above the message field.",
        can: { V11: "See what the worker is doing", V01: "Carry on meanwhile" },
      },
    },
  },
  {
    cards: {
      GH21: {
        name: "Sign in to your organisation",
        lead: "Opens your organisation's GitHub sign-in in a new tab. Come back here once you've signed in.",
      },
      GH22: {
        grey: "Open the organisation's sign-in first.",
      },
      PK07: {
        name: "Sign in with your organisation",
        lead: "Opens your organisation’s sign-in page and then returns to Habitat.",
      },
      MS01: {
        name: "Organisations",
        lead: "Shows the organisations whose people can connect Microsoft 365 on this server.",
        know: "The number says how many there are. In the dialog you add one, get its approval message or remove it.",
      },
      MS02: {
        name: "Levels",
        lead: "Shows Microsoft 365's levels and their apps.",
        know: "The number says how many of the four levels are set. With one missing, the button asks for attention and the dialog sets the rest.",
      },
      MS03: {
        name: "Approval",
        lead: "Shows the message and links with which the organisation's administrator approves the apps.",
        know: "The server cannot see whether the organisation has approved. The first sign-in shows it.",
      },
      MS04: {
        name: "Remove organisation",
        lead: "Asks whether to take the organisation off the list.",
        know: "Nothing is removed yet: the confirmation says what removing does.",
      },
      MS05: {
        name: "Remove",
        lead: "Stops the organisation's Microsoft connections on this server.",
        know: "Nothing is revoked at Microsoft and files stay. Adding the organisation back resumes the connections without a sign-in.",
      },
      MS06: {
        name: "Add organisation",
        lead: "Adds an organisation's name and tenant ID to the list.",
        know: "The name is visible to everyone on this server. After saving you get a message for the organisation's administrator.",
      },
      MS07: {
        name: "Add",
        lead: "Saves the organisation to the list.",
        know: "Its people can connect once the organisation's administrator has approved the apps.",
      },
      MS08: {
        name: "Connect organisation",
        lead: "Connects Microsoft 365 to this organisation's data.",
        know: "As a guest, you sign in with your own work account. Each organisation is its own connection and card.",
      },
      MS14: {
        grey: "A lock means your organisation has not granted calendar read access.",
      },
      MS12: {
        lead: "Shows the app and organisation details Habitat will save or has already saved.",
      },
      MS09: {
        name: "Organisation",
        lead: "Choose which organisation's data the connection brings to agents.",
        know: "One address can connect several organisations' data, each as its own card.",
      },
    },
  },
);

```
