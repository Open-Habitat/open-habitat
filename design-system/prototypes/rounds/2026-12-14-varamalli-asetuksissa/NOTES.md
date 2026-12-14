# Mistä valitsen varamallin omissa asetuksissani?

**Suositus: Rivi.** Oletusmalli ja Varamalli näkyvät peräkkäin myös suljettuina. Molemmat avautuvat samalla tavalla, ja puhelimessakin Agentin työ mahtuu heti niiden alle.

| Suunta | Missä valinta tehdään | Hinta |
| --- | --- | --- |
| 1 Rivi | Omasta kentästä Oletusmallin alta. | Vaihtoehdot näkee vasta avaamalla kentän. |
| 2 Lista | Suoraan näkyvistä vaihtoehdoista yhdellä painalluksella. | Lista pitenee tilausten mukana, eikä valintaa vahvisteta erikseen. |
| 3 Pari | Samassa valitsimessa kuin oletusmalli. Varamallin nimi avaa sen suoraan oikeasta kohdasta. | Toinen valinta on helpompi ohittaa, ja välilehden vaihto hylkää vahvistamattoman valinnan. |

Vertailukohta on synteettisessä labissa työpöydällä ja puhelimella avattu `/settings/ai`. `web/src/components/Account.tsx` näyttää Pi:n oletuksen (`default_provider`, `default_model`, `default_thinking`) ennen Agentin työtä ja tilauksia. `App.tsx` kytkee siihen `PiModelSelector`-valitsimen. Kierros käyttää samoja `DefaultModelRow`-, `ModelField`- ja `ModelListPicker`-komponentteja, asetusten tyylejä, henkilökohtaisten osioiden nimiä ja kuvakkeita. Sovelluksen sivupalkki on rajattu pois. Asetusnavigaatio ja tilausten tiedot ovat taustaa, eivät linkkejä muihin näkymiin.

Labin tyhjän oletuksen sijaan alussa on Claude-tilauksen Sonnet 5 ja kaksi ChatGPT-tilauksen vaihtoehtoa. Maksullisia API-avaimia ei käytetä. Valitse Sonnetille Astra, vaihda oletukseksi Luna ja valitse sille Sonnet. Kun palaat Sonnetiin, sen varamalli on yhä Astra. Poista valinta kohdasta Ei varamallia. Valinnat säilyvät vain suunnan sisällä; suunta vaihtuu painikkeilla, näppäimillä 1–3 tai nuolilla. R aloittaa alusta. Prototyyppi ei tallenna asetuksia eikä lähetä keskusteluja.

Aja hakemistossa `design-system/prototypes`:

```sh
node build-round.mjs rounds/2026-12-14-varamalli-asetuksissa
node check-round.mjs rounds/2026-12-14-varamalli-asetuksissa
```
