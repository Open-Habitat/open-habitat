# Teams approval: what you can review

The card shows the proposed chat message, channel post or channel reply in its own text box. Paragraph breaks stay. On a long message, the box scrolls separately and tells you to scroll; the warnings and decision follow it. There is no agent signature or signature setting.

The preview shows up to 4,000 Unicode code points. It warns before the decision if the end or other details are missing. HTML is shown as literal source, never rendered as markup or turned into clickable links. Mentions and attachments have their own warnings; the card does not try to render them or predict notifications. Ordinary right-to-left text retains its reading direction. Invisible and direction-changing control characters are marked visibly instead of taking effect in the preview.

## Other approvals checked

- **Outlook mail:** new messages and readable drafts show the body, address lists include To/Cc/Bcc, and the card says when no copy will go to Sent Items. Replies and forwards show the new text and warn that the original content and any attachments are not shown. Reply-To is used when available; the other addresses listed for Reply All are from the original message, not a resolved delivery envelope.
- **Calendar invitations and shares:** forwards and cancellations show the supplied note. Calendar sharing names the address as well as the display name when available, and warns if details were supplied in an alternate form the card cannot read. OneDrive and SharePoint shares show the invitation text, named recipients, and relevant access changes such as expiry or removal of inherited access. Share-link creation discloses an expiry or password requirement without printing the password in the summary.
- **Deletion:** deleting a mail attachment identifies its parent message. Calendar deletion warns about possible cancellation notices when the lookup cannot settle whether the person is the organizer. Long action, account and consequence fields can still be shortened, but the card now says so.

## What the approval guarantees

On the normal guarded path, the card is derived from the proposed Pi call. The hook does not rewrite the call and only a positive answer to that question lets it proceed. Below the preview limit, ordinary Teams text is shown from the call's body with paragraph breaks intact (CRLF is displayed as a line break). Explicitly marked characters and HTML source are not a simulation of what the recipient will see. Lookups, including a stored mail draft, are observations; the pinned Microsoft relay can normalise inputs or transform mention shorthand, and Microsoft can process or render the result differently. No live Microsoft send was used for verification.

A stronger guarantee would prepare the effective outbound request after relay normalisation, bind the approval to that specific account, destination and prepared request, then consume the approval once at dispatch. A mutable draft would need a version precondition where supported, or a fresh preview and decision if it changed. That would bind what Habitat sends, not how Microsoft renders or delivers it. This change does not add that binding.

## Evidence

- The preview introduced an unresolved schema reference in the Taskfleet Pi trial, so even a ready conversation could not show its message box. The Chromium trial reproduced it alone and under throttling; it now opens, shows the proposed content, and completes both approval choices and the second-tab check.
- Focused hook tests: short and long multi-paragraph text on all three Teams send paths, the 4,000-character boundary, HTML, mentions, attachments, right-to-left script, invisible controls, and Outlook/calendar/share/deletion details. Focused Go checks cover preview validation, the controller, and the pinned Pi approval path; the generated contracts and fixtures validate.
- TypeScript, focused component/catalog tests and the `permission-question.spec.ts` browser spec cover the card. The browser cases check keyboard scrolling to the last line and reachable decision controls at 390 and 900 px in Finnish, US and UK English, Simplified and Traditional Chinese, and Japanese. New labels and warnings use the interface language; daemon-authored action summaries are still Finnish, as before.
- Viewed paired synthetic lab captures at 390 and 900 px, at the beginning and after scrolling to the final sentence, and the preview's Explain card at 390 and 1440 px in Finnish and English. PNGs and static HTML are in `/var/tmp/agent-keep/teams-approval/`. No installation screenshots or real messages were used.
- One Astra review found two missing disclosures: flattened calendar-sharing arguments and sending mail without keeping a Sent Items copy. Both were fixed and covered by focused tests.
