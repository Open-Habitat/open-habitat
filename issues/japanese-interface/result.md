# Japaninkielinen käyttöliittymä

**Asetukset › Ulkoasu › Kieli** tarjoaa **日本語**-valinnan (Beta). Se kelpaa
omaksi valinnaksi ja palvelimen oletukseksi (`ja`), ja Järjestelmä-valinta antaa
sen selaimelle, jonka ensimmäinen kieli on japani. Koneisto on sama kuin
kiinoissa; uutta mekanismia ei tullut.

## Mitä tuli

- **Sanasto ensin**: `web/src/text/locales/ja/GLOSSARY.md`. Tuotteen sanat
  verrattiin VS Coden, GitLabin ja Claude Coden japaninkielisiin teksteihin
  (esiintymät laskettu). Poikkeamille on kirjattu syy. Lauseet ovat
  です・ます-muodossa, painikkeet lyhyitä nimisanoja; merkkileveydet ja
  välimerkit on säännöissä.
- **Kaikki luettelot**: 10 907 viestiä, ei puuttuvia eikä vanhentuneita. Kahdeksan
  tekijää (Claude Opus) kirjoitti ne amerikanenglannista suomi rinnalla,
  kiinoihin katsomatta. Asetusten nimet, sivupalkki, tilat ja viestikenttä
  kirjoitettiin ensin, jotta muut tekstit viittaavat niihin oikeilla nimillä.
  Mukana ovat työn aikana mainiin tulleet selvennyspyyntöjen ja sivuston
  sääntöjen tekstit.
- **Ulkoasu** `:lang(ja)`: japanilainen fonttipino (Hiragino, Noto Sans JP, Yu
  Gothic UI, Meiryo), joten Han-merkit saavat japanilaisen muodon; rivitys
  `strict`, otsikot, painikkeet ja nimikkeet katkeavat sanojen välistä
  (`word-break: auto-phrase`).
- **Syöttö**: jaetun tuotoksen henkilöhaussa muunnoksen vahvistava Enter valitsi
  korostetun henkilön ja Esc sulki haun; korjattu. Seitsemän muuta kenttää
  tunnisti vain osan syöttömenetelmän näppäimistä (Safarin `keyCode 229`
  puuttui); kaikki käyttävät nyt `isImeKey`iä.
- Sanelu vihjaa japania ja aloitusmuistio ehdottaa vastauskieleksi japania.
- Tarkastussivu, `TRANSLATING.md` ja GitHubin lomake tuntevat japanin.

## Tarkistukset

- **Takaisinkäännös**: GPT-6 Astra käänsi 723 poistoihin, jakamiseen, lupiin,
  lähettämiseen ja maksuihin liittyvää viestiä englanniksi näkemättä lähdettä ja
  vertasi sitten. 26 löydöksestä 23 johti korjaukseen. Tärkein: 自分 viittaa lauseen
  tekijään, joten ”agentti toimii *omien* viestiensä perusteella” luki
  lupatekstissä. Sääntö on sanastossa. Kaksi löydöstä koski englannin
  vanhaa sivunnimeä, ja yksi lause sanoi jo oikean asian. Tämän jälkeen mainista tulleet 45 viestiä eivät ole
  käyneet takaisinkäännöstä.
- **Luettavuus**: Claude Fable luki 48 moduulia (noin 2 600 viestiä) ja ehdotti noin 90
  korjausta; useimmat tehtiin. Selitystila ja integraatiot jäivät sen
  ulkopuolelle.
- **Näkymät**: noin 190 selaintestitiedoston tilat ja jokainen Asetusten ja palvelimen
  ylläpidon osio kuvattiin japaniksi leveyksillä 1440 ja 390, noin 6 500 kuvaa.
  Koneellinen asettelutarkistus luki ne kaikki. **Silmin katsoin noin 280
  puhelinkuvaa ja 50 työpöytäkuvaa**, jotka valittiin niin, että yhdessä ne
  näyttävät mahdollisimman suuren osan eri teksteistä. Tummasta ja
  suurikontrastisesta teemasta katsoin yhden arkin. Fontti oli Noto Sans CJK JP
  (tagi Sans2.004, tarkistettu tiivisteisiin). Kuva-arkit ja skriptit:
  `/var/tmp/agent-keep/japanese-visual-review/`.
- Testit: webin nopeat testit, tuotantobuild ja generoitujen tiedostojen tarkistus läpi.
  Go: kielivalinnan testit daemonissa, gatewayssa ja hostissa läpi (rajattu
  ajo, ei kokonaisia paketteja). Selain: `ui-language`, `composer-ime` (uusi
  japanilainen muunnos: välilyönti muuntaa, Enter vahvistaa eikä lähetä),
  `view-shares`, `switcher-search`, `settings-search`, `integrations-apple` ja
  `lab-workspace-page`, 53 testiä läpi. Kuvausajossa osa testeistä kaatui, koska
  kuvaus vaihtaa kieltä ja leveyttä kesken testin; niiden loppupään tilat jäivät
  kuvaamatta.

### Kuvista löytyneet ja korjatut

- Sivupalkin viisi laattaa eivät mahtuneet: viimeinen jäi palkin ulkopuolelle.
  Paikat ovat nyt 予定, 接続先 ja 自分の/ブラウザ.
- Työtilan laatoissa アイコン ylitti reunan ja äänen nimi katkesi.
- Valintaruudun nimi ja selite kirjoittuivat yhteen (*カレンダー予定の…*). Selite on
  nyt omalla rivillään **kaikilla kielillä**, kuten valintanapeissa.
- Ylimääräinen väli 。-merkin jälkeen kolmessa kohdassa, jotka jäivät
  kiinankierrokselta: korjaus koskee myös kiinaa.
- Avaava sulje rivin lopussa, sanan sisältä katkennut キャンセル, tulevan vaiheen
  nimi 次.

### Avoimet havainnot, eivät tästä muutoksesta

- `incredibly-lean-school`: oman koneen lisäyksen viimeinen vaihe on puhelimessa
  ikkunaansa leveämpi kaikilla kielillä.
- `unusually-sick-thought`: jakamisen henkilöhaku ei löydä etunimeä nimestä, joka on
  kirjoitettu ilman väliä.
- Ajoituksen mallikieltäytyminen on merkin levyinen kaikilla kielillä
  (`schedule-model-refusal-one-character-wide`).
- Palvelimen suomeksi tai englanniksi lähettämät tekstit näkyvät japanin seassa,
  samoin rajauksin kuin kiinoissa.
- Englannin *Integrations page* tarkoittaa sivua *Data for agents*; japani käyttää
  sivun nykyistä nimeä.

## Rajat

Kukaan japania äidinkielenään puhuva ei ole lukenut tekstejä. Hiraginoa, Yu
Gothicia ja Meiryota, oikeaa japanilaista syöttömenetelmää, Safaria, sanelua ja oikeaa
puhelinta ei kokeiltu. `auto-phrase` toimii Chromiumissa; muualla rivitys on
tavallinen japanilainen.

## Decisions for later review

- **Sanat, joista äidinkielisen mielipide on arvokkain**: 休止中 (Quiet; 待機中
  olisi lukenut odotukseksi), 途中で指示 / 完了後に送信 (steer / follow-up), 成果物
  (outputs), 要約 (recap), サインイン eikä ログイン.
- **ブラウザ ja フォルダ ilman pitkää vokaalia**, muut -er-sanat sen kanssa
  (サーバー, エディター). Vaihtoehto oli Microsoftin ブラウザー / フォルダー.
- **予定 sivupalkissa, スケジュール sivulla.** Pitkä sana ei mahdu laattaan
  katkeamatta; vaihtoehto oli katkaista sana keskeltä tai näyttää vain kuvakkeet.
- **Fonttijärjestys**: Noto Sans JP ennen Yu Gothic UI:ta, koska se on uusissa
  Windowseissa ja sillä on oikeat painot.
- **README ja CONTRIBUTING eivät vielä pyydä japanilaisia lukijoita**, koska issue
  jättää ilmoittamisen kiinojen ensimmäisen palautteen jälkeen. Lomake ja
  tarkastussivu ovat valmiina.
- **Valintaruudun selite omalle riville** muuttaa myös suomea ja englantia. Vaihtoehto
  oli kielikohtainen poikkeus.

## Natiivitarkastus

`node web/scripts/native-review.mjs --out HAKEMISTO ja` tekee sivun, ja
julkaisun jälkeen se on osoitteessa `https://open-habitat.ai/translate/ja.html`.
Järjestys on sama kuin kiinoissa: sanasto, kirjautuminen ja aloitus, sivupalkki ja
keskustelu, luvat ja poistot. Beta poistuu vasta sen jälkeen. Oikealla laitteella
kannattaa samalla kokeilla muunnosta Enterillä viestikentässä, haussa ja nimen
muokkauksessa.
