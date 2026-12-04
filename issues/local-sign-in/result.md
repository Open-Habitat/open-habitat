# Local sign-in: technical design

## Yhteenveto ylläpitäjälle

1. Suunnitelma on [ADR 0041](../../docs/decisions/adr-0041-local-sign-in.md). Mitään ei ole vielä toteutettu.
2. Henkilö voi olla `local:<id>` GitHub-tunnisteen rinnalla. Id on satunnainen eikä kerro henkilöstä mitään. Nimi näkyy muille näyttönimenä.
3. Pääsyavaimet tarkistaa gateway kirjastolla `go-webauthn/webauthn`. Se on uusi iso riippuvuus, joten päätös on sinun.
4. Palvelin tallentaa vain julkiset avaimet, joten niiden vuoto ei päästä ketään sisään.
5. Kaikki sisäänpääsy lähtee rootista. `host sign-in-link` kirjoittaa brokerille kertakäyttöisen, 30 minuuttia voimassa olevan luvan. Tuoreella palvelimella se perustaa omistajan, myöhemmin se palauttaa omistajan tilin ja kertoo tilin nimen.
6. Selain valitsee vain uuden tilin nimen, näyttönimen ja pääsyavaimen. Broker tarkistaa nimen kuten ennenkin eikä koskaan ota olemassa olevaa tiliä. Tämä muuttaa ADR 0030:n linjausta "selain ei päätä tilien nimistä", mutta vain root-linkin haltijan osalta.
7. Omistaja kirjataan brokeriin uutena lähteenä `link` ja ylläpitäjäksi root-nimetyksi designaatioksi. Siksi `site.json`iin ei tarvitse kirjoittaa mitään.
8. Istunnot ja uloskirjautuminen pysyvät ennallaan. Pääsyavaimen poisto katkaisee sillä luodut istunnot. Avaimen lisääminen vaatii, että samassa istunnossa on käytetty avainta enintään 10 minuuttia sitten.
9. Asennus valitsee yhden kirjautumistavan: `gateway.sign_in: "local"` tai `"github"`. Jos kenttä puuttuu, käytetään GitHubia. Ohjeen uusi asennus käyttää `local`ia.
10. Kutsut, yrityskirjautuminen ja lähteen vaihto on päätetty erikseen (`oidc-sign-in`, `proto-sign-in-growth`). GitHubilla tai yritystunnuksella kirjautuvalla ei ole pääsyavainta rinnalla.

## Decisions for later review

- **The device link (ADR 0018 QR, 60 s) stays for local people.** The alternatives were to switch it off for local identities, or to leave it unchanged. It moves a session, not a passkey, and under the `passkeyAt` rule a link session cannot add or revoke passkeys. So it is not the add link that round 2 declined, and removing a shipped feature had no security reason left.
- **A 10-minute recent-passkey window for adding or revoking a passkey,** not a fresh assertion with an existing passkey every time. With a fresh assertion every time, "save a passkey on this device" right after a cross-device sign-in would need a second phone ceremony. The cost: a cookie stolen within 10 minutes of a sign-in could add a passkey, which then shows in the person's list and in the journal.
- **Counter regression on device-bound keys refuses the sign-in.** The alternative was a warning only. Refusing is safe because recovery exists, and synced passkeys (counter 0) are unaffected.
- **A new link replaces any unused earlier one,** so at most one link is live and the latest command counts.
- **Suggested names:** the SSH user is prefilled, as the demo settled. The broker offers up to two free alternatives, `<name>-habitat` first.
- **`gateway.sign_in` absent means GitHub,** so existing sites need no edit. The alternative was a required field, but pre-release policy would allow that later anyway.
- **No migration of GitHub subjects.** A bare decimal stays GitHub's form, and only local subjects are qualified (`local:<id>`).
- **Default repositories are not imported for local people,** because the access check needs a GitHub sign-in token. A GitHub code-host connection belongs to `oidc-sign-in` stage 2.

## Review

An independent `/llm-review` ran at critical rigor (finder `gpt-6-astra`, verifier `claude-fable-5-2`), followed by `/assess-findings`. It found four defects, and all four are fixed in the ADR:

- sign-in now goes through the broker's `ensure`, which activates sockets;
- the owner designation is persisted before redemption, so a crash cannot lose the role;
- the stolen-cookie window is stated honestly;
- device-link sessions cannot add passkeys.

Nothing was dropped and no follow-up issues were filed.
