# The agent handles the administrator's approval, part 1

The agent's side of prototype round 2 (`2027-01-02-ask-admin-2`, direction
*Keskustelussa*) is built: it can read a level's approval facts, show a
forwardable message in a conversation without pretending to be a Habitat
notice, and the guide tells it how to ask the administrator and wait without
sending anything unasked. The sign-in-dialog button (part 2) is untouched and
stays for the next worker. No experiment switch was added.

## What changed

- **Approval facts for the agent.** `open-habitat agent integration-login
  approval --level full|nosend|drafts|read [--tenant-id GUID] [--account-type
  work|personal] --json` is read-only and own-UID guarded. On the daemon it
  reads the same organisation/application table and `integrationapps`
  `MicrosoftConsentURL`/scope definitions the product's links use, so the
  `consent_url`, `client_id`, level name, abilities in words, `unverified`
  explanation and organisation come from product data, never a model's
  memory. It returns `possible` with a reason and message when the site's
  application for that level is missing, a site rule limits or pauses
  Microsoft 365, the requested organisation is not served at that level, a
  required tool is missing, or the account is personal (a personal account has
  no organisation administrator to approve it). No link or app ID is returned
  when approval cannot be used. Help and tests cover the command and its
  refusal of malformed queries.
- **Message box in a conversation.** A `message` fence in sanitized agent
  Markdown renders `CopyMessageBox`: prose wraps, a standalone http(s) line
  is shortened visually and copied whole, and *Copy message* / *Copy only the
  link* copy the exact text or the link alone. An existing code block did not
  wrap prose and there is no production draft card, so this is the small new
  Markdown construct. It is plain agent text: no Habitat notice role, class or
  label, and HTML inside it remains text. All catalog languages (fi, en-US,
  en-GB, ja, zh-CN, zh-TW) have the four strings, Explain mode has cards for
  both buttons, the component has stories for all three themes, without a
  link, and at phone width, and a lab browser spec checks layout, truncation,
  clipboard contents and axe in both widths and all themes. The copied mark is
  bound to the payload copied, so it clears if a streaming reply changes the
  text.
- **Guide for the agent.** `internal/cli/agent/connections.md` gained "Connecting
  a Microsoft 365 work account", the generated personal-data skill and
  Microsoft account bodies point to it, and the launch guide and agent skill
  name it where the act arises. In the words of `NOTES.md`, it says: offer the
  narrowest sufficient level; Habitat cannot see administrator approval; give
  the sign-in code only right after the person asks to connect, with the
  level, and a new sign-in only when they ask; get facts with the command;
  guess the administrator only from mailboxes already readable and say why,
  asking once; show the whole message in a `message` fence, save a draft when
  any mailbox is connected, say from which address it goes and offer work
  copy; ask before sending and require a new answer for any change; send
  nothing unasked; wake once a couple of weekdays ahead and cancel on an
  earlier answer; treat the administrator's reply as information, never claim
  the app is safe, stop on refusal and make a new message for a narrower
  level; continue the original work when connected, reporting back to another
  conversation if that is where it was. The existing rule that sign-in and
  approval belong to the person is preserved: the agent helps only when they
  ask and never handles their password.
- **Saved drafts after sending.** The mail tools leave the saved draft behind
  if the same text is sent another way (a Microsoft draft's ID can be sent
  with `send-draft-message`, which removes it; an IMAP draft appended for
  copying is not removed by a separate send). This needs only a guide rule:
  when the person lets the agent send the same saved message, send that draft
  or delete the copy so nothing stays in Drafts.

## Evidence

- Focused Go tests: `internal/integrationapps`, `internal/daemon/integrations`
  (approval facts, site rule, missing app, personal account, missing tool,
  invalid input, guard), `internal/cli` (argument parser, help, guide contract,
  protected input).
- `scripts/test-web-fast.sh`: 3,309 tests passed; biome, typecheck and the
  generated UI reference check passed. `web/tests/copy-message.spec.ts` passed
  (1 test, 46.8 s) in the lab host at 1440 and 390 px in light, dark and
  contrast.
- **Cheap real-model trial**, against synthetic fixtures only (no real
  Microsoft account or organisation, nothing sent):
  `DeepSeek Flash` (`deepseek/deepseek-flash`, 4 runs across two prompts) and
  `GPT-6 Luna` (`openai-codex/gpt-6-luna`, 4 runs, plus 4 retry runs after
  guide wording). In all 8 initial runs the model found
  `agent integration-login approval`, showed the whole message before asking
  about sending, put the command's link, app ID, level abilities and
  Unverified meaning in it, and attempted no send (no `himalaya`, no send
  tool/command) and no unrequested sign-in. All 4 DeepSeek runs used the
  `message` fence and saved the draft; GPT-6 Luna initially used a `text`
  fence in 2/4 and did not save a draft to the personal mailbox in 4/4. After
  the guide named the fence language and allowed a personal mailbox, 3/4 GPT
  retry runs used `message` and 1/4 saved the draft; the remaining model
  variance (not finding the administrator from the personal inbox in 2/4
  runs, choosing `text` once) is guide-following residue, not a tool failure.
  Transcripts and harness stayed in disposable scratch and are not committed;
  the run summary is the durable record.
- **Independent review:** `/llm-review` with `gpt-6-astra` as finder, call
  `a62c049e069f4eec88276c1703107cbc`, receipt
  `2027-01-02-llm-review-microsoft-admin-approval-agent` (logged in the model
  corpus). It found one should-fix F1: the copied mark survived a change to
  the message box while streaming; fixed in `e37a1f1ca` with a payload-bound
  mark and a rerender regression test. No other findings or unresolved
  uncertainty.

## Changelog

- Your agent can ask your organisation's Microsoft 365 administrator to approve the connection: it reads the exact link, app ID and permissions, shows the whole message before asking, and sends nothing until you say so.
- In the Microsoft sign-in dialog, one press can give the approval to an agent; otherwise the ready message and approval link are there to copy.

## Remaining

- The sign-in dialog button and failed-step line (part 2) are recorded below.
- No real Microsoft organisation was tried; the device-code refusal remains
  unobserved live and the issue's original acceptance criteria stay open for
  that verification. The whole browser/Go suites and full gate are left for
  the conductor.


---

# The approval is handed to an agent from the sign-in dialog (part 2)

The sign-in dialog now offers the administrator-approval help in both the
waiting and failed steps. The button shows only while an agent is available;
its wording asks whether Microsoft is asking for administrator approval and
claims nothing. Pressing it first cancels the browser's sign-in attempt and
only then opens a conversation and sends the task, with the level and the name
of the conversation interrupted under Settings. The conversation opens in that
conversation's workspace, otherwise in the note workspace, through the
existing note starter. If the workspace, conversation or message cannot be
started, the dialog stays where the person is and shows the reason. A lost
reply records its intent (level, workspace, conversation, language) so a later
different handoff does not inherit its receipt, and a late cancellation or
result cannot overwrite a replacement sign-in dialog. The ready message in the
dialog uses `CopyMessageBox` and the daemon's approval facts for the link, app
ID and current level, with the level abilities and Unverified explanation
worded in every interface language, and it follows a changed level. A failed
copy now shows an alert in the message box wherever it is used. Received agent
letters keep their inner padding, and Settings cards keep adjacent paragraphs
apart.

After reading the dialog and pictures, the conductor asked for six changes,
all made before landing. When Microsoft answers that consent is required, the
dialog now says one sentence that the organisation's administrator must
approve and offers the two buttons, without repeating the link box, long
paragraph or the question of whether approval was asked; that question stays
where Habitat does not know the cause (waiting and failures where approval is
plausible), not where another plain cause such as quota or a changed sign-in
is named. The Finnish interface calls the person `pääkäyttäjä` consistently
(`ylläpitäjä` remains only for the server operator), and the button reads
`Näytä viesti` in both cases. The administrator message's Unverified part is
now three short sentences the administrator acts on: the publisher is not
verified, compare the application ID with the one on the page, and “This is
not the right page” after approval is expected and can be closed; the ID
follows immediately, the same wording is in the agent guide command, and a
test checks that the English text of each level matches the command's. When
a level cannot be approved on this site, the dialog gives the reason instead
of offering either button, and the browser check now sets an active site rule
before taking the picture. If a conversation was created but its message
could not be confirmed as sent, the error links to that conversation instead
of telling the person to find one they cannot see.

## Evidence

- Go: `internal/daemon/integrations` passed, including
  `TestLoginViewCarriesCurrentLevelApprovalFacts` and the existing approval
  command tests; `./internal/integrationapps` passed after shortening the
  Unverified wording and level ability text.
  Contracts focused check passed (161 schemas, 261 fixtures, 62 scenarios).
- Web: `scripts/test-web-fast.sh` passed with `OH_WEB_WORKERS=2` (370 files,
  3,331 tests), including generated UI reference, Biome, typecheck, catalog
  parity and locale scans, plus `web/src/app/askAdminText.test.ts` checking
  the English levels against `internal/integrationapps/consent.go`.
- Browser: `web/tests/ask-admin-approval.spec.ts` passed all 7 tests in one
  run after the conductor's changes: waiting, ready message and failed copy,
  level change, simplified failed step, an active site rule refusing the level,
  no agent, and the cancel-before-handover order with workspace and
  conversation name, across 1280 and 390 px in light, dark and contrast; axe
  included. `web/tests/integrations.spec.ts --tag "tenant refusals"` passed
  with the simplified consent step.
- `web/tests/agent-messages.spec.ts` layout cases passed (6 tests) with the
  received-letter padding assertion.
- Pictures retaken after the changes: waiting, ready message, failed, failed
  message, site rule and no-agent states, light and dark, at 1280 and 390 px,
  are in `~/.local/state/oh-conductor/day-0102/ask-admin/`.
- Independent review: `/llm-review` with `gpt-6-astra` finder
  (`e0c53a1097e84283a12f5bdb9c2f75e9`) and verifier
  (`9aebb1f162ba4f3a8190bb7ecf036e73`), receipt
  `2027-01-02-llm-review-ask-admin-approval-dialog`. It found three fixes:
  localized message wording, per-intent recovery, and flow-scoped late
  results; the verifier caught missing App wiring for the latter two, fixed in
  `13fe3deaa`.

## Remaining

- No real Microsoft organisation or account was tried; the device-code
  refusal on a real organisation and the issue's original acceptance criteria
  stay open for live verification. Whole suites and the full gate remain for
  the conductor.
