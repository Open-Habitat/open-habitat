# Result

Three causes, all in the order things load:

- The static landing was written in Finnish and turned to English for a language that has a file of its own. It now says nothing until its script has chosen, and the script carries the lines of every language and the same browser patterns as the app.
- The app started in English while such a language's messages loaded. It now starts when they are there; the static landing stays until then, at most three seconds.
- The person's choice was read only after the first account data had shown. It is now read beside that data, and the data waits for it for at most one second.

## Proof

- `ui-language.spec.ts`: a load with a remembered language whose file arrives late, and a load after a change made elsewhere with a slow preference read. Both failed before the fix.
- `languages.test.tsx` runs the landing script for every language and several browser preferences, and compares it with the app's own choice and texts.

## Limits

- On a device's first visit nothing is remembered, so the landing speaks the browser's language and the account's own comes with the first account data.
- If the preference read takes over a second, or the language file over three, the old change of language still shows.

## Decisions for later review

- The first account data waits up to one second for the person's language. The alternative, never waiting, shows the page in the old language first on a slow connection. The read runs beside the others, so it normally costs nothing.
