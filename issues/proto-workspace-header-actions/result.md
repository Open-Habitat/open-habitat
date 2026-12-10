# Työtilan toiminnot, kierros 3 · 10.12.2026

Kierros: `design-system/prototypes/rounds/2026-12-10-tyotilan-toiminnot-3/`.
Rakennus repojuuresta:

```sh
node design-system/prototypes/build-round.mjs rounds/2026-12-10-tyotilan-toiminnot-3
```

Tulos on `design-system/prototypes/dist/2026-12-10-tyotilan-toiminnot-3/offline.html`:
yksi itsenäinen tiedosto ilman kehyksiä, navigointia ja verkkoa, joten se
avautuu Habitatin näkymänä. `check-round.mjs` meni läpi (kaikki suunnat
vaaleana ja tummana, 1440 ja 390 px, 80 kuvaa, ei konsolivirheitä eikä
vaakavieritystä).

Valitsimessa ovat **1 Kehys**, **2 Tausta** ja **3 Merkki**. Jokaisen sivun
yläreunassa on yksi rivi suunnasta ja suositus. Sivu on kaikissa sama:

1. **Kerrokset erikseen**: palveluntarjoajien kuvat yksin, tason muodot
   yksin, ajattelutasot off → max yksin, sekä koot 48 / 30 / 22 / 16 px ja
   yksivärinen vihreän painikkeen päällä.
2. **Koko matriisi**: jokainen malli (Anthropic Fable, Opus, Sonnet, Haiku;
   OpenAI Astra, Sol, Terra, Luna; Gemini; DeepSeek; tuntematon) × jokainen
   ajattelutaso off … max, kukin solu 40 px:nä ja 16 px:n siruna. Taso, jota
   malli ei tarjoa (esim. Haiku xhigh), on haalea.
3. **Malli-ruutu kymmenellä mallilla**, keskustelun mallisiru (16 px) ja
   mallivalitsimen rivit (22 px) ajattelutason segmentteineen (16 px).
4. **Sarake-otsake neljässä ikkunassa** (1600, 1280, kapea 1000, puhelin
   390). Malli-ruutu avaa valitsimen, ja valinta päivittyy kaikkiin
   ikkunoihin. Teema vaihtuu yläpalkista (Päivä / Yö).

## Kerrokset (sinun päätöksesi, sama kaikissa suunnissa)

1. **Palveluntarjoaja = kierroksen 2 Kuvan kuva**: Anthropic avoin kirja,
   OpenAI viisisakarainen tähti, Google kaksi lomittuvaa ympyrää (kaksoset),
   DeepSeek kaksi aaltoa, tuntematon katkoviivaympyrä. Väri reittilaatan
   sävystä kuten kierroksella 2. Yksikään ei ole palveluntarjoajan logo.
2. **Taso = monikulmio**: kevyin kolmio (Haiku, Luna), sitten neliö (Sonnet,
   Terra), viisikulmio (Opus, Sol) ja kyvykkäin kuusikulmio (Fable, Astra),
   järjestys `modelPresentation.ts`:n `familyTier`istä. Perhe, jolle tuote ei
   tunne tasoja (Gemini, DeepSeek, tuntematon), saa ympyrän.
3. **Ajattelu = viivagrafiikka** neutraalilla musteella, off … max eli
   0 … 6 askelta.

## Suunnat: miten kerrokset yhdistyvät

- **1 Kehys** (suositus): monikulmio on kehys kuvan ympärillä ja ajattelu on
  kehyksen viivan paksuus (seitsemän paksuutta). Kehyksen sisäreuna pysyy
  paikallaan ja paksuus kasvaa ulospäin, joten kuva ei pienene ajattelun
  kasvaessa. Off on ohut harmaa viiva, ei katoava, koska kehys kantaa myös
  tason.
- **2 Tausta**: monikulmio on sävytetty tausta kuvan alla ja ajattelu ohuita
  samankeskisiä renkaita, yksi lisää tasoa kohti (max = kuusi rengasta).
  Renkaat ovat ympyröitä eivätkä monikulmioita, koska kolmion ulkopuolinen
  kopio kasvaa kaksi kertaa nopeammin kuin kuusikulmion eikä kuusi kolmiota
  mahdu ruutuun. Alle 21 px:n koossa kuusi rengasta sulautuu, joten pieni
  muoto on yksi rengas, jonka paksuus kasvaa (kuten Kehyksessä).
- **3 Merkki**: kuva on yksin ja iso, taso on pieni täytetty monikulmiomerkki
  oikeassa alakulmassa, ja ajattelu on lyhyiden vaakaviivojen määrä merkin
  yllä (max = kuusi viivaa). Alle 21 px:n koossa viivoja on kolme, ja kukin
  on ensin lyhyt ja sitten pitkä (kuusi askelta), kuten kierroksen 2
  ajatuspisteet olivat puolikas ja kokonainen.

Sarake ja Malli-ruudun pinta ovat kierroksen 2 mukaiset; Uusi keskustelu
-painikkeen lopussa on edelleen työtilan mallin kuvake yksivärisenä.

## Suositus

**1 Kehys.** Se on ainoa suunta, jossa kolme kerrosta pysyvät kolmena
erillisenä asiana kaikissa koissa: kuva ja sen väri kertovat
palveluntarjoajan, kehyksen kulmat tason ja viivan paksuus ajattelun.
Malli-ruudussa (48 px) ja valitsimen riveillä kuusikulmio, viisikulmio,
neliö ja kolmio erottuvat heti, ja 16 px:n sirussa kehys on yhä selvä
muoto. Heikkous: sirussa kuva jää pieneksi (kirja on 16 px:ssä noin 7 px:n
kokoinen ja kolmion sisällä vielä pienempi), ja vierekkäiset ajattelutasot
(esim. medium ja high) erottuvat paksuudesta vain rinnakkain; yksittäisestä
kuvakkeesta luetaan "ohut, keskipaksu, paksu".

Tausta (2) on pehmein ja näyttää renkaillaan eniten "ajattelulta", mutta
48 px:ssäkin kuusi rengasta on lähes harmaa pinta, jonka määrää ei laske, ja
pienenä se on Kehys sävytettynä. Merkki (3) pitää kuvan suurimpana ja sen
viivat lasketaan helpoimmin, mutta 16 px:ssä merkin viisikulmio ja
kuusikulmio ovat lähes samat, ja kuvake on kolme irrallista palaa eikä yksi
muoto.

## Mitä näkymä olettaa hostilta

Ei mitään uutta, kuten kierroksella 2: perhe ja taso mallin tunnisteesta
(`modelFamily()`, `familyTier`), palveluntarjoaja reitistä (`modelRoutes`) ja
ajattelutaso työtilan valinnasta ja keskustelun `ModelChip`istä. Toteutus
olisi yksi `ModelGlyph`-komponentti, jonka `WorkspaceModelTile`, `ModelChip`
ja `ModelListPicker` ottavat käyttöön.

## Päätökset myöhempää tarkistusta varten

- **Tasoton perhe saa ympyrän.** Vaihtoehdot: ei tasomuotoa lainkaan tai
  katkoviivainen muoto. Kehys tarvitsee jonkin muodon, jonka paksuus kertoo
  ajattelun; ympyrällä ei ole laskettavia kulmia, joten se ei väitä tasoa.
  Tasoja verrataan vain saman palveluntarjoajan sisällä, joten Geminin
  ympyrä ei kilpaile Fablen kuusikulmion kanssa.
- **Kehyksen väri on ajattelun muste, ei palveluntarjoajan väri.** Kehys
  kantaa tason ja ajattelun; jos se olisi perheen värinen, koko kuvake olisi
  yhtä väriä eikä kuva erottuisi. Tausta ja Merkki käyttävät perheen väriä
  tasomuodossa, koska niissä ajattelu on erillinen viiva.
- **Off Kehyksessä on ohut harmaa viiva** (`--ah-muted`). Ensimmäinen
  versio piirsi sen uran värillä, jolloin valitsimen muut rivit (jotka
  näyttävät ajattelun off-tilassa) menettivät tasonsa näkyvistä.
- **Monikulmioiden koot on sovitettu näköä varten**, ei samaan
  sisäsäteeseen: kolmion sisäympyrä on pienin, joten kolmion sisällä kuva on
  pienempi kuin kuusikulmion sisällä.
- **Tason järjestys** on tuotteen oma (`familyTier`); OpenAI:n järjestys
  tulee hinnoista kuten nyt.
- **Gemini 3 Pro ja DeepSeek Chat** ovat edelleen esimerkkinimiä, joita
  tuotteen `modelFamily()` ei tunnista.

## Kysymykset

1. Kehys, Tausta vai Merkki?
2. Riittääkö ajattelulle viivan paksuus (Kehys), vaikka seitsemää tasoa ei
   lue yksittäisestä kuvakkeesta tarkasti, vai pitääkö tason olla
   laskettavissa (Merkin viivat)? Yhdistelmä on mahdollinen: Kehyksen kehys
   ja Merkin viivat sen oikealla puolella.
3. Tasottomalle perheelle ympyrä, vai ei tasomuotoa lainkaan?

## Evidenssi

Gitin ulkopuolella `/var/tmp/agent-keep/proto-workspace-header-actions/`:
`round-3-checks/` (check-roundin kuvat), `round-3-frames/` (kerrokset,
matriisi, ruudut, valitsin ja ikkunat 1280 / 390, vaalea ja tumma, kaikki
kolme suuntaa) ja `round-3-offline.html` (rakennettu sivu).

## Seuraava kierros

Kun suunta on valittu, ehdotan toteutusta ilman uutta kierrosta: Sarakkeen
asettelu (kierros 1) ja `ModelGlyph` valitulla kerrosjärjestelmällä samaan
toteutukseen, labin vertailu tämän kierroksen ikkunoihin todisteeksi. Jos
haluat yhdistelmän (kysymys 2), neljäs kierros vertaisi vain sitä ja
Kehystä rinnakkain, mukaan lukien Korkea kontrasti -teema.

---

# Työtilan toiminnot, kierros 2 · 10.12.2026

Kierros: `design-system/prototypes/rounds/2026-12-10-tyotilan-toiminnot-2/`.
Rakennus repojuuresta:

```sh
node design-system/prototypes/build-round.mjs rounds/2026-12-10-tyotilan-toiminnot-2
```

Tulos on `design-system/prototypes/dist/2026-12-10-tyotilan-toiminnot-2/offline.html`:
yksi itsenäinen tiedosto ilman kehyksiä, navigointia ja verkkoa, joten se
avautuu Habitatin näkymänä. `check-round.mjs` meni läpi (kaikki suunnat
vaaleana ja tummana, 1440 ja 390 px, 80 kuvaa, ei konsolivirheitä eikä
vaakavieritystä).

Valitsimessa ovat **1 Muoto**, **2 Kuva** ja **3 Kirjain**. Jokaisen sivun
yläreunassa on yksi rivi suunnasta ja suositus. Sivu on kaikissa sama:

1. **Tunnistus**: kaikki perheet ja tasot (Anthropic Fable/Opus/Sonnet/Haiku,
   OpenAI Astra/Sol/Terra/Luna, Gemini, DeepSeek ja tuntematon malli),
   ajattelutasot off → max samalla mallilla, sekä koot 48 (ruutu), 30
   (matala ruutu), 22 (valitsimen rivi), 16 (siru) ja 16 yksivärisenä
   vihreän painikkeen päällä.
2. **Malli-ruutu kymmenellä mallilla** eri ajattelutasoilla.
3. **Sama kuvake muualla**: keskustelun yläpalkin mallisiru (16 px) ja
   mallivalitsimen rivit (22 px), jonka ajattelutason segmentit piirtävät
   saman ajattelumerkin (16 px). Valitsin toimii.
4. **Otsake neljässä ikkunassa** (1600, 1280, kapea 1000 jossa ruutu on
   matala ja kuvake 30 px, puhelin 390), Avoimet-listan riveillä mallisiru.
   Malli-ruutu avaa valitsimen; valinta päivittää ruudun, painikkeen kuvakkeen
   ja "oma oletus" -merkinnän kaikissa ikkunoissa, ja "Käytä omaa oletusta"
   palauttaa sen.

## Akseli

**Miten mallin kuvake kertoo kolme asiaa**: perheen (palveluntarjoaja),
tason perheen sisällä (kyvykkyysjärjestys `modelPresentation.ts`:n
`familyTier`istä) ja ajattelutason (off, minimal, low, medium, high, xhigh,
max). Yksikään kuvake ei ole palveluntarjoajan logo tai sen muunnelma.
Perheen väri tulee reittien kirjainlaattojen tokeneista (`--ah-source-1`
OpenAI, `-2` Anthropic, `-3` Google), joten perhe näyttää samalta kuin sen
tilaus Asetukset › Tekoäly -sivulla. Ajattelu piirretään neutraalilla
musteella (`--ah-ink-2`), koska Anthropicin vihreä on lähellä
korostusväriä.

## Suunnat

- **1 Muoto** (suositus): perhe on muoto (Anthropic ympyrä, OpenAI
  kuusikulmio, Google pyöristetty neliö, DeepSeek kolmio, tuntematon
  katkoviiva), taso on täyttö alhaalta (kyvykkäin täysi, sitten 2/3, 1/3,
  kevyin pelkkä ääriviiva; tasoton perhe keskipiste) ja ajattelu kuusi
  kaarisegmenttiä muodon ympärillä, alkaen ylhäältä myötäpäivään. Alle
  21 px:n koossa segmentit sulautuvat yhdeksi kaareksi ja ura jää pois.
- **2 Kuva**: taso on kuva, joka esittää nimeään. OpenAI:n nimet ovat
  taivaankappaleita (Astra tähti, Sol aurinko, Terra maapallo, Luna kuu),
  Anthropicin runomuotoja, joten niiden kuva on tekstin määrä (Fable kirja,
  Opus täysi sivu, Sonnet kaksi säkeistöä, Haiku kolme riviä lyhyt–pitkä–
  lyhyt). Gemini on kaksi lomittuvaa ympyrää (kaksoset), DeepSeek aallot.
  Ajattelu on kolme nousevaa ajatuspistettä, joista kukin on ensin puolikas
  (rengas) ja sitten kokonainen: kuusi askelta kolmella pisteellä.
- **3 Kirjain**: perhe on laatan muoto ja väri (Anthropic ympyrä, OpenAI
  pyöristetty neliö, Google vinoneliö, DeepSeek kuusikulmio), taso on
  kirjain (F O S H, A S T L) ja sen paino (kyvykkäin lihavin), ajattelu
  kuuden palan mittari laatan oikealla puolella; pienenä yksi täyttyvä
  palkki. Kieli on sama kuin Asetusten kirjainlaatoissa.

Sarake on kaikissa suunnissa kierroksen 1 suunta 1 rakenteeltaan ennallaan.
Kevyt riffi Malli-ruudun kanssa: vihreän **Uusi keskustelu** -painikkeen
loppuun tulee työtilan mallin kuvake yksivärisenä (16 px), koska painike
aloittaa keskustelun juuri sillä mallilla; painikkeen vihje ja nimi kertovat
mallin ja ajattelutason sanoin. Puhelimessa kuvake jää pois, jotta painike
mahtuu yhdelle riville.

## Suositus

**1 Muoto.** Se on ainoa järjestelmä, jossa sekä taso että ajattelu luetaan
ilman opettelua: täysi on enemmän kuin puolillaan, pitkä kaari enemmän kuin
lyhyt, ja sama järjestys pätee kaikkiin perheisiin, myös tuleviin. Se pysyy
luettavana 16 px:n sirussa ja yksivärisenä vihreän painikkeen päällä, koska
siinä ei ole pieniä yksityiskohtia. Kuva (2) on kaunein ja muistettavin
isona, mutta OpenAI:n kuvien järjestys (tähti > aurinko > maa > kuu) pitää
opetella, ajatuspisteet ovat 16 px:ssä alle pikselin kokoisia, ja jokainen
uusi malliperhe vaatii uuden kuvasarjan. Kirjain (3) skaalautuu hyvin ja
sopii Asetusten laattoihin, mutta taso on kirjain eikä määrä, joten "S"
(Sonnet ja Sol) ei kerro, kumpi on kevyempi, ja mittari tuo laatan viereen
toisen elementin, joka 16 px:ssä on kapea palkki.

## Mitä näkymä olettaa hostilta

Ei mitään uutta. Perhe ja taso päätellään mallin tunnisteesta kuten
`modelFamily()` jo tekee, perhe reitistä (`modelRoutes`), ja ajattelutaso
on jo työtilan valinnassa (`workspaceModels[ws].thinking`) ja keskustelun
`ModelChip`issä. Toteutus olisi yksi `ModelGlyph`-komponentti
(`web/src/components/`), jonka `WorkspaceModelTile`, `ModelChip` ja
`ModelListPicker` ottavat käyttöön, ja `modelPresentation.ts`:ään perheen ja
tason palauttava funktio.

## Päätökset myöhempää tarkistusta varten

- **Perheen väri reittilaattojen tokeneista** (`--ah-source-*`).
  Vaihtoehdot: yksivärinen kaikkialla tai omat perhetokenit. Reittitokenit
  pitävät perheen samana kuin Asetusten tilauslaatassa eikä uusia tokeneita
  tarvita. Google API -avaimen laatta on tuotannossa sävyä 1 (sininen), mutta
  kierros antaa Googlelle sävyn 3 (violetti), jotta se erottuu OpenAI:sta;
  DeepSeek saa `--ah-glyph-6`:n, koska sen laattasävy 3 on Googlen.
- **Ajattelu neutraalilla musteella**, ei korostusvärillä. Anthropicin vihreä
  (`--ah-syntax-string`) on liian lähellä korostusta, ja korostus on varattu
  päätoiminnolle.
- **Tasoton perhe** (Gemini, DeepSeek: tuote ei tunne niille tasoja) saa
  keskipisteen (1), oman kuvan (2) tai perheen alkukirjaimen (3).
  Vaihtoehto: puolitäyttö. Puolitäyttö väittäisi tason, jota tuote ei tiedä.
- **Gemini 3 Pro ja DeepSeek Chat** ovat esimerkkinimiä luettelon muodossa;
  tuotteen `modelFamily()` ei tunnista niitä, joten niille ei näytetä
  kuvausta kuten nytkään.
- **Mallin taso ja ajattelu vain kuvakkeessa ja vihjeessä** Malli-ruudussa;
  arvorivi pysyy tuotannon "Sonnet 5.5 · oma oletus". Vaihtoehto: taso sanana
  arvoriville. 112 px:n ruutuun ei mahdu kolmea asiaa yhdelle riville, ja
  ruudun nimi (ruudunlukijalle) ja vihje kertovat tason sanoin.
- **Valitsimen muut rivit näyttävät ajattelun off-tilassa**; vain valittu
  rivi näyttää valitun tason. Muuten jokainen rivi väittäisi tason, jota ei
  ole valittu.
- **Valitsin aukeaa kierroksessa ikkunana sivun keskelle**, ei ruudun alle
  kuten tuotannon popover, koska arviointisivun kehykset leikkaavat
  ylivuodon. Sisältö on tuotannon `ModelListPicker`in merkintä.

## Kysymykset

1. Mikä järjestelmä: Muoto, Kuva vai Kirjain? Vai yhdistelmä, esimerkiksi
   Muodon täyttö ja kaari mutta Kuvan symboli isossa ruudussa?
2. Saako perhe värin (reittilaattojen sävyt), vai pitäisikö kuvakkeen olla
   yksivärinen kuten muut tuotteen kuvakkeet?
3. Kuuluuko mallin kuvake vihreään Uusi keskustelu -painikkeeseen, vai
   riittääkö se Malli-ruudussa?

## Evidenssi

Gitin ulkopuolella `/var/tmp/agent-keep/proto-workspace-header-actions/`:
`round-2-checks/` (check-roundin kuvat, myös valitsimen avaus ja valinta),
`round-2-frames/` (osioittain ja ikkunoittain, vaalea ja tumma) ja
`round-2-offline.html` (rakennettu sivu).

## Seuraava kierros

Kun järjestelmä on valittu, ehdotan toteutusta ilman uutta
prototyyppikierrosta: Sarakkeen asettelu (kierros 1) ja `ModelGlyph` samaan
toteutukseen, labin vertailu kierroksen ikkunoihin todisteeksi. Jos haluat
yhdistelmän (kysymys 1) tai värittömän version (kysymys 2), kolmas kierros
vertaisi vain valitun järjestelmän kahta tai kolmea muunnelmaa samalla
sivulla, mukaan lukien Korkea kontrasti -teema.

---

# Työtilan toiminnot, kierros 1 · 10.12.2026

Kierros: `design-system/prototypes/rounds/2026-12-10-tyotilan-toiminnot-1/`.
Rakennus repojuuresta:

```sh
node design-system/prototypes/build-round.mjs rounds/2026-12-10-tyotilan-toiminnot-1
```

Tulos on `design-system/prototypes/dist/2026-12-10-tyotilan-toiminnot-1/offline.html`:
yksi itsenäinen tiedosto ilman kehyksiä, navigointia ja verkkoa, joten se
avautuu Habitatin näkymänä. `check-round.mjs` meni läpi (kaikki suunnat
vaaleana ja tummana, 1440 ja 390 px, 84 kuvaa, ei konsolivirheitä eikä
vaakavieritystä).

Valitsimessa ovat **Nyt**, **1 Sarake**, **2 Pari** ja **3 Git**. Jokaisen
suunnan sivun yläreunassa on yksi rivi siitä, mitä suunta tekee, ja sen alla
sama otsake neljässä oikean levyisessä ikkunassa: työpöytä 1600 ja 1280 px
(sivupalkki ja työtilan sivu), kapea työpöytä 1000 px, jossa työtilan sivu
jää alle 760 px:n ja otsake rivittyy, sekä puhelin 390 px. Teema vaihtuu
yläpalkista. Ruudut (Kuvake, Nimi, Ääni, Malli) ovat ennallaan.

## Akseli

**Miten otsakkeen toiminta-alue järjestyy, kun Moninpeli on matala
painike pinossa**: Moninpelin paikka pinossa, sen korostus vihreään
Uusi keskustelu -painikkeeseen nähden ja pienten painikkeiden paikka.

Miksi Moninpeli on nyt korkea: tuotannossa se ei ole toimintosarakkeen
sisällä, vaan otsakkeen seuraava lapsi `WorkspaceActions`-sarakkeen
jälkeen, ja otsake venyttää lapsensa ruutujen korkuisiksi (120 px).

Mitta, joka ratkaisee kaiken: työpöydällä rivin painike on 32 px ja väli
6 px. Kolme painiketta päällekkäin on 108 px ja mahtuu ruudun korkeuteen
(120 px), neljä ei mahdu (146 px). Siksi Moninpeli ei voi vain liittyä
pinoon nykyisen kuvakerivin yläpuolelle: jokin kolmesta rivistä lähtee
pois sarakkeesta.

## Suunnat

- **Nyt**: tuotanto sellaisenaan, vertailuksi.
- **1 Sarake** (suositus): pino Uusi keskustelu (vihreä), Moninpeli, Uusi
  worktree, kaikki 168 px levyisiä ja 32 px korkeita, jaettu tasan ruudun
  korkeudelle. GitHub, Piilota ja Poista ovat pystysarakkeena pinon
  oikealla puolella. Otsake levenee 38 px, jotka Nimi-ruutu antaa.
  Kapealla työpöydällä toiminnot ovat yhdellä rivillä: Uusi keskustelu ja
  Moninpeli sanoina vasemmalla, worktree kuvakkeena ja pienet painikkeet
  oikealla, Poista erillään. Puhelimessa Uusi keskustelu, Moninpeli ja
  worktree-kuvake ovat ensimmäisellä rivillä, GitHub ja Piilota toisella
  rivillä vasemmalla ja Poista oikealla.
- **2 Pari**: sama järjestys ja sarake, mutta Moninpeli on vaaleanvihreä
  (`--ah-accent-soft`, reuna `--ah-accent-line`), jolloin Uusi keskustelu
  ja Moninpeli näkyvät parina: kaksi tapaa aloittaa keskustelu. Uusi
  worktree jää harmaaksi.
- **3 Git**: pino Uusi keskustelu, Uusi worktree, Moninpeli (Moninpeli
  tulee alimmaksi kuin uusi rivi). Pienet painikkeet lähtevät otsakkeesta
  otsakkeen alla olevan Git-rivin oikeaan päähän, GitHub haaran ja
  muutosten viereen. Otsake pysyy nykyisen levyisenä.

Kaikissa suunnissa Moninpeli saa `users`-kuvakkeen kuten Uusi worktree
oman kuvakkeensa, ja piilotetussa työtilassa Moninpeli on pois käytöstä
(tuotannossa se puuttuu kokonaan). Painikkeet kertovat ilmoituksella, mitä
tuotannossa tapahtuisi; Piilota oikeasti vaihtaa tilan ja kuvakkeen.

## Suositus

**1 Sarake.** Se on se, mitä pyysit, ja mitat tukevat sitä: kolme
sanallista toimintoa täyttää ruudun korkeuden tasan, ja kolme kuvaketta
mahtuu viereen samaan korkeuteen. Moninpeli on sovitulla paikallaan heti
Uusi keskustelu -painikkeen alla (moninpelin kierros 5, Sanana), ja vihreä
pysyy sivun ainoana päätoimintona. Pari (2) on houkutteleva, koska se
kertoo Moninpelin olevan keskustelun aloitus, mutta kaksi vihreää painiketta
kilpailee siitä, mikä on oletus. Git-rivi (3) pitää otsakkeen kapeampana,
mutta Piilota ja Poista eivät liity Gitiin, ja ne katoavat näkyvistä
silloin, kun työtila ei ole Git-repositorio (rivillä on vain huomautus).

## Mitä näkymä olettaa hostilta

Ei mitään uutta. Kaikki painikkeet ja niiden ehdot ovat tuotannossa jo:
`WorkspaceActions` (Uusi keskustelu, Uusi worktree vain Git-päätyöpuulle,
GitHub `git_summary.github_repo`-tiedosta, Piilota, Poista) ja
`StartMultiplayer` (näkyy, kun moninpeli on käytössä eikä työtila ole
piilotettu). Toteutus on pelkkää asettelua: `StartMultiplayer`in painike
siirtyy `WorkspaceActions`-ryhmän sisään (esim. `multiplayer`-paikka sen
propseissa) ja `WorkspaceHeader.css`:n `.ah-c2a-*`-säännöt muuttuvat.

## Päätökset myöhempää tarkistusta varten

- **Moninpeli saa kuvakkeen (`users`)**. Vaihtoehto: pelkkä sana kuten
  nyt. Valitsin kuvakkeen, koska pinossa muilla kahdella on kuvake ja
  ilman sitä teksti alkaisi eri kohdasta.
- **Pino jaetaan tasan 120 px:lle** (rivien väli 12 px, ei 6 px). Vaihtoehto:
  pino ylhäällä ja tyhjä tila alhaalla. Tasajako kohdistaa pinon ja
  kuvakesarakkeen ruutujen ylä- ja alareunaan.
- **Poista ei ole erillään sarakkeessa** suunnissa 1–2, koska kolme
  kuvaketta täyttää korkeuden. Punainen väri ja paikka alimpana erottavat
  sen; rivitetyssä otsakkeessa väli palaa kuten nyt.
- **Piilotetussa työtilassa Moninpeli näkyy pois käytöstä** suunnissa 1–3
  (tuotannossa se puuttuu). Näin pino ei muuta muotoaan piilotettaessa;
  syy on painikkeen vihjeessä. Tämä on muutos tuotantoon, jos suunta
  valitaan sellaisenaan.
- **Puhelimessa Uusi keskustelu ja Moninpeli jakavat rivin**, worktree
  kuvakkeena perässä. Vaihtoehto: Moninpeli kuvakkeena. Sana pidettiin,
  koska kierros 5 sovittiin sanana.
- **Malli-ruutu** on kierroksessa tuotannon `WorkspaceModelTile`n pinta
  kiinteällä arvolla, koska oikea ruutu hakee asetukset hostilta.
- **Ylläpitäjän kuvakaappausta ei löytynyt** briefin polusta
  (`/var/tmp/agent-keep/proto-workspace-header-actions/`), joten Nyt on
  rakennettu tuotannon koodista ja briefin kuvauksesta; se vastaa
  kuvausta (Moninpeli korkeana ruutuna oikealla).

## Kysymykset

1. Sarake vai Pari: pitääkö Moninpelin näyttää keskustelun aloitukselta
   (vaaleanvihreä), vai riittääkö paikka Uusi keskustelu -painikkeen alla?
2. Saako Nimi-ruutu kaventua 38 px (1 ja 2), vai pidetäänkö otsake nykyisen
   levyisenä (3)?
3. Piilotetussa työtilassa: Moninpeli pois käytöstä vai pois näkyvistä
   kuten nyt?

## Evidenssi

Gitin ulkopuolella `/var/tmp/agent-keep/proto-workspace-header-actions/`:
`round-1-checks/` (check-roundin kuvat), `round-1-frames/` (jokaisen
suunnan jokainen ikkuna erikseen, vaalea ja tumma) ja
`round-1-offline.html` (rakennettu sivu).

## Seuraava kierros

Kun suunta on valittu, ehdotan toteutusta suoraan ilman uutta
prototyyppikierrosta: muutos on asettelua kahdessa tiedostossa
(`WorkspaceActions`, `WorkspaceHeader.css`) ja `StartMultiplayer`in
siirto ryhmään, ja labin vertailu kierroksen ikkunoihin riittää
todisteeksi. Jos valitset Parin tai haluat Poiston vielä erilleen, toinen
kierros vertaisi vain sarakkeen sisäistä järjestystä (Poista erillään
valikossa vs sarakkeen alimpana) ja Moninpelin korostusta kontrastiteemassa.
