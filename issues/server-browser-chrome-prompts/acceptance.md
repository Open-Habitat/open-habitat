# Acceptance: server-browser Chrome prompts

December 7, 2026 · tested revision `59457b0e0` · installed Google Chrome `158.0.8127.107`.

## Policy verification

- **Pass:** `umask 077; bash scripts/test-chrome-policy.sh`, under the checkout, Go, and host-wide browser suite locks. In a disposable, rootless Ubuntu 24.04 container with networking disabled, the production installer wrote to the container's own `/etc/opt/chrome`. Chrome, run as UID 65534 with a synthetic home, showed all 20 expected policies in `chrome://policy` as **Platform / Machine / Mandatory**, without reported errors or warnings. `AutofillAddressEnabled` and `AutofillCreditCardEnabled` showed `Deprecated`; the other 18, including `AutofillSettings`, `PasswordManagerEnabled` and `TranslateEnabled`, showed `OK`. This checks policy loading and status, not prompt behavior.
- **Pass:** `go test -count=1 -v ./internal/host -run '^TestServerBrowser(PolicyIsInstalledAndChecked|RepairsAndVerifiesRequiredRuntime)$'` under the checkout and Go locks. The synthetic host root exercised missing/changed detection and repair, repeat installation, unreadable directories, staged writes, and refusal to overwrite an unsafe policy file. The runtime repair fixture also passed. No live `host check`, `host apply`, or `host upgrade` ran.

## Native prompt observation

A scratch extension of the same offline container harness ran headed Chrome on Xvfb, first without the policy and then with the policy installed by `TestServerBrowserChromePolicyContainer`. Both arms used a fresh synthetic profile per flow, the same browser flags, and an in-container HTTP fixture on `fixture.test` mapped to container loopback. The harness used CDP input and inspected X11 screenshots of the Chrome window, including browser chrome, not just page content. The fixture verified both POST payloads in both arms and redirected to a success page. No save button was pressed.

| Flow | No-policy control | Managed Chrome | Outcome |
| --- | --- | --- | --- |
| Fill and submit a synthetic US postal address with contact details | Native **Save address?** bubble visible at 1 s and 5 s after the success page loaded | Success page at both observations, no save-address bubble | Suppression observed |
| Submit a synthetic username and password from a normal login form | Native **Save password?** bubble visible at 1 s and 5 s after the success page loaded | Success page at both observations, no save-password bubble | Suppression observed |
| Open a French-language page (`lang=fr`, several paragraphs) in an English Chrome session | French page loaded, no translate offer visible at 2 s or 6 s | Same observations | **Inconclusive for prompt suppression:** no positive control. `TranslateEnabled` policy loading passed; a translation request to an external service was not tested. |

Both arms showed Chrome's warning about the fixture-only `--host-resolver-rules` flag. That warning is not one of the tested prompts. The address test used the complete policy file; it does not isolate `AutofillSettings` from the deprecated switch.

## Limits

This verifies fresh Chrome launches in the isolated harness, not a deployed server-browser session. It does not cover an existing profile, policy refresh or relaunch on a live installation, agent/viewer handoff, the Chrome sandbox (disabled in the container), or the other prompts covered by the policy. No package installation, machine policy edit, live account, real profile, or deployment was involved. No new issue was filed: the two reproduced save prompts were confined to the expected no-policy control, and the translation result did not establish a defect.
