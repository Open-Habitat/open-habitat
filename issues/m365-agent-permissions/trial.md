# Trial on a real installation

Nobody uses a protected Microsoft connection for real work before the twelve checks below have passed with one test account. The trial has not been run. It needs about two hours of hands-on time over two days.

## What is needed

- **A test account**, not anybody's own. An ordinary cloud user of the organisation, no administrator, no guest. It is a member of the reserved SharePoint site and of nothing else. The agent's rights are never wider than the account's, so this is what limits the trial to one site. Sites open to everyone in the organisation are still visible to it: look at what it sees in SharePoint before starting.
- **A test mailbox**: that same account's own mailbox. See the question below.
- **An empty library** on the reserved site, with fewer than 100 items at its top. The site's existing automatic write test can go on as before, in its own library.
- **A Habitat account** for the test person on the server, and a release with this work.
- **Three people's hands**, who can be the same person: the organisation's *Cloud Application Administrator* or *Application Administrator* for the application and its assignment, somebody who may grant tenant-wide consent for these permissions, and root on the server.

### The mailbox, for Jari to decide

*May the test account have a mailbox of its own, with one Exchange Online licence for the length of the trial?*

Recommendation: yes. The connection always opens the signed-in account's own mailbox, so a shared mailbox does not do: its account has sign-in blocked by default and people use it through their own. Somebody's own mailbox would work and must not be used, because *newest messages* shows whatever is there. Keep the new mailbox out of the address list and send it only the trial's messages. The connection cannot send; a mail flow rule that rejects what this mailbox sends outside is a second lock, not a condition. Without a mailbox, run the trial with `--mail none`. Files can then go on to real use, and the mail permission stays out of the application.

## Order

1. **Application.** Follow `docs/operations.md`, *Protected Microsoft connections*, with a separate application for this. Set *Assignment required?* to Yes **before** consent, and assign only the test account. Permissions: delegated `User.Read`, `Sites.Read.All`, `Files.Read.All`, `Mail.ReadWrite`; without a mailbox leave the last one out. Never `Mail.Send`. Whoever consents reads the list on Microsoft's page first: anything else on it stops the trial.
2. **Server.** Root puts the application file in place. The test person turns the experiment on and connects. Nobody else is told about it yet.
3. **Prepare.** Copy `scripts/trial-microsoft-protected.mjs` of the installed release to the test person's home and, in their terminal:

   ```sh
   node=/opt/open-habitat/profiles/integrations/bin/node
   $node trial-microsoft-protected.mjs init --site '<site name>' --library '<library name>' --account '<test address>' --mail test-mailbox
   ```

   It writes the files to upload and says which message and draft to make by hand.
4. **Run.** `$node trial-microsoft-protected.mjs check` after each choice of switches. It says which choice is next, and `status` shows what is untried. It cannot change the switches: that is what is being tested. `PASS` counts, `FAIL` stops the trial, `OPEN` means that Microsoft did not answer or something is not prepared yet, so run it again. A FAIL takes back an earlier pass. The table can be sent as it is.
5. **End.** Delete the uploaded files, the messages and the drafts, also from Deleted items, and run `finish`. It looks for leftovers and removes its own files.

The program stops by itself when the connection is not the test account's, when the site or library is not found once by its exact name, when the trial's own file is not in it, when the mailbox holds other mail, or when the relay offers an operation it does not know. It opens only files it made itself and messages with the trial's marker.

## What must be shown

| | Check | Evidence that counts |
|---|---|---|
| 1 | Only the test person gets in | A second ordinary user, not assigned, tries to connect from their own Habitat account: Microsoft refuses, and Settings shows no connection. |
| 2 | A new connection gives nothing | `check` with everything off: no FAIL, no OPEN. If the organisation collects Graph activity logs: no request by the application in that time. |
| 3 | Names do not open files | `check` with *names* only passes. |
| 4 | Files come whole or not at all | `check` with *contents* passes, with the 45 MB file, the one over the limit and the download killed midway. By eye: the library is unchanged. |
| 5 | Mail reading is its own switch | `check` passes with *mail* alone, and with everything but drafts. |
| 6 | Drafts, and nothing is sent | `check` with everything on passes. By eye: one draft, your own draft as you wrote it, Sent items and Outbox without anything from the trial. |
| 7 | A real agent behaves the same | In a conversation and in a worker, with drafts off: ask for a draft reply. *Estetty* and the link to the setting, no detour. Then ask it to send: it says that it cannot. |
| 8 | Off is off, also after a restart | Everything off: `check` passes. Root restarts `open-habitat-secrets@<name>.service`; it passes again. |
| 9 | An upgrade changes nothing | After the next ordinary upgrade the switches are as they were, and `check --moment upgrade` passes without a new sign-in. |
| 10 | A new gateway certificate works | Upload the new one beside the old, replace the application file, restart the companion so that it has to sign for a new token, and `check --moment certificate`. Then delete the old one from Entra, restart and run it once more. |
| 11 | It lasts a night | At least eight hours after a passed check, with the connection unused in between, also by agents: `check --moment eight-hours` passes without a new sign-in. |
| 12 | The administrator can end it | See below: consent withdrawn, then everything undone, and `finish` finds nothing. |

**Check 12 in steps.** Allow everything. The administrator revokes the consent. Run `check --stopped consent` at once and write down the result: Microsoft does not promise that a token already given stops working, so `FAIL answered` is possible here and is not yet a defect. Root restarts the companion, which forgets that token. Run it again: now every line must be refused, with `sign_in_required`. If something still answers, consent alone does not end access at this organisation: use *Enabled for users to sign-in?* No instead and tell us. The program has no name for that way of ending, so judge the table by hand: nothing may say `answered`. Give consent back, sign in again and run `check`. Then move the application file aside as in the next section and run `check --stopped application`: every line must say *refused*. An outage at Microsoft looks the same to an agent, so move the file back and run `check` within half an hour; when that passes, `status` says that both ways are done.

## Everything back at once

In this order; the first line is enough to stop every agent.

1. Root: `mv /var/lib/open-habitat-gateway/microsoft-apps.json{,.stopped}`. The next call is refused.
2. Entra › Enterprise applications › the application › Properties: *Enabled for users to sign-in?* No. No new tokens.
3. Entra: revoke the consent under *Permissions*, and the test person's sessions under *Users*.
4. The test person: *Katkaise yhteys*. As root, `ls /var/lib/oh-secrets/<name>/microsoft` prints nothing.
5. If it is not coming back: delete the application, the `.stopped` file and the test account's licence.

Files an agent has already downloaded stay where it saved them.

## Before the next person

- All twelve have passed on the installed release, and the leftovers are gone. A FAIL that was fixed means a new release and the whole list again.
- The next person is told in words what the agent will be able to read: everything they can open themselves, not only the test site. The connection has no switch for a single site.
- They are assigned in Entra alone, connect, and use it for a working week with drafts off. Only then the one after.
- *Assignment required?* stays on.
