# Result

The sharing menu is offered only when the person can do something now: named
sharing is available, or a live share exists that they may need to end. An
ended share row in the Taskfleet/gateway list no longer reopens the menu when
every sharing kind is off. A live named share still opens it while named
sharing is off, so its grants can be withdrawn; the menu says internal sharing
is paused and marks the recipients instead of claiming the output is private.
Public links keep their own stop control, and the server's checks are
unchanged.

## Checks

- `internalShares.test.tsx`: an ended share with `named: false` hides the menu;
  a live named share stays offered and its private write clears it; a following
  share keeps the menu only on the newest version; named sharing with no share
  still offers it.
- `ViewHost.test.tsx`: with every sharing kind off, an ended share renders no
  sharing control; a live named share renders the menu and no public button.
- `./scripts/test-web-fast.sh`: 355 files, 3148 tests passed; biome and
  typecheck clean.

## Changelog

- The sharing menu now appears only when sharing is available or a live share
  still needs ending.

## Decisions for later review

- A live share is one with active recipient grants; public links use their
  existing pause/stop control. Ended or all-removed grants are history and
  offer nothing when sharing is off.
- The card still shows the server's paused-sharing note; the menu's icon and
  count now reflect the live grants rather than saying only you see it.
