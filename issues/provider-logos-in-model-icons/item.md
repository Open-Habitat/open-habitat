---
created: 2026-12-16
updated: 2026-12-16
type: feature
reporter: jari
status: testing
priority: normal
provenance: chat
provenance_detail: maintainer request relayed by the conductor on 16.12.2026
source_ref: taskfleet:01m9yq0cjrb3jdb04gb1nnmf6x/request:provider-logos-in-model-icons
originating_run: 01m9yq0cjrb3jdb04gb1nnmf6x
originating_run_kind: spinoff
lane: provider-logos
preparation: ready
---

# Provider logos in the model icons

## Description

Jari asked for the model providers' real logos in the model icons: Claude's starburst, Google's mark, OpenAI's, and the others in the catalog. Today the Kehys model glyph (`workspace-header-model-icons`) draws an original picture per provider inside the tier frame, and its done criteria said "original glyphs, not provider logos".

Prototype round `design-system/prototypes/rounds/2026-12-16-palveluntarjoajien-logot-4gb1nn/` shows three ways for a logo to meet the tier frame and thinking stroke (in the frame, beside an empty frame, alone with words) in every place the glyph appears today, for all nine catalog providers, in light, dark and high contrast at desktop and phone widths. `result.md` holds the directions, each provider's brand terms with sources, and the recommendation.

## Decision

Jari reviewed the round on 16.12.2026 and decided to use the provider marks without waiting for permission. The implementation uses **2 Rinnalla, in brand colours**: the mark stands alone beside the smaller Kehys frame and its thinking stroke. Use the round's ink variant where brand colours are not legible; leave models from unknown providers unchanged.
