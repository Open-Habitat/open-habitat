---
title: What Open Habitat protects
description: What teams can put on an Open Habitat server, and where its protections stop.
---

Open Habitat is suitable for ordinary team and customer work when your organisation has approved the chosen model provider for the material involved. Do not put classified material on it, or material whose disclosure must be technically prevented. Open Habitat does not claim any security or compliance certifications.

This page describes the published [v0.1.21 pre-release](https://github.com/Open-Habitat/open-habitat/releases/tag/v0.1.21). The **Coming** section describes a change already on the main branch but not in that release.

## What the release protects

- **People's accounts are separate.** Each person has their own Linux account and private home directory. Their agents run as that same user. The separation is between people, not between an agent and its owner. The server administrator can read every home.
- **Supported API keys can stay behind a proxy.** When a supported model-provider or web-search key is stored behind `iron-proxy`, agents get a proxy token instead of the key. This also applies to shared site keys stored there. This is a safeguard for ordinary use, not a guarantee against an agent trying to obtain a key. Other credentials and keys still stored directly in a person's account are not covered.
- **Public links are off unless the operator enables them.** When enabled, anyone who can reach a published view or file offer and has its link can read it without signing in. Public reads serve only content that still matches what the owner published. Added or changed content is not shared until the owner republishes. This is not a backup: changed or removed files may no longer be readable. Upgrading from v0.1.20 makes existing public links private until the owner republishes them.
- **The gateway keeps a separate security audit log** for sign-in outcomes and some administrative actions, such as granting or removing administrator status. It also counts successful public reads. The records rotate and are best-effort, not a complete record of what people or agents do.
- **The operator can set versioned [site rules](/docs/operations/#site-rules)** for scheduled runs, editor extensions and public links. These rules control specific Habitat features; they do not restrict what an agent can do with the rest of its tools.
- **Habitat sets a block on specific cloud instance metadata addresses** in each bound user's systemd slice, including their Habitat daemon and agent workloads. System `cron` and `at` jobs run outside that block. This is not a general outbound network restriction.

## What it does not prevent

- **Data leaving the server.** Open Habitat does not impose a general restriction on outbound network traffic from agents and tools. Unix account separation does not isolate local TCP services either: if you start a service on a local port, other people on the server can reach it unless the service or host restricts access.
- **An agent acting on untrusted content.** An email, web page or document can contain instructions an agent follows. The agent can act with the same access to files and tools that it uses for your work.
- **Content going to the model provider.** The chosen provider receives the material sent for inference, which can include conversation text, file contents and tool results. Keeping an API key behind the proxy does not keep that material on the server.

## Coming — not in v0.1.21

- **Organisational sign-in.** The main branch adds sign-in through OpenID Connect providers, including Microsoft Entra ID. The local owner's passkey and root recovery link still work independently of that provider.

See the [security policy](https://github.com/Open-Habitat/open-habitat/blob/main/SECURITY.md) for what to report privately, the [security model](/docs/security/) for how accounts are separated, and the [operator guide](/docs/operations/) for installation and configuration.
