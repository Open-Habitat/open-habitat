## Result

Outputs shows the list and preview side by side only when the page itself has at least 820 px: 460 for the list and 360 for the preview. Below that it uses the phone's one-pane layout without changing the sidebar. Returning from a preview by either Back control restores the list's scroll position and the opened row's focus.

Schedules now makes the same decision from the room left to the page. A narrow model card gives the model, fallback and billing text room by moving the row label above the value. The folded places strip uses its full width for labeled links, including when opening a file editor folds the sidebar automatically; the person's sidebar choice is unchanged.

## Verification

- Outputs, Schedules and the editor's places strip each passed three Chromium runs over representative widths from 761 to 1440 px, including both sides of the layout transitions and the 390 px phone baseline. The sweep used both sidebar states. Outputs also covered browser Back and Forward, the in-page return, a direct link, keyboard focus, list scroll and axe.
- Reviewed Outputs screenshots at 800, 900, 1024, 1100 and 1280 px in both themes and sidebar states. Reviewed Schedules and the open-file layout at 820 and 900 px in both themes and sidebar states. The text was readable and the folded strip's place names stayed on one line.
- The companion sweep measured Workspaces, Settings and a conversation's text-file panel at the same widths with both sidebar preferences. The smallest measured desktop surfaces were 365, 400 and 362 px, respectively, with no horizontal overflow. Settings already hides the sidebar where it needs the room, and a narrow conversation can give the file the whole reading area. No further instance of the fault was found in the sweep.
- The existing Outputs address/navigation, Schedule action and Settings breakpoint tests passed. Static, type, unit and component checks passed (3,120 tests).

## Changelog

- Outputs and Schedules stay readable in narrow windows, and place names stay intact when opening a file folds the sidebar.
