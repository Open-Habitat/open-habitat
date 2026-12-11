# Signalin keskustelujen valinta: tulos

## Prototyyppikierros 1: keskustelujen valinta ilman tekstiseinää

**Lyhyesti:** kolme tapaa löytää oikea keskustelu yli 200 yhteystiedon
joukosta, kaikissa nimet numeroiden sijaan ja varoitusten kolme kappaletta
yhtenä rivinä. Suositus on **1 · Viimeisimmät**.

Kierros: `design-system/prototypes/rounds/2026-12-11-keskustelujen-valinta-1/`
(`NOTES.md` kertoo rakenteen, rakentamisen ja tarkistuksen). Rakennettu sivu:
`design-system/prototypes/dist/2026-12-11-keskustelujen-valinta-1/offline.html`.
Se on yksi itsenäinen tiedosto ilman kehyksiä, navigointia tai verkkoa, ja se
avautuu Habitat-näkymänä. Valitsimessa ovat `1 · Viimeisimmät`, `2 · Haku` ja
`3 · Keskustelusta`. `check-round.mjs` meni läpi: kolme suuntaa, vaalea ja
tumma, 1440 ja 390 px, 112 kuvaa, ei konsolivirheitä eikä verkkopyyntöjä.
Lisäksi oikea kirjoittaminen hakukenttään tarkistettiin erikseen nimellä ja
numeron osalla. Kuvat ovat repon ulkopuolella:
`/var/tmp/agent-keep/signal-chat-picker/round-1/`.

### Mitä sivulla näkyy

Yläpalkissa on jokaisen suunnan yksi rivi ja suositus. Alla on työpöydän
Asetukset › Tiedot agenteille, jonka päällä on linkityksen jälkeinen
dialogi, ja vieressä sama suunta puhelinkehyksessä. Puhelinleveydellä
dialogi täyttää näytön. Jokainen suunta näkyy oletusnäkymässä ilman
painalluksia. Aineisto on keksitty: 214 keskustelua, joista 8 on ryhmiä,
viimeisin ensin. Mukana on kaksi Mikkoa, kaksi Ainoa, profiilinimellä
näkyviä ja pelkkiä numeroita.

Dialogissa on otsikko *Mitkä keskustelut agentti lukee?*, rivi *Signal
linkitetty. Agentti ei lue vielä mitään.*, yksityisyysrivi, valinta ja
painikkeet *Myöhemmin* / *Tallenna (n)*. Tallennuksen jälkeen Signal-kortti
kertoo *Agentti lukee: Mikko Laine, Aino Virtanen*, ja valintaa voi muuttaa
*Muuta*-painikkeella.

### Akseli ja suunnat

Akseli on **miten etsitty keskustelu löytyy, eli kuinka paljon listataan
valmiiksi**. Rivien sisältö, yksityisyysrivi ja ryhmien käsittely ovat
kaikissa samat.

| # | Suunta | Mitä se tarkoittaa | Mitä se maksaa |
|---|---|---|---|
| 1 | **Viimeisimmät** (suositus) | Kymmenen viimeisintä keskustelua heti näkyvissä ja hakukenttä niiden yllä. *Näytä kaikki 214 keskustelua* avaa listan A–Ö. Valitut näkyvät siruina listan yllä. | Kymmenen riviä vie tilaa, myös silloin kun etsitty ei ole niiden joukossa. |
| 2 | **Haku** | Listaa ei ole. Yksi kenttä *Kenen viestit agentti saa lukea?*, osumat viimeisin ensin, enintään kahdeksan (*n muuta osumaa, tarkenna hakua*). | Henkilön pitää kirjoittaa nimi myös silloin, kun keskustelu on juuri käyty. Ei auta, jos hän ei muista, miten nimi on tallennettu. |
| 3 | **Keskustelusta** | Asetuksissa ei valita mitään. Henkilö kirjoittaa agentille *Seuraa Mikon ja Ainon Signal-viestejä…*. Hostin kortti näyttää osumat nimittäin (kaksi Mikkoa: valitse kumpi tai *Ei kumpikaan*), *Joku muu* -haun ja painikkeet *Älä salli* / *Salli n keskustelua*. Asetuksissa näkyvät sallitut keskustelut, ja ne voi poistaa. | Agentti voisi silloin pyytää lukuoikeutta. Tämä on uusi valtuus, ja se vaatii arkkitehtuuripäätöksen (ks. host-faktat). Asetuksista ei voi lisätä keskustelua ilman agenttia. |

### Sama kaikissa kolmessa

- **Nimi ensin:** puhelimesta synkronoitu yhteystiedon nimi. Jos sitä ei
  ole, Signal-profiilin nimi ja merkintä *nimi Signal-profiilista*. Jos ei
  kumpaakaan, numero ja merkintä *ei nimeä puhelimessa*.
- **Numero näkyy vain, kun nimi ei yksin erota** (kaksi Mikkoa) tai kun
  nimeä ei ole.
- **Toinen rivi on hiljainen:** viimeisin viesti (*12 min sitten*,
  *eilen 11.00*, *20.11.*) ja tarvittaessa ryhmän koko. Viestin tekstiä ei
  näy, koska sopimus kieltää viestitekstin asetusnäkymässä.
- **Ryhmät näkyvät harmaana:** *ryhmä, 5 jäsentä · ei vielä valittavissa*.
  Syy on rivillä eikä erillisenä kappaleena.
- **Yksityisyys yhtenä rivinä:** *Agentti lukee valitut keskustelut ja voi
  lähettää niihin viestejä nimissäsi.* Lisää-painike avaa neljä lyhyttä
  kohtaa: muut käyttäjätunnuksella toimivat ohjelmat, mallin tarjoaja ja
  jaettu historia (valinnan poisto ei poista jo luettua), vanhoja viestejä
  ei tuoda, epävirallinen asiakas. Kohdat korvaavat tuotannon kolme
  kappaletta (`delegation`, `history`, `noChats`) ja `unofficial`-lauseen.
  Mitään ei jätetty pois.
- Haku vertaa nimen sanojen alkuun ja vähintään kolmen numeron osaan.

### Suositus

**1 · Viimeisimmät.**

- Keskustelu, jonka henkilö haluaa antaa agentille, on lähes aina juuri
  käyty. Useimmiten yksi rasti riittää ilman kirjoittamista.
- Haku on samassa näkymässä niitä tapauksia varten, joissa keskustelu on
  vanha. Koko lista on olemassa mutta ei näkyvissä, joten 200 riviä ei
  koskaan ole henkilön edessä.
- Suunta 2 on siistein, mutta se pakottaa kirjoittamaan juuri silloin, kun
  vastaus on yleensä ilmeinen.
- Suunta 3 on luontevin, koska valinta tehdään siellä, missä sitä
  tarvitaan. Se kuitenkin antaisi agentille kyvyn pyytää lukuoikeutta. Jos
  se halutaan, se on hyvä myöhempi lisä suunnan 1 rinnalle eikä sen
  korvaaja.

### Mitä näkymä olettaa hostilta

Nykyinen sopimus (`contracts/v1/messaging-settings.schema.json`) antaa
keskustelusta vain `id`, `label`, `selected` ja `group`, ja listassa voi
olla enintään 128 keskustelua. Suunnat 1 ja 2 tarvitsevat lisäksi:

- **nimen lähteen** (yhteystieto, profiili, numero) ja numeron erikseen,
  jotta numero näytetään vain tarvittaessa;
- **viimeisen viestin ajan** järjestykseen ja toiselle riville. Ajan voi
  antaa myös pelkkänä järjestyksenä, jolloin rivi jää ilman aikaa;
- **ryhmän jäsenmäärän** (valinnainen);
- **koko listan haettavaksi.** 128 keskustelun raja ei riitä yli 200
  yhteystiedolle. Vaihtoehdot ovat suurempi raja ja haku selaimessa (suositus:
  tieto on pelkkiä nimiä, ei viestejä) tai erillinen hakuoperaatio.

Rinnakkainen worker tuo nimet, viimeisimmät ensin -järjestyksen ja haun
dataan. Yllä olevat ovat sen kenttiä, joita näkymä käyttäisi.

Suunta 3 tarvitsisi **agentille työkalun, joka pyytää hostia näyttämään
omistajalle valintakortin**. Host etsisi osumat paikallisesti, ja agentti
saisi tietää vain sen, mitä omistaja salli. Muuten yhteystietolista
päätyisi mallin tarjoajalle. Tämä siirtää valtuutta: agentti voi aloittaa
lukuoikeuden pyynnön, vaikka myöntäjä pysyy omistajana. Siksi se vaatii
issuen tai ADR:n ennen koodia.

### Päätökset myöhempää tarkistusta varten

- **Viimeisimpiä on kymmenen.** Vaihtoehdot: 5 tai kaikki viimeisen viikon
  keskustelut. Peruste: kymmenen mahtuu työpöydän dialogiin ilman
  vieritystä, ja puhelimella noin kuusi näkyy kerralla.
- **Ryhmät näkyvät harmaana syyn kanssa** kuten messaging-kierroksessa 1.
  Vaihtoehto: piilottaa ne, kunnes niitä tuetaan. Peruste: harmaa rivi
  kertoo, miksi tuttu ryhmä ei ole valittavissa.
- **Numero vain nimen törmätessä tai puuttuessa.** Vaihtoehto: numero aina
  toisella rivillä. Peruste: numero oli juuri se, mikä teki nykyisestä
  listasta lukukelvottoman.
- **Ei viestin esikatselua.** Messaging-kierros 1 näytti viimeisen viestin.
  Sopimus kieltää viestitekstin asetusnäkymässä, ja aika riittää
  tunnistamiseen.
- **Tallenna on pois käytöstä, kunnes jotain on valittu;** *Myöhemmin*
  sulkee, ja agentti ei lue mitään. Muutettaessa tyhjäksi tallentaminen on
  sallittu.
- **Yksityisyyden yksityiskohdat Lisää-painikkeen takana** IPRally-mallin
  mukaisesti. Vaihtoehto: pitää rivi *Luettu teksti voi mennä mallin
  tarjoajalle* aina näkyvissä. Peruste: päärivi kertoo jo, mitä agentti
  voi tehdä nimissäsi, ja muut kohdat ovat tarkennuksia.
- **Hakuosumia on suunnassa 2 enintään kahdeksan.** Peruste: pitää
  dialogin lyhyenä ja ohjaa tarkentamaan.

### Kysymykset

1. **Mikä suunta?** 1 · Viimeisimmät (suositus), 2 · Haku vai
   3 · Keskustelusta.
2. **Saako agentti pyytää lukuoikeutta keskustelussa** (suunnan 3 kortti),
   joko korvaajana tai myöhempänä lisänä? Kyse on valtuuden muutoksesta,
   joka kirjattaisiin omaan issueensa.
3. **Ryhmät harmaana vai piilossa,** kunnes niitä voi valita?
4. **Riittääkö yksityisyydestä yksi rivi** ja loput Lisää-painikkeen
   takana, vai pidetäänkö mallin tarjoajaa koskeva lause aina näkyvissä?

## Data path: cause and fix

The adapter queried `listContacts` and `listGroups` before subscribing to
receive. signal-cli 0.14.11 already calls `requestAllSyncData` while
finishing the link, but the stage process runs in manual-receive mode and
does not consume the replies. The running adapter did not request sync
again once subscribed or re-read on `CONTACTS_SYNC` or `GROUPS_SYNC`; it
waited for the two-minute periodic refresh. The open picker did not
refresh. The list was not based on new messages; the old hint suggesting
a new message was required was misleading.

The previous code already used available names, but both sorts used the
display label, so `+` number fallbacks sorted before names. The adapter cut
the list to 128 after sorting; an eligible named row could be outside the
window. The pin's default query is a recipient/contact lookup, not a
thread list. A recipient can be absent, fail the native contacts
predicate, lack a usable ACI, or be hidden, blocked or unregistered. A
number-only row means neither usable contact nor profile name was returned;
that alone does not distinguish missing contact sync from an unavailable
profile. The original screenshot was unavailable in the worker
environment. The exact cause for the reported missing chat was not
confirmed on the real account.

The receiving session now sends `sendSyncRequest` after subscribing and
re-reads on contact/group sync and bounded startup follow-ups. The browser
refreshes the open picker briefly without rebasing consent or discarding
draft selections. Local names precede profile names; the number is a
fallback, and a numberless username-only recipient can still be labelled.
Search filters displayed labels without sending search terms anywhere.
Names and activity travel in the existing authenticated, non-cacheable
Settings reply. The app does not log them. Activity does not enter the
agent-facing messaging tools.

### Decisions for later review

- **Existing chats:** The pin exposes storage `whitelisted` as
  `profileSharing`, and exposes `isArchived`, but has no reliable thread
  flag, inbox position, or last-message timestamp in `listContacts`. Use
  sharing/archive as native hints instead of listing the whole address
  book or waiting for a new message. A real conversation without either
  flag can still be missed. Do not equate profile-fetch time with activity,
  read the private database directly, or import old messages.
- **Order:** Use direct-text activity observed by the current adapter and
  omit the timestamp if unknown. Unknown times sort behind observed
  activity; names precede number-only labels among ties. This avoids a
  persistent index of private interactions. A restart loses the ordering
  evidence but not choices. Activity sorts within the bounded set, not who
  belongs to it; while editing, existing rows do not move under the pointer.
- **Large catalogs:** Kept the transport and consent bounds. Searching
  outside the delivered 128 rows requires a discovery path distinct from
  the authoritative selection snapshot. Filed `@signal-picker-search-capped`.
- **Live follow-up:** Reopen after an existing link syncs, or link a fresh
  test device and check that a known chat appears by name without a new
  message. Confirm before closing this report. Synthetic tests cover sync,
  name precedence, ordering, Settings privacy and browser search/polling;
  they do not prove which flags the phone returns for the reported chat.

Independent review and assessment: `/var/tmp/agent-keep/signal-chat-picker-numbers-no-names/`.
