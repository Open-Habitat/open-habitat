# Users and access after local invitation redemption

After a person joins by local invitation, the administrator can reopen Users and access, see the new person, see the invitation marked Used, and make another invitation.

## Decisions for later review

- **Keep the real inviter.** The broker already records the administrator’s local subject, and the gateway transmits it as a string. The access schema now accepts `root` or an existing subject form for admission and removal provenance. Replacing a local inviter with `root` or omitting the actor would erase who acted. This changes neither admission nor authorization.
- **Show valid people with a warning.** The browser checks the list metadata and teams, then each person against the full entry schema. It omits invalid entries and offers a reload rather than hiding the whole panel. An incomplete list can settle an uncertain change only for a person it actually shows. The full wire list and mutation replies still require valid entries.

## Verification

- With the old actor schema, both Chromium invitation journeys returned HTTP 200 with a joined row attributed to the local inviter, but the row was missing in the UI. The test redeems the invitation through the actual gateway and browser passkey ceremony, with a synthetic browser-host broker and virtual authenticator. The broker package separately redeems a local invitation through its production writer and checks the resulting access actor and Used state using a fake host executor. No live installation or physical authenticator was used.
- Contract validation and fingerprint generation passed. The focused race-enabled Go checks passed for `internal/gateway`, `internal/provision`, `internal/cli` and the browser-host package. Web static and unit checks passed (2,570 tests), including incomplete reads and local removal replies.
- The final `local-sign-in.spec.ts` run passed all 25 cases and `server-access.spec.ts` passed all six. Both invitation journeys passed in three runs with two Chromium workers; these included a replay of the seed that exposed a test-only race reading the response during navigation. The test now reads the authenticated access response independently before reloading the page.

## Review

Routine risk: the patch changes response validation and read-side presentation, not any authority or mutation request. The independent finder and verifier confirmed three issues in the first diff. The final patch settles uncertainty for IDs returned in a partial read, covers local removal actors in change replies, and asserts the invite browser test renders a complete list. All three assessment items were fixed; no follow-up issues were filed. Review, assessment and regression evidence are in `/var/tmp/agent-keep/users-list-after-invite-redeemed/`.
