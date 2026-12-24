# Result

The browser host now writes the scenario beside the file and renames it into place, so a held fake Pi reads the old or the new value, never an empty one.

## Proof

Holding the file empty for 120 ms before the write reproduced the reported failure in 2 of 2 cases, with the same "element(s) not found" on the running command. With the rename, a 300 ms pause at the same place passed 2 of 2, and the unmodified fix passed 24 of 24 repeats.

The page was already listening: it showed the command's first output from the same stream, and a lost update would have left the running row in place, whereas the row left the running state. The daemon publishes every tool update to connected pages and keeps the newest one for a page that joins. This was a fixture fault, not a lost or late update in the product.

## Limits

The failure came once in a whole run and was reproduced by widening the window, not by waiting for it.

## Decisions for later review

- Fix the write rather than let the fake Pi ignore an empty read, because every loop that reads the file has the same exposure.
