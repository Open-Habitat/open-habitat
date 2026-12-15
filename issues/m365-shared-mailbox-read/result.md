# Result: shared Microsoft mailbox reads

A mail-enabled Microsoft connection that gets delegated `Mail.Read.Shared`
at sign-in has four additional tools in its mail area: list root folders,
list child folders, find messages in a folder and read a selected message.
Each takes the mailbox's Microsoft 365 address or directory object ID. No
shared write, draft, send or separate attachment tool is registered. Graph
still checks the signed-in person's Exchange permissions on the named target.

## Decisions and limits

- Reuse the tenant-pinned process, encrypted native account cache and four
  exact GET endpoints in the pinned `@softeria/ms-365-mcp-server` 0.204.1.
  The daemon gates listing and direct dispatch separately and requires an
  explicit mailbox target. It does not choose a personal mailbox on denial.
- Keep the standard app setup, consent links and `.default` request unchanged.
  The new tools require the exact delegated grant in the sign-in result;
  upgrading or aligning an existing personal-only registration does not opt
  it in. A shared-only grant does not turn on personal mail tools. Files-only
  guest registrations and the existing personal tool levels remain restricted.
- The operator guide covers adding or removing consent, reconnecting and
  Exchange folder access. An app grant is not a mailbox allowlist. Exchange
  can allow an individual folder while denying enumeration of its parents.
  The pinned message-by-ID endpoint is mailbox-level; folder-only delegation
  has not been qualified for that endpoint.

## Evidence

- `TestMicrosoftSharedMailReconnectUsesObservedGrant` used synthetic Entra
  to test an unchanged request, missing and resource-qualified scopes,
  grant gain and loss on reconnect, a shared-only grant and a mailbox-less
  connection. Legacy alignment did not adopt an unregistered shared grant.
- The production Unix-socket tests exercised discovery and dispatch with
  missing and present grants, cross-area refusal, explicit target checks,
  shared-send refusal, and a second account without the grant.
- Against the pinned runtime, `TestMicrosoftMCPToolsPinnedServer` checked
  tool listing and refused invocation; `TestMicrosoftSingleGrantNativeRuntime`
  checked single-grant import and native reload. `microsoft-native.test.mjs`
  exercised named-scope acquisition/refusal and the four GETs through the
  pinned Graph client. A synthetic mailbox returned 403; no personal-mail
  request was attempted on that call. The fixture also read personal mail
  separately and returned an unread message unchanged on the shared GET.
- The focused Go runner passed for `./internal/daemon/integrations`,
  `./internal/msmcp` and `./internal/integrationapps`. The daemon's Microsoft
  permission-hook and relay-parent tests also passed with the race detector.
  The full `./internal/daemon` package run hit a 340-second outer timeout; it
  did not return a package result.
- Independent authorization review: `gpt-6-astra` (finder) and
  `gpt-6.1-sol` (boundary verifier); no confirmed findings. No browser or wire
  contract changes. No real accounts or tenant settings were used.

## Live check for a later deployment

In a consenting test organisation, add only delegated `Mail.Read.Shared`
to the appropriate application and reconnect a person who has Exchange access
to `dispatch@example.test`. Ask for a message in a nested folder and check
its unread state in Outlook afterward. Ask for the same operation on a
mailbox the person cannot open, and check that Habitat explains the denial
without reading personal mail. A second connection without the grant should
retain its personal tools and have no shared tools. Synthetic tests do not
prove the live organisation's consent policy or Exchange ACLs.
