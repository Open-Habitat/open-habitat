# Result

The Server title no longer splits around its warning dot. At 390 CSS pixels
in Finnish, Palvelin, the time, Historia and Keskusteluun fit in the same
heading row even with the warning present. At tighter widths the header can
wrap between controls instead of breaking the title. The focused Chromium
regression checks the title’s actual line boxes, the controls, and overflow.

## Changelog

Server state: keep the heading and warning together on phones.
