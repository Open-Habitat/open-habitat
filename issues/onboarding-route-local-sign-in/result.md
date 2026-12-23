# The route starts with the server's own sign-in

The route drawn outside `/workspaces`, and the administrator's list and preview, take the sign-in source: GitHub, passkey or organization account. A repository step appears only after a GitHub sign-in, as in the real route. An OpenID Connect sign-in was shown as a passkey and is now an organization account. The site AI key's people list no longer calls a local person's id a GitHub one.

## Proof

Component tests for both sign-in sources and for the administrator's list and preview failed first.

## Decisions for later review

- **The administrator's repository settings are hidden on such a server,** because no new person there reaches them. Saved defaults stay in the document. The alternative is to show them as unused.
- **Outside `/workspaces` the route shows only the sign-in and the AI account.** The agent instructions step is not part of that shorter path.
