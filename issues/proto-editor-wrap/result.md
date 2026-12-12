# Kierros 1: editori ilman vaakavieritystä (12.12.)

## Lyhyesti Jarille

Valitsimessa neljä suuntaa, joilla ratkaistaan sama asia: kirjoitettu teksti ei saa vierittää sivuun. Jokaisella näkyy ylhäällä yksi rivi siitä, mitä se päättää, keskellä editori (code-server-kehys ja Habitatin editoripalkki, keskustelu vieressä) ja alla kolme laatikkoa: mitä Habitat kirjoittaa code-serverin asetuksiin, mitä ihminen näkee ja mitä se maksaa. Välilehdillä (viikko-50.md, kauppalista.txt, laskut.py) vaihdetaan tekstin ja koodin välillä, ja Päivä/Yö-valinta ja leveydet 1600, 1280, 1000 ja 390 toimivat.

Akseli: **mikä päättää, mihin rivi katkeaa, ja siksi mitä Habitat asettaa.**

| # | Suunta | Habitat asettaa | Ihminen näkee | Hinta |
| --- | --- | --- | --- | --- |
| 1 | Kaikki rivittyy | `editor.wordWrap: "on"` | Ei vaakavieritystä missään, myös koodissa; leveällä ikkunalla rivi on yli 110 merkkiä | Halvin (yksi avain); koodin sisennys katkeaa ja rivinumeroinnin rytmi sekoittuu |
| 2 | Teksti rivittyy | `[markdown]` ja `[plaintext]`: `editor.wordWrap: "on"` | Muistiinpanot ja listat rivittyvät, koodi vierittyy kuten ennen | Kaksi avainta; tuntematon pääte (.csv, .log) ei rivity |
| 3 | Näkyvä kytkin | Kuten 2, lisäksi Rivitys-painike Habitatin editoripalkissa (komento editorin laajennukselle) | Painike näyttää tilan (päällä/pois) ja koskee avointa tiedostoa; syy ja korjaus yhdessä paikassa | Suurin: uusi viesti sivun ja editorikehyksen välillä, eli kehyksen rajapinta muuttuu ja tarvitsee oman katselmuksen; tila säilyy vain, jos se kirjoitetaan myös asetuksiin |
| 4 | Lukuleveys | `[markdown]`: `editor.wordWrap: "bounded"`, `editor.wordWrapColumn: 80`; keskitys komennolla `workbench.action.toggleCenteredLayout` | Kappale pysyy noin 80 merkin levyisenä leveälläkin ikkunalla | Keskitys ei ole asetus vaan komento (sama väylä kuin 3) ja koskee koko editoriryhmää, koodiakin; pelkillä asetuksilla teksti jää vasempaan reunaan |

**Puhelin on oma löytönsä.** Puhelimessa editori on aina Habitatin oma CodeMirror 6 (`EditorSettings`: "Puhelimessa aina CodeMirror 6"), ja `CodeMirrorEditor.tsx` ei ota käyttöön `lineWrapping`-laajennusta, joten puhelimessa ongelma on sama eikä code-serverin asetus sitä korjaa. Jokainen suunta tarvitsee siksi saman pienen osan puhelimeen: CodeMirrorin `EditorView.lineWrapping` (suunnissa 2 ja 4 vain tekstitiedostoille, suunnassa 3 painikkeen ohjaamana). Sivun 390 px:n näkymä näyttää tämän.

**Suositus: 2 · Teksti rivittyy.** Poistaa vaakavierityksen juuri siellä, missä kirjoittaja sitä kokee (kirjoitettu teksti), maksaa kaksi asetusavainta samalla mekanismilla kuin nykyiset editorin oletukset ja muuttaa vain tiedostoja, joita luetaan tekstinä. Hinta: koodi ja tuntemattomat päätteet vierittyvät yhä, ja jo olemassa olevat asetukset voittavat (oletus täytetään vain, jos avainta ei ole), joten oletus vaikuttaa vain, kun editori käynnistyy kylmänä seuraavan kerran. Suunta 1 on kelvollinen, jos koodin rivittyminen ei haittaa: se on halvin eikä edellytä tiedostotyyppien arvaamista. Kytkin (3) kannattaa lisätä vasta, jos 2 ei riitä, koska se avaa kehyksen rajapinnan. Reunan leveys (4) kannattaa harkita erikseen, kun nähdään, onko pitkä rivi vai vaakavieritys ongelma.

Rakennettu näkymä (ei versionhallinnassa):
`design-system/prototypes/dist/2026-12-12-editorin-rivitys-1/offline.html`
(`node design-system/prototypes/build-round.mjs rounds/2026-12-12-editorin-rivitys-1`;
kopio `/var/tmp/agent-keep/proto-editor-wrap/offline.html`). Yksi tiedosto, ei kehyksiä, ei navigointia, ei verkkopyyntöjä. Tarkistettu `check-round.mjs`:llä (68 kuvaa, ei konsolivirheitä, ei vaakavieritystä sivussa) sekä omalla ajolla leveyksillä 1600, 1280, 1000 ja 390 (ei vaakavieritystä, ei konsolivirheitä). Kuvat: `/var/tmp/agent-keep/proto-editor-wrap/` (`<leveys>-<teema>-<suunta>.png`, `check/`).

## Mitä näkymä olettaa hostilta

- code-server noudattaa kielikohtaisia `[markdown]`- ja `[plaintext]`-lohkoja ja `editor.wordWrap`-arvoja `on` ja `bounded` sekä `editor.wordWrapColumn`-arvoa. Nämä ovat VS Coden dokumentoituja asetuksia, mutta **niitä ei kokeiltu oikeassa code-serverissä** tällä kierroksella; kehys on mallinnus.
- Asetukset kirjoittaa sama daemonin mekanismi kuin nykyiset oletukset (`editorDefaults`): vain puuttuvat avaimet, ihmisen omat arvot ja kommentit säilyvät. Kielikohtainen lohko on yksi avain, joten ihmisen oma `[markdown]`-lohko jättää koko oletuksen pois.
- Suunta 3 olettaa uuden viestin sivulta editorin laajennukselle ja suunta 4 komennon `workbench.action.toggleCenteredLayout`; kumpaakaan ei ole.

## Kysymykset Jarille

1. Riittääkö, että vain tekstitiedostot rivittyvät (2), vai pitääkö kaiken rivittyä (1)?
2. Haluaako hän näkyvän kytkimen (3) heti, vaikka se avaa kehyksen rajapinnan, vai vasta jos 2 ei riitä?
3. Onko pitkä rivi itsessään ongelma (silloin 4) vai vain vaakavieritys?
4. Haluaako hän, että puhelimen rivitys tehdään samassa muutoksessa?

## Ehdotus seuraavaksi

Jos Jari valitsee 2: toteutus on pieni (kaksi avainta `editorDefaults`:iin testeineen, `lineWrapping` CodeMirroriin tekstitiedostoille, selitys Asetuksiin ja Selitystilan kortti), ja ennen sitä yksi lyhyt kokeilu oikealla code-serverillä testipalvelimella (vahvistaa kielikohtaisten lohkojen toiminnan ja että asetus tulee voimaan vain kylmäkäynnistyksessä). Jos Jari haluaa 3 tai 4, ensin teknistä päätöstä komentoväylästä (kehyksen rajapinta, uusi alkuperä). Seuraava kierros on tarpeen vain, jos hän haluaa vertailla ihmisen näkemää tarkemmin, esimerkiksi 4:n leveyden ja keskityksen mukana.

## Päätökset myöhempää tarkistusta varten

- **Viivain (`editor.rulers`) jätetty pois.** Vaihtoehto: rivitys kaikkialle viivaimella. Syy: viivain rivittyvässä editorissa kertoo vain, mihin rivi katkaistaisiin, eikä auta proosaa kirjoittavaa; se olisi koodarin työkalu.
- **Tiedostot ja sisältö keksittyjä:** viikkomuistio, kauppalista ja pieni Python-skripti; vaihtoehto oli yksi tiedosto. Kolme riittää näyttämään tekstin, pelkän tekstin ja koodin eron.
- **Rivitys 80 merkkiin (4) ja keskitys** valittu, koska se on yleinen lukuleveys ja vastaa VS Coden oletusta `wordWrapColumn`; ei mitattu.
- **Kytkin (3) koskee avointa tiedostoa**, ei kaikkia: vastaa VS Coden Alt+Z:aa, ja ihmiselle riittää ajatus "tässä tiedostossa". Vaihtoehto oli yksi yleinen asetus.
- **Code-server-kehyksen oma väripaletti** (VS Code Light/Dark) eikä Habitatin tokenit, koska kehys näyttää code-serverin, ei Habitatin. Habitatin osat (editoripalkki, keskustelusarake, laatikot) käyttävät tuotannon komponentteja ja tokeneita.
- **Puhelimen leveys** näyttää CodeMirror-mallinnuksen eikä code-serveriä, koska tuotannossa puhelin käyttää CodeMirroria; keskustelu on editorin alla kuten tuotannon pienessä asettelussa.
- **Valitsimen nimet lyhennetty** (Kaikki, Teksti, Kytkin, Leveys), koska pitkät nimet eivät mahdu 390 px:n leveyteen; koko nimi on sivun ylimmällä rivillä.
