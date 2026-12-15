# Result: composer file picker keeps its rows in place

Confirmed in Chromium at 1440 × 900 CSS pixels, using the product with the
synthetic lab host. Open the composer's `@` picker on a four-file tree, leave
the pointer at the center of the first row, and select the next files with the
keyboard. The test holds preview replies to measure the loading states before
releasing short text, 80 lines of text, or a 404. The file list itself does not
change during these transitions.

| State | Picker top | Picker height | First row top | Row under pointer |
| --- | ---: | ---: | ---: | --- |
| Short loading / loaded, long loading | 636.81 | 206.19 | 703.00 | First file |
| Long loaded | 523.00 | 320.00 | 589.19 | None |
| Next preview loading / failed | 636.81 | 206.19 | 703.00 | First file |

Before the fix, the long preview enlarged the picker by 113.81 px and moved
all four rows up by the same amount. The preview contributed its content height
to the shared grid; because the composer is anchored at the bottom, it grew
upward. Size containment now lets the rows determine the height, with room for
a small preview even when the list is short. Longer previews scroll inside the
pane. The rule applies only to the file picker, not to the command picker.

After the fix, the picker and all four rows had identical rectangles at the
sampled states. The first file stayed under the pointer and clicking there
inserted it. The regression failed before the fix. The focused web checks, all
five cases in `lab-composer-lists-in-field.spec.ts`, and three repeats of the new
regression passed. These checks cover the synthetic Chromium journey, not the
original installation; the recording did not show the product.

`conversation-return.spec.ts` probes intermediate history positioning in a
separate journey. The history view's keyed remount and first-visible-position
handling are not on the reproduced picker path. No chat-switch behavior was
changed or diagnosed here.
