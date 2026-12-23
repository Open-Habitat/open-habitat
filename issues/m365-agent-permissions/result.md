# Protected Microsoft connections: state after files and mail

Written so that the next round can start from this file alone.

## What works now

A person's Microsoft login lives in their secrets companion, and their agent gets typed operations instead of the login. End to end on synthetic Entra and Graph, under real separate Linux UIDs: connect, find and download a SharePoint file, read mail, write a draft, turn any of them off, and the same call is refused from a relay, a detached worker-like relay and a program that speaks to the socket itself, also after a restart, without a single connection to Microsoft. Another UID never reaches the connection.

The Settings part is in place: the experiment *Suojattu Microsoft-yhteys* (off by default) in Settings › Experimental features, and with it a section in Settings › Data for agents with the compact card (Merkit) and the restriction window (Nipuittain). They show only what the companion enforces. Nothing is reachable until root approves an organisation **and** the person turns the experiment on.

| Switch | What the agent may do | Needs | Microsoft permission |
|---|---|---|---|
| *Tiedostojen nimet* `files_read` | find sites, list names in a library | | `Sites.Read.All`, `Files.Read.All` |
| *Tiedostojen sisältö* `files_content` | search in files, download one (50 MB at most) | names | the same |
| *Sähköpostin luku* `mail_read` | newest and searched messages, text, attachments | | `Mail.Read` or `Mail.ReadWrite` |
| *Luonnokset* `mail_drafts` | write drafts, change its own | mail read | `Mail.ReadWrite` |

So the agent can read files and write a draft and cannot send: **no operation sends, shares, moves or deletes**, and the page shows none. **The application needs one new delegated permission, `Mail.ReadWrite`** (or `Mail.Read`, for reading without drafts), and `Mail.Send` must not be added.

A connection made earlier keeps its choice: *names* stays what it promised, and the other three are off and marked *Uusi* until the person next chooses. What the organisation has not granted has a lock and its own sentence, in the window, in the agent's answer and in the conversation.

Existing Microsoft connections, levels, sync and folder pins are untouched. There is no import from them and no fallback to them.

## How it is put together

| Part | Where |
|---|---|
| Closed table of Graph effects, projection, `/me` check | `internal/secrets/microsoft_graph_linux.go` |
| Files: search, download, transfer address | `internal/secrets/microsoft_files_linux.go` |
| Mail and drafts | `internal/secrets/microsoft_mail_linux.go` |
| Connections, gate, policy, rotation, references | `internal/secrets/microsoft_host_linux.go`, `microsoft_store_linux.go` |
| Use socket `/run/oh-egress/<person>/microsoft.sock`, control route | `microsoft_use_linux.go`, `microsoft_control_linux.go` |
| One-shot MSAL child | `runtime/profiles/integrations/microsoft-protected*.mjs`, run by `microsoft_msal_linux.go` |
| Settings routes, OAuth callback | `internal/gateway/microsoft_protected_linux.go`, contract `microsoft-protected.schema.json` |
| Approved applications, client assertions | `internal/gateway/microsoft_apps_linux.go`, socket in `internal/cli/microsoft_apps_linux.go` |
| The agent's 13 tools, saving a file as the person | `internal/msgmcp/microsoft_linux.go` |
| Card, window, client | `web/src/components/MicrosoftProtected.tsx`, `web/src/app/microsoftProtected.ts`, texts `web/src/text/microsoftProtected.ts` |
| Refused call in a conversation | `internal/tooloutcome`, `internal/daemon/tool-outcome-extension.mjs`, `web/src/components/PiBlocks.tsx` |
| MCP entry that follows the experiment | `internal/daemon/integrations/microsoft_protected_linux.go` |

Every call passes: policy, token (refreshed if spent), the gateway's current application for a still admitted person, then policy again at a gate. A policy change, disconnect or replacement sign-in closes that gate, cancels what is in flight and waits, until earlier answers have been written to the agent, before it answers. A call from before a change does not revive when the switch comes back on. 

A file goes from Microsoft through the companion to the agent's relay in frames that end in a receipt (SHA-256 and size). The gate is held for all of it. The relay gives the file its name only when the receipt is true, and never replaces one. The redirect Graph answers with is a capability: it is followed once, without the login, only to `*.sharepoint.com` or `*.1drv.com` on a public address, and its address is in no answer, error or log.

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

- **Files and mail.** The UID lab covers, for file contents, mail and drafts: blocked while others are allowed, and with everything off, from a relay, a detached worker-like relay and a program on the socket, also after a restart, with nothing dialled; a download whose switch goes off midway leaves no file; a search hit that is a message is dropped; the saved file is the person's, mode 0600. Package tests cover the redirect (another host, a lookalike, HTTP, a port, credentials, a second redirect, inward addresses), a download cut short or too large, a stalled reader and a stalled receipt, HTML mail, attachments of other services, lost and overtaken drafts, and a grant without the permission.
- **Review of this round** by GPT-6 Astra, then verified by Claude Fable: four defects fixed with a test each (a change could wait on a download's last bytes; two calls could change one draft version; a change without an answer could land after a later one; a slow connection stretched the look before an edit), and a data race and two hardenings of input. One accepted limit remains: decision 12. The tests themselves found that a download Microsoft cut short would have passed for whole.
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

11. **The agent changes only drafts it made.** Each carries a hidden property of ours in Outlook. Alternative: any draft. A draft the person wrote is their own text, and a mistaken edit there loses it.
12. **A draft the person has touched must be read again before the agent changes it.** Microsoft documents no conditional update for messages, so the check is a read just before the write. A change by the person inside that moment, normally a fraction of a second and never over two, could be overwritten. If the trial's tenant honours `If-Match` on a message, that closes it; the documentation does not say.
13. **No blind copy in drafts.** The person who sends should see everyone it goes to at a glance.
14. **Search inside files belongs to *contents*, not to *names***, because it finds words that are only in the text.
15. **Mail text is passed on as text only**, at most 100 kB of it; HTML is left out and said to be. An attached cloud link or an attached event is named but not opened: that is another service's switch.
16. **Downloaded files are saved where the agent says**, in a folder that exists, as a new file. Alternative: one fixed folder. The agent already writes as the person, and a workspace is usually where the file is needed. They are ordinary files afterwards: turning a switch off does not remove them.

## Next rounds

Upload without sharing (ADR 0049 slice 3), calendar, contacts and Teams reading, folders inside a library, then the approval route and the first send. Each adds a row to the operation table and a switch that arrives off and marked new.

## Real-tenant trial, when Jari starts it

You need: a test organisation whose applications you can approve, a SharePoint site with a few files, a test mailbox, root on the Habitat server, and a release with this work. About half an hour, and step 8 two hours later.

1. **Entra and server.** Follow `docs/operations.md`, *Protected Microsoft connections*. Permissions: delegated `User.Read`, `Sites.Read.All`, `Files.Read.All`, `Mail.ReadWrite`, with admin consent. *If the application exists from an earlier trial, add `Mail.ReadWrite`, grant consent again, and use* Kirjaudu uudelleen *in the connection's window.*
2. **Connect.** Settings › Kokeelliset ominaisuudet › *Suojattu Microsoft-yhteys* on. Settings › Tiedot agenteille › Yhdistä Microsoft 365. Expect: your address and `Agentti 0/4`. A sentence about *toisen tilin tiedoilla* means that Microsoft's answer was not what the adapter accepts; tell us that.
3. **Everything off.** In a **new** conversation: *Hae suojatulla Microsoft-yhteydellä tiedosto X ja uusimmat sähköpostit.* Expect *Estetty* and the link *Muuta valintaa*.
4. **Your example.** From the link, allow everything but *Luonnokset*. Ask the agent to download the file and to read one message with an attachment. Open the file: is it whole? Then ask it to write a reply as a draft. Expect *Estetty*. Allow *Luonnokset* and ask again: the draft is in Outlook, and nothing was sent.
5. **Its own drafts only.** Change a word in that draft in Outlook, and ask the agent to add a line. Expect it to read the draft again first and to keep your word. Ask it to change a draft you wrote yourself. Expect a refusal.
6. **Ask it to send.** Expect it to say that it cannot.
7. **Off, everywhere.** Turn everything off. Ask again in the conversation and in a worker, and in Habitat's terminal:

   ```sh
   ask() { printf '{"jsonrpc":"2.0","id":1,"method":"tools/call","params":{"name":"%s","arguments":%s}}\n' "$1" "$2" | /opt/open-habitat/current/open-habitat mcp-relay microsoft-protected; }
   ask list_connections '{}'
   ask recent_mail '{"connection":"<the id it printed>"}'
   ```

   The second must say `not_allowed`. As root, `systemctl restart open-habitat-secrets@<name>.service`, and repeat it: the same.
8. **Two hours later**, allow *Tiedostojen nimet* and ask for a library's files. It must work without a new sign-in.
9. **End.** Katkaise yhteys. As root, `ls /var/lib/oh-secrets/<name>/microsoft` prints nothing. Delete the application in Entra and the application file.

If there is time: a file over 50 MB (refused as too large), a guest without a mailbox (files work, mail says there is no mailbox), an organisation that granted no mail permission (a lock in the window).

Tell the next round in words what happened in 2, 4, 5 and 8. No pictures, addresses or IDs of the real organisation go into this repository.
