# Kierros 1: Tilannekatsaus viestivirrassa · 13.12.2026

Kierros: `design-system/prototypes/rounds/2026-12-13-tilannekatsaus-virrassa-1/`.
Rakennus repojuuresta:

```sh
node design-system/prototypes/build-round.mjs rounds/2026-12-13-tilannekatsaus-virrassa-1
```

Tulos on `design-system/prototypes/dist/2026-12-13-tilannekatsaus-virrassa-1/offline.html`
(yksi itsenäinen tiedosto, ei verkkoa). Valitsimessa (ylhäällä, koska
jokaisen ikkunan alakeskellä on kenttä) ovat **1 · Perässä**,
**2 · Lukukohdassa** ja **3 · Rivi**. Sivun yläreunassa on yksi rivi
kustakin suunnasta: mitä se tekee toisin. Nykyisen suunnan rivi on
korostettu.

Ikkunat ovat **Työpöytä · leveä sarake 920** ja **Puhelin 390**, saman
dokumentin `srcdoc`-kehyksiä oikealla leveydellään. Kortti on tuotannon
`RecapCard` sellaisenaan (päivitys, asetukset, sulkeminen, luonti- ja
virhetila), samoin keskustelun runko, Uutta-erotin, työkortit
(`AgentTurn`, `ToolRow`, `BashToolCard`) ja kenttä. Sisältö on keksitty:
kuvitteellisen kuoron kevätkonsertin ohjelmalehti, henkilöt Saima Esimerkki
ja Veikko Kuvitelma.

Kytkimet vaihtavat molemmat ikkunat kerralla:

- **Vaihe**: *Palaat* (lähdit 9.46, palaat 10.25, katsaus tehtiin 10.19
  kolmen poissa ollessa tulleen viestin jälkeen), *Keskustelu jatkui*
  (vastasit 10.31, agentti 10.33, uutta katsausta ei vielä ole) ja
  *Uudempi katsaus* (uusi katsaus 10.37; lähdit 10.32 ja palaat 10.40).
- **Katsaus**: Valmis / Päivitetään / Epäonnistui (tuotannon
  aikakatkaisuteksti).
- **Suljettu**, **Vieritys** (Avautuu = suunnan oma avautumiskohta /
  Lopussa / Ylempänä) ja **Teema** (Päivä / Yö).

Ikkunoissa toimivat kortin omat painikkeet: päivitys (valmistuu hetken
päästä), asetukset (näyttää, mihin Asetukset › Tilannekatsaus avautuisi:
tämän keskustelun päälle, ja sulkeminen palaa tähän) ja sulkeminen.
Suunnassa 2 suljetun kortin saa takaisin erottimesta, ja suunnassa 3 rivin
voi avata ja pienentää.

## Akseli ja suunnat

Akseli: **missä kohtaa viestivirtaa kortti elää.** Kaikissa kortti on
virran rivi viestien tasolla, vierii niiden mukana eikä ole kiinni
kentässä tai yläpalkissa. Yläpalkissa ei ole katsauspainiketta.

| | 1 · Perässä | 2 · Lukukohdassa | 3 · Rivi |
|---|---|---|---|
| Paikka | viimeisimmän viestin perässä silloin, kun katsaus tehtiin | Uutta, kun olit poissa -erottimen alla, ennen poissa ollessa tulleita viestejä | rivi siinä, missä katsaus tehtiin |
| Avautuu | loppuun: kortti on kentän yllä | erottimeen: kortti ylimpänä, sen alla uudet viestit | loppuun |
| Ylös vieritettynä | kortti jää alas näkyvistä | kortti jää alas näkyvistä | rivi jää alas näkyvistä |
| Keskustelu jatkuu | kortti poistuu (vanhentunutta ei näytetä, kuten nyt) | kortti pysyy erottimen alla; sen paikka kertoo, mitä se kuvaa | rivi pysyy paikallaan historiana |
| Uudempi katsaus | vanha poissa, uusi viimeisimmän viestin perään | vanha poissa, uusi uuden erottimen alle | vanha jää katkoviivaiseksi riviksi "aiempi · 10.19", uusi rivi loppuun |
| Suljettu | ei mitään, kunnes tulee uudempi | erotin jää, ja siinä on Näytä katsaus | nykyinen rivi poistuu, vanhat rivit jäävät |
| Päivitetään / epäonnistui | kortti paikallaan, tuotannon luonti- tai virhetila | sama erottimen alla | rivillä "Tehdään katsausta…" tai "Katsausta ei voitu tehdä. Yritä uudelleen." ja päivitys |
| Puhelin | sama kortti, koko leveys | sama | rivin virke omalla rivillään, enintään kaksi riviä; aika jää pois |

## Suositus

**1 · Perässä.**

- Kortti on siellä, mistä luet viimeisimmän viestin ja minne kirjoitat:
  avattuna kortti on kentän yllä kuten nyt, mutta kuuluu virtaan ja vierii
  sen mukana, kuten pyysit.
- Se ei tarvitse uutta sääntöä. Vanhentunut automaattinen katsaus poistuu
  kuten nyt (design.md: kortti ei näytä vanhentunutta katsausta), ja
  sulkeminen pysyy voimassa, kunnes tulee uudempi. Yksi kortti kerrallaan.
- Paikka tulee katsauksen omasta `through`-viestistä, jonka historia jo
  kertoo.

Hinta: palatessa kortti on uusien viestien alla. Jos poissa ollessa tuli
paljon, luet ensin kortin lopusta ja vierität sitten ylös erottimeen.
**2 · Lukukohdassa** korjaa juuri tämän (kortti kertoo, mitä tuli, ja
viestit ovat sen alla), mutta silloin kortti on usein ylhäällä eikä kentän
luona, ja ilman poissaoloa sillä ei ole paikkaa (kierros sijoittaa sen
silloin kuten 1). **3 · Rivi** vie vähiten tilaa ja jättää katsaukset
historiaan, mutta varsinainen sisältö on painalluksen takana, ja
automaattinen katsaus on juuri sitä, mitä et pyytänyt: piilotettuna se jää
helposti lukematta.

## Mitä näkymä olettaa hostilta

Ei mitään uutta. Historia kantaa katsaukset jo omina merkintöinään
(`history.schema.json`, `kind: "recap"`, `through`, `generated_at`) Pi:n
historian järjestyksessä, ja `readRecap` antaa uusimman. Suunta 1 ja 2
tarvitsevat vain uusimman ja sen `through`-viestin; suunta 2 käyttää lisäksi
selaimen jo tuntemaa Uutta-erotinta (`useNewSinceAway`). Suunta 3 piirtää
myös vanhat katsaukset historian merkinnöistä. Kortin tilat (luodaan,
epäonnistui syineen, ei käytettävissä) ovat samat kuin nyt.

## Päätökset myöhempää tarkistusta varten

1. **Vanhentunut katsaus suunnassa 1 poistuu.** Vaihtoehto: jää virtaan
   historiaksi kuten 3:ssa. Miksi: nykyinen sääntö (Jari 25.10.) on, ettei
   vanhentunutta katsausta näytetä; virrassa sen paikka kertoisi iän, mutta
   pitkässä keskustelussa vanhoja kortteja kertyisi viestien väliin.
   Suunnat 2 ja 3 näyttävät toisen vaihtoehdon.
2. **Suljettu kortti suunnassa 1 ei jätä jälkeä.** Vaihtoehto: rivi kuten
   3:ssa tai painike erottimessa kuten 2:ssa. Miksi: sulkeminen on lupaus,
   ettei kortti palaa ennen uudempaa; jälki olisi uusi asia, joka pitää
   ohittaa. Katsauksen saa silti päivityksellä uudelleen vasta, kun kortti
   näkyy; tämä on avoin kohta, jos Jari haluaa katsauksen pyytämisen
   muualta (yläpalkista se poistui).
3. **Itse pyydetyn vanhentuneen katsauksen pyyntökortti** ("Pyydä lyhyt
   katsaus ennen kuin jatkat") jäi tästä kierroksesta pois. Ehdotus: se
   tulee suunnassa 1 samaan paikkaan, viimeisimmän viestin perään.
4. **Katsauksen pito, kun kirjoitat tai luet** (`useRecapHold`) säilyy
   sellaisenaan: kortti ilmestyy virtaan vasta tauon jälkeen. Virrassa
   viimeisimmän viestin perään ilmestyvä kortti voi siirtää vierityksen
   loppua; toteutuksessa kortti ei saa vetää lukijaa, joka on vierittänyt
   ylös (sama sääntö kuin uusilla viesteillä).
5. **Asetukset avautuvat keskustelun päälle**, kuten nykyinen
   `onOpenSettings`; kierros näyttää vain, mihin ne avautuisivat.
6. **Suunnassa 2 ilman poissaoloa kortti on lopussa**, eli toimii kuten 1.
   Vaihtoehto: ei korttia ollenkaan. Miksi: automaattinen katsaus tehdään
   myös silloin, kun olit paikalla, mutta hiljaa.
7. **Suunnan 3 rivillä ensimmäinen virke**, ei Seuraavaksi-riviä.
   Vaihtoehto: Seuraavaksi-rivi, joka on usein toiminnan kannalta
   tärkeämpi. Miksi: ensimmäinen virke kertoo, mistä katsaus on;
   Seuraavaksi ilman sitä on irrallinen.

## Kysymys Jarille

Ehdotan seuraavaksi toteutusta suoraan ilman uutta kierrosta: **1 ·
Perässä** (kortti viimeisimmän viestin perässä virrassa, avautuu loppuun,
vanhentunut poistuu, sulkeminen kuten nyt, puhelimessa sama). Käykö näin,
vai haluatko kortin paluun kohdalle (2), jolloin teen toisen kierroksen
siitä, mitä palatessa tapahtuu, kun poissa ollessa tuli paljon?

## Tarkistukset

- `check-round.mjs` meni läpi: kaikki kolme suuntaa vaaleana ja tummana,
  1440 ja 390 px, kunkin suunnan klikkauslista (vieritys, kolme vaihetta,
  päivitys, epäonnistuminen, suljettu), 84 kuvaa, ei konsolivirheitä eikä
  vaakavieritystä.
- Erillinen evidenssiajo kävi jokaisen suunnan läpi kaikissa vaiheissa ja
  tiloissa koko sivun kuvina sekä ikkunan sisäiset painallukset (asetukset,
  sulkeminen, 2:n Näytä katsaus, 3:n avaus); ei konsolivirheitä.
- Tuotantokoodia ei muutettu, joten web- ja selaintestejä ei ajettu.

## Evidenssi

Gitin ulkopuolella `/var/tmp/agent-keep/proto-recap-in-stream/`: `check/`
(`check-round.mjs`, 84 kuvaa) ja `shots/` (koko sivu: suunta × vaihe ×
tila, ikkunan sisäiset painallukset, Yö ja puhelin).
