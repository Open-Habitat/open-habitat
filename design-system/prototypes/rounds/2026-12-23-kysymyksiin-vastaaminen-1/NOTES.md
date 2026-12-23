# Avoimiin kysymyksiin vastaaminen 1 · napit, oma vastaus ja Lisätietoa

1. **Paneeli**: kaikki kysymykset sivupaneelissa allekkain. Ensin näkyy pelkkä kysymys.
2. **Kentän yllä**: rivi aukeaa kentän yllä yhdeksi kysymykseksi kerrallaan. Ensin näkyvät kysymys ja selityksen ensimmäinen kappale.
3. **Arkki**: yksi kysymys kerrallaan omalla arkillaan. Ensin näkyvät kysymys, ensimmäinen kappale ja se, mitä kukin vastaus muuttaa.

**Suositus: 2 Kentän yllä.** Kysymykset Jarille ovat alempana.

Kierros 1 issuelle `proto-open-question-answers`. Jarin palaute 23.12.2026:
kysymyksiä on vaikea ymmärtää, ja niihin pitää voida vastata napilla, omin
sanoin ja lukea Lisätietoa-painikkeen takaa, mistä on kyse.

**Akseli: missä vastataan, ja kuinka paljon selitystä näkyy ennen kuin sitä
pyytää.** Kaikissa suunnissa on sama sisältö ja sama määrärivi kentän yllä
(”5 avointa kysymystä · Näytä”, valittu 17.12.).

| | 1 Paneeli | 2 Kentän yllä | 3 Arkki |
| --- | --- | --- | --- |
| Näkyvissä heti | Kysymys ja napit | Lisäksi ensimmäinen kappale | Lisäksi jokaisen vastauksen seuraus |
| Lisätietoa avaa | Koko selityksen ja seuraukset kortin sisään | Loput ja seuraukset, omassa vierityksessään; napit pysyvät näkyvissä | Loput selityksestä; napit siirtyvät alemmas |
| Oma vastaus | Painike avaa kentän korttiin. Jos vaihtoehtoja ei ole, kenttä on auki. | Painike vie kysymyksen lainaukseksi tavalliseen viestikenttään | Kenttä on aina nappien alla |
| Monta kysymystä | Kaikki näkyvissä, järjestys vapaa | Selaus 1 / 5; vastauksen jälkeen seuraava | Sama kuin 2 |
| Keskustelu | Näkyy vieressä, puhelimessa peittyy | Näkyy yläpuolella myös puhelimessa | Peittyy |
| Milloin oikea | Kysymyksiä on usein monta, ja niitä haluaa verrata | Kysymyksiä on yleensä 1–3, ja vastaus liittyy siihen, mitä agentti juuri kertoi | Päätökset ovat isoja, ja niihin keskitytään |
| Hinta | Kysymyksen ymmärtää vasta lisäpainalluksella. Paneeli korvaa auki olleen näkymän tai editorin. | Kysymyksistä ei näe listaa. Puhelimessa selitykselle jää noin neljännes näytöstä, joten taulukkoa joutuu vierittämään. | Pienikin kyllä/ei-kysymys peittää kaiken. Agentin viestiä ei voi lukea vastatessa. |

## Suositus

**Kentän yllä.** Palaute oli ensin se, että kysymystä ei ymmärrä. Paneeli ei
auta siihen ennen kuin painaa Lisätietoa; tässä ensimmäinen kappale kertoo
heti, mistä on kyse. Vastaaminen tapahtuu siinä, missä muutenkin
kirjoitetaan, joten toista tekstikenttää ei tarvita ja liitteet ja sanelu
toimivat myös omassa vastauksessa. Lähetetty viesti näkyy heti yläpuolella.

Tämä muuttaa 17.12. valintaa: rivi ei enää avaisi paneelia, eikä
kysymyslistaa olisi. Jos lista halutaan säilyttää, Paneeli toimii, kunhan sen
kortteihin lisätään ensimmäinen kappale.

## Mitä voi kokeilla

*Tilanne*-rivi vaihtaa tapauksen: Viisi kysymystä, Kyllä/ei (suositus),
Kolme vaihtoehtoa, Vain oma vastaus, Pitkä lisätieto (kappaleita ja taulukko)
ja Ilman lisätietoa. Viimeinen on kysymys, jonka agentti on kirjannut kuten
nyt: Lisätietoa-painiketta ei silloin näytetä.

Nappi lähettää tavallisen viestin, jossa on kysymys lainauksena ja napin
teksti, ja kysymys sulkeutuu. Oma vastaus tekee saman kirjoitetulla
tekstillä. Kun viimeiseen on vastattu, rivi poistuu ja keskustelu lähtee
Sinun vuorosi -osiosta. Paneelissa ja Arkissa keskustelu voi olla peitossa,
joten niissä näkyy kuittaus ”Vastasit: …”. Seuraava kysymys tulee edellisen
paikalle, joten vastaaminen on lukittu 0,4 s ajaksi: kaksoisnapsautus ei
vastaa kahteen (sama sääntö kuin tuotannon lupakysymyksessä).

Agentti vastaa prototyypissä heti jokaiseen viestiin. Oikeasti viides vastaus
voi lähteä, kun agentti vielä käsittelee ensimmäistä.

## Kysymykset Jarille

1. Mikä suunta? (Suositus 2.)
2. Saako rivi avata kysymyksen kentän ylle paneelin sijaan, jolloin listaa ei
   enää ole? (Suositus: kyllä; selaus 1 / 5 riittää.)
3. Lähteekö napin vastaus heti myös silloin, kun sitä ei voi perua? (Suositus:
   kyllä. Agentti kirjoittaa seurauksen Lisätietoihin, ja peruuttamaton teko
   kysytään tarvittaessa erikseen lupakysymyksellä.)
4. Lähteekö jokainen vastaus omana viestinään? (Suositus: kyllä. Agentti pääsee
   jatkamaan ensimmäisestä heti, eikä vastauksia tarvitse koota.)

## Mitä agentin puoli tarvitsee

Hahmotelma, ei toteutettu. `open_questions`-työkalun `open` saa nyt kentät
`text` (enintään 480 tavua) ja `options` (enintään 6 tekstiä, 160 tavua).

```json
{
  "action": "open",
  "text": "Suljenko 14 prototyyppitehtävää, joista olet jo valinnut suunnan?",
  "details": "Tehtävät ovat valmiita, mutta ne näkyvät yhä avoimina…\n\n…",
  "options": [
    { "label": "Kyllä, sulje", "effect": "Työlista lyhenee 14 rivillä." },
    { "label": "Ei vielä", "effect": "Tehtävät jäävät listalle." }
  ],
  "recommended": 0
}
```

- **`details`**: Markdownia, valinnainen, esimerkiksi enintään 8 000 tavua.
  Ensimmäinen kappale näkyy yksinään suunnissa 2 ja 3, joten sen pitää kertoa
  asia ilman jatkoa. Erillistä tiivistelmäkenttää ei tarvita.
- **`options[].effect`**: mitä vastaus muuttaa. Arkki ei toimi ilman tätä.
  Muissa suunnissa saman voisi kirjoittaa `details`-tekstiin, mutta omana
  kenttänä se ei unohdu yhdeltä vaihtoehdolta.
- **`recommended`**: suositellun vaihtoehdon indeksi, enintään yksi. Merkintä
  on oma kenttänsä, jotta sana ”suositus” ei päädy lähetettyyn vastaukseen.
- **Kun `details` puuttuu**, työkalu hyväksyy kysymyksen mutta sanoo
  tuloksessaan, että selitys puuttuu. Pakollinen kenttä tuottaisi täytettä
  yksinkertaisiin kysymyksiin.
- **Kirjaus ja siirto**: samat kentät `oh-open-question`-merkintään,
  daemonin lukijaan ja `contracts/v1/snapshot.schema.json`-skeemaan. Enintään
  12 kysymystä × 8 000 tavua on lähes 100 kt jokaisessa snapshotissa, joten
  toteutuksen pitää päättää raja tai hakea `details` vasta avattaessa.
- **Sulkeutuminen** ei muutu: kysymystä lainaava viesti sulkee sen jo nyt.

Ohjeteksti agenteille (`internal/daemon/host-context.md` ja agentin taito),
ehdotus englanniksi kuten muu ohje:

> Write the question so that someone who has not followed your work can answer
> it: plain words, no issue names, file names or internal terms. Give `details`
> for every question that is not trivial. Its first paragraph says what the
> matter is and why you ask now; the rest gives the background, your reasoning
> and what cannot be undone. Give each option a short label that reads as an
> answer and an `effect` that says what you will do if it is chosen. Mark one
> option as `recommended` when you have a view, and say why in `details`. Leave
> `options` out when the answer is a number, a name or free text.

`details` ei korjaa huonoa kysymystä: ohjeen ensimmäinen lause on palautteen
kannalta yhtä tärkeä kuin uusi kenttä.

## Tuotantoa ja omaa

Tuotantoa: AppShell, WorkspaceRail, NowSections, AgentHeader,
ConversationTimeline, UserMessage, AssistantMessage, Markdown, Composer,
OpenQuestionsNotice, ViewSplit, ViewHeader, ControlButton, TextArea ja Surface.
Omaa: kortin sisältö, kentän yllä aukeava kysymys, arkki, kuittaus ja
Lisätietoa. Arkki on rajattu sovelluksen alueelle, jotta valitsin ja
Tilanne-rivi toimivat sen ollessa auki; tuotannossa se olisi tavallinen
modaali.

Kysymysten tekstit ovat esimerkkejä viidestä päätösaiheesta. Niiden luvut ja
perustelut on keksitty, eikä niihin vastaaminen täällä päätä mitään.
Pysäyttävä kysymys (Pi odottaa) ei ole mukana; se vastataan keskustelussa
kuten nyt.

## Rakentaminen ja tarkistus

```sh
npm ci --prefix web
node design-system/prototypes/build-round.mjs rounds/2026-12-23-kysymyksiin-vastaaminen-1
PLAYWRIGHT_BROWSERS_PATH=$HOME/.cache/ms-playwright \
  node design-system/prototypes/check-round.mjs rounds/2026-12-23-kysymyksiin-vastaaminen-1 --out <kuvahakemisto>
```

Valitsin: 1–3 tai ←/→. Osoitteessa `?v=1…3` ja `?theme=light|dark|contrast`.
