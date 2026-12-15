package msmcp

import (
	"encoding/json"
	"regexp"
	"strings"
	"unicode"
)

var sharedMailboxID = regexp.MustCompile(`(?i)^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$`)

// Require the named mailbox even on a direct MCP call. Accept canonical path
// argument names only: the native tool also recognizes dashed aliases, which
// must not supply a second value for a segment the relay has already checked.
func validSharedMailTarget(tool string, raw json.RawMessage) bool {
	var args map[string]json.RawMessage
	if json.Unmarshal(raw, &args) != nil {
		return false
	}
	for name := range args {
		switch strings.ToLower(strings.ReplaceAll(name, "-", "")) {
		case "userid", "mailfolderid", "messageid":
			if name != "userId" && name != "mailFolderId" && name != "messageId" {
				return false
			}
			if sharedMailSegment(args[name]) == "" {
				return false
			}
		}
	}
	mailbox := sharedMailSegment(args["userId"])
	local, domain, at := strings.Cut(mailbox, "@")
	if !sharedMailboxID.MatchString(mailbox) && (!at || local == "" || domain == "" || strings.Contains(domain, "@")) {
		return false
	}
	switch tool {
	case "list-shared-mailbox-child-folders", "list-shared-mailbox-folder-messages":
		return sharedMailSegment(args["mailFolderId"]) != ""
	case "get-shared-mailbox-message":
		return sharedMailSegment(args["messageId"]) != ""
	}
	return true
}

func sharedMailSegment(raw json.RawMessage) string {
	var value string
	if json.Unmarshal(raw, &value) != nil || value == "." || value == ".." ||
		strings.ContainsAny(value, `/\%?#`) || strings.ContainsFunc(value, func(r rune) bool {
		return unicode.IsSpace(r) || unicode.IsControl(r)
	}) {
		return ""
	}
	return value
}
