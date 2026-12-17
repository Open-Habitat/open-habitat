# Result

Core and integrations now pin the official Node 22.24.0 builds for Linux amd64 and arm64. This is the Node 22 security release; it does not change the npm engine floor or Node major version used by Habitat.

The amd64 core and integrations builders installed their npm locks with scripts disabled on the new Node. The sealed integration smoke test checked the executable version and native wrappers. The combined runtime closure and the separate product package both verified. Native arm64 builds must repeat the closure and smoke checks, including Node's CPU-specific npm dependencies. No live provider authentication was exercised.
