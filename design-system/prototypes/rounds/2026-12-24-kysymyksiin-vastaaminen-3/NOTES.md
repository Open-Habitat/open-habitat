# Avoimiin kysymyksiin vastaaminen 3 · miten agentilta kysytään selvennystä

1. **Ketju**: kysymiselle on oma painike ja oma kenttä. Kysymykset ja vastaukset kertyvät selityksen alle, ja agentti on vastannut pariin arvattavaan kysymykseen valmiiksi.
2. **Yksi kenttä**: sivun alareunassa on yksi kenttä, ja valitsin *Kysy selvennystä / Vastaa* kertoo, mitä se tekee.
3. **Kohta**: osoitat kappaletta tai maalaat kohdan ja kysyt siitä. Vastaus jää siihen kohtaan.
4. **Uusi selitys**: agentti kirjoittaa selityksen uudelleen kysymyksesi perusteella, ja sivu merkitsee muuttuneet kohdat.

**Suositus: 1 Ketju.** Kysymykset Jarille ovat alempana.

Kierros 3 issuelle `proto-open-question-answers`. Pohjana on kierroksen 2
Sivu, jonka Jari valitsi 24.12.2026: paneeli kääntyy kysymyksen omaksi sivuksi,
ja vastausnapit ovat selityksen lopussa.

| | 1 Ketju | 2 Yksi kenttä | 3 Kohta | 4 Uusi selitys |
| --- | --- | --- | --- | --- |
| Mihin kysymys kirjoitetaan | Painikkeesta aukeavaan kenttään selityksen lopussa | Alareunan kenttään, joka on aina näkyvissä | Kappaleen alle aukeavaan kenttään | Kuten 1 |
| Mihin vastaus tulee | Selityksen alle | Selityksen alle | Kappaleen alle | Selitykseen itseensä |
| Kolme kysymystä | Uusin auki, vanhat yhden rivin mittaisina | Kaikki auki, sivu pitenee | Hajallaan eri kohdissa | Selitys pysyy yhtenä tekstinä |
| Suositus vaihtuu | Vanha perustelu jää selitykseen | Kuten 1 | Kuten 1 | Myös perustelu vaihtuu |
| Vahinkovastaus | Kaksi eri paikkaa ja kenttää | Sama kenttä, joten riski on suurin | Kaksi eri paikkaa ja kenttää | Kuten 1 |
| Milloin oikea | Kysymyksiä on yksi tai pari, ja agentti voi olla kiireinen | Ihminen keskustelee pitkään ennen päätöstä | Selitys on pitkä ja yksi kohta siinä epäselvä | Selitystä luetaan uudelleen myöhemmin |
| Hinta | Agentin pitää arvata hyviä kysymyksiä, muuten lista on turha | Kenttä vie puhelimessa kolmanneksen sivusta | Painike joka kappaleessa; uusinta vastausta joutuu etsimään | Lyhytkin vastaus vaatii lukemaan muuttuneet kohdat, ja agentti voi samalla muuttaa muuta |

## Suositus

**Ketju.** Kysyminen ja vastaaminen tapahtuvat eri paikoissa, eikä kentän
tehtävää tarvitse tarkistaa valitsimesta. Valmiit vastaukset ovat ainoa ratkaisu,
joka auttaa myös silloin, kun agentti on kiireinen tai yhteys poikki: ne voi
lukea heti.

Kohta on toiseksi paras, ja sen voi lisätä Ketjuun myöhemmin: maalattu kohta
tulisi kysymykseen lainaukseksi, mutta vastaus ketjuun.

## Kysyykö vai vastaako teksti

Nämä ovat samat kaikissa suunnissa:

1. Kentän yläreunassa lukee *Kysyt agentilta. Avoin kysymys jää auki.* tai
   *Vastaat. Avoin kysymys sulkeutuu.* Myös lähetyspainike on eri: *Kysy* tai
   *Lähetä vastaus*. Vastauskentällä on lisäksi paksumpi reuna.
2. Sivulla on auki vain yksi kenttä kerrallaan. Toisen avaaminen sulkee
   ensimmäisen, ja kirjoitettu teksti säilyy.
3. Enter lähettää kysymyksen mutta ei koskaan vastausta. Vastaus lähtee vain
   painikkeesta.
4. Jos oma vastaus päättyy kysymysmerkkiin, sivu pysähtyy ja kysyy, oliko se
   kysymys agentille.
5. Kun agentin vastaus saapuu, näkyvissä olevat vastausnapit pysyvät paikallaan.
   Puoleen sekuntiin painallus ei vastaa, koska se oli tarkoitettu edelliselle
   näkymälle.
6. Suunnassa 2 kenttä on Kysy-tilassa sivulle tullessa ja jokaisen lähetyksen
   jälkeen.

## Tilanteet

*Tilanne* vaihtaa näkymän. Sovelluksen alla on sama suunta kolmessa puhelimessa.

- **Ensimmäinen kysymys**: kysy, ja vastaus tulee 2,6 sekunnissa.
- **Agentti tekee muuta**: kysymys on jonossa. Voit lukea, kysyä lisää, vastata
  tai poistua. *Agentti vastaa nyt* tuo vastauksen.
- **Vastaus tulee muualla ollessa**: listan kortti kertoo vastauksesta. Jos
  suljet paneelin ennen vastausta, tieto tulee viestikentän yläpuolelle.
- **Kolme kysymystä**: kolme kysymystä peräkkäin.
- **Suositus vaihtuu**: merkki siirtyy toiseen nappiin, ja nappien yllä lukee
  aiempi suositus. Nappien järjestys ei muutu.
- **Agentti peruu kysymyksen**: nappien tilalle tulee syy, ja kysymys poistuu
  listasta.
- **Vastaus jää tulematta**: agentti lopetti työnsä vastaamatta. Voit kysyä
  uudelleen tai katsoa keskustelusta. Kierroksesta 2 tämä puuttui.
- **Yhteys poikki**: selityksen voi lukea ja tekstiä kirjoittaa. Mitään ei voi
  lähettää, eikä mikään lähde itsestään, kun yhteys palaa.
- **Vain oma vastaus**: kysymys, jossa ei ole nappeja. Siinä vahinkovastaus on
  helpoin tehdä.

Jos vastaat ennen kuin agentti on selventänyt, vastauksesi pätee ja selvennys
tulee vain keskusteluun. Lista kertoo tämän.

Selvennyskentässä on valmiina esimerkkikysymys, jotta vastaus sopii siihen;
tuotannossa kenttä on tyhjä. Muuhun kysymykseen prototyyppi vastaa
paikkatekstillä. Suunnassa 3 esimerkki riippuu kappaleesta.

## Kysymykset Jarille

1. Mikä suunta? (Suositus 1.)
2. Kirjoittaako agentti valmiiksi vastauksia arvattaviin kysymyksiin?
   (Suositus: kyllä, enintään kolme ja vain kun ne auttavat päättämään.)
3. Saako agentti vaihtaa suositustaan tai perua kysymyksen selvennyksen
   jälkeen? (Suositus: kyllä, kunhan sivu kertoo siitä aina.)

## Mitä toteutus tarvitsee

Kierrosten 1 ja 2 hahmotelma pätee (`details`, `options[].effect`,
`recommended`, selvennyspyynnön erottaminen vastauksesta ja
`open_questions`-työkalun uusi toiminto, joka liittää vastauksen kysymykseen).
Tämä kierros lisää:

- Yhdellä kysymyksellä voi olla monta selvennyspyyntöä, joten jokainen tarvitsee
  oman tunnuksen, johon agentti vastaa.
- Sama toiminto voi vaihtaa suosituksen tai perua kysymyksen syyn kanssa.
- *Jonossa* ja *Agentti lopetti työnsä* tulevat siitä, minkä palvelin tietää
  viestin toimituksesta ja vuoron päättymisestä. Aika-arviota ei näytetä, koska
  sitä ei ole.
- Suunta 1: `ready`, enintään kolme kysymystä vastauksineen.
- Suunta 3: selvennyspyynnön mukana kulkee lainattu kohta tekstinä. Jos agentti
  muuttaa selitystä, kohtaa ei ehkä enää löydy, ja vastaus siirtyy loppuun.
- Suunta 4: agentti lähettää koko uuden selityksen, ja palvelin säilyttää
  alkuperäisen. Muuttuneet kohdat päätellään tekstejä vertaamalla.
- Suunnissa 1–3 agentin ohjeen pitää sanoa, että perustelu suositukselle
  kirjoitetaan niin, ettei se jää harhaanjohtavaksi, kun suositus vaihtuu.

Uusi toiminto muuttaa agentin työkalun ja selaimen välistä sopimusta, joten se
suunnitellaan toteutusissuessa.

## Mikä jäi pois

Kysyminen tavallisesta viestikentästä oli kierroksen 2 suunta 4, eikä Jari
valinnut sitä. Sivun kysymykset ja vastaukset näkyvät silti aina myös
keskustelussa.

## Tuotantoa ja omaa

Tuotantoa: AppShell, WorkspaceRail, AgentHeader, ConversationTimeline,
UserMessage, AssistantMessage, Markdown, Composer, OpenQuestionsNotice,
ViewSplit, ViewHeader, ControlButton, Segmented, TextArea ja Callout. Omaa:
kortin sisältö, vastausnappi seurausriveineen, kysymyksen sivu, kentän
tehtävärivi, ketju, kappaleen painike, muutosmerkinnät ja kuittaus. Tekstit ovat
vain suomeksi; englanti ja muut kielet tehdään toteutuksessa. Kysymysten luvut
on keksitty.

## Rakentaminen ja tarkistus

```sh
npm ci --prefix web
node design-system/prototypes/build-round.mjs rounds/2026-12-24-kysymyksiin-vastaaminen-3
PLAYWRIGHT_BROWSERS_PATH=$HOME/.cache/ms-playwright \
  node design-system/prototypes/check-round.mjs rounds/2026-12-24-kysymyksiin-vastaaminen-3 --out <kuvahakemisto>
```

Valitsin: 1–4 tai ←/→. Osoitteessa `?v=1…4` ja `?theme=light|dark|contrast`.
