# Missä Open Habitat voisi liikkua?

Koko tuote käytiin läpi työpöydän ja puhelimen leveydellä. Kohdat, joissa jokin ilmestyy, katoaa, siirtyy tai valmistuu, ovat alla. 18 niistä on yhdessä videossa, jossa jokainen näytetään ensin nykyisenä ja sitten ehdotuksena oikealla nopeudella. Valinta tehdään numeroilla. Liikkeet on tehty tuotteen omilla komponenteilla, tyyleillä ja keksityllä sisällöllä.

Kierroksessa ei ole valitsinta eikä elävää koesivua, joten hakemistossa ei ole `round.tsx`- eikä `round.css`-tiedostoa, eikä `build-round`/`check-round` koske sitä.

## Yhteiset säännöt

Liike kertoo, mistä jokin tuli tai minne se meni. Jos se ei kerro kumpaakaan, sitä ei tarvita.

| Liike | Milloin | Kesto | Käyrä |
| --- | --- | --- | --- |
| Saapuu | uusi asia tulee lyhyen matkan (12–20 px) ja häivähtää esiin | 360 ms | `cubic-bezier(.22,.7,.25,1)` |
| Lähtee | sama suunta takaisin, aina nopeammin kuin tuli | 220 ms | `ease-out` |
| Tekee tilaa | naapurit liukuvat uuteen paikkaansa | 400 ms | sama kuin saapuu |
| Matkaa | sama asia siirtyy paikasta toiseen | 420–560 ms | sama kuin saapuu |
| Pinta | paneeli, ilmoitus tai puhelimen sivu liukuu reunasta | 440–480 ms, pois 300–320 ms | sisään sama, ulos `cubic-bezier(.6,0,.3,1)` |
| Pieni pinta | valikko | 220 ms, pois 130 ms | sama kuin saapuu |
| Asettuu | merkki kasvaa hieman yli (1,12) ja palaa | 360 ms | sama kuin saapuu |
| Kirjoittuu | nimi tai lopputulos, joka syntyy harvoin | 32–45 ms kirjaimelta | `steps(kirjaimia)` |
| Piirtyy | valmiin väkänen paljastuu vasemmalta | 360–380 ms | `cubic-bezier(.6,0,.3,1)` |

- Painallus vaikuttaa heti. Tila vaihtuu ensin ja liike tulee perässä, joten seuraava painallus osuu uuteen tilaan eikä mikään odota liikkeen loppua.
- Usein toistuva pieni muutos on lyhyt. Harvinainen hetki, kuten uuden keskustelun alku tai palvelun yhdistyminen, saa kestää noin kaksi sekuntia ja elää, kunhan mikään ei odota sitä.
- Vain `transform` ja `opacity` liikkuvat. Korkeutta, leveyttä ja marginaalia ei animoida. Naapurien liike mitataan ennen ja jälkeen ja ajetaan muunnoksena (`RailStateMotion.tsx` tekee jo näin). Piirtyvä väkänen ja kirjoittuva sana käyttävät `clip-path`ia. Sana on puussa heti kokonaan, joten se vie lopullisen tilansa ja ruudunlukija lukee sen kerran.
- Uusi liike keskeyttää vanhan siitä, missä se on. Nopea toisto ei jää jonoon.
- Jos ihminen on vierittänyt muualle, keskustelu ei liiku. Lukupaikan säilytys (`useKeepReadingPlace`) voittaa aina.
- Vähennetyssä liikkeessä mikään ei kulje eikä kasva. Uusi tila on paikallaan heti. Alla mainittu rauhallinen muoto on korkeintaan 120 ms:n häivytys. Nykyinen yleissääntö sammuttaa kaiken, joten häivytys vaatii siihen poikkeuksen; ilman sitä vaihto on välitön, ja sekin riittää.
- Kestot ja käyrät ovat tokeneita tiedostossa `design-system/tokens/motion.css`. Nyt `--ah-expand` ja `--ah-appear` (180 ms) ovat puolet ehdotetusta saapumisesta.

## Videossa

Työmäärä: **S** muutama tunti, **M** noin päivä, **L** useita päiviä agentin työtä testeineen.

| Nro | Kohta ja nykytila | Ehdotus | Kesto | Vähennetty liike | Rakentaminen | Työ |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | Uusi rivi sivupalkkiin; hyppää listaan (`RailStateMotion.tsx` liikuttaa vain rivejä, jotka olivat jo listalla) | Muut tekevät tilaa, rivi laskeutuu väliin | 400 + 360, viive 130 | rivi häivähtää | laajenna `RailStateMotion` saapuviin riveihin | S |
| 2a | Arkistointi ja palautus; rivi katoaa ja palaa kerralla (`ArchiveNotice.tsx` häivähtää sisään, ei ulos) | Rivi liukuu vasempaan, aukko sulkeutuu; palautus samaa tietä | 260 + 400 | häivytys | lähtevästä rivistä kopio, joka poistuu liikkeen jälkeen | M |
| 2b | sama | Rivin nimi lentää ilmoitukseen ja palaa sieltä | 560 | häivytys | edellinen + lento kahden puun välillä | L |
| 3a | Viesti lähtee; teksti katoaa kentästä ja on heti keskustelussa (`composer/Composer.tsx`, `BrowserConversation.tsx`) | Kirjoitettu rivi nousee itse viestiksi | 420; kehys 260, viive 120 | viesti häivähtää | tekstin kopio kentästä viestin paikalle; pitkä viesti käyttää muotoa 3b | M |
| 3b | sama | Valmis kupla nousee kentän takaa | 360 | viesti häivähtää | saapuminen omalle uudelle viestille | S |
| 4 | Pysäytä-painike ilmestyy ja katoaa (`composer/Composer.tsx`) | Irtoaa Lähetä-painikkeesta ja palaa siihen | 420, pois 260 | häivytys | pelkkä CSS sisään; ulos pidetään painike puussa liikkeen ajan, jo pois käytöstä | S |
| 5 | Liite kenttään; viestit hypähtävät (`AttachmentChips.tsx`) | Liite nousee kentän reunalle, viestit väistävät | 360 + 400, pois 220 | häivytys | saapuminen + keskustelun siirto muunnoksena | M |
| 6 | Kortti saapuu; paikalla kerralla (`OfferCard.tsx`) | Kortti nousee, kuvake asettuu viimeisenä | 420; kuvake 360, viive 200 | häivytys | CSS, vain elävässä vuorossa saapuvalle kortille, ei historialle | S |
| 7 | Vastaus valmistuu; työn rivi vaihtuu yhteenvedoksi (`AgentTurn.tsx`) | Työn rivi vaihtuu alhaalta, ”Vastaus valmis” kirjoittuu ja väkänen piirtyy | 200 + 360; sana 450, väkänen 380, viive 560 | häivytys | kaksi riviä päällekkäin samassa ruudukon solussa | M |
| 8 | Työrivit auki ja kiinni; hyppäävät (`AgentTurn.tsx`, `Conversation.tsx`; elävän vuoron avaus häivähtää jo) | Rivit aukeavat pinosta, painuvat kiinni | 400, porrastus 30; pois 140 | heti | sama siirto kuin `RailStateMotion`; porrastus enintään kahdeksalle riville | M |
| 9 | Kysymys saapuu, avataan ja saa vastauksen (`OpenQuestions.tsx`; vain vastauksen vaihto liikkuu, 180 ms) | Ilmoitus nousee kentän takaa; vastaus nousee otsikon alle; seuraava tulee tilalle | 420 / 480 / 420 / 520 | häivytys | neljä pientä liikettä, paneeli sama kuin 11 | L |
| 10 | Taustatyö alkaa ja päättyy; merkit ilmestyvät (`BackgroundStrip.tsx`; paneelissa päättynyt rivi sulkeutuu jo) | Merkki kasvaa paikalleen ja sulkeutuu | 420, pois 280 | häivytys | CSS + poistuva merkki puussa 280 ms | S |
| 11a | Sivupaneeli; auki ja kiinni kerralla (`ViewPanel.tsx`, `ViewHost.tsx`) | Liukuu oikealta ja lähtee samaa tietä | 480, pois 320 | häivytys | paneeli muunnoksena; keskustelun uusi leveys otetaan heti ja häivähtää, jotta rivit eivät taitu kesken liikkeen | M |
| 11b | sama | Kasvaa kortista ja palaa siihen | 520, pois 400 | häivytys | erillinen tyhjä pinta venyy, sisältö tulee sen alta; kortin pitää olla näkyvissä, muuten 11a | L |
| 12 | Valikko ja ikkuna; ilmestyvät ja katoavat (`Overlays.tsx`, `components.css`) | Valikko kasvaa painikkeestaan, ikkuna nousee eteen | 220 ja 360, pois 130 ja 190 | häivytys | React Arian `data-entering` ja `data-exiting`; yksi muutos koskee kaikkia valikoita ja ikkunoita | S |
| 13 | Yhteys katkeaa ja palaa; koko näkymä hypähtää (`Status.tsx`, `WarningBanner.css`) | Ilmoitus laskeutuu ja näkymä väistyy mukana | 440, pois 400 | häivytys | koko kehys muunnoksena, korkeus vaihtuu kerran | S |
| 14 | Ensimmäinen viesti; aloitussivu vaihtuu keskusteluksi (`NewConversationStartPage.tsx`) | Valinnat väistyvät, rivi nousee viestiksi, keskustelu tulee listalle ja sen nimi kirjoittuu | 220 / 420 / 360; nimi noin 1 s, viive 560 | häivytys | 1 + 3a samassa hetkessä; reitti vaihtuu, joten kopio elää kehyksessä | L |
| 15 | Palvelu yhdistyy; lista järjestyy kerralla (`Integrations.tsx`) | Uusi nousee alkuun, tarkistukset kirjoittuvat yksitellen | 700; kuittaukset viiveellä 760, porrastus 340 | häivytys | vain kirjautumisesta palatessa, kun uusi tili on tiedossa | M |
| 16 | Kaksiosainen valinta vaihtaa puolta hypäten (`ControlElements.tsx`) | Valittu tausta liukuu | 360 | heti | yksi tausta muunnoksena; koskee kaikkia kaksiosaisia valintoja | S |
| 17 | Puhelimen valikko; valikko ja keskustelu vaihtuvat kerralla (`Navigation.tsx`) | Liukuu reunasta, uusi keskustelu tulee sen alta | 400, pois 300 | häivytys | muunnos + tausta; keskustelu ei odota valikon lähtöä | S |
| 18 | Puhelimen näkymä täyttää ruudun kerralla (`ViewPanel.tsx`) | Nousee alhaalta, laskeutuu samaa tietä | 440, pois 320 | häivytys | keskustelu pysyy alla liikkeen ajan | M |

**Mistä aloittaisin:** 12, 17, 4, 16 ja 1. Ne ovat pieniä, näkyvät joka päivä ja tuovat yhteiset tokenit tuotteeseen. Sen jälkeen 3a ja 7, joissa liike on tuotteen omin. Vaihtoehdoista suosittelen 2a, 3a ja 11a: 2b vetää katseen pois työstä joka arkistoinnilla, ja 11b on kaunis vain, kun kortti on näkyvissä.

## Löydetyt kohdat, jotka eivät ole videossa

### Sama liike, kun yhteinen on olemassa

Nämä saavat liikkeen edellisten mukana eivätkä tarvitse omaa valintaa.

| Kohta | Nyt | Tiedosto | Seuraa numeroa |
| --- | --- | --- | --- |
| Valintalistat, työkaluvihjeet, toimintovalikot | ilmestyvät | `Overlays.tsx`, `components.css` | 12 |
| Lyhyt ilmoitus ruudun reunassa | ilmestyy ja katoaa | `Status.tsx` | 12 |
| Tilisivu puhelimella | nousee 160 ms, katoaa heti | `Account.tsx` | 18 |
| Varoitukset ja kuvake-ehdotus | häivähtävät sisään, katoavat heti | `WarningBanner.tsx`, `ArchiveNotice.tsx` | 13 |
| Jonossa oleva viesti ja jonon kortti | ilmestyvät, siirtyvät hypäten keskusteluun | `composer/Composer.tsx` | 3 |
| Ohjaa-valinta työn aikana | ilmestyy Pysäytä-painikkeen kanssa | `composer/Composer.tsx` | 4 |
| Muutosten yhteenveto ja tilannekatsaus | ilmestyvät vuoron loppuun | `TurnChanges.tsx`, `RecapCard.tsx` | 6 |
| Yksittäinen työkalurivi auki | hyppää | `Conversation.tsx` | 8 |
| Avattavat osat, välilehdet | hyppäävät | `Overlays.tsx`, `ControlElements.tsx` | 8 ja 16 |
| Seuraava odottava keskustelu | ilmestyy | `NextWaitingDock.tsx` | 9 |
| Paneelin sisällön vaihto toiseen | vaihtuu kerralla | `ViewHost.tsx` | 11 |
| Ensimmäinen ja viimeinen rivi, tyhjä lista | tyhjän tilan teksti vaihtuu listaksi kerralla | sivupalkki, tuotokset, työtilat | 1 ja 2 |
| Uusi työtila tai yhteys listalla | työtila häivähtää 160 ms, muut hyppäävät | `WorkspacesPage.css`, `Integrations.tsx` | 15 |

### Liikkuu jo

| Kohta | Liike | Huomio |
| --- | --- | --- |
| Rivi vaihtaa osiota sivupalkissa | matka 620 ms, reuna 340 ms | hyvä malli muille; ehdotettua tilan tekemistä (400 ms) hitaampi tarkoituksella |
| Osion luku ja puhelimen valikon luku | vierii 480 ms, lento 1 700 ms | ennallaan |
| Habitat-merkin tilat | omat liikkeet | ennallaan |
| Tilakello | heilahtaa 520 ms | ennallaan |
| Sanelupalkki, mallin pikavalinta | 180 ja 120 ms sisään | poistuminen puuttuu |
| Kopioinnin ja tallennuksen edistyminen | leveys liikkuu | ennallaan |
| Asetusten kohta, johon linkki vei | korostus 2,4 s | ennallaan |
| Selaimen kutsuva kuvake | omassa kierroksessaan | ei tässä |

Nykyiset liikkeet eivät ole yhtä perhettä. Kestoja on 110:stä 300 millisekuntiin suoraan tyyleissä, osa käyttää `ease-out`-käyrää ja osa tokenia, ja lähtö puuttuu lähes kaikkialta. Yhtenäistäminen kannattaa tehdä samalla kun ensimmäinen valittu liike rakennetaan.

### Jätetään paikalleen

| Kohta | Miksi |
| --- | --- |
| Vastauksen teksti, kun se kirjoittuu | Lukija on jo rivillä; liike siirtäisi luettavaa |
| Työkalurivien eteneminen kesken työn | Vaihtuu monta kertaa minuutissa |
| Keskustelun vaihto sivupalkista työpöydällä | Satoja kertoja päivässä; viive tuntuisi hitaudelta |
| Vanhan historian lataus ylöspäin | Lukupaikan on pysyttävä |
| Kirjoittaminen, kentän kasvu, ehdotuslista | Jokainen painallus odottaisi |
| Haun tulokset, suodatus | Lista muuttuu joka kirjaimella |
| Tiedostopuu, lähdekoodi, pääte ja selainkuva | Työkaluja, joissa katse on jo kohdassa |
| Ajan ja keston luvut | Muuttuvat koko ajan |
| Virheilmoitus lomakkeessa | Pitää näkyä heti |
| Luvan ja poiston vahvistuksen sisältö | Ikkuna saa liikkua, päätettävä asia ei |

## Mitä rakentajan pitää tietää

- `.ah-rail-convs` vierii ja on juuri sisältönsä korkuinen. Kun rivi poistuu, alin rivi leikkautuu kesken matkan. Alue tarvitsee liikkeen ajaksi tilaa alas. Videossa leikkaus on poistettu.
- Lähtevä asia on jo poissa puusta, kun liike alkaa. Yhteinen ratkaisu on kopio, jota ruudunlukija ja painallus eivät näe (`aria-hidden`, `pointer-events: none`).
- Videon liikkeet on tehty valmiiksi mitatuista tiloista. Hitailla koneilla pitkän keskustelun siirto pitää mitata erikseen; näkymän ulkopuolisia viestejä ei liikuteta.
