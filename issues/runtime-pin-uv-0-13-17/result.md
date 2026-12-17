# Result

The optional uv profile pins uv 0.13.17 for both Linux targets, its release source archive, and the registry crates in the released Cargo.lock. Unpinned Python downloads can select a newer interpreter; this does not change Habitat's separate Python profile pin.

The amd64 builder verified the source and crate hashes and their packaged licence declarations. The resulting archive passed combined runtime verification with its `native-build` dependency; the packaged `uv --version` reported 0.13.17. Repeat archive and executable checks on arm64 at release, retaining the source and notice closure.
