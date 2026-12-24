An open server browser panel explains when the site rule turns the browser off. When it sees an allowed, stopped browser again, it offers Start browser in place. The control has its own Explain card.

The Rules browser regression failed before the fix because the Start browser control was absent. After rebasing onto main, all four Chromium cases pass: Finnish at desktop and phone widths, US English at desktop width and UK English at phone width. They disable, restore and start the browser again without closing the panel. The Explain card's catalog and mapping were checked, but its rendering was not inspected separately. Live installation testing remains.

## Decisions for later review

- Offer an explicit start after a rule change instead of starting Chrome merely because a panel was left open. Use the same status read and confirmed start as the existing browser row.
