# Designer drafts

This directory contains the current design's reference screens and their shared
`support.js`. The design is described in [design.md](../design.md); the live
components are in `web/src/components/` and the shared values in `../tokens/`.

The references are updated in place when the design changes, and Git preserves
the earlier versions, so the tree holds one design target per view.

## Which draft is the reference for what

Each view has one owning draft:

- `Navigaatio ja asetukset.dc.html`: navigation, the return view, the workspace
  page and settings.
- `Kontrollitilat ja agentin tila.dc.html`: shared control interaction states
  and the agent-state presentation.
- `Agentin vuoro.proto.html`: the agent turn, as chosen in the `/prototype`
  rounds. It plays a working turn (R replays) and overrides the older draft's
  bubble-free reply and collapsed thinking. It is built from `../prototypes/`
  (see its `AGENTS.md`), so a change goes into that library and is rebuilt here;
  an edit made in this file is lost at the next build.
- `Pi-keskustelun lohkot.dc.html`: conversation content for the other block
  families.

The older roundups (`Selainpolku`, `Puhelin`, `Tummat näkymät`) remain context
for the views no newer draft covers. Where their navigation, settings and
conversation-block examples overlap the drafts above, the owning draft is the
target; a design package that showed both would hand the designer two competing
designs for one view, so packages select by view ownership.

Some states in the drafts need facts the host does not yet provide, among them
states in `Kontrollitilat ja agentin tila` and the resolved-question history in
`Pi-keskustelun lohkot`. Those are conditional examples until native evidence
exists, not current production behavior.

## Opening them

The HTML files are simulated prototypes, including their state controls, and
they load preview libraries from the network. Third-party script therefore runs
in whatever browser opens them, which is why they are inspected in a separate
browser context without a personal profile. The synthetic lab comparison
scripts supply the bundled fonts and keep the prototype context separate from
the application.
