# Result

The integrations profile now carries gog 0.49.0 for both Linux targets. Both download hashes matched the upstream release metadata; the executable digests and Go third-party notices were derived from the verified downloads. This is a maintenance update, not a change to the Google access mechanism.

The sealed amd64 integration smoke, empty-home `gog --json auth list`, and combined runtime verification passed. Repeat the sealed smoke and native CLI checks on arm64 at release. No live Google access was exercised; the upstream notice about Google's announced AI-tools rules is still a separate product concern.
