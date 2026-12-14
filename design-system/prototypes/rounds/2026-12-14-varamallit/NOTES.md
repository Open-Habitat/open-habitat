# Varamallit ennen aloitusta

Akseli: missä sama lähde–kohde-pari määritellään ja kuinka laajalle lupa periytyy? Valitse suunta 1–3 tai nuolilla. Suunnan vaihto ja Nollaa tyhjentävät kokeilun. Mikään ei tallennu eikä lähde verkkoon.

1. **Tili** — Asetukset → Tekoäly → Varamallit. Kaikki parit näkyvät kerralla, yksi lupa riittää yli työtilarajojen. Myös arkaluonteinen työtila perii sen.
2. **Mallipari** — avaa työtilan mallivalinnasta lähdemalli. Sen rinnalle valittu varamalli seuraa juuri sitä mallia työtilassa myös erikseen valittaessa. Työtilat pysyvät erillään, mutta sama pari on valittava uudestaan toisessa työtilassa.
3. **Aloitus** — valitse varamalli keskustelun, tavoitteen tai ajastuksen yhteydessä. Tallenna valinta työtilaan tai rajaa se tähän aloitukseen. Paikallinen kielto voittaa työtilan luvan, poikkeuksen poisto palauttaa perinnän. Poikkeusten löytäminen jälkikäteen vaatii käynnin eri paikoissa.

Kokeile Astralle Sonnetia ja Solille Opusta. Etusivun tavoite määrää Solin; keskustelu ja ajastus perivät Astran. Kokeile ajastusta ilman ennakkolupaa ja sen kanssa. Muuta paria, poista vaihto, kokeile Kimiä tai katkaise myös varamallin saatavuus. Kiintiötä jäljellä palauttaa normaalitilanteen. Mallivalitsin simuloi myös työtilan oletuksen poistamista kaikista perivistä aloituksista.

## Nykyinen tuote

- `web/src/components/Account.tsx`, `DefaultModelRow.tsx`, `web/src/app/PiModelSelector.tsx`: Tekoäly-asetusten oletus on Pi:n oma, ei erillinen Habitatin mallirekisteri. Keskustelulla voi olla oma valinta.
- `web/src/app/App.tsx`, `internal/daemon/conversation_linux.go`, `pi_models_linux.go` (`resolveConversationModel`): oma valinta tai etusivun `goal_model`, sitten työtilan oletus, muuten Pi. Oma virheellinen valinta hylätään. Jos tavoitteen malli ei ole saatavilla, palataan oletukseen ilmoituksella, myös puuttuvan työtilamallin ohi Pi:hin. Muutoin puuttuva työtilamalli estää aloituksen. Luettelon lukuvirhe ei ole kiintiötieto.
- `web/src/app/ScheduleModelSetting.tsx`, `internal/daemon/schedule_model_linux.go`: ajastuksen oma pari, työtilan oletus tai natiivi taustamalli. Saatavuus ja taustakelpoisuus tarkistetaan erikseen. `runtime/core/providerregistry/routes.json` erottaa tilauksen, tilausavaimen, käyttöveloituksen ja vain keskusteluihin kelpaavan yhteyden.
- `internal/daemon/agent_workspaces_linux.go` ja `host-context.md`: `model_fallback` välittää kohdetyötilan oletuksen Taskfleetille, kun profiili ei määrää mallia. Se ei vaihda palvelua kiintiön loppuessa.

## Ehdotus ja rajat

Oletusvalinnan jälkeen haetaan enintään yksi täsmällinen pari palvelun ja mallin perusteella. Esimerkin lähteet ovat ChatGPT-tilauksella, Claude-tilaus ja Anthropic API ovat eri lupia samallekin mallille. Muokkaus vaatii uuden hyväksynnän, ajastukset erillisen rastin. Käynnistymätön ajokerta jää väliin. Ei ketjua, lähetetyn viestin uusintaa eikä varmistamatonta vaihtoa. Kokeilu olettaa synteettiset yhteydet, tuetun ajattelutason ja tuoreen tiedon kiintiöstä ennen ensimmäistä lähetystä; se ei väitä nykyisen hostin saavan tätä tietoa. Etusivulta itse avattu keskustelu tulkitaan vuorovaikutteiseksi.

Päätettävä: mistä saadaan varma ennakkotieto ja milloin se vanhenee? Onko tavoitteen mallivalinta sitova myös kiintiötilanteessa? Edellyttääkö maksullinen ajastus aina ajastuskohtaista lupaa tai kulurajaa? Koskeeko keskustelurajaus kaikkia etusivun toimintoja? Luettelosta puuttuvan tavoitemallin nykyinen oletukseen paluu on erillinen päätös.
