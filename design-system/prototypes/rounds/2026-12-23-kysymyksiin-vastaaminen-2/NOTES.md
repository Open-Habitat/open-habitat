# Avoimiin kysymyksiin vastaaminen 2 · missä selitys aukeaa

1. **Kortti**: selitys aukeaa kortin sisään, ja muut kysymykset siirtyvät alemmas.
2. **Sivu**: paneeli kääntyy kysymyksen omaksi sivuksi. Napit ovat selityksen lopussa, ja nuoli vie takaisin listaan.
3. **Vieressä**: leveä lukunäkymä aukeaa keskustelun päälle. Lista ja napit pysyvät vieressä.
4. **Keskustelu**: selitys aukeaa keskustelun loppuun, ja selvennystä kysytään tavallisesta viestikentästä.

**Suositus: 2 Sivu.** Kysymykset Jarille ovat alempana.

Kierros 2 issuelle `proto-open-question-answers`. Pohjana on kierroksen 1
Paneeli, jonka Jari valitsi 23.12.2026. Samalla sovittiin, että agentti
kirjoittaa selityksen vapaassa muodossa, jokaisen vastausnapin alla on lyhyt
seurausrivi ja selityksestä voi kysyä selvennystä.

| | 1 Kortti | 2 Sivu | 3 Vieressä | 4 Keskustelu |
| --- | --- | --- | --- | --- |
| Muut kysymykset | Samassa listassa, pitkän selityksen alla kaukana | Piilossa, nuoli palauttaa samaan kohtaan | Näkyvät koko ajan | Näkyvät; puhelimessa eivät |
| Napit | Selityksen alla | Selityksen lopussa | Vieressä koko ajan; puhelimessa lopussa | Vieressä koko ajan; puhelimessa lopussa |
| Keskustelu | Näkyy | Näkyy | Peittyy | Selitys on sen osa |
| Taulukko, 1440 px | Kapein | Mahtuu, paneelin voi laajentaa | Väljin | Väljä |
| Puhelin | Taulukon sarakkeet jäävät hyvin kapeiksi | Koko näytön leveys | Sama kuin 2 | Kortin levyinen, ja viestikenttä vie tilaa |
| Milloin oikea | Selitykset ovat yhden tai kahden kappaleen mittaisia | Pituus vaihtelee | Selitykset ovat yleensä pitkiä ja taulukollisia | Päätös syntyy keskustelemalla |
| Hinta | Pitkä selitys työntää napit ja muut kysymykset pois näkyvistä | Kahta kysymystä ei voi verrata rinnakkain | Peittää keskustelun myös kahden rivin selityksen takia; oma asettelu puhelimelle | Selitys näyttää viestiltä, jota historiassa ei ole, ja paikka vaihtuu paneelista keskusteluun |

## Suositus

**Sivu.** Se on ainoa, joka toimii samalla tavalla kahden rivin ja kahden
näytöllisen selitykselle sekä työpöydällä että puhelimessa. Luettuaan ihminen
on nappien kohdalla. Selvennys ja sen vastaus mahtuvat selityksen perään
työntämättä muita kysymyksiä. Leveän taulukon voi lukea paneelin nykyisellä
laajennuspainikkeella, joten erillistä lukunäkymää ei tarvita. Helppoon
kysymykseen voi yhä vastata suoraan listasta avaamatta sivua.

Vieressä on toiseksi paras, jos muiden kysymysten näkyminen lukiessa on
tärkeämpää kuin keskustelun näkyminen.

## Kysy selvennystä

1. Painike on kortissa Lisätietoa-painikkeen vieressä ja selityksen lopussa.
   Kortista painettuna se avaa selityksen ja kentän samalla kertaa.
2. Kysymys lähtee agentille tavallisena viestinä, joka lainaa avointa
   kysymystä. Se ja agentin vastaus näkyvät siksi myös keskustelussa.
3. Selityksen perään tulee oma kysymys ja *Lähetetty agentille. Vastaus tulee
   tähän.* Agentin vastaus ilmestyy sen alle.
4. Avoin kysymys pysyy auki, määrä ei muutu ja napit toimivat koko ajan, myös
   vastausta odottaessa.
5. Jos ihminen on ehtinyt muualle, kortissa lukee *Agentti vastasi
   selvennykseesi. Lue vastaus*.

Suunnassa 4 selvennys kirjoitetaan viestikenttään lainauksen alle, eikä
paneeliin tarvita toista kenttää.

## Mitä voi kokeilla

Sivu avautuu tilanteeseen, jossa viisi kysymystä on auki ja yhden pitkä selitys
on näkyvissä. Sovelluksen alla on sama suunta kolmessa puhelimessa: lyhyt
selitys, pitkä selitys ja selvennys, johon agentin vastaus saapuu. *Tilanne*
vaihtaa näkymän: Pitkä selitys, Lyhyt selitys, Selvennys saapuu, Vain oma
vastaus ja Pelkkä lista.

Selvennyskentässä on valmiina esimerkkikysymys, jotta vastaus sopii siihen;
tuotannossa kenttä on tyhjä. Muuhun kysymykseen prototyyppi vastaa
paikkatekstillä. Vastaus tulee aina 2,6 sekunnissa; oikea agentti voi olla
kesken muuta työtä ja vastata vasta minuuttien päästä.

## Kysymykset Jarille

1. Mikä suunta? (Suositus 2.)
2. Näkyvätkö selvennys ja sen vastaus myös keskustelussa? (Suositus: kyllä.
   Ne ovat agentin omaa historiaa, ja piilottaminen tekisi keskustelusta
   aukollisen.)
3. Palataanko vastauksen jälkeen listaan vai siirrytäänkö seuraavan kysymyksen
   sivulle? (Suositus: listaan, koska helpoimpiin voi vastata suoraan siitä.)

## Mitä toteutus tarvitsee

Kierroksen 1 hahmotelma (`details`, `options[].effect`, `recommended`) pätee,
kahdella muutoksella: `details` on vapaata Markdownia ilman sovittuja osia, ja
`effect` on lyhyt, noin 60 merkkiä, koska se on napissa.

Uutta on agentin vastauksen liittäminen kysymykseen. Nykyisin avointa kysymystä
lainaava viesti sulkee kysymyksen, joten selvennyspyyntö pitää erottaa
vastauksesta, ja paneelin pitää tietää, mikä agentin viesti vastaa siihen.
Ehdotus: viesti merkitään selvennykseksi, ja agentti vastaa
`open_questions`-työkalun uudella toiminnolla (kysymyksen tunnus ja teksti),
joka kirjataan samaan historiaan kuin itse kysymys. Vuoron viimeisen viestin
päätteleminen vastaukseksi menisi vikaan, kun agentti tekee samalla muuta. Jos
agentti vastaa vain keskustelussa, paneeli ei saa odottaa ikuisesti: vuoron
päätyttyä se ohjaa keskusteluun. Tätä tilaa ei ole piirretty.

## Tuotantoa ja omaa

Tuotantoa: AppShell, WorkspaceRail, AgentHeader, ConversationTimeline,
UserMessage, AssistantMessage, Markdown, Composer, OpenQuestionsNotice,
ViewSplit, ViewHeader, ControlButton, TextArea ja Surface. Omaa: kortin
sisältö, vastausnappi seurausriveineen, kysymyksen sivu, lukunäkymä,
selvennysketju ja kuittaus. Kysymysten luvut ja perustelut on keksitty.

## Rakentaminen ja tarkistus

```sh
npm ci --prefix web
node design-system/prototypes/build-round.mjs rounds/2026-12-23-kysymyksiin-vastaaminen-2
PLAYWRIGHT_BROWSERS_PATH=$HOME/.cache/ms-playwright \
  node design-system/prototypes/check-round.mjs rounds/2026-12-23-kysymyksiin-vastaaminen-2 --out <kuvahakemisto>
```

Valitsin: 1–4 tai ←/→. Osoitteessa `?v=1…4` ja `?theme=light|dark|contrast`.
