# Research handoff

[Research and recommendation](research.md): keep stored-password fills out of the ordinary server browser. Prototype a distinct-UID browser with one approved login flow and a restricted post-login operation. This is a proposal, not an accepted authorization design or implementation.

## Decisions for later review

- **Threat model and browser split:** recommend protecting the vault flow even from the agent's native shell. A same-UID fill could reduce accidental exposure at lower cost, but cannot support “the agent never gets the password.” Keep the previous accident-only browser discussion separate.
- **Approval and scope:** start with a fresh passkey assertion per use, one local identity and one exact HTTPS flow. A session unlock, reusable PIN or broad URL matching is more convenient but expands who or what can release a password without fresh approval. Timeout numbers in the research are trial defaults, not policy.
- **Key custody:** test per-entry encryption with a per-person, host-managed companion key. A desktop keyring is a poor default for headless service users; client-held wrapping is a separate design if protection from the host is required. No portable recovery for the synthetic pilot.
- **Continuation:** expose one reviewed post-login view, not the ordinary profile or raw browser controls. Returning only status with no follow-on action is easier to isolate but does not demonstrate useful delegation. Broader scopes, supported sites and real credentials need separate approval.

## Review and checks

Source cross-check and inline threat-model review for a documentation-only diff. No runtime, contract, session or authorization behavior changed; no independent implementation review or live verification was required or performed. The proposed boundary requires independent review and native evidence before real credentials. Documentation checks: repository project-view validator, issue doctor, relative-link check and staged `git diff --check`. No product tests run.
