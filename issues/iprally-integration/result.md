# IPRally integration result

## Delivered

- **Qualification and route** in [design.md](design.md) (Finnish "Lyhyesti"
  first): read-only discovery of IPRally's MCP and Auth0 metadata, how the
  shipped Pi signs in to it, the criteria table, and the proposed follow-up
  for a callback through the app's public origin.
- **Shared kind.** The native Pi MCP provider (`pi_mcp_linux.go`) now takes a
  per-provider authorization endpoint (only that page is relayed to the
  browser), supports providers with no write level and providers whose OAuth
  scopes say nothing about access, and reports each connection's stored
  sign-in expiry (`sign_in`: `expires_at`, `renews`) without refreshing.
- **IPRally** (`iprally_linux.go`): one connection per person,
  `open_habitat_iprally` → `https://mcp.iprally.com/mcp`, scope
  `offline_access`, service `patents` (read). Connect, renew (Pi refreshes
  first, browser only if IPRally refuses), disconnect, status and expiry in
  Settings › Integrations, behind the experimental switch `iprally-connect`.
- **Agent text** in the generated personal-data skill: what IPRally does
  (similarity search from a description or publication, Boolean search,
  full documents with claims, family and citations, saved collections,
  search cases, projects and agent runs, IPRally's own workflow docs), how to
  search well, the rate limit, confidentiality of unpublished inventions,
  `sendFeedback` only on the person's ask, results as research input and not
  legal advice, and to stop and send the person to Settings when the sign-in
  has expired.
- **Card**: until-when line for every Pi MCP connection; an ended access Pi can
  renew reads "Renews when used" instead of "state could not be found out" and
  offers Sign in again; no "add another" for IPRally; IPRally's administrator
  request (licence and MCP permission). Explain cards IP01–IP05.
- **Contract**: `iprally` provider, `patents` service, address
  `open_habitat_iprally`, optional account `sign_in`; examples and negative
  cases updated; gateway removal counts accept `iprally`.

## What a person does to sign in

1. Turn on **Kokeelliset ominaisuudet › IPRally** in Settings.
2. Settings › Integrations › IPRally › Connect, then **Continue: IPRally**.
3. Sign in on IPRally's page with their own IPRally account (Professional or
   Lite licence with MCP access granted by their company's IPRally admin).
4. The browser then fails to open `http://127.0.0.1:…/callback/…`; copy that
   address from the address bar, paste it into Habitat and press Connect.
5. When the card later says **Kirjautuminen vanhentunut**, press **Kirjaudu
   uudelleen**; if IPRally still accepts the stored renewal, no page opens.

## What the operator configures

Nothing. No OAuth application is registered (Pi identifies with its Client ID
Metadata Document; IPRally also allows dynamic registration). The server needs
outbound HTTPS to `mcp.iprally.com` and `login.iprally.com`. The company's
IPRally administrator grants MCP access per user and, for single sign-on,
asks IPRally to set up the domain.

## Checks run

- `./scripts/test-focused.sh --area go --go-package ./internal/daemon/integrations`
  (race): pass, including the new IPRally tests (own-home configuration and
  0600 file, only IPRally's authorization host relayed, two people's homes
  never cross, expiry/renewal states, renewal by refresh vs browser step,
  non-OAuth entries claim no renewal, skill text) and the full personal-data
  skill test.
- `--go-package ./internal/gateway`: pass. `--go-package ./internal/daemon`:
  pass on a clean run; one earlier run, made concurrently with another Go
  package run, failed in a test whose name the truncated log did not keep, and
  did not reproduce.
- `--area contracts`: generation clean, contracts valid.
- `--area web`: lint, typecheck, unit and component tests pass (new
  `IPRallyIntegration.test.tsx`).
- Browser, `OH_BROWSER_WORKERS=2`: `iprally-connect.spec.ts` (new; hidden until
  switched on, no level, IPRally host and scope, connect, `sign_in` shown, no
  second connection, no credential in the listing, axe on dialog and card,
  removal), `trello-connect.spec.ts`, `settings-experimental.spec.ts`: 6/6 pass.
- Independent review: `/llm-review` (finder gpt-6-astra, verifier
  claude-fable-5-2) found one confirmed should-fix (a disabled or
  alternative-auth entry advertised as renewable); fixed with a test.
  `/assess-findings`: 1 FIX, applied.

Not run: a live IPRally sign-in (needs a licensed account; left to a pilot
user), the whole browser suite and the clean gate (out of scope by brief),
and distinct-kernel-UID isolation (tests separate homes by directory).

## Decisions for later review

| Decision | Alternatives | Why |
| --- | --- | --- |
| Pasted loopback redirect now; public-origin callback proposed separately (parent agreed) | Build the gateway callback now | The gateway would start carrying provider authorization codes, an authority change for Jari; the paste works today on every Pi MCP provider |
| Pi's default client identity (Client ID Metadata Document) | Force `clientRegistration: "dcr"`, which IPRally documents | Same identity as Atlassian and Trello, no Auth0 client created per sign-in; DCR is a one-field fallback if the pilot shows Auth0 refusing the document |
| Direct Pi MCP entry, no area relay | Microsoft-style relay with a tool allowlist | IPRally has no writes; the relay earns its cost only for guarded calls. `sendFeedback` is kept to the person's ask by the skill text |
| One IPRally connection per person | Several, as Trello | IPRally access is one licensed seat per person |
| Experimental switch `iprally-connect` | Ship visible | Product convention for new integrations (Atlassian, Trello); live sign-in not yet verified |
| Expiry shown for all Pi MCP providers | IPRally only | Same native state and the same "state could not be found out" confusion for Atlassian and Trello |
| Requested scope `offline_access` only | Add `openid profile email` to show the account | The protected-resource metadata lists only `offline_access`; identity display is not needed to search |

## Evidence

No screenshots were taken. Review artefacts are local scratch:
`history/review-iprally-integration.md`, `history/assessment-iprally-integration.json`.
