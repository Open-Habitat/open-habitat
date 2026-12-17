# Avoimet kysymykset 4 · Palkki kentän yllä

Jatkoa kierrokselle `2026-12-17-avoimet-kysymykset-3-r8k2pv`. Jari
kierroksesta 3: oikealla paneelilla ei ole välilehtiä, se näyttää sen, mitä
viimeksi avattiin. Kentän yllä on palkki ”Avoimia kysymyksiä”, ja sen
klikkaaminen korvaa paneelin sisällön kysymyksillä; paneelin oma
”Takaisin: …”-rivi palaa edelliseen. Tämä kierros riffaa vain ilmoitusta.

**Tuotantoa:** AppShell, WorkspaceRail ja NowSections, AgentHeader,
ConversationTimeline viesteineen, Composer (ilmoitus on sen
`beforeField`-paikassa), BackgroundStrip yhdellä työskentelevällä
workerilla, NextWaitingRow (”Sillä aikaa · 2 odottaa sinua”), ViewSplit
resident-rivillä (”Keskustelu” puhelimessa, ”Takaisin: …”) ja ViewHeader.
**Kierroksen omaa:** ilmoitus, kysymyspaneelin sisältö, lainauksen otsikko
”Vastaat kysymykseen” (tuotannon ComposerQuote sanoo ”Vastaat agentin
viestiin”) ja näkymän valesisältö.

Pino kentän yllä on tuotannon järjestys: taustatyön rivi, Sillä aikaa
-rivi, sitten ilmoitus, lähimpänä kenttää, koska vastaaminen on
kirjoittamista ja lainaus tulee kentän ensimmäiseksi riviksi.

| | 1 Rivi | 2 Uusin | 3 Yhteinen |
| --- | --- | --- | --- |
| Sanat | ”4 avointa kysymystä · Näytä ›” | Uusin kysymys itse; ”Pi kysyi 10.09 · Kaikki 4 ›” | ”? 4 kysymystä tässä” + ”2 muuta odottaa · Asuntolainan vertailu, …” |
| Nimeääkö kysymyksen | Ei | Kyllä, uusimman (pysäyttävä ensin) | Ei |
| Muut keskustelut | Sillä aikaa -rivi ennallaan | Sillä aikaa -rivi ennallaan | Samassa rivissä, Sillä aikaa -rivin tilalla; avaa paneelin ”Muissa keskusteluissa” -ryhmään (kyllä/ei vastattavissa paikalla, muuten Siirry) |
| Pysäyttävä kysymys | Rivi oranssi: ”! Pi odottaa vastaustasi · 5 avointa” | Kortti oranssi, kysymys ja Kyllä/Ei suoraan kortissa, ei Ei nyt -painiketta | Tämän keskustelun puoli oranssi: ”Pi odottaa · 5 kysymystä tässä” |
| Paneeli näyttää jo kysymykset | Rivi painettuna: ”Sulje ✕” | Kortti väistyy kokonaan | Puoli painettuna |
| Paneelissa on näkymä | Rivi normaali, klikkaus korvaa näkymän | Kortti näkyy | Rivi normaali |
| Ei nyt ilmoitukselle | Ei; vain kysymyskohtainen Ei nyt paneelissa, kaikki sivussa → ”2 sivussa” | ✕ panee ilmoituksen sivuun pilleriksi ”? 4 sivussa”; uusi kysymys tuo kortin takaisin | Ei; kuten Rivi |
| Kun kaikki vastattu | Rivi kutistuu pois | ”✓ Kaikki kysymykset vastattu · Pi jatkaa” 2,4 s, sitten pois | Tämän puoli lähtee; muiden puoli jää Sillä aikaa -riviksi |
| Puhelin | Sama rivi; paneeli peittää keskustelun | Kortti kahdella rivillä tekstiä, napit alla; vie eniten korkeutta | Kaksi lyhyttä puolta |

Kaikissa: lainaus (Vastaa) panee kysymyksen kentän ensimmäiseksi riviksi;
puhelimessa paneeli väistyy kirjoittamisen ajaksi. Lähetetty vastaus on
”Vastasit · Pi kirjaa”, kunnes agentti sulkee kysymyksen (0,9 s; tarkistuksen
kiinteä kello pysäyttää ajastimen, joten kuvissa tila jää ”Pi kirjaa”).
Kyllä/Ei sulkee heti. Puhelimessa paneelin ”Keskustelu”-painike sanoo
”· Pi odottaa”, kun pysäyttävä kysymys tulee näkymän ollessa auki.

Yläpalkki: Avaa näkymä (Muutosloki paneeliin), Worker kysyy, Pi pysähtyy
kysymään, Kaikki vastattu, Alkuun, teemat. Rivin rivit vaihtavat
keskustelua.

## Mitä host tarvitsisi

Kierrosten 2–3 lisäksi: Yhteinen tarvitsee muiden keskustelujen avoimet
kysymykset selaimelle (määrä ja tekstit per keskustelu); Rivi ja Uusin
pärjäävät tämän keskustelun kysymyksillä ja nykyisellä odottaa-listalla.
Uusimman ilmoituksen Ei nyt on selaimen oma, keskustelukohtainen muisti
(sivussa olevien kysymysten tunnisteet); se ei ole kysymyksen Ei nyt eikä
muuta railin paikkaa.
