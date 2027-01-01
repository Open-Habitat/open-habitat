//go:build linux

package daemon

import (
	"bytes"
	"encoding/json"
	"io"
	"strings"
	"unicode"
	"unicode/utf8"
)

// The permission question: a tool_call hook asks the person before a call
// runs, through the companion's API (process-extension.mjs askPermission).
// Pi carries it as one extension UI confirm whose title is this prefix and
// the question's JSON. The daemon turns exactly that into the typed browser
// question (event.schema.json $defs/question, question_kind "permission") and
// answers it as a confirmation; the browser never reads meaning out of text.
//
// Whoever can make this Pi emit a confirm can make it look like a permission
// question, which is any extension the person loaded. That grants nothing:
// the answer goes back only to the confirm that asked, as a generic confirm's
// does, and the hook that guards a call decides on that answer alone.
const permissionPrefix = "oh-permission:"

type permissionAccount struct {
	Provider string `json:"provider"`
	Address  string `json:"address"`
}

type permissionCall struct {
	Area      string  `json:"area"`
	Tool      string  `json:"tool"`
	Arguments *string `json:"arguments"` // required, may be empty
}

type permissionPreview struct {
	Text     *string  `json:"text"`
	Warnings []string `json:"warnings"`
}

func (p *permissionPreview) valid() bool {
	if p.Text == nil || !permissionMultiline(*p.Text, 4000) || p.Warnings == nil {
		return false
	}
	seen := make(map[string]bool)
	for _, w := range p.Warnings {
		switch w {
		case "format", "mentions", "attachments", "omitted", "original", "draft", "shorter", "characters", "summary":
		default:
			return false
		}
		if seen[w] {
			return false
		}
		seen[w] = true
	}
	return true
}

type permissionView struct {
	teamsTicket string             // private to Pi and this controller
	Action      string             `json:"action"`
	Consequence string             `json:"consequence"`
	Account     *permissionAccount `json:"account,omitempty"`
	Preview     *permissionPreview `json:"preview,omitempty"`
	Call        permissionCall     `json:"call"`
}

// permissionRequest reports whether a native UI request is a permission
// question and, when it is well formed, its checked parts. A malformed one is
// still a permission question: it is cancelled, never shown as a generic
// confirm, so the hook that asked blocks its call.
func permissionRequest(method, title string) (bool, *permissionView) {
	if method != "confirm" || !strings.HasPrefix(title, permissionPrefix) {
		return false, nil
	}
	raw := strings.TrimPrefix(title, permissionPrefix)
	// Room for the bounded preview, summaries and JSON-escaped arguments.
	if len(raw) > 36<<10 || !utf8.ValidString(raw) {
		return true, nil
	}
	decoder := json.NewDecoder(bytes.NewReader([]byte(raw)))
	decoder.DisallowUnknownFields()
	var wire struct {
		permissionView
		TeamsTicket string `json:"teams_ticket,omitempty"`
	}
	var rest json.RawMessage
	if decoder.Decode(&wire) != nil || decoder.Decode(&rest) != io.EOF || wire.Call.Arguments == nil {
		return true, nil
	}
	view := wire.permissionView
	view.teamsTicket = wire.TeamsTicket
	ok := permissionLine(view.Action, 300) && permissionLine(view.Consequence, 600) &&
		permissionLine(view.Call.Area, 80) && permissionLine(view.Call.Tool, 120) &&
		permissionMultiline(*view.Call.Arguments, 2000) && (view.Preview == nil || view.Preview.valid())
	if view.Account != nil {
		ok = ok && permissionLine(view.Account.Provider, 60) && permissionLine(view.Account.Address, 320)
	}
	if view.teamsTicket != "" {
		ok = ok && len(view.teamsTicket) == 48 && strings.Trim(view.teamsTicket, "0123456789abcdef") == "" && view.Preview != nil
	}
	if !ok {
		return true, nil
	}
	return true, &view
}

// One line of plain text, bounded in code points as the schema counts them.
func permissionLine(s string, max int) bool {
	n := utf8.RuneCountInString(s)
	if n < 1 || n > max || strings.TrimSpace(s) == "" {
		return false
	}
	for _, r := range s {
		if unicode.IsControl(r) || r == ' ' || r == ' ' {
			return false
		}
	}
	return true
}

// Arguments and preview text are never interpreted; tabs and line breaks
// may stay, other control characters may not.
func permissionMultiline(s string, max int) bool {
	if utf8.RuneCountInString(s) > max {
		return false
	}
	for _, r := range s {
		if (unicode.IsControl(r) && r != '\n' && r != '\t') || r == ' ' || r == ' ' {
			return false
		}
	}
	return true
}

func (v *permissionView) wire() map[string]any {
	out := map[string]any{
		"action":      v.Action,
		"consequence": v.Consequence,
		"call":        map[string]any{"area": v.Call.Area, "tool": v.Call.Tool, "arguments": *v.Call.Arguments},
	}
	if v.Account != nil {
		out["account"] = map[string]any{"provider": v.Account.Provider, "address": v.Account.Address}
	}
	if v.Preview != nil {
		out["preview"] = v.Preview
	}
	return out
}
