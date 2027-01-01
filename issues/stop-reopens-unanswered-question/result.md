# Result

The host and Pi's question tool now both read an empty abort as leaving the question open when it followed a quoted answer before the model produced anything. The answer remains in native history. A partial response, an earlier completed response, or an explicit close still closes the question. No browser-specific record decides whether a question is open.

The native branch regression failed in Go and JavaScript before the fix. The focused Go tests passed eight repeats, and the Pi extension's question tests passed. The browser case waits for the quoted answer to be recorded, presses Stop before the synthetic model produces output, then reloads and checks that the original choices are usable. It passed three times with one Chromium worker, 4× CPU throttling and up to 250 ms host reply delay. The same branch rule covers a direct answer cut before any output; it does not depend on there being a returned copy in the field.
