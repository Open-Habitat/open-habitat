---
title: What Open Habitat protects
description: What teams can put on an Open Habitat server, and where its protections stop.
---

Open Habitat is suitable for ordinary team and customer work when your organisation has approved the chosen model provider for the material involved. Do not put classified material on it, or material whose disclosure must be technically prevented. Open Habitat does not claim any security or compliance certifications.

This page describes the published [v0.1.20 pre-release](https://github.com/Open-Habitat/open-habitat/releases/tag/v0.1.20). Changes not in that release are marked **Coming** below.

## What the release protects

- **People's accounts are separate.** Each person has their own Linux account and private home directory. Their agents run as that same user. The separation is between people, not between an agent and its owner. The server administrator can read every home.
- **Supported API keys can be kept out of agents' hands.** With the key proxy (`iron-proxy`) configured, supported model-provider and web-search keys stored behind it, including shared site keys for those services, are not given to the agent. The agent gets a proxy token instead. This does not cover every credential or keys still stored directly in a person's account.
- **The operator can turn off public links.** Sharing views and file offers publicly is an opt-in site setting. When enabled, anyone who can reach the site and has the link can read the export without signing in. In v0.1.20, a public link is tied to one export, but does not verify that its contents still match what was published.
- **The gateway logs sign-in outcomes and some administrative actions**, such as granting or removing administrator status. These logs are not a complete record of what people or agents do.

## What it does not prevent

- **Data leaving the server.** Open Habitat does not impose a general restriction on outbound network traffic from agents and tools. Unix account separation does not isolate local TCP services either: if you start a service on a local port, other people on the server can reach it unless the service or host restricts access.
- **An agent acting on untrusted content.** An email, web page or document can contain instructions an agent follows. The agent can act with the same access to files and tools that it uses for your work.
- **Content going to the model provider.** The chosen provider receives the material sent for inference, which can include conversation text, file contents and tool results. Keeping an API key behind the proxy does not keep that material on the server.

## Coming — not in v0.1.20

- **Frozen public links.** The server checks public reads against what the owner published. It does not serve subsequently added or changed content unless the owner publishes it again. This is not a backup: changed or removed files may no longer be readable.
- **Dedicated security audit records** for gateway sign-ins and administrative actions, separate from ordinary service logs. They do not record everything an agent does.
- **Versioned [site rules](/docs/operations/#site-rules)** for scheduled agent runs, editor extensions and public links. These switches control specific Habitat features; they do not restrict what an agent can do with the rest of its tools.
- **A block on specific cloud instance metadata addresses** for processes in a person's systemd user slice, including their Habitat daemon and agent workloads. System `cron` and `at` jobs run outside that block. This is not a general outbound network restriction.

See the [security policy](https://github.com/Open-Habitat/open-habitat/blob/main/SECURITY.md) for what to report privately, the [security model](/docs/security/) for how accounts are separated, and the [operator guide](/docs/operations/) for installation and configuration.
