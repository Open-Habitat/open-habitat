# Kierros 2: vain ne mallit, joita käyttää

Kierros odottaa valintaa. Lähde on `design-system/prototypes/rounds/2026-12-25-mallin-pikavalinta-2`, ja sen `NOTES.md` kertoo perusmallien säännön, luvut ja sen, mitä Pi:ssä on valmiina. Kierroksen 1 taulukko on hylätty.

**Akseli:** miten malli tulee lyhyelle listalle ja miten se lähtee siltä.

1. **Valmis:** kunkin palvelun perusmallit ovat valmiina ja vaihtuvat uusiin versioihin. Kaikki mallit -kohdassa mallin saa listalle tai pois yhdellä painalluksella.
2. **Oma:** lista rastitaan asetuksissa. Uudesta versiosta kysytään.
3. **Oppiva:** käytetyt mallin ja tason parit nousevat listalle, ja kuukauden käyttämättä ollut lähtee. Kiinnitetty pysyy.

Arjen vaihto on joka suunnassa kaksi painallusta ilman vieritystä, nyt neljä ja vieritys. Listan ulkopuolinen malli vie kolme.

**Suositus:** Valmis lista. Se toimii säätämättä, pysyy ajan tasalla ja mahtuu Pi:n omaan `enabledModels`-asetukseen, joten selain ja pääte näyttävät saman listan. Oppiva lista ei mahdu siihen.

**Näkymä olettaa hostilta:** listan lukemisen ja kirjoittamisen Pi:n asetuksiin, perusmallien säännön daemonissa ja ajastukselle oman tason. Keskustelu on aina käynnistettävä nimetyllä mallilla, koska Pi aloittaa muuten listan ensimmäisellä, jos oletusmalli ei ole listalla.

## Päätettävä

1. Mikä suunta? Suositus: Valmis.
2. Ovatko perusmallit oikeat: Claudelta Opus, Sonnet ja Haiku, ChatGPT:ltä Astra, Sol ja Luna, muilta Pi:n oletusmalli? Suositus: kyllä.
3. Vaihtuuko uusi versio listalla itsestään vanhan tilalle? Suositus: kyllä; ajastukset ja oletukset pysyvät valitussa versiossa.
4. Saako ajastus oman tason? Suositus: kyllä.
