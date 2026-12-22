# Result: Taskfleet 0.34.0

The strict v2 envelope decoding landed before the pin. The profile preview still decodes old and unqualified responses; neither authorizes a v2 launch. The private window compares the exact target and the checkout identity, including the filesystem birth timestamp. Unknown or invalid qualified frames do not authorize a browser action.

## Release evidence

The published tag resolves to `9833e8fefdb1deb299e1f053130e2b0bf810a365`. The GNU archives matched their sidecars, checksum list and dist manifest. The executable hashes were measured after extracting those verified archives:

| Target | Archive SHA-256 | Executable SHA-256 |
| --- | --- | --- |
| Linux amd64 | `7785f6363ae12224542177922f0aed273a1470981e8eb82a89793c7a7c3cbe4f` | `197ea2c01904580d156dfd15512abbebf46351fd5dfbfab2ed75189776db353c` |
| Linux arm64 | `1c193a938a94809a79026121c7554c685dc3d1133b6e58b568a0a1ad53cc6e71` | `d9d580ffb08975be1155e607f2b43750cd2d6acd5a03948b379384db8236e43a` |

- The upstream changelog and conversation contract describe additive v2 conversation evidence and checked-out run bindings, not a new isolated state format. The released binary still reports isolated schema 5. A pre-v2 writer cannot operate a checkout-bound v2 conversation; the native test verified that refusal against 0.33.0.
- The rebuilt amd64 core contains the exact released router. Both successor descriptors and their archive closures passed the `runtime-release-v13` verifier: staged admission from the published v0.1.22 manifest, and a router-only transition using an amd64 product fixture with the released 0.32.0 router. The product package passed `verify-release.sh`.
- The direct 0.29.1 → 0.34.0 owner gate passed for fresh, quiescent, live and waiting-resident homes, including a resident without a supervisor, an interrupted callback, a retained schema-3 lookup and the refusal cases. The 0.32.0 → 0.34.0 router fixture passed the same four home states (including both resident supervisor cases): the read-only preflight did not finish predecessor admission or touch a fresh home, and the successor saw the original records and supervisor identities. Neither fixture switched an installed host.
- The pinned amd64 executable ran standalone Pi 1.10.0 with the product hooks and a loopback model, including checkout refusal, lost-response lookup, scoped recovery, permission settlement and terminal history. No provider account or integration was used.
- Astra and Fable found no release-integrity defect. The review’s missing-fixture concern was refuted: `internal/host/testdata/taskfleet-0.34.0-version.json` is tracked in the pin commit. The native router-only fixture was strengthened to compare old and new supervision rather than inferring continuity from record readability alone. The verified model-review receipt is `2026-12-22-llm-review-taskfleet-0340-owner-trial`.

## Installer handoff

Use `successor-descriptors.py --rebuilt-core` with the actual predecessor release. For v0.1.22, use `contract_version: 1`, `policy: isolated-5`, `owner_protocol: staged-per-home-v2`. For the 0.32.0 product predecessor, use `router-only-v1`. Both authenticate `runtime/taskfleet/taskfleet` in each named generation, never the PATH shim or the archive digest. Preserve retained writer links and the bytes at live launcher paths. If staged admission is pending, retry the same approved operation with its original owner still installed. Keep a v2 writer available until its checkout-bound manual Pi conversations end.

The 0.32.0 executable and router-only manifest path were tested; the v0.1.23 release was not available during this qualification. Generate and verify its actual successor manifest when its assets are published. Native arm64, the installed-host swap and the integrated clean release gate remain to be checked before deployment.
