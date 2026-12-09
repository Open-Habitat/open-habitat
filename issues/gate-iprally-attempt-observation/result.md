# Result

**Test defect.** The recovery spec waited for the start POST's response event, then read the body separately after the click. The gate error was Chromium's `Network.getResponseBody: No data found for resource with given identifier`. Playwright appends its navigation hint to protocol errors from that body read; it is not evidence that the IPRally start button navigated the app. At the failing line the test had not clicked the provider link. The start handler requests an attempt and updates the dialog; the provider opens only when the person follows that separate link.

The spec now compares the attempt IDs on the two paste-back PUTs, where they are already captured in Playwright request data. That proves the restarted dialog uses a new attempt, not merely that the host issued one, without depending on Chromium retaining the start response body.
