# Avoimet kysymykset 2 · Nauha vai vasen

Jatkoa kierrokselle `2026-12-16-avoimet-kysymykset-zyfex6`: sama tarina, samat
tilat (auki, Ei nyt, vanhentunut, workerin kysymys, Pin elävä kysymys, Palauta)
ja sama rail-sääntö. Muutokset Jarin palautteen mukaan:

- **Elementissä ei vastata**, paitsi pelkkään kyllä/ei-kysymykseen (Kyllä/Ei).
  Muille kysymyksille on lainaustoiminto, sama kuin agentin viestin
  `reply-to-message`-kulmapainike: nuoli-ikoni, ja kenttään tulee sama
  upotettu lainaus (”Vastaat kysymykseen”, kysymys kahdella rivillä, ✕). Kyllä/ei-
  kysymyksessä lainaus on pelkkä ikoni, jos haluaa vastata ”kyllä, mutta…”.
  Vaihtoehdot näkyvät tekstinä (”Vaihtoehdot: Ti 12.1. · To 14.1.”), eivät
  painikkeina.
- **Agentti sulkee kysymyksen.** Lähetetty vastaus näkyy viestissä lainauksen
  kanssa (”Agentin kysymys”). Kysymys siirtyy tilaan *Vastasit · Pi kirjaa*,
  ei enää laske avoimiin eikä pidä riviä Sinun vuorosi -listassa, ja Pin
  seuraava vastaus sulkee sen: transkriptiin tulee rivi ”Pi sulki kysymyksen
  … → To 14.1.” ja lista päivittyy. Päivämäärävastaus jättää budjetin auki
  (osittainen vastaus).
- **Oma siru** laskurilla, hiljainen pilleri kuten kontekstirengas ja mallisiru:
  merkki kertoo tilan (täytetty ? = auki, oranssi ! = Pi odottaa, katkoviiva =
  kaikki sivussa, ääriviiva = 0), luku määrän. Painallus avaa listan tai, jos
  se on jo auki, tuo sen näkyviin ja kohdistaa siihen. Siru-painikkeet
  simulaatiossa näyttävät tilat 1 ja 0; tarina kulkee useasta ”kaikki sivussa”
  -tilaan.

Akseli on **missä lista asuu: kirjoituskentän yllä vai vasemmalla**, ja
vasemmasta kaksi tulkintaa:

- **Nauha.** Kierroksen 1 nauha kentän yllä, siru kentän työkalurivillä
  mallisirun vieressä. Pienennä piilottaa nauhan, siru tuo sen takaisin.
- **Sivupalkki.** Kysymykset keskustelun rivin alla sivupalkissa, sisennettynä
  riviin kuuluvaksi. Siru yläpalkissa kontekstirenkaan ja mallisirun vieressä.
  Lista seuraa riviä: kun rivi putoaa Käynnissä-listaan, kysymykset kulkevat
  mukana.
- **Paneeli.** Keskustelun oma sarake railin ja keskustelun välissä, tilaa
  taustatiedolle ja Käsitellyt-osiolle. Siru yläpalkin alussa, paneelin
  kohdalla, kuin sivupaneelin avain.

Puhelimessa (390 px) Nauha pysyy kentän yllä ja välilehdet vierivät
vaakasuunnassa. Sivupalkki ja Paneeli ovat suljettuina alussa, ja siru avaa ne
keskustelun yläpuolelle; tuotannossa Sivupalkin kysymykset olisivat
keskustelulistan näkymässä, eli eri ruudussa kuin kirjoituskenttä.

Kokeile: siru, Kyllä ensimmäiseen, Vastaa julkaisupäivään ja Lähetä (Pi sulkee
sen, budjetti jää auki), Ei nyt Tilaajat-kysymykselle, Tarkistus valmistuu,
Worker kysyy ja vastaa siihen lainaamalla, Pi kysyy nyt ja Kyllä, Ei nyt
budjetille (rivi putoaa Käynnissä-listaan, siru ”2 sivussa”), Palauta, Siru 1
auki ja 0 auki. Alkuun (R) palauttaa tarinan.

## Mitä host tarvitsisi lisää kierrokseen 1 nähden

Luonnos, ei sopimus. Lainattu vastaus kantaa kysymyksen tunnisteen samalla
tavalla kuin nykyinen `reply_to` kantaa viestin (`reply_to.question = q_7f…`),
jotta host voi näyttää *Vastasit · Pi kirjaa* -tilan ja agentti tietää, mihin
vastattiin. Host ei sulje kysymystä: agentti kutsuu `ask close --answered`.
Kyllä/Ei-painike lähettää vastauksen tavallisena viestinä ja sulkee
kysymyksen heti, kuten kierroksessa 1.
