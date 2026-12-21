# Result: Taskfleet 0.33.0 pin

The strict capability decoder landed before the pin. It accepts both launch fields absent (0.32.0), supported with a null tuple, and a complete tuple with nullable launch identity; unknown fields still fail. The complete and unqualified examples were captured through the guarded 0.33.0 router. No production create route trusts a preview or uses the new fields as authorization.

## Release evidence

Both published GNU archives matched their checksum sidecars, the release checksum list and the dist manifest. The tag points to `2cfcd987317e02c2c115692ea7d7e29ccd88233c`. These are independently measured archive and extracted-binary digests, not local build hashes:

| Target | Archive SHA-256 | Executable SHA-256 |
| --- | --- | --- |
| Linux amd64 | `5b2307022710eb4e9eed55a2a3490b38fe337267a3388957145d72e40a30e6c0` | `a86b3d2746057b0803b4ae8e0a2cd403c6793d134cb6d10e49b34076d3f1dace` |
| Linux arm64 | `359d5953cb184a6fbcb67fb7c61f1e557742511b768aff6665250887e729123b` | `e97f0b17173ea4e00cece9105f8bbbc82c837ff135500a13962a3a74c0d0f66d` |

- The rebuilt Linux amd64 core contains the exact released executable. `verify-release.sh` passed on the successor product package. The v12 runtime verifier wrote and verified the amd64 staged-successor manifest against the published v0.1.22 manifest and a router-only successor against a fixture 0.32.0 generation. The router-only edge from 0.31.0 directly to 0.33.0 is refused.
- The rebuilt Habitat owner ran the direct 4→5 gate against the v0.1.22 core's authenticated 0.29.1 executable and the released 0.33.0 executable. Fresh, quiescent, live and waiting-resident homes (with and without a supervisor) passed, as did interrupted callback recovery and retained schema-3 lookup. A populated unpartitioned home and an unrelated inhibit were refused. The published 0.32.0 read-only preflight required the staged admission marker, did not change the inhibit, and a real 0.32.0 schema-5 record remained readable under 0.33.0.
- The guarded 0.33.0 router ran a real bound manual conversation with separately authenticated standalone Pi 1.10.0 and a loopback model on amd64. Habitat's strict decoder accepted the live nullable and qualified replies. The predecessor writer refused the bound run; the bound writer remained able to reconnect, resume and end it. This was not a browser trial.
- Focused Go checks in the daemon and host passed, including a separate real worker-model fixture with the rebuilt guard. Nine existing browser regression cases passed with two workers. The broader Go run did not pass: a no-Taskfleet fixture inherited an explicit router override and the run was stopped during the longer turn-mark storage test. That fixture passed in isolation with the override removed. The cutover checks did not depend on the broader run.
- Astra and Fable reviewed the published pins, the two edges and the previous-router preflight; neither found a cutover defect. No native arm64 or installed-host rehearsal was performed here.

## Installer handoff

Start the direct successor with the published v0.1.22 manifest and `successor-descriptors.py --rebuilt-core`. Use `contract_version: 1`, `policy: isolated-5`, `owner_protocol: staged-per-home-v2` for v0.1.22 → the successor; use `router-only-v1` for the adjacent 0.32.0 → 0.33.0 core switch. Both sides authenticate `runtime/taskfleet/taskfleet` in their named generations, never the shim, archive hash or `PATH`. `runtime-release-v12` identifies verifier semantics, not a new manifest schema.

The native state remains isolated-5. Direct staged admission records pending `taskfleet_homes` separately from the completed host swap; retry the original approved operation with its original owner still installed. Router-only preflight changes no state and blocks on unfinished predecessor admission. Preserve retained writer links and the bytes at live launcher paths. Once bound manual Pi conversations are allowed, keep their tuple-aware writer until they end; unchanged on-disk schema does not qualify 0.32.0 to operate them.

Before deployment, run the installed v0.1.22 rehearsal and the integrated clean release gate on the target architecture. The disposable transition tests above exercise real binaries but not the installer or the full host selector swap.
