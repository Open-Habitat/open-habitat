# Workerin kysymykset · mitä pääkeskustelussa näkyy

1. **Hiljainen**: pääkeskusteluun ei tule mitään omaa. Näkyvissä on vain Pi:n oma teksti, sen kokoon taitettu Työ ja avoin kysymys kentän yllä silloin, kun Pi kysyy sinulta.
2. **Rivi**: jokaisesta kysymyksestä tulee keskusteluun yksi tiivis rivi kysymyksen hetkellä. Rivin loppu kertoo, miten kysymys ratkesi, ja rivin saa auki.
3. **Polku**: jokaisella workerilla on yksi kortti, joka kokoaa kaikki sen kysymykset ja vastaukset. Kortti on siinä kohdassa, jossa worker viimeksi kysyi.

**Suositus: 1 Hiljainen.** Kysymykset Jarille ovat alempana.

Kierros 1 issuelle `worker-asks-parent`. Taskfleetin `node ask`, `run answer`
ja `run escalate` ovat jo olemassa. Kierros kysyy vain, mitä ihminen näkee
niistä vanhempikeskustelussa. Sitovat päätökset ovat lähtökohtana: worker ei
koskaan puhu ihmiselle, Workers-paneelissa ei ole kysymystä eikä
vastaustapaa, ihminen puhuu vain pääagentille, joka kysyy häneltä vain
ihmisen päätettävät asiat kentän yllä olevan avoimen kysymyksen kautta, ja
agentin ainoa raili-ohjain on osio.

**Akseli: kuinka paljon workerin ja agentin välisestä vaihdosta keskustelu
näyttää**, ei mitään omaa → rivi per kysymys → kortti per worker. Muu on
kaikissa suunnissa samaa: Pi:n viestit sanasta sanaan, Työ-ryhmät
(`taskfleet run answer …` ovat jo nyt agentin komentoja sen historiassa),
taustatyön palkki, avoin kysymys kentän yllä, paneeli, lainaus ja vastaus.

## Tilat (labin Tilanne-rivi)

| Tila | Mitä tapahtuu | 1 Hiljainen | 2 Rivi | 3 Polku |
| --- | --- | --- | --- | --- |
| Pi vastasi itse | `kaannos-tarkistus` kysyy termiä, Pi vastaa briefin perusteella | Vain taitettu Työ (2 komentoa). Ei mitään luettavaa. | Rivi ”kaannos-tarkistus kysyi: … → **Pi vastasi** spinoff – …” | Kortti ”kaannos-tarkistus · 1 kysymys · Pi vastasi 1” ja viimeisin kysymys |
| Pi kysyi sinulta | `kuvat-pakkaus` kysyy, saako 12 Gt alkuperäisiä poistaa. Pi siirtää (`run escalate`) ja kysyy itse. | Pi:n viesti ja ”1 avoin kysymys” kentän yllä → paneeli → Vastaa → lähetys → Pi: ”Välitin vastauksesi…” | Sama, ja lisäksi rivi ”→ **Pi kysyi sinulta** · odottaa 14.27 asti”. Vastauksen jälkeen rivi muuttuu muotoon ”**Sinä päätit** …” | Sama, ja kortin reuna on sininen niin kauan kuin kysymys odottaa sinua |
| Määräaika meni | `linkkitarkistus` kysyi, kun Pi ei ollut käynnissä. Worker jatkoi oletuksella. | Näkyy vain, jos Pi kertoo siitä (tässä se kertoo klo 11.20). | Oranssi rivi ”**Ei vastausta 11.03 mennessä** · jatkoi oletuksella: …” kysymyksen kohdalla | Oranssi kortti, samat sanat |
| Monta kysyy | Kolme workeria kysyy saman minuutin aikana: Pi vastaa kahteen ja siirtää yhden | Pi:n yksi viesti kokoaa kaiken | Neljä riviä peräkkäin (kaannos kahdesti) | Kolme korttia; kaannoksen kaksi kysymystä yhdessä kortissa |
| Luet myöhemmin | Olit poissa 10.05–12.40, ja tuotannon ”Uutta, kun olit poissa” -jakaja näkyy | Kaksi Pi:n viestiä ja avoin kysymys | Viisi riviä viestien lomassa | Kolme korttia, ja niissä on ”· N uutta” |

Rivi ja kortti avautuvat napsauttamalla. Avattuna näkyvät kysymys, oletus,
määräaika ja vastaus sekä se, kuka vastasi.

## Suositus

**Hiljainen.** Päätös 17.11. sanoo, että workerin kysymys on kulissien takana
ja ihminen puhuu vain pääagentille. Kaikki, mitä ihmisen pitää tehdä, tulee
jo Pi:n omissa sanoissa ja avoimena kysymyksenä. Rivi ja Polku tuovat
keskusteluun Habitatin äänen, joka kertoo agentin ratkaisuista toista kertaa.
Silloin tulee juuri sitä kohinaa, jonka päätös rajasi pois: myöhemmin lukeva
saa viisi riviä asioista, joita häneltä ei kysytty, ja pyydetyssä tilassa
Pi:n viesti ja rivi kertovat saman asian peräkkäin. Hiljaisen hinta on kaksi
asiaa, ja niistä ovat alla kysymykset 1 ja 2:

- **Tarkastettavuus**: Pi:n itse tekemät ratkaisut ovat nähtävissä vain
  avaamalla Työ-ryhmän (`taskfleet run answer … --text "…"`). Se on
  komentorivi, ei lause.
- **Aikakatkaisu** näkyy vain, jos Pi kertoo siitä. Pi, joka ei ollut
  käynnissä, saa tiedon vasta seuraavasta `run wait`- tai `run show`
  -kutsusta. Jos Pi ei koskaan herää, kukaan ei sano mitään.

Rivi olisi oikea valinta, jos Jari haluaa nähdä, mitä Pi on päättänyt hänen
puolestaan. Rivi on halvin tapa siihen, koska se on samaa tietoa kuin
`run show`. Rivin rakenteellinen heikkous näkyy tilassa ”Pi kysyi sinulta”:
rivi päivittyy ylhäällä muotoon *Sinä päätit*, kun ihminen kirjoittaa
alhaalla, joten päivitystä ei näe. Polku ratkaisee usean kysymyksen
ryhmittelyn, mutta kortti siirtyy keskustelussa alaspäin aina, kun worker
kysyy uudestaan. Muutaman kysymyksen ajossa kortti ei juuri eroa rivistä.

## Kysymykset Jarille

1. **Aikakatkaisu Hiljaisessa.** Riittääkö, että Pi kertoo itse, että worker
   jatkoi oletuksella? Vai näytetäänkö vain tästä tilasta yksi Rivi-tyyppinen
   rivi? Aikakatkaisussa kukaan ei päättänyt, joten sen voi perustella
   Habitatin omana havaintona. Suositus: Pi kertoo itse, ja generoitu
   run-preamble ja agentin taito vaativat sen. Habitatin rivi tulee vasta,
   jos käytössä huomataan, että Pi unohtaa kertoa.
2. **Tarkastettavuus.** Pitääkö Pi:n itse vastaamien kysymysten näkyä
   jossain luettavana, esimerkiksi workerin loppuraportissa (”päätökset,
   jotka pääagentti teki”), eikä keskustelussa? Suositus: kyllä,
   loppuraportissa. Taskfleetin preamble pyytää jo nimeämään oletuksella ja
   vanhemman päättämät ratkaisut.
3. **Tuotannossa on jo kysymys Workers-paneelissa.** Tämä on ristiriidassa
   17.11. päätöksen kanssa. Worker-paneelin syöte näyttää kortin *Worker
   kysyy pääagentilta* tai *Pääagentti siirsi workerin kysymyksen sinulle*
   kysymystekstin kanssa (`Spinoffs.tsx`). Taustatyön palkki sanoo *kysyy
   sinulta pääagentin kautta*. Avoimet kysymykset -lista näyttää siirretyn
   kysymyksen lähteenä *Työntekijä kysyy* ja linkittää workerin paneeliin
   (`BrowserConversation.tsx`). Vastauspolkua ei ole missään, mutta
   kysymysteksti näkyy. Poistetaanko nämä, niin että ihminen näkee vain Pi:n
   oman kysymyksen? Suositus: kyllä kysymystekstin ja listan
   *Työntekijä*-merkinnän osalta. Palkin tila *odottaa pääagenttia* voi jäädä
   pelkäksi tilaksi ilman tekstiä. Kierros pitää palkin tuotannon mukaisena,
   jotta suunnat eroavat vain keskustelussa.
4. **Kuka kirjoittaa avoimen kysymyksen, kun Pi siirtää?** Kierros olettaa,
   että Pi kirjoittaa siirron jälkeen oman avoimen kysymyksensä omin sanoin
   (lähde `agent`) eikä Habitat nosta workerin kysymystä listaan sellaisenaan.
   Suositus: näin. Silloin ihminen vastaa aina agentille.

## Mitä host tarvitsisi

Hiljainen ei tarvitse mitään uutta. Rivi ja Polku tarvitsevat
selaimelle kysymyksen koko elinkaaren (kysytty, siirretty, vastattu kenen
toimesta, aikakatkaistu, oletus, määräaika). Nyt `spinoffs`-kontrakti
kantaa vain avoimen `parent_ask`-kysymyksen (`question`, `escalated`), ja se
katoaa, kun kysymys suljetaan. Taskfleet kirjaa kysymyksen elinkaaren ajon
tapahtumiin (design.md:n liitteen `node.asked` … `node.answered`), joten
daemon lukisi ne sieltä. Tätä ei ole tarkistettu nykyistä Taskfleetiä
vasten.

Tuotantoa: AppShell, WorkspaceRail, NowSections, AgentHeader,
ConversationTimeline (poissaolon jakaja mukaan lukien), UserMessage,
AssistantMessage, ToolGroup ja ToolRow, Composer, BackgroundStrip,
OpenQuestionsNotice ja OpenQuestionsList, ViewSplit ja ViewHeader. Omia ovat
kysymysrivi, workerin kortti ja lainauksen otsikko.

## Rakentaminen

```sh
node design-system/prototypes/build-round.mjs rounds/2026-12-21-workerin-kysymykset-tvypt
node design-system/prototypes/check-round.mjs rounds/2026-12-21-workerin-kysymykset-tvypt --out <oma-hakemisto>
```

Valitsin: 1–3 tai ←/→. Labin Tilanne-rivi vaihtaa tilaa. Korkea kontrasti:
Korkea kontrasti -painike tai `?theme=contrast`.
