# Tulokset

## Kierros 1 · 28.11.2026

Prototyyppi: `design-system/prototypes/rounds/2026-11-28-agentin-ohje-kysymykset-1/`
(rakennus ja tarkistus kierroksen `NOTES.md`:ssä; `check.mjs` 555 tarkistusta
läpi: 1440 vaalea ja tumma, 390, molemmat näkymät ja kaikki tilanteet).

**Akseli: mitä ylläpitäjä muokkaa.**

- **1 Lisäkysymykset** (issuen ehdotus). Asetukset › Käyttöönotto saa reitin
  viimeiseksi riviksi *Ohjeet agentille*. Paneelissa on kysymykset siinä
  järjestyksessä, jossa agentti ne kysyy: Habitatin kolme kysymystä
  kiinteinä ilman painikkeita, sitten sivuston omat (siirto ylös/alas vain
  omien kesken, Muokkaa), ja lopuksi omin sanoin. Enintään viisi omaa.
- **2 Koko keskustelu.** Sama rivi, mutta paneeli on koko keskustelu
  sellaisena kuin henkilö sen näkee. Habitatin kysymykset voi piilottaa ja
  siirtää (omin sanoin pysyy viimeisenä), omat kysymykset muokataan
  paikallaan.

Molemmissa samat:

- Kysymyksen lomake: kysymys, valinnainen lisätieto henkilölle, vastaustapa
  *Vaihtoehdot / Omin sanoin / Molemmat*, enintään neljä vaihtoehtoa
  (painike ja lause, jonka se lisää lappuun). Lomakkeen *Henkilö näkee*
  -esikatselu näyttää kuplan ja painikkeet. Kun valitsee vaihtoehdon,
  näkyy lause, joka lappuun tulee. Tyhjä kysymys katoaa Valmis-painikkeella.
- Ilman omia kysymyksiä henkilö näkee Habitatin nykyiset kysymykset;
  reittirivi sanoo sen.
- Henkilö näkee ylläpitäjän kysymyksen omana vuoronaan merkinnällä
  *Ylläpitäjän kysymys*, ja siihen voi aina vastata *Ohita*. Valittu lause
  tulee lappuun *kysy ensin* -lauseen jälkeen, ja vapaa vastaus tulee
  kysymyksen otsikon alle ennen kohtaa *Omin sanoin*. Lappu tallentuu
  vasta, kun henkilö on nähnyt sen kokonaan, kuten nyt.
- Kun kysymyksiä muutetaan myöhemmin, valmiisiin lappuihin ei kosketa. Lappu
  on ainoa kirjanpito: kysymykseen on vastattu, jos lapussa on sen otsikko
  tai jokin sen lauseista. Uusi tai uudelleen sanoitettu kysymys näkyy jo
  liittyneelle henkilölle Asetukset › Tili › Ohjeet agentille -sivulla
  ilmoituksena, ja *Vastaa* kysyy vain sen ja lisää vastauksen vanhan
  tekstin perään.

Host-tiedot, joita näkymä olettaa: `instructions.questions`
käyttöönoton asetuksissa ja `GET /api/v1/onboarding/site` -vastauksessa
issuen mukaisesti. Suunnassa 2 lisäksi Habitatin kysymysten
piilotus ja järjestys samassa listassa. Mitään ei tallenneta vastauksista
erikseen, eikä daemon saa sivustolta uutta syötettä.

Kierroksen omat ratkaisut, jotka jäävät arvioitaviksi: kysymykset ovat
yhdellä kielellä (issue ehdotti suomea ja englantia rinnakkain), ja *Ohita*
on jokaisessa ylläpitäjän kysymyksessä.

### Kysymykset Jarille

1. Kumpi: saako ylläpitäjä vain lisätä omia kysymyksiä (1), vai myös
   piilottaa ja siirtää Habitatin kysymyksiä (2)?
2. Riittääkö, että kysymys kirjoitetaan yhdellä kielellä ja näytetään
   kaikille sellaisenaan, vai kirjoitetaanko jokainen kysymys ja vaihtoehto
   sekä suomeksi että englanniksi?
3. Näytetäänkö jo liittyneille Asetuksissa ilmoitus uudesta kysymyksestä,
   vai koskevatko kysymykset vain uusia lappuja?

## Kierros 2 · 29.11.2026

Prototyyppi: `design-system/prototypes/rounds/2026-11-29-agentin-ohje-kysymykset-2/`
(rakennus ja tarkistus kierroksen `NOTES.md`:ssä; `check.mjs` 998 tarkistusta
läpi: kolme suuntaa, 1440 vaalea ja tumma sekä 390, molemmat näkymät ja
kaikki tilanteet). Kuvat: `/var/tmp/agent-keep/admin-onboarding-note-questions/round-2/`.

Kierroksen 1 päätösten mukaan henkilölle ei ole kysymyslomaketta. Ylläpitäjä
kirjoittaa ohjeen agentille, agentti kysyy keskustellen omin sanoin ja
kirjoittaa lapun tiedostoon `~/.pi/agent/AGENTS.md`, kun henkilö hyväksyy
sen. Yksi kieli, eikä jo liittyneille ilmoiteta.

**Akseli: kuinka jäsennelty ylläpitäjän ohje on.**

- **1 Kysymyslista:** sivuston kysymykset ovat listana, yksi kysymys riville
  (siirto ja poisto), ja alla on valinnainen vapaa kenttä *Miten agentti
  käyttää vastauksia* esimerkiksi talon säännöille.
- **2 Aiheet:** jokainen aihe on kortti, jossa on kolme kenttää: *mitä agentti
  selvittää*, *miksi ja miten se käyttää vastausta* ja *mitä lappuun
  kirjataan*. Agentti muotoilee kysymyksen itse, ja säännön se kertoo
  kysymättä.
- **3 Vapaa ohje:** sivuston osuus on yksi vapaa teksti, joka kirjoitetaan
  kuin perehdyttäisi kollegaa.

Kaikissa samat:

- Habitatin neljä kysymystä (kieli, vastaustyyli, mitä ei saa tehdä
  kysymättä, omin sanoin viimeisenä), joista jokaisessa on Piilota. Piilotettua
  agentti ei kysy.
- Habitat lisää aina kehyksen: kysy yksi asia kerrallaan omin sanoin, älä
  kysy sitä minkä henkilö jo kertoi, kaiken voi ohittaa, ja näytä lappu
  kokonaan ja kirjoita se vasta hyväksynnän jälkeen.
- *Agentin saama ohje* näyttää koko tekstin, jonka agentti saa (kehys,
  näkyvät Habitatin kysymykset ja sivuston osuus). Henkilö näkee saman tekstin
  keskustelun yläpuolella kohdassa *Mitä agentti on ohjeistettu kysymään*.
- Henkilö käy käyttöönoton viimeisessä vaiheessa tavallisen keskustelun.
  Agentti sovittaa kysymykset vastauksiin: kun henkilö kertoo olevansa
  asiakastuessa, agentti lupaa kirjoittaa vastaukset välitettäviksi ja kysyy
  sen jälkeen vastaustyylistä. Talon säännön agentti kertoo kysymättä.
  Lopuksi se näyttää lapun Markdownina ja kysyy *Tallennanko sen?*. Kun
  henkilö vastaa, näkyy `write ~/.pi/agent/AGENTS.md` -rivi ja kerrotaan, mistä
  lappua voi myöhemmin muokata. *Kokeile henkilönä* avaa tämän keskustelun
  ylläpitäjän juuri kirjoittamalla ohjeella.

**Suositus: 1 Kysymyslista.** Lista on helpoin kirjoittaa ja tarkistaa, ja
reittirivi voi kertoa sen sisällön (*2 omaa kysymystä*). Vapaa kenttä kattaa
sen, minkä kortti 2 jäsentäisi (säännöt ja vastausten käyttö), ilman kolmea
kenttää jokaiselle aiheelle. Suunnassa 3 ylläpitäjä joutuu itse keksimään
ohjeen muodon, eikä mitään voi laskea tai listata. Suunta 2 auttaa
kirjoittamaan hyvän ohjeen, mutta kolme kenttää aihetta kohden on raskas
kahdelle tai kolmelle kysymykselle.

### Arkkitehtuuri, joka vaatii päätöksen ennen koodia

Tämä tapa siirtää lapun kirjoittamisen sivulta agentille. Nyt sivu kirjoittaa
lapun daemonin compare-and-swap-kirjoituksella, kun henkilö on nähnyt koko
tekstin ja painanut Tallenna. Uudessa tavassa henkilön oma agentti
kirjoittaa tiedoston omalla työkalullaan henkilön Unix-käyttäjänä, ja
hyväksyntää edellyttää vain ohje. Lisäksi ylläpitäjän teksti päätyy
henkilön agentille kehotteena. Se kulkee henkilön oman selaimen kautta
keskustelun ensimmäisenä viestinä, joten daemon ei saa uutta syötettä
gatewaylta. Henkilö näkee tekstin, eikä se jää agentin pysyväksi
ohjeeksi. Tämä on lähellä issuen rajausta, jossa sivuston yhteistä
ohjetiedostoa ei ehdoteta, joten se kirjataan issueen tai ADR:ään ennen
toteutusta.

### Päätökset myöhempään arviointiin

- **Keskustelun paikka:** keskustelu on käyttöönoton viimeinen vaihe
  reitin kehyksessä. Vaihtoehto olisi, että käyttöönotto päättyy
  keskustelunäkymään valmiiksi aloitetulla keskustelulla. Valitsin kehyksen,
  koska reitti pysyy näkyvissä ja *Tee myöhemmin* on yhä tarjolla. Oletan,
  että keskustelu on tavallinen Pi-istunto, joka jää henkilön keskusteluihin.
- **Ohje näkyy henkilölle:** vaihtoehto olisi piilottaa se. Näytin sen,
  koska muuten ylläpitäjä ohjaisi henkilön agenttia tekstillä, jota henkilö
  ei näe.
- **Tallennus vasta hyväksynnän jälkeen:** tämä on Habitatin kehyksessä eikä
  sivun painikkeessa. Vaihtoehto olisi, että sivu tallentaa agentin
  luonnoksen kuten nyt. Valitsin kehyksen, koska se seuraa Jarin linjausta,
  jonka mukaan agentti kirjoittaa lapun. Takuu on kuitenkin heikompi
  (ks. kysymys 2).
- **Enintään viisi** kysymystä tai aihetta, kuten kierroksessa 1.
- **Habitatin kehystä ei voi muokata:** vain sen kysymykset voi piilottaa,
  jotta tallennuksen hyväksyntä ja ohittamisen vapaus pysyvät kaikilla
  sivustoilla samoina.

### Kysymykset Jarille

1. Mikä suunta: kysymyslista ja vapaa ohje (1), aihekortit (2) vai vapaa
   teksti (3)?
2. Riittääkö, että agentti kirjoittaa lapun itse, kun Habitatin kehys käskee
   näyttää lapun ja odottaa hyväksyntää? Vai tallentaako sivu edelleen
   agentin luonnoksen henkilön Tallenna-painalluksesta?
3. Onko keskustelu käyttöönoton viimeinen vaihe reitin kehyksessä, kuten
   prototyypissä, vai päättyykö käyttöönotto tavalliseen keskustelunäkymään?
