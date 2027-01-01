# Result

The phone drawer and expanded sidebar no longer repeat the workspace name beside a conversation title, in any section. The row link still names the title and workspace for assistive technology. The workspace badge names the workspace on hover and keyboard focus, including when ordinary help replaces its tooltip, and opens its card. Group headings, the browser flag, age and faces keep their places. The collapsed rail already used badges without inline names; its rendering, search results and the switcher were left alone.

Automatic badges already resolve a collision by assigning the next free hue for the same initials. The browser fixture gives two workspaces the same initials and starting hue, and checks that their rendered colours differ in both themes. This keeps the existing palette and its limits rather than introducing a second kind of badge.

## Evidence

Reviewed paired synthetic Chromium captures at 390, 900 and 1280 px in light and dark. The flagged row and the age still fit, and the long title shows more text at each width. Captures are saved outside Git in the designated `rail-names` evidence directory. The captures use a synthetic browser request; they are not a live installation or physical-device check.

Focused Chromium specs covered row text, titles, headings, badge hover and focus, phone and collapsed rails, the search switcher, browser flags, age and faces. The quiet-list spec passed on rerun after fixing the ordinary-help heading. Four optional worker fixtures were skipped. TypeScript, 335 focused unit tests, changed-file lint and the generated UI reference check passed. The full Go and browser suites were not run.
