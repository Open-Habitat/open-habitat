# Result

The runtime ships 1.106.6, the latest published Linux build. The 1.106.7 tag concerns Android and has no corresponding Linux static tarballs. Both official 1.106.6 target archives were checked against upstream checksums; the CLI and daemon each have regenerated notices verified against both binaries.

The amd64 integrations archive and combined manifest verified. The networkless distinct-UID test passed with the real CLI and daemon and their locked config. This does not qualify a live tailnet or IPv4-only network. Repeat the sealed-runtime and distinct-UID smoke tests on arm64 at release.
