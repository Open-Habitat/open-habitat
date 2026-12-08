# Research result

The [fit matrix and recommendation](research.md) support evaluating `agy acp` as a second native conversation runtime, not as a Pi model provider. Keep Pi as the default. Start with a synthetic single-owner conversation; native history, approval fidelity and per-user service authentication determine whether a preview is viable. A hosted consumer subscription deployment is not cleared by this research.

## Verification

Cross-checked Google CLI 1.5.26 release notes and ACP documentation against ACP v1, public client evidence and the existing Habitat source. Reviewed the Markdown and issue diff inline: documentation only, with no change to sessions, contracts, daemon state or authorization. Checked local references and whitespace; runtime suites do not apply. No CLI installation, local trace, live verification, Google sign-in or credentials were used.

## Decisions for later review

- **First slice:** recommend owner-only interactive ACP on a feature flag, rather than replacing Pi or starting with worker delegation. That slice tests the approval, cancellation and replay gap while keeping existing Pi workflows intact. No implementation or rollout was decided.
- **History:** prefer native `session/load` over a parallel transcript store or private database parsing. If bounded replay cannot serve useful history, revisit preview scope rather than silently creating a second canonical record.
- **Deployment:** keep shared subscription turns and automated worker use off. Before enabling personal OAuth, settle the deployment-specific terms and service credential lifecycle; ordinary API/Cloud auth is a separate alternative for deployed automation.
