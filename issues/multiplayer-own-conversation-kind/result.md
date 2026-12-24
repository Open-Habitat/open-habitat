# Multiplayer: inventory of prototypes and round Moninpeli 1

**Decisions for later review — final scope.** The workspace action starts a
separate conversation on the server model (e9b7bd6d3). The later decision
supersedes the private resume catalog and the hosted-search ban below:
884e8f31f allows ordinary owner resume, Anthropic and hosted search. An
owner continuing alone is not a participant using the owner's subscription.

## Lyhyesti Jarille

Vanhat 21.11. kierrokset (omistaja, osallistuja, oikeuksien ja prosessien
takaisinotto) rakentuvat ja läpäisevät yhä tarkistuksensa, mutta ne kuvaavat
kokeellista moninpeliä: kutsu mihin tahansa keskusteluun, omistajan oma malli,
"luotettu" ja vuorokohtaiset tilamerkit. Asetuksia (API-avainvaatimus),
aloitusta Moninpeli +:lla ja suurinta osaa kulmatapauksista ei ollut missään.
Uusi kierros `design-system/prototypes/rounds/2026-11-28-moninpeli-1/`
näyttää kaikki viisi aluetta uuden suunnan mukaan yhdellä sivulla
(Näkymä-valinta), ja kolme suuntaa eroavat vain siinä, missä Moninpeli + on.
Lopussa on kierroksen päätökset ja kolme kysymystä.

Sources: this issue's Direction; `design-system/prototypes/rounds/2026-11-21-*`
NOTES and code; `issues/multiplayer-browser/result.md` (what shipped);
`issues/unusually-wary-care/item.md`; `web/src/app/MultiplayerOwner.tsx`,
`web/src/app/SharedConversation.tsx`, `web/src/components/Multiplayer.tsx`,
`web/src/text/multiplayer.ts`, `internal/daemon/membership_linux.go`.

## Inventory

Every round was built with its own `build.mjs` and run through its own
`check.mjs --quick` on 28.11.2026 against the current `web/` code.

| Round | Builds / check | Areas it shows |
|---|---|---|
| `2026-11-21-multiplayer-owner` | yes / 206 checks pass | owner's view |
| `2026-11-21-multiplayer-guest` | yes / 170 checks pass | participant's view |
| `2026-11-21-take-back-rights` | yes / 228 checks pass | owner corner: taking full rights back |
| `2026-11-21-take-back-processes` | yes / 194 checks pass | owner corner: participant's processes after take-back |
| `2026-10-24-ai-avain-liittyneille` | not rerun | site AI key for people who joined earlier (admin side of keys, not multiplayer) |
| `2026-11-08/09-jaetut*` | not rerun | shared views and files, not multiplayer conversations |

All four 21.11. rounds pin the light theme instead of `initialTheme()`, so
they do not open in Habitat's theme; that is the only build-level drift.

### 1 Configuration (owner/admin, API-key requirement)

- **Shown before:** nothing. The experimental switch `multiplayer` in
  Kokeelliset is the only "configuration" in production. The site-key round
  shows how an administrator hands a site key to people, not whether
  multiplayer may use it.
- **Gap:** where the person sees that multiplayer needs an API key, which key
  and model it uses, what happens without one, and whether the administrator
  allows the server's key for multiplayer.

### 2 Starting (the Moninpeli + button)

- **Shown before:** only "Kutsu" in the people row of any conversation (owner
  round, shipped). That is exactly the plain invite the issue removes.
- **Mismatch:** the issue wants a deliberate start, its own kind of
  conversation, an API-key model chosen at start, and converting an ordinary
  conversation only through the same button with the model move.
- **Gap:** the button's place and look, the start dialog, the convert dialog,
  the no-key state, how a multiplayer conversation is recognisable in the
  rail and header.

### 3 Owner's view

- **Shown before:** owner round, three directions; 3 Kortti chosen and
  shipped (card where the agent stopped, Salli kaikki / Hyväksy yksitellen /
  Älä salli, people row and panel, Kutsu).
- **Still fits:** the card, people row, panel, Habitat lines and attribution;
  the issue keeps them.
- **Mismatch:** "Luotettu" in the round became "Täydet oikeudet" in
  production; the round's per-reply mode marks and the band showing "Vain
  teksti / Työkalut käytössä" talk about turn modes in the conversation, which
  the issue says the person should not have to understand; nothing marks the
  conversation as multiplayer or shows its model.

### 4 Participant's view

- **Shown before:** guest round; 1 Kaista (the strip) shipped, with the
  invite under Jaettu kanssasi and Liity / Ei nyt.
- **Still fits:** invite page, strip, attribution, unavailable page.
- **Mismatch:** the invite text and strip say the agent uses "the inviter's
  model, quota and connections" and talk about turn modes; the issue wants no
  talk of subscriptions, keys or automatic turns in the conversation.

### 5 Corner cases

| Case | Before | Gap |
|---|---|---|
| Participant removed while their request waits (`unusually-wary-care`) | take-back round assumes the request survives; daemon drops it once the membership entry is pruned | not prototyped from either side |
| Owner offline | nowhere | what the participant is told; that the agent still answers |
| Model key missing / stops working | nowhere | what the owner and participant see; that it never falls back to a subscription |
| Many participants | nowhere (rounds have 2–3 people) | band overflow, panel length |
| Archived | production says "not available" generically; take-back issue notes archived conversations cannot be opened by others | owner's archived state, what the participant sees, what happens to a waiting request |
| Phone | every round checks 390 px | — (covered) |
| Taking full rights back, participant's processes | take-back rounds, shipped | still fits |

## Round Moninpeli 1

`design-system/prototypes/rounds/2026-11-28-moninpeli-1/` (build and check
commands in its `NOTES.md`; `dist/` is untracked). One page, a **Näkymä**
selector for the five areas, a **Tapaus** and **Kenen silmin** selector for
the corner cases, an **AI-avain** selector (own / server / none) for
configuration and starting.

**Axis: where Moninpeli + sits and how it looks.**

- **1 Nimetty painike**: a labelled "+ Moninpeli" beside "Uusi keskustelu" in
  the workspace head; the same labelled button in an ordinary conversation's
  header.
- **2 Ikoni rivissä**: a people-plus icon right after production's "+" in the
  workspace icon row; the same icon in the conversation header (named for
  assistive tech and in its tooltip).
- **3 Tyhjässä**: no separate button on the workspace page; "Uusi
  keskustelu" opens an empty conversation that first asks Tavallinen or
  Moninpeli; the header button converts later.

Reused from the 21.11. rounds and production: the card, people row and
panel, the participant's strip, invite page and unavailable page, the
attribution and Habitat lines, avatars and colours, all from the shipped
components. New: the button, start and convert dialogs, the Moninpeli
settings rows and the admin permission, the multiplayer mark (header chip,
rail glyph), and the corner-case states.

Host facts the view assumes: the daemon knows which model routes are API-key
routes (own key or server key) and which are subscriptions, and refuses a
subscription route for a multiplayer conversation; a conversation carries
"multiplayer" as a durable fact the rail can read; the daemon tells the owner
when the multiplayer key fails and holds messages until it works; a waiting
request survives the requester's removal and archiving.

Checked with `check.mjs`: three directions at 1440 and 390 px in Päivä and
Yö (owner's view also in Kontrasti), every flow clicked, adjacency of the
button to Uusi keskustelu (and of the kind choices and invite buttons), no
horizontal overflow, clean console: 1168 checks pass.

### Päätökset myöhempää katselmointia varten

1. **Ilman avainta Moninpeli + näkyy ja toimii**: painallus avaa ikkunan,
   joka kertoo syyn ja vie AI-asetuksiin. Himmennetty painike ei kertoisi
   syytä puhelimessa, jossa vihjettä ei ole.
2. **Ylläpitäjä sallii palvelimen avaimen moninpeleihin erikseen**, ja
   luvan poisto pysäyttää sitä käyttävät moninpelit, kunnes omistaja valitsee
   toisen avaimen. Palvelimen avain ei siis automaattisesti maksa kaikkien
   moninpelejä.
3. **Moninpelistä ei palata tavalliseksi keskusteluksi**; muunnosikkuna
   sanoo sen. Paluu toisi rajan takaisin keskelle keskustelua.
4. **Poistetun osallistujan odottava pyyntö jää omistajalle** (kortti
   kertoo, ettei hän ole enää mukana), ja osallistuja näkee, että hänet
   poistettiin ja pyynnöt jäivät omistajalle. Tämä on `unusually-wary-care`:n
   ensimmäinen vaihtoehto; daemon pudottaa pyynnön nyt.
5. **Avaimen pettäessä viestit odottavat**, omistaja näkee syyn ja
   "Valitse malli" -toiminnon kentän yllä, osallistuja vain "Agentti ei voi
   vastata juuri nyt". Moninpeli ei koskaan siirry tilaukseen.
6. **Arkistoitu moninpeli** katoaa osallistujilta (he näkevät syyn, jos
   avaavat sen), odottava pyyntö säilyy mutta ei ole ratkaistavissa ennen
   palautusta.
7. **Puhelimessa otsikon merkki on pelkkä kuvake**; sana jää
   ruudunlukijalle.
8. **Osallistujan nauha ja kutsu eivät enää puhu mallista, kiintiöstä eikä
   vuorotiloista**: "Agentti vastaa sinulle tekstillä. Työkaluja vaativat
   toimet odottavat, kunnes Aino sallii ne."

### Kysymykset Jarille

1. Mikä suunta: 1 Nimetty painike, 2 Ikoni rivissä vai 3 Tyhjässä? Suositus
   on 1: se on ainoa, jossa moninpelin aloitus näkyy sanana samassa paikassa
   kuin tavallinen aloitus, mikä tekee rajasta selvän.
2. Saako palvelimen avainta käyttää moninpeleihin vain ylläpitäjän luvalla
   (päätös 2), vai aina kun palvelimella on avain?
3. Hyväksytkö, että poistetun osallistujan odottava pyyntö jää omistajan
   ratkaistavaksi (päätös 4)? Se ratkaisee `unusually-wary-care`:n.

## Kierros 2: asetukset (29.11.2026)

Kierros 1 näytti kaikki viisi aluetta kerralla, ja se oli sekava. Alueet
käydään nyt läpi yksi kerrallaan. Tämä kierros koskee vain asetuksia:
`design-system/prototypes/rounds/2026-11-29-moninpeli-2/` (rakennus ja
tarkistus sen `NOTES.md`:ssä). Aloitus ja itse keskustelu ovat seuraavat
kierrokset.

**Akseli: kuinka paljon moninpelistä asetetaan etukäteen Asetuksissa.**

- **1 Avaimissa**: moninpelillä ei ole omaa asetusta. API-avainrivi kertoo,
  käykö avain moninpeleihin, tilausrivi kertoo, ettei se käy, ja malli
  valitaan vasta aloittaessa.
- **2 Malli**: Tekoäly-osiossa Oletusmallin alla yksi uusi rivi, Moninpelin
  malli. Valittavana on vain API-avainten malleja. Ilman avainta rivillä
  näkyy "Ei käytettävissä" ja Lisää API-avain.
- **3 Oma osio**: Asetuksissa on Moninpeli-osio, jossa on malli, kuka voi
  kutsua sinut (Kaikki palvelimella / Ei kukaan) ja mitä agentti tekee
  osallistujan pyynnölle, joka tarvitsee työkaluja (Kysy minulta / Älä
  koskaan salli).

Kaikissa suunnissa ylläpitäjän AI-avain-osiossa sivuston avaimella on sama
valinta: "Myös moninpeleihin" (oletuksena päällä). Kun valinnan ottaa pois,
henkilön sivulla lukee, ettei ylläpitäjän antama avain käy moninpeleihin.

**Suositus: 2 Malli.** Henkilön ainoa todellinen etukäteispäätös on se,
millä avaimella ja mallilla moninpeli toimii. Sen paikka on Tekoäly-osiossa
oletusmallin vieressä, ja sama rivi kertoo myös syyn silloin, kun avainta ei
ole. Suunnassa 1 malli valitaan joka aloituksessa uudelleen, eikä Asetuksissa
näy suoraan, onko moninpeli käytettävissä. Suunta 3 tekee kutsujen ja
työkalujen oletuksista asetuksia, joita kukaan ei vielä ole pyytänyt. Kutsun
voi jättää hyväksymättä jo nyt, ja kortti kysyy työkaluista tapaus kerrallaan.

Checked with `check.mjs`: all three directions at 1440 light, 1440 dark and
390 light, the person's page with every key state and the administrator's
page with the choice on and off, the interactions clicked (unticking the
site key, adding a key, choosing the model, direction 3's choices, the
nav's Ylläpito, the picker keeping the state), spacing, overflow and a
clean console: 861 checks pass. Screenshots (not committed):
`/var/tmp/agent-keep/multiplayer-own-conversation-kind/kierros-2/`.

### Päätökset myöhempää katselmointia varten

1. **Moninpeli poistuu Kokeellisista eikä saa omaa päälle/pois-kytkintä.**
   Moninpeli-painike on jo tietoinen aloitus, joten erillinen kytkin olisi
   toinen portti samalle päätökselle. Vaihtoehto: kytkin jää Kokeellisiin,
   kunnes moninpeli on valmis.
2. **Ylläpitäjällä ei ole koko palvelimen moninpelikieltoa.** Hänen ainoa
   valintansa koskee sivuston avainta, koska vain se maksetaan sivuston
   tililtä. Vaihtoehto: "Moninpeli käytössä tällä palvelimella" -valinta
   Palvelin-osioon.
3. **"Myös moninpeleihin" on oletuksena päällä**, jotta kotikäytössä ei
   tarvitse säätää mitään. Kun valinnan ottaa pois, sivuston avainta
   käyttävät moninpelit odottavat, kunnes omistaja vaihtaa omaan avaimeen;
   tavallisiin keskusteluihin se ei vaikuta.
4. **Täydet oikeudet eivät ole asetus missään suunnassa.** Ne annetaan
   keskustelussa henkilö kerrallaan, koska oletuksena ne lainaisivat
   tiedostot ja yhteydet jokaiselle osallistujalle.
5. **Suunnan 3 "Älä koskaan salli"** hylkää työkalupyynnön omistajan omassa
   daemonissa samalla tavalla kuin kortin Älä salli. Uutta valtuutta tai
   rajaa ei synny.

Host facts the view assumes: the daemon can tell an API-key route from a
subscription, and a copy of the site key from the person's own key (the
site-key copy check already compares them); the multiplayer model is a
per-person preference that the daemon reads when a conversation starts.

### Kysymykset Jarille

1. Mikä suunta: 1 Avaimissa, 2 Malli vai 3 Oma osio? Suositus on 2.
2. Pidetäänkö ylläpitäjän "Myös moninpeleihin" -valinta, ja onko se
   oletuksena päällä (päätös 3)? Vaihtoehto on, ettei valintaa ole lainkaan
   ja sivuston avain käy moninpeleihin aina, kun henkilöllä on se.
3. Poistuuko moninpeli Kokeellisista, kun tämä toteutetaan (päätös 1)?

## Kierros 3: aloitus (29.11.2026)

Tämä on alueista toinen, moninpelin aloitus. Asetukset valittiin
kierroksella 2 (3 Oma osio): malli tulee Asetusten Moninpeli-osiosta,
moninpeli pysyy Kokeellisissa ja ylläpitäjä voi kieltää sen koko
palvelimelta. Lähde: `design-system/prototypes/rounds/2026-11-29-moninpeli-3/`
(rakennus ja tarkistus sen `NOTES.md`:ssä). Itse keskustelua ei piirretä;
se kuuluu seuraavalle kierrokselle.

**Akseli: kuinka paljon Moninpeli-painike kysyy ennen kuin keskustelu syntyy.**

- **1 Heti**: painike avaa moninpelin heti asetusten mallilla. Kutsut
  lähetetään keskustelun alun paneelista, ja mallin voi vaihtaa siinä ennen
  ensimmäistä viestiä.
- **2 Ketä kutsut**: painikkeen viereen avautuu valikko, josta valitaan vain
  kutsuttavat. Malli näkyy siinä rivinä sellaisena kuin se on asetuksissa.
- **3 Ikkuna**: ikkuna kysyy nimen, mallin (oletuksena asetusten malli),
  kutsuttavat ja saatteen kutsutuille ennen kuin keskustelu syntyy.

Kaikissa suunnissa sama:
- nimetty Moninpeli-painike Uusi keskustelu -painikkeen vieressä
- sama painike tavallisen keskustelun otsikossa, ja sen vahvistus kertoo
  mallin vaihdon
- ilman API-avainta ikkuna, joka kertoo syyn
- kutsu kohdassa Jaettu kanssasi, vastauksina Liity ja Kieltäydy
- omistajan odotustila, kunnes joku liittyy.

**Suositus: 2 Ketä kutsut.** Malli on jo valittu Moninpeli-osiossa, joten
aloituksessa jää kysyttäväksi vain se, keitä kutsutaan. Valikko kysyy sen
yhdellä silmäyksellä, ja keskustelu alkaa vasta, kun kutsuttavat ovat
selvillä. Suunta 1 avaa keskustelun, jossa ei ole ketään. Kutsut jäävät
helposti lähettämättä, ja keskustelusta tulee tavallinen keskustelu
moninpelin mallilla. Suunta 3 kysyy toistamiseen asioita, jotka asetukset jo
ratkaisivat (malli). Nimen voi antaa myöhemmin kuten tavalliselle
keskustelulle. Saate on suunnan 3 ainoa oma etu.

Checked with `check.mjs`:
- all three directions at 1440 light, 1440 dark and 390 light
- Aino's four situations and Ville's invitation
- the flows clicked: starting with two invitees, the waiting state, joining
  and declining, writing before anyone joins, inviting more, converting
  with the model change, the no-key path, joining and declining the
  invitation
- spacing, overflow and a clean console.

737 checks pass. Screenshots (not committed):
`/var/tmp/agent-keep/multiplayer-own-conversation-kind/kierros-3/`.

Host facts the view assumes:
- the daemon reads the multiplayer model from the Moninpeli settings when a
  conversation starts, and refuses a subscription route for it
- the server can list the people who accept invitations (Moninpeli-asetukset:
  Kuka voi kutsua sinut) without exposing those who do not
- an invitation is a durable fact the invitee's rail reads, and declining
  is reported to the owner
- in direction 3, the note travels with the invitation.

### Päätökset myöhempää katselmointia varten

1. **Painike on nimetty "Moninpeli" ja sijaitsee Uusi keskustelu -painikkeen
   vieressä kaikissa suunnissa.** Kierroksen 1 suositus pidettiin, jotta
   akseli koskee vain sitä, mitä painike kysyy. Vaihtoehdot: ikoni
   työtilan ikonirivissä tai lajivalinta tyhjässä keskustelussa
   (kierros 1).
2. **Kutsuttavien listalla näkyvät vain ne, jotka ottavat kutsuja vastaan.**
   Ne, jotka valitsivat "Ei kukaan", eivät näy lainkaan. Himmennetty rivi
   kertoisi heidän valintansa kaikille.
3. **Kutsuun vastataan Liity tai Kieltäydy, ja kieltäytyminen näkyy
   omistajalle rivinä "Ville ei liity".** Vastaamaton kutsu jää odottamaan.
   Tuotannon nykyinen "Ei nyt" ei kerro omistajalle mitään, jolloin omistaja
   odottaa turhaan. Vaihtoehto on pitää "Ei nyt" ja jättää kieltäytyminen
   pois.
4. **Omistaja voi kirjoittaa ennen kuin kukaan liittyy, ja agentti vastaa.**
   Kutsutut näkevät koko keskustelun liityttyään, ja kutsu kertoo sen. Toinen
   vaihtoehto olisi pitää keskustelu kiinni ensimmäiseen liittyjään asti,
   mutta se olisi uusi tila, jota kukaan ei ole pyytänyt.
5. **Moninpelin malli vaihdetaan vain ennen ensimmäistä viestiä**
   (suunnan 1 paneeli ja suunnan 3 ikkuna). Myöhemmin vaihto kuuluu
   keskustelun omaan mallivalitsimeen, ja se on seuraavan kierroksen aihe.
6. **Kun moninpeli ei ole käytössä, painiketta ei ole.** Näin käy, kun
   kokeilu on pois päältä tai ylläpitäjä on kieltänyt moninpelin. Selitys
   olisi turhaa tietoa ihmiselle, joka ei voi asialle mitään. Ilman API-avainta
   painike näkyy ja kertoo syyn, koska sen ihminen voi korjata itse.
7. **Ilman API-avainta ikkuna vie Asetusten Moninpeli-osioon** eikä
   AI-asetuksiin, koska kierroksen 2 valinnassa moninpelin malli ja sen
   puute näkyvät siellä.
8. **Muunnosvahvistus kysyy saman kuin suunnan aloitus.** Suunnassa 1 se ei
   kysy mitään, suunnassa 2 se kysyy ihmiset ja suunnassa 3 mallin, ihmiset ja
   saatteen. Muunnettu keskustelu säilyttää nimensä.
9. **Ihmislistassa ei ole hakua.** Pilottipalvelimilla on vähän ihmisiä.
   Haku lisätään, kun lista ei enää mahdu.

### Kysymykset Jarille

1. Mikä suunta: 1 Heti, 2 Ketä kutsut vai 3 Ikkuna? Suositus on 2.
2. Näkyykö kieltäytyminen omistajalle (päätös 3), vai pidetäänkö tuotannon
   "Ei nyt", josta omistaja ei saa tietoa?
3. Saako omistaja kirjoittaa ja agentti vastata ennen kuin kukaan on
   liittynyt (päätös 4)?

## Kierros 4: painike työtilan etusivulla (29.11.2026)

Kierroksella 3 valittiin 2 Ketä kutsut. Tämä kierros näyttää painikkeen
tuotannon oikealla työtilan etusivulla (otsake ja kuvakerivi, nauha,
esittely ja tavoitteet, avoimet keskustelut) ja uuden keskustelun
aloitusnäkymässä (aloitussivu ja kenttä: Liitä, Komennot, Tiedosto,
mallisiru, Sanele). Näkymät on koottu tuotannon komponenteista, ja vain
painikkeen paikka ja muoto vaihtelevat:
`design-system/prototypes/rounds/2026-11-29-moninpeli-4/` (rakennus,
tarkistus ja käytetyt tuotannon osat sen `NOTES.md`:ssä). Kaikissa suunnissa
painike jatkuu samaan Ketä kutsut -valikkoon ja samaan moninpeliin
kierroksen 3 valinnoin: kieltäytyminen näkyy rivinä, ja omistaja voi
kirjoittaa ja agentti vastaa ennen kuin kukaan liittyy.

**Akseli: missä Moninpeli-painike on ja minkä muotoinen se on.**

- **1 Otsakkeessa**: etusivun kuvakerivissä vihreän +:n vasemmalla puolella
  on nimetty Moninpeli-painike. Puhelimessa näkyy vain kuvake.
- **2 Kentässä**: etusivulla ei ole erillistä painiketta. Uuden keskustelun
  kentän rivillä on Moninpeli-siru mallisirun edellä, ja kenttään kirjoitettu
  luonnos siirtyy moninpeliin.
- **3 Plussan nuoli**: + aloittaa edelleen tavallisen keskustelun yhdellä
  painalluksella. Sen kylkeen liitetty nuoli avaa valikon, jossa ovat
  vaihtoehdot Uusi keskustelu ja Moninpeli….

**Suositus: 1 Otsakkeessa.** Moninpeli aloitetaan tarkoituksella, ja
suunta 1 on ainoa, jossa se on omana painikkeenaan samassa paikassa kuin
tavallinen aloitus, sanana eikä valikon takana. Ketä kutsut aukeaa yhdellä
painalluksella. Painike näkyy vain niille, jotka ovat ottaneet kokeilun
käyttöön, joten se ei vie tilaa muilta. Suunnassa 2 moninpeli alkaa
tavallisen keskustelun aloitusnäkymästä, jolloin raja hämärtyy juuri siinä
kohdassa, jonka pitäisi olla selvä. Suunnassa 3 + pysyy siistinä, mutta
moninpeli jää valikon taakse eikä painikkeen muodosta näe, mitä nuolen alla
on.

Tarkistettu `check.mjs`:llä: kolme suuntaa 1440 ja 390 px leveydellä päivä-
ja yöteemassa, Ainon neljä tilannetta, Ketä kutsut avattuna suunnan omasta
painikkeesta joka leveydellä ja teemalla (valikko näkymän sisällä), koko
kulku leveydellä 1440 (aloitus, odotustila, kirjoittaminen ennen
liittymistä, liittyminen ja kieltäytyminen riveinä, lisäkutsu, uusi
keskustelu etusivulla ja sivupalkissa, ilman avainta asetuksiin, Escape,
+ aloittaa yhä tavallisen keskustelun), painikkeen viereisyys +:aan, välit,
ylivuoto ja puhdas konsoli: 970 tarkistusta menee läpi. Ruutukaappaukset (ei
commitoitu): `/var/tmp/agent-keep/multiplayer-own-conversation-kind/kierros-4/`.

### Päätökset myöhempää katselmointia varten

1. **Etusivu kootaan `WorkspacePage`n osista eikä `WorkspacePage`sta
   itsestään.** `WorkspacePage` on sovelluskomponentti, joka lukee hostin
   storea, Git-tilaa ja asetuksia. Kierros toistaa sen otsakkeen ja
   osioiden merkinnän tuotannon komponenttien ympärillä (`WorkspaceActions`,
   `WorkspaceStrip`, `WorkspaceIntro`, `HomeConversationGrid` ja muut) ja
   käyttää samaa CSS:ää. Painike viedään portaalilla `WorkspaceActions`-ryhmän
   sisään. Vaihtoehto olisi ollut sovelluskerroksen valestore, joka olisi
   ollut suurempi ja hauraampi kopio kuin muutama rivi merkintää.
2. **Etusivu näytetään työtilan kuvakkeet päällä ja kokeellinen c2a-otsake
   pois päältä**, kuten labin oletus. c2a-otsakkeessa Uusi keskustelu on
   sanallinen painike, ja suunta 1 asettuisi sen alle samaan pystyriviin.
3. **Suunnan 1 painike on toissijainen**, jotta vihreä + pysyy sivun
   päätoimintona. Puhelimessa kuvakeriville ei mahdu sanaa +:n viereen,
   joten painike näkyy siellä kuvakkeena kuten rivin muutkin toiminnot.
   Nimi jää ruudunlukijalle.
4. **Suunnan 3 nuoli on kiinni +:ssa** (2 px), ja ne ovat yksi jaettu
   painike. Tämä poikkeaa kuvakerivin välisäännöstä, jota tarkistus
   noudattaa kaikkialla muualla. Valikossa ei ole Uusi worktree -kohtaa,
   koska sille on oma kuvakkeensa samassa rivissä.
5. **Suunnassa 2 kenttään jo kirjoitettu luonnos siirtyy moninpeliin**
   lähettämättä. Vaihtoehto olisi ollut aloittaa moninpeli tyhjänä.
6. **Tavallisen keskustelun muuttaminen moninpeliksi** (kierroksen 3
   otsakkeen painike ja vahvistus) ei kuulu tähän kierrokseen eikä muutu.

### Kysymykset Jarille

1. Mikä suunta: 1 Otsakkeessa, 2 Kentässä vai 3 Plussan nuoli? Suositus
   on 1.
2. Käykö suunnassa 1, että puhelimessa painike on pelkkä kuvake (päätös 3)?
   Vaihtoehto on, että kuvakerivi rivittyy ja sana mahtuu.

## Kierros 5: painike C2a-otsakkeessa (1.12.2026)

Jari 1.12.: kierros 4 tehtiin vanhalla otsakkeella, ja työtilan C2a-otsake
(Kuvake, Nimi ja Ääni sekä toimintosarake niiden oikealla puolella) tulee
vakio-otsakkeeksi. Tämä kierros näyttää etusivun sellaisena kuin
`WorkspacePage` sen piirtää C2a päällä (tuotannon `WorkspaceStrip` ja
`WorkspaceActions c2a`), ja vain Moninpeli-toiminnon paikka C2a:n
toiminnoissa vaihtelee:
`design-system/prototypes/rounds/2026-12-01-moninpeli-5/` (rakennus,
tarkistus ja käytetyt tuotannon osat sen `NOTES.md`:ssä). Kaikissa suunnissa
painike jatkuu kierroksen 3 Ketä kutsut -valikkoon ja samaan moninpeliin:
kieltäytyminen näkyy rivinä, ja omistaja voi kirjoittaa ja agentti vastaa
ennen kuin kukaan liittyy.

**Akseli: missä Moninpeli on C2a:n toimintosarakkeessa ja kuinka näkyvä se on.**

- **1 Sanana**: sarakkeen toisella rivillä Uusi keskustelu -painikkeen alla
  on sanallinen Moninpeli-painike, ja Uusi worktree siirtyy pieneksi
  kuvakkeeksi. Puhelimessa Uusi keskustelu ja Moninpeli ovat sanoina
  rinnakkain, ja kuvakkeet ovat rivi alempana (ei pelkkää kuvaketta).
- **2 Kuvakkeena**: Moninpeli on pieni kuvakepainike (ihmiset-kuvake, vihje
  "Aloita moninpeli: kutsu ihmisiä samaan keskusteluun") pienten
  painikkeiden rivin alussa. Muuten otsake on ennallaan. Puhelimessakin
  se on pelkkä kuvake.
- **3 Nuolena**: Uusi keskustelu -painikkeen kylkeen liitetty nuoli avaa
  valikon, jossa ovat Uusi keskustelu ja Moninpeli…. Puhelimessa se on
  sama (ei pelkkää kuvaketta).

**Suositus: 1 Sanana.** Kierroksen 4 perustelu pätee yhä. Moninpeli on toinen
kahdesta keskustelulajista, ja se aloitetaan tarkoituksella, joten sen
paikka on sanana tavallisen aloituksen vieressä. Ketä kutsut aukeaa yhdellä
painalluksella. C2a:ssa tähän on tilaa vain, jos Uusi worktree luopuu
sanastaan. Se sopii, koska worktree on jo puhelimessa kuvake ja sillä on
vihje ja Explain-kortti. Lisäksi painike näkyy vain niille, jotka ovat
ottaneet moninpelin käyttöön; muille otsake on tuotannon C2a sellaisenaan.
Suunta 2 jättää otsakkeen ennalleen, mutta ihmiset-kuvake pienten
painikkeiden joukossa näyttää työtilan asetukselta (jako, jäsenet) eikä
keskustelun aloitukselta. Kosketuksessa vihjettä ei näy. Suunnassa 3 + pysyy
yhtenä painalluksena, mutta moninpeli jää valikon taakse, eikä nuolesta näe,
mitä sen alla on.

Tarkistettu `check.mjs`:llä:

- kolme suuntaa 1440 ja 390 px leveydellä päivä- ja yöteemassa sekä Ainon
  neljä tilannetta
- C2a-merkintä (nauha, polku nimen alla, toimintosarake, ei vanhaa otsaketta)
  ja otsakkeen 120 px:n rivi työpöydällä
- jokaisen suunnan paikka, nimi ja vihje
- Ketä kutsut avattuna suunnan omasta painikkeesta joka leveydellä ja
  teemalla
- koko kulku leveydellä 1440: aloitus, odotustila, kirjoittaminen ennen
  liittymistä, liittyminen ja kieltäytyminen riveinä, lisäkutsu, uusi
  keskustelu etusivulla ja sivupalkissa, ilman avainta asetuksiin ja Escape.
  Uusi keskustelu aloittaa yhä tavallisen keskustelun.
- välit, ylivuoto ja puhdas konsoli.

1095 tarkistusta menee läpi. Ruutukaappaukset (ei commitoitu):
`/var/tmp/agent-keep/multiplayer-own-conversation-kind/kierros-5/`.

### Päätökset myöhempää katselmointia varten

1. **Etusivu kootaan C2a-merkinnällä `WorkspacePage`n osista**, ei
   `WorkspacePage`sta itsestään, samasta syystä kuin kierroksella 4
   (sovelluskomponentti lukee hostin storea). Lippu on kierroksessa
   käytännössä aina päällä: merkintä on se, jonka `WorkspacePage` kirjoittaa
   `workspace-header-c2a`n ollessa päällä, ja CSS tuodaan samassa
   järjestyksessä kuin sovelluksessa. Rinnakkainen työ, joka tekee
   C2a:sta vakion, ei muuta tätä merkintää.
2. **Suunnassa 1 Uusi worktree menettää sanansa työpöydällä**, jotta C2a:n
   kolmen rivin sarake ja 120 px:n otsake säilyvät. Vaihtoehto oli neljäs
   rivi, joka kasvattaisi otsaketta 38 px ja jättäisi laatat sarakkeen
   alapuolelle lyhyemmiksi, tai Moninpeli ja worktree puoliksi samalla
   rivillä, jolloin kumpikaan sana ei mahtuisi 168 px:n sarakkeeseen.
3. **Puhelimessa suunnat 2 ja 3 vievät pienet painikkeet toiselle riville.**
   C2a:n puhelinrivillä on 12 px vapaata, joten kuudes kuvake (46 px) tai
   nuoli (30 px) rivittäisi Uusi keskustelu -tekstin kahdelle riville.
   Kaikissa suunnissa otsake kasvaa siksi puhelimessa yhden rivin (46 px).
   Vaihtoehto suunnalle 2 oli piilottaa Poista valikkoon, mutta se muuttaisi
   C2a:n hyväksyttyä ryhmää.
4. **Suunnan 3 nuoli on kiinni Uusi keskustelu -painikkeessa** (2 px) ja
   yhdessä ne ovat yksi jaettu painike, kuten kierroksella 4. Uusi
   keskustelu -painikkeen sivutäyte on siinä 10 px, jotta sana mahtuu
   yhdelle riville 138 px:iin.
5. **Suunnan 2 kuvake on pienten painikkeiden ensimmäinen**, koska C2a:n
   järjestyssääntö on päätoiminto, luo, avaa muualla, piilota, Poista.

### Kysymykset Jarille

1. Mikä suunta: 1 Sanana, 2 Kuvakkeena vai 3 Nuolena? Suositus on 1.
2. Jos 1: käykö, että Uusi worktree on työpöydälläkin pelkkä kuvake
   (päätös 2)?
3. Käykö, että puhelimessa otsake kasvaa yhden rivin, kun Moninpeli on
   käytössä (päätös 3)? Puhelimessa vain suunta 2 käyttää pelkkää
   kuvaketta.

## Kirjoittajan esitys, kierros 1 (1.12.2026)

Jari 1.12.: moninpeliviesti pitää kirjoittajan väriraidan toistaiseksi,
mutta kirjoittajan esitys prototypoidaan. Kierros tehtiin alun perin
sivuraitojen korvausissueen, joka suljettiin kierroksen aikana, kun
design.md salli tietoa kantavan raidan; siksi tulos on tässä.

Kierros `design-system/prototypes/rounds/2026-12-01-moninpelin-kirjoittaja-1/`.
Kolmen ihmisen (Aino omistajana, Ville täysin oikeuksin, Juha osallistujana)
ja agentin moninpeli: Habitatin aloitus- ja kutsurivit, kaksi liittymistä,
täydet oikeudet, rivi "Maija ei liity.", Ville kirjoittaa kaksi viestiä
peräkkäin, Juhan pyyntö jatketaan työkaluilla, ja lopussa Aino ja Juha
kirjoittavat peräkkäin ennen agentin vastausta. Agentin vastaukset,
Habitatin rivit, yläpalkki, ihmisrivi ja kirjoituskenttä ovat tuotannon.

Akseli: **mikä kantaa kirjoittajan: kasvo, nimirivi vai värinen raita**.
Kaikissa nimi on tekstinä, joten väri ei kanna tietoa yksin. Yläpalkin
*Kenen silmin* vaihtaa Ainon ja Villen näkymän (omat viestit), ja *Näytä
nykyinen tuotanto* piirtää samat viestit tuotannon raidallisena viestinä
vertailuksi.

- **1 Kasvot**: muiden viestit vasemmalla, värirenkainen avatar kuplan
  vieressä ja nimi kuplassa; saman ihmisen peräkkäiset viestit yhden
  avatarin alla. Omat viestit oikealla kuten nyt.
- **2 Nimirivi**: kaikki ihmisten viestit, omat mukaan lukien, samassa
  palstassa; kuplan yllä nimirivi, jonka alussa kirjoittajan värinen piste.
  Ei vasen–oikea-jakoa eikä ryhmittelyä.
- **3 Raita**: tuotannon raita hiottuna: ohuempi (2 px) kirjoittajan
  värinen raita kulkee saman ihmisen peräkkäisten viestien vierellä
  yhtenä, nimi kerran raidan alussa, ei avataria eikä kuplaa. Omat oikealla
  kuten nyt.

**Suositus: 1 Kasvot.** Avatar on sama merkki, jolla ihmiset jo näkyvät
ihmisrivillä, joten kirjoittajan tunnistaa samasta kuvasta kuin sen, kuka
on paikalla, ja GitHub-kuva tulee siihen ilman uutta ratkaisua. Omat
oikealla ja muut vasemmalla on tuttu keskustelun muoto, ja ryhmittely pitää
peräkkäiset viestit tiiviinä. 2 on rauhallisin ja lähimpänä agentin
PI-riviä, mutta omat viestit eivät enää erotu muista yhdellä silmäyksellä.
3 on pienin muutos nykyiseen ja kevein lukea, mutta kirjoittaja
tunnistetaan raidan väristä ja nimestä, ja seitsemän värin perheessä kaksi
ihmistä voi saada saman raidan.

### Kysymykset Jarille (kirjoittajan esitys)

1. Mikä suunta, vai jatketaanko jonkin ympäriltä?
2. Ryhmitelläänkö saman ihmisen peräkkäiset viestit (1:ssä ja 3:ssa on,
   2:ssa ei)?
3. Pitääkö omistajan omien viestien näkyä osallistujan näkymässä samoin
   kuin muiden ihmisten (nyt kaikissa suunnissa kyllä), vai erottuuko
   omistaja jollain muulla kuin Omistaja-merkillä?

Rakennettu sivu: `design-system/prototypes/dist/2026-12-01-moninpelin-kirjoittaja-1/offline.html`
(`node design-system/prototypes/rounds/2026-12-01-moninpelin-kirjoittaja-1/build.mjs`).
Kierroksen `check.mjs` meni läpi Päivänä ja Yönä 1440 ja 390 px:n
leveydellä molempien katsojien silmin (970 tarkistusta). Ruutukaappaukset
ovat versionhallinnan ulkopuolella:
`/var/tmp/agent-keep/moninpelin-kirjoittaja-1-UOv0/final-wglP/`.

### Päätökset myöhempää katselmointia varten (kirjoittajan esitys)

- **"Kolme osallistujaa"** luettiin kolmeksi ihmiseksi omistaja mukaan
  lukien (Aino, Ville, Juha) ja Maijaksi, joka kieltäytyy. Vaihtoehto oli
  omistaja ja kolme muuta; kolme kirjoittajaa riittää näyttämään erot, ja
  neljäs olisi vain pidentänyt keskustelua.
- **Kolmas suunta** oli ensin "Sävy" (kirjoittajan väri kuplan pehmeänä
  taustana ja 1 px:n reunana), koska design.md kielsi raidan. Kun main
  salli tietoa kantavan raidan kesken kierroksen, sen tilalle tuli
  briefin ehdottama hiottu raita, joka on lähempänä Jarin linjausta
  (raita pysyy toistaiseksi). Sävy löytyy kierroksen historiasta.
- **Kutsusta kieltäytymisen rivi** ("Maija ei liity.") on moninpelin
  kierroksen 3 sanamuoto. Tuotannon `declined`-rivi tarkoittaa
  pyynnön jatkamisen epäämistä eikä kutsua, joten kierros piirtää rivin
  itse tuotannon rivin luokilla.
- **Värit** tulevat tuotannon `personHue`-funktiosta. Aiheet valittiin niin,
  että kolme ihmistä sai eri värit; oikeassa käytössä kahdella ihmisellä voi
  olla sama väri, mikä koskee eniten suuntaa 3.
- **Osallistuja-merkki** näkyy vain omistajalla ja täysillä oikeuksilla,
  ei tavallisella osallistujalla, jotta nimirivit pysyvät lyhyinä.
  Tuotanto näyttää merkin kaikille.

## Credential implementation draft (not landed)

The draft adds an explicit `multiplayer: true` start to the conversation API, an operator key file and model allowlist/default, and a Unix-socket holder that attaches the key to OpenAI Responses requests. The Pi child uses isolated model settings and does not receive that key. The front-page button is not part of this draft.

### Decisions for later review

- Use a distinct protected key file rather than the onboarding key. The onboarding path distributes copies to personal auth; the multiplayer key must not pass through it. A distinct key also lets an operator rotate or remove multiplayer access separately.
- The parent approved using the gateway as holder, on a distinct Unix socket checked against existing broker identities, rather than adding a second service that needs broker access. The holder is not a public HTTP route; it checks the model on each inference call. This version targets OpenAI Responses only rather than adding provider adapters before the first path is qualified.
- Save the explicit start's chosen model independently of invitations so last-member removal does not change it. Refuse a removed model rather than silently switching; the default is for new starts. Leave auxiliary title and recap inference unavailable until it can honor the same policy.
- Follow the final December 9 decision, rather than the earlier pause or cutover: ordinary shares and pending invitations are no longer used and no legacy history is sent to the server provider. The draft separates the persisted share namespaces without importing legacy records. Validate the upgrade, old queues and ordinary Invite removal before integration.

### Round 2 checkpoint (not landed)

The follow-up adds the stateless request allowlist and refusal tests, the workspace-header Multiplayer action and its invitation dialog, and regression fixtures for legacy ordinary shares, no-key starts, and missing credential bindings. The parent decided to keep new multiplayer histories out of normal native Pi resume; the daemon now reads their native JSONL from a separate session directory and refuses to launch a history whose directory disagrees with its inference binding. No question was decided by timeout.

### Decisions for later review (round 2)

- Open the invitation dialog after explicit creation and let the owner enter the conversation on dismissal. Unlike requiring a first prompt, this offers invitations immediately; unlike changing an ordinary conversation, it creates the credential binding before offering any share controls.
- Keep the existing native JSONL format in a sibling of Pi's ordinary catalog rather than introducing a transcript format or patching Pi's terminal resume. This is a discovery guard, not an access boundary against the owner deliberately copying their files.

### Remaining verification

TypeScript type checking passed. The focused gateway invocation timed out waiting for the shared Go lock. The daemon, host, CLI, contract and Finnish/English browser checks did not report passing results. The critical independent review was attempted because the diff changes authorization, credential custody, session state and the wire contract; the first reviewer timed out without returning findings, so the review and finding assessment were not completed. No deployment or live provider verification was attempted. Rerun the required checks and finish the critical review before landing.

### Round 3 verification

Focused race checks passed for gateway, daemon, host and CLI. The generated
contract and fixture checks and the fast web checks passed. The four touched
multiplayer browser cases passed three times each in Finnish and US English
with two workers, then once more in each locale after rebasing and regenerating
the contract outputs. This is host-backed synthetic evidence, not live inference
or distinct-UID deployment verification. Logs and review are retained outside
git under `/var/tmp/agent-keep/multiplayer-own-conversation-kind/harvest-3/`.

Critical independent review and finding assessment confirmed two findings:
the pinned Pi could generate a request shape rejected by the stateless holder,
and connection/admission work needed bounds before the inference cap. Both were
fixed and retested. Browser verification also caught a pending creation that
could unmount its own invitation flow; the start stays mounted while it settles.

#### Decisions for later review

- Configure Pi to send top-level local function tools and reasoning instead of
  broadening the gateway allowlist to admit extra transcript item types.
- Bound connections and admission work rather than changing which server users
  qualify. Keep the existing total upstream deadline: no evidence showed it
  cutting off ordinary requests. Keep refusing group-writable Pi ancestors
  rather than trusting a private leaf beneath an externally writable directory.
- Keep the start action mounted while its own pending state temporarily blocks
  starts; disable another press instead of aborting the first creation. Reset it
  when the session binding or workspace changes.

No new parent decision or timeout default was needed. The earlier parent
choices (stateless allowlist and separate native resume catalog) stand.
