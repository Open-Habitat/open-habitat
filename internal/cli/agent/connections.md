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
