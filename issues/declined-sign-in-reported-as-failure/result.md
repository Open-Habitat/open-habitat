# Result

Back drops the pending administrator write without a failure, a success notice, or a retry. The write layer marks only requests that the shared sheet actually dismissed. A refusal after a confirmed retry, a refusal when the sheet could not open, and an uncertain write keep their previous handling.

Checked the gateway's registered administrator writes against their browser callers: server name and language, storage and live limits, access and invitations, integrations and organizations, AI settings and onboarding, shared key changes and distribution, site text and rules, and public address removal. The gateway, its recency check, and read-only previews are unchanged.

**Evidence.** Before the fix, the server-name browser regression kept the uncommitted text after Back; the confirmation unit regression also classified a second refusal as Back. All four cases in `admin-confirmation-passkey.spec.ts` passed after rebasing. This covers the full Back interaction for the name and invitations and the successful confirmation and write for invitations, not a live trial of every administrator page. Web static checks, type checking, and all 2,810 unit and component tests passed.

**Decisions for later review.** Mark the original `Response` only after a local dismissal and handle the decline separately from success. Treating every `reauthentication_required` as a dismissal would hide refusals that were not the person's choice; returning a fake success would advance editors or update displayed values without a write. In bulk steps, stop sending the remaining items on Back and retain any results already reported.
