# Jatkumo yhtenä liikkeenä, kierros 1

Kierros on hakemistossa `design-system/prototypes/rounds/2027-01-02-handoff-motion-1/`. Sen `NOTES.md` kertoo nykyisen vaihdon aikajanan, kaikki ajat, suosituksen ja toteutuksen tarpeet.

Rakentaminen: `node design-system/prototypes/build-round.mjs rounds/2027-01-02-handoff-motion-1`

**Akseli:** mistä näkee, että sama työ jatkuu, vaikka keskustelu on uusi.

| Suunta | Mitä se päättää |
| --- | --- |
| 1 Kortti | Painettu kortti avautuu uudeksi keskusteluksi. Aloitusviesti on luettavana jo odottaessa. |
| 2 Taitto | Vanha sivu taittuu yläreunan viivaksi, joka jää ja vie takaisin. |
| 3 Rivi | Listan rivi ja otsikko pysyvät, nimi vaihtuu niiden sisällä. |
| 4 Paperi | Uusi alkaa viivan alta samalla paperilla, ja vanha on vierityksen päässä ylempänä. |

Nykyinen vaihto on mukana vertailuna (**Nykyinen**), ei suuntana. **Sama rivi listassa** lisää suunnan 3 rivin muihin suuntiin.

**Suositus:** 1 Kortti ja listaan suunnan 3 sama rivi.

**Mitä näkymä olettaa palvelimelta:** ei uutta tietoa. Otsikko ja aloitusviesti tulevat ehdotuksen mukana jo ennen painallusta. Käynnistystä ei voi perua, eikä sen edistymisestä ole tietoa, joten kumpaakaan ei näytetä.

**Kysymykset Jarille**

1. Mikä suunta?
2. Saako sama työ olla listassa yhtenä rivinä koko vaihdon ajan?
3. Saako odottaessa lähetetty viesti mennä uudelle agentille? Kierroksessa se menee sinne.

Kierros ei muuta tuotetta, joten muutoslokiin ei tule riviä.

Erikseen kirjatut viat: `link-button-label-off-centre` ja `handoff-generic-title-flash`.

## Toteutuksen jako

Ensimmäinen osa ei animoi reittiä. Se pitää tarjotun nimen, luonnoksen ja kohdistuksen vaihdossa, näyttää edellisen keskustelun viimeksi nähdyt kysymykset ja työntekijät uuden tietoja odottaessa ja ilmoittaa kohteen kerran. Edellisen keskustelun tiedoista ei päätellä uuden oikeutta vastata: vastaus avautuu uuden oman kysymystiedon perusteella. Odotuksessa kenttään voi kirjoittaa, mutta siitä ei vielä lähetetä viestiä. Kortin liike, sama kenttäelementti ja listan yhteinen rivi eivät kuulu tähän osaan.

### Seuraavalle toteuttajalle: `handoff-persistent-composer`

- `BrowserConversation.tsx` vaihtaa `SpinoffProvider`-puun avaimen agentin vaihtuessa. Sen alla `BrowserConversationContent` omistaa `DraftComposer`in, lukupaikan ja komentojen tilan. `useConversation.ts` valitsee luonnoksen henkilön ja keskustelun perusteella; `DraftComposer` tilaajana antaa sen `components/composer/Composer.tsx`:lle. Luonnoksen kopioiminen ja kohdistuksen palautus eivät säilytä samaa textarea-elementtiä, syöttömenetelmän keskeneräistä tekstiä tai sanelun istuntoa.
- Erota kentän käyttötila (DOM, kohdistus, valinta, IME ja sanelu) keskustelun sidoksista. Nimeä sidoksessa luonnoksen omistaja, istunnon valtuutus, liitteiden kohde ja tiedostohaun työtila, lainauksen/kysymyksen alkuperä sekä viestin, jonon ja Pysäytä-toiminnon varsinainen kohde. Latauksen tai vanhan callbackin loppu ei saa vaikuttaa uuteen luonnokseen. Keskustelukohtainen tila, peruutukset, kuitit, kysymykset ja lukuankkurit jäävät edelleen agenttiavaimen alle.
- Pienin vaihe, joka antaa oikeasti yhden kentän: nosta kentän omistaja ja yksi pysyvä alatilan paikka agenttiavaimen yläpuolelle. Anna vain aktiivisen keskustelun asettaa kentän sidokset; edellisen sivun näkyvä kerros ei luo toista composeria. Ota tämä käyttöön ensin paikallisessa handoffissa ilman liikettä. Tavallinen toiseen keskusteluun vaihto säilyttää erilliset luonnokset eikä peri keskeneräistä sanelua, lainausta tai liitettä.
- Odotuksessa Lähetä luo vain nimenomaisesta painalluksesta paikallisen yrityksen, jonka avain sitoo lähteen ja tarjouksen oikeaan vaihdon tulokseen. Sovita se olemassa oleviin `firstMessages.ts`- ja `outbox.ts`-käytäntöihin: yksi omistaja kerrallaan, alkuperäinen komentotunnus, ei sokkona uutta lähetystä epävarman vastauksen jälkeen. Liitteet, Stop ja vastaus eivät ole tavallisia odotusviestejä. Uudelleenlatauksessa, toisessa välilehdessä tai kadonneen vastauksen jälkeen kohde vahvistetaan palvelimen havainnosta, ei valitusta reitistä eikä kellosta.
- Pienempi korttiversio on mahdollinen: näytä aloitus luettavana levynä vanhan keskustelun päällä ja jätä vanhan reitin yksi kenttä paikalleen, kirjoitettavaksi mutta lähettämättä. Vahvistettu aloitus vaihtaa reittiä nykyisellä luonnoksen ja kohdistuksen siirrolla; torjunta palauttaa tarjouksen. Näin odotusaika tekee jo jotain hyödyllistä eikä tarvitse kahta toimivaa sivua. Se ei kuitenkaan täytä valitun suunnan yhden kenttäelementin eikä odotuksessa lähettämisen vaatimusta.

## Varmennus: ensimmäinen osa

- `test-web-fast.sh`: 3 334 testiä, mukaan lukien kielihakemistojen ja käyttöliittymäviitteen tarkistukset.
- Selaimessa kolme toistoa nimen ja lukupaikan vaihdosta, kohdistuksesta, yhdestä ilmoituksesta ja työntekijän säilymisestä 1 440 ja 390 pikselin näkymässä. Suoritin 4× hitaampi, vastausviive 0–250 ms. Yleisnimi näkyi ensimmäisessä kokeessa latausotsikossa; korjauksen jälkeen kaikki kolme nimen toistoa läpäisivät.
- Kysymystestissä pidetään siirtoa, avataan vanhat kysymykset ilman vastauspainiketta ja vapautetaan siirto. Vanhan tunnisteen kautta lähetetty vastaus menee edelleen uudelle agentille. Koko testin 30 sekunnin budjetti loppui 4×-hidastuksessa; budjettia muuttamatta kaikki kolme 2×-toistoa läpäisivät samalla 0–250 ms:n viivealueella.
- Astra löysi tavallisen kysymysrivin vastauspainikkeesta puuttuneen omistustarkistuksen. Korjattu ja katettu pidetyn siirron testissä.
- Laajassa selaintarkistuksessa (2×, 0–250 ms) tavallisen sarjan tulos oli 273 läpi, 1 ohitettu ja 2 epäonnistumista. Kaikki handoff-tapaukset läpäisivät. Kaksi muuta tapausta läpäisivät kohdennetun uusinnan: välilehden sulkeminen Stop-painalluksen kohdalla (`stop-returned-text-only-in-tab`) ja puhelimen kysymyspaneelitesti, joka jäi ensimmäisellä kerralla selaimen verkkovirheeseen jo sisäänkirjautumisen jälkeen. Stop-tapaus läpäisi myös vertailun ilman tätä muutosta.
- Lab-sarjassa 25 tapausta läpäisi ennen koko ajon ulkoista aikarajaa. Loput ajettiin uudelleen: 14 läpäisi, mukana yksi jo läpäissyt. Uudelleenpohjauksen jälkeen pidetty kysymyssiirto ja valmistuneen siirron vastaus/jono-tarkistus erotettiin omiksi tapauksikseen testiaikaa kasvattamatta. Molemmat läpäisivät kolme 2×-toistoa. Uudelleenpohjattu nopea web-tarkistus läpäisi myös.

## Changelog

Kun työ jatkuu uudessa keskustelussa, otsikko ei välähdä yleisnimeksi ja luonnoksen kohdistus, avoimet kysymykset sekä työntekijät eivät katoa vaihdossa.
