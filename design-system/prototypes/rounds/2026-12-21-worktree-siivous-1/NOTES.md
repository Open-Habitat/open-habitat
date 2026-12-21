# Worktreiden siivous säännöllä – kierros 1

1. **Kertoo jälkeen**: Habitat siivoaa itse viikon jälkeen, ja etusivun ilmoitus kertoo tuloksen. Jokaisella worktreellä on oma päivä.
2. **Varoittaa ennen**: siivous on kerran viikossa, maanantaina. Edellisenä päivänä tulee varoitus, ja koko erän voi siirtää viikolla.
3. **Kysyy**: valmiit kertyvät valintalistaksi, ja kello näkyy, kunnes ne on käsitelty. Mitään ei poistu ilman painallusta.

**Suositus: 1 Kertoo jälkeen**, ja ennen sitä 3 välivaiheena. Suunnitelma sallii
vain ehdotukset, kunnes on osoitettu, ettei samanaikainen kirjoitus voi hukata
tietoa. Listat ovat samat, joten välivaihe ei mene hukkaan.

Issue `feature-compare-rule-based-cleanup`, prototyyppibrief sen `result.md`:ssä.

**Akseli: milloin Habitat puhuu sinulle, eli mitä hiljaisuus tarkoittaa.**
Ehdot, viikon odotus, viimeinen tarkistus ja palautus ovat kaikissa samat.

| Suunta | Jos et tee mitään | Milloin oikea | Hinta |
| --- | --- | --- | --- |
| 1 Kertoo jälkeen | Worktreet poistuvat | Ehtoihin luotetaan, ja halutaan vähiten keskeytyksiä | Poiston huomaa vasta jälkeenpäin. Viikon aikana päivä näkyy vain Tallennustilassa ja työtilan sivulla |
| 2 Varoittaa ennen | Worktreet poistuvat | Halutaan viimeinen tilaisuus sanoa ei | Ilmoitus joka viikko, jona on siivottavaa. Worktree voi odottaa lähes kaksi viikkoa |
| 3 Kysyy | Kaikki jää | Automaattiseen poistoon ei vielä luoteta | Työ jää ihmiselle. Ero nykyiseen Siivoa kaikki yhdistetyt -painikkeeseen on pieni: tiukemmat ehdot, valinta ja muistutus |

Suositus on 1, koska sääntö poistaa vain sellaista, minkä haara sisältää
kokonaan. Varoitus pyytäisi silloin huomiota asiaan, jossa ei ole menetettävää.

## Mitä kierros paljasti

Sääntö vapauttaa vähän tilaa. Esimerkissä se siivoaa 544 Mt ja jättää 7,4 Gt.
Luvut ovat keksittyjä, mutta syy on suunnitelmassa: worktree jää, jos siinä on
yksikin Gitin ohittama tiedosto, ja suurin osa tilasta on yleensä juuri
`node_modules`- ja käännöshakemistoissa. Sääntö siistii listaa enemmän kuin
tyhjentää levyä.

## Sivu

Ylhäällä on suuntien rivit ja labin valinnat: päivä, mitä tapahtuu juuri ennen
poistoa, ja tilanne (ei siivottavaa, etärepo ei vastaa, tila täynnä, siivous
keskeytyi, oli jo poistettu). *Mitä näet, jos et tee mitään* näyttää saman viikon
valitussa suunnassa. Sen alla ovat elävinä Tallennustila ja saman tiedon rivit
työtilan sivulla: käyttöönotto ja sen esikatselu, Pidä ja Kumoa, säännön
lopetus, syyt, tulos ja palautus. Piilotettu työtila (ke 20.1.) on sama kaikissa.
*Vastaa ensin itse* kysyy, mitä poistuu, milloin tila vapautuu ja mitä voi
palauttaa.

Tuotannon osat: `ControlButton`, `Segmented`, `Checkbox`, `Surface`,
`WarningBannerView`, `StatusBell`, `TrashModal`, `Facts` ja Tallennustilan
riviluokat. Rivit on koottu niistä, koska `WorktreeList` ei tunne päivää eikä
poikkeusta. Katkoviivakehykset ovat arvioinnin kehys. Kaikki tieto on
synteettistä. Nykyinen käsin tehtävä joukkosiivous säilyisi, mutta sitä ei ole
piirretty. Teksti on vain suomeksi; englanti tehdään valitulle suunnalle.

URL: `?v=1…3`, `?theme=light|dark|contrast`.

## Mitä näkymä olettaa hostilta

Daemon tallentaa suostumuksen, poikkeukset, viikon alun ja viimeisimmän
siivouksen tuloksen syineen. Suunta 2 tarvitsee lisäksi yhteisen siivouspäivän
ja siirron. Suunta 3 ei tarvitse poistoa ilman pyyntöä. Palautus on uusi
komento: worktree luodaan säilyneestä haarasta. Mitään tästä ei ole toteutettu,
eikä prototyyppi todista poiston turvallisuutta.

## Kysymykset Jarille

1. Mikä suunta? (Suositus 1, välivaiheena 3.)
2. Saako sääntö poistaa worktreen, jossa on vain tunnettuja uudelleen luotavia
   hakemistoja, kuten `node_modules`? Ilman sitä tilaa vapautuu vähän.
   (Suositus: ei vielä. Tallennustilan erittely siivoaa ne jo pyynnöstä.)
3. Riittääkö palautukseksi worktree haarasta, ilman kopiota roskakorissa?
   (Suositus: riittää, koska ehdot eivät päästä läpi mitään, mitä haarassa ei ole.)

## Rakentaminen ja tarkistus

```
npm ci --prefix web
node design-system/prototypes/build-round.mjs rounds/2026-12-21-worktree-siivous-1
PLAYWRIGHT_BROWSERS_PATH=$HOME/.cache/ms-playwright \
  node design-system/prototypes/check-round.mjs rounds/2026-12-21-worktree-siivous-1 --out <kuvahakemisto>
```
