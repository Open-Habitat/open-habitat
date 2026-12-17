# Jakaminen palvelimen sisällä, kierros 3: Valikko ja ihmisten valinta

Kierroksella 2 (`2026-12-17-sisainen-jako-2-cdgyfq`) Jari valitsi suunnan
1 Valikko ja pyysi viemään sen loppuun oikean elementin päällä ja miettimään
valikon ihmisten valinnan kannalta. Malli on
`issues/share-within-server/design.md`:ssä.

**Tuotantoa sellaisenaan:** ViewOfferCard ja FileOfferCard ViewHostin tapaan
ViewVisibilityn kanssa (kuvakerivi, julkaisun päiväys ja kestovalikko,
Kopioi linkki, oma välilehti, lataus, puhelimen kuvakerivi, tietorivin
lukko/maapallo), ViewHeader tuotannon OfferActionsin ja OfferSeenin
sanamuodon kanssa, ViewSplit, AppShell ja WorkspaceRail, AgentHeader,
ConversationTimeline, Composer, Segmented (suunta 3), PersonAvatar ja
`ah-choice-popover`, joka on puhelimessa alareunan levy.

**Kierroksen omaa:** tasovalitsin maapallon paikalla ja sen avaama valikko,
sisäisen tason merkki tietorivillä (OfferSeenin luokalla), omistajan rivi
kortilla jaon jälkeen ja näkymän sisältö paneelissa.

Tasovalitsin näyttää nykyisen tason symbolin tämän päivän lukon/maapallon
paikalla, kuten Jari linjasi: Vain sinä on lukko, Valitut henkilöt ja Kaikki
palvelimella omat kuvakkeensa ja Julkinen linkki täsmälleen tuotannon
painettu maapallo (sama ControlButton, luokka ja kuvake). Tuotannon oma maapallo on piilotettu, jotta painallus avaa valikon eikä
julkaise heti. Julkinen taso kulkee kortin omien `onPublic`/`onDuration`-
kutsujen kautta, joten päiväys, kestovalikko ja kopiointi ovat tämän päivän
käytös.

Lab-palkki: 1 Ennen jakoa, 2 Jaettu, vastauksia tullut (Matti hyväksyi,
Sanna pyytää muutoksia, Jussi avasi, Leena ei ole avannut, Kaisan tili on
poistettu; Budjetti näkyy kaikille palvelimella). Osoitin kortilla näyttää
kuvakerivin.

| Suunta | Miten valikko kasvaa | Milloin muutos tulee voimaan | Näppäimistö |
| --- | --- | --- | --- |
| 1 Samassa | Valitut henkilöt avaa tasojen alle nimikentän, usein jaetut ja Kenellä on -listan samassa valikossa; muut tasot kapenevat nimiksi | Heti, rivillä Kumoa | Nuolet tasoissa, Enter Valitut → nimikenttä, nuolet ja Enter lisäävät, Esc tyhjentää ja sitten sulkee |
| 2 Toinen askel | Valitut henkilöt › liukuu toiseksi askeleeksi: nimikenttä siruineen, rastilista (usein jaetut, sitten kaikki 36) | Vasta Jaa / Tallenna -painikkeesta, yhteenveto "lisäät 2, poistat 1" | Kuten 1; Askelpalautin poistaa viimeisen sirun, Esc palaa tasoihin, toinen Esc sulkee |
| 3 Haku ensin | Avautuu nimikenttään ja usein jaettujen siruihin; Kenellä on heti alla, tasot Segmentedinä alareunassa | Heti, rivillä Kumoa | Fokus suoraan nimikenttään, nuolet ja Enter lisäävät |

Kaikissa: haku etunimen, sukunimen tai käyttäjätunnuksen alusta ilman
ääkkösten eroa ("ma" löytää myös Mäkisen), 37 käyttäjää, kaksi Mattia
erotetaan käyttäjätunnuksella, poistunut henkilö yliviivattuna "Ei enää
palvelimella · Tili poistettu 3.12." ja poistettavissa listalta, vastaukset
lainauksineen valikossa ja kortin rivillä ("Matti hyväksyi · Sanna pyytää
muutoksia · 1 avannut · 1 ei vielä avannut"). Esc palauttaa fokuksen
valitsimeen; kuvakerivi pysyy näkyvissä valikon ajan, jotta fokus voi
palata.

## Erot tuotantoon

Todettu labin kaappauksia vasten (`.cache/lab/shots/share-r3/`, ei
versionhallinnassa): yksityinen ja julkinen kortti osoittimen alla,
kestovalikko ja paneelin otsake julkisena ja yksityisenä ovat samat. Jäljelle
jäävät erot:

- Valitsimen kuvake on yksityisenä lukko eikä maapallo, nimi ja vihje ovat
  "Kuka näkee: …" tuotannon "Julkinen" / "Julkaise … päiväksi" sijaan, ja
  painallus avaa valikon. Nämä ovat kierroksen muutos, eivät virheitä.
- Paneeli on ViewPanelin merkintä ilman ViewFramea (iframe vaatisi näkymän
  osoitteen); sisältö on piirretty kuva raportista.
- Kortin vastauspainike (reply-view-file) puuttuu, kuten labin kaappauksessa.
- Kiskon, keskustelun otsakkeen ja kentän fixturet ovat kierroksen omia
  (ei haaraa, mallisirua eikä Selitä-korttia); ne eivät ole arvioitavana.
- Puhelimessa tasovalikko on tuotannon `ah-choice-popover`-levy;
  tuotannon kestovalikko pysyy puhelimessa ankkuroituna ponnahduksena.
  Levyn alareunassa on 64 px tilaa vertailun valitsimelle.
- Julkinen ja sisäinen taso ovat kierroksessa toisensa poissulkevia;
  design.md sallii molemmat, ja valitsin näyttää laajimman.
