# Agentti antaa tekstin kopioitavaksi, kierros 1 · 12.12.2026

Kierros: `design-system/prototypes/rounds/2026-12-12-kopioitava-teksti-1/`.
Rakennus repojuuresta:

```sh
node design-system/prototypes/build-round.mjs rounds/2026-12-12-kopioitava-teksti-1
```

Tulos on `design-system/prototypes/dist/2026-12-12-kopioitava-teksti-1/offline.html`:
yksi itsenäinen tiedosto, ei navigointia eikä verkkoa. Työpöytä- ja
puhelinikkuna ovat saman dokumentin `srcdoc`-kehyksiä. `check-round.mjs` meni
läpi (neljä suuntaa, vaalea ja tumma, 1440 ja 390 px, 48 kuvaa, ei
konsolivirheitä eikä vaakavieritystä). Kuvat: `/var/tmp/agent-keep/proto-copy-to-clipboard/checks/`
(ei versionhallinnassa).

Valitsimessa ovat **1 Kortti**, **2 Lohkot**, **3 Tarjous** ja **4 Ohimenevä**.
Ylhäällä on rivi siitä, mitä suunta päättää, yhden painalluksen rivi,
agentin komennon luonnos ja suositus. Säätimet: **Tapaus** (lyhyt komento,
pitkä JSON-manifesti 45 riviä, salaisuus eli komento, jossa on
rajapinta-avaimen paikkamerkki), **Tila** (Heti / Avattu uudelleen) ja
**Teema** (Päivä / Yö). Jokainen suunta näkyy työpöydällä (760 px) ja
puhelimessa (390 px).

## Nykytila (luettu koodista)

- Ilmoitus (`agent notice`, `AgentNoticeCard`): pelkkää tekstiä, ei kopiointia;
  voi kantaa `view`- tai `file_offer`-tarjouksen. Historiaan sen tallennus on
  merkitty (`persisted | not_persisted | unknown`).
- Tarjouskortti (`OfferCard`, `agent file offer`, `agent view`): koko kortti
  avaa kohteen paneeliin; kuvakkeet ovat Julkinen, Avaa välilehdelle, Lataa.
  Ei kopiointia sisällölle; `CopyButton` kopioi vain julkisen linkin.
- Koodilohko vastauksessa (`MarkdownRenderer` → `OutputBox`): kopiointikuvake
  ja yli 10 rivin lohkon kutistus; vain fence-lohko, ei inline-koodia.

## Akseli ja suunnat

Akseli: **missä teksti asuu, kun se odottaa kopiointia.** Sisältö on kaikissa
sama kolmessa tapauksessa.

- **1 · Kortti**: agentti ajaa `agent copy offer --current --title … --file
  deploy.json` (tai `--text '…'`). Keskusteluun tulee ilmoituksen näköinen
  kortti: otsikko, esikatselu (pitkällä tekstillä kuusi riviä + Näytä kaikki
  45 riviä), iso Kopioi-painike kortin kulmassa ja rivi "Tallennettu
  keskusteluun". Salaisuustapauksessa paikkamerkki `{{token}}` näkyy
  kellertävänä sirunä ja kortti sanoo, että avain täytetään itse. Teksti on
  historiassa, joten salaisuutta siihen ei kirjoiteta.
- **2 · Lohkot**: uutta komentoa ei ole. Agentti kirjoittaa vastaukseen lohkon;
  jokaisessa lohkossa on Kopioi-kuvake (tuotannon `OutputBox`) ja nyt myös
  inline-koodin napautus kopioi (siru, jonka kuvake muuttuu ✓:ksi). Pitkä
  lohko kutistuu kymmeneen riviin kuten tuotannossa. Salaisuudelle lohkossa on
  `<API_KEY>`, ja rivi kertoo, ettei salaisuutta kirjoiteta vastaukseen.
- **3 · Tarjous**: teksti on tiedosto (`agent file offer deploy.json`).
  Tarjouskortti saa Kopioi sisältö -kuvakkeen Lataa-kuvakkeen viereen, ja
  paneelin yläpalkissa on Kopioi sisältö -painike. Teksti on levyllä, ei
  keskusteluhistoriassa; salaisuutta ei voi täyttää, vain paikkamerkin.
- **4 · Ohimenevä**: `agent copy offer --ephemeral --template-file curl.txt
  --secret token=@-`. Kortti on lukon merkitty, teksti on vain hostin
  muistissa 10 minuuttia, historiaan jää kortti ilman tekstiä. Salaisuus
  näkyy pisteinä ja täytetään paikkamerkin tilalle vasta Kopioi-painalluksella.
  Poista nyt tyhjentää muistin. Kun keskustelu avataan uudelleen tai aika
  loppuu, kortti sanoo "Vanhentunut · tekstiä ei enää ole" (Tila: Avattu
  uudelleen).

## Mitä jää yhden painalluksen päähän

Kaikissa yksi painallus: 1 kortin Kopioi, 2 lohkon kuvake tai chip, 3 kortin
kuvake (paneelissa nimetty painike), 4 kortin Kopioi. Pitkän tekstin koko
sisältö kopioituu aina, ei vain esikatselu.

## Suositus

**1 Kortti perustaksi, ja 2:n kopiointi mukaan sellaisenaan.** Tyhjää
kopiointia ei kannata rakentaa viestin tekstistä erikseen: 2 on halpa (lohko
on jo olemassa, uutta vain inline-koodin napautus) ja kattaa lyhyen komennon.
Kun agentti haluaa *antaa* tekstin, jota henkilö varmasti tarvitsee (manifesti,
config), 1 on oikea: se on näkyvä, otsikoitu ja pysyy keskustelussa
(Kopioi-painike on kortin ensimmäinen asia). 4:n idea lisätään 1:lle
valinnaisena `--ephemeral`-lippuna, kun salaisuuksia todella tarvitaan:
se ratkaisee juuri sen, mihin muut eivät pysty (arvo ei historiassa, ei
levyllä). 3 jää pois: tiedosto on raskas kierros yhdelle rivillekään, ja
Kopioi sisältö -kuvake kuuluu tarjouskortille vain, jos tekstitiedosto muuten
tarjotaan.

Hinta: 1 lisää uuden kortin ja CLI-komennon (`agent copy offer`) sekä
sopimuksen kortin kentille; 4 vaatii hostin muistissa pidettävän
ohimenevän varaston ja salaisuuden syötön stdinistä, ja se on
turvallisuus-/valtakysymys (daemon pitää salaisuutta), joten sen toteutus
vaatii oman päätöksensä ennen koodia.

## Agentin CLI (luonnos)

```
open-habitat agent copy offer --current --title "Käyttöönoton manifesti" --file deploy.json
open-habitat agent copy offer --current --title "Komento" --text 'git pull --rebase'
open-habitat agent copy offer --current --ephemeral --title "Yhteyskomento" \
  --template-file curl.txt --secret token=@-
```

Samat tavat kuin `agent file offer`: `--idempotency-key UUID`, `--dry-run`,
`--output FILE.jsonl`, JSON-vastaus (`copy_id`). Teksti rajataan (ehdotus
256 kt). `--secret` arvo luetaan stdinistä, ei argv:stä eikä lokista; ilman
`--ephemeral` `--secret` hylätään, koska arvo päätyisi historiaan.

## Mitä näkymä olettaa hostilta

Ei mitään; kaikki on keksittyä. Ainoa tuotannosta poikkeava käytös on, että
Kopioi ei kirjoita leikepöydälle (hiekkalaatikko), vaan näyttää vain tuloksen.
Suunta 4:n "Avattu uudelleen" -tila olettaa, että host muistaa
vanhentuneen kortin metatiedon (otsikko) mutta ei tekstiä.

## Päätökset myöhempää tarkistusta varten

1. **Kehykset.** Mikä: työpöytä ja puhelin saman dokumentin `srcdoc`-kehyksinä
   ilman kuorta (ei rail, yläpalkki tai kirjoituskenttä). Vaihtoehto: koko
   sovelluskuori. Miksi: kierros koskee yhtä keskustelun palaa, ja kuori
   veisi huomion; viesti, tulostelaatikko ja tarjouskortti ovat silti
   tuotannon.
2. **"Salaisuus" = paikkamerkki.** Mikä: salaisuustapaus on komento,
   jossa on `{{token}}`/`<API_KEY>`. Vaihtoehto: oikea arvo näytettynä. Miksi:
   arvo ei saa olla historiassa, joten kaikki suunnat näyttävät joko
   paikkamerkin (1–3) tai täytön vasta kopioitaessa (4).
3. **Suunta 4:n elinikä 10 min ja Poista nyt.** Mikä: keksitty luku. Vaihtoehto:
   kertakäyttöinen kopio tai istunnon pituinen. Miksi: kopioitu teksti tarvitaan
   usein toistamiseen (virheen jälkeen), mutta pitkä elinikä kasvattaa
   salaisuuden muistissa oloa.
4. **Inline-koodin napautus kopioi (suunta 2).** Mikä: koko siru on
   painike. Vaihtoehto: kopiointikuvake vain pitkästä painalluksesta tai
   vain lohkoissa. Miksi: puhelimessa kopiointi vaatii muuten valintaa, mutta
   siru voi olla tarkoitettu myös vain luettavaksi; kuvake sirussa kertoo,
   että se on painike.
5. **Suunta 3:n tarjouskortti avaa paneelin työpöydällä valmiiksi pitkällä
   tekstillä.** Mikä: esikatselu näkyy heti. Vaihtoehto: kortti kiinni, kunnes
   se painetaan. Miksi: paneelin Kopioi sisältö -painike nähdään ilman lisäpainallusta.

## Kysymykset

1. Kelpaako suositus: kortti (1) perustaksi, lohkokopiointi (2) mukaan, ja
   `--ephemeral` salaisuuksille myöhemmin?
2. Saako daemon pitää salaisuuden muistissa kymmenen minuuttia (suunta 4)?
   Se on turvallisuus- ja valtapäätös, jota ei tehdä ilman sinua.
3. Pitääkö kortin teksti olla keskusteluhistoriassa (1) vai riittääkö, että
   historiassa on vain otsikko ja teksti haetaan hostilta?
4. Kopioidaanko inline-koodi napautuksella kaikissa vastauksissa (2), vai
   vain kun agentti merkitsee sen kopioitavaksi?

## Evidenssi

Tarkistuskuvat: `/var/tmp/agent-keep/proto-copy-to-clipboard/checks/`
(`<suunta>-<teema>-<leveys>-after-<n>.png`).

## Seuraava kierros

Valitun suunnan jälkeen: korttikomponentin ja `agent copy offer` -sopimuksen
speksi (`contracts/v1`), ja tarvittaessa ohimenevän varaston ADR.
