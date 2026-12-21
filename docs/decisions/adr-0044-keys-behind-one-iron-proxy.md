# ADR 0044: Keep API keys behind one iron-proxy, agents hold proxy tokens

**Status:** Accepted. **Date:** 2026-12-11. **Decider:** Jari.
Supersedes ADR 0042 (`docs/decisions/adr-0042-secret-egress-first-slice.md`,
removed with its code; `scripts/from-history.sh` prints it). Narrows
[ADR 0040](adr-0040-secrets-companion.md): the per-person companion no longer
holds API keys.

## What it has to achieve

In ordinary work an agent does not see the real API keys it uses. This is a
sensible best effort, not a defence against a hostile agent that sets out to
dig a key out through some unusual bug. An agent may *use* a key through the
proxy; it must not end up holding the key itself, in its environment, files,
logs or conversation. The solution is no more complex than that need.

ADR 0040 and 0042 assumed a hostile agent and built per-person system
accounts, peer-UID checked Unix sockets, a per-person loopback front, our own
iron patches and a move of Microsoft's MCP into the companion. That threat
model is not ours, and the code built for it is removed.

## Decision

1. **One upstream iron-proxy per installation.** It runs as its own systemd
   service under a system account that is no person (the gateway's account
   unless qualification shows a reason for another one), with its config and
   key files in a private state directory that people's accounts cannot read.
   It listens on a loopback port with its tunnel listener (`HTTPS_PROXY`,
   CONNECT) and terminates TLS for the configured provider hosts with its own
   CA. We ship the pinned upstream release unpatched.
2. **Agents hold proxy tokens, iron swaps them.** For each person and key,
   Habitat generates a random proxy token. Iron's `secrets` transform replaces
   that token with the real key, only for the provider's own host and only
   over TLS (`require_tls`). The token is useless anywhere else: not at the
   provider directly and not on another server. A person's tokens are in
   their own home, so another person's agent does not know them.
3. **Only the requests that carry a protected key go through iron.** The
   tool that uses the key (for the web search key, the search extension's
   loader) gets the person's token in its normal key place and sends just its
   provider requests through iron, trusting iron's CA for those requests only.
   Other agent traffic never touches iron: unpatched iron intercepts TLS for
   every host it tunnels, so a process-wide `HTTPS_PROXY` would break ordinary
   tools. No real key goes into an environment, run record or worktree.
4. **Settings and the CLI write keys to iron.** Saving a key sends it through
   the gateway into iron's key file and asks iron to reload. No caller,
   including a site administrator, can read back the stored secret through the
   API or UI. This is a product boundary, not OS-level isolation from the
   gateway: the gateway service account can read the stored key. The same
   custody applies to site AI keys and other site API keys. If the gateway
   and iron are separated further, that change must cover all site keys alike.
   Removing a key removes the credential and the token's route. A site-wide
   key is one credential whose route every admitted person's token reaches.
   For administrator-defined APIs, a stored key may be retested on its allowed
   HTTPS origin, but adding a host or changing the credential header requires
   re-entering the secret. Otherwise a test alone would act as a way to read a
   key back.
5. **Scope: static keys.** Web search, model API keys, administrator-defined
   HTTPS APIs, and non-rotating Slack User OAuth Tokens that a person pastes. Slack is not a Habitat OAuth
   sign-in: the Settings gateway verifies the pasted key against Slack and
   refuses any scope outside the read ceiling. A fresh sentinel binds one
   person to one workspace and generation, with no site fallback. Iron swaps
   it only on the approved Slack read routes. Disconnect confirms local
   cutoff; the person revokes the token at Slack. OAuth sign-ins (Microsoft,
   Google, subscription model logins, code hosts) stay as they are.

## What is removed

The companion's key holding and iron supervision, the patched iron build and
its three patches, the per-person loopback front and its launch environment,
the Microsoft move to the companion (sign-in, cutover, held-call approval,
CLI confirmation codes, `microsoft-protected`), the separate site-key holder,
and the `web-search-protected` path as built. Its Settings entry is kept and
rewired to rule 4.

## Open

Signal and WhatsApp linked devices ([ADR 0043](adr-0043-linked-messaging-devices.md))
run in the per-person companion. Whether they stay there or move is a
separate decision; until it is made, the companion code they use stays and
everything else listed above goes.
