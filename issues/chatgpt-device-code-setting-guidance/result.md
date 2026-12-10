# Result

When OpenAI refuses a device code because ChatGPT's device-code security
setting is off, the sign-in dialog (Settings › AI models, and the onboarding
AI step) now shows the steps, a link to chatgpt.com/settings/security, a
cropped capture of the setting and `Yritä uudelleen`; before the first sign-in
the hint says the setting must be on.

Path: the native helper classifies Pi's refusal text (English and Finnish,
including JSON-escaped) and sends only the fixed reason `device_code_disabled`;
the daemon keeps it on the attempt (`pi-attempt` contract, optional `reason`);
the web maps it to the existing `failed` phase. Provider text never leaves the
helper. OpenAI's own error code is not documented and Pi does not expose one,
so matching is by message wording; a reworded refusal falls back to the old
"interrupted" view.

Evidence: `/var/tmp/agent-keep/chatgpt-device-code-setting-guidance/`.

## Decisions for later review

- Match by wording, not code (no stable code known). Alternative: match the
  HTTP status; rejected, 403/404 also mean "pending" while polling.
- Reuse the `failed` phase with a `reason` instead of a new phase.
- One shared sentence in the hint (all phases, both embedded and full-page)
  instead of a new element before sign-in.
- Retry button label is `Yritä uudelleen` / `Try again` for this case only.
- Crops are per language (`security-fi.avif`, `security-en.avif`), cut from the
  right-hand content so the account sidebar (which shows a name in the English
  capture) is not in the images.
