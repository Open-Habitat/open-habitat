# Result

The 390 × 900 Chromium lab held the first status response for a conversation with a URL, pressed Send, confirmed that the message was kept, then let the conversation open. With 4× CPU throttling and up to 250 ms host reply delay, the timeline moved from y=753.81 to y=95.75. The regression failed against that 658.06 px jump.

The previously reported visible bubble replacement did not reproduce. While the status was held, the history-positioning layer hid the waiting row. The three baseline recordings each showed one visible bubble, at y=165.75 throughout, after opening.

The view now reserves the first-message layout as soon as the catalogue says this conversation has no native history. It does not infer that from an unread or empty-looking transcript. The kept-send and delivery rules did not change.

The held-status case passed all three stressed Chromium repeats: the timeline stayed at y=95.75 through the first reply, with one visible message bubble. The separate send-after-opening case also passed all three repeats at 390 px.
