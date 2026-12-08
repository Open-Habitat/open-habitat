# Rail hover help audit

The rail's `<nav title>` described the conversation shortcuts. Browsers inherit a native title from the nearest titled ancestor, so unrelated links and buttons could show those shortcuts. An icon button with a React Aria tooltip could get **both**. The rail no longer has a native title; `aria-keyshortcuts` and the Explain card still document the shortcuts.

## Inventory

Finnish examples below; the same controls use their corresponding English catalog entries. “Inherited” means the rail-wide shortcut title, not help about that control.

| Control and layout | Before | After and why |
| --- | --- | --- |
| Server name / NAH (where visible) | `<server> · Etusivu` inherited from the surrounding bold text; accessible name was only the visible server name | Same text on the link's own tooltip and accessible name: it opens Home on this server. |
| Close / reopen desktop rail | `Sulje navigaatio` / `Avaa navigaatio` in the control's tooltip, plus inherited help | Just the current action. The tooltip takes the same label as the button as it changes direction. |
| Phone drawer open / close | Only the accessible name when the opener had a badge; otherwise the matching tooltip | `Avaa navigaatio` even with the waiting-count badge; the accessible name still includes the count. `Sulje navigaatio` still closes the drawer. The scrim's `Sulje valikko` is unchanged. |
| Etusivu, Tuotokset, Ajastukset (when enabled), Agentin käytössä | Icon grid attempted a native title; collapsed fallback links had an accessible name but inherited hover help. Tiles could repeat the visible label; rows inherited the shortcut title. | Icon grid and collapsed links use their own named tooltip; labelled tiles and rows (including the phone drawer) use their visible text without repeating it on hover. Ajastukset includes the current count in its accessible name when present. Each link keeps its destination. |
| Phone toolbar Home (away from Home, where shown) | `Etusivu` accessible name, no hover help | `Etusivu` also on hover, since it is an icon-only shortcut to Home. |
| Search door | Icon: `Hae keskusteluista` plus shortcut in native title/name. Row: visible text and shortcut key, inherited title on hover. | Icon keeps the correct native title and name; the row no longer inherits unrelated help. Both open conversation search. |
| Oma selain (when running; not in the collapsed fallback) | Compact adaptive control: native title and accessible name describe the browser and its live state. Wide row / drawer: visible browser and state with inherited help. | Compact keeps that stateful title; labelled rows no longer inherit the conversation shortcut. Opens the person's browser. |
| Connection lamp (not a button) | Connection state on its own titled wrapper | Unchanged; it reports status, not an action. |
| Notices bell (when present) | Current notice count and any urgent condition, with the rail title also eligible on icon-only presentations | Same dynamic label without an inherited title. Opens notices; moving it between rail, toolbar and conversation header does not change the action. |
| Clear workspace filter, refresh, new workspace | `Tyhjennä haku`, `Päivitä`, `Uusi työtila`, plus inherited help on icon controls. Single-workspace create link already reads `Lisää työtiloja`. | Existing action labels only; the visible single-workspace link no longer inherits help. |
| Collapsed all-workspaces button | `Kaikki työtilat`, plus inherited help | `Näytä kaikki työtilat` / `Show all workspaces`: pressing it expands the rail to reveal the list. |
| Conditional “shared with you” links and single-workspace link | Visible conversation/workspace names with inherited title | Names only; they still open their specific conversation/workspace. |

`scheduled-runs` inserts Ajastukset only when enabled. `workspace-header-c2a` has graduated: a saved false value is accepted for older preferences but cannot restore an alternate rail or header. Workspace icons and rail motion change presentation lower in the rail, not the top controls' actions. The bell's placement depends on the conversation/editor layout, not on the retired switch.

## Verification

Focused web checks passed (Biome, TypeScript, 2,466 unit/component tests). The adaptive rail, keyboard help, and workspace header browser specs passed all 48 runs with two Chromium workers and three repeats, including the rail's axe check. The new hover case checks ownership and accessible description rather than freezing copy; it also checks that no native title competes with the tooltip and that phone rows don't inherit a title. This is host-backed synthetic evidence, not a deployed-server check.

Reviewed the final diff locally for link routing/focus, measurement copies, responsive controls, and both catalogs. No changes to session handling, contracts, daemon state, or authorization; no independent model review needed.

## Decisions for later review

- Keep conversation keyboard help in Explain and `aria-keyshortcuts`, rather than retaining a rail-wide hover hint or adding a new help button. The shortcuts apply to navigation through conversations, not to the unrelated controls under the pointer.
- Give icon-only destinations their own hover/focus tooltip; leave fully labelled links without redundant help. Keep the compact search shortcut and browser state where they already convey useful information. Use opt-in help on `LinkRow`, not an automatic tooltip on every link with an accessible name.
