# Result: operator-run release mirror

ADR 0045 was accepted on December 12, 2026. Quickstart and named-release
upgrade use one Bash block. Direct GitHub download remains the default. In
mirror mode the block reads the selected and archive-source release responses
from a separate trusted directory and downloads only assets from the explicit
HTTPS base. It independently verifies the product and manifest, then checks
all selected archive sizes and digests against both the manifest and the
source release before unpacking or publishing. The guide describes staging
the handoff on a connected machine and transferring the guide and metadata
off-mirror. The README and website Try page offer the trusted local guide.
No host CLI, build or release pipeline change; no website publication.

## Evidence and limits

- `python3 scripts/test-release-download.py`: ten tests passed against a
  disposable loopback HTTPS server, with curl verifying its fixture
  certificate. The fixture blocks GitHub for the target runs. It verifies
  direct download, the connected-machine export, a mirrored first install's
  inputs and a successor whose integrations archive is still under the older
  tag. Missing selected or source metadata, wrong metadata, tampered product,
  manifest or late reused archive, inconsistent pins and redirects are refused
  without any `tar` invocation or change to incoming files.
- `python3 scripts/validate-project-view.py`, `git diff --check` and the local
  website build passed. The built Try page link and operations anchor matched.
- Critical `/llm-review` used an independent finder (`claude-fable-5-2`) and a
  focused verifier (`gpt-6-astra`). `/assess-findings` found five local fixes
  (direct-route coverage, fixed target staging parent, ADR index, mirror read
  permissions and printed handoff) and dropped one gate expansion. No
  actionable issue remained. Test log and review/assessment artifacts are in
  `/var/tmp/agent-keep/release-mirror/`.
- No mainland test, live GitHub release or live host upgrade was run. The
  fixture changes fixed system paths to disposable ones and the product
  executable is synthetic. It establishes release-download behavior, not
  actual host preparation, upgrade compatibility or regional reachability.

## Decisions for later review

- Reuse the download block with a verification-only `stage_only=yes` switch
  on the connected machine, rather than documenting a second implementation
  of the pin checks. It emits the original metadata and a tag/asset tree
  without executing the downloaded package or touching incoming releases.
- Leave the new recipe test focused and explicit in `TESTING.md`; wiring it
  into the release gate would expand this operator-only cut. Keep the GitHub
  route covered by the same synthetic transport fixture.
