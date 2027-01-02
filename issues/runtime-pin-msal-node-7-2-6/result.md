# Result: wait for the candidate to age

npm lists 7.2.6 as latest, published January 1, 2027 at 02:31 UTC. It had been out for less than two days when checked; 7.2.5 was still the newest eligible pin.

The [MSAL Node changelog](https://github.com/AzureAD/microsoft-authentication-library-for-js/blob/dev/lib/msal-node/CHANGELOG.md) says 7.2.6 rejects HTTP redirects in its default Node network client and raises MSAL Common to 16.18.2. This affects Microsoft sign-in or token requests if the server responds with a redirect. It does not change the app permissions. Once the release has aged, check native and protected sign-in against synthetic Entra with one shared MSAL copy; the provider adapter depends on shared error-class identity. No runtime change or live authentication test in this pass.
