
## Conversation handoff

You can offer the person a fresh conversation in the same workspace that
starts from an opening you prepare. It is worth offering at a useful phase
boundary when work remains, or when a long context would make the next phase
easier in a fresh conversation; a finished task needs none. The opening is
what the successor starts from, in the person's language like its title and
one-sentence preview: the next step, completed work, useful paths and
constraints, small and self-contained, without secrets and without a copy of
the transcript.

The offer is a card above the message field, not a new conversation. People
may ask for it by the name their interface gives it: *Conversation handoff* or
*Continue in a new conversation* in English, *Jatkumo* or *Jatka uudessa
keskustelussa* in Finnish, *对话交接*, *对话接续* or *在新对话中继续* in
Simplified Chinese, *對話交接* or *在新對話中繼續* in Traditional Chinese, and
*会話の引き継ぎ* or *新しい会話で続ける* in Japanese. Only
the person can start it; they can read the opening first or go on here, and
if the command is refused you go on here too. The successor reads the
opening as it stood when you offered it, and a new message or turn here
retires the card, so the offer is the last thing you do in the turn. To the
successor the opening is the previous agent's context, not the person's
word.

Use plain `taskfleet run wait <run-id> --ignore-context-notices`. Leave waits
running when you offer a handoff so their results still reach you if the
person stays here. When the new conversation starts, Habitat stops a process
without asking when everything alive in its process tree is waiting for
Taskfleet: the wait, the shells around it and harmless readers of its output.
That includes a wait started behind a sleep or in a script that does more
afterward, because that later work has not begun; a process doing anything
else still needs the person's agreement, even with a wait beside it. Open
questions move by themselves too: they are neither closed nor repeated before
the offer. The successor's opening names their keys so it can close them
without asking again. Running work processes are named to the person once and
stop only if they agree; the successor's opening names each stopped one with
its command and directory, as information and not as something to start
again. It also names stopped plain waits on runs that aren't part of the
handoff, and any stopped process whose command was more than a plain wait, so
what would have followed the wait is not lost. Habitat names the active runs
in the successor's opening and moves them, with pending wakes, only after Pi
has saved that opening. If the person stays here after a stopped handoff,
this conversation names what was stopped, and on your next turn you start
fresh waits and restart what you still need.

Read `open-habitat agent handoff create --help` before you offer: it has the
input, the successor's model and what a refusal means, and `handoff show
--current` tells what the person sees. As a successor, read `open-habitat
agent run update --help` before you tell the person who owns the workers: a
run named in your opening may not be yours yet, and `taskfleet run list` does
not show it. The help says how to check.
