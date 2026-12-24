# Result: installation without Google Chrome

- Fresh apply, upgrade and no-change runs keep their successful host result if
  the optional Chrome step cannot finish. `host check` keeps the browser
  warning separate from required host checks. Both report the condition, what
  is affected, the repair command and a verification command. A stale,
  incomplete or altered package is not reported as simply missing.
- Repair on a running host: `sudo /opt/open-habitat/current/open-habitat host browser install --output=jsonl`.
  Verify without root: `/opt/open-habitat/current/open-habitat host browser check --json`.
  The `--dry-run --json` preview reads local state without installing or
  contacting a package server. Live repair streams its outcome and holds the
  existing operation lock, but neither starts a site operation nor fences or
  restarts services.
- The browser panel and account settings say who can add the browser. The agent
  CLI and `read_page` use `browser_unavailable` and suggest an ordinary fetch
  for a public page. No browser sandbox, profile isolation or page-reader
  egress rules are changed.

## Proof and limits

- Disposable Ubuntu 24.04 amd64: absent check refused; the repair command
  installed Google Chrome in about 30 s; a non-root verification passed and a
  repeat returned `present`. A changed launcher was refused, then the repair
  command reinstalled it and non-root verification passed again.
- Disposable Ubuntu package transport: unreachable local repository, a
  stalled TCP connection and HTTP 403 each returned a named unavailable
  result; the slow case returned in 12 s. No installation was touched.
- Actual site sign-in, a full installation/upgrade on an unreachable network,
  and the AppArmor launch on the supported systemd host remain live trials.
  Focused host tests cover both successful transition outcomes plus the same
  browser-repair function, but do not replace that end-to-end trial.

## Decisions for later review

- **Keep the automatic attempt after entry opens.** A separate opt-in install
  only would silently take away the browser on ordinary installations; moving
  APT into the transition would turn Google availability into downtime. The
  index refresh and download each have a short deadline (12 s and 45 s),
  separate from APT's local solve and cached package configuration. A slow
  server does not force a timeout in dpkg's write phase.
- **Observe native package state, not an Open Habitat install marker.** Instead
  of tracking which site previously had Chrome, distinguish absent from a
  recorded incomplete package or executable/package integrity failure. A full
  purge without residue looks absent. A verified installed package stays under
  native APT updates; repair rejects a competing non-Google candidate.
- **Verify on launch, not on every UI poll.** Polls report an already running,
  previously verified browser while the package is being replaced. For a
  stopped browser, cheap checks observe the executables; launch and explicit
  agent status also verify the package. Server browser launch, managed
  relaunch and page reads invoke the read-only CLI check as the user, rather
  than linking operator code into the daemon or checking integrity in three
  implementations. In minimal images, missing manuals and documentation are
  allowed, never missing runtime files. There is no browser fallback or
  retained verification cache.
- **Restore reachability of the existing browser rail entry.** Hiding it makes
  a missing dependency indistinguishable from a product that never had this
  feature. The panel and a read-only notice in account settings reuse the
  existing notice component; neither publishes an administrator command.
