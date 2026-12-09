# GitHub after local sign-in: prototype result

## Part 2 — Settings › Code hosts

The Settings slice uses the existing device relay and the native account. It
leaves Habitat sign-in unchanged. A connected card means a checked native
GitHub login, not HTTPS clone readiness. Disconnect confirms with a fresh
passkey assertion for the displayed native generation and runs targeted local
logout. It does not revoke the GitHub grant, remove workspaces, or change Git
helper configuration; this slice installs no helper.

### Decisions for later review

- **Local passkey sessions only (parent decision).** The alternative was to
  include other sign-in methods with their own authority policy. The connector
  uses local passkey reauthentication now; linked devices and other sign-in
  methods are not offered the connector.
- **Show an already verified native login as connected.** The alternative was
  an adoption step with an extra record of consent. The card reports actual
  native state and does not issue or install a credential; an unverified or
  ambiguous login gives the same generic error and is not overwritten.
- **Read native state on demand in Settings.** The alternative was a network
  request from each application snapshot. This keeps the check off unrelated
  views and uses a fresh generation for disconnect. Local changes outside
  Habitat are best effort; reopen the page to recheck.
- **No success interstitial and no clone claim.** Return to the card, as
  approved, and show the name only after the native readback. The alternative
  was to advance directly to a picker that is not part of this slice.

### Part 3 — New Workspace

The normal picker reads the connected account's private, personal and
organization repositories, including collaborations. Settings stays in place
on connection success. The picker marks existing workspaces by origin and
uses the existing job progress and open-workspace controls.

#### Decisions for later review

- **Use a transfer-only Git helper.** Rather than install and later remove
  shared or per-checkout Git settings, constrain the helper to this HTTPS
  clone and the observed native account. This leaves terminal Git behavior and
  the checkout's clean remote alone; it does not set up credentials for later
  native fetches or pushes. Local clones are full, not blobless, so ordinary
  reads do not depend on later authenticated object fetches.
- **Retain the normal picker and its exact-name fallback.** The bounded
  catalog is searchable by name; for a repository beyond the list, an exact
  `owner/repo` lookup asks GitHub again. There is no separate allowlist.
- **Keep the local account out of legacy sign-in state.** The picker reads
  present readiness directly; the legacy snapshot field still describes
  the sign-in-bound adapter, not this connection.

## Historical backend checkpoint (before enabling Settings)

The contract draft and generated clients cover local code-host state, GitHub
login attempt views and repository-selection generations. A native adapter checks
private gh storage, refuses ambiguous accounts, and compares a sole account
against `/user`. The browser-session relay forwards only the recognized device
code and the fixed GitHub verification address. Its fake-gh and handler tests
exercise cancellation, configuration changes, and session separation. Neither
the adapter nor the relay is installed in the daemon's production wiring yet:
there is no user-visible change. Settings, fresh local disconnect, helper
ownership, repository listing and clone binding, and connector browser specs
remain open. The maintainer accepted the separate December 9 native live check
in [live-acceptance.md](live-acceptance.md); it is not browser connector evidence.

### Decisions for later review

- **Same-UID terminal changes are best effort.** The conductor approved refusing
  ambiguous state at preflight, aborting detectable changes and not rolling
  back credentials whose ownership is uncertain. An atomic alternative would
  require a different write contract: the pinned CLI writes shared native
  state after the device poll, without comparing it to the preflight state.
- **The verification URI is fixed.** Rather than forwarding a URL parsed from
  CLI output, accept a recognized device prompt only if the CLI prints the
  exact GitHub URL. A different destination is a generic failure; no callback
  URL is relayed.
- **No Git configuration changes in the device relay.** The relay reports an
  API-verified account, not clone readiness. Configuring the global helper
  during login would require an ownership and removal policy it cannot provide;
  defer helper readiness to the transfer and disconnect wiring.
- **Observe only the qualified protected-file layout.** Treat a keyring-only
  login as present but unknown, rather than a free slot or proof of readiness.
  The recorded native acceptance exercised protected file storage only.

## Kierros 1: yhdistäminen, repon valinta ja katkaisu

**Lyhyesti:** demo näyttää polun Asetukset › Koodipalvelut -sivulta, kun
henkilö on kirjautunut Habitatiin ilman GitHubia: kortti ennen
yhdistämistä, lupa ennen koodia, laitekoodi ja sen odotus, yleiset
epäonnistumiset, yhdistetty kortti, repon valinta ja kloonaus sekä
paikallinen katkaisu. Suuntia on kolme: tuotanto sellaisenaan ja kaksi
paikkaa yhdistämiselle ja ensimmäiselle repon valinnalle. Suositus on
**1 · Ikkuna**. Kysymyksiä on neljä.

Round: `design-system/prototypes/rounds/2026-12-09-github-koodipalveluna-1/`
(`NOTES.md` lists the production parts it reuses). Build and check from the
repository root:

```sh
node design-system/prototypes/build-round.mjs rounds/2026-12-09-github-koodipalveluna-1
PLAYWRIGHT_BROWSERS_PATH=$HOME/.cache/ms-playwright timeout 1500 \
  node design-system/prototypes/check-round.mjs rounds/2026-12-09-github-koodipalveluna-1 --out <dir>
```

The build is `design-system/prototypes/dist/2026-12-09-github-koodipalveluna-1/offline.html`;
the picker reads `0 · Nykyinen`, `1 · Ikkuna`, `2 · Kortissa`. The check
passed for all three directions, light and dark, at 1440 and 390 px
(136 captures). Evidence, outside the repository:
`/var/tmp/agent-keep/github-code-host-after-sign-in/round-1/` (screenshots)
and a copy of the build at
`/var/tmp/agent-keep/github-code-host-after-sign-in/offline.html`.

### Suunnat

Akseli: **missä yhdistäminen ja ensimmäinen repon valinta tapahtuvat.**
Sisältö ja sanat ovat samat suunnissa 1 ja 2 (`text.ts`).

- **0 · Nykyinen.** Tuotannon Koodipalvelut paikallisesti kirjautuneelle:
  vain Gitea ja GitLab. GitHub-korttia ei ole, koska `CodeHostSettings`
  piilottaa sen, kun `githubSignIn` on epätosi. Tuodut työtilat listaa silti
  GitHubista aiemmin päätteessä kloonatun repon.
- **1 · Ikkuna** (suositus). Yhdistä GitHub avaa Habitatin ikkunan
  lyhennetyn yhdistä-ikkunan mallilla (IPRally-kierros): lupa, koodi,
  odotus, virhe ja tulos samassa ikkunassa. Valitse repo vie Uusi työtila
  -sivulle, jossa GitHubin repot ovat tuotannon valitsimessa ja tunnus
  näkyy listan yläpuolella. Katkaisun vahvistus on myös ikkuna.
- **2 · Kortissa.** Sama sisältö avautuu GitHub-kortin sisään rivin alle,
  ja ensimmäinen repo valitaan kortissa. Kortti on kapeampi kuin Uusi
  työtila, joten valitsin käyttää tuotannon puhelinjärjestystä (lista ja
  tiedot vuorotellen) myös työpöydällä.

**Miksi suunta 1:** koodi ja sen odotus ovat yksi keskeytyvä tehtävä,
jonka henkilö tekee toisessa välilehdessä, ja muut yhdistä-ikkunat toimivat
jo näin. Repon valinta kuuluu sivulle, jolla kaikki lähteet ja kloonaukset
jo ovat. Kortti jää lyhyeksi tilan kertojaksi. Suunta 2 pitää kaiken yhdessä
paikassa, mutta valitsin on kortissa ahdas, ja Uusi työtila tarvitsisi
GitHubin repot joka tapauksessa myöhempiä kertoja varten. Silloin samalle
asialle olisi kaksi paikkaa.

### Mitä demossa näkyy

1. **Ennen yhdistämistä.** GitHub-rivi: "Ei yhdistetty", lause siitä, mitä
   yhdistäminen antaa, ja Yhdistä GitHub. Kortti on Gitea- ja GitLab-rivien
   yläpuolella, missä tuotannon GitHub-kortti on GitHub-kirjautuneelle.
2. **`gh`:ssa valmiina tunnus.** Kortti kertoo, että palvelimen `gh` on jo
   kirjautunut (`aino-tyo`), ja tarjoaa Käytä tätä tunnusta. Painike näyttää
   saman luvan kuin uusi yhdistäminen, mutta koodia ei tarvita. Toista tiliä
   ei yhdistetä olemassa olevan ohi. Rivi kertoo, miten tunnuksen kirjaa
   ulos päätteessä (`gh auth logout`).
3. **Lupa ennen koodia.** Neljä lausetta: `gh` kirjautuu sinun tililläsi
   ja tallentaa kirjautumisen palvelimen käyttäjätunnukseesi; agentit
   tällä tunnuksella voivat tehdä kaiken, mihin GitHub-tilisi pääsee, myös
   yksityisissä ja organisaatioiden repoissa; oikeudet ovat repot,
   organisaatiot (luku) ja gistit, eikä niitä voi rajata yhteen repoon;
   kirjautuminen Habitatiin ei muutu. Jatka hakee koodin.
4. **Koodi.** Koodi suurella monospacella, kopiointipainike, Avaa
   `github.com/login/device`, odotusrivi ja vanhenemisaika. Ohje mainitsee
   organisaation SSO:n Authorize-valinnan GitHubin sivulla, koska siinä
   kohdassa henkilö voi vielä hoitaa sen.
5. **Epäonnistumiset.** Koodi vanheni (Hae uusi koodi), Peruit
   valtuutuksen GitHubissa (Yritä uudelleen palaa lupaan) ja Peruuta
   Habitatissa (ilmoitus "Peruutettu. Mitään ei yhdistetty."). Jokainen
   sanoo, ettei mitään yhdistetty.
6. **Yhdistetty.** Tunnus, yhdistämisaika, Toimii, havaitut oikeudet,
   Avaa repo työtilaksi… ja Katkaise yhteys.
7. **Repon valinta.** Tuotannon RepoFinder ja RepoDetails synteettisellä
   listalla: omat ja organisaation repot, yksityisillä lukko, jo kloonattu
   repo merkitty "Työtila" ja sen tiedoissa Avaa työtila, iso repo tarjoaa
   kevyen kloonin. Kloonaus näkyy tuotannon CloneCardilla edistymisineen ja
   päättyy Avaa työtila -painikkeeseen. Uusi workspace ilmestyy Tuotuihin
   työtiloihin.
8. **Organisaatio vaatii SSO:n.** SAML-organisaation repot puuttuvat
   listasta. Kun henkilö hakee nimellä `pohjoisvalo/raportit`, tuotannon
   `restricted`-haku kertoo syyn ja korjauksen: avaa organisaation SSO
   GitHubissa, hyväksy GitHub CLI ja hae uudelleen. Habitat ei päätä
   pääsystä.
9. **Katkaisu.** Mitä lähtee (tämän tunnuksen `gh` ja Git, push ja
   yksityiset haut), mitä jää (työtilat tiedostoineen, keskustelut,
   Habitat-kirjautuminen) ja mitä GitHubiin jää (GitHub CLI:n lupa, jonka
   poisto koskee kaikkia `gh`-laitteita). Vahvista ja katkaise kysyisi
   pääsyavaimen. Painike on estetty, kun kloonaus on kesken, ja syy on
   näkyvissä. Katkaisun jälkeen kortti sanoo tuotannon lauseen "Yhteys
   katkaistu tältä palvelimelta. Lupa jäi GitHub-tilillesi.", ja Tuotujen
   työtilojen GitHub-riveillä on tuotannon varoitus, ettei push onnistu.

### Host-faktat

**Mitä on nyt:**

- Pakattu `gh` 2.45.0 hoitaa laitekoodikirjautumisen ilman TTY:tä,
  `/user/repos`-listauksen, HTTPS-kloonin natiivilla helperillä ja
  paikallisen uloskirjautumisen (`live-acceptance.md`). Pyydetyt
  oikeudet ovat aina `repo`, `read:org` ja `gist`.
- Daemonin `integrations/relay_linux.go` välittää jo session omistamia
  laitekoodiyrityksiä (`LoginView` `device_code`, `verification_uri`,
  `user_code`, `expires_at`) Microsoft 365:lle. Kortti ja ikkuna olettavat
  saman muodon GitHubille.
- Uusi työtila (`RepoFinder`, `RepoDetails`, `CloneCard`, `restricted`-haku)
  ja kloonaustyöt (`github_jobs_linux.go`) ovat olemassa, mutta ne sitovat
  GitHub-tunnuksen Habitatin kirjautujaan (`boundGitHubUser`).
- `NativeDisconnect` ja tuotannon katkaisulause ovat olemassa
  GitHub-kirjautuneille. Pääsyavaimen tuore vahvistus (ADR 0041) on
  olemassa pääsyavainten muutoksille.

**Mitä tuotanto tarvitsisi** (sopimus ensin, `contracts/v1/`):

- Snapshotiin paikallisen koodipalvelutunnuksen tila erillään
  kirjautumislähteestä: ei tunnusta, olemassa oleva tunnus (login ja
  numeerinen ID), yhdistetty (login, havaitut oikeudet, aika), osittainen
  ja tuntematon. Kortin "yhdistetty 9.12. klo 14.12" vaatii ajan, jota
  natiivi tila ei välttämättä kerro. Ilman aikaa rivi on pelkkä tunnus.
- GitHub-palveluntarjoaja integraatioyrityksiin (`device_code`) ja
  tulokset `expired` ja `denied` erillään. Ikkuna ja kortti näyttävät ne
  eri sanoin.
- Valmiin tunnuksen käyttöönotto omana komentonaan: se ei käynnistä
  kirjautumista ja vahvistaa saman tunnuksen ja generaation, jonka kortti
  näytti.
- Listaus ja klooni sidottuina havaittuun numeeriseen GitHub-ID:hen
  `boundGitHubUser`-vertailun sijaan.
- Katkaisu: pääsyavaimen tuore vahvistus katkaisukohtaisella
  tarkoituksella, sarjallistus kloonien kanssa ja estosyy snapshotissa,
  jotta painike voi kertoa sen.

### Päätökset myöhempään tarkistukseen

- **Valmis `gh`-tunnus otetaan käyttöön vain samalla lupatekstillä, ilman
  vaihtoehtoa "Yhdistä toinen tili".** Vaihtoehdot: korvaa tunnus Habitatin
  kautta, tai salli useampi tunnus. Miksi: ehdotus kieltää ohittamasta
  olemassa olevaa tilaa ja monitilitilan ensimmäisessä viipaleessa. Ohje
  `gh auth logout` päätteessä riittää harvinaiseen tapaukseen.
- **Lupa on oma vaiheensa ennen koodia**, ei koodin vieressä. Vaihtoehto:
  koodi heti ja riskilause sen alla. Miksi: kun koodi näkyy, henkilö on jo
  matkalla GitHubiin. Riskin on oltava luettu ennen sitä.
- **SAML näkyy kahdessa kohdassa:** koodivaiheen ohjeessa (valitse
  organisaation Authorize) ja haussa (`restricted`-syy ja Avaa SSO
  GitHubissa). Erillistä "SAML epäonnistui" -yhdistämisvirhettä ei ole.
  Vaihtoehto: varoitus yhdistetyssä kortissa. Miksi: GitHub ei kerro
  yhdistämishetkellä puuttuvasta SSO:sta. Se näkyy vasta, kun organisaation
  repoa pyydetään. Organisaatioiden luettelointi Habitatissa olisi uusi
  tietolähde ilman tarvetta.
- **Tunnus näkyy repolistan yläpuolella** ("Lista näyttää repot, joihin
  tunnus … pääsee"), jotta henkilö tietää, minkä tilin listaa hän katsoo.
  Uusi työtila ei näytä sitä tänään.
- **Katkaisu kysyy pääsyavaimen** ehdotuksen mukaan. Demo ei piirrä
  selaimen pääsyavainikkunaa, vaan ilmoitus kertoo sen kohdan.
  Paikallisen kirjautumisen kierros 3 näyttää ikkunan.
- **GitHubin puoleista luvan poistoa ei tarjota painikkeena.** Katkaisu
  vain kertoo luvan jäävän ja sen poiston koskevan kaikkia `gh`-laitteita.
  Vaihtoehto: linkki GitHubin Applications-sivulle. Miksi: poisto
  vaikuttaa muuallekin, ja ehdotus pitää sen erillisenä tekona.
- **Tuotujen työtilojen push-varoitus näkyy jo ennen ensimmäistä
  yhdistämistä**, kun ~/src:ssä on GitHub-klooni. Teksti on tuotannon
  "ennen kuin GitHub-yhteys on korjattu". Se sopii huonosti tilanteeseen,
  jossa yhteyttä ei ole koskaan ollut. Sana kannattaa korjata toteutuksessa
  ("ennen kuin GitHub on yhdistetty").

### Kysymyksiä Jarille

1. **Ikkuna vai kortti?** Kumpi yhdistämisen paikka: Habitatin ikkuna
   (1, suositus) vai kortin sisään avautuva (2)?
2. **Mihin onnistuminen vie?** Suoraan Uusi työtila -sivulle (1) vai
   repolista kortissa (2)? Vai jääkö henkilö korttiin ja Valitse repo on
   vain linkki?
3. **Riittääkö lupateksti?** Riittääkö neljän lauseen lupa (agentit
   voivat tehdä kaiken, mihin tili pääsee; oikeuksia ei voi rajata;
   Habitat-kirjautuminen ei muutu), vai pitääkö oikeudet näyttää
   luettelona kuten yhdistetyssä kortissa?
4. **Mitä prototypoidaan seuraavaksi?** Ehdotus: valitun suunnan
   osittaiset ja epävarmat tilat, joita tämä kierros ei näytä. Niitä
   ovat yhdistetty mutta Git-helper puuttuu (Korjaa), tila ei tiedossa
   (GitHub ei vastaa), palvelimelta puuttuu `gh` tai GitHubiin ei saada
   yhteyttä (kuka korjaa), tunnus vaihtui päätteessä listan ja kloonin
   välissä sekä katkaisun osittainen siivous. Toinen vaihtoehto on
   englanninkielinen teksti ja Explain-kortit samalle polulle.
