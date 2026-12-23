# Protected Microsoft connections: state after the Settings round

Written so that the next round can start from this file alone.

## What works now

A person's Microsoft login lives in their secrets companion, and their agent gets typed operations instead of the login. End to end on synthetic Entra and Graph, under real separate Linux UIDs: connect, find a site, list a SharePoint library, turn file reading off, and the same call is refused from a relay, a detached worker-like relay and a program that speaks to the socket itself, also after a restart, without a single connection to Microsoft. Another UID never reaches the connection.

The Settings part is in place: the experiment *Suojattu Microsoft-yhteys* (off by default) in Settings › Experimental features, and with it a section in Settings › Data for agents with the compact card (Merkit) and the restriction window (Nipuittain). They show only what the companion enforces: one bundle, *Reading and search*, with one service, *Files*. Nothing is reachable until root approves an organisation **and** the person turns the experiment on.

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
| Card, window, client | `web/src/components/MicrosoftProtected.tsx`, `web/src/app/microsoftProtected.ts`, texts `web/src/text/microsoftProtected.ts` |
| Refused call in a conversation | `internal/tooloutcome`, `internal/daemon/tool-outcome-extension.mjs`, `web/src/components/PiBlocks.tsx` |
| MCP entry that follows the experiment | `internal/daemon/integrations/microsoft_protected_linux.go` |

Every call passes: policy, token (refreshed if spent), the gateway's current application for a still admitted person, then policy again at a gate. A policy change, disconnect or replacement sign-in closes that gate, cancels what is in flight and waits, until earlier answers have been written to the agent, before it answers. A call from before a change does not revive when the switch comes back on. One switch exists, `files_read`; it starts off.

## What the installer must add

- **No unit, socket unit, tmpfiles or sysusers change.** The gateway creates `/run/open-habitat-site-services/microsoft.sock` in a runtime directory it already has, and the companion creates its use socket in the broker's existing use directory.
- The rebuilt **integrations profile**: it gains `bin/microsoft-protected`, and `host apply` adds that name to `tools` in `/opt/open-habitat/integrations.json`. A release without it is refused as an installation target.
- Only where the experiment is tried: the application file, made as `docs/operations.md`, *Protected Microsoft connections*, describes. The commands there were run and the file they make was accepted and signed with.

## What each trouble says

| State | Next action |
|---|---|
| No organisation approved | Check |
| Status cannot be read | Try again |
| Sign-in declined, unfinished, refused by Microsoft, another account, connection lost | Try again |
| Connected, nothing allowed yet | Choose what the agent may do |
| Sign-in must be renewed (also after a lost refresh answer) | Sign in again |
| Organisation withdrawn | Disconnect |
| Organisation's application replaced | Sign in again |
| Last choice could not be stored | Choose what the agent may do; the window then has *Save this choice*, so that "nothing" can be saved too |
| Connection's record unreadable, or a disconnect left unfinished | Disconnect |
| A call refused by the setting, in a conversation | Change the setting |
| A call that needs a new sign-in, in a conversation | Sign in again |

## Proof

- `web/tests/microsoft-protected.spec.ts`: the states above in Finnish and US English at 1280 and 390 px with axe, through the real gateway routes; a change the host did not confirm is never shown as made. Pictures at scale 2: `/var/tmp/agent-keep/m365-permissions/` (`fi-FI-1280`, `fi-FI-390`, `en-US-1280`, `en-US-390`, `conversation-*.png`). Texts also exist in UK English and both Chinese variants; those have no pictures.
- Real Pi carries the typed refusal to the live view and to saved history, also from a script, and another server that sends the same marker is not believed (`internal/daemon`, `TestToolOutcome…`).
- Review of this round by GPT-6 Astra: two findings fixed with a spec each (an old choice called current when it could not be read again; *nothing allowed* could not be saved after a failed save). One dropped: a project the person trusts can replace the `ms-protected` entry with its own program named `open-habitat` and so make the same notice appear. All relay notices are recognised this way, the notice gives no authority, and the link goes to the person's own settings.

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
7. **The switch is worded as names only, not contents.** Today it lets the agent find sites and read file and folder names. ADR 0049 says a new ability must not arrive by widening a switch the person has already turned on, so fetching file contents needs its own switch or a fresh confirmation in the next slice. Alternative: word it as "read files" now, which would promise more than works.
8. **Changes apply at once; the window has no Save.** As in the prototype. *Save this choice* appears only after a choice could not be stored.
9. **"Another organisation" is offered only while one is approved and not connected.** A second account in the same organisation cannot be added from the card.
10. **The section has its own name, *Protected Microsoft connection*, beside the ordinary Microsoft card**, because both can exist during the experiment. One Microsoft card is the goal of the cutover slice.

## Next rounds

ADR 0049's further slices in order: search and fetch a file, upload, mail/calendar/contacts/Teams reads, then approved sends. Each adds a row to the operation table, a switch, and its place in the window's `switches` list.

## Real-tenant trial, when Jari starts it

Needs: a test organisation where you can approve applications (or its administrator), one SharePoint site with a document library holding a few files, root on the Habitat server, and a release that contains this work. About the only thing written anywhere is the application file. Do not reuse an existing application.

1. **Entra.** Follow step 1 of `docs/operations.md`, *Protected Microsoft connections*: new registration for this organisation only, platform *Web*, redirect `https://<your Habitat address>/auth/microsoft/callback`, public client flows *No*, delegated `User.Read`, `Sites.Read.All`, `Files.Read.All`, admin consent, certificate. Note the two IDs from Overview.
2. **Server.** Step 2 there writes the application file. Check it as root: `stat -c '%U %a' /var/lib/open-habitat-gateway/microsoft-apps.json` says `open-habitat-gateway 600`.
3. **Turn it on.** Settings › Experimental features › *Suojattu Microsoft-yhteys* › On. In Settings › Tiedot agenteille the section shows *Yhdistä Microsoft 365*. If it says that no organisation is approved, the file is not accepted; the guide lists why.
4. **Connect.** Yhdistä Microsoft 365 › Jatka Microsoftiin › sign in. You should land back on the section with *Yhteys on valmis*, and the card should show your address and `Agentti 0/1`. If it names a problem instead, write down which sentence: *toisen tilin tiedoilla* means the token's scopes or identity were not what the adapter accepts, which is the one thing no fixture can prove.
5. **Off.** Start a **new** conversation (a running one does not know the tools yet) and write: *Etsi suojatulla Microsoft-yhteydellä SharePoint-sivusto \<nimi\> ja luettele sen kirjaston tiedostot.* The call must show *Estetty* with the link *Muuta valintaa*.
6. **On.** Follow the link, open *Agentti*, tick *Lukeminen ja haku*, and ask again. Compare the names with the library in the browser. If the library has more than 100 items at the top, the agent should say the list is not complete.
7. **Off again.** Untick it and ask once more in the same conversation, then in a worker, then in Habitat's terminal:

   ```sh
   printf '%s\n' '{"jsonrpc":"2.0","id":1,"method":"tools/call","params":{"name":"list_connections","arguments":{}}}' | /opt/open-habitat/current/open-habitat mcp-relay microsoft-protected
   ```

   That lists the connection and its `id` but no Microsoft data. Use the `id` in a real call, which must answer `not_allowed`:

   ```sh
   printf '%s\n' '{"jsonrpc":"2.0","id":1,"method":"tools/call","params":{"name":"find_sites","arguments":{"connection":"<id>","search":"<name>"}}}' | /opt/open-habitat/current/open-habitat mcp-relay microsoft-protected
   ```

   Restart the companion as root, `systemctl restart open-habitat-secrets@<name>.service`, and repeat the last command: still `not_allowed`. From another person's account the first command must answer `unavailable` or list nothing of yours.
8. **Renewal.** Tick it on again, wait two hours, and ask again. It must work without a sign-in.
9. **Withdraw.** Move the application file aside as root. The next call must fail with `unavailable`, and the card must say that the organisation is withdrawn. Move it back: the next call works.
10. **Guest, if you have one.** Sign in as a guest without a mailbox who can open the site. It must connect like the others.
11. **End.** Katkaise yhteys on the card. As root, `ls /var/lib/oh-secrets/<name>/microsoft` must print nothing. Then delete the registration in Entra and the application file.

Tell the next round the outcome of 4, 6, 7 and 8 in words. No screenshots of the real tenant, addresses or IDs go into this repository.
