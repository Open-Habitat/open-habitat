# Result: browser and page-reader site rules

**Rules › Server browser** offers Full, Don't save and Off. **Rules › Page reader** is separate and defaults to On. Both accept declarations in `site.json`. Off is shown as an administrator's decision, not a missing browser package or an ordinary stopped browser. No rule takes effect merely by enabling the Rules settings experiment.

Changing browser mode stops the managed browser and disconnects its controls. The ordinary profile stays where it was. Don't save uses an isolated, service-owned runtime directory for the profile, cache and default downloads. It never uses the ordinary profile. Files someone explicitly saves elsewhere are not deleted. The page-reader adapter checks the current daemon policy before checking Chrome and again before dispatch; Off returns a localized refusal. It does not change Brave Search.

## Evidence

- Go fixtures exercise independent rule combinations, unreadable facts, the panel and agent refusals before browser work, and recovery. The focused host, rule, gateway and CLI checks pass. The loader test keeps one tool registration across calls and checks denial before Chrome work, policy changing during the local Chrome check, and recovery. It uses no network.
- Five selected Chromium cases passed in one run: the Rules preview and browser shutdown across desktop and phone widths in Finnish and US/UK English, plus the editor case. Type checking and 278 focused web tests passed. The contract check passed, including Chinese catalog coverage.
- The browser host's native Xvnc/Chrome fixture opened a disposable profile, never created its ordinary test profile, and stopped when policy changed. Its first run stopped during startup with the long generated test path; the shorter private runtime path passed. Separately, a synthetic systemd user unit with the disposable runtime settings removed its private directory after SIGKILL and after clean stop. The second launch began empty, and a separate ordinary-profile marker was unchanged. The two checks do not substitute for a live sign-in trial.
- GPT-6 Astra and Claude Fable 5.2 independently reviewed the loss and crash boundary. The review tightened stop on request cancellation, native crash-dump settings and disposable downloads. Review receipt: `2026-12-24-llm-review-site-tool-rules`.

## Limits and trial

No live browser profile or installation was used. A disposable session needs a running systemd user manager, including on an account that does not linger. The rule does not stop someone from running a different browser or fetch from their shell. The runtime mount has finite space, including for large downloads. The synthetic stop proof does not cover deliberate export, OS forensics, or loss of the entire user service manager. Trial with a test sign-in: switch Full → Off → Full and verify restoration; start Don't save twice, including after stopping its host abruptly, and check the second session does not recognize the first. With Chrome missing, confirm the missing-browser notice remains distinct from Off.

## Decisions for later review

- **Use a separate transient user service for Don't save.** Reuse systemd's private runtime-directory lifecycle instead of trusting an exit handler after SIGKILL or falling back to a normal profile. Keep the ordinary profile and its host out of the removal scope. The kernel core limit also refuses piped crash reports; default browser downloads are inside the disposable profile, not a normal Downloads folder.
- **Give a Full session its ordinary graceful close.** Do not clear cookies or storage in place and do not shorten its flush window because an HTTP request was canceled. Existing installations with no declarations keep Full.
- **Check the independent page-reader rule inside the managed adapter.** The current daemon is the decision source; Chrome availability and the server-browser mode cannot stand in for permission. Recheck after the package verification so a change during that work does not start a read.
