# IPRally: remote MCP with per-person OAuth

## Lyhyesti

IPRally liitetään samalla tavalla kuin Atlassian ja Trello: Habitat kirjoittaa
ihmisen omaan Pi-asetukseen IPRallyn MCP-palvelimen (`https://mcp.iprally.com/mcp`),
ja Pi:n oma MCP-kirjautuminen hoitaa OAuthin, tallentaa tunnisteet ihmisen
kotihakemistoon (`~/.pi/agent/mcp-auth.json`, 0600) ja uusii ne. Jokainen
kirjautuu omalla lisensoidulla IPRally-tilillään; ihmisten välillä ei ole
yhteistä tunnistetta, palvelua eikä välimuistia, koska jokainen tiedosto on
ihmisen omalla Unix-tunnuksella.

IPRallyn kirjautumispalvelin (Auth0) tukee kaikkea, mitä Pi tarvitsee: PKCE,
Pi:n Client ID Metadata Document (pi.dev julkaisee IPRallylle oman asiakasdokumentin)
sekä dynaaminen rekisteröinti varalla, ja `offline_access` antaa uusimistunnisteen.
Ylläpitäjän ei tarvitse rekisteröidä sovellusta eikä asettaa mitään.

Selaimessa kirjautuminen kulkee tutun "liitä paluuosoite" -polun kautta: IPRallyn
sivu ohjaa lopuksi osoitteeseen `http://127.0.0.1:<portti>/callback/…`, joka ei
aukea ihmisen koneella, ja ihminen kopioi osoitteen takaisin Habitatiin. Paluu
sovelluksen julkisen osoitteen kautta olisi sujuvampi, mutta se antaisi
yhdyskäytävälle uuden tehtävän (vastaanottaa kolmannen osapuolen valtuutuskoodi ja
viedä se oikean ihmisen daemonille). Se on arkkitehtuurimuutos, joten ehdotan sen
erikseen alla; tämä toteutus ei tarvitse sitä.

Asetukset › Integraatiot näyttää nyt jokaiselle Pi:n MCP-yhteydelle (myös
Atlassianille ja Trellolle), mihin asti pääsy on voimassa ja uusiutuuko se
itsestään. Jos IPRally hylkää uusimisen, Pi poistaa tunnisteet ja kortti näyttää
"Kirjautuminen vanhentunut" ja Kirjaudu uudelleen -painikkeen. Agentin ohje käskee
silloin lopettamaan ja ohjaamaan ihmisen asetuksiin; Pi ei koskaan aloita
kirjautumista itse.

IPRally on kokeellinen ominaisuus (`iprally-connect`), kuten Atlassian ja Trello
olivat aluksi. Oikealla lisenssillä tehtävä kirjautuminen jää pilottikäyttäjälle.
Airtable sopii samaan polkuun; se tuo lisäksi tasot ja kirjoitukset (alla).

## What was observed (read-only, 2026-12-01)

Unauthenticated `initialize` to `https://mcp.iprally.com/mcp` answers 401 with
`WWW-Authenticate: Bearer resource_metadata="…/.well-known/oauth-protected-resource/mcp"`.
That metadata names `https://login.iprally.com/` as the authorization server and
`scopes_supported: ["offline_access"]`. The authorization server's metadata
(an Auth0 tenant) has `authorization_endpoint https://login.iprally.com/authorize`,
`token_endpoint …/oauth/token`, `registration_endpoint …/oidc/register` (DCR),
`client_id_metadata_document_supported: true`, `token_endpoint_auth_methods_supported`
including `none`, PKCE `S256`, `revocation_endpoint …/oauth/revoke`, and no
`authorization_response_iss_parameter_supported`.

The shipped Pi (1.5.2, `@earendil-works/pi-mcp`) then signs in as a public
client with the server-specific Client ID Metadata Document
`https://pi.dev/oauth/M-aqmDH-ODHi/client.json`, which pi.dev serves with
`redirect_uris` `http://127.0.0.1/callback/M-aqmDH-ODHi` and the `localhost`
variant. Habitat's pasted-redirect validator already admits that path shape.
Pi stores tokens under `mcp__open_habitat_iprally|https://mcp.iprally.com/mcp`,
serializes refresh across processes with a per-key lock file, and on
`invalid_grant` drops the tokens (keeping the client), which is what makes a
refused renewal visible as `login_expired`.

IPRally's own help centre (connect / personal setup / what you can do /
troubleshooting articles) adds: OAuth 2.1 + PKCE, DCR supported, a
Professional or Lite licence plus an MCP permission a company administrator
grants, a per-user rate limit, read-only tools (`searchPatents`,
`booleanSearch`, `getPatentDocument`, `readIprallyDoc`, `listSavedItems`,
`listSavedItemDocuments`, `getAgentRunReport`, and `sendFeedback`, which sends
a message to IPRally), queries not stored, no stated token lifetime, and
"reconnect" as the remedy for an expired session.

Not verifiable without a licensed sign-in, and left to the pilot: that Auth0
accepts the pi.dev document with a loopback port it does not list (RFC 8252
port variance), that the `resource` parameter yields an access token the MCP
server accepts, and the real access/refresh lifetimes. If the document route
fails, the fallback is one field: `oauth.clientRegistration: "dcr"` in the
entry Habitat writes, which IPRally documents as supported.

## Qualification against the brief

| Criterion | Result |
| --- | --- |
| Sign-in from the browser on a multi-person server | Yes, through the shipped pasted-redirect journey (ADR 0026). The person opens IPRally's page, signs in, and pastes the loopback address back; the daemon checks host, port, path and state before handing it to the waiting Pi. |
| Callback through the app's public origin | Not in this slice; proposed below as a separate architecture decision. |
| No shared tokens between people | Yes by construction: configuration and credentials live in each person's home, written by their own daemon under their UID; status reads only the exact name+URL key. Tested with two homes. |
| Refresh | Pi's own, with its cross-process refresh lock; Habitat never refreshes or copies a token. Renew in Settings asks Pi first to refresh and only shows the browser step when IPRally refuses. |
| Expiry visible | New `sign_in` on Pi MCP accounts (`expires_at`, `renews`), read without refreshing. Renewable and ended reads as "Renews when used"; refused or unrenewable reads as `login_expired` with Sign in again. |
| Fail-closed when expired | Pi never starts a browser flow from a tool call; it fails with an authorization-required error, and the skill tells the agent to stop and send the person to Settings. Nothing is retried with an old token. |

## The shared kind

The "remote MCP with per-person OAuth" kind already existed as `piMCP`
(`internal/daemon/integrations/pi_mcp_linux.go`), used by Atlassian and
Trello. This work made it general enough for a provider that is not
Atlassian's:

- the relayed authorization endpoint is per provider (it was fixed to
  `auth.atlassian.com/authorize`), so only that provider's page reaches the
  browser;
- a provider without a write level (`write` empty) offers no level choice and
  refuses `full`; one whose scopes say nothing about access (`known` empty)
  lets `access` decide from the grant alone;
- `SignInEntry` reports each connection's stored expiry and refresh-token
  presence, and the card shows it for every Pi MCP provider.

IPRally is `iprally_linux.go`: one connection (`open_habitat_iprally`), scope
`offline_access`, service `patents` (read), and the agent text in the
personal-data skill.

The Microsoft-style area relay is not used. It earns its cost when calls must
be filtered or guarded (an approval question, refusal from workers). IPRally
has no writes; its one outward tool, `sendFeedback`, is kept to the person's
ask by the skill. A direct Pi entry also means Taskfleet workers and terminal
Pi reach IPRally, which is fine for search.

## Proposed follow-up: callback through the public origin

A redirect `https://<app origin>/oauth/mcp/callback` would spare the paste. It
needs: a per-person DCR client (the pi.dev document lists only loopback
redirects), a gateway route that accepts a third-party code and forwards it
only to the authenticated session's own daemon, the daemon matching it to its
waiting attempt by state, and Pi's "application callback route" mode
(`completeMcpSignIn`) instead of its loopback listener. The gateway would then
carry provider authorization codes, which it does not today; root `AGENTS.md`
treats that as an authority change for Jari to decide. Recommendation: decide
it once for all Pi MCP providers after the IPRally pilot shows whether the
paste is a real obstacle.

## What Airtable adds on this path

Airtable's official MCP (`https://mcp.airtable.com/mcp`) fits the same kind:
DCR, PKCE, a pasted loopback redirect, Pi's store and refresh. It adds:

- levels: read (`data.records:read schema.bases:read …`) and, per Jari's
  decision, record writes if they come with the same effort; `write` and
  `known` then carry Airtable's scopes, and `access` maps them as Trello's does;
- its own authorization endpoint in `authorize`;
- Airtable rotates refresh tokens and can revoke a grant on duplicate refresh,
  which Pi's per-key refresh lock already serializes;
- guarded calls only if a later decision asks for an approval question; Jari
  decided none for a single-record change, so the first slice needs no area
  relay either. If guarded writes return, they need the Microsoft relay
  pattern (`internal/msmcp`), not this direct entry.

## Sources

- `https://mcp.iprally.com/.well-known/oauth-protected-resource/mcp`
- `https://login.iprally.com/.well-known/oauth-authorization-server`
- `https://pi.dev/oauth/M-aqmDH-ODHi/client.json`
- `https://help.iprally.com/en/collections/19695158-mcp-model-context-protocol`
- `https://www.iprally.com/mcp-api`
