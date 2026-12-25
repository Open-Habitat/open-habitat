# Mihin työtilaan uusi keskustelu menee, kierros 2

Kierros odottaa valintaa. Havainnot, hinnat ja toteutuksen tarpeet ovat
muistiinpanoissa:
`design-system/prototypes/rounds/2026-12-25-ensisilmays-2-tyotila/NOTES.md`.
Kierros 1 (`2026-12-25-ensisilmays-1`) koski sitä, mitä ruutu sanoo ensin.

Akseli on, miten oikea työtila löytyy. Jokaisen suunnan voi avata plussalla,
kentällä tai molemmilla.

1. **Koti:** kaikki alkaa yhdestä työtilasta, ja agentti käy muissa sieltä.
2. **Lukee viestin:** sanat kertovat paikan, ja ehdotus syineen näkyy
   lähetysnuolen vieressä. Toimii ilman mallia.
3. **Näet paikan** (suositus, plus joka sivulla ja kenttä etusivulla): plus
   aloittaa siitä, missä olet, ja etusivulla painat yhtä neljästä viimeksi
   käyttämästäsi.

## Mitä näkymä olettaa

- Viimeksi käytetyt luetaan keskustelujen ajoista. Uutta tallennettavaa ei ole.
- Työtilan voi vaihtaa vapaasti ennen ensimmäistä viestiä. Sen jälkeen siirto
  on uusi keskustelu oikeassa paikassa, eikä tuotteessa ole sitä vielä.
- Suunta 1 tarvitsee uuden asetuksen (koti), suunnat 2 ja 3 eivät.

## Kysymykset ylläpitäjälle

1. Suunta: 1, 2 vai 3?
2. Plus, kenttä vai molemmat?
3. Tehdäänkö siirto ensimmäisen viestin jälkeen heti vai myöhemmin? Suositus
   on myöhemmin.
4. Vain suunnassa 1: saako ylläpitäjä osoittaa kodin muille?

Rakennettu sivu: `~/.local/state/oh-conductor/proto/first-look-2/offline.html`.

## Tarkistus

- `check-round.mjs`: kaikki suunnat vaaleana ja tummana, 1440 ja 390 px.
- Eristetty kehys (`sandbox="allow-scripts"`) ja Habitatin sisältökäytäntö,
  `#ah-theme=light|dark`, 1280 ja 390 px: jokainen näkyvä painike ja linkki
  kunkin suunnan ja hetken aloitusnäkymässä painettiin yksi kerrallaan ilman
  virheitä. Lopullisella versiolla ajettiin 1280 px vaaleana Plus ja Molemmat,
  1280 px tummana Kenttä ja 390 px tummana Molemmat. Muut parit ajettiin
  hieman aiemmalla versiolla.
- Näppäimistöllä: lähetys, paikan valinta, luettelo, haku ja Esc.

Kukaan tuotetta ennen näkemätön ei ole kokeillut suuntia, joten
hyväksymisehto uudesta ihmisestä on auki.
