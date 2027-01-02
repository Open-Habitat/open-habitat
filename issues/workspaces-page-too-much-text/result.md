# Kuinka vähän Työtilat-sivulla voi näkyä ensin?

[Kierros ja sen kutsut](../../design-system/prototypes/rounds/2027-01-02-workspaces-calm-1/NOTES.md). Valitse tilanne, vaihda suuntaa näppäimillä 1–3 ja vertaa **Nykyiseen**.

Akseli on se, mitä näkyy ennen kuin mitään on avattu, ja miten loput avataan.

- **1 Osat** näyttää kolme otsikkoa ja luvut. Painallus avaa osan paikallaan.
- **2 Laatat** näyttää työtilojen nimet. Painallus avaa laatan alle sen odottavat, viimeisimmät ja arkiston. Yksi on auki kerrallaan.
- **3 Rivit** näyttää odottavat ja viisi viimeksi käytettyä työtilaa. Rivi vie perille, nuoli näyttää kysymyksen paikallaan.

Isolla tilillä 900 pikselin ikkunassa ensimmäisellä näytöllä on nyt 28 riviä ja 183 sanaa. Osissa on 4 riviä ja 9 sanaa, Laatoissa 13 ja 34, Riveissä 18 ja 56.

**Valitaanko Laatat?** Vain siinä sivu ei kasva takaisin tulvaksi, ja odottavat on jo nimetty sivupalkissa. Hinta: odottavan otsikko näkyy vasta laatan alta, joten siihen on sivulta kaksi painallusta. Jos yksi painallus on tärkeämpi, valitse Rivit.

Kaikissa rikki oleva keskustelu näkyy nimellään, vaikka muu on kiinni. Avattu pysyy auki seuraavaan kertaan ilman asetusta. Työtilan oma sivu noudattaa samaa suuntaa.

**Muistetaanko avatut selaimessa vai tilillä?** Ehdotus on selain, kuten sivupalkin Hiljaisissa.

Näkymä olettaa hostilta vain sen, mitä se jo antaa. Jos arkisto luetaan sivuittain, suljettujen jaksojen luvut tarvitsevat hostilta summat.

Kierros ei muuta tuotetta.

**Tarkistus:** `build-round.mjs` ja `check-round.mjs` läpi (72 kuvaa). `check-view.mjs` avasi kierroksen Habitatin eristetyssä kehyksessä sen sisältöpolitiikalla, vaaleana ja tummana: jokainen tilanne ja koko kulku leveyksillä 390, 760, 900, 1280 ja 1920 px. Jokaista painiketta painettiin 900 pikselissä kummassakin teemassa ja 390 pikselissä vaaleana. Oikealla ruudunlukijalla, puhelimella tai Safarilla ei kokeiltu. Viimeinen muutos, tyhjän tilan poisto valitsimen alta videon rinnalla, tarkistettiin vain tilanteilla vaaleana ja kululla tummana 900 pikselissä.
