# Linked messaging devices: architecture and landing plan

[ADR 0043](../../docs/decisions/adr-0043-linked-messaging-devices.md) is proposed, not authority to start a live integration. No product code changed.

## Recommended order

1. `messaging-companion-foundation`: build and prove the common authority boundary with fake adapters. Depends on ADR acceptance and the companion use/control substrate.
2. `messaging-settings-link-flow`: land round 1's shared Settings and linking UI against fixtures, hidden until a provider is enabled.
3. `messaging-signal-linked-device`: first end-to-end app. Use the person's own number in the product; use disposable identities only in an authorized test. Signal's native stdio client avoids a new Node graph, WhatsApp alias handling and a same-phone pairing flow, so it is the simpler way to prove the boundary first.
4. `messaging-whatsapp-linked-device`: second end-to-end app, after the common path has been qualified and subject to its own terms, account and artifact review.

The issues were filed as untriaged via intake, with explicit dependency edges. Recommended for human triage: lane `messaging-apps`, with only the foundation marked prepared once the proposal is accepted. No lane or preparation was assigned by this run.

## Decisions for later review

| Proposed choice | Alternatives and reason |
| --- | --- |
| Companion controls the link; an isolated per-app worker holds native device state. | A daemon child is simpler but gives the agent raw keys; a same-companion-UID child introduces shared secret exposure across connectors. |
| Operator-enrolled external-browser client certificate for link management and send admission; no UID lending while messaging is enabled. | Cookie-only sessions can exist inside an agent-driven browser; relay flags do not distinguish two people sharing the same UID. Review the enrollment and sharing cost before accepting the ADR. |
| An exact, alias-based send request in the ordinary conversation; no approval card. | Unconstrained natural-language inference cannot enforce recipient and text independently of the model. A separate confirmation UI is outside this slice. |
| Begin with no selected chats and keep a bounded, volatile window of new direct text. | All chats, group reads, history import or a durable cache introduce broader disclosure; the linked device still processes account-wide protocol traffic. |
| Keep Signal outside the payload initially, and lock the Baileys bridge and runtime before shipment. | Bundling both increases platform and licensing obligations; runtime downloads weaken provenance and reproducibility. |
| Retain inactive picks only for same-account relink; discard them and local state on disconnect. | Automatically restoring picks risks stale consent or wrong-account access; preserving picks through explicit disconnect makes a fresh link less predictable. |

## Review and validation

Critical independent design review for credential custody and send authority. The assessment addressed trusted recipient aliases, external-browser proof, isolation between connector processes, gateway-owned cancellation and send deduplication, and restrictions on shared UID access. The independent verification pass checked the revised design. These are design checks, not evidence that the controls have been implemented or that a provider will accept a link. No live linking, message delivery or interoperability test was performed; none was required for this documentation-only proposal. The planned provider qualification and terms review remain launch gates.
