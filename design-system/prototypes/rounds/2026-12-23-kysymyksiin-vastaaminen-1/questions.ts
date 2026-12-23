// Fictional wording for the round. The shape is what the agent would send:
// `text`, `details` (Markdown), `options[].label/effect` and `recommended`.
export type Q = {
  id: string;
  text: string;
  /** Markdown. The first paragraph has to stand on its own: Kentän yllä and
   * Arkki show it before the person asks for more. */
  details?: string;
  options: { label: string; effect: string; reply: string }[];
  recommended?: number;
};

export const QUESTIONS: Q[] = [
  {
    id: "release",
    text: "Saanko ottaa käyttöön listan julkaisuista, joita ei saa enää asentaa?",
    details: `Jos julkaisusta löytyy vakava vika, sen asentamista ei nyt voi estää: paketti on yhä aito ja asentuu normaalisti. Lista korjaisi tämän, mutta sen ensimmäinen versio tarvitsee hyväksyntäsi.

Asennusohjelma lukisi listan ennen jokaista asennusta. Jos julkaisu on merkitty vedetyksi, asennus pysähtyy ja kertoo syyn. Jo asennettuja palvelimia lista ei sammuta.

Toteutus on valmis ja testattu. Se odottaa, koska käyttöönoton jälkeen **asennus vaatii listan**: jos listaa ei ole julkaistu ensin, kukaan ei voi asentaa mitään.`,
    options: [
      { label: "Hyväksyn", effect: "Julkaisen ensin listan, jossa ovat nykyiset julkaisut, ja otan tarkistuksen käyttöön vasta sen jälkeen.", reply: "Selvä. Julkaisen ensin listan ja kokeilen sitä erillisessä testissä. Otan tarkistuksen käyttöön vasta, kun lista näkyy." },
      { label: "Ei vielä", effect: "Mikään ei muutu. Viallisen julkaisun voi edelleen asentaa, ja siitä pitää varoittaa käsin.", reply: "Selvä, en julkaise listaa. Toteutus jää odottamaan omaan haaraansa." },
    ],
    recommended: 0,
  },
  {
    id: "microsoft",
    text: "Kuka saa muuttaa Microsoft-yhteyden oikeuksia: vain ihminen vai myös agentti?",
    details: `Microsoft-yhteyden asetus päättää, saako agentti vain lukea sähköpostia vai myös lähettää sitä. Nyt agentti voi muuttaa asetusta itse, koska asetus on tiedostossa, johon agentilla on kirjoitusoikeus.

Kukaan ei ole käyttänyt tätä väärin. Riski on se, että agentti lukee viestin, jossa sitä neuvotaan nostamaan omia oikeuksiaan, ja tottelee.

Suosittelen vahvistusta, koska agentti voi silloin yhä auttaa yhteyden kuntoon laittamisessa, mutta oikeudet eivät kasva huomaamatta.`,
    options: [
      { label: "Vain ihminen", effect: "Oikeuksia muutetaan vain Asetukset-sivulla. Agentti neuvoo, mutta ei tee muutosta.", reply: "Selvä. Siirrän asetuksen paikkaan, johon agentti ei voi kirjoittaa." },
      { label: "Agentti ehdottaa, ihminen vahvistaa", effect: "Agentti valmistelee muutoksen, ja sinä hyväksyt sen painikkeella keskustelussa.", reply: "Selvä. Teen vahvistuksen samalla lupakysymyksellä, jota Habitat jo käyttää." },
      { label: "Ei muutosta", effect: "Agentti voi muuttaa oikeuksia itse, kuten nyt.", reply: "Selvä, asetus jää ennalleen." },
    ],
    recommended: 1,
  },
  {
    id: "keys",
    text: "Montako pyyntöä päivässä yksi ihminen saa tehdä yhteisellä palveluavaimella?",
    details: `Palveluavain on koko palvelimen yhteinen, esimerkiksi kuvapalvelun tunnus. Lasken pyynnöt jokaiselle ihmiselle erikseen, jotta yksi ei käytä kaikkien osuutta. Tarvitsen oletusrajan.

Raja nollautuu keskiyöllä. Kun se täyttyy, agentti kertoo siitä eikä yritä uudelleen. Ylläpitäjä voi antaa yksittäiselle ihmiselle oman rajan.

Viime viikon testikäytössä tavallinen päivä oli 10–30 pyyntöä ja vilkkain 85. Voit vastata luvulla tai kertoa, ettei rajaa tarvita.`,
    options: [],
  },
  {
    id: "prototypes",
    text: "Suljenko 14 prototyyppitehtävää, joista olet jo valinnut suunnan?",
    details: `Tehtävät ovat valmiita, mutta ne näkyvät yhä avoimina työlistalla. Valitsemasi suunnat on jo toteutettu tai kirjattu omiksi tehtävikseen.

Suljetun tehtävän voi avata uudelleen, eikä mitään poisteta.`,
    options: [
      { label: "Kyllä, sulje", effect: "Työlista lyhenee 14 rivillä. Toteutustehtävät jäävät auki.", reply: "Suljin 14 prototyyppitehtävää. Niiden toteutustehtävät ovat yhä auki." },
      { label: "Ei vielä", effect: "Tehtävät jäävät listalle, ja kysyn uudelleen vasta, jos pyydät.", reply: "Selvä, tehtävät jäävät auki." },
    ],
    recommended: 0,
  },
  {
    id: "sharing",
    text: "Mitä jaetulle tiedostolle tapahtuu, kun siitä tehdään uusi versio tai jako loppuu?",
    details: `Kun jaat raportin toiselle ja teet siitä korjatun version, hän näkee yhä vanhan. Kun lopetat jaon, raportti katoaa häneltä ilman selitystä.

Tein tästä prototyypin, jossa on neljä jatkoa nykyiseen jakamiseen. Ne voi rakentaa erikseen, joten päätös koskee sitä, mitä tehdään nyt.

| Jatko | Mitä ihminen huomaa | Työmäärä |
| --- | --- | --- |
| Elinkaari | Jaon voi päivittää uuteen versioon, ja päättynyt jako kertoo päättyneensä | Pieni |
| Vastaukset | Saaja voi hyväksyä tai pyytää muutosta | Keskikokoinen |
| Ylläpitäjän lista | Ylläpitäjä näkee, mitä palvelimella on jaettu | Pieni |
| Lukukuittaus | Jakaja näkee, kuka on avannut tiedoston | Pieni |

**Miksi elinkaari ensin.** Se korjaa kohdan, jossa nykyinen jakaminen johtaa harhaan: saaja voi tehdä päätöksen vanhasta versiosta tietämättä uudesta.

**Miksi ei kaikkea kerralla.** Vastaukset tarvitsevat ensin tiedon siitä, mitä versiota vastaus koskee, ja se syntyy elinkaaren mukana. Lukukuittaus on helppo tehdä, mutta kaikki eivät halua, että avaaminen näkyy muille.

**Mitä ei voi perua helposti.** Kun vastauksia on kertynyt, niiden poistaminen hävittäisi ihmisten kirjoittamaa tekstiä. Muut kolme voi ottaa pois ilman, että mitään katoaa.`,
    options: [
      { label: "Vain elinkaari", effect: "Jaon voi päivittää uuteen versioon, ja päättynyt jako selittää itsensä. Muut kolme jäävät odottamaan.", reply: "Selvä, aloitan elinkaaresta. Muut kolme jäävät odottamaan." },
      { label: "Kaikki neljä", effect: "Rakennan ne järjestyksessä. Jakaminen on kesken pidempään, ja lukukuittaus näkyy kaikille.", reply: "Selvä. Rakennan elinkaaren ensin ja muut kolme sen päälle." },
      { label: "Ei mitään nyt", effect: "Jakaminen toimii kuten nyt: uusi versio jaetaan uudelleen käsin.", reply: "Selvä, jakaminen jää ennalleen." },
    ],
    recommended: 0,
  },
];

/** What agents record today: no details, bare options, nothing recommended. */
export const BARE: Q = {
  id: "bare",
  text: "Ajetaanko siivous myös vanhoille haaroille?",
  options: [
    { label: "Kyllä", effect: "", reply: "Selvä, ajan siivouksen myös vanhoille haaroille." },
    { label: "Ei", effect: "", reply: "Selvä, vanhat haarat jäävät." },
  ],
};
