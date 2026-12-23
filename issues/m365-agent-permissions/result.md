# Protected Microsoft connections: state after round 1

Written so that the next round can start from this file alone.

## What works now

A person's Microsoft login lives in their secrets companion, and their agent gets typed operations instead of the login. End to end on synthetic Entra and Graph, under real separate Linux UIDs: connect, find a site, list a SharePoint library, turn file reading off, and the same call is refused from a relay, a detached worker-like relay and a program that speaks to the socket itself, also after a restart, without a single connection to Microsoft. Another UID never reaches the connection.

There is **no Settings card yet** (round 2) and nothing is reachable by default:

- the installation has no approved application until root writes one file (below), and
- the agent's MCP entry appears only with the person's `microsoft-protected` experiment, whose catalogue entry arrives with the card. Until then nobody can switch it on in the product.

Existing Microsoft connections, levels, sync and folder pins are untouched. There is no import from them and no fallback to them.

## How it is put together

| Part | Where |
|---|---|
| Closed table of Graph effects, projection, `/me` check | `internal/secrets/microsoft_graph_linux.go` |
| Connections, gate, policy, rotation, references | `internal/secrets/microsoft_host_linux.go`, `microsoft_store_linux.go` |
| Use socket `/run/oh-egress/<person>/microsoft.sock`, control route | `microsoft_use_linux.go`, `microsoft_control_linux.go` |
| One-shot MSAL child | `runtime/profiles/integrations/microsoft-protected*.mjs`, run by `microsoft_msal_linux.go` |
| Settings routes, OAuth callback | `internal/gateway/microsoft_protected_linux.go`, contract `microsoft-protected.schema.json` |
| Approved applications, client assertions | `internal/gateway/microsoft_apps_linux.go`, socket in `internal/cli/microsoft_apps_linux.go` |
| Agent tools `list_connections`, `find_sites`, `list_libraries`, `list_library` | `internal/msgmcp/microsoft_linux.go` |
| MCP entry that follows the experiment | `internal/daemon/integrations/microsoft_protected_linux.go` |

Every call passes: policy, token (refreshed if spent), the gateway's current application for a still admitted person, then policy again at a gate. A policy change, disconnect or replacement sign-in closes that gate, cancels what is in flight and waits, until earlier answers have been written to the agent, before it answers. A call from before a change does not revive when the switch comes back on. One switch exists, `files_read`; it starts off.

## What the installer must add

- **No unit, socket unit, tmpfiles or sysusers change.** The gateway creates `/run/open-habitat-site-services/microsoft.sock` in a runtime directory it already has, and the companion creates its use socket in the broker's existing use directory.
- The rebuilt **integrations profile**: it gains `bin/microsoft-protected`, and `host apply` adds that name to `tools` in `/opt/open-habitat/integrations.json`. A release without it is refused as an installation target.
- Only where the experiment is tried: `/var/lib/open-habitat-gateway/microsoft-apps.json`, owner `open-habitat-gateway`, mode `0600`, one link:

  ```json
  {"version": 1, "apps": [{"tenant_id": "<directory GUID>", "label": "<name people see>", "client_id": "<application GUID>", "certificate": "<PEM>", "private_key": "<PEM>"}]}
  ```

  One entry per target tenant; a shared multi-tenant registration is repeated for each tenant it may serve. GUIDs in lowercase, RSA 2048 or longer. The gateway reads it at every use, so an edit needs no restart, and an unusable file means no applications. Write a new file beside it and rename it into place. For certificate rotation upload the new certificate to Entra first, then replace the file, then remove the old certificate from Entra.

## Proof

- `./scripts/test-microsoft-protected-uids.sh`: product binaries with the race detector and pinned MSAL, as four UIDs in a networkless container. Beyond the paragraph above it covers: a refresh token that only its newest value redeems, across restart; the companion killed after Microsoft rotated and before it heard so (fresh sign-in needed, no second try, the person's choice kept); a withdrawn person, a removed application and a stopped gateway, each refused without a dial; no credential in any process's arguments or environment while a refresh runs, in the logs or in the home; disconnect leaves an empty directory.
- `internal/secrets`, `internal/gateway`, `internal/msgmcp`, `internal/daemon/integrations`, `internal/provision`, `internal/host` package tests, and `microsoft-protected.test.mjs` against the pinned MSAL.
- `internal/daemon` as a whole passes except `TestProcessCatchUpLogic`, which fails the same way on the starting commit's files when run from a worker (its environment leaks into the test) and passes in a clean one. After the rebase `TestScheduleWillNotSendOnSubstitutedPiModel` also fails, on plain `main` as well: its fixture no longer matches the shared fake Pi. Both are filed separately.
- The integrations profile was built and checked sealed (`build-profile-runtime.sh integrations`, `test-integrations-runtime.py`), and a package passed `verify-release.sh`.
- Independent review at critical level: GPT-6 Astra found three ordering defects (a disconnect undone by a sign-in on its way, a call reviving after off and on, a change acknowledged before earlier answers were written). Claude Fable confirmed the fixes and found two narrower ones (a choice restored from behind a closed gate, a sign-in outliving its session) and one doubt about a real response, below. All are fixed, the five defects with a test each.
- Removing the drain, the in-flight cancel, the rotation marker, the start-up check of it, the application comparison or the wait for a running refresh each makes a test fail.

## Limits

- Not run: a real tenant, a real Pi conversation or Taskfleet worker (the relay ran as the same UID in separate process trees, which is all the kernel can tell apart), and systemd's sandbox around the companion and its Node child.
- This limits this connection. It does not stop an agent that has another credential, an owner session in another browser, or files already downloaded.
- Microsoft cannot be asked to forget a request it already accepted, and disconnect does not revoke the refresh token at Microsoft; it destroys the only copy here.

- No live token response has been seen. The adapter accepts Graph scopes with or without the resource prefix and an echoed `.default`; step 3 of the trial settles whether that is enough.

## Decisions for later review

1. **Applications in one gateway-private file, not in `site.json` or the browser administrator's form.** Alternative: a section with `host apply` and the broker behind it. Chosen because the certificate key must be the gateway's alone and must change together with its certificate, and an experiment should not need an installer change. A setup page belongs to the cutover slice.
2. **The companion asks the gateway at every dispatch, not only at refresh.** Alternative: read the operator's file itself. Chosen so that withdrawal and a removed application stop the next call. The cost is that a stopped gateway also stops Microsoft for agents.
3. **An answer lost after a refresh request was sent needs a fresh sign-in.** Entra normally still accepts the older refresh token, so trying again would usually work. ADR 0049 asks for the strict reading. A connection that never opened, and a complete error reply such as 503, keep the login. If real networks make this annoying, this is the rule to relax.
4. **The gateway recognises a companion by its account name `<person>-secrets` through NSS, then asks the broker about the person.** Alternative: have the broker return the recorded companion UID. The control route already relies on the same names, and only root can create the account; the alternative changes the broker's protocol.
5. **The agent finds libraries itself through site search**, instead of the person binding a library in Settings. ADR 0049 puts site and drive navigation under files read and says a site restriction is a different feature.
6. **A fresh sign-in of the same verified account through the same application keeps the person's choices**; another application starts with everything off.

## Next rounds

2. The opt-in card (Merkit) and restriction window (Nipuittain) in Settings, Finnish and English, desktop and phone, with the `microsoft-protected` catalogue entry, settings index and changelog. The view already carries what it needs: organisations, state, granted and allowed switches, generation, and how the last sign-in went (`sign_in`). No caveat sentence on the card. The operator steps above move to `docs/operations.md` then.
3. ADR 0049's further slices in order: search and fetch a file, upload, mail/calendar/contacts/Teams reads, then approved sends.

## Real-tenant trial, when Jari starts it

Use a new confidential **web** registration in a test tenant with disposable SharePoint libraries. Do not broaden an existing public-client registration, migrate existing connections or test writes.

1. Entra admin center › App registrations › New registration. Redirect URI, type *Web*: `https://<habitat host>/auth/microsoft/callback`, exactly. No public client flows.
2. Certificates & secrets › upload a certificate (RSA 2048+, no client secret). API permissions › Microsoft Graph › *Delegated*: `User.Read`, `Sites.Read.All`, `Files.Read.All`, nothing else; grant admin consent.
3. Write the application file above. Turn the experiment on and connect from Settings. Check that the actual MSAL scopes, issuer, audience, tenant and client are accepted, including canonical scope spelling. Include a guest without a mailbox who has file access, and if two trial tenants share an address, confirm two separate connections.
4. Everything is off. Allow file reading and list a known library's root; compare names and kinds, a library with more than one page (`more`), and a member or guest without access to the library. Check that real drive identifiers pass (`microsoftDriveID`).
5. Turn file reading off and repeat from a conversation, a worker and a shell, then restart the companion and repeat. Each must answer `not_allowed` with no request in Entra's or Graph's logs. Try from a second person's account.
6. Wait past the access token's life and list again (silent refresh). Replace the certificate with an overlapping one and repeat. Remove the application's entry: the next call must fail. Put it back.
7. Disconnect. Verify `/var/lib/oh-secrets/<person>/microsoft` is empty and that the old route neither starts nor resumes anything. Revoke the test grant in Entra afterwards.
