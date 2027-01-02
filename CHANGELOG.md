# Changelog

All notable changes to this project are documented in this file. Entries are
written for the people who run an Open Habitat server and the people who use
one.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).
Until 1.0, formats and interfaces may change in any release. Every release is
published on [GitHub Releases](https://github.com/Open-Habitat/open-habitat/releases),
where its notes also say which release it follows and which runtime archives
it carries. To upgrade, deliver the successor release and change only
`site.release`, as the successor release's operator guide describes.

<!-- oss-changelog:unreleased-start -->
## [Unreleased]

### Added

- After you clone a repository in the terminal, open it from **New workspaces** in the sidebar or from its marked button in a new conversation. The marks go away after you send the first message.

### Fixed

- The dictation shortcut works again when you’re answering an agent’s open question. The workspace icon field still doesn’t take over the shortcut.
- When a shell command times out just as it exits, Pi reports how long it actually ran. An expired Google AI Ultra sign-in also asks you to sign in again without naming a terminal command.
- When your agent reads Outlook mail, it keeps replies written between or below quoted lines. It can also check whether a draft changed in Outlook before overwriting it.
- Google Calendar availability checks now tell you when a calendar couldn’t be read, instead of treating it as free. Gmail thread search includes labels from replies as well as the first message.
- If an upgrade interrupts your agent, its next reply also addresses messages that were queued and saved before the restart, without sending them again.
- Your agent now schedules archiving when you ask it to archive this conversation, and tells you if it couldn’t schedule it.
- A first message that came back to the draft is sent only once, even if you press Send in two tabs.
- If you press Stop before the agent responds to your answer, you can reopen the question and choose a different answer.
- The reading area no longer jumps when you send the first message while a conversation is still opening on your phone.
- Guides, agent skills, error messages and connection notices now point to **Settings › Data for agents** instead of a Settings section that does not exist.
- Asked how to change a schedule in the browser, your agent now names the model and fallback choices on the Schedules page as well as pause, resume, run now and delete.
- When your agent sends several messages in one command, every message appears in the conversation history and in the browser, not only the first.
- A handoff offer in a conversation is announced as a second-level heading under the conversation title, so screen-reader heading navigation finds it in order.
- With the interface in Japanese or Chinese, a dropped connection no longer says the server was updated and asks you to reload; it says the connection is interrupted and offers to reconnect.
- On a workspace page, the dictation shortcut no longer writes into the icon wish field; it waits for a conversation’s message field.
- While you dictate, hovering or focusing the composer’s other controls no longer opens an explanation over the dictation.

<!-- oss-changelog:unreleased-end -->

## [0.8.1] - 2027-01-02

### Fixed

- Before moving sign-in from GitHub to your organisation, the administrator can have Habitat remember your verified work address even if it is not your primary GitHub address. This helps you keep your existing Habitat account.
- If your agent repeats a request to save a draft in an IMAP mailbox, Habitat finds the existing draft instead of saying it is gone.

## [0.8.0] - 2027-01-02

### Added

- Your agent can read connected CalDAV calendars together, see repeating events in your time zone, and add events without duplicating them after a lost reply.
- Your agent can change or delete a CalDAV event, just one occurrence or the whole series, without overwriting a newer edit. It can preview the change without saving and must explicitly opt in to an invitation or change that could notify guests.
- Teams messages sent by your agent end with a signature you can review before sending. In **Settings → Teams**, change the words or turn the signature off without losing them. If you turn on explanations in Settings, the Teams row and page explain what they do.
- If your server offers the Zoom experiment, connect your account in **Settings › Data for agents**. Your agent can create and show your meetings, give you the guest link and invitation text, list upcoming meetings, and delete one after asking you. Administrators can find the Zoom setup row through Settings search.
- Ask your agent to archive this conversation when it’s done. Habitat waits until the reply is saved; if you send another message first, the conversation stays open.
- Ask your agent to take back a message it sent to another conversation. If Habitat is still holding it, it won’t be delivered and the sent message is marked **Withdrawn**.
- If you send and receive mail through different services, give each its own login in Settings. You can add or change the sending login without reconnecting the mailbox, and checking it doesn’t send a message.
- Your agent can check what’s new in your connected inboxes in one go without marking messages as read. It tells you which mailbox it couldn’t read and can find special folders even when their names are in another language.

### Changed

- The Microsoft 365 setup guide explains why you may see “Unverified” and how to check the app and its permissions before you approve it.

### Fixed

- When you scroll up on a slow or busy page, **Jump to latest** appears and the conversation no longer pulls you back to the end.
- At the end of a conversation, Shift+Space scrolls up and stays there, even while a reply is coming in.
- Your agent can save a new file to SharePoint or OneDrive again. In 0.7.0 Microsoft refused every file the new way of saving tried to send.
- When you connect Microsoft 365, Google or Dropbox, the warning under the access levels is a warning box again, with its shield beside the text. Where a connection shows when its sign-in expires, that line now aligns with the account address.
- When your agent lists calendars, events come in time order with all-day events first on their day, and a calendar you deleted no longer appears.
- You can come back the next day and approve a Teams message that’s still waiting. Your agent sends the message you reviewed, just once.
- When your agent starts a worker wait from a tool script, it counts just like a wait started directly. Habitat no longer tells the agent to start the same wait again.
- When your agent retries saving an email, you get one draft, not two. It opens for editing from the right mailbox, and a retry won’t bring back a draft you sent or deleted. A successful save is reported as saved, not as an error that could prompt another draft.
- When you clone, move, or remove a repository in the terminal, Workspaces and the new-conversation workspace picker update without reloading the page. Repositories with a remote are visible even before the first commit or when cloned without a checkout.
- Starting a conversation from a workspace’s plus no longer calls it your most-used workspace when it isn’t.
- The Microsoft 365 connection card shows which permissions agents can use. After approval, **Check** brings in new permissions if Microsoft returns them; if access is still missing, the card offers **Sign in again**.
- When you return to a conversation, the loading message waits briefly, and the space above the message box no longer jumps for workers that aren’t there.



## [0.7.0] - 2027-01-01

### Added

- In a conversation, use ⌘↑ and ⌘↓ on a Mac, or Ctrl+Home and Ctrl+End elsewhere, to jump to the beginning or end. Beside **Next unread**, **To the end** also marks messages as read on your other devices. **Undo** brings back the unread marks and your place.
- **You see when a worker is waiting for you.** When a worker asks something, finishes or stops and no agent is there to notice, for example behind a new conversation you have not opened, its conversation moves to *Your turn* with one notice that gives the reason and any deadline.
- When the agent needs you in the browser, a flag appears beside the conversation you’re reading, even on a phone. Press it to open the page without leaving your conversation. The flag also marks the conversation that asked, even after you reload. If the server browser was open during the upgrade, the flag marks the conversation only after you close and reopen the browser.

### Fixed

- More of each conversation title fits in the sidebar. Hover over the workspace icon or focus it with the keyboard to see the workspace name.
- In **Settings › Data for agents**, your Microsoft 365 address and buttons stay readable when access is limited. The notice tells you what’s missing, and OneDrive and SharePoint appear together when they share the same file access.
- Before you allow a Teams message, you can read it through to the last paragraph. The card tells you when it can’t show everything. Home and End take you to either end of the preview without moving the page behind it.
- You can read the agent’s whole browser request without opening the card. The buttons move below the request when there isn’t room beside it.
- When the agent opens a page that redirects to sign-in, it can take you to the sign-in page. If the page keeps redirecting, the agent can still find the tab it opened.
- The area above the message box no longer jumps on your phone around the first reply in an already open conversation.
- On a Mac, press Ctrl+Shift+Return to open the terminal or move between it and its tabs. Shift-drag to select text and press ⌘C to copy it; Ctrl+C interrupts the running command.
- Continuing in a new conversation or archiving no longer asks before stopping a plain Taskfleet wait, even if the run belongs elsewhere. A wait inside a script still asks before stopping, and the dialog warns about lost work and logs only once.
- If a runtime profile needs another profile you left out of `site.json`, the installer tells you which one is missing and shows the `profiles` line to paste in before anything is installed.
- Stopping an agent just as it starts no longer leaves the next conversation waiting up to 30 seconds for its model list.
- In **Server › Programs on the server**, accounts stay put while you read or open them. Small memory readings show in megabytes, and the table explains why a dash is not zero.
- When you open Microsoft 365, the button shows that it is opening. The setup guide tells you where to find each Entra setting and what to expect after approving access.
- Ask your agent to save a new local file to SharePoint or OneDrive. It checks that Microsoft saved the file and tells you if the name is already taken, without replacing anything.
- When your organisation's sign-in blocks a GitHub repository, restore access in the browser with the site's GitHub sign-in or a file-backed GitHub CLI sign-in. Habitat checks whether that repository opens again.
- When you look back at a schedule’s runs, dates from earlier years show the year in both the summary and the run list.


## [0.6.0] - 2026-12-31

### Added

- **Calendar through the protected Microsoft connection.** An agent can list the events of your own calendar, read one and see when you are free. It is off until you turn on *Calendar reading*, and it changes nothing in the calendar. Your organisation's administrator first grants the `Calendars.Read` permission; files and mail work without it. The connection signs in through the browser, so it also suits an organisation whose security defaults refuse device codes.

### Fixed

- In Explain mode, pressing outside a feedback note you’ve started shows the reminder and keeps the focus in your note.
- A busy processor no longer tells you to wait beside the message field or puts a dot on *Server*. The page still shows processor use. Low memory and disk space warn as before.
- A message sent right after opening a new conversation or leaving the AI settings no longer sometimes waits 30 seconds for the agent.
- A message moving into a working agent’s queue no longer leaves an extra gap above the message field.
- On a server with local sign-in, *Connect to GitHub* no longer seems to freeze the settings: its window is visible, and it can always be closed or tried again. A GitHub sign-in made in the terminal is recognised when you return to the page.
- In a new conversation every workspace button stays in sight. The start page gives way, and it fades at its lower edge while there is more to read. In a low window the start page folds to a line and *Others* holds the rest of the workspaces.


## [0.5.0] - 2026-12-30

### Upgrade from 0.4.0

- Deliver the release for your server and update `site.release` with version `0.5.0` and the approved manifest digest. Taskfleet moves from 0.36.0 to 0.37.0. A worker that is running during the upgrade finishes normally.
- Administrators now see the server's memory, processor and disk use on the *Server* page, and the readings of the last day are kept on the server. Set `rules.server_history` to `false` in `site.json` and apply the site policy to stop collecting history without hiding live readings.
- To let administrators see which programs run in every account, set `server_census: true` in `site.json` and apply it. It is off unless you turn it on. When it is on, everyone is told at sign-in and in Settings › Account what administrators can see.

### Added

- **Server page for administrators.** It shows memory, processor and disk use, a warning when one of them is running short, and the last hour and day. Below are your own conversations, workers and programs with what they use, and you can stop your own work there. Stopping a job asks for confirmation before stopping the whole job and shows anything still running.
- Administrators can see the programs of every account when the operator has turned that on: account and program names, memory, processor and disk use, and the number of pieces of work. They never see titles, commands, files or messages, and cannot stop other people's work.
- **A question's own page has room for reading and writing.** In a wide panel the explanation is on the left and the answers stay in sight on the right; on a phone the answers come after the text. Your own answer can be dictated, take files and pictures, and name a file or a skill. Enter makes a new line, and Esc closes the field without stopping the agent. Answers that start with a slash are sent as text.
- **The agent can show you where something is,** without a switch. A frame closes around the control, and the agent can guide you step by step through sending a file or sharing an output.
- The PDF preview can search the document and go to a page by its number, also in long documents.
- Experiment, off by default: *Side answer*. Ask one question beside a working agent. The work goes on, and the question does not become part of the conversation. With a Claude subscription the answer uses the recent conversation and does not read files.
- Experiment, off by default: *Continuing schedules*. A schedule can go on in the same conversation. When it grows long, older parts become a note you can read and correct.

### Changed

- Open questions show their answers as rows of one list. After you answer, only the chosen answer is left.
- Settings › Experimental features lists only what you can turn on, each with an example of what it adds.
- Continuing in a new conversation no longer asks before it stops an agent's plain waits for its workers. When real work would stop, the dialog names it and says what is lost.
- Agents can wait for a worker without being woken when its context grows. The conversation stays under *Running* while the agent waits.

### Fixed

- Opening a saved conversation no longer leaves an empty gap above a reply.
- The account menu stays still after it opens. The *Usage* row is in its place from the start, and only its rings appear when the figures arrive. A limit about to run out is marked on its ring.
- On a computer, Enter finishes a dictation also when the focus has moved out of the message field, for example after you press the microphone or the conversation. The focus returns to the field after the dictated text.
- A conversation no longer refuses to send after a message or an answer could not be delivered for a longer time. The text returns to its field and can be sent again without reaching the agent twice. An unsent answer to a question that has closed meanwhile stays within reach.
- The first message of an empty conversation is no longer stuck when the server never received it. It returns to its field with its attachments and model.
- Messages the agent receives together no longer show twice for a moment.
- When a Claude sign-in has expired and you edit the message that did not go, only the edited text is sent after you sign in again.
- A message sent just as the agent finishes no longer stays shown as waiting after the agent has received it.
- An open guide of the start page stays open when you reload the page on a computer.
- *Not now* on a new reply is no longer undone by the previous message's late confirmation.
- An answer from a tab left open on the old conversation reaches a question that moved to the new one.
- The open questions panel remembers the question, the place and your unsent texts for each conversation, also after a reload.
- A sign-in to a model provider is saved whole even if Habitat or the server stops in the middle, and an ending conversation has time to finish it.
- On a computer the message field keeps the focus when you press Send or an empty place in the conversation, and gets it back after the last open question is answered.
- The conversation's header no longer flashes another status when you send a message.
- The notice of a lost connection stays fully visible in narrower windows.
- The newest browser card keeps its button for opening the browser after the visit has ended.
- Archiving a conversation and deleting a workspace no longer fail because an unrelated program happens to be closing.
- `host check`, `host plan`, `host apply` and `doctor --host` name a missing runtime archive, what needs it and how to get it.



## [0.4.0] - 2026-12-28

### Upgrade from 0.3.0

- Deliver the release for your server and update `site.release` with version `0.4.0` and the approved manifest digest. Taskfleet remains at 0.36.0.

### Added

- On a server with its own passkey sign-in, an invited person who has lost their last passkey can get back into their account. Root makes a one-time link for that person with `host sign-in-link --person <account>`.
- **The default Claude model Habitat set for you keeps up with new versions.** When a newer model of the same family is available on your subscription, the default moves to it, your thinking level stays, and Habitat tells you once with a way back. A default you chose yourself never changes; the newer model is only offered, and one press takes it. This also holds for a default saved before this version. Conversations already started keep their model.
- **The start page meets you in a new conversation.** The chosen workspace's introduction and goals stand above its name. A goal brings its request to the message field for you to edit, and shows the model it asks for; nothing is sent before you send it. The page folds to one line while you write. A workspace without a start page shows nothing extra.
- A worker's question that the agent has passed on to you appears among the conversation's open questions, and you can answer it there.

### Fixed

- The question panel closes after the last answer. It stays open while a question holds text you have not sent.
- An answered question leaves the panel, its count and Your turn as soon as you press the answer. If the answer is not delivered or you take it back, the question returns.
- In the workspace search of a new conversation, Tab right after typing goes to the first match. Focus no longer jumps back to the search field.
- Stop stays in its place while the first turn of a new conversation starts. It stops only the turn it was pressed for.
- When the check of a first message sent offline finds that nothing had started, the message returns to the field at once with its attachments and the model you chose.
- The end of a conversation no longer moves after a reload when its Changes rows come late.
- An output no longer offers its sharing menu when sharing is off on the server. A share that is still in force can be ended.

## [0.3.0] - 2026-12-28

### Upgrade from 0.2.0

- Deliver the release for your server and update `site.release` with version `0.3.0` and the approved manifest digest. Taskfleet remains at 0.36.0.

### Added

- **Experiment: Agent can show places.** Ask the agent to bring the Browser into view or point to a control. If you are still using that conversation, it can show the place in one window; otherwise, use **Show** in the reply. Showing a place never presses a control or takes over the Browser.

### Changed

- The sidebar begins with one row: *New conversation* and the button that folds it. The server's name and *Connected* are gone from there; a lost connection is told in one warning at the top of the page, and the server's name stands in the account menu.
- *More details* of an open question has its arrow after the text, because it leads to the question's own page.
- **Habitat has a new layout for everyone.** The places stand in a narrow strip beside the sidebar. *Workspaces* is a page of its own, with what waits for you, all your workspaces and one shared archive. `/` opens where you were, and the plus opens an empty message; no conversation exists before you send. The old front page and the workspace list in the sidebar are gone. Saved links to a workspace still work.
- **Subscription usage**, **line comments**, **worktree cleanup advice**, **site text**, the **Rules settings page** and **site API keys** are for everyone and leave Settings › Experimental features. The administrator pages show only to administrators, usage only to someone with a subscription it can read, and the cleanup rule stays off until you turn it on in Storage.
- **Conversation handoff**, **other people in a conversation**, **open question pages**, **sharing within the server** and **shares that follow new versions** are for everyone and leave Settings › Experimental features. A new share with named people follows the output's new versions, as the sharing dialog says; shares made earlier and public links stay as they are. Sharing still needs `views.internal_sharing`, and shared conversations their server key and the `shared_conversations` rule.
- **For administrators:** the site rule `experiments` no longer reaches features that have become ordinary. A declaration that still names one is accepted and the name is ignored. If you used the rule to keep other people out of conversations, set `shared_conversations` to `off`; for sharing within the server, turn off `views.internal_sharing`.
- **Quick model choice** and **explanations in ordinary use** are for everyone and leave Settings › Experimental features. Your own short list of models, each with its thinking level, replaces the earlier long pickers everywhere; an account with no list of its own starts from a ready one, which has Fable, Opus and Sonnet from Anthropic when the connection offers them.
- **The workspace page's tiles show their texts whole.** The sound and model tiles show only the chosen value; their pickers still say whether it is your default or the workspace's own. A long workspace name takes a row of its own. Multiplayer that is not configured on the server no longer leaves a notice on the page, and a pause or a failed start is told on its own row instead of over the description.
- The account button at the bottom left spans the places strip and the sidebar, and the strip scrolls above it in a low window.

### Removed

- The experiment that told the agent which reply endings had been on your screen is gone. Messages no longer measure or send it.

### Fixed

- The agent no longer advises you to turn on an experiment that has become an ordinary feature: *Workspace header* has left its list.
- With Habitat open on several devices, the sound stays on the one you used last until you use another. After five minutes without input it no longer plays on all of them; the others play only when the last one is closed or asleep.
- An explanation that has grown at the pointer no longer covers the next button and takes its click.
- On a phone the *Workspaces* heading no longer breaks inside a word, the archive's search hint fits its field, and the number of waiting conversations stands apart from its word.
- In a narrow desktop window a schedule's model and fallback stay readable, and the names in the places strip are not cut when a file is open beside a conversation.
- Selected text in the file editor stands out in Day and Night too, also on the line with the cursor.
- Arranging your list of models no longer waits for the server. Removing, moving and changing thinking levels show at once and are saved in the background, and only a failed save says so. The model picker stays open while you adjust a level.
- In a narrow desktop window *Outputs* shows the list or the chosen output, one at a time, when they do not fit side by side. The preview is no longer squeezed into a strip too thin to read.
- Reloading a conversation shows its end formatted and in place at once. The last reply no longer appears as raw text and then jumps.
- When you choose a workspace with the keyboard, you can see which one Enter takes: green marks the current workspace, blue with a filled row where the keyboard is. A pointer that only rests on the page no longer adds a highlight of its own.
- *Continue in a new conversation* works also in the minute when a reminder the agent has set comes due; the reminder moves to the new conversation and fires once. If a handoff is refused, its card keeps the reason in view until you act.
- When a Claude sign-in has ended, *Usage* and Settings › AI models say so and lead to signing in again, instead of a question mark and advice to try again shortly.
- A conversation no longer misses new events when its page catches up with the server at the same moment.
- A conversation leaves *Your turn* as soon as you have answered its open questions, also while the answer waits for a working agent. It returns if you take the answer back.
- The green strip above the message field that offers the next waiting conversation no longer flashes after you send a message or return to a working conversation.
- If a server restart leaves an opening message’s delivery uncertain, the conversation keeps it for you to resend or discard instead of sending it again automatically.
- A conversation whose workers are still working stays under *Running* also when one worker waits for a decision the agent has already passed on to you.
- An interactive Taskfleet run (`run create --interactive`) starts again instead of being refused with `invalid_model_request`. A refused request now names the field that was not accepted.
- After a server crash, a participant’s waiting message in a shared conversation is marked *Not delivered* for everyone, and its writer can send, edit or remove it. It no longer looks as if it were still waiting for the agent.
- You can turn on experiments again after having tried many over the releases. Experiments that had become standard features used up the room for new choices.
- The new conversation page shows workspace buttons at once, also right after a server restart. With no use to go by, it fills the buttons with the workspaces that changed last instead of leaving them out.
- While a first message is being sent, it stays in place. If the send is refused, its draft comes back without waiting for history; live updates that arrived during the send catch up in the opened conversation.
- If a workspace cannot be restored, the failure appears beside its row. If its archive cannot be read, Habitat no longer says the archive is empty.
- On phones, the current conversation's question stays within reach, a place closes the drawer when it opens a panel, and the handoff controls open where expected. Guests can explicitly return to onboarding.
- Keyboard focus returns after using Search or Settings. Help stays available by keyboard and pointer, and immediate schedule model changes are blocked while Explain mode is active.
- Usage keeps its last known values if a refresh fails, and settings search can reopen the site text editor at the matching step.
- Compaction and handoff controls keep their places while work changes. Conversation rows describe what is happening without repeating the workspace or inventing a next step.
- Hover help opens clear of the message field and sidebar rows. The schedule model chooser fits short windows and scrolls its options inside the panel.

## [0.2.0] - 2026-12-27

### Upgrade from 0.1.26

- Use the normal upgrade procedure: deliver the release for your server and update `site.release` with version `0.2.0` and the approved manifest digest. No other configuration change is needed.

### Added

- **What you have read is the same on every computer.** Your own daemon keeps which messages you have read in each conversation, so a message read on one device is not new on another. A window that stood open stays where it was, and one button goes to where the new messages begin. A message counts as read only in a window used within the last minute, and the dot in a read message's corner puts it back unread.
- **Experiment: New shell.** The places stand in a narrow strip beside the sidebar. *Workspaces* is a page of its own: what waits for you in every workspace, all workspaces, and one searchable archive for all of them. The plus and Alt+N open an empty message at once, with your usual workspaces as buttons that you can arrange, and `#` at the start of the first message names the workspace; no conversation exists before you send. Habitat opens where you were, without a front page.
- **Experiment: Quick model choice.** You keep your own list of models, each with its thinking level, on *Settings › AI › Models*, and choose from it in one press in a message, a new conversation, a workspace's default and a schedule. The list is Pi's own (`enabledModels`, `modelThinkingLevels`), so a terminal `pi` sees it too. A newer version of a listed model is offered once, and a schedule keeps a thinking level of its own.
- **Experiment: Explanations in ordinary use.** Resting the pointer on a control shows its name, and a moment later the box grows into what the control does.
- New shell, Quick model choice and Explanations in ordinary use are off by default. Turn on the ones you want to try in Settings.
- `open-habitat skill print` now prints the agent skill's four companions (`workers`, `connections`, `machines` and `mac-notes-reminders`), and `skill install agent` installs them beside `SKILL.md` in every native layout. Help lists the names.
- Agent launches end with *The person's interface*: the person's interface language and the web interface's names for Your turn, Running and Quiet, so an agent can point to the right place in the person's language. Without a stored language it gives the names in every shipped language and says to use the language the person writes in.
- **Experiment: Site API keys.** `open-habitat agent site-api list` lists the site's shared API services with the proxy, CA file and each service's routing facts.
- Agent command `--help` now prints the optional Input, Reply, If the reply is lost and Refusals details after the example, in text and as `--json` fields.
- The read-only file viewer offers the editor's preview for Markdown, YAML/JSON, tables, SVG and HTML, with the same button, shortcut and starting state. Relative links and images resolve beside the file and a line link still opens on its line; source lines wrap with their numbers and marks aligned up to 20,000 lines, and files above that keep the previous view.
- **Scheduled runs can fall back to another model.** If the schedule's model is missing or its sign-in has ended, a usable fallback starts the run; if the provider refuses the first request because of an allowance, rate limit or denied access before the agent has produced visible output or called a tool, the run switches to the fallback in the same conversation. Both models and the reason are recorded, and a later failure still fails as before. The fallback obeys the same model and site rules; a subscription that continues as billed extra use does not trigger it, and agents ask the person for their fallback policy rather than choosing silently.
- `agent schedule create` and `update` take `--fallback-model PROVIDER/MODEL` (empty clears it), and `show` and `list` print it. The schedule page, list row and run row say when the fallback was used and why; a run where both models failed names both.
- **A worker chain as one row.** A Taskfleet worker that hands its work to a successor (`handed-over`) and that successor show as one worker row naming the active worker; opened, earlier workers and the message each left appear before the active transcript. A handed-over worker without a successor reads as waiting for one, and a chain's state, waits and open question come from its active worker. Continuing a conversation and `agent run update` move the whole chain; archiving names a handed-over worker without a successor as unfinished work whose branch stays.
- Archiving a conversation with background processes now names each running process and asks before stopping it; agreeing stops exactly those instances, then the agent, and only then archives. If a process does not stop, the archive refuses and names what remained. The notice says what stopped and that Restore does not start them again. `open-habitat agent conversation update --archived true --stop-process ID:TOKEN` follows the same rule.
- Archiving a conversation with unfinished workers names them and asks before stopping them, each with the workers it started. A helper waiting between rounds is left alone so Restore returns it; a working helper's round is interrupted and the helper, its session, worktree and uncommitted changes stay. If any worker does not stop, the archive refuses and names it. `open-habitat agent conversation update --archived true` takes `--stop-worker RUN_ID:ROUND` or `--skip-workers`.
- **Experiment: Other people in a conversation.** Archiving a shared conversation asks before sharing ends: the confirmation names the people and pending invitations together with any processes or workers that stop, asks once, and asks again if anyone changed. The notice says sharing ended and that Restore does not bring participants or invitations back. `open-habitat agent conversation update --archived true --end-sharing SUBJECT` follows the same rule.
- **Experiment: Conversation handoff. Continuing in a new conversation asks before stopping background processes.** A handoff with running background processes names them and asks once. Automatic Taskfleet waits stop without asking; unfinished workers and scheduled wakes move to the new conversation, which is told what stopped and can start them again. If the continuation does not start, the old conversation stays open and nothing is archived; a refused continuation stops nothing.
- **Taking over workers ends the old conversation's waits.** When another conversation takes over Taskfleet workers, an automatic `taskfleet run wait` stops once every run it names has moved, while a wait that also names a stayed run keeps running. The old conversation gets a line naming the moved runs and the new conversation, and its agent learns at its next turn that it no longer waits for, answers or lands them. `agent run update` reports each old conversation's outcome; a failed stop does not fail the takeover.

### Changed

- A conversation in which you have just given the agent new work moves to Running even when an earlier open question still waits; the question stays above the message field, and the conversation returns to Your turn when the turn ends. The status mark's centre shows what an agent waits for: a process or a scheduled time. If a conversation waiting for you has no more specific label, the list shows the first line of the agent's last finished reply.
- On a schedule's page, choosing a model or a fallback saves at once and closes the list; there is no Save button, and *No fallback* or the default model work the same way. A press outside or Escape closes without changing the stored choice; a failed save keeps the list open with the reason while the row shows what is stored.
- The agent guides are rewritten: the environment guide, the agent skill and its four companions separate posture, acts and command details. The guides and command help use the English interface names (Your turn, Running, Quiet and the rest) with the command values, and `wake create --help` says that a reply leaving only a pending wake goes to Quiet while a result the person needs calls for `yours`. They also point to the Schedules page for a schedule's controls, say that a schedule's zone is the person's rather than guessed from their language, and give the interface's words for handing a conversation on in every shipped language.
- Translation review pages send corrections by email instead of a public GitHub form. **Send by email** copies the corrections and opens a message with a subject naming the language and release; when a long set does not fit the mail link, the message asks the reader to paste them from the clipboard, which has the full text either way.
- Habitat bundles Taskfleet 0.36.0. A `run wait` that ends with a check-in or context-size notice while its worker goes on now reads as a neutral notice in the process list and agent history and leaves the worker working; existing runs keep their run stores and original launchers through the upgrade.
- Request logs now include Habitat's fixed error code as `reason` for refused requests, and Slack scope refusals also name the bounded excess scopes; routes name Habitat's fixed places and mask identifiers. The operations guide shows how to find why a request was refused by request id or by person and time.

### Fixed

- **Reading across windows and computers.** Reading positions from earlier pre-release builds stay usable after upgrade; large stored lists load in the browser, a newly opened all-unread conversation keeps its unread divider and jump control, reading a site-rule refusal clears its reply mark, a second put-back is kept when the first reset's event arrives early, and ordinary read checks respect the two-second write coalescing.
- **Experiment: New shell keeps drafts when you change workspaces.** Changing the place twice keeps every put-aside draft, the plus finds a kept draft after the active one is sent, and reloading an unfinished `?conversation=new` keeps its composer and place. Automatic arrival no longer waits indefinitely when the workspace quick-choice read stalls.
- **The person's model list.** Saving the model list for the first time in two windows no longer lets one save overwrite the other. When Pi's list also contains patterns that cannot be shown as entries, the Models page and quick picker say so in every language instead of calling the list empty.
- **Archiving leaves a waiting helper alone and names what really stops.** A helper between rounds is no longer called working in the archive question; the workers it started that are still running are named and stopped instead, while the helper stays as it is.
- **A page loaded while the daemon is away no longer offers first-time setup.** A failed or unavailable initial AI-status read is retried quietly and shows the ordinary no-connection landing meanwhile, and a manual Retry wakes it at once; when the daemon answers the person's workspaces open without a reload. A valid unknown answer still opens the sign-in page so an expired sign-in can be repaired.
- **Experiment: Open question pages.** An answer taken back from the queue no longer holds its question: after *Restore to the field* the card offers its choices again and the restored answer can be sent again while the agent works. A copy Pi may still deliver, including one taken between turns, keeps holding its question until it arrives or the next turn starts.
- **A failed first read no longer turns views or models off until reload.** A failed view-list or model-catalog read is retried quietly with a growing wait, so an offered view card and *New conversation* recover in the same tab once the host answers; an installation that really has no views is still recognised. A new conversation's failed first status read also retries quietly before offering a manual retry: a transport failure until it answers, a temporary unavailable reply a few times.
- **Experiment: Other people in a conversation.** An archived shared conversation leaves the others' lists: the *Shared with you* list checks each row against the owner's membership record, so a share ended by browser archive, command-line archive, moving the workspace to Trash, withdrawing a person or invitation, or a row already dead before upgrade leaves the list and its relays end.
- **A frame that cannot be shown no longer takes the whole view away.** A view an agent offers stays open, with what the person has done in it, when a frame inside it is refused: the frame's place stays empty and a line below the view says that part of it could not be shown. Views whose pages declare names such as `frames` or `parent` are no longer mistaken for broken ones. Frames made as `data:` or `blob:` documents now work inside a view, confined as a `srcdoc` frame is (Safari can still leave a `blob:` frame empty); outside addresses, Habitat and other views stay refused.
- **A turn the site's rule check refused says so clearly.** When the check cannot run, it is tried once more before refusing; the refusal appears in the person's language, no longer reads as a turn the person stopped, and brings the conversation to Your turn. The same prevents the empty aborted reply from showing as a stopped turn. The browser words a recognised refusal in the page's language for every rule cause and every shipped interface language, including when the language is left at System; the stored sentence stays as fallback, and a person's text or another extension's message is never mistaken for the refusal.
- **Experiment: Open question pages.** Closing an open question with fields meant only for opening one, such as `details`, now closes the question instead of refusing the call.
- **The workspace editor's Markdown preview resolves relative links and images.** `../` and `./` destinations now open or load beside the previewed file, as they do in the read-only viewer.
- **Experiment: Open question pages.** An open question sent with `recommended: null` now records no recommendation instead of being refused and inviting an index of 0.
- The server browser's rail idle state says the agent is in control like its panel. A resting conversation whose waited-for worker will wake it says it wakes when the work ends instead of asking the person to write; an already open page can show the old text until reloaded.
- `open-habitat agent notice list`, `view list`, `file list` and `wake list` accept `--output -` and stream JSONL records like the other list commands; a notice stream omits `has_more`. `agent recap-settings update --help` gives the accepted 60–3600 second delay and `off`.
- **Text that Stop returns is not lost when the tab closes.** Stop clears the queue and stops the turn in one request, so a tab closed at the press still stops the turn. The daemon keeps returned messages until you send or remove them: the field shows them once in the same tab, another tab shows one not-delivered copy, and sending again replaces the stored copy once. An ordinary unsent draft stays in its tab.
- **A message on its way outlives the tab, and Stop pressed then still stops.** Sends and queued messages use a keepalive request when the body fits the browser's budget with room for Stop (up to about 60 KiB); larger messages use an ordinary request and can be lost if the tab closes. Stop waits for a pending write, then clears the queue and stops the turn. An answer returned to an open question keeps its question in the field and in the not-delivered copy; sending it again answers that question.
- **A first message can be recovered when a tab closes or a reply is lost.** Tabs keep their first messages separate. After a tab closes, Habitat checks whether its message arrived rather than sending it again on its own. If Habitat cannot tell which conversation was opened, the words wait as an unsent draft. This also applies when sending creates the first workspace.
- **Experiment: Open question pages.** Several answers Stop takes back from a running agent now say what they answer: when the field's one quote cannot carry every tie, each returned answer carries its question as a Markdown quote above it in the order sent; a single returned answer keeps the composer quote. A queued answer's row names its open question too. Sent as one text, the answers no longer identify their questions by key, so the agent may leave them open.
- A follow-up message sent just as the agent's turn ends no longer waits behind your next message; it goes first, once.
- The person's daemon no longer crashes when an agent's process ends while Stop is taking back its queue; the outcome is shown as uncertain instead.
- A conversation that fell behind during a burst of updates no longer gets stuck waiting for history; it shows what it already has until a fresh update arrives.
- **Experiment: Other people in a conversation.** A participant's page that stays open through a server restart says the restart cut the turn, as it does after a reload, and reopens its live update stream after the restart.
- **Experiment: Other people in a conversation.** In a shared conversation, a stopped turn says the turn was stopped instead of blaming the reader as the person who stopped it; a conversation that is not shared still says you stopped it.
- **Experiment: Conversation handoff.** Open questions move to the successor, keeping their keys, choices and view or file links; the old conversation shows where they went and archives once they move. Answers given around the switch reach the new agent once (an answer arriving after a slow start's check stays with the old agent). The new agent's opening names the moved questions and keys so it does not ask them again.
- **Experiment: Conversation handoff.** A late opening saved after the check still finishes by itself when the new conversation's history shows it: workers, wakes and open questions move and the old conversation is archived, unless a new turn, live work or an unanswered question keeps it open.
- **Experiment: Conversation handoff.** A new handoff offer no longer shows the previous offer's refusal or rule refusal.
- **Experiment: Sharing within the server.** The sharing search finds a given name in a Japanese, Chinese or other unspaced-script name wherever it appears, while Latin names still match from the beginning of a word.
- An agent can quote a message it sent in a command that also printed other output or sent several messages, and the browser shows the sent-message card when other JSON came before the send. A quote that cannot be found now says nothing was sent and that the same message can be sent again without `--quote` with the same key.
- The collapsed desktop rail keeps the server browser among its icon places, with its state mark, and its button has the same surface as the other places in the icon and tile steps. On a phone, pressing a rail row that opens a panel closes the drawer, and Back or closing the server browser returns to the page that was there.
- On a phone, Back hides the editor without losing unsaved edits. Resizing the context page no longer adds a Back stop: Back restores the conversation's remembered panel, and Forward returns to the context page.
- An open Explain-mode report keeps its card and draft when the part it explains scrolls out of view or is re-rendered away, and its sent confirmation stays until you send, close or press Esc.
- Pressing Archive or Restore again while an earlier request is still pending now applies in the order pressed, and returning from a restore no longer reopens a conversation that was archived in the meantime.
- A service failure row next to affected work now fills its container and wraps in normal lines instead of collapsing, including schedule model refusals, onboarding credential read failures and Server Access batch lookup outages.
- The host key fingerprint wraps in the Add a machine dialog on a phone, keeping the dialog inside the screen.
- When you switch conversations, the previous message field can no longer take what you type or send. The plus and Alt+N put the cursor straight in the new conversation's field.
- If the message you sent while a conversation was opening is still unconfirmed, you can send it again when the server has no receipt, or remove the attempt and keep writing. An unrelated message no longer clears an unconfirmed send just because it contains the same words.
- Reconnecting no longer undoes a second put-back, and time in a hidden tab does not count as reading.
- Models opens at the top of its own page, without the rest of the AI settings below it.
- `#` in a new message searches workspace names, not hidden IDs. Matches at the start of a name come first.
- Growing explanations keep their headings aligned with the text, leave dialog buttons uncovered, and stay off on touch.
- On a phone, the waiting-conversation count and list open just below the conversation header.
- Opening a quiet conversation no longer loses the list of slash commands if the helper exits just after sending it.
- **New shell:** Text typed as a new conversation opens stays in the draft. Changing workspaces carries the latest text and attachments with it.
- When the agent receives several waiting messages together at startup, the conversation removes their waiting bubbles as soon as the combined message appears in history.

## [0.1.26] - 2026-12-24

### Upgrade from 0.1.25

- Wait until agents have finished before upgrading from 0.1.25, or ask people to copy the messages they have queued. Version 0.1.25 does not save what a person has queued to an agent that is working, so this one upgrade loses it. A conversation whose turn was cut then says that a queued message may be missing. Later upgrades keep queued messages.
- Run `host apply` once after upgrading to publish the new site rules. Their defaults restrict nothing.
- Google Chrome and the fonts for other scripts are optional. An installation or upgrade finishes without them, and its result names the command that adds them later: `sudo /opt/open-habitat/current/open-habitat host browser install`.
- If your site limits how long public links last, links that are already older than the limit close at once, and so do older links when you shorten the limit. Check `public_links_past_site_limit` in the upgrade preview first.

### Added

- **Japanese interface (Beta).** Choose 日本語 under Settings › Appearance › Language, or set `ja` as the server's default; a browser that prefers Japanese gets it on System. AI drafted the text and native readers have not checked it yet. A Japanese interface also hints Japanese to dictation and suggests Japanese as the agent's answer language.
- `open-habitat doctor --host --json` lets a server administrator diagnose managed units, entry state and other host problems without changing the server. It lists what blocks the server, what to repair and what is only advice. `doctor` without `--host` still checks your own setup.
- When a chat-only plan blocks a worker, the conversation offers up to three familiar models that can run workers, plus a picker for other eligible models. After you send a choice, the card shows the model instead of the buttons, including after reload. A blocked helper keeps its report; the choice asks for a new worker without changing the helper or your defaults.
- **Experiment: Open question pages.** Read why the agent needs a decision in a private conversation, see what each choice would do, and answer with a button or in your own words. Ask for clarification without closing the question; the exchange appears on the page and in the conversation. The page shows when the agent changes its recommendation or withdraws the question, and opens related views or files where you are deciding. Off by default; after you turn it on, agents use it from their next start.
- **Public link time limits.** A positive maximum in `site.json` now applies to links already sent, just like a maximum set on the Rules page. After upgrade, links past that limit close immediately. The address and content are not deleted; owners see why the link expired and can publish it again. Raising the maximum can reopen a link only until its original end date. The host plan and upgrade report show a count when the gateway’s address store can be read; a missing count does not mean zero.
- **Site rule for Microsoft 365.** Set the highest level Habitat offers, from Full to Off. You can offer Read without a Full application. Connections above the limit pause without a final folder upload; sign-ins and local files are kept. A connection whose access cannot be verified pauses under a narrower limit. Habitat does not withdraw what Microsoft has already granted; do that in Microsoft’s own settings. The limit also applies to the agent's actions through protected Microsoft connections.
- **Site rules for Google and Dropbox.** Limit Google to read-only access or turn it off. For Dropbox, choose between reading the whole account, allowing changes in the app's own folder only, or turning access off. Connections outside the rule pause without a final upload. Sign-ins and local files stay, a connection resumes when the rule allows its access again, and changing a connection's access requires signing in again. Dropbox's app folder and whole account keep separate backups.
- **Site rules for the browser, page reader and workspace VS Code.** Turn them off independently. The server browser can also use disposable sessions without changing ordinary sign-ins. Changing the browser rule closes an open browser. Turning VS Code off closes its windows without removing saved files or extensions.
- **Site rule for own machines.** Pause Habitat’s Tailscale connections without deleting saved machines or keys. Each person can still remove a machine and see how to remove the SSH key entry left on it.

### Changed

- Installation and upgrades finish without Google Chrome. The server browser and agent page reading stay unavailable until an administrator adds or repairs Chrome; the host result gives a command that needs no service restart.
- The Microsoft 365 setup guide illustrates where to allow all Entra tenants or add specific tenants, both when registering and when converting an app.
- Agents can resume Outlook mail and calendar change checks from the last saved cursor without rescanning everything; this does not add any Microsoft permissions.
- Agents are told that offered HTML views cannot save changes between openings. Offering a view warns if its files appear to use browser storage or cookies.
- Claude subscriptions, both in conversations and at sign-in, now use Claude Code 2.1.358. Existing sign-ins keep working the same way.
- With Open question pages enabled, you can answer while the agent is working. The question shows the answer you sent; if you change your mind, send a message.

### Fixed

- Restarting one person's daemon with `systemctl restart`, or a crash of it, no longer locks them out when many requests from their open windows arrive while it stops. Before, every new start could be refused with `activation_failed` until an administrator started the person's socket again. This affects 0.1.25 and earlier too.
- Accept read-only Slack tokens that include Slack’s implicit `identify` scope, and name safely reportable extra permissions when refusing a token in Settings or the agent CLI.
- The server browser and agent page screenshots can display Chinese, Japanese, Korean, Arabic, Hebrew, Indic and Thai text, and colour emoji, on minimal Ubuntu hosts. Installs and upgrades add fallback fonts when available and give administrators a retry command if any are missing.
- `host check` and `doctor --host` now report when a managed service or account listener is unavailable, who is affected, and how to start it again. A stopped model-key proxy can no longer look healthy while agent messages fail.
- `doctor --host` names the affected systemd unit and file when it encounters a local override, including template drop-ins. Its inspection command shows the difference in contents or reports the file owner and mode when there is no content difference.
- **Messages you have sent survive an upgrade.** A message that waits for its turn, or for an agent that is starting, is kept when Habitat restarts. After an upgrade the interrupted turn continues and the waiting messages follow in order, each once. After a crash, or when it is not certain what the agent got, the message stands in the conversation as not delivered, and you choose whether to send, edit or remove it. The conversation is also raised in the list.
- A turn that an upgrade interrupts now continues also when a steering message was waiting. Before, it looked as if you had stopped the agent.
- Stop no longer loses your press while it checks on a waiting message. If the agent has already started working on it, Stop interrupts that turn instead; if it is too late, the conversation says so.
- Onboarding and launchers no longer offer choices a site rule has paused. Personal settings say what still works, keep saved connections and schedules visible, and distinguish a pause from missing setup. When a rule cannot be read, Habitat says so instead of saying that the administrator paused the feature.
- Turning off scheduled runs stops new runs, including those waiting to start in the current batch. Running jobs can finish and one-off wakes still go ahead.
- On upgraded sites that have not yet published their rules, scheduled runs stay paused if the site-origin record is malformed or untrusted. Apply the site configuration to publish the scheduling rule.
- The Rules page calls the server browser’s first choice Standard use, not Full rights allowed.
- An open server browser panel follows rule changes. When the rule allows browsing again, you can start it from the same panel.
- An expired public output link says it has expired or been closed without naming the shared item.
- When the server turns off VS Code, the text editor remains available. Settings show the saved VS Code choice as paused, not removed.
- Simplified and Traditional Chinese are set for Chinese reading: paragraphs avoid ending in a single character, punctuation leaves no gap inside a sentence, the narrow sidebar labels break between words, and names such as GitHub keep their own letters in section titles. Several wordings that did not fit their place are corrected.
- On a phone, the two buttons of the "What is on the screen?" card stay together instead of leaving the close button alone on its own row.
- After changing the interface language, an open worker's conversation and the captions inside replies follow at once.
- A person without an AI account can open shared outputs from onboarding and join a shared conversation from an invitation on the first page. Onboarding offers to open Outputs only when someone has shared an output with you. Joining a conversation does not require turning on the experiment for starting shared conversations. The address of a shared output opens it directly, including after sign-in. A site text that new people must acknowledge still comes first.
- Conversation text stays in place when a status row above the message field closes on its own, including after an answer, a queued follow-up, or a scheduled wake.
- Conversation cards and the sidebar agree on whose turn it is after a restart. The workspace's waiting count matches the sidebar.
- Adding an attachment or taking queued messages back into the draft no longer leaves a blank gap above the message field.
- A new first sync of Google Drive, Dropbox, OneDrive or SharePoint no longer overwrites earlier backups of local files; Settings → Integrations tells you where to find them.
- Choosing Back when Server administration asks you to sign in again drops the pending change without reporting a failure.
- Signing in with GitHub or with an organization account from the new-workspace page now returns to the workspace list.
- New workspace starts with a folder when GitHub is not connected. You can still choose to clone and go straight to the GitHub connection.
- Settings search can find and open the server's Site API keys row whenever it is visible to the administrator, including when a site rule pauses the experiment.
- On a phone, scrolled text no longer shows above the top bar in Settings and on other pages.
- The Enter or Escape that ends an input-method conversion, for example in Japanese or Chinese, no longer selects a person in the sharing search, sends a message or closes a field.
- After a brief loss of connection, a status read that was cut off no longer shows a warning in the conversation while the next one is on its way. New failures still show.
- The explanation of a checkbox stands on its own line below the label.
- A page loads in the language you chose instead of showing Finnish or English first, and a language changed on another device is in use from the first view.
- A GPT model has the same name everywhere, for example “GPT-5.4 mini”.
- The first setup no longer suggests “root” as your name when the sign-in link was made by root.
- Simplified and Traditional Chinese help now make clear that opening a question’s output in a new tab leaves the question unanswered, and that the model choice is sent as a reply.
- **Experiment: Open question pages.** Agents can withdraw a question with just a reason. Clarifications keep the choice recommendation up to date, including when there is no recommendation. A clarification that says nothing about the recommendation no longer removes it. Question headings keep their line breaks, and participants can see that only the conversation owner can answer.
- **Experiment: Protected Microsoft connection.** Check says when it checked and that nothing has changed.
- **Experiment: Rules settings page.** Previewing a change no longer asks you to sign in again; saving still does.
- When an agent edits this and future occurrences of a repeating Google Calendar event, gog 0.51.0 no longer drops the later occurrences.

## [0.1.25] - 2026-12-24

### Upgrade from 0.1.24

- Wait for active turns to finish before upgrading from 0.1.24. A turn interrupted by that upgrade does not resume automatically; write to the conversation to continue it. For subsequent upgrades, the daemon records the interruption so that the turn can resume.
- Run `host apply` once after upgrading to publish the site rules. The Rules page, `admin rules list`, `host check`, and `host upgrade` report when this is still needed.

### Added

- When handing off a conversation with Jatkumo, you can choose a different model for the continuation. The original model is still the default.

- **Experiment: Protected Microsoft connection.** Sign in to Microsoft 365 without the agent seeing the sign-in, and choose what the agent may do. In this release it can find SharePoint files and download them, read and search mail, and write drafts; it cannot send. Each of these is its own choice, everything starts blocked, a change takes effect immediately, and a blocked call in a conversation links to the setting. An administrator must first approve the organization as the operator guide describes. Existing Microsoft connections do not change.
- Choose 简体中文 (Simplified Chinese) or 繁體中文 (Traditional Chinese, Taiwanese vocabulary) in Settings › Appearance, or use a browser in that language with System selected. Browsers set to Hong Kong or Macao Chinese get 繁體中文. Both translations are marked Beta pending native-speaker review.
- **Experiment: Site API keys.** A key can have a daily request limit: a default per key and a person's own where it differs. A call over the limit is refused on the server with HTTP 429 before it reaches the service, and a limit of 0 takes the service away from the person. Settings › Server shows a Limits table of people and keys with today's use, where an administrator changes the limits. Counts are kept for 30 days.
- **Experiment: Site API keys.** Settings › Server gains a Report of the last 7 or 30 days: requests and refusals at the limit by key and by person, the days a service refused a key, and the keys that have stopped working, with a way from each refusal to that person's limit. Everyone with the experiment on sees their own use and daily limit in Settings › Usage › Server services, and a notice above the composer while a daily limit is reached. An administrator's bell says when a key has stopped working: after the service has kept refusing agents' calls with it and the server's own test of the stored key is refused as well. Reaching a daily limit never rings the bell.
- **Experiment: Rules settings page.** Administrators can see the source of each enforced site rule, preview a change, and save or reset an unlocked rule. The page is off by default.
- **Experiment: Shares that follow new versions.** Share an output with selected people once, and they see your agent’s new version from the same share. The card says what others see; one press goes back to an earlier version and pauses updates. Public links and existing shares don’t start updating by themselves. Recipients don’t need the experiment.
- Agents can add a one-line note on what changed to an offer (`--change`), and the reply says whether a share that follows the output was updated.
- **Experiment: Line comments.** Collect comments on changed lines and review them together before sending them to the agent.
- **Experiment: Worktree cleanup advice.** Set a rule to flag worktrees for review; the rule does not remove anything.
- **Experiment: Private Pi trial.** On a server where the installer has provisioned it, the owner can start a private Pi conversation in the selected workspace, reopen it in another tab, and check a lost action response without sending it again. The trial is off by default. Regular Pi conversations are unchanged.

- **Site rules for AI services.** An administrator can limit which subscriptions and API keys Habitat uses (`ai.providers`) and turn off personal API keys (`ai.own_keys`), in `site.json` or on the Rules settings page. A turn in progress finishes; the next one on a paused service is refused and names an allowed model. Scheduled runs are skipped, not moved to another model. Sign-ins and keys are kept and work again when the rule is lifted. A site without these rules works as before.

- **Site rule for mail, calendar and contacts accounts.** `mail_accounts` set to `false` pauses IMAP, CalDAV and CardDAV accounts, iCloud included: no new connections or checks, and agents are no longer told about them. Accounts and passwords are kept, people can remove their own, and turning the rule back on restores them. An agent that already knows a command can still run it from a shell.

- **Site rules for sharing.** An administrator can turn public links off for the whole server, also those already sent: whoever opens one reads that links are paused, the owner sees it and can still withdraw the link, and it works again when the rule is lifted, to its original end date. Sharing with named people on the server is not affected. A new rule, `shared_conversations`, limits conversations with other people to talking only, or turns them off: people in an open conversation are cut off within seconds, and memberships are kept.

- **Site rule for experiments.** An administrator can leave out single experiments, or all of them, with `experiments` in `site.json` or on the Rules settings page. What people had turned on is paused at the next safe point, including shares with named people, folder sync, site API keys and protected Microsoft connections. Their choices and data are kept and apply again when the experiment is allowed; nobody is opted in. Settings › Experimental features says which of a person's experiments are paused.

### Changed

- A site API key can no longer be saved for a host that model, search or Slack keys already use.
- On a host that a site API key names, a request that carries a site API placeholder anywhere but alone in that key's own header is refused with HTTP 403 instead of being forwarded unchanged.
- Draft attachment chips stay beside the message field.
- Worker questions for the parent agent stay out of the conversation; questions that need your answer still appear there.
- Expired integration sign-in links lead to the relevant Settings card so you can reconnect.
- A warning triangle marks subscriptions that can be used only in conversations.
- The Microsoft 365 Settings row shows which setup details have been saved.
- Conversation names update as soon as you rename them.
- Conversations run on Pi 1.11.0. Claude Opus 5.6 and Sonnet 5.6 are available with an Anthropic API key, and Gemini Helium with Google. Background work using an Anthropic key now uses Sonnet 5.6 rather than 5.5. Pi no longer lists `gpt-5`, `gpt-5-mini`, `gpt-5-nano`, `gpt-5-pro`, `o3`, or `o3-pro` for OpenAI API keys, or `glm-4.7`, `glm-5-turbo`, `glm-5.2`, `glm-5.2-highspeed`, or `glm-5.3-highspeed` for the GLM Coding Plan. Choose a different model if you used one of these as your default.
- Google Workspace tools now use gog 0.50.1. After an unclear Gmail server error it does not send the message or create the draft again, and an empty account name is refused instead of using the default account.
- GitLab tools now use glab 1.141.0 and keep existing GitLab logins.
- Habitat bundles Taskfleet 0.34.0. Upgrades from 0.32.0 keep the same run stores and leave existing runs with their original launchers.

### Fixed

- A message sent right after opening a resting conversation is no longer refused with a notice that Habitat could not make sure the conversation is not being written elsewhere.
- Opening Settings › Storage, or measuring again there, no longer kills an agent that is working. The same fault could end a terminal, the editor, the server browser or a sign-in in progress.
- On a phone, a menu opened right after choosing a conversation stays open when the conversation appears, and a name being edited there is no longer hidden. Going back before the chosen page has appeared closes the menu.
- Settings › Server administration › Integrations loads again after an administrator who signs in with a passkey or an organization account has saved an app. What was already saved is shown after the upgrade.
- On a server without GitHub sign-in, onboarding and its administrator preview show the server's own sign-in instead of GitHub and repository steps.
- A signed-out view or file link no longer offers GitHub sign-in on a server that does not have it.
- Usage lists only the services you have connected, and says why when one gives no figures.
- The Microsoft setup guide no longer shows notes about missing pictures.
- The site API key form says what to correct when a field or the test request is refused.
- Choosing Back in the repeated sign-in no longer reports a failure when you remove a public address or change invitations or site API keys and limits.
- Continuing with Jatkumo moves the workers to the new conversation and archives the old one when it has no remaining work or questions. If it stays open, it links to the new conversation.
- Archiving after a handoff tells you whether the transfer is still in progress or the conversation has changed and needs another try.
- A steering message left undelivered when the agent stops is marked as such, with instructions for recovering it safely.
- Participants in a shared conversation can attach images to messages and see live updates without reloading. Removed participants’ queued messages are cleared, and stale invitations no longer work.
- Reloading a shared conversation, or opening its address directly, shows the conversation instead of “404 page not found”. Signing in from that address returns to it.
- An invitation to a shared conversation opens before anyone has written in it, and the first message appears in the page the invited person already has open.
- Images that participants send in a shared conversation show at once, without a button to load them.
- A multiplayer conversation names its model from the start instead of saying that the model is unknown.
- Opening the editor without a file opens the path picker.
- A Home link to `/` in a published view opens the view's front page.
- When an agent offers a page without the files it refers to, the agent is told which ones are missing.
- **Experiment: Site API keys.** An agent that looks up its services also gets the address of the proxy and its certificate, which every call needs.
- The notice that a conversation could not be archived goes when the conversation is archived after all.
- Line review writes “Line 2” for a single line.
- The Schedules page shows models by name, and the button offers to change a model that is already chosen.
- The status of a message an agent sent to another conversation no longer reads as still waiting after it has been answered.
- The Workers panel clears stale attention and Handle actions after a worker lands and cleans up, even if the rest of the refresh is incomplete.
- Claude’s web searches in multiplayer include clickable sources in the answer and when you reopen the conversation.
- **Experiment: Site API keys.** Paused keys stay visible to administrators so they can be removed, and the usage report checks dates before displaying them.
- Settings search finds the private Pi trial and worktree cleanup advice.- **Experiment: Shares that follow new versions.** When you go back to an earlier version while a public link shows the newer one, the card says that anyone with the link still sees it, and offers to turn the link off or move it to the version others see.
- Settings › Server administration › Integrations says that a site rule pauses mail, calendar and contacts accounts, with a way to the rule, instead of reporting a missing tool.
- **Experiment: Rules settings page.** A rule names the administrator who last changed it, not their internal id.
- When a site rule excludes the model of shared conversations, a message, a new shared conversation and a participant's message say that the rule stopped them and what to do next; the message stays in the field instead of reading as possibly sent. A suggested continuation on an excluded model names the rule too.

## [0.1.24] - 2026-12-23

### Fixed

- Claude subscription sign-in no longer sticks at “Preparing the sign-in” with Claude Code 2.1.354 ([#7](https://github.com/Open-Habitat/open-habitat/pull/7)).

## [0.1.23] - 2026-12-22

### Added

- **Experiment: Site API keys.** Administrators can test and share an HTTPS API key with agents without showing them the secret. Agents use their own placeholders, and the key is sent only to its allowed hosts.

### Changed

- Published site guidance reaches new terminal Pi sessions and Taskfleet Pi workers that use Habitat’s shipped Pi launcher, before personal and workspace instructions.
- Model chips, pickers, and workspace controls show the provider logo without the extra model symbol.
- Claude subscription connections offer Opus 5.6 and Sonnet 5.6. New connections default to Opus 5.6, and automatic Claude recaps use Sonnet 5.6. Saved choices stay as they are.
- The Finnish interface calls agent outputs “tuotos.”
- Habitat bundles Taskfleet 0.32.0. On upgrade, supported live runs and waiting residents can continue in their original stores; new work starts in the new store. A home that cannot yet complete the cutover stays on its previous writer.

### Fixed

- Folders under `~/src` whose names start with a dot no longer appear in workspace lists. Existing conversations in those folders still open.
- Worker transcripts open from the run’s own store, including runs retained after an upgrade.
- Archived conversations keep your reading position when older messages finish rendering after you scroll.
- Open conversations keep your reading position when the history becomes shorter, instead of jumping to the newest messages.
- Outlook subject filters work when the calendar contains untitled events.
- Release checks now verify that Microsoft 365 sign-in reaches the shipped adapter and finishes connecting the account. This guards against mismatched daemon and adapter versions; it adds no Microsoft permissions.

## [0.1.22] - 2026-12-20

### Added

- Sites can use organizational OpenID Connect sign-in, including Microsoft Entra ID. The local owner's passkey and root recovery link still work independently of the provider.
- The website explains what a Habitat server protects and how to decide what work belongs on it.
- **Experiment: Antigravity conversations.** Owners can sign in to a supported `agy` installation from Settings and try it as a conversation runtime. The experiment is off by default.
- **Experiment: Subscription usage.** See Codex, OpenCode Go, and Antigravity quotas where the local connection can report them.
- **Experiment: Site rules editor.** Administrators can publish site text for onboarding and for new or restarted managed Pi conversations. The text gives guidance; it does not enforce a policy.

### Changed

- Habitat bundles Taskfleet 0.29.1. Newly used homes start in isolated run storage without a legacy binary. On upgrade, existing Taskfleet runs can continue in their original store using the retained writer.
- IPRally is available in Settings › Integrations without opting in. It still needs your own licensed account and your organization's IPRally MCP permission.
- Agents title their own conversations without a separate model call. The old title-generation button is gone; you can still rename a conversation, and your name takes precedence.
- Administrators see newer published releases in the notification bell without opting in. Snoozing and hiding individual releases still work.
- Operators can raise the per-offer limit from 512 MiB to 1, 2, or 5 GiB. When upgrading from a release without this rule, file offers keep working at the 512 MiB default without a separate `host apply`.
- The gateway separates model relay, release lookup, and site service-key storage and relay management from HTTP and session handling. The gateway still controls access.
- The optional uv profile ships uv 0.14.0. Habitat-managed Tailscale nodes no longer upload diagnostic logs.

### Fixed

- `open-habitat admin access list` accepts replies that include a local account's display name.
- Direct links to experimental Usage stay open while Habitat retries a failed preferences read instead of redirecting to Settings.
- Starting an agent process with a missing working directory fails immediately instead of appearing to start and leaving a failed process record.
- Large ZIP file offers report the correct size and check available disk space before creation. Oversized offers explain the site's limit.
- Microsoft 365 setup can resume after interruption, and the shared-app guide explains the remaining organization setup steps.
- Scheduled runs keep the confirmed model. Ended workers can leave requests the conversation agent can act on, and loading conversations no longer hides worker events.
- Read-only local file links open in the editor pane. Relative file links no longer open an unintended tab, published view roots open directly, and Pi's internal usage entries stay out of conversations.
- A short conversation no longer jumps as a sent message settles. If you open a side panel or Settings while a new conversation is opening, closing that view brings you back to the new conversation.
- Queued offline messages are retained if reconnecting briefly fails, and a refused archive action returns you to the conversation and shows the reason.
- Settings search finds the Antigravity conversations experiment.
- Upgrades preserve ownership of migrated iron key copies and accept an optional browser runtime added by the successor.

### Security

- Updated the bundled iron-proxy to 0.65.0. The operator guide clarifies where existing browser isolation controls apply and where they do not.

## [0.1.21] - 2026-12-17

### Added

- **Experiment: Sharing with selected people.** On sites that enable named sharing, share a view or file with people on the same site. Recipients can open it from Outputs without enabling the experiment themselves. Public links are separate.
- A row above the message field opens the conversation's questions in the side panel. Agents can leave questions open while they continue working; reply to a specific question to clear it.
- **Experiment: Subscription usage.** See Claude limits, renewal times and whether the quota will last at the current pace from the account menu and Settings › Usage.
- **Experiment: Microsoft folder pins.** Pin a private Microsoft folder to work with a local copy. Settings show copy progress and recovery actions; stopping a pin does not delete cloud files.
- **Experiment: Reply display hints.** Private conversation sends can carry a hint about how to display the reply.
- New Pi connections can use Google AI Ultra sign-in.
- Site operators can restrict the code-server editor to built-in extensions and can declare GitHub teams for admission.

### Changed

- Habitat disables telemetry and automatic update checks in the agents it launches for browser conversations, without disabling model access or tools.
- Each release includes its matching `operations.md` installation and upgrade guide. Release preparation installs web dependencies without running their install scripts.
- **Experiment: Server release notices.** Administrators can read preparation and recovery advice and copy a sample message. This does not start an upgrade or send any messages.
- Site operators can declare versioned rules for scheduled runs, editor extensions, and link publication. Existing settings remain in force unless changed; this does not add browser editing of site rules.
- Claude subscription conversations forward the complete Pi system prompt. The context view counts those instructions.
- Google Workspace tools now use gog 0.49.0, with updated rate-limit retry handling and Drive shortcut downloads.
- GitLab tools now use glab 1.140.0 and continue to share the global GitLab login.
- Microsoft 365 tools now use MCP server 0.207.0 with the same permissions.
- The optional workspace editor ships code-server 4.151.0 (VS Code 1.151.0).
- The optional uv profile ships uv 0.13.17. Unpinned Python downloads can select a newer interpreter; Habitat's pinned Python runtime is unchanged.
- Messages sent by agents appear as work rows. More service failures appear next to the affected work with a reason and a next step when available.
- Model tiers show provider marks. Existing replies keep their recorded provider.
- The website makes the blog's RSS feed visible on the index and after each post.
- The core runtime ships Taskfleet 0.28.1. Workers can merge despite unrelated local edits, and a startup timeout reports what was left behind and whether retry is safe.
- Withdrawing someone's access offers a choice to keep the Unix account. Removing a person clears their persistent agent temporary files. The integrations service runs under its own Unix account.

### Fixed

- Update the Linux Tailscale tools to 1.106.6, which removes a false receive-error warning on IPv4-only networks.
- Sending the first message in a new conversation no longer makes room for an empty worker row on a phone. Narrow connection dialogs give failure messages and actions the full width.
- Opening or closing a file keeps your place in the conversation. Sidebar search returns focus to work when you dismiss it, and asset rows and offer replies stay aligned with the transcript.
- **Experiment: Conversation handoff.** The named successor opens directly without a misleading gap in its opening turn. Active workers follow the handoff within the same workspace.
- High-contrast editor selections are visible. Saved keys without a visible suffix and Microsoft sign-in setup failures have clearer messages.
- Dropbox connections follow the stable account ID. Interrupted scheduled runs retain their recorded outcomes.
- Settings search finds the reply display experiment. A workspace's path stays in place when a long name wraps.
- An account that cannot be verified no longer prevents the provisioning broker from starting.
- When the connection status check fails, plain-text messages are saved to the local outbox and sent only after a successful check.
- If archiving a conversation is refused, the workspace shows the refusal even when the browser is busy.

### Security

- Host apply and upgrade allow Chrome's stable repository in Ubuntu unattended upgrades. `host check` reports when automatic updates are disabled or Chrome's origin is not covered.
- `read_page` uses the host's package-managed Chrome with a fresh sandboxed profile for every read. The bundled Chromium shell ships only in the optional browser-testing profile.
- Update the bundled Node 22 runtime to 22.24.0 for upstream TLS, HTTP and dependency security fixes.
- Existing public view links become private on upgrade. Republishing restores the same address; public reads then serve only content that still matches what you published.
- Administrator changes require a sign-in or confirmation within the last ten minutes in that browser session. Linking a device does not transfer confirmation.
- Linked sessions keep the original sign-in's expiry. Active sessions recheck recorded admission, and unrelated client networks have separate sign-in rate limits.
- The server browser respects host address restrictions. Published views have tighter script and connection policies where supported by the browser. The gateway sends HSTS on HTTPS responses and limits how long public connections can stay idle.
- Withdrawal ends integrations access for the withdrawn person. Bound users' processes cannot reach cloud metadata services.
- Public view reads and administrative sign-in confirmations are recorded in the audit log, with clearer attribution and retention.

Thanks to Rasmus Borg for a careful source review of 0.1.19.

## [0.1.20] - 2026-12-15

### Added

- **Experiment: Read-only Slack access.** On hosts with iron-proxy configured, connect a workspace using a User OAuth Token for an internal Slack app. Agents can read and search within the granted scopes, but cannot post.
- Agents can read explicitly named shared Microsoft mailboxes after you grant optional delegated `Mail.Read.Shared` and reconnect. This does not grant sending or writing access.
- The Signal chat picker distinguishes chats with similar names and can select all matches for the current search and activity filter.

### Changed

- Conversations and main integration views show service failures beside the affected work, with the reason and a next step when available.
- Agents are guided to put copyable text in its own fenced block. The project website has a blog feed, chaptered demos, and a copyable trial prompt.

### Fixed

- Typing stays responsive in long conversations, including during streamed replies. File-picker results stay in place as previews load.
- Each conversation remembers its own side panel without hiding a context page on phones or the warning when an editor's workspace is unavailable.
- **Experiment: Conversation handoff.** An offer survives an idle Pi stop and cannot be reused with changed content. The opening is readable, links back, and the source is archived only once the successor is ready. `open-habitat agent handoff show` reads back the status.

## [0.1.19] - 2026-12-15

### Added

- Schedules show a timeline for a failed run. Acknowledge the notice without rerunning the task, changing its schedule or hiding a later failure. The failed run stays in the history.
- **Experiment: Let the agent title the conversation.** The conversation's own agent can name it without a separate model call. Names you set yourself take precedence.
- **Experiment: Conversation handoff.** An agent can offer a fresh conversation in the same workspace. Review the opening or continue in one click. The old conversation is archived after confirmation; earlier views and files remain accessible, and your draft stays unsent. Active workers and processes can prevent a handoff.
- **Experiment for administrators: New server releases.** The notification bell can show newer published versions. View release details, snooze a notice until tomorrow or hide it for that release. This does not check host compatibility or install updates.

### Changed

- Workspaces load faster on servers with many worker runs. Simultaneous refreshes no longer discard each other's cached Git information.
- When you return to a long conversation, the sidebar selection, title and message field can appear before the transcript finishes rendering.
- The integrations runtime now includes Tailscale 1.106.5.

### Fixed

- New IPRally connections use dynamic client registration. If sign-in failed with “Unknown client” on the default connection, retry without removing it first.
- An unsent conversation keeps your selected model and thinking level when you leave and return. The first message uses that choice without changing your defaults.
- An expired model sign-in now prompts you to reconnect instead of leaving an empty reply.
- Successful automatic retries clear stale usage-limit notices. If the limit still applies, the notice keeps the provider's reset time when available, including for Claude.
- Opening a single-line reference in the editor highlights the line without interfering with the first drag to select text. Explicit multi-line selections still work.
- The unread divider and jump target stay in sync when older history loads and messages regroup.
- The Finnish divider uses the singular for one read message.
- The wait indicator no longer touches Explain.
- Restore stays in place during archiving.
- Late-arriving change summaries and worker buttons no longer shift the latest reply when you reopen a conversation.
- After hiding a server release notice, keyboard focus stays in Release details so Escape still closes it.
- Fixed a delay that could make typed text appear seconds late in long conversations in Chrome, even when the conversation was already open.

## [0.1.18] - 2026-12-13

### Fixed

- Fixed a regression in 0.1.17 that prevented starting conversations in the browser and using the model picker. The browser could ask you to check your sign-in even when you were already signed in. Context usage again appears as a percentage when the model's context window is known.
- The new-messages indicator counts only unread messages below the screen. Following it moves forward through long replies instead of jumping back to older messages.
- Checking a turn's status from Details keeps the conversation in place and preserves your draft.

## [0.1.17] - 2026-12-13

### Added

- Running tool cards show elapsed time, and completed cards keep their duration when you reopen the conversation.
- A live line under the turn status shows what the agent is thinking, the command it is running, or its latest output without opening the work. Long output keeps its ending visible, the line says how long a call has been quiet, and it disappears when the turn ends.
- Schedules refuse to start with a chat-only model such as Kimi Code or Qwen Token Plan. Affected schedules pause, explain why in Runs, and let you choose a different model without changing your chat default or replaying missed runs. The command line also explains the refusal and asks for an explicit model if the workspace has no clear default.
- Habitat checks a worker's model before it starts, including child workers, retries, and resumed residents. A chat-only model is refused with an explanation before it can create a worker or replace a resident's last round.
- Kimi Code, Qwen Token Plan, and other chat-only plans are marked before you connect or pick them. Before making a chat-only model the default, Settings shows which of your schedules may pause and which have their own model. You can open an affected schedule from there.

### Changed

- The conversation recap follows the latest message and scrolls with the conversation, on desktop and phone. A new recap does not pull you away from an earlier message you are reading.
- Wide conversations show Explain, Archive, and the Git branch in the header. Hover over the title or focus it to see the rename pencil. Narrow conversations and phones keep the actions menu. The header's recap and new-title shortcuts are gone; recaps still appear automatically and can be refreshed from their card.
- Conversations on chat-only models no longer use background title or recap helpers on that route. You can name the conversation yourself and choose a separate recap model in AI Settings; a failed recap does not switch accounts.
- The core runtime ships Taskfleet 0.28.0 for both Linux architectures. Taskfleet retains structured model refusals in its run status, including refusals from recent helper rounds. The integration and editor runtimes are unchanged.
- **Upgrade to Taskfleet state schema 3:** before switching, drain older Taskfleet supervisors and their tmux servers for every account. Pause new launches and resident resumes until the switch is complete, and do not let an older binary write to the same state afterward. Open a fresh Habitat terminal to check `taskfleet version`; if a personal binary takes precedence, update it to 0.28.0 or newer. Reopen pre-upgrade terminals and restart pre-upgrade conversations to pick up the model check. See “Runtime and native session policy” in the operator guide for details.

### Fixed

- Scrolling down a long reply no longer snaps you back when the page adjusts around it. Saved history also keeps your reading place when formatted text finishes loading.
- Load older history no longer ignores a click while the conversation is checking for newer messages.
- New while you were away no longer recounts messages you've read or takes you back to an old divider. The divider sits on its own row, above the new messages.
- Opening a conversation or sending a message keeps the conversation steady while history and the new turn load. The sent message and finished reply also stay in place when the live work line grows or disappears.
- The model picker and neighboring detail pop-ups stay inside the conversation pane instead of being clipped by the sidebar, including on narrow screens.
- Close a conversation’s Details with Esc or by pressing outside it. Focus returns to the control that opened it, and copying a value or pressing Check again keeps Details open.
- When a conversation is waiting for background work, its header and sidebar show which worker or process it is waiting for and when the wait started.
- Approaching model usage limits appear outside the collapsed work section and stay visible after reopening. An inline limit warning uses the reply column instead of being squeezed into a narrow strip, including on phones.
- Running Bash tool cards keep showing the latest output instead of freezing after the first 4 KB.
- Workspaces can open on a phone or in a new tab while an agent streams a long tool call or shell output.
- Anthropic keys used for site AI and multiplayer must be workspace-scoped. When Anthropic confirms that an organization-scoped key needs a workspace, the administrator and the conversation show what to fix instead of a generic error.

## [0.1.16] - 2026-12-13

### Added

- Open Habitat can be installed as an app from the browser, and its window opens without a connection, showing your messages that are still waiting to be sent and your draft. Messages you write while the connection is down wait in an outbox, where you can edit or cancel them, and are sent in order once the server answers again; signing out or another person signing in on the device clears them.
- With a ChatGPT sign-in, you can now choose GPT-6.3 Astra in the model picker. Your current model stays selected.
- Settings › AI lists quick choices grouped by how you pay (subscription, subscription with a key, API key), with your account region and a link to each provider's site; providers outside the server's model world are listed separately and still available with your own account. The model pickers in conversations, workspaces, the personal default and recaps use the same registered list and order. New services: the Kimi Code, GLM Coding Plan, MiniMax and Qwen Token Plan subscription keys, and xAI Grok and Moonshot API keys. Kimi Code and Qwen Token Plan are offered for your own interactive use only, are never given as a shared key or used for titles, icons and recaps, and allow one Qwen plan per region.
- Administrators can set the server's location and its model world in Server settings, which decide which AI accounts new people are offered at onboarding and the default account region; on a server in mainland China onboarding offers only Chinese models. Connections already in use are not changed.
- `/reload` in the composer has Pi read its skills, extensions and instructions again while the agent waits for your message. It respects the workspace's trust decision and asks before stopping running background jobs.
- In the composer, the up and down arrows bring back the conversation's earlier prompts without replacing your unsent draft.
- The workspace editor opens in the right-hand panel beside the conversation and stays loaded while the panel shows something else, so switching neither saves nor loses an open buffer. Its Path bar lists folders on demand, opens other files and creates new empty files, and a link to a folder opens that folder's list. The CodeMirror editor wraps long lines, and the editor has a new icon.
- Administrators of a server with local sign-in can invite people from Settings › Users and access › Invitations, once the operator sets `identities.runtime_admission` to `true`. A link is shown once, expires after 72 hours, and its first user chooses a free account name and sets up a passkey; links can be revoked and invited people removed like on a GitHub site.
- Signal for agents (experimental, off by default, amd64 only): once the operator installs the pinned signal-cli 0.14.11 as the operator guide describes, a person can link their own Signal account to their secrets companion as a linked device by QR code in Settings, pick chats and disconnect. Agents cannot use the chats yet. The adapter is tested offline only; review Signal's terms and the account risk before offering it.
- The operator guide has one download-and-verify block for install and upgrade, and a route for servers that cannot reach GitHub: release files come from an operator's own HTTPS mirror, while the release choice and SHA-256 digests still come from GitHub over a trusted machine.
- Agents no longer see the web search key in ordinary work. A new service, `open-habitat-iron.service`, runs the bundled iron-proxy as the gateway's account; `host apply` and `host upgrade` install and enable it, and an upgrade restarts it with the gateway. A key saved in Settings (the administrator's shared key included) is tried and filed where only that service reads it, and each person's agents get a random token for it instead, which iron swaps for the key only on requests to Brave's own address over TLS. Nothing reads a key back, and Settings shows its last four characters as before. On a server where iron has never run, for example an upgraded one until the service first starts, keys are saved and given as before and keep working, and they move behind iron when saved again; once iron has run, saving a key waits for it rather than putting the key in a home. The operator guide has the details and what changes for a person's key file.
- Agents no longer see model-provider API keys or subscription keys either (every key Settings › AI offers, the site AI key included) on a server that runs `open-habitat-iron.service`. A key saved in Settings is filed with iron, and Pi in conversations, Taskfleet workers and the title and icon helpers holds a random token that iron swaps for the key only on requests to that provider's own address over TLS. Subscriptions and other sign-ins are untouched. Keys already in a person's home move when that person next saves a key, or at once with `open-habitat admin ai-key move --github-id ID`. If the proxy is not running, or the provider refuses the key, the conversation says so and names the fix instead of failing silently. `agent credential update` refuses to write a provider key into the home while iron keeps model keys and points to Settings › AI. The operator guide has the details.

### Changed

- **New while you were away** is now on for everyone and no longer appears in Settings › Experimental features. When you return to your own conversation, a divider marks the new messages, cards included; if you left while scrolled up, you return to the same spot and can jump to the new messages. Writing or sending a message does not mark them read: they stay marked until their end has been on screen. Reading progress stays in that browser tab. A saved switch value is ignored.
- Conversation and agent status marks are redrawn as one set: workers orbit the mark (a wave from eight on), running processes form a spindle around it, and waiting is still, with "your turn" in indigo instead of amber in both themes. A worker waiting for you outranks workers still at work.
- The conversation header has the same layout at every width: the title, then a row with workspace, Git, context and model, with the other actions in the ⋯ menu. A panel beside the conversation now takes its room from the space left of the sidebar, so the conversation keeps its minimum width.
- The workspace header shows its actions as a column of buttons beside New conversation, and a layered model icon (provider, tier and thinking level) appears on the model tile, model chip, picker rows and the New conversation button.
- Settings › AI and onboarding no longer offer a new Google AI Ultra sign-in; an existing connection stays and keeps working, and `agent google-login` is unchanged.
- Experimental multiplayer shows the people of every shared conversation as initials on its sidebar row, kept current as they join, leave or type.
- The agent runtime is Pi 1.10.0 (was 1.9.0). The editor uses code-server 4.150.0 (was 4.146.0) and the Microsoft integration Microsoft 365 MCP server 0.204.1 (was 0.191.0). Runtime archives are rebuilt for both architectures.
- `agent browser click` also finds text links without an address and clickable controls, prefers the visible match, and no longer reports a click as failed when only reading the page afterwards failed.
- The release archive now carries one more executable, `bin/iron-proxy`, the unpatched upstream iron-proxy, with its licences under `licenses/iron-proxy/`, for both architectures. `host apply` and `host upgrade` install and authenticate it with the product; there is no operator step. A manually maintained installation keeps it beside `open-habitat` (see the operator guide).

### Removed

- The unit template `open-habitat-secrets-use@.socket` that v0.1.15 installed but never started is removed, together with the companion's held Microsoft call path it was laid for. An upgrade needs no step; the operator guide says what may be deleted.

### Fixed

- A usage-limit notice from the model provider is shown in the conversation instead of hidden inside collapsed thinking, also after reloading.
- A long conversation whose history became incomplete after a reconnect recovers from the saved history instead of saying that history cannot be read, and a newer app version is offered rather than loaded in the middle of recovery.
- Pi extension questions that ask for multi-line text can be answered, dialogs opened by a slash command reach you instead of timing out, and Stop ends a turn that is waiting on an extension dialog while later questions stay answerable.
- The workspace model pop-up scrolls inside the window, so lower models, thinking levels and Choose can be reached.
- The composer's "not sent" notice disappears once sending works again.
- Offline in the installed app, a first message no longer replaces the app with a loading error; your words show as plain text.
- Path stays open when a late reply from VS Code arrives, also on a phone after choosing to keep VS Code.
- Sidebar tile words are no longer broken mid-word, the conversation menu icon is centred and the drawer's close button is clearer.
- A person removed from a shared conversation no longer receives the presence update their removal caused.

## [0.1.15] - 2026-12-10

### Added

- Try **New while you were away** in Settings › Experimental features. When you return to your own conversation, a divider marks new messages. If you left while scrolled up, you return to the same spot and can jump to the new messages. Reading progress stays in that browser tab.
- Connect a Google AI Ultra plan in Settings › AI or with `agent google-login` to use Gemini models on the plan's allowance. Copy the final redirect address from the browser and paste it back to finish signing in. The sign-in expires after seven days.
- Start-page goals can suggest a model and thinking level. If the choice is unavailable, the conversation starts with a default and explains the change.
- If ChatGPT device-code sign-in is refused because the security setting is off, the dialog shows where to enable it and lets you retry.

### Changed

- Archiving is immediate. The notice lists affected helpers and cancelled scheduled wakes, and **Restore** lets you undo an archive without waiting for it to finish.
- Sidebar row movement, messages between your conversations, scheduled runs and **Go back here** are no longer experimental. Administrators can still disable scheduled runs for the server.
- Multiplayer can use a server-held Anthropic key instead of OpenAI. Both routes support hosted web search without falling back to personal credentials. The agent can let people talk without replying to every message or raising an alert.
- A finished conversation goes to Quiet when all that remains is a scheduled wake. A verified live wait still holds it in Running; questions and explicit section choices take precedence.
- Core and integrations archives were rebuilt for both architectures. The release includes Pi 1.9.0, Taskfleet 0.26.0 and MSAL Node 7.2.4. Managed workers can use the target workspace's default model when their profile does not select one and the harness supports it.
- The release installs the `open-habitat-secrets-use@.socket` template as groundwork for isolating Microsoft credentials. Nothing starts it yet, and existing Microsoft connections are unchanged.

### Fixed

- Closing a model picker applies the selected model and thinking level without an extra confirmation.
- Scanned PDFs using JPEG 2000 or JBIG2 no longer preview as black images.
- Switching conversations does less sidebar layout work on large histories. After switching with Alt+Arrow, typing and sending immediately goes to the selected conversation.
- Secondary text stays readable when a sidebar row is highlighted. Questions already escalated to a person no longer prompt an agent reminder to check the wait.

## [0.1.14] - 2026-12-09

### Added

- Passkey users can connect GitHub separately in Settings and use that account to list and clone repositories in **New Workspace**. Connecting or disconnecting GitHub does not change how they sign in to Habitat.
- Add a personal Google API key in Settings › AI models or with `agent credential update --provider google` to use Gemini. This is separate from connecting Google for files and mail.
- Set a personal workspace default model and thinking level from its Model tile. It applies to new conversations and scheduled runs unless they name a model, without changing Pi in the terminal. Agents can also set `--model` on individual schedules.
- `agent browser click` can target viewport coordinates and save a download started by a click, including a file generated by the page. Name conversations explicitly with `--title` on `agent conversation create` or `update`.
- The install guide walks through a fresh passkey server, separate model access and measured resource use. This release reuses its predecessor's runtime archives.

### Changed

- Experimental multiplayer now starts from the workspace. Ordinary conversations can no longer be shared that way. Upgrading ends old shares and pending invitations without deleting the owner's conversation. Configure the dedicated server OpenAI key, allowed models and default before starting new multiplayer conversations. There is no personal credential fallback, regular Pi resume, generated title or recap for these conversations.
- Other participants' messages appear in left-aligned bubbles. The agent is asked to keep shared replies brief and stay out of messages meant for someone else.
- A finished reply stays in Running while the agent is waiting on verified background work that will wake it on completion. Otherwise it defaults to Your turn, unless there is a question or an explicit section choice.
- The slash-command menu opens faster and reuses the catalog when returning to an already loaded conversation. Archiving after many completed workers checks for retained work faster without skipping any workers.

### Fixed

- A new conversation shows the first message as a temporary title, or the goal's name on a goal launch. Unsent drafts can still be closed, and controls no longer flicker after sending.
- The first-login preferences conversation waits for the home page to open. On phones, Details closes when the terminal opens so its Back button stays usable.
- Discarded workers clear their attention indicators even after a partial refresh. Large Taskfleet histories no longer hide worker lists and alerts or prevent worktree checks from reading the runs.
- Offered views no longer flash white in Night mode. The server browser card can appear while new messages arrive.
- Browser text clicks can match labels with non-breaking spaces and controls in open shadow roots. After scrolling, a text or selector click checks that it can reach the intended control.

## [0.1.13] - 2026-12-05

- A fresh installation configured for local sign-in lets the first owner set up a passkey from a one-time operator link without GitHub. Existing GitHub sign-in sites keep their sign-in method.
- First-login setup starts the agent preferences conversation when you choose Start, without showing the full message first. It works without a GitHub connection or an existing workspace.
- The phone sidebar gives workspace and conversation lists more room.

### Added

- Operators can revoke and replace a local owner without reinstalling. Browser commands can target frames within a tab.
- Operators can use `host sign-in-link` to issue a one-time link for local owner setup or recovery, and `host owner revoke` to end the owner's access without deleting their Linux account or home. Set `gateway.sign_in` to `local` for a new passkey site; `host check` rejects origins that cannot support passkeys.
- Before first sign-in, operators can assign an alternate Unix account name in `identities.account_names` if the intended name is already in use. Existing accounts are not renamed or adopted.
- Agents can attach local files to web forms with `agent browser upload` and replace text in rich-text editors with `agent browser type`.

### Changed

- Linked Git worktrees are grouped under their main repository instead of appearing as separate workspaces.
- The agent preferences conversation can correct an existing note as well as create one.

### Fixed

- Unexpected rendering failures offer a reload button. Larger histories no longer make conversation history or helper status unusable, and archived conversations no longer briefly reappear.
- The managed server browser suppresses Chrome's save, translation and other built-in prompts. `host check` reports the policy as `server_browser.chrome_policy`.
- Local passkeys survive an upgrade. Person-specific listeners wait for the account broker to be ready when services start or resume after maintenance.
- Archiving a conversation without helpers no longer opens the helper dialog just because helper status could not be read. Worker indicators also retain who is waiting, even with a long Taskfleet history.
- When the agent writes a file and reads it in the same batch of tool calls, the read no longer races ahead of the write.
- The server browser reports an existing screenshot or download filename before acting, rather than reporting an uncertain result afterward.

## [0.1.12] - 2026-12-03

- Onboarding and Settings prepare an editable message for a new conversation about the person's agent instructions instead of running a scripted form. Nothing is sent until the person sends it.
- File links open readable files outside workspaces in a read-only viewer. Links inside a workspace open in the editor, and filenames with spaces or non-ASCII letters work too.
- Upgrades from releases without secrets companion accounts no longer stop at the preservation check merely because the new release creates them.

### Changed

- Administrators can add a site instruction and hide individual note questions in the onboarding configuration.
- Upgrades and account removals no longer run at the same time. An upgrade that stops for recovery now reports why.
- Cards and notices use a consistent layout across the app, and warnings are easier to distinguish from ordinary notices.

### Fixed

- Schedules reflect changes immediately. Closing the file browser or a maximized terminal no longer jumps the conversation to the end.
- An agent messaging a stopped conversation gets a start failure in its first reply instead of leaving the message waiting without explanation. A conversation that repeatedly fails to start still cannot receive it.
- Rewind restores deleted files or reports how many paths it could not restore.
- Conversations keep a record of schedule changes the agent made, even when the command's output is not shown.
- The live turn timer stays visible beside a wide editor. In onboarding, the exit button no longer moves while Git settings load.
- Removing someone from an experimental multiplayer conversation no longer loses their pending request for the owner's approval.

## [0.1.11] - 2026-12-02

- Experimental: agents can schedule recurring runs. Schedules shows upcoming and past runs and lets you run, pause or delete a schedule.
- Raster images open in the editor and file browser, with fitted and full-size views.
- The server browser, unified model picker and replies to individual agent messages no longer need experimental switches.

### Added

- Experimental: connect an IPRally account for read-only patent search. Sign-in-based MCP connections show when access expires and whether it renews.
- Operators can serve public views from one fixed host using `views.link_origin`; existing public links redirect while they remain public.
- Agents can click a browser button or link by its exact label with `--text`, and can restrict the search to the topmost dialog with `--within dialog`.
- Operators can turn schedules off or set a per-person limit with `scheduled_runs.enabled` and `scheduled_runs.max_active`.
- The server creates a separate system account for each person's secrets service. The new accounts do not yet change where existing integration credentials are stored.

### Changed

- Conversation dates and times, wake chips, reading machines from SSH configuration, and attention sounds limited to the active device are now standard features.
- Small labels and inline controls use larger text.

### Fixed

- A network outage shows one steady notice; reconnects retry sooner after the network returns.
- A conversation whose agent never started can be closed if empty; an undelivered message is kept instead of silently discarded.
- Archiving an idle conversation stops its agent after Open Habitat finishes saving the turn, freeing a slot for other conversations.
- The first message no longer jumps when its date separator appears, and a worker's brief still appears as a card below the separator.

## [0.1.10] - 2026-12-01

- Microsoft connections can read Teams chats and channels. Sending requires Full access and confirmation each time. The Microsoft administrator must grant the new permissions before Teams appears.
- Microsoft connections support multiple Entra organizations. People choose an organization at sign-in; guest accounts without mailboxes can connect their files.
- Switching conversations is faster, especially when they contain many images.

### Added

- Settings › Risky features can allow links that open a new conversation with a prepared message.
- Experimental: the server browser opens in the side panel with the full Chrome window and popup controls.
- Experimental: choose a model from one list, see upcoming wakes on the conversation, and reply directly to a view or file offer.
- Agents can take over Taskfleet workers from a handoff with `agent run update`. Their progress and wake notifications then go to the conversation that took them over.
- Operators can manage the Microsoft organization allowlist in Settings or with `admin integrations tenants`, and get consent links with `admin integrations consent-link`. Removing an organization stops its connections on this server without deleting them.
- Agent CLI exports that support JSONL can stream it to standard output with `--output -`.

### Changed

- Offered views follow the current theme and can frame their own pages. The website and its documentation share Day and Night themes.
- Workspace actions now share one header. A waiting worker shows whom it is waiting for and what it asked.
- Users and access uses compact rows and one account-removal dialog. If an access change cannot be confirmed, the row offers a refresh before another change.
- Attention sounds have a lower tone. Composer actions switch to icons in narrow columns and no longer show hover help.
- The project website includes demos you can play on demand. Only one plays at a time.
- Microsoft 365 integration ships with `ms-365-mcp-server` 0.191.0.
- `agent file offer --json` reports persistence at `data.result.offer.persistence`, matching `agent view offer`. The agent guide explains how to retry with the same idempotency key and how to order a Taskfleet answer and subsequent wait.

### Deprecated

- `data.result.notice` in `agent file offer --json` remains an alias for the offer's agent ID and persistence through the 0.2 releases and is removed after them.

### Fixed

- Unavailable conversation history can recover, and checking an uncertain message waits for history before reporting delivery.
- Input-method composition keys no longer send, save, close or stop work. Dictation reports when the Soniox account runs out of credit.
- Browser commands accept positional selectors for clicks and typing and explain invalid arguments. Clicks use real pointer input so controls such as listbox options respond, and Chrome relaunches for updates when the server browser is idle.
- Agent follow-ups start the next turn if the previous one has already finished. Repeating the same message with its original idempotency key checks the outcome without sending it again.
- Setting a wake no longer moves a conversation to Quiet. A sidebar rename survives the conversation moving between sections, and opening another page closes the phone sidebar.
- Disconnecting a Microsoft account no longer lets an older refresh bring it back. Offered views give clearer errors when an embedded page cannot open.

## [0.1.9] - 2026-11-26

- Dictation starts faster and waits for the microphone to capture before saying it is listening, so it no longer drops the first word.
- HTML files offered by an agent open as rendered pages in the view sandbox, not as source text.
- `pbcopy` and `pbpaste` use the browser clipboard in the browser terminal.

### Added

- Experimental: conversation timestamps and messages between a person's agent conversations.

### Changed

- A wake disappears from the sidebar after it fires, and the conversation says that Habitat woke the agent.
- A blocked Google connection names the administrator to ask. The account menu's Sounds row takes less space.

## [0.1.8] - 2026-11-24

- Large offered views open again, both beside the conversation and in their own tabs.
- Sidebar rows with a workspace icon leave more room for the conversation title.

### Changed

- Sidebar rows no longer repeat the workspace name next to its icon. The icon, row description and tooltip still identify it.

### Fixed

- Single-file views of several megabytes no longer arrive truncated, which could leave them blank.

## [0.1.7] - 2026-11-24

- Upgrades announce the restart with a two-minute countdown by default. People see a banner, running agents get a warning, and turns cut by the restart resume afterwards.
- Attention sounds are off until enabled in Settings or the account menu, including for existing accounts that never chose.
- Administrators can schedule account removal from Users and access and see storage use by person.

### Added

- Operators can adjust or skip an upgrade countdown with `--lead-time` or `--immediate`. The first upgrade into 0.1.7 cannot announce itself; later upgrades can. Interrupted turns also resume after other graceful service restarts.
- Administrators can share a Brave search key for agent web search, and a person's own key takes precedence.
- Experimental: reply to a particular agent message, play attention sounds only on the active device, and list machines from SSH configuration.

### Changed

- Each person's daemon runs in their own systemd user slice, so its work counts against their limits.
- Dictation runs for up to two hours. The phone account menu opens as a bottom sheet.

### Fixed

- Background tabs honor attention sound changes made on another device. A clone waits for a concurrent project listing instead of failing.
- A view that cannot open its document offers a way to reopen it, including in nested frames.

## [0.1.6] - 2026-11-22

- Microsoft 365 tools keep working in a long conversation after a reconnect or token refresh.
- Attention sounds and agent instructions no longer need experimental switches.
- The adaptive sidebar keeps the selected workspace and focused conversation in sight by default.

### Changed

- Sounds can be chosen by workspace, with quiet hours based on the local clock and a status line that explains why sound is muted.
- Outputs and Agent access have a close button that takes you back, including on phones.

### Fixed

- Deleted Dropbox conflict winners no longer reappear after sync, and stopped or failed workers no longer keep a conversation under Running.
- Tailscale setup no longer overlaps the QR code and recognizes devices that are already connected.

## [0.1.5] - 2026-11-22

- At Full access, agents can upload, create folders, move, rename and copy files in OneDrive and SharePoint without library sync. Deleting and sharing still require confirmation.
- The experimental server browser has one bar for control and clipboard, supports paste as keystrokes, and lets you select and close popups.
- Outputs and Agent access can take you back to where you were.

### Added

- Agents can use the experimental signed-in server browser through native commands. Conversations show a Browser card and browser state in the sidebar.

### Changed

- The server browser runtime is required and installed with the product. A missing runtime reports an error instead of leaving a browser that never starts.
- Empty sidebar sections take one row. Earlier view and file offers show their date and time.

### Fixed

- Terminal selection buttons no longer cover the selected text. Upgrade previews no longer count conversation history as active work.

## [0.1.4] - 2026-11-21

- After its reply the agent can place its conversation in the sidebar's Your turn, Running or Quiet section; the person's own choice, questions, failures and running turns still take precedence.
- Twelve experimental features are now on for everyone: links in the terminal as URL cards, the storage breakdown, the background-work mark, the agent's scheduled wake, explain mode, per-turn changes, the context view with compaction, the agent resources view, Jira and Confluence, Trello, helpers, and the shared-items page, now called Outputs and listing private items too.
- Terminal: copy on select was removed; select and copy explicitly.
- Microsoft: each person has one shared Microsoft process with five topic areas instead of one per open conversation. Before deleting, sending or sharing a calendar, the agent asks for permission with a question that takes the composer's place.
- Microsoft relays use much less memory: each open conversation runs a small relay instead of a copy of the host binary.
- A Pi session line torn by an interrupted write is undone instead of being glued to the next entry, so the conversation stays readable.
- A message sent or steered while the conversation's status is being re-read is kept instead of lost.
- Text typed over a message whose delivery was uncertain is no longer cleared when that message turns out to have arrived.
- Upgrades reuse an unchanged runtime payload set from the previous release, which makes them much faster.
- A conversation reopens where you left it, and a Changes card appears under every turn that changed files.
- The editor opens previewable files in preview first and keeps workspace files out of browser caches.
- Your turn and Running can be filtered by workspace; only the workspace list scrolls in the sidebar.
- At a full disk quota, space can be freed without the agent, and a move that cannot be restored says so.
- A reply ends once and stays put; conversations a restart left untitled get their title; silent event streams reopen.
- Google personal accounts are documented in the admin guide and offered in the connect flow.
- On a window or phone too short for the sidebar's regions, the whole sidebar scrolls so every conversation and workspace stays reachable.
- Turning on explain mode on a workspace page no longer crashes the page when the Quiet section folds.
- Workspace icon suggestions offer your other workspaces' logos, image files in the workspace and images attached to the request.
- Experimental: multiplayer conversations: invite another person into a conversation, with participant messages, text-only turns, and a card that lets the owner see which participant turn started a process and stop it or leave it running.
- Experimental: an editor for the agent's instructions, in onboarding and Settings.
- Experimental: attention sounds. Choose a sound for when the agent needs you in Settings › Sounds, or per workspace, and mute them from the account menu.
- Operators: releases now include `bin/open-habitat-mcp-relay`; custom installers must keep it beside the real `open-habitat` executable, root-owned and mode 0755, and include it in package verification. `host apply` and `host upgrade` handle this automatically.


## [0.1.3] - 2026-11-16

- ⌘K opens a switcher that searches across all your conversations, backed by a per-person search index on the host.
- ⌥↑ / ⌥↓ move through every visible conversation in the sidebar, across sections.
- Connecting Atlassian (Jira, Confluence) works again: the sign-in follows Atlassian's server-specific return address, and a sign-in that cannot start fails within seconds instead of after five minutes. The dialog title now reads "Connect an account: <name>".
- The editor previews nested front matter and YAML files, and a repository start page as a page, with content checked by the host.
- Dictation can continue for up to an hour as a chain of sessions, with audible signals before the limit.
- The GitHub card's actions are visible, and disconnecting is confirmed in place.
- Deleting a single item from the trash is confirmed with two clicks instead of typing its name.
- The first message of a new conversation no longer flickers or jumps while the conversation is created.
- Restoring an archived conversation with damaged history names the real reason, the notice can be dismissed, and archive notices no longer follow you into other conversations.
- Terminal: selections are visible in every theme, ⌘C copies a selection on macOS, and copy confirmations were removed.
- Storage: stored data is named, worktrees are classified from their run ownership, and cleanup drafts open directly.
- The page reader keeps quote credits and tag lines, and agents can read and change the person's experimental features.
- `/`-commands that the browser supports run as browser actions; worker counts and header facts stay consistent; replies whose text preview ran out are kept in history; read replies stay in their sidebar section during background work.
- The editor (code-server) is updated to 4.145.2.

## [0.1.2] - 2026-11-14

- Taskfleet's Pi workers in workspaces under `~/src` no longer stop at Pi's trust question before they start; the repository's own skills and extensions load for them as they do for browser conversations.
- Connecting a Microsoft account no longer asks which folders to sync. Files are fetched when they are needed, so every site and library the account can reach is available to the agent.
- A new look: three themes (including a high-contrast theme), a new mark, and the mark as the agent's state indicator. Control and state boundaries meet WCAG 1.4.11 contrast.
- The worker view's header shows the worker's Git state, pull request, context use and model.
- The browser terminal keeps selections, scrolls its history smoothly, and can copy text and open addresses.
- The GitHub card can allow agents to change GitHub workflows. It is off until the person turns it on, and only the person can turn it on.
- A repository start page can start a complete authored goal with one press.
- Storage: an experimental breakdown of what uses space, with a request the agent can act on to free what is regenerable (Settings › Experimental features).
- The first turn of a busy conversation no longer stays in its loading state, a message sent while the agent is working shows up at once, and a page part that failed to load says so instead of staying empty.
- A turn cut by a server restart says the restart cut it, not the person.
- Automatic recaps have a reserved background slot and are scheduled even when the acknowledgement arrives after the conversation has settled.
- When Pi exits without being asked, the daemon records which kind of error it printed just before.
- `open-habitat agent` lists conversations with the titles shown in the sidebar.
- The restore-file prompt says that a restore replaces your own edits too.
- Operations: `runtime-release install` installs a runtime generation without a full host apply, test releases can reuse a content-cached runtime, and the host keeps `needrestart` from restarting Open Habitat services.

## [0.1.1] - 2026-11-14

The first release from this repository, following the earlier pilot
pre-releases. Its runtime archives are those of the last pilot pre-release.

- The conversation list no longer flickers. A conversation could jump back and forth between "Your turn" and "Running" while its status was being re-read; it now changes section only when its state really changes, in the sidebar, on the home page and in the return view alike.
- When a person's daemon refuses to start, the system journal now says which startup check refused (for example an unsupported Pi runtime version) beside `server_failed`, without paths or personal data, so an administrator can repair it.
- The agent knows what happens to the background work it starts: a new conversation or a closed browser does not stop it, a daemon restart or upgrade does, and work that must outlive the conversation belongs in a Taskfleet worker or a terminal session.
- Removing a Microsoft account no longer occasionally fails with an error when a sign-in to it had been abandoned just before.
- Stopping the daemon now waits for integration recovery, migration and sign-ins to finish instead of leaving them writing into the home after shutdown.

## [0.1.0] - 2026-11-13

Published without GitHub's release immutability and replaced by 0.1.1 with
the same content. Do not install it.

[0.8.1]: https://github.com/Open-Habitat/open-habitat/releases/tag/v0.8.1
[0.8.0]: https://github.com/Open-Habitat/open-habitat/releases/tag/v0.8.0
[0.7.0]: https://github.com/Open-Habitat/open-habitat/releases/tag/v0.7.0
[0.6.0]: https://github.com/Open-Habitat/open-habitat/releases/tag/v0.6.0
[0.5.0]: https://github.com/Open-Habitat/open-habitat/releases/tag/v0.5.0
[0.4.0]: https://github.com/Open-Habitat/open-habitat/releases/tag/v0.4.0
[0.3.0]: https://github.com/Open-Habitat/open-habitat/releases/tag/v0.3.0
[0.2.0]: https://github.com/Open-Habitat/open-habitat/releases/tag/v0.2.0
[0.1.26]: https://github.com/Open-Habitat/open-habitat/releases/tag/v0.1.26
[0.1.25]: https://github.com/Open-Habitat/open-habitat/releases/tag/v0.1.25
[0.1.24]: https://github.com/Open-Habitat/open-habitat/releases/tag/v0.1.24
[0.1.22]: https://github.com/Open-Habitat/open-habitat/releases/tag/v0.1.22
[0.1.15]: https://github.com/Open-Habitat/open-habitat/releases/tag/v0.1.15
[0.1.14]: https://github.com/Open-Habitat/open-habitat/releases/tag/v0.1.14
[0.1.13]: https://github.com/Open-Habitat/open-habitat/releases/tag/v0.1.13
[0.1.12]: https://github.com/Open-Habitat/open-habitat/releases/tag/v0.1.12
[0.1.11]: https://github.com/Open-Habitat/open-habitat/releases/tag/v0.1.11
[0.1.10]: https://github.com/Open-Habitat/open-habitat/releases/tag/v0.1.10
[0.1.9]: https://github.com/Open-Habitat/open-habitat/releases/tag/v0.1.9
[0.1.8]: https://github.com/Open-Habitat/open-habitat/releases/tag/v0.1.8
[0.1.7]: https://github.com/Open-Habitat/open-habitat/releases/tag/v0.1.7
[0.1.6]: https://github.com/Open-Habitat/open-habitat/releases/tag/v0.1.6
[0.1.5]: https://github.com/Open-Habitat/open-habitat/releases/tag/v0.1.5
[0.1.4]: https://github.com/Open-Habitat/open-habitat/releases/tag/v0.1.4
[0.1.3]: https://github.com/Open-Habitat/open-habitat/releases/tag/v0.1.3
[0.1.2]: https://github.com/Open-Habitat/open-habitat/releases/tag/v0.1.2
[0.1.1]: https://github.com/Open-Habitat/open-habitat/releases/tag/v0.1.1
[0.1.0]: https://github.com/Open-Habitat/open-habitat/releases/tag/v0.1.0
