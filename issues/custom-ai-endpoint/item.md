---
created: 2026-12-24
updated: 2027-01-01
type: feature
reporter: jari
status: open
priority: normal
related: ['@verda-ai-provider']
provenance: chat
source_ref: chat:2026-12-24/custom-ai-endpoint
preparation: pending
lane: ai-providers
lane_seq: 3
blocked_by: ['@verda-ai-provider']
---

# Other AI service with your own address

People want to use model services Habitat does not list: a regional host, a company's own gateway, or a new provider. Pi supports this through `~/.pi/agent/models.json`, but Habitat offers only its fixed route list, so such a model is missing from the picker and refused for workers.

Add *Other service* to Settings › AI. The person gives a name, an address, the API type and a key. Habitat fetches the service's model list where it has one, and the person chooses which models to use. Before saving, Habitat tries a reply and a tool call, because a model that cannot call tools does not work as an agent. After that the models work everywhere a listed route does.

Start with a prototype round for the Settings flow. It builds on the provider definition made for `verda-ai-provider`.

## Limits to design for

- **Key and address belong together.** The key stays behind the key proxy (ADR 0044) and works only for the address it was saved with. Changing the address requires entering the key again, as for administrator-defined APIs.
- **Public HTTPS addresses only.** The key proxy is shared by everyone on the server, so an address a person types must not reach loopback, private networks or cloud metadata, also after a redirect or a changed DNS answer. Models on a local network are out of scope for the first version.
- **The administrator can turn it off** with a site rule, and a rule that allows only named providers excludes custom addresses.
- **Chat-only plans stay chat-only** (ADR 0046). Typing the address of a plan that Habitat marks `interactive_only` must not open it to scheduled runs or workers.
- **Model details may be unknown.** An OpenAI-style model list usually lacks the context window, thinking levels and prices. Decide what the person is asked, what is assumed and how that is shown.

## Acceptance Criteria

- [ ] A prototype round of the Settings flow is reviewed and a direction chosen.
- [ ] How a person's own hosts reach the key proxy is decided and recorded, including the limits above.
- [ ] A model from a custom address works in the picker, conversations, scheduled runs and workers.
- [ ] The same can be done with the agent CLI.

## Comments

### 2027-01-01T04:40:24Z · @conductor

A pilot installation is trying a compact open model for coding on a server of its own, and would like to offer it in Habitat as one more model (an idea of its administrator's, 31.12.2026, not a decision). That is a model on the installation's own network, which this issue leaves out of its first version. If it comes up again, the likely answer is an endpoint that the administrator defines for everyone, not an address that a person types.
