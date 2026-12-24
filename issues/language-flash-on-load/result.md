# Diagnosis

Not fixed yet. Three separate causes:

- `web/index.html` carries the Finnish landing text, which can paint before `web/public/landing-bootstrap.js` replaces it.
- A remembered language whose messages load as their own chunk (the `later` list in that script, `isLoaded` in `web/src/i18n/index.ts`) is painted in US English until the chunk arrives, first by the landing and then by the app.
- After a change on another device, the account preferences are read only once the app frame knows the person (`AccountPreferencesProvider`), so the remembered language stays until then.
