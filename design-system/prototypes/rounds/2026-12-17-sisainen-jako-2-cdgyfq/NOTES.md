# Jakaminen palvelimen sisällä, kierros 2: Taso oikeissa korteissa

Kierros 1 (`2026-12-17-sisainen-jako-7ma4hd`) piirsi kortit itse, eikä sitä
voinut arvioida oikeaa käyttöliittymää vasten. Jari valitsi suunnan Taso;
tämä kierros riffaa sitä tuotannon komponenttien päällä. Malli ja päätökset
ovat `issues/share-within-server/design.md`:ssä.

**Tuotantoa:** AppShell ja WorkspaceRail paikkoineen (Tuotokset ja sen laskuri),
AgentHeader, ConversationTimeline, Composer, OfferCard tuotannon faktoineen,
merkkeineen ja kuvakeriveineen (OfferActions), ViewSplit ja ViewHeader,
Tuotokset-sivun PlaceHeader, Segmented ja SharesPagen `sh-*`-rakenne,
Kutsu-ikkunan `ah-dialog` ja `ah-mp-list` PersonAvatareineen, Button,
Checkbox ja TextArea. **Kierroksen omaa:** tasovalinta ja mitä se avaa,
vastaanottajan vastaus, keskustelun ilmoitusrivi (ConversationLinen markup
omalla tekstillä) ja näkymän sisältö kehyksessä.

Yläpalkin vaiheet: 1 Aino jakaa, 2 Matti avaa (Tuotokset › Jaettu sinulle,
avattu näkymä ja vastaus), 3 Aino seuraa (kuka näkee, vastaukset,
poisto, Vie agentille). Osoitin kortilla näyttää kortin kuvakerivin kuten
osoittimen alla; puhelimessa rivi näkyy aina.

| Riffi | Missä taso on | Ihmisten valinta | Kuka näkee ja vastaukset | Vastaanottaja vastaa |
| --- | --- | --- | --- | --- |
| 1 Valikko | Maapallon paikalla kortin kuvakkeissa ja otsakkeessa; tietorivillä vain merkki | Kutsu-lista, Lisää yksi kerrallaan | Samassa valikossa tason alla | Otsakkeen Vastaa-valikko |
| 2 Rivillä | Sanoina kortin tietorivillä (Vain sinä ▾ / Matti, Sanna ▾) kuten julkaisun päiväys | Rastit ja "Jaa 3 henkilölle" | Kortin tilarivi koko ajan, poisto valikosta | Hyväksyn / Pyydän muutoksia otsakkeessa |
| 3 Otsake | Kortilla merkki; jako avataan paneeliin | Jakolevyn sisäinen lista | Jakolevy otsakkeen alla | Palkki paneelin alareunassa |

Julkinen linkki on kaikissa estetty syyn kanssa, koska kierros olettaa
palvelimen, jolla julkiset linkit ovat pois.
