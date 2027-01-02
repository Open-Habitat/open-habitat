//go:build linux

package integrations

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"io"
	"mime"
	"net/mail"
	"strings"
	"time"
)

const draftMessageLimit = 8 << 20
const draftCandidateLimit = 64

func (h *himalaya) saveDraft(ctx context.Context, env Env, d mailDraft) (savedDraft, error) {
	if env.paused(IMAP) {
		return savedDraft{}, draftUnavailable
	}
	a, err := h.read(env, d.Address)
	if err != nil || !validPasswordAccount(a) || !draftHeader(a.DisplayName, 256) {
		return savedDraft{}, draftUnavailable
	}
	tool, ok := env.Tool("himalaya")
	if !ok {
		return savedDraft{}, draftUnavailable
	}
	run := func(input io.Reader, limit int, args ...string) ([]byte, error) {
		base := []string{"--config", procPath(env.Home, splitPath(himalayaDir)...) + "/" + d.Address + ".toml", "--account", d.Address, "--backend", "imap", "--log-level", "off"}
		return env.runBounded(ctx, Command{Path: tool, Args: append(base, args...)}, input, limit)
	}
	return withDraftReceipt(ctx, env.Home, himalayaDir, d.Address, d, func(mark string, repeat bool, receipt draftReceipt) (savedDraft, error) {
		notReady := draftNotReady
		if repeat {
			notReady = draftUnknown
		}
		out, err := run(nil, 128<<10, "imap", "list", "--all", "--json")
		folder := imapDraftFolder(out, a.Mailboxes["drafts"])
		if err != nil || folder == "" {
			return savedDraft{}, notReady
		}
		_, domain, _ := strings.Cut(d.Address, "@")
		messageID := "<habitat-draft." + mark + "@" + domain + ">"
		saved := savedDraft{Mailbox: folder, MessageID: messageID}
		if repeat {
			read := func(uid string) (bool, bool) {
				raw, err := run(nil, draftMessageLimit, "message", "read", "--mailbox="+folder, "--raw", uid)
				if err != nil {
					return false, false
				}
				msg, parseErr := mail.ReadMessage(bytes.NewReader(raw))
				if parseErr != nil {
					return false, false
				}
				return msg.Header.Get("Message-ID") == messageID, true
			}
			// A known UID is read directly, but the header is the proof: a
			// recycled UID or a changed UIDVALIDITY must not reuse another draft.
			if receipt.uid != "" {
				if match, ok := read(receipt.uid); ok && match {
					saved.ID, saved.receiptUID = receipt.uid, receipt.uid
					return saved, nil
				}
			}
			search := func() ([]string, bool) {
				out, err := run(nil, 8192, "imap", "search", "--mailbox="+folder, "--draft", "--undeleted", "--json")
				var hits struct {
					UID bool `json:"uid_mode"`
					IDs []struct {
						ID uint32 `json:"id"`
					} `json:"ids"`
				}
				if err != nil || json.Unmarshal(out, &hits) != nil || !hits.UID || hits.IDs == nil || len(hits.IDs) > draftCandidateLimit {
					return nil, false
				}
				ids := make([]string, 0, len(hits.IDs))
				for _, h := range hits.IDs {
					if h.ID == 0 {
						return nil, false
					}
					ids = append(ids, fmt.Sprint(h.ID))
				}
				return ids, true
			}
			// Without a known UID, search by a criterion servers index (the
			// draft flag), then check the exact header. A copied quote
			// containing this ID is not a matching draft.
			ids, ok := search()
			if !ok {
				return savedDraft{}, draftUnknown
			}
			uncertain := false
			for _, uid := range ids {
				match, ok := read(uid)
				if !ok {
					uncertain = true
					continue
				}
				if match {
					if saved.ID != "" {
						return savedDraft{}, draftUnknown
					}
					saved.ID, saved.receiptUID = uid, uid
				}
			}
			if saved.ID != "" {
				return saved, nil
			}
			if uncertain {
				return savedDraft{}, draftUnknown
			}
			return savedDraft{}, draftGone
		}

		args := []string{"message", "compose", "--subject=" + d.Subject}
		if d.ReplyTo != "" {
			source := d.Mailbox
			if source == "" {
				source = "INBOX"
			}
			raw, err := run(nil, draftMessageLimit, "message", "read", "--raw", "--mailbox="+source, d.ReplyTo)
			msg, parseErr := mail.ReadMessage(bytes.NewReader(raw))
			if err != nil || parseErr != nil {
				return savedDraft{}, draftNotReady
			}
			args = []string{"message", "reply", "--mailbox=" + source, "--quote-headline=" + draftQuoteHeadline(msg.Header), d.ReplyTo}
		}
		for _, recipients := range []struct {
			flag      string
			addresses []string
		}{{"to", d.To}, {"cc", d.Cc}, {"bcc", d.Bcc}} {
			if len(recipients.addresses) > 0 {
				args = append(args, "--"+recipients.flag+"="+strings.Join(recipients.addresses, ","))
			}
		}
		raw, err := run(strings.NewReader(d.Body), draftMessageLimit, args...)
		if err != nil {
			return savedDraft{}, draftNotReady
		}
		raw = setDraftMessageID(raw, messageID)
		if raw == nil || ctx.Err() != nil || env.paused(IMAP) {
			return savedDraft{}, draftNotReady
		}
		// No separate flag STORE: the draft flag and content arrive in the
		// same APPEND, and a lost APPEND answer is never followed by another.
		out, err = run(bytes.NewReader(raw), 8192, "message", "add", "--mailbox="+folder, "--flag", "draft", "seen", "--json")
		var added struct {
			ID   string `json:"id"`
			Sent *bool  `json:"sent"`
		}
		if err != nil || json.Unmarshal(out, &added) != nil || added.Sent == nil || *added.Sent || (added.ID != "" && !draftIMAPID.MatchString(added.ID)) {
			return savedDraft{}, draftUnknown
		}
		saved.ID = added.ID // UIDPLUS is optional; the Message-ID still identifies this draft.
		if added.ID != "" {
			saved.receiptUID = added.ID
		}
		return saved, nil
	})
}

func imapDraftFolder(data []byte, alias string) string {
	var folders struct {
		Mailboxes []struct {
			Name       string
			Attributes []string
		}
	}
	if json.Unmarshal(data, &folders) != nil {
		return ""
	}
	var role, byName string
	roles := 0
	for _, m := range folders.Mailboxes {
		if m.Name == "" || !draftHeader(m.Name, 512) {
			continue
		}
		noSelect, drafts := false, false
		for _, attr := range m.Attributes {
			noSelect = noSelect || strings.EqualFold(attr, `\Noselect`)
			drafts = drafts || strings.EqualFold(attr, `\Drafts`)
		}
		if noSelect {
			continue
		}
		if alias != "" && m.Name == alias {
			return alias
		}
		if drafts {
			role, roles = m.Name, roles+1
		}
		if m.Name == "Drafts" {
			byName = m.Name
		}
	}
	if alias != "" || roles > 1 {
		return ""
	}
	if roles == 1 {
		return role
	}
	return byName
}

func draftQuoteHeadline(header mail.Header) string {
	from := "the original sender"
	if a, err := (&mail.AddressParser{WordDecoder: &mime.WordDecoder{}}).Parse(header.Get("From")); err == nil {
		if a.Name != "" && draftHeader(a.Name, 256) {
			from = a.Name
		} else if draftHeader(a.Address, 254) {
			from = a.Address
		}
	}
	if t, err := header.Date(); err == nil {
		return "On " + t.Format(time.RFC1123Z) + ", " + from + " wrote:"
	}
	return from + " wrote:"
}

func setDraftMessageID(raw []byte, id string) []byte {
	separator := []byte("\r\n\r\n")
	lineBreak := "\r\n"
	head, body, ok := bytes.Cut(raw, separator)
	if !ok {
		separator, lineBreak = []byte("\n\n"), "\n"
		head, body, ok = bytes.Cut(raw, separator)
	}
	if !ok {
		return nil
	}
	var out bytes.Buffer
	out.WriteString("Message-ID: " + id)
	drop := false
	for _, line := range strings.Split(string(head), lineBreak) {
		if !strings.HasPrefix(line, " ") && !strings.HasPrefix(line, "\t") {
			name, _, _ := strings.Cut(line, ":")
			drop = strings.EqualFold(name, "Message-ID")
		}
		if !drop {
			out.WriteString(lineBreak)
			out.WriteString(line)
		}
	}
	out.Write(separator)
	out.Write(body)
	return out.Bytes()
}
