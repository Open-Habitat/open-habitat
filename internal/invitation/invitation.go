// Package invitation defines shared limits and input grammar for sign-in invites.
package invitation

import (
	"encoding/hex"
	"strings"
	"time"
	"unicode"
	"unicode/utf8"
)

const Lifetime = 72 * time.Hour

const (
	Mint   = "invite_mint"
	List   = "invite_list"
	Revoke = "invite_revoke"
)

type Request struct {
	ID            string `json:"id,omitempty"`
	Note          string `json:"note,omitempty"`
	Administrator bool   `json:"administrator"`
}

type Row struct {
	ID            string `json:"id"`
	Note          string `json:"note,omitempty"`
	Administrator bool   `json:"administrator"`
	Actor         string `json:"actor"`
	Expires       string `json:"expires"`
	State         string `json:"state"`
}

type Reply struct {
	Rows    []Row  `json:"rows"`
	Enabled bool   `json:"enabled"`
	Secret  string `json:"secret,omitempty"`
}

func ValidID(s string) bool {
	b, err := hex.DecodeString(s)
	return err == nil && len(b) == 16 && hex.EncodeToString(b) == s
}

func ValidNote(s string) bool {
	return len(s) <= 120 && utf8.ValidString(s) && strings.TrimSpace(s) == s && strings.IndexFunc(s, func(r rune) bool { return !unicode.IsPrint(r) }) < 0
}
