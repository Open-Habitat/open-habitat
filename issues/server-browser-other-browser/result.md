# Browser fallback investigation

[Research and sources](research.md) compare distribution, patch timing, licensing and site compatibility. No product or installation changes. Chrome stable is published for both Linux architectures. Brave is the next candidate to qualify if the Google repository is unreachable.

Extracted Brave and Edge amd64 packages both passed sandbox, headed TigerVNC framebuffer, CDP pipe, file transfer, profile restart and separate sandboxed Playwright smoke checks. The first fixed-delay pixel sample was unreliable; off-centre reruns passed. These were isolated component trials, not full service tests.

**Testing remains:** verify mainland downloads and subsequent updates, hosted-use terms, arm64, automatic AppArmor attachment, policies, handoff and reader isolation in a disposable installation before adoption. No real sign-in or protected media was tested.

## Decisions for later review

- Recommend one operator-selected Brave fallback rather than Edge or automatic failover. Both worked locally, but only Brave had packages for both architectures; switching profiles unexpectedly would lose access to existing sign-ins.
- Prefer vendor updates over a mirrored test build. Redistribution rights are not established and a pinned browser would leave security updates to the project. The mainland Debian mirror has better reachability evidence but its package is below the reader floor and targets a different distribution.
