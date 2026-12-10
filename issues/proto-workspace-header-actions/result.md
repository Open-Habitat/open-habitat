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
