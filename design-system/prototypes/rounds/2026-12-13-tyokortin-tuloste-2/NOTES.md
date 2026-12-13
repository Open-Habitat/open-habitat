# Työn rivi · tulosterivi, kierros 2 · 13.12.2026

Issue `tool-card-elapsed-time`. Suunnat, mitä ne vaativat hostilta,
suositus, kysymys ja myöhemmin tarkistettavat päätökset ovat sen
`result.md`:n osiossa "Tulosterivi, kierros 2".

Riffi kierroksen 1 suunnasta **1 · Rivi** Jarin ehdoilla: rivi on aina
paikallaan, kun agentti työskentelee, siinä näkyy myös ajattelu, ja se on
täsmälleen yhden rivin korkuinen. Akseli: **mitä rivi sanoo ja miten se
vaihtuu tilasta toiseen**.

- **1 · Viimeisin**: tilarivin alla tuorein asia (ajattelun lause, komento tai
  viimeisin tulosterivi), katkaistu lopusta; 5 s hiljaisuuden jälkeen
  oikealla "ei tulostetta 0:35". Lähtee tilarivin mukana.
- **2 · Tilarivi**: ei uutta riviä; tilarivi itse sanoo vaiheen, sen oman
  kellon ja viimeisimmän rivin.
- **3 · Häntä**: tilarivin alla, ankkuroitu uusimpaan päähän; piste sykähtää
  uudesta tulosteesta, ja 3 s hiljaisuuden jälkeen "hiljaa 0:12".
- **4 · Polku**: valmiit kutsut ✓-merkintöinä, sitten nykyinen vaihe; jää
  vuoron jälkeen vaiherivin alle.

Kaikissa uusi vaihe näkyy vasta, kun se on kestänyt 0,8 s, joten nopea kutsu
tai lyhyt ajatus ei välähdä; tilarivin "Ajaa bash" noudattaa samaa viivettä.
Käynnissä oleva kortti pysyy suljettuna yhtenä rivinä kellon kanssa.

Sivun säätimet: Tilanne (ajattelu ja käännös, hiljainen, nopea kutsu,
edistymispalkki, monta kutsua; jokainen päättyy vastaukseen), Työ (piilossa =
oletus / näkyvissä), Aika (Toista alusta, Tauko, hypyt 2/8/20/45 s ja Vuoron
loppu) ja Teema. Sivu omistaa yhden kellon ja lähettää sen molemmille
kehyksille (työpöytä 760, puhelin 390). Vähennetyllä liikkeellä kello alkaa
pysäytettynä 20 sekunnista. Vuoro, työkalurivi, ajattelurivi ja komentokortti
ovat tuotannon `AgentTurn`, `ToolRow`, `ThinkingRow` ja `BashToolCard`.
Kaikki sisältö on keksittyä.
