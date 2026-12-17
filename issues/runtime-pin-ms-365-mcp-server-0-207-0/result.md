# Result

The integrations runtime ships MCP server 0.207.0 and applies its existing 16 scope rules to the new endpoint metadata. It adds no permission, consent flag or account migration.

The amd64 integrations build and sealed-runtime smoke passed, and the Microsoft adapter ran against the built dependencies and a synthetic Entra service. The all-profile runtime manifest verified. Repeat the native MCP/catalog, sealed-wrapper and single-grant tests against the arm64 payload at release. No live Microsoft consent was exercised.
