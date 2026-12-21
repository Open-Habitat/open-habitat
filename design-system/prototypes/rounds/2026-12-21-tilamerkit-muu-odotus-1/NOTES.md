# Tilamerkit · agentti odottaa muuta kuin sinua · kierros 1

1. **Sama merkki**: merkki on paikallaan ja sen piste himmeä, odottipa agentti mitä tahansa. Rivin nykyiset merkit kertovat lajin: kiertävät workerit, prosessin kehrä, kasvot tai kello.
2. **Merkissä**: merkin keskellä pisteen tilalla on se, mitä odotetaan: prosessi, ihminen tai kello. Workereita odottaessa keskusta on tyhjä ja workerit kiertävät sitä.
3. **Rivillä**: merkki on sama kuin suunnassa 1, ja rivin lopussa iän paikalla lukee, mitä odotetaan: *3 workeria*, *vienti*, *Eero* tai *14.30*.

**Suositus: 1 Sama merkki.** Kysymykset Jarille ovat lopussa.

Issue `proto-status-marks`. Muu merkkijoukko on päätetty ja toteutettu
(`status-marks-set`). Auki jäivät kierroksen F kysymykset 2 ja 3: miltä
näyttää agentti, joka odottaa workereitaan tai ajastettua herätystä. Tänään
sama asia näkyy eri tavoin:

| Agentti odottaa | Merkki nyt |
| --- | --- |
| workereita, kun vuoro on päättynyt | työskentelee (ovi kiertää) |
| workereita komennolla `taskfleet run wait` | himmeä piste, paikallaan |
| prosessia | himmeä piste, paikallaan |
| toista ihmistä (pyyntösi odottaa omistajaa) | palkki ei tiedä pyynnöstä; merkki on valmis |
| herätystä | valmis |

Kaikissa suunnissa **ovi kiertää vain, kun agentti itse työskentelee**, ja
jokainen odotus on kierroksessa F valittu paikallaan oleva merkki
korostusvärissä. Värit, kehrä, aalto, kasvot, osiot ja sinun vuorosi eivät
muutu. Rivi ei saa toista riviä.

**Akseli: missä rivi kertoo, mitä odotetaan.**

| Suunta | Milloin oikea | Hinta |
| --- | --- | --- |
| 1 Sama merkki | Tärkeintä on nähdä, tekeekö agentti työtä, odottaako se vai onko sinun vuorosi. Mitään uutta merkkiä ei tule. | Workerin tai prosessin nimen näkee vain osoittamalla riviä. Puhelimessa keskustelu pitää avata. Kapeassa palkissa herätys ja ihminen, joka ei ole paikalla, ovat pelkkä himmeä rengas. |
| 2 Merkissä | Lajin pitää näkyä samassa paikassa joka leveydellä, myös kapeassa palkissa. | Kolme uutta pientä kuviota opeteltavaksi. Kuvio syrjäyttää valitun kehrän silloin, kun prosessia odotetaan, joten prosessien määrä ei näy. Herätys ja ihminen näkyvät rivillä kahdesti. Kapean palkin kiekko on samassa kulmassa kuin kysymyksen kiekko. |
| 3 Rivillä | Haluat lukea palkista, mikä worker tai prosessi on kesken, avaamatta mitään. | Odotuksen kesto katoaa riviltä, joten jumiin jäänyttä odotusta ei huomaa (*Odotus venyy*). Pitkät otsikot lyhenevät. Kapeassa palkissa ei näy mitään enempää kuin suunnassa 1. |

## Suositus

**Sama merkki.** Varsinainen vika on, että odottava agentti näyttää
työskentelevältä tai valmiilta, ja sen korjaa jo yhteinen sääntö. Lajille on
rivillä valmiiksi oma merkkinsä: workerit kiertävät, prosessi on kehrä,
ihminen on kasvot ja herätys on kello. Suunnat 2 ja 3 kertovat pääosin saman
toiseen kertaan. Rivin ikä säilyy, ja se kertoo odotuksen keston. Jos nimi
osoittautuu tarpeelliseksi, suunnan 3 rivin loppu voidaan lisätä myöhemmin
saman merkin päälle.

## Tilat

- **Kaikki rinnakkain**: neljä odotusta työskentelevän, uuden vastauksen ja
  valmiin rivin rinnalla.
- **Vaiheittain**: Kevätjulkaisu työstä odotukseen (3 workeria, sitten 1),
  worker odottaa sinua, uusi vastaus. *Seuraava vaihe* vie eteenpäin.
- **Monta syytä**: workerit, prosessi ja herätys yhtä aikaa, 12 workerin
  aalto, sekä rivit, joissa sinun vuorosi voittaa. Suunnat 2 ja 3 nimeävät
  yhden kohteen järjestyksessä ihminen, workerit, prosessi, herätys; suunta 3
  lisää muiden määrän (*+2*).
- **Odotus venyy**: tunteja ja päiviä kestäneitä odotuksia.
- **Yhteys poikki**: tilaa ei tiedetä, joten kaikki suunnat näyttävät saman.
- **Näytä palkit kuten nyt** vaihtaa palkit nykyiseen esitykseen. Lähikuvassa
  nykyinen ja suunta ovat aina vierekkäin, liike pysäytettynä.

Rivin napautus avaa keskustelun oikealle (puhelimessa alle). Kapeaa palkkia ei
näytetä puhelimessa, koska siellä sitä ei ole.

## Kysymykset Jarille

1. Suunta 1, 2 vai 3?
2. Saako workereitaan odottava agentti lakata näyttämästä työskentelevältä?
   Workerit kiertävät yhä merkissä. Suositus: kyllä.
3. Saako herätystä odottava keskustelu näyttää odottavalta eikä valmiilta
   myös Hiljaisissa? Suositus: kyllä, koska se jatkaa itse. Osio ei muutu.

## Mitä toteutus tarvitsisi

- Suunta 1 on selaimen muutos: `agentMark` palauttaa `background`-tilan myös,
  kun vain workerit työskentelevät tai herätys on edessä. `ballOf` ja työtilan
  vihje seuraavat samaa sääntöä.
- Workerin ja prosessin nimet ovat jo rivimallissa (`waiting_on`), mutta
  suunnan 3 lyhyt nimi pitää valita niistä.
- **Oletus**: osallistujan odottava pyyntö ei ole tänään palkin tiedoissa.
  Se tarvitsee uuden tiedon rivimalliin kaikissa suunnissa, ja prototyyppi
  näyttää rivin Käynnissä-osiossa sen mukaisesti. Muut tilat toimivat ilman
  sitä.
- Suunnassa 2 kiertävät workerit eivät himmene, koska keskusta on tyhjä ja
  rengas näyttäisi muuten hetkittäin tyhjältä.

Tuotannon osia ovat `NowSections`, `AgentNavItem`, `NowDot`, `QuietSection`,
`HabitatMark`, `RowFaces`, `AgentHeader`, `ConversationFrame`, `UserMessage` ja
`AssistantMessage`. Kierroksen omia ovat suunnan 2 kuviot ja suunnan 3 rivin
loppu. Rivien toimintopainikkeet puuttuvat, ja otsake on ilman sovelluksen
kehystä, joten puhelimessa sen otsikko on sisennetty. Sivun kello on aina
10.05. Vain suomeksi.

## Rakentaminen

```sh
node design-system/prototypes/build-round.mjs rounds/2026-12-21-tilamerkit-muu-odotus-1
PLAYWRIGHT_BROWSERS_PATH=$HOME/.cache/ms-playwright \
  node design-system/prototypes/check-round.mjs rounds/2026-12-21-tilamerkit-muu-odotus-1 --out <kuvahakemisto>
```
