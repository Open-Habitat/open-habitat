# Avoimet kysymykset 3 · Oikea paneeli

Jatkoa kierroksille `2026-12-16-avoimet-kysymykset-zyfex6` ja `-2-st37w3`.
Jarin palaute kierrokselta 2: Sivupalkki on oikea ajatus, mutta sen paikka on
keskustelun oikealla puolella, samassa paneelissa, johon näkymä, tiedosto,
editori, ohje ja palvelimen selain avautuvat. Tarina, kysymysten tilat,
lainaamalla vastaaminen ja agentin sulkema kysymys ovat kierroksen 2.

Paneeli tuotannossa (`web/src/components/ViewPanel.tsx`, `app/ViewHost.tsx`,
`app/panelMemory.ts`): yksi kohde kerrallaan, oma otsikkorivi (merkki,
nimi, tiedot, Koko ikkunaan, ✕), edellinen kohde rivillä ”Takaisin: …”,
valinta muistetaan keskustelukohtaisesti, ja puhelimessa paneeli peittää
keskustelun, josta ”Keskustelu” palaa. Kaikki kolme suuntaa ottavat tämän
lähtökohdaksi; ne eroavat siinä, **millä oikeudella kysymykset saavat
paneelin**.

- **Välilehti.** Kysymykset ovat paneelin kohde muiden joukossa. Sinä avaat
  ne sirusta tai viestin ”Kysyi 4 asiaa” -rivistä. Kun näkymäkin on auki,
  paneelin yläreunaan tulee välilehdet (Kysymykset 3 · Muutosloki); näkymän
  takana tullut kysymys vain merkitsee välilehden pisteellä, ja Pin
  pysäyttävä kysymys värjää sen oranssiksi. Kysymysten sisällä ”Tämä
  keskustelu / Kaikki”: Kaikki ryhmittelee kaikkien keskustelujen avoimet,
  muun keskustelun kyllä/ei-kysymykseen voi vastata paikalla, muihin
  ”Siirry”.
- **Oletus.** Paneeli avautuu itse kysymyksiin, kun keskustelu on Sinun
  vuorosi ja muuta ei ole valittu. Avattu näkymä syrjäyttää ne, ja ne jäävät
  paneelin Takaisin-riville (”‹ Kysymykset · 4 auki”, uusi kysymys korostaa
  rivin mutta ei vie paneelia). Pin pysäyttävä kysymys ottaa paneelin
  näkymänkin päältä. Kun viimeinen avoin kysymys vastataan tai pannaan
  sivuun, paneeli palaa näkymään tai sulkeutuu; ✕ sulkee kysymykset tästä
  keskustelusta, kunnes tulee uusi. Muiden keskustelujen kysymykset ovat
  alaosan ”Muualla odottaa sinua” -riveinä. Puhelimessa paneeli ei peitä
  keskustelua itsestään: kentän ylle tulee rivi ”3 kysymystä odottaa ·
  Näytä”, ja vain Pin pysäyttävä kysymys avaa arkin.
- **Kaistale.** Kysymykset ovat yhden rivin kaistale paneelin yläreunassa
  (”? 4 odottaa · Kirjoitetaanko ohjeeseen…”) minkä tahansa näkymän
  päällä. Ilman näkymää kaistale on avattu listaksi kapeassa paneelissa;
  näkymän kanssa se on kiinni ja avautuu näkymän päälle pudotuslistaksi.
  Pin pysäyttävän kysymyksen Kyllä/Ei on suoraan kaistaleella, ja kun kaikki
  on sivussa, kaistale sanoo ”2 sivussa · Palauta”. Puhelimessa kaistale
  pysyy keskustelun yläreunassa silloinkin, kun paneelin arkki on sivussa.

Kaikissa: siru yläpalkissa avaa kysymykset; ”Näytä viestissä” vierittää
viestiin, jossa kysyttiin, ja korostaa sen (puhelimessa arkki väistyy);
”Vastaa” lainaa kysymyksen kenttään kuten kierroksessa 2; Kyllä/Ei vain
kyllä/ei-kysymyksille; Ei nyt ja Palauta. Paneelin tila muistetaan
keskustelukohtaisesti: Kevätjulkaisussa avattu näkymä on siellä yhä, kun
palaat Asuntolainan vertailusta.

Kokeile (sama kaikissa): siru, Kyllä ensimmäiseen, Näytä viestissä
julkaisupäivälle, Vastaa ja Lähetä, Avaa näkymä viestistä, Worker kysyy
(näkymä auki), Tarkistus valmistuu, kysymyksiin takaisin, vastaa workerille,
siirry Asuntolainan vertailuun ja vastaa sen kysymykseen, takaisin
Kevätjulkaisuun railista, Pi kysyy nyt, Kyllä, Ei nyt kahdelle (rivi putoaa
Käynnissä-listaan), Palauta, 0 auki, Alkuun (R).

## Mitä host tarvitsisi

Kierroksen 2 lisäksi ei uutta hostin tietoa: kysymykset keskustelukohtaisesti
tunnisteineen ja tiloineen, Ei nyt kysymyskohtaisesti, lainattu vastaus
`reply_to.question`-viitteellä. ”Kaikki”- ja ”Muualla odottaa” -näkymät
tarvitsevat kaikkien keskustelujen avoimet kysymykset selaimelle (nyt rail
saa vain rivien tilat), eli snapshotiin kysymysten määrä ja tekstit per
keskustelu. Paneelin muistiin (`panelMemory`) tulisi uusi valinta
`{kind: "questions"}`; Oletus tarvitsee lisäksi keskustelukohtaisen ”suljettu
tästä” -merkinnän, joka nollautuu uudesta kysymyksestä.
