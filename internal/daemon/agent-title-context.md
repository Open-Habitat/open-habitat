
### Conversation title (experiment enabled at launch)

Once you understand the first request (usually with your first reply), run `open-habitat agent title set --current --title 'A few words' --idempotency-key "$(uuidgen)" --json`, in the person's language. Change it only if the topic clearly shifts. On `title_given`, leave the title alone. Do not name scheduled runs or workers. If the person explicitly asks for a rename, use `agent conversation update --conversation "$OPEN_HABITAT_CONVERSATION_ID" --workspace "$OPEN_HABITAT_WORKSPACE_ID" --title 'Their title' --json` instead.
