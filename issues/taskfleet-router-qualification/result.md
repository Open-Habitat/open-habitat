# Runtime manifest router qualification

`taskfleet_router_qualification` v1 attests one forward `isolated-5` / `router-only-v1` replacement on the manifest platform. Its predecessor and successor each carry a Taskfleet version and executable SHA-256. A digest-pinned manifest authenticates the field; the CLI emits it from the tested platform/byte pairs, never from matching schemas or an operator assertion. Host upgrade still authenticates the predecessor manifest and candidate owner separately. A rollback or a staged admission needs its own authority.

The first entry is 0.34.0 → 0.36.0 on Linux amd64, which passed the released-router continuity matrix in `@taskfleet-0360-pin`. The Linux arm64 binary digests alone do not qualify that platform. Runtime-only manifests can carry the field; an upgrade descriptor, if present, must agree. Legacy manifests without it remain valid. Runtime verification advances to v14 because the accepted manifest format changes.

Verification: host and runtime-release Go suites; release closure and qualification script suites; released Taskfleet 0.34.0 and 0.36.0 native router-only matrix (fresh, quiescent, live, waiting, and waiting without a supervisor). No deployment is needed for these checks.
