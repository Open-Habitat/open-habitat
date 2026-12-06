# Atlassian and Trello connection openings

First follow-up from the December 4, 2026 decision. Run `01m96b2k44sgjwv2gthcffjkqm`.

The opening keeps the requested access levels, their read/write effects and the distinction between requested and granted access. Trello still says which Workspace the connection reaches and how to connect another. The duplicated level summary is gone. Provider-tab and return-address guidance appear at sign-in, not in the opening.

“Need administrator approval?” opens the provider’s static, copyable request before and after opening the provider tab, and immediately below a sign-in refusal. A refusal does not establish that a policy blocked sign-in. Habitat does not send the request. The dialogs reuse the existing disclosure, copy button and dialog shell. Requested permissions, callbacks, authentication logic, and other providers’ behavior are unchanged.

## Verification

- Focused web checks passed: Biome, TypeScript and 2,466 Vitest tests.
- Locked Chromium run: 17 passed across Atlassian, Trello, IPRally and Google. Both changed providers were checked in Finnish and US English at 390 and 1440 px, using the synthetic provider tab and a refused callback. Tests exercised keyboard disclosure and clipboard copying without a request to the server, plus axe checks on the narrow refusal dialogs. An initial higher-concurrency run passed 16 of 17; the IPRally response body was unavailable to Playwright once and the case passed in the full rerun at two workers.
- Locked Explain-mode lab run: 8 passed, covering the opening and level-choice cards at both widths and in both languages.

No prototype, live provider accounts, push or deployment. The owning issue remains open for its other dialog work.
