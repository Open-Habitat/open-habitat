# Microsoft 365 setup: what the guide saves and what Entra allows

## Implementation audit

Read against the current guide and server integration row, after `46f02fa79` and `fd54cdb69`. The original field analysis follows below.

| Gap | Current state before the illustration |
| --- | --- |
| 1. Find the page | The account guidance uses the visible Integrations / Integraatiot tab name; Entra arrival cues include Register an application on the Name item (`entraArrival`). |
| 2. Choose levels | The shared picker has independent ticks, says Read is enough for a trial and explains separate administrator approval and adding levels later. |
| 3. Resume | The settings row holds the interrupted walk in memory. Reopen restores kind, level, choices and position; the save facts name the level and audience, including when using an existing app. Closing does not prompt: the mounted dialog retains the draft until the settings view is left. It does not survive reloading. |
| 4. Allowed tenants | Both paths explain the restricted and unrestricted choices, show copyable directory IDs when available, and distinguish the Habitat list from Entra. The band still used an adjacent screen and the text omitted the Preview suffix and the reason Save can be disabled. |
| 5. Name and publisher | An existing list name is reused; otherwise the guide requests it. It distinguishes Habitat's name from Entra branding and tells an unverified publisher to get separate administrator approval for each app used in another organisation. |
| 6. See the result | `MicrosoftSavedFacts` names saved levels and audiences and counts listed organisations without claiming approval or sign-in. |

Both shared setup paths now show the same synthetic tenant-choice band. It places **Allow all tenants** above the restricted option and shows where **Manage allowed tenants** opens the list with fictional entries. Conversion copy identifies an empty restricted list as a reason Save is disabled.

[Microsoft's registration guide](https://learn.microsoft.com/en-us/entra/identity-platform/quickstart-register-app) and [Business Central walkthrough](https://learn.microsoft.com/en-us/dynamics365/business-central/dev-itpro/ai/use-mcp-server-non-microsoft) confirm **Supported account types**, **Multiple Entra ID tenants**, and **Allow all tenants**. [Microsoft Graph's preview reference](https://learn.microsoft.com/en-us/graph/api/resources/allowedtenantsaudience?view=graph-rest-beta) confirms at least one entry is required; [Entra's policy guide](https://learn.microsoft.com/en-us/entra/identity/enterprise-apps/restrict-multitenant-apps) confirms policy can require restrictions. Microsoft's public docs consulted did not confirm the exact labels **Allow only certain tenants (Preview)**, **Manage allowed tenants**, or the pane title **Manage allowed tenants (Preview)**, nor a universal default or the exact Save-button behaviour. Those labels match a [public walkthrough of the conversion UI](https://michev.info/blog/post/7624/new-ui-to-manage-allowed-tenants-for-entra-id-integrated-applications), not a live check of either path.

**Verification:** The Microsoft Levels and catalog unit specs passed (264 tests), as did the full fast web check (Biome, TypeScript, 2,810 tests). All 8 tests in `microsoft-shared-setup.spec.ts` passed with one Chromium worker. Inspected 12 device-scale-factor-2 captures of registration and conversion at 1440 and 390 CSS px in light, dark and high contrast: both radio labels, the manage link and both fictional entries are legible, with no clipping. Reproduce the captures by setting `OH_ENTRA_TENANT_CAPTURES` to a scratch directory when running the spec. The synthetic evidence is kept in `/var/tmp/agent-keep/m365-setup-guide-field-findings/`.

A live Microsoft check was deliberately not run; consent and sign-in with a second organisation remain open.

### Decisions for later review

| Choice | Alternative | Why |
| --- | --- | --- |
| Use one annotated synthetic crop for registration and conversion, with the pane inset below its link. | Separate full-screen facsimiles. | Both paths share the choices; the crop keeps both visible at 390 px and doesn't imply that the inset matches the portal layout. |
| Show restriction selected only as an example; keep both choices and retain the policy caveat. | Treat unrestricted as a fix for Save, or document the observed preselection as universal. | The intended audience and administrator policy decide; the empty list can be fixed without widening access. |

**Fix the silent restart and the missing tenant choice first.** A pilot administrator could save Read successfully in Habitat without enabling it for another organisation. The two systems make separate decisions. Neither a successful save nor the CLI listing verifies Entra.

Scope: source trace on `main` at `7854fa44f`, compared with `v0.1.18` using `git log v0.1.18..main -- <paths>` and path diffs. The pilot's observations are in [item.md](item.md); no live tenant, sign-in or second organisation was tested here. Below, `Levels` means `web/src/components/MicrosoftLevels.tsx`, `copy` means `web/src/text/microsoftLevels.tsx`, and `row` means `web/src/components/ServerIntegrations.tsx`.

**Since v0.1.18:** none of the six behaviours changed. No commits to Levels, copy, row, `MicrosoftOrganisations.tsx`, `text/serverIntegrations.tsx`, the organisation mapping, gateway app handler, daemon table or CLI listing. The navigation and referral strings below survived other settings edits. `03c91c209` changed failure rows in `ServerIntegrationsSettings.tsx`, not success feedback; `34fa83e8f` explains later sign-in failures, not registration. `9b765fdc3` and `3b3ac109e` changed broker file helpers; `a52c6f3c1` rejects an unrelated request field. None changes app validation or selection.

## 1. Finding the page — naming defect; orientation is a design choice

**Partly confirmed.** The server area actually uses matching short names, *Integraatiot* / *Integrations* (`web/src/components/Account.tsx:884–906,993–1006`, `web/src/text/serverSettings.ts:7,13`). Both languages direct people to longer names elsewhere: *Palvelinintegraatiot* / *Server integrations* in `web/src/text/integrations.tsx:307,568,1000,1255`, `web/src/app/settingsIndex.ts:854`, `web/src/text/settingsIndex.ts:408` and `web/src/text/explainMode.ts:2259,5154`. Align directions with the visible destination in each language; keep old terms searchable.

The guide links to App registrations and names New registration, then jumps to fields. *Register an application* is image alt text, not the visible step title. The completion cue describes the **next** page (Levels:688–716,757–766; copy:403–408,439–444,464–470). Try a visible Entra heading at each page change rather than repeating it for every field.

## 2. Choosing levels — design choice

**Single selection refuted; the cost of selecting more is unclear.** All missing levels start checked separately for each kind. Independent checkboxes feed an ordered set; the button counts selections (Levels:1590–1614,1696–1750,1829–1834). Both languages already say each level is a separate app (copy:77–82,382–389). Each organisation gets a consent link per applicable level (`web/src/app/microsoftOrganisations.ts:167–185`, `web/src/components/MicrosoftOrganisations.tsx:330–336`). Try saying beside the checks: “Choose one or more. Read alone is enough for a trial. Each level adds an Entra app for the other administrator to approve separately. You can add levels later.” Test comprehension before changing defaults.

## 3. Closing and reopening — confirmed defect

**Reproduction:** with no saved shared section, select several organisations and Read only. Register a multitenant app, close during Permissions, reopen Levels. The dialog now selects own only and all its missing levels. Choose Read alone again, take *I already have an app*, enter the same identifiers and save. This writes `microsoft_read`, not `microsoft_shared_read`. Closing itself writes nothing; a subsequent save can silently contradict the intended Entra setup.

- Close calls the parent directly; clearing `open` unmounts the dialog. Outside-click dismissal is disabled. The shortcut exists only on the first registration sub-item (Levels:1509–1532,1858–1863; row:1528–1543). Returning to Start **inside** the dialog instead retains the parent fields (Levels:1870–1918).
- Unmount loses kind, convert versus new, both sets of ticks, walk order/run, client entries per kind and level, typed owner directory and organisation label, and just-saved feedback. Walk also loses step/sub-item, errors, refusal and local saved markers. Reopen defaults to conversion and selects shared if **any** shared section exists, even unusable; otherwise own (Levels:1253–1283,1310–1319,1806–1834). Earlier committed levels, list entries and Entra work remain. A usable saved section can supply the owner directory again.
- Kind alone selects the section. Both kinds send client and owner directory IDs. Conversion reuses the own IDs and **adds** the shared section; it does not delete the own one. Adding a missing owner to Habitat's list is a second write and can fail after the first succeeds (Levels:320–332,1335–1389; `web/src/app/ServerIntegrationsSettings.tsx:117–159`). Normal registration ends on directory details with a generic Save, not an audience confirmation; conversion does warn (Levels:824–841,1003–1063,1398–1410; copy:411–414).
- **The daemon does not save or verify the registration.** The gateway calls the root broker (`internal/gateway/integration_apps.go:128–150`); it validates two distinct GUIDs and replaces the requested section (`internal/integrationapps/apps.go:63–69,98–135`, `internal/provision/protocol_integrations.go:123–127`, `internal/provision/integrations_linux.go:501–521`). The daemon uses own apps first and fills missing levels for listed organisations from shared apps (`internal/daemon/integrations/microsoft_orgs_linux.go:51–103`). Own-only can therefore work at home while offering nothing elsewhere. Conversely a shared section can point to a still-single app. A failed remote sign-in alone would not distinguish that from restrictions or missing consent.

There is no audience bit in either ID. An authorised [Graph application read](https://learn.microsoft.com/en-us/graph/api/application-get?view=graph-rest-1.0) by client ID could inspect `signInAudience` in the owner directory, but requires application-read authority absent from the guide's scopes (Levels:335–381). Even a multitenant audience can have restrictions. Do not add directory privileges or infer kind from a home sign-in. Preserve the interrupted walk in the current settings session and identify the actual target before saving.

## 4. Allowed tenants — confirmed guide defect on both paths

Conversion goes straight from *Multiple Entra ID tenants* to Save; the completion check only asks which account type is selected. Registration goes on to Redirect URI and Register. Both mark the relevant image missing (Levels:449–478,720–760,789–819; copy:428–432,571–598). The URI-collision advice can send someone with an empty list to create another app. The warning that any organisation can approve is also too broad for restricted apps.

**Same choice on new registration: yes. Same preselection everywhere: not established.** A pilot administrator saw *Allow only certain tenants (Preview)* selected and Save disabled during conversion. Microsoft's [change-account guide](https://learn.microsoft.com/en-us/entra/identity-platform/howto-modify-supported-accounts) describes the manifest, not the preview tab. Its [registration guide](https://learn.microsoft.com/en-us/entra/identity-platform/quickstart-register-app) names the dropdown but skips the follow-up. Microsoft's [new-registration walkthrough](https://learn.microsoft.com/en-us/dynamics365/business-central/dev-itpro/ai/use-mcp-server-non-microsoft) explicitly selects *Allow all tenants* before Register. None establishes a universal radio default. [Entra policy](https://learn.microsoft.com/en-us/entra/identity/enterprise-apps/restrict-multitenant-apps) can **require** restrictions on both creation and conversion. That is different from a preselected option.

Guide both paths conditionally, before Save or Register:

- If restricted, open *Manage allowed tenants* and add at least one entry. Include intended external directories for this app. For a home-only trial the home directory itself may be listed. [Graph's preview model](https://learn.microsoft.com/en-us/graph/api/resources/allowedtenantsaudience?view=graph-rest-beta) requires 1–20 entries and currently allows home automatically. Habitat's separate list permits 32 (`internal/integrationapps/apps.go:283–295`); it does not synchronise with Entra. Update both where needed when adding an organisation, for each applicable app.
- Choose *Allow all tenants* only if intended and policy permits. Do not widen access just to enable Save. Confirm the saved audience **and** restriction before diagnosing URI conflicts. Use a synthetic illustration, never a pilot capture.

## 5. Name and publisher — design choice

**Ambiguity confirmed; a mandatory Entra rename is refuted.** Habitat reuses a matching list label if it knows the owner and otherwise asks for a valid label. A new registration asks before collecting the directory ID. It suggests an app name including the label; conversion shows optional manual branding instructions on the first app only. Saving the label does not rename anything in Entra (Levels:640–679,704–717,808–811,1262–1283,1367–1386; copy:552–570). Split “Required here: your organisation's display name for the Habitat list” from “Recommended in Entra: include it in each app name so approvers recognise the operator.” Show known labels; don't invent a tenant name from an ID.

**Administrator consent — confirmed guidance gap, separate from the layout.** The shared choice mentions administrator approval, but the publisher note only describes the badge (copy:251–253,275–276,543–544,566–567). Say there on both paths: “If your publisher is unverified, always have an administrator in each other organisation approve each app it will use. Approval in your own organisation does not carry over. Send the links from Organisations.”

This is the right instruction for Habitat, not a universal rule about badges. Every guided level, even Read, includes delegated `ChannelMessage.Read.All` (Levels:373–383), which [requires administrator consent](https://learn.microsoft.com/en-us/graph/permissions-reference#channelmessagereadall) **even with a verified publisher**. The Organisations dialog can omit Teams messages (`web/src/components/MicrosoftOrganisations.tsx:329–336`, `web/src/app/microsoftOrganisations.ts:70–91`). Without that scope, [publisher-related blocking](https://learn.microsoft.com/en-us/entra/identity-platform/publisher-verification-overview) still applies to most new unverified multitenant apps requesting more than basic access outside home under [default risk-based consent policy](https://learn.microsoft.com/en-us/azure/active-directory/manage-apps/configure-risk-based-step-up-consent), not unconditionally in every tenant.

## 6. Seeing the result — design choice

**Confirmed on the collapsed row, not a total absence of feedback.** Completion returns to Start with Saved plus level names, the selected kind and its configured entries (Levels:1616–1644,1668–1696,1876–1901). The row counts distinct usable levels across both kinds and organisations, with names in tooltips/accessibility labels (row:936–1019,1101–1118,1187–1196,1253–1277). Converting Read can leave both counts unchanged: one level, one organisation. Organisations may even include listed entries without apps (`web/src/app/microsoftOrganisations.ts:7–16,158–175`). Counts do not measure consent.

`admin integrations list` returns local provider keys, usability and tenants (`internal/cli/admin_integrations_linux.go:15–38,110–128`), not Entra status. Show what it proves: e.g. “Read · shared app saved · 1 organisation listed”. Accommodate mixed levels and retained own sections; distinguish list failure from full local success. Don't claim remote verification.

## Focused fixes for Sol

1. **Resume without changing target (#3).** Close and reopen during Permissions in the same settings session: restore the same level, kind, choices, position and unsaved fields. Test both directions against opposite defaults, conversion versus new, and partial saves. Never replay a completed write or auto-retry an uncertain one. No durable browser storage needed.
2. **Make each save explicit (#3).** Show level and audience derived from the actual section beside Save and Save and continue, including the existing-app shortcut. Test the displayed target against the dispatched provider.
3. **Complete both shared Entra steps (#4).** Cover empty restricted list, required restriction, optional unrestricted choice and older UI without the choice. Correct the warning and completion cue; keep own-only unchanged. Check Finnish and both English variants.
4. **Align navigation references (#1).** Use the actual server-area label in directions, search results and Explain; check each locale against the rendered tab.
5. **State the consent requirement (#5).** On both shared publisher steps, tell unverified publishers always to obtain separate administrator approval in each other organisation for each app used. Do not promise that verification removes the requirement.

## One prototype round

Compare **A, guided steps** (current table with approval cost beside the checks, visible Entra heading, separate Habitat and Entra actions, compact result on the row) with **B, persistent setup summary** (selected levels and approval count, current destination, resume or use-existing actions and a per-level saved/remaining summary that reopens from the row). Keep the fixes constant. Try desktop and narrow layouts in Finnish and English.

Walk through a Read-only trial, adding a second level, interruption during Permissions, conversion with an unknown versus known label, restricted tenants, and completion with unchanged counts, mixed kinds or a failed list write. Ask the administrator to point out where they are, what will be saved, who must approve each app, and what remains untested without using the CLI.

## Prototype round 1: where the stored state shows

`design-system/prototypes/rounds/2026-12-21-m365-tallennettu-1/`; its `NOTES.md` has the states, reasoning and questions in full.

**Axis:** whether the answer to "what has Habitat stored" sits where the person acts, or in one lasting place.

| Direction | Decides | Cost |
| --- | --- | --- |
| 1 Rivillä | A compact result on the Microsoft row; each guide item says what it saves and what stays unknown. | The row carries text again beside its two buttons, and grows on a phone. |
| 2 Yhteenvedossa | The row is unchanged; Levels opens a per-level summary that stays through the guide. | The result is behind a button whose counts do not change after a conversion; production's pre-ticked levels show up in it; wider dialog, folded on a phone. |

**Recommendation:** direction 1. **Assumes from the host:** nothing new. Consent and sign-ins are named as things Habitat cannot see or has not tried.

**Open for Jari:** the direction; whether text may return to the Microsoft row; whether a row with everything saved and no outside approval needed should shrink to one line.

**Checked:** both directions in nine situations at 1440 and 390 px, Finnish light and dark, English light; finishing a save, retrying the list write, resuming, and removing a stored app. Console clean. Built with `build-round.mjs` to the untracked `design-system/prototypes/dist/2026-12-21-m365-tallennettu-1/offline.html`; a copy and the DSF 2 captures are in `/var/tmp/agent-keep/2026-12-21-m365-tallennettu-1/`.
