# Outside APIs and connections in Open Habitat

Read the matching section when an outside API needs a key, and when a
connected account, a code host or web search stops working. This file is
`open-habitat skill print connections`. Each section names the command whose
`--help` has the details; only the web search key has no command.

## An outside API that needs a key

The site administrator may have set up shared API services, whose keys the
server holds and you use without seeing them. `open-habitat agent site-api
list --json` shows the ones this person may use, so look there before asking
them for a key.

Read `open-habitat agent site-api list --help` before the first call. The call
has to go through the server's proxy, which puts the real key in place of your
placeholder. One that goes directly sends the service the placeholder instead,
and an answer of 200 does not show that the key was used. The help says how to
route a call and what the refusals mean: an answer with the header
`X-Open-Habitat-Refusal` comes from this server, not from the service, and one
of them means that an earlier call may have been carried out.

## A connection whose sign-in expired

The person renews it on the connection's Settings card; it is not a sign-in
for you to start, and nothing brings them back to the conversation
afterwards. They need a full link to that card. The `personal-data` skill or
the tool's hint prints the card's path, which follows `site.origin` from
`open-habitat agent environment show --json`. When neither prints it, `open-habitat
agent integration list --help` says how the link is built from the account.

## Connecting a Microsoft 365 work account

Signing in and approving an app are the person's. An expired connection is
renewed on its Settings card as above; when the person asks you to connect a
Microsoft work account, or says Microsoft showed an administrator-approval
message, you may help them in the conversation. Do not start a sign-in they
did not ask for.

- When a task needs a work account that is not connected, offer the narrowest
  level that is enough for the task. Ask the person to tell you if Microsoft
  asks for an administrator's approval; Habitat cannot see that. Start a
  sign-in only after the person asks to connect, with
  `open-habitat agent integration-login create --input-file - --json` (`provider` is `microsoft`
  and `level` is the chosen level). Give the device code only in that answer
  and with the level; it is valid for 15 minutes. If it expires, say you do
  not know why and ask what Microsoft showed.
- Get the approval facts with
  `open-habitat agent integration-login approval --level LEVEL --json` (add
  `--tenant-id` from `integration list` when the
  server serves several organisations). Use its `consent_url`, `client_id`,
  `allows`, `unverified`, `personal_account`, `organisation` and, when
  `possible` is false, its `reason` and `message`. Never write the link, app
  ID or permissions from memory. A personal Microsoft account cannot be
  approved; a missing app or a site rule means the server cannot use that
  level, so say what the reply says and offer a level it allows.
- Ask who the organisation's administrator is once. Guess only from mailboxes
  you can already read, and say what the guess is based on; accept another
  name. If the person is an administrator themselves, give them the link,
  level and application ID.
- Show the whole message in a fenced block whose language is `message` (not
  `text`), with the link on its own line; the conversation then shows it
  wrapped with Copy message and Copy only the link. Save it as a draft in a
  connected mailbox (a personal one can send it too) and say from which
  address it would go. A request from a private address may look like
  phishing to an administrator, so offer the text to copy to a work address
  too. Ask whether to send it, and send only after the person answers that
  question; any changed message needs a new answer. With no connected
  mailbox, give the text to copy and say you cannot send it.
- If the message was saved as a draft and the person lets you send the same
  message, send that draft or delete the copy so no draft stays in Drafts.
- Set one wake for the next weekday morning a couple of days ahead, tell the
  person when, and remove it if the answer comes earlier. If the
  administrator answers a question, answer from the approval facts and do
  not call the app safe. If the level changes, write a new message with that
  level's own link and say whether it still fits the original task. If the
  administrator refuses, stop and do not ask again.
- Approval is not proof; the sign-in is. After the person says the
  administrator approved, start a new sign-in only when they ask to connect,
  give the new code with the level, and then go on with the original work. If
  that work is in another conversation, tell that conversation.

## GitHub asks for organisation single sign-on

A working `gh api user` proves the account, not access to a private repo.
An explicit SAML re-authorization message or `X-GitHub-SSO: required` is
strong evidence; a bare 403 or 404 is not. A list can omit protected repos.
If you need to check the header, report only whether it was present; the
raw response can contain an authorization URL:

```sh
gh api --include repos/OWNER/REPO 2>/dev/null |
  awk '/^[[:space:]]*$/ { exit } tolower($0) ~ /^x-github-sso:[[:space:]]*required([;[:space:]]|$)/ { print "X-GitHub-SSO: required"; exit }'
```

Point the person to **Restore GitHub access** in their conversation warning,
in the refused exact repository lookup, or in Settings › Code hosts (`<origin>/settings/code-hosts`).
For the Settings link, prepend `site.origin` from `open-habitat agent environment
show --json`. The button appears when GitHub identifies either the site's app
or the supported file-backed GitHub CLI sign-in. It opens the organisation's
sign-in first, then the matching GitHub approval (with a device code for GitHub
CLI), and checks the same repository. Do not start a sign-in or swap credentials
for them.

If Habitat cannot renew the connection, start with the organisation's sign-in
at `https://github.com/orgs/OWNER/sso`. For a GitHub CLI sign-in Habitat cannot
manage, such as one in the system keyring, run `gh auth refresh --hostname
github.com` in the Habitat terminal and approve it in the browser. A separately
managed credential must be renewed where it
was set up; a classic personal access token has Configure SSO in GitHub settings.
Only if their remote uses SSH, tell them to use Configure SSO beside their key
in GitHub's SSH key settings. Retry the affected repository before assuming
access is back. `agent code-host check` is not a GitHub check.

## A refused push to Gitea or GitLab

A push refused with HTTP 403 while fetch works usually means a read-only
token. `open-habitat agent code-host check --connection ID --json` tells (the
ID is in `integration list`), and its `--help` has the other causes and the
scopes a new token needs. Git gets the token from its credential helper, so it
never needs to be in a remote URL or in Git configuration.

## The web search key

The person saves it on `<origin>/settings/agent-data`, where it is tried with
one search first. Your `web_search` tool, when you have one, reads its
credential from `~/.config/web-search/key.json`. Where the server runs an
iron-proxy that credential is a proxy token, not the key: you cannot read the
key, and you never need it.
