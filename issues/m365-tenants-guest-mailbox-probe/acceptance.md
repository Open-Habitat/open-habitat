# Microsoft multi-organisation acceptance

For [m365-tenants-connection-identity](../m365-tenants-connection-identity/item.md)
and [m365-tenants-guest-mailbox-probe](item.md). Synthetic checks passed on
2026-12-06 at `4892b28987fa`; live Microsoft acceptance is pending. Both
issues remain in `testing`.

## Verified with fixtures

- **Host-backed Chromium, 4 passed.** With `umask 077`, private Playwright
  Chromium and two workers, ran `./scripts/test-focused.sh --area browser
  --spec microsoft-organisations.spec.ts` through the repository's browser
  suite lock. The member flow defaults to the home organisation; the same
  synthetic address can add a separate guest connection in another. The
  guest gets a files-only completion notice and card without mail. After the
  fixture gains a mailbox, recheck leaves the card files-only; renewal sends
  the existing address and guest tenant without a new organisation choice,
  after which the card shows mail. Guest removal leaves the member card.
  The spec also checked refusal states, admin list management, phone layout
  and the single-organisation shortcut. The host substitutes Microsoft API
  responses; these are UI and request-routing checks, not proof of the pin.
- **Go integration package passed with `-race`.** Ran
  `./scripts/test-focused.sh --area go --go-package ./internal/daemon/integrations`.
  `TestMicrosoftSignInPinsImmutableIdentity` and
  `TestMicrosoftRenewalComparesThePin` cover the stored home-account pin,
  tenant and object-ID agreement, and rejection of a different account on
  renewal. Other cases cover legacy migration, tenant removal without moving
  the connection, and independent same-address connections.
  `TestMicrosoftNoMailboxRegistersFilesAlone`,
  `TestMicrosoftMailboxProbeThatCannotDecide`, and
  `TestMicrosoftConnectionGainsAMailbox` check files-only registration and
  services, preservation on an undecided renewal, and restoration under the
  same tool prefix when a renewal finds a mailbox. The journal shape is also
  tested. These checks use synthetic Graph responses.
- **Web tests, 21 passed.** Ran `npm test --prefix web --` with
  `src/app/microsoftOrganisations.test.ts`,
  `src/components/MicrosoftOrganisations.test.tsx`, and
  `src/components/MicrosoftLevels.test.tsx`.
- **Native adapter fixture passed.** Ran `node microsoft-native.test.mjs`
  in a disposable copy with Node 22.23.2 and the locked MSAL 7.2.3 / MCP
  server 0.191.0 dependencies. Synthetic transport exercised guest import,
  pinned cache reload and refresh, rotation after process restart, and
  refusal of a second account in the same store. This was not a sealed
  runtime run; the opt-in Go native-runtime and pinned-rclone checks and the
  full gate were not run.

## Live checklist — parked

No documented, disposable, authorised live Microsoft fixture was found in the
repository's testing/operations docs or issue evidence. No live sign-in or
provider calls were made. Resume only with an owner-approved disposable Habitat
instance and browser profile, two allowlisted non-production Entra tenants,
a test member with a mailbox in the home tenant, the same test identity invited
as a B2B guest without a mailbox in the second tenant, and a seeded non-sensitive
file that the guest can read there. Have the fixture owner provision the test
app and consent for a level with both mail and files scopes (otherwise the inbox
probe will not run). Agree who may renew, remove or restore fixture connections
and clean up the fixture. Do not substitute personal or production accounts.

1. **Connect the member, then the guest.** Confirm the two cards name the
   right organisations for the same sign-in address. Privately check for one
   MSAL account per connection, the chosen tenant as authority, Graph `/me`
   `id` matching MSAL's tenant-local account ID, and the expected home-account
   pin on the guest entry. Record only match/no match, not actual IDs.
2. **Check the guest's mailbox and files.** Record the `mailbox_probe` outcome,
   HTTP status and allowlisted Graph code from the daemon journal. Expect
   `present` for the member and `absent` for the mailbox-less guest. Confirm
   the guest card says files-only, with no mail/calendar/contacts, and search
   for and fetch the seeded file from the guest organisation. If the result
   is `undecided`, do not count it as a pass even if sign-in succeeds. If the
   code is not allowlisted, record that fact rather than copying the body.
3. **Refresh and renew.** After access-token expiry, check that a read works
   without a new sign-in, then restart only the disposable daemon and repeat.
   Use Renew on the guest card when offered: it should skip organisation
   selection and retain the same tenant and pin; the member connection should
   still work. If the fixture also provides an authorised pre-upgrade
   connection with a disposable synced library, verify that it migrates
   without sign-in or loss of the existing sync; otherwise leave live
   migration unverified.

Record the build, pass/fail per step and the safe probe fields only. Do not
attach tokens, device codes, screenshots, raw Graph responses or full logs.
