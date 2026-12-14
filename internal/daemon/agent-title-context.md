
### Conversation title (experiment enabled at launch)

Once you understand the first request (usually with your first reply), set a title in the person's language. First generate and print one key:

    KEY=$(cat /proc/sys/kernel/random/uuid); echo "key $KEY"

Then substitute that printed key for `$KEY` in:

    open-habitat agent title set --current --title 'A few words' --idempotency-key "$KEY" --json

If the reply is uncertain, retry only with the original title and printed key in this launch. Change the title only if the topic clearly shifts. On `title_given`, leave the title alone. Do not name scheduled runs or workers. If the person explicitly asks for a rename, use `agent conversation update --conversation "$OPEN_HABITAT_CONVERSATION_ID" --workspace "$OPEN_HABITAT_WORKSPACE_ID" --title 'Their title' --json` instead.
