# Työkortin viimeisin tuloste · kierros 1 · 13.12.2026

Issue `tool-card-elapsed-time`. Suunnat, host-oletukset, suositus, kysymys ja
myöhemmin tarkistettavat päätökset ovat sen `result.md`:n osiossa
"Viimeisin tuloste".

Kysymys: auttaako käynnissä olevan kutsun viimeisin tuloste erottamaan hitaan
kutsun jumissa olevasta ilman, että keskustelu muuttuu levottomaksi?
Akseli: **milloin ja missä tuloste näkyy**.

- **Nykyinen**: tuotanto ja kulunut aika (toinen worker tekee sen nyt; tässä
  se on ToolRow'n valmiissa `durationText`-paikassa). Käynnissä oleva kortti
  aukeaa itsestään, kun työ on näkyvissä, ja sulkeutuu valmiina.
- **1 · Rivi**: kortti pysyy rivinä; himmeä viimeisin rivi alla 1,5 s
  jälkeen, ja työn ollessa piilossa tilarivin alla.
- **2 · Kun kestää**: ei mitään 10 sekuntiin; sitten viimeisin rivi ja
  "N s sitten", tai hiljaisessa ajossa "Ei tulostetta 0:35".
- **3 · Kurkistus**: ei uutta riviä; tilarivin Tuloste-painike (1,5 s
  jälkeen) ja työpöydällä osoitin kortin päällä näyttävät viisi viimeistä riviä.

Sivun säätimet: Tilanne (nopea 1 s, käännös, hiljainen, edistymispalkki,
monta kutsua), Työ (piilossa = oletus / näkyvissä), Aika (Toista alusta,
Tauko, hypyt 1/5/15/45 s ja Loppu) ja Teema. Sivu omistaa yhden kellon ja
lähettää sen molemmille kehyksille (työpöytä 760, puhelin 390), jotka ovat
saman dokumentin `srcdoc`-kehyksiä. Vähennetyllä liikkeellä kello alkaa
pysäytettynä 15 sekunnista. Vuoro, työkalurivi ja komentokortti ovat
tuotannon `AgentTurn`, `ToolRow` ja `BashToolCard`; uudet rivit ja kurkistus
ovat kierroksen omaa CSS:ää. Kaikki sisältö on keksittyä.
