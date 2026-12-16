# Lähetetty agenttiviesti: teko eikä saapunut viesti

Nykyinen lähetetty viesti (A Peili) on saapuneen kirjeen peilikuva: sama
täytetty pinta, sama vihreä reuna ja sama otsikkorivi. Siksi lähettäjän
keskustelussa se näyttää viestiltä, joka tuli jostain. Akseli on se, **mikä
lähetys on agentin vuorossa**: työrivi, oma kuitti vai osa agentin puhetta.
Saapunut kirje on kaikissa suunnissa tuotannon `AgentLetter direction="in"`
ennallaan, ja se näkyy aina vieressä.

Sivulla on kaksi keksittyä keskustelua rinnakkain (puhelimella allekkain):
Hinnaston päivitys lähettää lyhyen viestin, saa lainaavan vastauksen,
vastaa siihen pitkällä lainaavalla viestillä kiireiseen keskusteluun
(jonossa) ja yrittää kolmanteen keskusteluun, joka ei ota viestiä vastaan.
Kevään uutiskirje saa ja lähettää. "Uutiskirje vapautuu" päättää uutiskirjeen
vuoron, jolloin jonossa ollut viesti saapuu ja lähettäjän tila muuttuu
Perillä-tilaksi. Teemat vaihtuvat yläpalkista; valitsin tai näppäimet 1–3
vaihtavat suunnan.

| Suunta | Lähetys on | Erottuu saapuneesta | Hinta |
| --- | --- | --- | --- |
| 1 Rivi | Työrivi kuten työkalu: "› Lähetti viestin ↗ Kevään uutiskirje · 12.43 · ✓ Perillä 12.43" ja tekstin ensimmäinen rivi. Painallus avaa koko viestin ja lainauksen. | Ei korttia lainkaan; agentin sarakkeessa, työn kielellä. | Viestin teksti on kiinni; pitkä viesti pitää avata. |
| 2 Kuitti | Oma kortti agentin sarakkeessa: ääriviiva ilman täyttöä, paksumpi harmaa alkureuna, "↗ Lähetetty" -merkki ja alhaalla toimituksen polku Lähetetty → Jonossa → Perillä. | Täyttö, väri ja suunta eroavat; tila on näkyvissä. | Edelleen kortti viestivirrassa; vie eniten tilaa. |
| 3 Liite | Agentin oma vastaus kantaa lähetyksen: "↗ Lähetin keskusteluun … · tila" ja viesti lainauksena, pitkä viesti leikattuna "Näytä koko viesti". Ilman vastausta lainaus seisoo yksin. | Viesti on agentin puhetta, ei omaa lähettäjää. | Riippuu vastauksesta; yksin seisova lainaus on heikompi, ja vaihe ei sulkeudu lähetykseen. |

Suunnat 1 ja 3 näyttävät tilan sanana ja merkkinä (✓ Perillä, jonomerkki
Jonossa, varoitus Ei lähetetty), suunta 2 polkuna. Väri on vain toinen vihje.

## Mitä näkymä olettaa hostilta

- **Perillä ja sen aika** puuttuvat nyt. `agent_message_sent` kertoo vain
  lähetyshetken tilan (`pending`/`held`) ja tavan (`send`/`follow-up`/
  `steer`). Jonossa → Perillä vaatii, että daemon kertoo lähettäjän
  historialle, milloin kohde otti viestin vastaan (kohteen historiassa on
  saman `message_id`:n merkintä).
- **Ei lähetetty** piirretään nyt epäonnistuneena työkalurivinä, koska
  historia tunnistaa vain onnistuneen tyypitetyn tuloksen. Kieltäytymisen
  (`control_uncertain` ym.) näyttäminen lähetyksen muodossa vaatii
  tyypitetyn kieltäytymisen CLI:ltä.
- "Jonossa, X työskentelee" vastaa `follow-up`-lähetystä kiireiseen
  keskusteluun; teksti on kierroksen, ei sopimuksen.

Uutiskirjeen jonorivi alhaalla on vain konteksti, ei tuotannon jono.
