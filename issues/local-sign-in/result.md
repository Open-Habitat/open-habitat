# Local sign-in: technical design

## Yhteenveto ylläpitäjälle

1. Suunnitelma on [ADR 0041](../../docs/decisions/adr-0041-local-sign-in.md). Toteutus etenee seitsemässä viipaleessa. Viipaleet 1–6 on tehty: tunnistemuodot, ensikirjautuminen ilman GitHub-tokenia, kirjautumistavan valinta, brokerin kirjautumislupa ja `host sign-in-link`, gatewayn pääsyavaimet sekä selaimen kirjautuminen ja avainhallinta. Omistaja voi avata rootin linkin, tarkistaa esitäytetyt tiedot ja luoda yhden pääsyavaimen päästäkseen Habitatiin ilman GitHubia. Oikean asennuksen ja autentikaattorin kokonaiskoe kuuluu vielä viipaleeseen 7.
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

## Slice 1: subject forms

`internal/subject` is now the one place that recognizes a person's subject, and a local subject is carried wherever a GitHub one is. Nothing is user-visible: no gateway code produces a local subject yet, and the broker cannot bind one before slice 4.

What landed:

- **The validator.** A subject is a GitHub id's canonical decimal or `local:` and 26 characters of lowercase base32, exactly as the ADR proposes. Membership and the browser contract use the qualified form, `github:<decimal>` or the same `local:<id>`. `oidc:` is refused everywhere until it is built. The Pi companion's JavaScript repeats the grammar, since it cannot import Go.
- **Broker.** Requests, replies, the operator admission list, bindings, root's revocation record, login-shell subjects and actors carry a local subject. `ensure` of a local subject never creates a binding, whatever admits it, the test installation's open admission included.
- **Daemon configuration and transport.** A configuration names a person from either source and its provider must be that subject's own. The GitHub token handoff refuses a local person on both sides.
- **Gateway.** Sessions, administration state (roles, designations, denies, quotas, conversation limits, receipts, key copies), view addresses and the share index accept a local subject. Root's `admin role update`, `admin storage update` and `revoke subject` take one.
- **Daemon.** Membership records, guest requests and the companion's lines and grants carry a local member.
- **`site.json`.** `identities.admission`, `identities.administrators` and `login_shell.subjects` take a local subject; the site schema says the same.
- **Contracts.** Every subject pattern in `contracts/v1/` takes both forms; generated Go and TypeScript are regenerated.

Existing GitHub state is not rewritten. Fixtures written in the earlier formats load unchanged in the broker (every admission source, a revocation, a removal, a recorded companion), the gateway (session store and administration record, with the same browser identity) and the daemon (membership record).

### Decisions for later review (slice 1)

- **The broker's `id` carries the whole subject, and `provider` must agree with it.** The ADR proposed `provider: "local"` with the bare id. Replies, actors, bindings and state files name people by one string and no provider, so a bare local id on the request alone would need a translation at the wire and a second written form. The provider is kept as a check: a caller that means a GitHub person cannot pass a local one, and the reverse.
- **The same holds for the daemon's configuration and the gateway's identity:** `provider: "local"` with `subject: "local:<id>"`. The daemon's derived identifiers (`wid_`, `ws_`, `obs_`) are now made from the qualified subject, which is byte for byte what they were made from for a GitHub person, so no identifier changes.
- **What exists only for a GitHub person refuses a local subject for now:** runtime admission and withdrawal, team records, removal, an operator's `account_names` entry and the token handoff. Each carries or is confirmed by a GitHub login. How the owner is withdrawn or removed belongs to slices 4 and 5, with the `link` source; opening those operations here would have decided it by accident. A local administrator may be the actor of all of them.
- **A local `ensure` carries neither a name candidate nor a default limit,** since it creates nothing; the broker refuses a request that has either.
- **Membership subjects are now canonical.** `github:0` and a leading zero were accepted by the old pattern and are refused. The gateway only ever wrote canonical ids, so no stored record is affected.
- **A session record's provider must be its subject's own, and only a GitHub person has a session with method `github`.** The store used to check only that the subject was non-empty. One invalid record makes the gateway discard the whole store, so this matters at upgrade: every subject in a store came through the callback's canonical check, and the earlier-format fixture loads.
- **Two bounds grew for the longer subject.** The broker's login-shell declaration may be 8 KiB instead of one 4 KiB message, and the per-person conversation-limits reply may use the larger reply frame the integrations page already uses. Full pages of the other lists were measured with the longest local subjects and fit as they are.
- **A local person without a display name is not offered as someone to invite, and has no avatar.** Their id must never be shown, and GitHub's avatar address does not apply. Slice 5 gives every local person a display name.
- **`account-session.schema.json` still says `provider: "github"`,** and the daemon snapshot still writes "GitHub user". Both describe a signed-in person, which no local person can be before slice 5.
- **The runtime verification contract is unchanged.** `site.go` is in its pinned source, so the reviewed source digest was refreshed; the change is to the subject lists of the site declaration, not to release verification.

### Review (slice 1)

The change crosses the broker wire and an authorization boundary, so it got an independent `/llm-review` at critical rigor (finder `gpt-6-astra`, verifier `claude-fable-5-2`, two model calls) and `/assess-findings`.

- **One finding, confirmed and fixed.** Broker initialization still bounded the first admission file by one 4 KiB message, which 97 or more local subjects exceed, so a fresh installation declaring that many could not initialize its broker. It now uses the file's own bound, with a test of the largest list. The verifier reproduced the failure and the fix by running that test both ways.
- **The verifier's question about the broker boundary found nothing:** no request on the gateway socket creates an account or binding for a local subject, runs a GitHub-only operation on one, or confuses providers, forms or ordering, and no GitHub request parses differently than before.
- Nothing was dropped and no follow-up issue was filed.

## Slice 2: first login without a GitHub token

A local person's daemon now starts, and the gateway has the first login such a person gets. Nothing is user-visible: no route signs a local person in and the broker cannot bind one before slices 4 and 5, so `firstLoginWithoutToken` has no caller outside its tests yet. A GitHub person's first login is unchanged.

What a first login needed from GitHub, and what a local person gets instead:

- **The token handoff is not made.** It stays a GitHub person's only, as slice 1 left it, with no change to its wire. A local person's daemon serves the same listener and refuses every handoff, including one that names its own subject or carries only a seed.
- **The site AI key goes by the route that gives it to people who have already joined** (the gateway's own request to the person's daemon, which carries no identity). The daemon decides under Pi's lock as before and never writes over the person's own credential. The copy joins the site's record of copies, so a later key replaces it.
- **No default repository is imported.** The gateway names a default to a daemon only after checking it with the person's GitHub token, and there is none.
- **The login's record is kept as for anyone:** the site's mode, no defaults, and what became of the AI key. Because the record has no defaults, the person is never shown the site's defaults as their own.
- **The speech and search keys are given as at any first login.**
- **`nativegh` takes a local subject.** Before this the daemon of a local person could not start, because the adapter accepted only a GitHub id. For a local person it runs no `gh` or `git` command, installs and removes nothing, and always observes `disconnected`.
- **The snapshot is valid for a local person.** `auth.provider` may be `local`, and the display name is the account name, not "GitHub user" followed by the id.

### Decisions for later review (slice 2)

- **The site AI key reaches a local person by the existing give route, not by a token-less variant of the handoff.** The alternatives were to make the handoff's token optional for a local subject, or to add a second handoff route that carries only the seed. Both would have put a second request shape on the one route that carries a credential into a person's `gh`, for something the gateway can already do. The cost is one difference from a GitHub first login: the give also replaces an earlier site copy, where the handoff's seed writes only into an empty slot. A newly created account has neither.
- **The receipt's AI key keeps its five words.** The give route's `seeded`, `replaced` and `already_current` are recorded as `seeded`, `kept` as `already_present`, a daemon that was not reached as `failed` and a missing answer as `unknown`.
- **A local person's `gh` login is not their GitHub connection.** The alternative was to treat whatever account their `gh` is logged in to as theirs, which would open the repository list, clones and publishing to them. The host has no way to tell that account is the person's own, and ADR 0041 leaves a GitHub code-host connection to `oidc-sign-in` stage 2. The adapter never runs `gh` for them. The daemon's GitHub routes still ask `gh` who it is and compare that id with the subject, so for a local person they answer as they do for a GitHub person whose `gh` holds someone else's login. Two reads use a person's `gh` with no such comparison, for anyone: a workspace's pull-request status and the check of an organisation's restriction after an agent's failed Git command. They are left as they are, since they act as any tool of the person's would.
- **The observation is a fixed `disconnected`, with no new state.** The browser already shows nothing about a missing GitHub connection to a person whose provider is not GitHub, outside a workspace cloned from GitHub. Slice 6 decides what the GitHub card and the onboarding step show a local person.
- **The snapshot's display name is the Unix account name for a local person.** The daemon does not know the display name the gateway holds, and the id must never be shown. The page's account label can take the gateway's name in slice 6.
- **`firstLoginWithoutToken` does not refuse a GitHub identity.** It is called only by the code that redeems a grant in slice 5.
- **`account-session.schema.json` still says `provider: "github"`,** as after slice 1: no local person has a session before slice 5.

### Review (slice 2)

A first login gives an account its keys and the change touches the gateway, daemon and `nativegh` boundary, so it got an independent `/llm-review` at critical rigor (finder `gpt-6-astra`, verifier `claude-fable-5-2`, two model calls) and `/assess-findings`.

- **The finder's one finding was a race in a new test,** which read its log while the speech and search gives were still writing to it. The race-enabled gateway suite had failed on it too. The test's log is now locked.
- **The verifier was asked one question about the boundary and found no way through it:** for a local subject the adapter runs no command and installs, reads or removes no token; the handoff neither sends nor accepts a request; the first login writes only to the daemon it was given; and nothing changes for a GitHub subject.
- **It found that this section and the new rule in `internal/AGENTS.md` claimed too much:** the daemon still runs a person's `gh` outside the adapter. Both now say what holds (the decision above).
- **Two smaller points were taken:** the adapter refuses a local person's commands where every command passes, not only at each entry point, and the first login's comments state its precondition (the broker's identity for the new binding) and both of its waits.
- **Left as it is:** a removal of the site AI key that lands during a give's daemon call still leaves that copy behind, on record. Every give has had this window and the GitHub first login's is wider. No issue was filed, because nothing has been observed.
- Nothing was dropped.

## Slice 3: sign-in source

An installation now names its sign-in source, and one that names `local` is checked, applied and started without a GitHub OAuth app. Nothing is user-visible on an existing installation: with no `gateway.sign_in`, or with `github`, the site file is read as before, `gateway.json` is byte for byte what it was, and every route is there. A `local` installation serves its pages and signs nobody in until slices 4 and 5.

What landed:

- **`site.json`.** `gateway.sign_in` is `github` or `local`; absent means `github`. A GitHub site declares its three `gateway.oauth_` keys as before. A local site must not declare any of them, an empty one included. The schema says the same with `if`/`then`/`else`, and the drift test runs both ways through every combination.
- **`host check`.** It refuses `local` on an origin a browser reads as an IP address, at `$.gateway.origin`: a literal IPv4 or IPv6 address, and a host whose last label is a number (`127.1`, `0x7f.1`), which browsers turn into one. The schema cannot say this, so it is a declared parser-only rule in the drift test.
- **`host apply`.** A local site has no OAuth secret file: none is read, observed as a protected reference or bound into a plan. Its `gateway.json` carries `sign_in: "local"`, the origin and no part of an OAuth app.
- **Gateway start.** With `local` the gateway takes no client id, secret, callback or provider and refuses to start with any of them, so a configuration cannot be half of each. It repeats the address check on its own origin. An unknown source does not start. A test starts the gateway on exactly what host apply writes, for both sources.
- **Routes.** On a local installation these are not registered and answer as a path the gateway never had: `/auth/github/start` (with it reconnect), `/auth/github/callback`, the access routes `lookup`, `add`, `teams/add` and `teams/remove`, and `/api/v1/account/github/disconnect`. Session, sign-out, the device link and the remaining access routes are there.
- **`GET /api/v1/site/sign-in`** is public and answers `source: "github"` or `"local"`, with its contract `site-sign-in.schema.json`. Nothing in the browser reads it yet.
- **Operator guide.** `docs/operations.md` describes the key, what each source requires, the address rule and that the source is chosen before the first sign-in.

### Decisions for later review (slice 3)

- **A local site must not declare the OAuth keys at all,** not merely leave them unused. The alternative was to accept and ignore them, so that a site could be switched by one key. An ignored secret file would still be a protected reference `host check` could fail on, and a site that carries an OAuth app it does not use says two things about who signs people in.
- **The gateway's configuration object keeps the name `oauth`,** with `sign_in` inside it, and a GitHub site's object does not name its source. Renaming it would have rewritten every installed `gateway.json` and the operator guide's `oauth.` keys for no change in behaviour, and writing `sign_in: "github"` would have made every existing installation's next apply see a changed gateway configuration.
- **The site sign-in route is built here, not in slice 6.** The ADR proposes it for the login card. It is the one read of the source the browser will have, it is two fields, and with it the route tests cover both modes from outside.
- **Which routes are GitHub-only.** Those whose work needs the OAuth app or a GitHub sign-in: the ADR's list (team admission, admitting by login, reconnect) and disconnect, which demands a GitHub sign-in made in the last five minutes. Withdrawing, forgetting, removing and the role routes stay, because they act on people who are already there. The daemon-relayed GitHub routes (repository list, clones, publish, checkout observation) stay too: slice 2 settled what they answer for a local person, and the page still reads them until slice 6 decides what it shows.
- **Root's commands are not narrowed.** `admin access add --login` and the team commands reach the gateway's control socket, not a route, and on a local installation they fail with the existing "GitHub lookup unavailable" answer, because there is no provider. Admitting a GitHub id by number still works and admits someone who cannot sign in. A clearer refusal belongs with slice 4, which gives root's CLI its local commands.
- **`site.json` lists are not checked against the source.** A local site may still name GitHub subjects in `identities.admission`, `administrators` and `account_names`, and switch on `runtime_admission`. They are inert there. Refusing them would be a second rule about the same key for no protection.
- **Switching sources is documented as unsupported, not refused.** The alternative was to pin the source in the installed immutable record, as the storage mode is. A site that has signed nobody in may reasonably be re-declared, and the move of a person between sources is `oidc-sign-in`'s decision. After a switch from `github` to `local`, GitHub sessions already in the store keep working until they expire or are ended, and such a session can still hand itself to another device through the device link. An installation that was local from the start has no such session.
- **The address rule follows the browser, not Go's parser.** `net.ParseIP` alone would let `https://127.1` through, which a browser opens as `127.0.0.1`. The rule is written twice, in `internal/host` and `internal/gateway`, as the other origin rules are, with the same table of cases on both sides.
- **A local site's origin host is written in ASCII.** A browser maps a host written otherwise through IDNA before it decides whether it is an address, and fullwidth digits arrive at one. The rule does not repeat IDNA; it refuses such a host, and an internationalized name is declared in its `xn--` form. Nothing that worked is refused: the gateway compares the request's host with the declared origin byte for byte, and browsers send the ASCII form.
- **A GitHub site file that is wrong twice may name its errors in another order.** The three `gateway.oauth_` keys are optional to the parser that reads the file and required by the validation that follows it, so a site that lacks one and has a second defect now reports the other defect first. Which sites are accepted, and the path and rule for a site whose only defect is the missing key, are unchanged.
- **`localhost` and single-label hosts are allowed for `local`.** WebAuthn accepts them, and a development host uses them.
- **The token sink is still required at gateway start in both modes,** although no local sign-in delivers a token. Leaving it unset would have put a nil behind code paths that only the type system keeps apart.
- **The runtime verification contract is unchanged.** `site.go` is in its pinned source, so the reviewed source digest was refreshed; the change is to the gateway declaration and its validation, not to release verification.

### Review (slice 3)

The change decides which sign-in the gateway runs and what it starts with, so it got an independent `/llm-review` at critical rigor (finder `gpt-6-astra`, verifier `claude-fable-5-2`, two model calls) and `/assess-findings`.

- **The finder's one finding was confirmed and fixed.** The address rule judged the host as Go parsed it, so an address written with fullwidth digits or an ideographic full stop, which a browser reads as `192.0.2.1`, passed `host check` for `local`. Both validators now refuse a host written outside ASCII (the decision above), with the cases in both tables and in the schema drift test. The assessment rates the failure rare, which by its rules would not earn a fix; it was kept because it makes the rule the ADR states hold as written, at six lines a side.
- **The verifier was asked about the boundary and found no way through it.** On a local installation the only calls on the absent provider are in the sign-in's start and callback, which are not registered; every other use is a checked type assertion whose callers handle the miss; no route and no operation on root's control socket starts or completes a GitHub sign-in; a session is written only by the unregistered callback and by a device link from a session that is already live. For a GitHub installation `gateway.json`, the protected references, the routes and what the gateway accepts at start are unchanged, and the site sign-in route is new.
- **It found the changed order of errors** for a site file that is wrong twice (the decision above). Left as it is: restoring the order would need the tokenizing parser to know the source before the gateway object ends.
- **Its two other observations are the decisions above** on sessions after a switch and on root's admission by number.
- Nothing was filed as a follow-up issue: neither finding has an observed occurrence or needs a design of its own.
- **Not run:** the web unit checks. The worktree has no web dependencies installed, and the only change under `web/` is the regenerated contract file (a fingerprint and one unused type), which `scripts/check-generated.sh` covers.

## Slice 4: broker grants and `host sign-in-link`

Root can now mint the one-time link, and the broker can turn it into the owner's account or recover that account. Nothing is user-visible in a browser: the gateway has no route that redeems a grant before slice 5, so on a `local` installation the link is made, recorded and opens nothing. A GitHub installation is unchanged; there the command refuses.

What landed:

- **The grant.** One record, `sign-in-grant.json`, in the broker's private directory and under its lock. It holds the SHA-256 of a 32-byte secret, what the grant does (`setup` or `recovery`), the binding a recovery grant is for, the name a setup link suggests, and when it was made, expires (30 minutes) and was used. A new grant replaces whatever is there.
- **Minting.** `provision.MintSignInGrant` is root-local, like host apply's publication, with no listener. With no owner it makes a setup grant; with one it makes a recovery grant naming the owner's committed binding. `PreviewSignInGrant` says what the next one would be and writes nothing.
- **Three operations on the gateway socket,** each needing the secret of a live grant before it answers anything: `grant_describe` (kind, expiry, suggested name or the account recovered), `grant_name_check` (free, taken or invalid, with up to two free alternatives) and `grant_redeem`. A wrong secret is `grant_invalid`; the grant's own secret gets `grant_expired` or `grant_used`.
- **Setup redemption** takes the gateway's new `local:<id>`, the chosen name and the default limit. The broker first decides everything that can refuse the account (a taken name, a full identity pool or missing quota support changes nothing and leaves the link usable), then writes the subject into the new `link` admission source, creates the account with the code a first GitHub sign-in uses (now `createBinding`), and records the use. It starts no unit: the owner's sign-in is an ordinary `ensure`.
- **Recovery redemption** checks that the grant's binding is still committed under the same name and still admitted, and records the use. It creates and renames nothing.
- **The `link` source** is a list in the admission file beside the runtime and team sources. Host apply carries it over and never converges it, so the owner stays admitted through any `site.json` change and is not recorded as revoked when root lists and unlists them.
- **`host plan`** shows `sign_in_link`: the people the source admits with their accounts, and the latest grant without its hash. It is information and not part of the plan id.
- **`open-habitat host sign-in-link [--site …] [--dry-run] [--json]`** prints `https://<origin>/setup#<secret>`, the kind, the expiry, the account a recovery link recovers, whether an earlier link was ended, and a warning that whoever opens it first gets the account. It writes a record of the mint, without the link, into the system journal.
- **Root's admin commands on a `local` site:** `admin access lookup` and `admin access add` are refused as `github_sign_in_absent`.
- **Operator guide, operator skill, `CONFORMANCE.md` and `internal/AGENTS.md`** carry the command, the warning and the rules the code cannot show.

### What slice 5 calls

- `grant_describe` with `{provider: "github", id: "0", secret}` when the setup page opens. The reply's `grant` has `kind`, `expires` and either `suggested` or `id` and `username`.
- `grant_name_check` with the same and `candidate` (1 to 64 bytes of anything the person typed). Setup grants only.
- `grant_redeem` with `{provider: "local", id: <subject>, secret}`, and for setup `candidate` (an account name) and `default_limit_bytes`. The reply's `grant` has `redeemed: true`, `id` and `username`. It carries no route; the gateway then calls `ensure` for the subject, as at every sign-in, and for a setup that is the first login (`firstLoginWithoutToken`).
- A setup redemption has the mutation budget of an `ensure` (90 s); the other two are short exchanges.
- No gateway code calls these yet. The `gatewayBroker` methods belong with the interface slice 5 defines.

Two things slice 5 has to hold to, which the broker cannot do for it:

- **The passkey and the owner designation are persisted before `grant_redeem`,** as the ADR says. The broker's commit cannot be undone, so a gateway that stored the passkey only after the reply would, on a lost reply, leave an owner account with no passkey and a used link.
- **Recovery must also work for an owner the gateway has no identity record for.** That is what is left if the gateway's file is lost or the step above went wrong: root's recovery link names the account and the subject, and the gateway has to be able to start that subject's record from it.

### Decisions for later review (slice 4)

- **The grant is a file of its own, not a field of the admission file.** The ADR proposed "one record under the broker's directory lock, written as host apply publishes admission". Inside `allowlist.json` its hash would have entered host apply's publication token, the upgrade's preservation baseline and every admission write. As its own file a mint changes neither the plan token nor the admission epoch, and an interrupted grant write is cleared by the next mint where an interrupted admission write closes the broker.
- **Admission is written before the account.** The alternative order (account, then admission) would have let a stop between the two leave a bound local subject that nothing admits and no grant recovers. The cost of the chosen order is a link entry without a binding after an interrupted setup. It admits nobody, has no access row, and the next setup replaces it; `host plan` shows it without an account.
- **A setup grant is spent as soon as an owner exists,** whether or not its use was recorded. This closes the stop between committing the owner and marking the grant.
- **An interrupted account creation leaves the journal that closes the broker,** exactly as an interrupted first GitHub sign-in does, and needs the operator. Nothing new was built for it.
- **Redemption returns no route and starts nothing.** The alternative was to activate the socket in the same call, as `ensure` does. A failed activation would then have answered "unavailable" for a redemption that had in fact committed and used the link.
- **The owner's access row has source `operator`.** The alternative was a fourth source, `link`, on the wire and in the browser contract. The gateway refuses withdrawal and removal of an `operator` row everywhere, which is exactly what the ADR asks for the owner ("a browser administrator cannot revoke it"), and the page already says such a person comes from the server. `host plan` is where root sees the two apart. Slice 6 may want its own label.
- **Root cannot yet end the owner's admission.** The ADR says root can. No command does it in this slice: `revoke subject` ends sessions, and listing the owner in `site.json` and unlisting them leaves the link source admitting them, on purpose. Until a command exists, an owner who must lose access loses their passkeys through a recovery link (slice 5). Proposed as a follow-up: a root command that drops the link entry and records the revocation, in the order host apply uses for a `site.json` removal.
- **"A `site.json` declaration of the same subject takes it over" is the role only.** In the broker both sources admit the owner and the link entry stays, since it is also what makes the next link a recovery link.
- **Alternatives are `<name>-habitat`, `<name>-web` and `<name>2`,** the first two that are free. The ADR fixed only the first.
- **`grant_expired` and `grant_used` are told apart from `grant_invalid`,** for the pages slice 6 shows for an expired and a used link. They are answered only to the grant's own secret. A used grant's record is kept for this until the next mint.
- **A recovery grant redeemed for another subject is `denied`,** and one sent with a name or a limit is `invalid_request`; neither uses it up.
- **The secret is 43 characters of unpadded URL-safe base64,** accepted only in its canonical form.
- **The suggested name is `SUDO_USER`,** read by the CLI and kept only if it has an account name's form. With no `sudo` there is no suggestion. It is the one thing the command reads from the environment.
- **`host sign-in-link` reads the origin from `site.json`,** by default `/etc/open-habitat/site.json`, and refuses unless that file says `local`. A site file edited and not yet applied would give a link to the new origin; the guide says to apply first.
- **The mint is recorded in the system journal by the command itself,** through the journal's native socket under the identifier `open-habitat`. The ADR proposed that the broker record it, but the broker is not involved in a mint. If the journal does not take the record the link is still made and the result says so. The broker's journal records every grant exchange, with the kind and, for a redemption, the account.
- **`--dry-run` exists** although the ADR does not mention it, because the canon asks for a preview of a write.
- **Root's narrowed commands.** `admin access lookup` and `admin access add` are refused on a local site, in the gateway's control socket, as `github_sign_in_absent`. `list`, `remove`, `remove-person` and `cancel-removal` stay, because they act on people who are already there. Root's CLI has no team commands; teams are managed in the browser, where slice 3 removed the routes. `site.json` lists are still not checked against the source.
- **The disposable test installation's open admission can mint and redeem too.** Minting reads the broker's configuration only for the identity pool.

### Review (slice 4)

The change lets a request on the gateway's socket create a Unix account through the root broker and adds a credential root mints, so it got an independent `/llm-review` at critical rigor (finder `gpt-6-astra`, verifier `claude-fable-5-2`, two model calls) and `/assess-findings`. Four findings, all confirmed and fixed in this change; nothing was dropped and no follow-up issue was filed.

- **A refused setup could still change admission.** The link entry was written before the checks for a free UID, quota support and remaining time, which refuse without a journal. Account creation is now split into `reserveBinding`, which decides everything and writes nothing, and `commitBinding`; redemption reserves before it writes admission. A GitHub first sign-in runs the same two halves in the same order, with the same results.
- **A request without the secret could make the broker record its epoch watermark.** It is now written only for the holder of a live grant, so without one the broker writes nothing at all.
- **A mint that failed while replacing the grant file said "nothing was written".** The rename can have happened before the failing directory sync. The command now answers `sign_in_link_uncertain`: no link was handed out, an earlier one may or may not work, and running it again settles it.
- **A fault between the admission write and the account's journal leaves the link entry** (the broker stopping, a full disk). This is the stop the order was chosen for, and the entry admits nobody; a comment claimed more than that and is corrected, with a test of resuming from that state.

The verifier was asked about the boundary on the fixed code and found no way through it: without a live grant's secret no request creates, binds or admits a local person, learns whether a host account name exists, or writes a file; a setup grant gives exactly one new account under a free name and is spent by the owner's existence across any stop; a recovery grant acts only on the binding it named; nothing changes for GitHub subjects; and the secret and its hash reach no log, reply, `host plan` or publication token. It noted that both kinds of grant rely on a local binding never leaving the ledger, which holds today because removal is a GitHub person's only; `internal/AGENTS.md` now says that a way to remove a local person must end the grant with them.

**Not run:** the web checks, since nothing under `web/` or `contracts/` changed (`scripts/check-generated.sh` is clean), and the VM scenarios, which need the gateway's side (slices 5 and 7). The command's own journal write and its root-only paths (`MintSignInGrant` on the real broker directory) are exercised only through their unprivileged inner functions and the CLI's seams.

## Slice 5: gateway passkeys

The gateway of a `local` installation now verifies passkeys. Root's link can be turned into the owner's account, the owner signs in with a passkey, saves more, renames and revokes them, and a recovery link gives the account a new one. Nothing is user-visible: these are JSON routes, and no page calls them before slice 6, so the link still opens nothing in a browser. A GitHub installation has none of the routes and is otherwise unchanged, except that a session a local person's passkey made is not honoured there.

What landed:

- **Verification with `github.com/go-webauthn/webauthn` 0.18.2.** The relying party is the site's host. User verification is required, a discoverable passkey is asked for, attestation is not, and the algorithms offered are EdDSA, ES256 and RS256. Before the library compares anything the gateway requires the answer's origin to be the site origin as one exact string, so a subdomain, another port, another scheme or other letter case is refused.
- **The passkey record,** `/var/lib/open-habitat-gateway/local-identities.json` (0600, replaced atomically): per local subject the display name and the passkeys' credential ids, public keys, flags, counters, labels and times. No secret is in it.
- **Ceremonies in memory,** beside pending OAuth flows: single use, five minutes, bound to a purpose (sign-in, verification, add, setup, recovery) and to the browser that began one by a flow cookie, under the per-peer rate limit of sign-in starts and a cap of 4096. A ceremony is used up before its answer is looked at.
- **Owner setup from root's link.** The page describes the link, checks account names with the broker, and begins a ceremony with the chosen account name and display name. The gateway mints the `local:<id>` (16 random bytes, which are also the passkey's user handle). When the passkey comes back verified the gateway writes the owner's role and the passkey, marked pending, and only then redeems the grant. The browser lands signed in.
- **Recovery** adds a passkey to the account the grant names and removes the old passkeys the page names, ending their sessions. It works for an owner the gateway has no record of: the record starts again from the grant's subject, and only the display name is asked.
- **Sign-in** goes through the broker's `ensure` and `authorize` exactly as a GitHub sign-in does, so the sockets come up, and withdrawal, a deny and root's revocation refuse a passkey too. A local person's `ensure` carries no name and no limit.
- **Sessions** have method `passkey`, the credential that made them, and a passkey time. A device-link session inherits the credential and not the time.
- **Add, rename, revoke.** Adding or revoking needs a passkey assertion made in the same session within 10 minutes; otherwise the route answers `passkey_verification_required`, or `passkey_sign_in_required` for a device-link session. A verification route makes a new assertion with any of the person's passkeys. Renaming needs none. The last passkey cannot be revoked. Revoking the passkey in use clears the cookie and says `signed_out`.
- **The owner role** is a designation whose actor is `root`. Host apply leaves designations alone, the access list shows this one as the server's, a browser administrator's revocation is refused as root's, and root's role operations end it or take it over.
- **`Permissions-Policy`** switches the browser's passkey API off on the editor and view origins.
- **Contracts.** `passkeys.schema.json` with examples; `account-session` takes provider `local`; a session's method may be `passkey`.
- **Journal.** `passkey_sign_in`, `passkey_verify`, `passkey_register`, `passkey_revoke` and `sign_in_link`, with fixed reasons, the account name and a 12-character fingerprint of the credential.
- **Operator guide, `internal/AGENTS.md`, `licenses/DEPENDENCIES.md`** carry the record file, what to do when it is lost or damaged, the rules the code cannot show, and the new modules.

### What slice 6 calls

All are `POST` with JSON on the app origin, need the `Origin` header to be the site origin, and are described in `contracts/v1/passkeys.schema.json`. Routes of a signed-in person also need the CSRF header.

- `/auth/setup/describe` `{secret}`: `kind`, `expires_at`, and for a setup `suggested_account`, for a recovery `account`, `display_name` (empty when the gateway has no record) and the `passkeys` to offer for removal.
- `/auth/setup/name` `{secret, account}`: `state` (`free`, `taken`, `invalid`) and `alternatives`.
- `/auth/setup/begin` `{secret, account, display_name}` for a setup, `{secret}` for a recovery (with `display_name` exactly when the description's was empty): `ceremony` and `options` for `navigator.credentials.create`.
- `/auth/setup/finish` `{ceremony, credential, name?, remove?}`: `signed_in`. False means the link was used and the passkey stored but the sign-in did not finish; the page then offers the ordinary sign-in.
- `/auth/passkey/sign-in/begin`, then `/auth/passkey/sign-in/finish` `{ceremony, credential}`: 204 and the session cookie.
- `GET /auth/passkeys`: the list, `session_method`, and `change`: `allowed` (with `verified_until`), `verification_required` or `sign_in_required`.
- `/auth/passkey/verify/begin` and `/finish`: a new assertion in this session; `verified_until`.
- `/auth/passkeys/add/begin` and `/finish` `{ceremony, credential, name?}`, `/auth/passkeys/rename` `{id, name}`, `/auth/passkeys/revoke` `{id}` (`signed_out`).
- Error codes: `passkey_rejected` (any answer that did not verify), `passkey_challenge_unavailable` (expired, used, another browser's or another purpose's), `passkey_verification_required`, `passkey_sign_in_required`, `last_passkey`, `passkey_not_found`, `passkey_limit`, `sign_in_link_invalid`, `sign_in_link_expired`, `sign_in_link_used`, `account_name_unavailable`, `account_name_invalid`, `display_name_mismatch`, `account_unavailable`, `temporarily_unavailable`.
- `credential` is the result's `toJSON()` reduced to the members the schema names. The gateway ignores extension outputs.
- The link's address, `/setup`, is not a route the gateway serves yet. Slice 6 adds it with the page.
- The browser still assumes a GitHub session in places: its session reader (`web/src/app/pi.ts`) accepts only provider `github`, and the session list labels every method but `github` as a device link.

### Decisions for later review (slice 5)

- **Sessions of the other source are not honoured** (the question slice 3 left). Every session lookup checks the installation's source: on a `local` site only a local person's session whose passkey is in the record, on a `github` site only a GitHub person's. The records are not deleted; they are refused where a cookie is read and where a device link checks its parent, and expire on their own. The alternative was to drop them when the store is loaded, which would have made loading the session store depend on the passkey record.
- **A local person's session is checked against the passkey record on every request,** not only removed when a passkey is revoked. Revocation therefore takes effect with one write. The session records are removed right after, which ends relays, terminals and editor sessions; if that write fails they still leave memory. The cost is one map lookup per request.
- **A passkey is stored pending before the grant is redeemed,** as the ADR asks, and a pending passkey signs nobody in. What decides an owner setup whose reply was lost is the broker's ledger: the subject was minted for that one redemption, so an account under it means the redemption committed. The gateway asks at once, and if it cannot, the owner's next sign-in with that passkey asks again.
- **A setup with no account is dropped at once only when the broker itself refused the redemption, and otherwise after 32 minutes.** A request the gateway sent can wait in the broker's socket and be served after the gateway gave up on it, also across a gateway restart, for as long as the grant lives (30 minutes). Until then the pending passkey and role stay, inert. The ADR's "dropped at the next start" would have lost an owner the broker went on to create. A retry in the meantime uses a new subject, so nothing is blocked.
- **A recovery whose reply is lost adds no passkey.** Nothing later can tell it from another holder's use of the same link, so the pending passkey becomes the person's only on the broker's reply to the request that redeemed. The cost is a used link and one more `host sign-in-link`. Storing first still matters: a record that cannot be written leaves the link usable.
- **The role is written before the passkey.** A stop between the two leaves a role for a subject without an account, which is dropped when the next link is described. The other order could leave an owner without the role.
- **The owner's role reads as `operator` in the access list,** with no actor. The alternative was a third role source on the wire. The contract's `actor` is a person's id, and "the server gave this" is what the page already says for root's roles.
- **The session store keeps its version and the key `github_at`.** The ADR proposed generalizing `githubAt` to `authAt`. The field is renamed in the code; the stored key keeps its name so that an upgrade signs nobody out. `credential` and `passkey_at` are new optional keys.
- **The setup link's secret is held in the ceremony's memory** for at most five minutes, so that the finish request does not carry it again. It is never stored or logged.
- **A ceremony has its own flow cookie** (`__Host-agent-host-passkey`, `SameSite=Strict`), not the OAuth one, and an id in the body.
- **Unsolicited extension outputs are ignored,** not refused as the library does by default. Password managers send them, and nothing is decided from one.
- **A counter that stands still refuses as one that goes backwards does,** following the library and the specification. The ADR said "goes backwards". Both mean a copied or replayed key; a synced passkey reports 0 and is not held to one. The stored counter only moves forward.
- **A damaged passkey record stops the gateway** (`invalid_local_identity_state`), as a damaged administration record does. A missing one is an installation nobody has set up. The alternative, starting with an empty record, would silently take every local person's way in and let the next write replace the evidence.
- **A `local` site needs `localhost` or a name of at least two labels, in lowercase.** Slice 3 allowed single-label hosts. The passkey library refuses them as a relying party, so `host check` and the gateway now do too; otherwise a site would apply and its gateway would not start. The rule is still written twice, and the gateway's copy is tested against the library.
- **A recovery description names the Linux account and lists the passkeys' labels** to whoever holds root's link. The terminal showed the account to the same reader, and the page needs the list to offer removal. It is the one reply that names an account.
- **A recovery excludes no existing passkey.** The person may be replacing one on the very authenticator that holds the old one. Adding from Settings does exclude them.
- **Any of the person's passkeys verifies a session,** and the session stays the one its own passkey made: revoking that passkey still ends it.
- **The last-passkey refusal comes before the verification requirement,** as the prototype shows it.
- **A new passkey's label is what the page sends, else the coarse device label** the session list already uses. The list also carries the authenticator's AAGUID and whether the passkey can be and is synced, for the page's kind line.
- **A person has at most 20 passkeys,** and the record at most 1024 people. The bound is on passkeys that sign in: a recovery's pending passkey waits beside them, so a person at the bound can still be recovered by removing at least one.
- **Link routes spend the per-peer bucket of sign-in starts and get the token back once the broker accepts the secret.** Guessing is limited to 8 a minute per peer; the holder of a live link is not slowed by checking names as they type.
- **The first login is owed until a sign-in gives it.** The setup request gives it when it gets that far; otherwise the first sign-in that reaches the daemon does. A gateway stopped between the two can give the site keys twice, which the give routes take as already current.
- **The display name is set at setup and nothing changes it yet.** Slice 6 can add a route if the page needs one.
- **The dependency moved three existing modules forward** through its module graph: `golang.org/x/net` 0.46 to 0.58, `golang.org/x/text` 0.30 to 0.42 and `go.yaml.in/yaml/v3` 3.0.4 to 3.0.5. New in the graph: `fxamacker/cbor`, `x448/float16`, `go-viper/mapstructure`, `golang-jwt/jwt`, `tinylib/msgp`, `philhofer/fwd`, `google/go-tpm`, `go-webauthn/x`, `golang.org/x/crypto`. All are MIT, BSD-3-Clause or Apache-2.0.
- **The upgrade's preservation proof does not cover the passkey record.** `host upgrade` digests `sessions.json` and `administration.json` across its maintenance window. Adding the third file is a change to the upgrade operator and belongs with slice 7, which exercises a `local` installation on a VM.

### Review (slice 5)

The slice is the authentication core, so it got an independent `/llm-review` at critical rigor (finder `gpt-6-astra`, verifier `claude-fable-5-2` in a fresh thread, two model calls) and `/assess-findings`. Three findings, all confirmed against the code and all fixed in this change; nothing was dropped and no follow-up issue was filed.

- **A pending owner setup could be dropped while its redemption could still commit.** A lookup that found no account deleted the pending passkey and role, although the request might still be waiting in the broker, also for a gateway that had restarted. The broker could then create an owner with neither. The first fix kept such a setup for five minutes. The verifier showed that bound was wrong: the broker's socket is systemd's, a request sent while the broker is not accepting is served with a full budget when it next accepts, and only the grant's expiry bounds that. The setup is now kept for the grant's lifetime and a redemption's budget, held to the broker's figure by a test, and dropped at once only on the broker's own refusal.
- **A recovery was refused for a person with 20 passkeys,** whatever it removed, so an owner at the bound could not be recovered at all. The bound is now on what the person is left with.
- **A passkey record that was replaced but could not be synced reported an error,** and revocation then left the passkey's open terminals and editor sessions connected. Revoking, recovering and adding now go by the record in force, and open relays, shared conversations and editor sessions check that their session is still honoured.

The verifier was asked one question about the boundary on the fixed code and found no way through it: nobody without a passkey that verifies against the person's stored credential, or the secret of a live grant, gets a session, an active passkey, the administrator role or a change to another person's passkeys. It checked the ceremony binding, the library's verification at this version and the gateway's own origin check, both kinds of pending passkey, the role grant, device-link sessions, sessions of the other source and races on the gateway's lock. It also confirmed that the new journal events carry no secret, challenge, credential id, subject or typed name; after its remark an accepted setup names the account from the broker's reply, which must equal the one the holder chose.

`/assess-findings` rates all three failures rare, which by its rules would not earn a fix. They were fixed because the brief asks for every confirmed finding in this slice to be fixed.

Left as it is:

- The first finding's race was argued from the transport and locking code and one kernel observation, not reproduced end to end.
- No test injects a directory sync that fails after the rename.
- Administrative events outside this slice (designation, admission, revocation) record a `subject`, which for a local person is `local:<id>`. Slice 1 carried local subjects into them; the rule that the id is never shown is about what people see.
- Recovery does not restore the owner's role. If the administration record is lost, root grants it with `admin role update`.

**Not run:** the web checks, since the worktree has no web dependencies installed and the only change under `web/` is the regenerated contract file, which `scripts/check-generated.sh` covers; the browser suite and the VM scenarios, which belong to slices 6 and 7; a real browser or authenticator, since the tests drive the routes with a synthetic one. The whole Go area ran once after the dependency change; the gateway, CLI, subject, diagnostic and host packages, the contracts area and the generated check ran again on the final code.

## Slice 6: browser setup, sign-in and passkey settings

The production browser now uses the slice-5 routes. First setup stays one page: root creates one link; its holder confirms the suggested account and display name, changes an occupied account name when needed, creates one passkey and enters Habitat. It adds no recovery choices, key-management step or GitHub step. Recovery appears only for a recovery grant; key management lives in Settings › Sign-in. The accepted prototypes are unchanged.

What landed:

- `/setup` serves the application shell only on local sites. The fragment secret is removed from the address immediately and held only in the mounted flow. Setup checks the suggested name with the broker and offers its free alternatives; it never claims an existing account.
- The signed-out page reads the site's source before offering either passkeys or the existing GitHub sign-in. An unavailable or malformed source never falls back to GitHub. The local session reader accepts the existing local contract, and local onboarding skips GitHub profile and repository selection.
- WebAuthn uses the browser's native ceremony, bounded schema-validated replies and whitelisted credential fields. Setup finishes directly after creation. Interrupted ceremonies are retryable; expired or used links explain that root must make a new link. A failed recovery finish starts a fresh ceremony rather than reusing its consumed answer.
- Settings lists, adds, renames and revokes keys. Recent verification is checked by the gateway and shown in-card when required. Device-link sessions cannot add or revoke; the last key cannot be removed. Removing the current key signs out and explains that Habitat cannot erase the password manager's copy. Device-session labels distinguish passkeys from device links.
- Finnish and English copy, narrow layouts and Explain cards use the existing design system. Local sites do not offer the unavailable GitHub connection or GitHub admission controls; existing GitHub flows remain.

### Decisions for later review (slice 6)

- **First setup has one primary action, not a wizard.** The suggested account also prefills the display name so the person edits it only if desired. With no root-provided suggestion, a name must be entered. A collision still needs a free account choice; it never silently adopts the SSH account. No new setup endpoint or authority is added.
- **The successful setup redirects into the ordinary app.** Existing AI/integration onboarding may still be necessary when the installation supplies no usable AI configuration; this slice adds no new onboarding steps. Recovery and passkey settings are not inserted into that path.
- **A local conversation-link login uses the existing draft preservation and restore route.** Reloading its original `/new/` path would lose the draft startup had already taken out of the fragment.
- **The browser fixture uses the real gateway and WebAuthn with a synthetic broker and daemon.** Its deterministic initial user handle binds only that fixture's synthetic owner. This proves browser/gateway behavior, not root account creation or separate Unix-user isolation.

### Review and evidence (slice 6)

Critical-risk independent review: finder `gpt-6-astra`, verifier `gpt-6.1-sol`, followed by `/assess-findings`. The first Claude invocation failed without output; the independent fallback completed. All three findings were confirmed and fixed: recovery reused a consumed ceremony, local onboarding's Back could enter GitHub repositories, and local sign-in could lose a conversation-link draft. The verifier traced the repaired paths and found none of those defects remaining. Assessment: three FIX, none dropped or deferred; no follow-up issue was needed.

Focused evidence:

- `test-focused.sh --area web`: formatting, types, 285 test files / 2451 tests after source-branch integration.
- `test-focused.sh --area go --go-package ./internal/gateway`: passed, including the local-only setup shell.
- Browser selection: `local-sign-in`, `account-settings`, `pi-onboarding-host`, `conversation-links` and `server-access`: 49 cases passed. The local spec also passed three repetitions with two workers and reply jitter (39 cases). Integration preserves main's new error boundary around setup; both `lab-phone-render-loop` cases also passed.
- Local journeys use Chromium virtual authenticators: occupied name, setup with the suggested display name, second browser, canceled assertion and retry, add/rename/revoke, old-session invalidation, last-key guard, stale verification, device-link restrictions, used/expired links, recovery retry and conversation draft preservation.
- Setup and settings axe checks cover Finnish/English, light/dark and widths 1440/390: eight variants. Synthetic captures were inspected at both widths; Explain cards fit and clicking the add control in Explain mode starts no ceremony. Captures and raw logs are private worker evidence, not public attachments.

The initial test runs exposed a missing wait for sign-in before navigation and a mobile Explain-test navigation mistake; both test races were fixed before the passing runs. Configured-integration backward navigation was checked from source, not a separate browser journey. No whole browser suite, clean gate, deployment or VM qualification was run.

**Remaining first-login proof:** the synthetic browser journey enters Habitat without GitHub, but this slice does not test a real root-minted link through account creation on an installed local site with a physical or synced authenticator. That is slice 7, together with operator/upgrade evidence. `local-sign-in` remains in progress; slice 7 was not started in that run.

## Slice 7: initial operator-path evidence (previous preserved run)

The operator guide now has a short local-install path, recovery and host-change
instructions, and durable administrator-role recovery. Upgrade preservation
now digests `local-identities.json` beside sessions and administration and can
record its changed/unreadable state in the durable recovery journal. Tests
cover an existing unchanged passkey record, disappearance, change, unreadability,
journal readback and retry by a fresh upgrade owner. This is comparison evidence,
not a backup or automatic restoration of keys.

### Installed first-owner evidence

A development ARM64 package of `b387fda1db318badd7775a84b898a6369d40dbc3`
was installed on dedicated disposable Ubuntu 24.04 ARM64 guests. The required
core and integrations archives were built natively on ARM64 and accepted by
the product manifest verifier. Production `host prepare` and `host apply`
completed; `host check` reported ready. This was not a release cut.

On a second clean guest, a browser with certificate validation enabled and an
isolated trusted test CA completed: root-minted one-time setup link → prefilled
synthetic display name → free account alternative for an occupied name → one
Chromium virtual passkey → authenticated local session. The real broker created
the synthetic account; `/auth/passkeys` returned one key. No GitHub application,
account or token was used. Recovery with old-key removal also passed, followed
by ordinary passkey sign-in after a gateway restart.

The installation supplies no AI credential. Its signed-in page therefore shows
the existing AI-account onboarding, not a ready-to-run conversation. The first
browser script incorrectly expected Settings to bypass that onboarding; its
post-login assertion failed. The corrected test checks the authenticated local
session and stored key, and the complete setup passed on the second clean guest.
A preparation preview on that guest also went stale before execution; a fresh
preview and its approval completed normally.

These installed checks cover the six-slice sign-in build, not the subsequent
upgrade-preservation diff or a live upgrade. No physical or synced passkey was
tested. The isolated test CA was approved for automated acceptance; certificate
errors were never bypassed. Private evidence and synthetic screenshots are
retained outside the product repository. Both dedicated guests are stopped;
the pre-existing guest and its clean checkpoint were left untouched.

### Checks and review

- Final focused `./internal/host` suite: passed.
- Focused contracts area (generation and schema/fixture validation): passed.
- Project-view validator and `git diff --check`: passed.
- Production web build and ARM64 package build: passed for the installed base.
- Independent critical `/llm-review`: finder `gpt-6-astra`, verifier
  `gpt-6.1-sol`; `/assess-findings`: one CONFIRMED/FIX, no dropped or filed
  findings. The first recovery paragraph recommended only `admin role update`,
  whose role is removed by a later apply unless declared in the site. The guide
  now requires the durable site declaration and apply, distinguishing it from
  the lost root designation.
- No whole browser suite, clean gate, installed upgrade or physical-key test.

### Decision pending at the previous handoff (subsequently approved)

No revocation command has been implemented. Ending link admission leaves a
policy choice: should the next root link create a new owner while preserving
the old account/home, or should the revoked owner remain recorded and block
new setup until explicit restoration? The proposed root-local command would
first durably deny and end sessions through root's gateway control authority,
then remove link admission and invalidate the grant under the broker lock,
and use the existing revoked-listener stop. It would refuse while site.json
still admits the subject. Neither the browser nor the gateway would acquire
link-admission mutation authority.

The parent escalated that choice to the maintainer; no answer or default policy
was applied. This partial work is preserved on the worker branch, not merged,
and the issue remains in progress. Completing revocation requires the decision,
implementation and its authorization review/tests, then installed qualification
of the resulting final build. A human passkey trial also needs a deliberately
arranged trusted HTTPS route from the chosen physical browser; no link secret
has been retained or handed out for such a trial.

## Slice 7 continuation: approved owner replacement

The maintainer approved preserving the old Linux account and files while ending
its Habitat admission/sessions and allowing the next setup link to create a
new owner. The two preserved operator-path commits were restored in order.

`host owner revoke <local:subject> [--dry-run]` implements that decision. It
requires root and a local-sign-in site, targets the exact old subject, refuses
another admission source, durably denies gateway access before publishing the
broker-local removal, invalidates the outstanding recovery grant, and reuses
the existing revoked-listener stop. It never gives the gateway an operation
that removes link admission. Retry names the old subject, so a replacement's
session and new recovery link survive. The operator guide covers the command
and preserved native account, alongside installation, recovery and host changes.

### Final installed ARM64 qualification

Product commit `bea8d5a09` was packaged as `0.0.0-local-owner` for ARM64.
The unchanged production web assets and native ARM64 runtime archives came from
the previously verified six-slice build; a new successor manifest authenticated
the new binaries, the exact predecessor and every product file. This was a
private disposable test build, not a release or publication.

On the separate automated Ubuntu 24.04 ARM64 guest, production `host upgrade`
staged and activated that successor. The passkey file's SHA-256 stayed equal
across maintenance, the existing browser session survived, and its virtual
passkey signed in again after cookies were cleared. The first staging attempt
correctly refused without explicit interruption approval; the authorized retry
included it for this disposable guest's synthetic work.

On that installed successor, root revocation ended the active browser session
and unused recovery link and left the daemon service and daemon/agent/guest
sockets inactive. The old account could still read its unchanged synthetic home
file. A newly minted link was a setup link, the unchanged browser journey
created a different owner with one virtual passkey, and retrying revocation of
the old subject left the replacement signed in and its recovery target correct.
Final `host check` reported ready. The automated guest and its temporary SSH
forwards were stopped after testing.

### Checks, review and limits

- Focused Go suites: `./internal/provision`, `./internal/gateway`,
  `./internal/host` and `./internal/cli` passed separately.
- Focused contracts checks, project-view validator and `git diff --check` passed.
- ARM64 package build and installed upgrade/replacement checks passed.
- Independent critical defensive review: finder `gemini-3.8-flash`, verifier
  `gpt-6-astra`; no actionable findings. The first finder request timed out,
  the next response was truncated, and a concise continuation supplied its
  conclusion. Local checks refuted its discarded lock-release and broker-head
  hypotheses. `/assess-findings` produced an empty decision table; no issue filed.
- No whole browser suite or clean release gate ran. No physical or synced
  authenticator behavior is inferred from the virtual-authenticator results.
- Private logs, review/assessment and synthetic screenshot are kept outside
  product Git under the run's private worker-results directory.

A separate fresh manual-trial guest was installed with the previously verified
six-slice build and passes `host check`. It remains unclaimed, contains no real
provider credentials, and no setup link has been minted. Its private browser
route and trusted external TLS still need explicit infrastructure/device
approval; a prepared guest alone is not manual-browser acceptance. The routing
question expired unanswered after escalation, so the declared default was taken:
prepare the guest only and arrange the route/device separately. No permission
was inferred. Both test guests are stopped; the manual one remains unclaimed.
