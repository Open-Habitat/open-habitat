# Protected Microsoft calendar: read slice

The protected Outlook connection can list events in the primary calendar, read one from the list, and show availability. Calendar reading is a separate choice, off on new and upgraded connections. It includes private events. Availability returns times or dates and Outlook's statuses, not event details. An incomplete result does not establish that a gap is free. Event text can contain links; it is untrusted data and the companion does not follow them.

## Consent and what stays out

Use delegated `Calendars.Read` and grant admin consent again in each organisation that wants calendar reading. No calendar grant is required for files or mail. `Calendars.ReadWrite` already covers reading and is an option if an administrator prefers one consent round rather than a second when writes are ready; it does not give the agent any writes in this release. The default recommendation is `Calendars.Read` because it is enough for the released feature and no safe write date is known. After consent, renew the protected sign-in if Settings still shows the grant as missing. Habitat checks the actual grant and keeps the read switch off until the person turns it on.

The parent approved reading first and deferred private appointment changes. A check that an event has no attendees is not sufficient if Outlook can change it between the check and the write. A missing attendee field, or an occurrence whose series is unverified, is not proof of privacy. Microsoft documents that deleting a meeting can send cancellations; ADR 0049 also requires explicit approval for deletions. Do not copy the draft read-before-write approach for calendar mutations. No appointments can be created, edited or deleted by this connection; invitations, responses and shared calendars are out of scope.

## Verification

- Synthetic Entra and Graph with the real relay and distinct Linux UIDs: an existing file/mail connection without calendar consent; consent and sign-in; off until chosen; list, detail and availability; malformed and second-UID requests with no provider dial; off again and across restart. The existing file/mail trial driver still passed in its synthetic lab.
- Race-enabled companion and relay tests cover both calendar grants, old preferences, the site ceiling, real calendar-view dispatch, private details without provider IDs or structured meeting links, local recurrence through DST, and floating and converted all-day dates. Availability retains both the event's dates and verified occupied hours across zones; an unknown original zone cannot establish a free gap.
- Pages stay inside the companion. It rebuilds only verified numeric continuations and checks the application again before dispatch. Tests reach an event past the first page, detect a moved page boundary, and return incomplete data at the budget or an unusable continuation. A multi-page read is not a reservation or an atomic snapshot.
- Focused contracts, the generated UI reference, language catalog checks and `scripts/test-web-fast.sh` passed. The first web-fast attempts encountered known unrelated timing checks (`editor-preview-unit-check-under-load`, `read-only-return-offset-check`); the two-worker run passed all 3,251 tests. An unrelated Go migration-test cleanup failure reproduced on the unchanged branch base and was filed unlaned as `microsoft-name-migration-test-cleanup`.

## Real trial (not done)

1. Use a reserved organisation and a dedicated Microsoft mailbox, with Entra security defaults on. Register the protected confidential Web application and certificate as in the operator guide. Use the protected browser sign-in, not device code. Start with file and mail consent only; show that file and mail reads work and that Calendar is locked.
2. In Entra, add delegated `Calendars.Read` and grant admin consent again. Recheck the connection and renew its sign-in only if the grant is still missing. Confirm files and mail keep their choices, and Calendar reading is still off. Confirm a denied calendar call from the relay with it off.
3. In Outlook seed the primary calendar with a private event, a weekly occurrence spanning a daylight-saving transition, an all-day event created in a non-UTC zone and events marked free, tentative, busy, out of office and working elsewhere. Add a distinct event to a secondary calendar as a negative control. Turn on Calendar reading. Compare list, single-event detail and availability with Outlook: dates for all-day events, the same local hour on both recurring dates, and no secondary-calendar result or event details in availability. Check what Graph returns for the non-UTC all-day event.
4. Use more than 25 entries to verify a second Graph page is read. Then exceed the three-page budget (25 rows each) and check that a partial answer does not imply free time. If Graph returns a different continuation form, verify the result reports incomplete coverage without following an unverified route. Turn Calendar off with files and mail left on: the relay must refuse the same reads again. Disconnect the dedicated account and remove its fixtures. Report only the behaviour and any limitations, not addresses, event contents or IDs.

## Changelog

- Protected Microsoft connections can read Outlook calendar events and availability when the owner enables calendar reading and the organisation has granted consent.
