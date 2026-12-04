# Server browser: Chrome's own prompts off on every installation

## What changed

`host apply` and `host upgrade` now install a root-owned Chrome managed
policy, `/etc/opt/chrome/policies/managed/open-habitat.json`, in the same
post-transition step that ensures Chrome (`requireServerBrowser` in
`internal/host/server_browser_linux.go`). It runs on every apply and
upgrade, also on a no-change run, before the apt step, so a host whose
Google access fails still gets it. A matching file is not rewritten; a
missing or changed one is put back. The policy is defined in Go next to its
reasons (`serverBrowserPolicies`) and serialized as sorted, indented JSON.

`host check` reports a new `server_browser.chrome_policy` check:
`chrome_policy_installed`, `chrome_policy_missing`, `chrome_policy_changed`,
`chrome_policy_unsafe` (not root-owned or writable by others; apply refuses
to replace it), `chrome_policy_unreadable` (a directory on the path that
people's browsers cannot enter or list; apply does not widen it),
`chrome_policy_staged` (an `open-habitat.json.next` left by an interrupted
write, which Chrome reads too; apply publishes a matching one and refuses
any other) or `chrome_policy_unavailable`. Like `server_browser.chrome`, it is skipped in
apply revalidation and in the upgrade plan, so a missing file never blocks
the operation that installs it.

The browser host adds one launch flag, `--disable-search-engine-choice-screen`
(`internal/browserhost/host_linux.go`), for the one prompt no policy covers.

Operator docs (`docs/operations.md`, server browser section), `TESTING.md`
and `CHANGELOG.md` are updated.

## Policies and why

All mandatory (not recommended): a person who turned one back on would block
their own agents again.

| Policy | Value | Why |
|---|---|---|
| `AutofillAddressEnabled` | false | The reported save-address bubble. Deprecated in Chrome 156 but still the switch that turns saving off (sets `autofill.profile_enabled`). |
| `AutofillCreditCardEnabled` | false | Save-card bubble. Deprecated like the above, still effective (`autofill.credit_card_enabled`). |
| `AutofillSettings` | `[{"url_pattern":"*","blocked_types":["all"]}]` | Successor of the two above; also covers data types Chrome adds later (identity documents, travel, …), each of which comes with a save offer. |
| `PasswordManagerEnabled` | false | Save-password bubble. Passwords saved earlier still fill. |
| `PasswordLeakDetectionEnabled` | false | Breach warning dialog that interrupts a sign-in. |
| `TranslateEnabled` | false | Translate bubble on foreign-language pages. |
| `DefaultBrowserSettingEnabled` | false | Default-browser prompt (the flag `--no-default-browser-check` already existed). |
| `SigninInterceptionEnabled` | false | "Sign in to Chrome as …?" bubble after signing in to a Google site. |
| `PromotionsEnabled` | false | Promotional tabs, including the What's New page after an update (the older `PromotionalTabsEnabled` is overridden by it). |
| `FeedbackSurveysEnabled` | false | Chrome's satisfaction surveys. |
| `ShoppingListEnabled` | false | Price-tracking offer on product pages. |
| `DefaultNotificationsSetting` | 2 (block) | Notifications are never seen on a server; the profile already defaulted to block. |
| `DefaultGeolocationSetting` | 2 | Location would be the data centre's; blocking answers the page at once. |
| `AudioCaptureAllowed` / `VideoCaptureAllowed` | false | No microphone or camera on a server; no prompt. |
| `DefaultWebUsbGuardSetting`, `DefaultSerialGuardSetting`, `DefaultWebHidGuardSetting`, `DefaultWebBluetoothGuardSetting` | 2 | No such devices; device choosers would stay open. |
| `DefaultClipboardSetting` | 2 | A page reading the clipboard could read what the person pasted while in control; the browser host already refuses the agent the same grant. Keyboard paste and page writes still work. |

Launch flag: `--disable-search-engine-choice-screen`. The choice dialog
covers every page of a new profile in some regions until answered; the only
policy route is imposing a default search engine. First run is already
handled by `--no-first-run` and the seeded profile preferences.

Left at Chrome's default (ask), deliberately: file-system write access,
local fonts, window management, idle detection, sensors. These are rare,
and a page that asks for them may need them for its real function.

## Tests run

All under umask 077.

- `./scripts/test-focused.sh --area go --go-package ./internal/host`: ok.
  New `TestServerBrowserPolicyIsInstalledAndChecked` walks missing,
  installed, idempotent repeat, changed content, wrong mode, removed,
  restrictive directory (unreadable, not widened), a complete and a partial
  stage beside a correct file (staged; the first published, the second
  refused), and group-writable (unsafe, not replaced) states through the same `installPolicy` and check
  that apply and `host check` use.
- `./scripts/test-focused.sh --area go --go-package ./internal/browserhost`: ok.
- `./scripts/test-focused.sh --area go --go-package ./internal/cli`: ok.
- `bash scripts/test-chrome-policy.sh` (new, opt-in): installs the policy
  as root in a disposable rootless container that borrows the host's Chrome
  158.0.8127.107 read-only, starts Chrome as uid 65534 and reads
  `chrome://policy`. Passed: every policy is shown as Platform / Machine /
  Mandatory with status OK, except the two older autofill switches
  (Deprecated, still effective). Checked that it fails for an unknown name
  (`WhatsNewPageEnabled`: "Unknown policy"), for a value the schema refuses
  (`blocked_types: ["bogus"]`), and when the managed directory is 0700.
- Effective managed preferences read from `chrome://prefs-internals` with
  the final file: `/var/tmp/agent-keep/server-browser-chrome-prompts/managed-prefs.txt`
  (installed file beside it as `open-habitat.json`).

## Not verified

- No live installation: no agent filled an address or login form in a real
  server browser after `host apply`. The evidence is that Chrome loads every
  policy and sets the corresponding preferences, not that each bubble is
  gone. In particular whether `AutofillSettings` alone suppresses the save
  offer was not determined; the deprecated switches that do are kept for it.
- A running server browser follows the file after Chrome's next relaunch
  (the host relaunches it when idle); not observed.

## Review

One targeted reviewer (GPT Astra) on the diff, because the change adds a
root write to `host apply`'s path through the existing `installPolicy`.
Findings and what was done:

- The check could pass while people's Chrome could not read an existing
  restrictive directory: fixed (`chrome_policy_unreadable`, apply
  re-checks after installing; the container test now runs Chrome
  unprivileged).
- An interrupted write leaves `open-habitat.json.next`, after which every
  apply fails until it is removed: this is `installPolicy`'s existing fence
  for every policy file, kept. Apply now writes only when the file does not
  match, so ordinary runs create no stage; the case is documented in the
  operator guide.
- Follow-up: that no-write path skipped the stage, which Chrome reads and
  may prefer over the published file. Fixed: a stage fails the check
  (`chrome_policy_staged`), so apply goes through `installPolicy`, which
  publishes a matching stage and refuses any other.

## Decisions for later review

- **Policy defined in Go, not as an embedded file under a top-level
  directory** like `needrestart/`. JSON cannot carry comments, and the
  reasons per policy are the part that must survive. The installed file is
  still plain JSON an operator can read.
- **Installed in `requireServerBrowser`, not in the generation transition**
  like the needrestart override. That step already runs on every apply and
  upgrade including no-change ones, holds the operation lock and runs
  outside downtime; a changed file is repaired by any apply without forcing
  a full convergence.
- **`SigninInterceptionEnabled` instead of `BrowserSignin: 0`.** Disabling
  browser sign-in would sign out a person who is signed in to Chrome, and
  with that their Google sites. Sync is already off by flag, so
  `SyncDisabled` was not added either.
- **Mandatory, machine-wide.** Every Chrome on the host gets the policy;
  the host's Chrome exists for the server browser. Recommended policies
  were rejected because a person re-enabling one brings the block back.
- **Translation off for people too.** Alternative: leave it on and accept
  the bubble. Agents read the page as it is; a person can translate
  elsewhere.
- **Search engine choice skipped by flag.** Alternative: set
  `DefaultSearchProviderEnabled` with a provider, which would impose one.
  The default stays Chrome's; the person can change it in settings.
- **Deprecated autofill policies kept.** They show "Deprecated" in
  `chrome://policy`. When Chrome removes them they become unknown and are
  ignored, and `scripts/test-chrome-policy.sh` will fail so that the list is
  revisited.
- **`PrivacySandboxPromptEnabled` and `GeminiSettings` not included.** The
  first is deprecated with no evidence of a prompt in Chrome 158; the second
  is reported as unreleased on Linux.
