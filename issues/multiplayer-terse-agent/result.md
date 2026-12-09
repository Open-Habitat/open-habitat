## Decisions for later review

- Use Pi's per-turn system-prompt hook rather than adding the rule to the launch-time multiplayer guide. The launch guide follows an account-wide switch, which does not tell whether anyone else is in this conversation.
- Treat a joined participant or a participant-authored starting message as participation. An invitation alone or old participant history is not enough. This covers the owner's turns while the chat is shared without keeping the rule after the last participant leaves.
- Leave the silent acknowledgement mechanism to `agent-silent-acknowledge`. The guidance asks the agent not to reply to messages meant for someone else; no new action or response protocol is added.
