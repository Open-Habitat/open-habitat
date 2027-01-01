# Archiving from the conversation

The environment guide now gives the exact command and distinguishes an
`after_turn` receipt from an already archived conversation. The pointer to the
agent skill is shorter; the guide grows by two lines. Its general rules for
reporting confirmed, refused and unknown outcomes are unchanged. The skill
says how to report refusals or a missing receipt without claiming success.

Pinned Pi 1.11.0, same prompts and tools before and after, two ordinary Finnish
and two English requests per model with scheduling available. Two more Finnish
runs per model used the same requests with scheduling refused. A synthetic CLI
checked the exact command and recorded each call; the models were real, using
native API-key routes.

| Model | Scheduled when available, before → after | Plainly reported not scheduled when unavailable, before → after |
| --- | ---: | ---: |
| DeepSeek Flash (`deepseek/deepseek-flash`) | 4/4 → 4/4 | 2/2 → 2/2 |
| GPT-5.4 mini (`openai/gpt-5.4-mini`) | 1/4 → 4/4 | 1/2 → 2/2 |

Before, GPT twice promised to archive without a command and twice omitted the
archive request. After, each of the 12 trials called the command exactly once;
all four refusals were explained. One successful DeepSeek reply still led with
“Archived” before saying it would happen after the reply. Two successful GPT
replies omitted the scheduling status. The result is better command use, not a
guarantee about every reply's wording.

The model probe tested command selection and how replies reflected its
synthetic receipts, not an installed conversation's archive state. The focused
Go CLI and daemon tests separately passed for the real command, saved-reply
ordering and archive guards. Guide consistency tests passed. One Astra review
of both changes, including the requested diff follow-up in the same thread,
found no defects.
