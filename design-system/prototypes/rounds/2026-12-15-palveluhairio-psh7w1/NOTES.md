# Palveluhäiriö kohdassaan · kierros 1

Akseli: kuinka paljon häiriöilmoitus vie tilaa ja mihin se asettuu, kun
paikka on aina se kohta, jossa toiminto pysähtyi (ideation suunta 1, ei
yhteistä tilakeskusta). Sisältö, tilat ja siirtymät ovat samat kaikissa
suunnissa. Valitse suunta 1–3 tai nuolilla; ylärivin lause kertoo, miten
oletusnäkymä eroaa.

1. **Rivi** — jokainen häiriö on yksi rivi kohteessa itsessään: merkki,
   lause, hiljainen toiminto. Lisätiedot avautuvat rivin nuolesta.
2. **Kortti** — jokainen häiriö on tuotannon `WarningBannerView`-huomautus
   kohteen alla: otsikko (mikä pysähtyi), teksti (mitä Habitat tekee tai mitä
   sinä voit) ja toiminto vieressä.
3. **Kiire** — Habitatin itse hoitama (mallin uusinta, synkronointi) on rivi
   kohteessa. Sinulta toimia vaativa (kirjautuminen, epävarma kirjoitus,
   loppuneet uusinnat) nousee kortiksi kirjoituskentän yläpuolelle, ja
   kohteeseen jää rivi ilman toimintoa.

Habitatin oman yhteyden katko on kaikissa sama: nykyinen sivun yläreunan
banneri tuotannon tekstein, 2,5 s viiveellä ja 2 s pidolla.

## Tarina

Keskustelussa Outlook-lähetys jäi vahvistamatta, seuraava vuoro odottaa
OpenAI:n rajoitusta, ja sivupaneelin Google Drive ei vastaa. Simuloi-valikko:

- **Yhteys Habitatiin:** Katkaise / Palauta. Katkon aikana kaikki
  ilmoitukset näyttävät viimeksi tiedetyn tilan kellonaikoineen, eikä
  pyörivää merkkiä näytetä, koska uusintaa ei nähdä. Katkon aikana tulleet
  tapahtumat jäävät jonoon ja näkyvät vasta yhteyden palattua: palautunut
  yhteys ei yksin kuittaa mitään.
- **Malli:** rajoitus ja automaattinen uusinta (yritys n/3) → Uusinta
  onnistuu (ilmoitus poistuu hiljaa, vastaus tulee) tai Uusinnat loppuvat
  (Lähetä uudelleen). Kirjautuminen vanhenee on eri tila: odottaminen ei
  auta, Kirjaudu uudelleen, viesti lähtee sen jälkeen itsestään.
- **Microsoft:** tarkistuksen löydös (lähti / ei lähtenyt). Ilmoitus ei
  koskaan tarjoa Yritä uudelleen -painiketta. Pyydä tarkistamaan lähettää
  agentille tavallisen viestin, joka lukee Lähetetyt; vasta luettu tulos
  muuttaa ilmoituksen vahvistetuksi. Microsoft 365 -tilin rivi pysyy
  ennallaan, koska yksi vastaamatta jäänyt kutsu ei kerro koko yhteydestä.
- **Google Drive:** Ei vastaa / Vastaa taas. Palautuminen päivittää vain
  synkronointiajan; erillistä "jatkuu"-viestiä ei näytetä.

Kirjoituskenttään voi lähettää; viesti odottaa jonossa, kun malli tai yhteys
ei ole käytettävissä. Ruudunlukijalle siirtymä ilmoitetaan kerran.

## Mitä kierros olettaa hostista

Ei uutta host-käyttäytymistä. Oletetut lähteet: `pi.retry`-yritystieto
(nykyinen adapteri välittää sen), luokiteltu rajoitus erotettuna
kirjautumisen vanhenemisesta (ideationin mukaan ei vielä todennettu
tuotannossa), Microsoft-reitittimen nykyinen "tulos tuntematon, ei
toistettu" -virhe ja synkronoinnin `remote_unreachable`-tila. Tarkistus on
agentin tavallinen lukukutsu, ei hostin uusi readback. Sivupaneeli
"Yhteydet" edustaa asetusten integraatiosivua, jotta molemmat näkyvät
yhtä aikaa; puhelimella ylärivin Keskustelu/Yhteydet vaihtaa niiden välillä.

## Kysymykset

- Riittääkö rivin tiheys sinulta toimia vaativaan tilanteeseen, vai pitääkö
  se nostaa kortiksi (suunta 3)?
- Kun kentän yläpuolella on kaksi korttia yhtä aikaa (kirjautuminen ja
  tarkistus), onko se vielä selkeä?
- Pitääkö vahvistetun tuloksen jäädä näkyviin historiaan ilmoituksena vai
  riittääkö työkalurivin tila (Lähti / Ei lähtenyt)?
