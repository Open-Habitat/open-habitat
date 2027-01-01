# Microsoft account card with limited access

- The badge says **Rajattu** / **Limited** when whole services are missing. It does not imply the connection has Full access. The notice below names what is missing.
- The shared card header reserves width for the account identity before fitting the badge and controls. The controls wrap inside the card as space runs out, and exceptionally long text can wrap within the badge or notice.
- Microsoft Graph's `Files.*.All` permissions cover files the person can access; `Sites.*.All` permissions cover SharePoint site content. The two old rows were not a breakdown of these scopes: Habitat derives the same access from either scope family and uses one on-demand file tool for both. The card now shows **OneDrive and SharePoint** once when their displayed access and status are the same and neither has separate sync details. Distinct states and old syncs retain separately named **OneDrive** and **SharePoint** rows. The detailed grant still lists the actual scopes; no permissions changed.

## Proof and limits

The Chromium lab replayed a synthetic account with a long address and organisation, mail access, and all five other displayed services missing. At 390, 760, 900 and 1280 px in all six interface languages plus the expanded pseudo-locale, it checked that rendered elements and the header content stayed inside the card, the address took at most four lines, the actions moved below the identity at phone width, and the notice named the combined file access once. All 28 before/after pairs were inspected: the old badge crossed the card edge at compact widths and squeezed the address to one character per line at 1280 px.

The 14 integration browser tests and three Microsoft folder-pin checks passed. Type checking, 308 focused component/catalog tests, lint on changed web files, and the generated UI reference check passed. The component tests include a separate old OneDrive sync row. No live Microsoft tenant was used.
