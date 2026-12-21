# Sivukysymys, kierros 1

1. **Sivuvastaus**: sivupolku ei koskaan ole keskustelu. Yksi kysymys, yksi vastaus kentän yllä, ja suljettuna se on poissa.
2. **Sivukeskustelu**: sivupolku on väliaikainen, kunnes säilytät sen. Se avautuu viereen, siinä voi jatkaa, ja luettuasi päätät, tuleeko siitä oma keskustelu.
3. **Oma keskustelu**: sivupolku on heti oma keskustelu. Siirryt siihen, se jää sivupalkkiin, ja palaat alkuperäiseen linkistä.

**Suositus: 2 Sivukeskustelu.** Kysymykset Jarille ovat lopussa.

Issue `proto-conversation-branch`. Jatkaa kierrosta
`2026-12-12-jatka-erikseen-1`, jossa sivukysymystä ei vielä verrattu.

**Akseli: milloin sivupolku ansaitsee oman keskustelun.** Ei koskaan, kun
säilytät sen, tai heti.

| Suunta | Milloin oikea | Hinta |
| --- | --- | --- |
| 1 Sivuvastaus | Sivupolut ovat pikakysymyksiä: luku, nimi, "mitä tuo tarkoitti" | Jatkokysymystä ei voi esittää. Jos vastauksesta syntyy työtä, asia aloitetaan alusta uudessa keskustelussa. Puhelimessa kortti peittää suuren osan historiasta, myös agentin kysymyksen |
| 2 Sivukeskustelu | Et tiedä kysyessäsi, kumpi tästä tulee | Eniten uutta: oma paneeli ja toinen kenttä. Vie tuotoksen tai editorin paikan. Puhelimessa peittää alkuperäisen, josta näkyy vain tilarivi |
| 3 Oma keskustelu | Sivupolut ovat toisia tapoja tehdä sama työ | Jokainen pikakysymys jättää rivin sivupalkkiin, ja lähdet pois työn luota. Vastausta ei voi viedä alkuperäisen kenttään |

Suositus 2, koska sivupolun arvon näkee vasta vastauksesta. Suunnat 1 ja 3
pakottavat arvaamaan sen etukäteen. Vaihda lab-palkista *Sivupolku*: nopea
luku toimii parhaiten suunnassa 1 ja toinen versio suunnassa 3, ja vain 2
kantaa molemmat. Jos haluat ensin pienimmän toteutuksen, 1 on sen osa, joka
ei sulje pois suuntaa 2.

## Sivu

Sama tarina: Aino on pyytänyt raportista pidemmän, agentti kirjoittaa sitä,
ja Ainolla on sivukysymys. Alkuperäinen etenee koko ajan. Ensin näkyy
*Vastaus luettavana*, koska suunnat eroavat siinä eniten.

- **Kysyt**: *Kysy sivussa* (3: *Kysy uudessa keskustelussa*) kentän yllä. Kentän ylärivi kertoo, minne viesti menee; *Ohjaa* poistuu siksi aikaa, Stop jää.
- **Vastausta haetaan**: vastaus tulee neljässä sekunnissa.
- **Vastaus luettavana**: 1 ja 2 *Vie viestikenttään*; 2 myös jatkokysymys ja *Säilytä keskusteluna*. Suljetun voi avata uudelleen, kunnes lähetät seuraavan viestin.
- **Alkuperäinen valmistui** ja **Alkuperäinen kysyy sinulta**: mitä huomaat, kun luet sivupolkua. Suunnassa 3 ja säilytetyssä keskustelussa alkuperäisen tila on paluulinkissä.
- **Vastaus epäonnistui**: kysymys säilyy, alkuperäinen ei keskeydy.
- **Seuraavana päivänä**: 1 ei jätä mitään, 2 näyttää säilytetyn keskustelun, 3 jätti sen itsestään.
- **Samat kaikissa**: *Jatka viestistä* (kierroksen 1 Viestistä: aiempi viesti muokattavana), *Kopio* viimeisimmästä vastauksesta ja *Palaa tähän*. Viimeinen on tuotannon arkki: se pysäyttää agentin ja muuttaa tätä keskustelua ja tiedostoja, mitä sivupolku ei tee.

*Puhelin* näyttää saman 390 pikselin levyisenä. Kaikki sisältö on keksittyä,
ja itse kirjoitettukin kysymys saa valmiin vastauksen.

## Valittu tässä kierroksessa

- Väliaikainen sivupolku lukee tiedostoja mutta ei muuta niitä. Muuten suljettu vastaus voisi jättää muutoksia, joiden syytä ei löydy mistään. Oma keskustelu saa muuttaa, ja siinä on kierroksen 1 varoitus yhteisistä tiedostoista.
- Sivupolku näkee keskustelun viimeisimpään valmiiseen vastaukseen asti, ei käynnissä olevaa työtä, ja sanoo sen.
- Alkuperäinen agentti ei näe sivupolkua. Vastauksen voi viedä sen kenttään, ja ihminen lähettää.
- Sivupalkkia ei muutettu; suhde näkyy keskusteluissa kuten Viestistä-suunnassa.

## Mitä näkymä olettaa hostilta

- Sivupolku on erillinen Pi-ajo, joka saa kopion tallennetusta historiasta. Käynnissä olevaa istuntoa ei haarauteta: Pi:n RPC-`fork` ja `clone` vaihtaisivat sen istunnon. Pi:n komentorivillä on `--fork <istunto>`, `--no-session` ja `--tools`, mutta **ei ole kokeiltu**, syntyykö kesken vuoron olevasta istuntotiedostosta ehjä kopio viimeisimpään valmiiseen vastaukseen.
- Vain lukevat työkalut on rajattava ajossa eikä kehotteessa. `bash` ja MCP-työkalut voivat muuttaa asioita, joten rajaus koskee niitäkin.
- Suunnassa 2 säilyttäminen tekee väliaikaisesta natiivin istunnon. Hylätyn istunnon on kadottava myös, kun selain sulkeutuu tai daemon käynnistyy uudelleen.
- Uuden keskustelun suhde alkuperäiseen luetaan Pi:n omasta istuntotiedosta kuten kierroksessa 1.
- Sivupolku kuluttaa mallin kiintiötä alkuperäisen rinnalla.

## Kysymykset Jarille

1. Mikä suunta? (Suositus 2.)
2. Riittääkö väliaikaiselle lukuoikeus? (Suositus: kyllä.)
3. Tarjotaanko sivukysymystä vain agentin työskennellessä, kuten tässä? (Suositus: kyllä; muulloin voi kysyä suoraan.)
4. Tuleeko Viestistä joka tapauksessa näiden rinnalle? (Suositus: kyllä. Se muokkaa aiempaa pyyntöä, sivukysymys lisää uuden.)

## Rakentaminen ja tarkistus

```
npm ci --prefix web
node design-system/prototypes/build-round.mjs rounds/2026-12-21-sivukysymys-1
PLAYWRIGHT_BROWSERS_PATH=$HOME/.cache/ms-playwright \
  node design-system/prototypes/check-round.mjs rounds/2026-12-21-sivukysymys-1 --out <kuvahakemisto>
```

URL: `?v=` suunta (1–3), `?theme=light|dark`. Osat ovat tuotannon
komponentteja; sivuvastauksen kortti, säilytysrivi, paluulinkki ja
keskustelun yläpalkin kokoonpano ovat kierroksen omia.
