# Linked messaging devices: architecture and landing plan

[ADR 0043](../../docs/decisions/adr-0043-linked-messaging-devices.md) was accepted on 2026-12-10. Acceptance is not authorization for a live provider trial. No product code changed.

## Recommended order

1. `messaging-companion-foundation`: build and prove the common authority boundary with fake adapters. Depends on the companion use/control substrate.
2. `messaging-settings-link-flow`: land round 1's shared Settings and linking UI against fixtures, hidden until a provider is enabled.
3. `messaging-signal-linked-device`: first end-to-end app. Use the person's own number in the product; use disposable identities only in an authorized test. Signal's native stdio client avoids a new Node graph, WhatsApp alias handling and a same-phone pairing flow, so it is the simpler way to prove the boundary first.
4. `messaging-whatsapp-linked-device`: second end-to-end app, after the common path has been qualified and subject to its own terms, account and artifact review.

The four issues retain their dependency order: foundation, Settings, Signal, then WhatsApp.

## Accepted session boundary

Link management, chat settings and send admission use the same Habitat session protections as the other integrations' connect flows. Selected-chat reads remain bound to the recorded Unix UID, including in shared shells running as that UID. Guest submissions and CLI calls cannot authorize a send; only a fresh authenticated owner request can.

## Decisions for later review

| Proposed choice | Alternatives and reason |
| --- | --- |
| Companion controls the link; an isolated per-app worker holds native device state. | A daemon child is simpler but gives the agent raw keys; a same-companion-UID child introduces shared secret exposure across connectors. |
| An exact, alias-based send request in the ordinary conversation; no approval card. | Unconstrained natural-language inference cannot enforce recipient and text independently of the model. A separate confirmation UI is outside this slice. |
| Begin with no selected chats and keep a bounded, volatile window of new direct text. | All chats, group reads, history import or a durable cache introduce broader disclosure; the linked device still processes account-wide protocol traffic. |
| Keep Signal outside the payload initially, and lock the Baileys bridge and runtime before shipment. | Bundling both increases platform and licensing obligations; runtime downloads weaken provenance and reproducibility. |
| Retain inactive picks only for same-account relink; discard them and local state on disconnect. | Automatically restoring picks risks stale consent or wrong-account access; preserving picks through explicit disconnect makes a fresh link less predictable. |

## Review and validation

The original proposal underwent critical independent design review for credential custody and send authority. The accepted revision supersedes the proposal's browser enrollment and sharing restrictions. A separate critical review of the revision clarified what an owner session and a shared UID can do, and explicitly excluded held submissions from send admission. The independent verification and findings assessment left no open findings. Project View validation, `issuectl doctor --json` and `git diff --check` ran. Design review does not prove that the controls have been implemented or that a provider will accept a link. No live linking, message delivery or interoperability test was performed. Provider qualification and terms review remain launch gates.
