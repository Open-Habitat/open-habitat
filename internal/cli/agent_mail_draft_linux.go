//go:build linux

package cli

import (
	"bytes"
	"encoding/json"
	"io"
	"net/http"
	"os"

	"github.com/open-habitat/open-habitat/internal/daemon/integrations"
)

func agentMailCommand(args []string) (any, error) {
	if len(args) > 0 && args[0] == "draft" {
		return agentMailDraft(args)
	}
	if len(args) != 1 {
		return nil, usage("expected agent mail inboxes, folders or draft; see agent mail --help")
	}
	var path string
	switch args[0] {
	case "inboxes":
		path = integrations.AgentMailInboxesPath
	case "folders":
		path = integrations.AgentMailFoldersPath
	default:
		return nil, usage("expected agent mail inboxes, folders or draft; see agent mail --help")
	}
	data, err := exchangeAgent(path)
	if err != nil {
		return nil, err
	}
	return envelope(map[string]any{"cli_version": version, "result": data}), nil
}

func agentMailDraft(args []string) (any, error) {
	body, key, err := parseMailDraft(args, os.Stdin)
	if err != nil {
		return nil, err
	}
	data, err := exchangeAgentBody(http.MethodPost, integrations.AgentMailDraftPath, body)
	if err != nil {
		return nil, err
	}
	return envelope(map[string]any{"cli_version": version, "idempotency_key": key, "result": data}), nil
}

func parseMailDraft(args []string, stdin io.Reader) ([]byte, string, error) {
	invalid := usage("expected agent mail draft --idempotency-key UUID --input-file - (or a private JSON file); see agent mail draft --help")
	if len(args) == 0 || args[0] != "draft" {
		return nil, "", invalid
	}
	var input, key string
	var dry bool
	for i := 1; i < len(args); i++ {
		switch args[i] {
		case "--dry-run":
			if dry {
				return nil, "", invalid
			}
			dry = true
		case "--input-file", "--idempotency-key":
			dest := &input
			if args[i] == "--idempotency-key" {
				dest = &key
			}
			i++
			if i == len(args) || *dest != "" || args[i] == "" {
				return nil, "", invalid
			}
			*dest = args[i]
		default:
			return nil, "", invalid
		}
	}
	if input == "" || !launchPattern.MatchString(key) {
		return nil, "", invalid
	}
	if dry {
		return nil, "", &cliError{code: "dry_run_unsupported", message: "draft creation depends on the live mailbox and whether the key has already been used; no draft was written", exit: 1}
	}
	data, err := readProtectedInput(input, stdin, integrations.MailDraftInputLimit)
	if err != nil {
		return nil, "", err
	}
	fields, ok := protectedFields(data)
	if !ok || fields["body"] == nil {
		return nil, "", usage("draft input must be one JSON object with a body string and no repeated fields")
	}
	for k, value := range fields {
		switch k {
		case "provider", "address", "tenant_id", "subject", "body", "to", "cc", "bcc", "reply_to", "mailbox":
			if !bytes.Equal(bytes.TrimSpace(value), []byte("null")) {
				continue
			}
		}
		return nil, "", usage("unsupported draft input field or null value; see agent mail draft --help")
	}
	fields["key"], _ = json.Marshal(key)
	data, _ = json.Marshal(fields)
	if len(data) > integrations.MailDraftInputLimit {
		return nil, "", usage("draft input is too large")
	}
	return data, key, nil
}

func draftReplyError(code string) error {
	switch code {
	case "invalid_request":
		return usage("invalid draft input; see agent mail draft --help for the new-message and reply fields")
	case "draft_key_conflict":
		return &cliError{code: code, message: "that key was already used with different content; nothing was changed. Use the original content for a retry or a fresh key for a deliberately new draft", exit: 1}
	case "draft_no_longer_found":
		return &cliError{code: code, message: "the saved message is no longer identifiable in Drafts; it may have been sent, edited or deleted. Nothing was recreated", exit: 1}
	case "draft_outcome_unknown":
		return &cliError{code: code, message: "could not confirm the draft. Retry only with the same key and content to look for it. If still unsure, check Drafts before using a new key: a new key makes a new draft", exit: 1}
	case "draft_busy", "draft_not_written":
		return system(code, "this call did not write a draft; try again with the same key and content")
	case "draft_unavailable":
		return &cliError{code: code, message: "drafting is unavailable for that connection; check Settings → Data for agents, use the matching tenant_id if needed, and confirm the account allows drafts", exit: 1}
	}
	return nil
}
