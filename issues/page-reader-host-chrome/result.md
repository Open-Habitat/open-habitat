# Result

`read_page` uses the required host Chrome, not a browser bundled in core. Each read gets a sandboxed process and disposable profile; its page context gets the bounded proxy, and the browser's background proxy forwards nothing. The reader does not use a person's signed-in Chrome or its control socket. Missing, too-old or unsandboxable Chrome refuses the read.

## Qualification

- The product requires `google-chrome-stable` on install and upgrade. The package was installed on all three checked installations. A read-only check on the qualification server confirmed the installed minimum `157.0.8103.38-1`, the Chrome executable and Ubuntu's Chrome AppArmor profile. The new product was not deployed there.
- The synthetic read suite passed with mandatory sandboxing on amd64 Chrome 157, 158 and 159. It exercised the network and transfer limits, timeout, screenshot, cancellation, concurrent profiles, and explicit local-URL exception. A separate fixture confirmed the proxy rechecks a name on each connection. The standalone shell suite, released Pi package discovery, built core loader with real Pi (also under `NoNewPrivileges`), and a focused controller lab case passed. The built loader resolved reader 0.2.0 and Playwright 1.66.0, with no older nested driver.
- The focused Go suite and the runtime-release command tests passed.
- The optional QA profile built on both release targets with Playwright 1.66.0 and shell revision 1259. The updated AppArmor profile compiled in a disposable Ubuntu 24.04 container. Native Chrome arm64 execution and live QA profile attachment were not qualified. The product archive verifier ran for both targets; embedded arm64 identity requires an arm64 host.
- Against the same amd64 core build inputs before the switch, the compressed archive shrank from 501,127,584 to 397,598,775 bytes (103.5 MB less); the uncompressed tar is 260.7 MB smaller. The optional QA browser archive including its wheelhouse is 179.4 MB on amd64 and 177.1 MB on arm64.

## Installation handoff

Use the normal release apply or upgrade with a rebuilt core. No new apt package or unit is required. Retain the prior AppArmor attachment for already-running generations and rollback. For QA, install the rebuilt `browser` profile and point `PLAYWRIGHT_BROWSERS_PATH` at `/opt/open-habitat/profiles/browser/browsers`. A legacy installer that still writes the old core-only headless-shell profile must not overwrite the updated product policy.
