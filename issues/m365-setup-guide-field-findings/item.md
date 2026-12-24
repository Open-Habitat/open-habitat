---
created: 2026-12-18
updated: 2026-12-24
type: improvement
reporter: conductor
status: open
provenance: email
source_ref: field-test/m365-multitenant-2026-12-17
preparation: ready
priority: normal
related: ['@m365-tenants-setup-guide-shared-apps', '@m365-tenants-ui']
lane: m365-tenants
---

# Microsoft setup guide: six gaps found by a real multi-organisation setup

## Description

An external administrator set up Microsoft 365 on their own Habitat installation (v0.1.18) against a real home tenant: Read level only, a public-client Entra application with the guide's delegated read permissions and admin consent, first saved as a single-organisation application and then converted to a multi-organisation one with the guide's *Convert the app* path. The conversion worked as the guide promised. Sign-in, a second organisation, guests and Conditional Access are not yet tried; a member account in a second production tenant is planned next.

Where the guided setup was not enough without the person's own agent:

1. **Finding the right place.** The Finnish text says "Palvelimen ylläpito › Palvelinintegraatiot" while the English view says "Server administration › Integrations", and nothing on Entra's *Register an application* page ties it to the guide's step. Suggested: one name everywhere, and per step a line "You are in the right place when Entra's heading is X" (some *Done when* lines already do this).
2. **Choosing levels.** The person thought only one level could be set. The view does not say why one would pick fewer. Suggested: a sentence by the checkboxes: each level is its own Entra application that another organisation's administrator approves separately; one is enough for a test and more can be added later.
3. **Closing the dialog mid-way loses progress and silently changes tenancy.** The dialog was closed by accident while adding permissions. On the next pass "Whose accounts can connect" was back at *Only my organisation*, unnoticed, so the application was saved as single-organisation although it was already multi-tenant in Entra. Suggested: remember choices and step; confirm before closing mid-way; show the choice in the save summary ("Saving: Read, only my organisation"); surface *I already have an app* when returning to an unfinished setup.
4. **Entra's new default "Allow only certain tenants (Preview)".** Choosing *Multiple Entra ID tenants* now defaults to allowing only listed tenants and requires at least one; Save stays disabled and a *Manage allowed tenants* panel opens. The guide does not mention it and the step says "No picture". The person got stuck here. Suggested: "Choose *Allow all tenants* and Save; to restrict, add the organisation list's tenants to *Allowed tenants*", with a screenshot. Likely the same in new-application registration.
5. **Name and publisher.** Unclear what goes into the field and whether the Entra name must be changed too, since the step mixes Habitat's field with Entra's *Branding & properties*. Entra showed only "Open Habitat". Suggested: prefill with the tenant name and split "Required: name here. Recommended: the same name in Entra so the approver sees who runs the service."
6. **End state not visible.** After finishing, the person could not tell whether the conversion succeeded and had their agent check with `admin integrations list`. Suggested: the Microsoft 365 row shows levels and kind (e.g. "Read · multiple organisations · 1 organisation").

Also reported: the unverified publisher means another organisation always needs administrator consent (Entra: end users cannot consent to new multi-tenant apps without a verified publisher).

## Implementation

Direction 1 (Rivillä): the Microsoft row names saved levels and their app kinds even when the button counts are unchanged. It separates interrupted setup, missing list membership, other administrators' approval and untried sign-in. The guide names the Entra destination, what remains in Entra and what Habitat will store. The restricted-tenants item offers directory IDs from the existing Habitat list. It uses only the existing server view and in-page guide state; setup authority and writes are unchanged.

**Verified:** Chromium against the synthetic host at 1440 and 390 px in Finnish and US English: selected but not saved, saved, administrator approval needed but unobserved, and sign-in untried. The suite also checked resuming Permissions, conversion without changing the level count, and retrying an organisation-list refusal without resaving the app. Typecheck, lint and focused component/catalog tests passed.

## Next action

The restricted-tenants item still lacks a synthetic Entra illustration. Verify the guide and the resulting sign-in with a second organisation on a pilot installation; the synthetic browser tests do not establish Entra consent or sign-in. The pending decision on who may edit the settings is outside this display change.

## Comments

### 2026-12-18T04:32:01Z · @conductor

Also in scope: the guide should say that without a verified publisher another organisation always needs administrator consent (the reply to the tester promised this).

### 2026-12-21T20:40:50Z · @conductor

21.12.2026: next action is one prototype round (persistent summary vs step guide of what the administrator has stored); prototypes need no separate approval.

### 2026-12-21T21:22:23Z · @audit

Next round: where can an administrator see what Habitat has actually stored? Compare step-local guidance plus a compact result on the Microsoft row with a persistent per-level summary reopened from that row. Show Read alone, adding a level, interrupted Permissions and resume, conversion with a known or missing name, restricted tenants, unchanged counts after conversion, mixed kinds and a failed organisation-list write. Distinguish selected, saved, still needing another administrator’s consent and not yet tested. Show the same steps on desktop and phone in both languages.

Hold `46f02fa79` (v0.1.22) constant: resume, tenant guidance, naming and consent fixes are no longer alternatives. Keep `m365-seuraava`’s one Next button and `entra-organisaatiot-4`’s Levels and Organisations controls. This is server configuration, not the personal card or expired sign-in journey in December’s `integraatiot-1` through `-3`.

### 2026-12-21T21:34:25Z · @agent

Prototype round 1 is ready for Jari's choice: design-system/prototypes/rounds/2026-12-21-m365-tallennettu-1/ (NOTES.md). Recommendation: direction 1 (Rivillä). Questions and checks are in result.md; preparation stays pending until a direction is chosen.

### 2026-12-24T03:20:31Z · @audit

46f02fa79 and fd54cdb69 implement resume, tenant guidance and MicrosoftSavedFacts. The restricted choice in MicrosoftLevels.tsx is still text only. Add the synthetic restricted-tenants illustration and verify the saved configuration, consent and sign-in with a second organisation.

## Decisions

### 2026-12-22T12:43:29Z · @conductor

Jari 22.12.2026 on round m365-tallennettu-1: direction 1 Rivillä. The Microsoft row says compactly what is saved and each step of the guide says what it saves. Conductor defaults for the round's other questions, for later review: text may return beside the row's buttons; the 'Habitat has not tried sign-in' line stays on the row. Next action: implement in production.
