# Apple Notes and Reminders on the person's Mac

Read this before the first command to a Mac's Notes or Reminders. This file
(`open-habitat skill print mac-notes-reminders`) continues `machines`
(`open-habitat skill print machines`), and what that says of the person's
own machines holds for everything here. What follows comes from one trial on
one Mac; the fragments show the shape of each call and were not each run.

## The route and its consent

This goes through the existing SSH connection and `/usr/bin/osascript`
(AppleScript), with the Mac awake and its user logged in. It covers selected
Notes reads and new plain-text notes, and non-repeating Reminders. It is not
the Apple CalDAV/CardDAV connection and needs no Apple credentials or
installed helper.

The first call to each app makes macOS ask, on the Mac's own screen, whether
**sshd-keygen-wrapper** may control **Notes** or **Reminders**. The person
has to be at the unlocked Mac to choose Allow, the name is not one they will
recognise, and the permission then covers every SSH session as their Mac
user, not just Habitat. They need to hear all of that before the call that
raises the dialog, and only for the app the task needs. They can revoke it in
System Settings → Privacy & Security → Automation. The route stays inside
that consent: remote Full Disk Access stays off, and database reads, TCC
edits and scripted clicks on consent dialogs are not part of it.

## Every call

Calls are bounded and go through the chosen SSH alias with the literal script
on stdin, for example (replace `my-mac` with that alias):

```sh
timeout 150s ssh -T -o BatchMode=yes -o ConnectTimeout=10 my-mac /usr/bin/osascript <<'APPLESCRIPT'
with timeout of 120 seconds
    tell application "Notes" to get name of every account
end timeout
APPLESCRIPT
```

The fragments below go into that wrapper, one requested action at a time. An
AppleEvent timeout (-1712) may mean consent is waiting behind a locked screen
or the app is stalled. A write has no key here, so after an uncertain one the
read fragments are what shows whether it exists. A verified write is saved on
the Mac, which is not yet synced to a phone. Locked-screen operation after
consent and wake-from-sleep are not guaranteed.

Use plain AppleScript, not JXA (`osascript -l JavaScript`): JXA can hang
after creating reminders, leaving an uncertain write.

## Notes

The person's account and folder come first; the names below are examples, not
defaults. List names and IDs to disambiguate, then read the selected notes.
Existing rich notes are not rewritten (the HTML body is not a rich-content
backup), the library is not exported and protected notes stay locked.

```applescript
tell application "Notes"
    set a to account "iCloud"
    get {id, name} of every folder of a
    -- Create a folder only when requested; re-read before using it.
    make new folder at a with properties {name:"Example"}
    set f to folder "Example" of a
    get {id, name} of every note of f
    -- Search titles, or content within this selected folder:
    get {id, name} of (every note of f whose name contains "needle")
    get {id, name} of (every note of f whose plaintext contains "needle")
    -- Use an ID from the results, not the first title match.
    get plaintext of note id "NOTE-ID" of f
    get body of note id "NOTE-ID" of f -- HTML, not a rich-content backup
    -- New plain text is encoded as HTML because Notes' body is HTML.
    set n to make new note at f with properties {name:"Example title", body:"<div>Example title</div><div>Text with ä, ö, å &amp; &lt;literal&gt;.</div>"}
    get {id, name, plaintext} of n
end tell
```

For arbitrary new text, HTML-escape `&`, `<`, `>` and encode line breaks as
`<br>` or separate `<div>` elements; it is not Markdown. Escape AppleScript
string backslashes and double quotes separately, and keep the SSH command
fixed: note text must never become shell or AppleScript code. If a
just-created folder is not yet found, list again; creating it again makes a
second one. Plaintext and HTML reads do not promise attachments or checklist
state.

## Reminders

List first and use the person's chosen list. These fragments show list/read,
creation and completion; they are not one batch to execute.

```applescript
tell application "Reminders"
    get {id, name} of every list
    -- Only if the person wants a new list:
    make new list with properties {name:"Example"}
    set l to list id "LIST-ID"
    get {id, name, completed, allday due date, due date, remind me date} of every reminder of l
end tell
```

Build dates on the Mac in its local time zone, confirming the intended zone
for timed reminders. Set the day to 1 before changing month/year to avoid
end-of-month rollover; avoid locale-dependent date strings. Example: a
chosen December 1, 2026, then 09:00 with an 08:45 notification:

```applescript
set d to current date
set day of d to 1
set year of d to 2026
set month of d to December
set time of d to 0
-- Set the requested day last (1 in this example).
set day of d to 1
tell application "Reminders"
    set l to list id "LIST-ID"
    set r to make new reminder at l with properties {name:"All-day example", allday due date:d}
    get {id, name, allday due date, due date, remind me date} of r
end tell
set time of d to 9 * hours
set alarmTime to d - 15 * minutes
tell application "Reminders"
    set l to list id "LIST-ID"
    set r to make new reminder at l with properties {name:"Timed example", due date:d, remind me date:alarmTime}
    get {id, name, allday due date, due date, remind me date} of r
    -- Separate action, only for the reminder the person asked to complete:
    set completed of reminder id "REMINDER-ID" of l to true
    get {id, name, completed} of reminder id "REMINDER-ID" of l
end tell
```

Use `allday due date` for a date-only reminder, `due date` for a timed one,
and `remind me date` when a notification time is wanted; read all three back.
AppleScript has no recurrence support here (nor sections or tags), and a
batch of single reminders is not a recurring one, so a request for recurrence
is answered with that limit. EventKit tools such as remindctl cannot obtain
Reminders consent on this SSH route; opening Terminal or installing a desktop
helper would be a different route, which is the person's to choose.
