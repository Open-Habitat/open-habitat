# Result: mail, calendar and contacts accounts

`mail_accounts` (default on) pauses IMAP and SMTP, CalDAV and CardDAV accounts, iCloud included. Off, Habitat does not connect, renew or check them, does not offer them in Settings or onboarding, and leaves them out of the guidance agents read. Connected accounts stay listed as paused and can be removed. Passwords and account files are not touched. Microsoft 365, Google and Dropbox are unaffected.

The rule is read at each request and again before a verified account is put in place. Agents' guidance follows a change within half a minute, on the next page read, or at daemon start. Rules that cannot be read pause the accounts.

## Trial

1. Connect an IMAP account, a CalDAV or CardDAV account and an iCloud account, and keep a Google or Microsoft account connected.
2. Turn **Mail, calendar and contacts** off under **Rules**. The accounts should show as paused with **Remove** available, and their connect buttons should be disabled. The other provider should work as before.
3. In a new conversation, ask the agent which accounts it can use. The paused ones should be missing. Restart the person's daemon and check again.
4. Turn the rule back on. The same accounts should work without a new sign-in and without duplicates.

## Limits

- `himalaya` and `curl` run as the person from their own files. An agent that already knows a command, or reads those files, is not blocked. Settings, the operator guide and the changelog say so.
- These accounts have no Habitat-run sync or tool server, so there is no mediated tool call to refuse: agents call the native tools directly.

## Decisions for later review

- **Paused accounts are left out of agents' guidance** rather than listed as paused. Naming them would tell an agent where the account files are.
- **The daemon rereads the rule every 30 seconds** to keep the guidance current. Watching the file would react sooner but adds a watcher per person.

## Evidence

A native test drives real curl and the himalaya test double against a synthetic iCloud. It covers all three protocols beside another provider, a daemon restart while off, unchanged files, and re-enabling with the same accounts. A second test changes the rule while a password is being checked. The independent verifier of the AI rules, Claude Fable 5.2, also read this change and found no defect in it.

The integrations package passes with the race detector. The rules browser specs include a paused and restored mail account in Finnish and US or UK English at 1440 and 390 px.

No installation was changed and no live trial has been run.
