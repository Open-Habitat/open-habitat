//go:build linux

package integrations

import (
	"context"
	"crypto/sha256"
	"encoding/json"
	"errors"
	"fmt"
	"net/http"
	"os"
	"regexp"
	"strings"
	"time"
	"unicode"
	"unicode/utf8"

	"golang.org/x/sys/unix"
)

const AgentMailDraftPath = "/agent/v1/integrations/mail-draft"
const MailDraftInputLimit = 64 << 10

var draftKeyPattern = regexp.MustCompile(`^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$`)
var draftMicrosoftID = regexp.MustCompile(`^[A-Za-z0-9_-][A-Za-z0-9_+=-]*$`)

func validDraftMicrosoftID(s string) bool { return len(s) <= 1024 && draftMicrosoftID.MatchString(s) }

var draftIMAPID = regexp.MustCompile(`^[1-9][0-9]{0,9}$`)

type mailDraft struct {
	Provider Provider `json:"provider"`
	Address  string   `json:"address"`
	Tenant   string   `json:"tenant_id,omitempty"`
	Key      string   `json:"key"`
	Subject  string   `json:"subject,omitempty"`
	Body     string   `json:"body"`
	To       []string `json:"to,omitempty"`
	Cc       []string `json:"cc,omitempty"`
	Bcc      []string `json:"bcc,omitempty"`
	ReplyTo  string   `json:"reply_to,omitempty"`
	Mailbox  string   `json:"mailbox,omitempty"` // source mailbox for IMAP replies only
}

func draftHeader(s string, max int) bool {
	return len(s) <= max && utf8.ValidString(s) && !strings.ContainsFunc(s, unicode.IsControl)
}

func (d mailDraft) valid() bool {
	if !ValidAddress(d.Address) || !draftKeyPattern.MatchString(d.Key) || !utf8.ValidString(d.Body) || len(d.Body) > 48<<10 || strings.ContainsRune(d.Body, 0) || !draftHeader(d.Subject, 700) {
		return false
	}
	switch d.Provider {
	case IMAP:
		if d.Tenant != "" || (d.ReplyTo != "" && !draftIMAPID.MatchString(d.ReplyTo)) || !draftHeader(d.Mailbox, 512) || strings.TrimSpace(d.Mailbox) != d.Mailbox {
			return false
		}
	case Microsoft:
		if (d.Tenant != "" && !microsoftPinLocalID.MatchString(d.Tenant)) || d.Mailbox != "" || (d.ReplyTo != "" && !validDraftMicrosoftID(d.ReplyTo)) {
			return false
		}
	default:
		return false
	}
	if d.ReplyTo != "" {
		return d.Subject == "" && len(d.To)+len(d.Cc)+len(d.Bcc) == 0
	}
	if d.Mailbox != "" || len(d.To) == 0 || len(d.To)+len(d.Cc)+len(d.Bcc) > 40 {
		return false
	}
	for _, list := range [][]string{d.To, d.Cc, d.Bcc} {
		for _, address := range list {
			if !ValidAddress(strings.ToLower(address)) {
				return false
			}
		}
	}
	return true
}

type savedDraft struct {
	ID        string `json:"id,omitempty"`
	Mailbox   string `json:"mailbox"`
	MessageID string `json:"message_id,omitempty"`
	Reused    bool   `json:"reused"`
}

type draftFailure string

func (e draftFailure) Error() string { return string(e) }

const (
	draftUnavailable draftFailure = "draft_unavailable"
	draftConflict    draftFailure = "draft_key_conflict"
	draftUnknown     draftFailure = "draft_outcome_unknown"
	draftGone        draftFailure = "draft_no_longer_found"
	draftNotReady    draftFailure = "draft_not_written"
)

func (c *Catalog) mailDraft(w http.ResponseWriter, r *http.Request) {
	var input mailDraft
	if r.Method != http.MethodPost || decode(r, &input, MailDraftInputLimit) != nil || !input.valid() {
		fail(w, 400, "invalid_request")
		return
	}
	// Connection removal, renewal and receipt selection must not interleave.
	// Do not queue behind a long native operation.
	if !c.write.TryLock() {
		fail(w, 503, "draft_busy")
		return
	}
	defer c.write.Unlock()
	if c.stopping {
		fail(w, 503, "draft_busy")
		return
	}
	ctx, cancel := context.WithTimeout(r.Context(), 30*time.Second)
	defer cancel()
	_ = http.NewResponseController(w).SetWriteDeadline(time.Now().Add(35 * time.Second))
	var saved savedDraft
	var err error = draftUnavailable
	switch e := c.entry(input.Provider).(type) {
	case *himalaya:
		saved, err = e.saveDraft(ctx, c.env, input)
	case *microsoft:
		saved, err = e.saveDraft(ctx, c.env, input)
	}
	if err != nil {
		var f draftFailure
		if !errors.As(err, &f) {
			f = draftUnavailable
		}
		fail(w, 409, string(f))
		return
	}
	reply(w, struct {
		Version int `json:"schema_version"`
		savedDraft
	}{1, saved})
}

// Only the digests and one status byte live here. The mailbox is the only
// store of the draft and its identifier. Keep receipts for the connection's
// life: absence from Drafts cannot tell a first call from a permanent delete.
func withDraftReceipt(ctx context.Context, home, base, account string, d mailDraft,
	perform func(mark string, repeat bool) (savedDraft, error)) (savedDraft, error) {
	parent, err := openHomeDir(home, false, splitPath(base)...)
	if err != nil {
		return savedDraft{}, draftUnavailable
	}
	defer unix.Close(parent)
	name := draftReceiptDir(account)
	if err := unix.Mkdirat(parent, name, 0o700); err != nil && !errors.Is(err, unix.EEXIST) {
		return savedDraft{}, draftUnavailable
	}
	// Sync the parent even if a previous attempt created the directory but
	// did not get as far as syncing it before it died.
	if unix.Fsync(parent) != nil {
		return savedDraft{}, draftUnavailable
	}
	dir, err := openHomeDir(home, false, splitPath(base+"/"+name)...)
	if err != nil {
		return savedDraft{}, draftUnavailable
	}
	defer unix.Close(dir)
	if unix.Flock(dir, unix.LOCK_EX|unix.LOCK_NB) != nil {
		return savedDraft{}, draftNotReady
	}

	mark := draftDigest(string(d.Provider) + "\x00" + account + "\x00" + d.Key)
	d.Address, d.Tenant, d.Key = "", "", "" // scoped by the connection, not its spelling in a caller's request
	if d.Provider == IMAP && d.ReplyTo != "" && d.Mailbox == "" {
		d.Mailbox = "INBOX"
	}
	body, _ := json.Marshal(d)
	digest := draftDigest(string(body))
	pending, complete := []byte("?"+digest), []byte("+"+digest)
	found, err := readFileAt(dir, mark, 65)
	repeat := err == nil
	switch {
	case repeat:
		if len(found) != 65 || (found[0] != '?' && found[0] != '+') {
			return savedDraft{}, draftUnavailable
		}
		if string(found[1:]) != digest {
			return savedDraft{}, draftConflict
		}
	case !errors.Is(err, unix.ENOENT):
		return savedDraft{}, draftUnavailable
	case ctx.Err() != nil:
		return savedDraft{}, draftNotReady
	default:
		// Write intent *before* remote mutation. If the process dies after
		// this point, a later call may look but must never send another write.
		if writeFileAt(dir, mark, pending, 0o600) != nil {
			return savedDraft{}, draftUnavailable
		}
	}

	saved, err := perform(mark, repeat)
	switch {
	case err == nil:
		_ = writeFileAt(dir, mark, complete, 0o600)
		saved.Reused = repeat
	case err == draftNotReady && repeat:
		err = draftUnknown
	case err == draftNotReady:
		// Only providers that can prove the write never started may clear it.
		if unix.Unlinkat(dir, mark, 0) == nil {
			_ = unix.Fsync(dir)
		}
	case err == draftGone && (!repeat || found[0] != '+'):
		err = draftUnknown
	}
	return saved, err
}

func draftDigest(value string) string       { return fmt.Sprintf("%x", sha256.Sum256([]byte(value))) }
func draftReceiptDir(account string) string { return ".drafts-" + draftDigest(account) }

func removeDraftReceipts(home, base, account string) error {
	path := base + "/" + draftReceiptDir(account)
	dir, err := openHomeDir(home, false, splitPath(path)...)
	if errors.Is(err, os.ErrNotExist) {
		return nil
	}
	if err != nil {
		return err
	}
	unix.Close(dir)
	return os.RemoveAll(procPath(home, splitPath(path)...))
}

const draftKeySkill = "Make and keep a fresh UUID before saving each intended draft; after a missing reply, reuse exactly the same UUID and content. A retry only looks for the saved draft; it won't overwrite edits or bring back a sent or deleted draft. If the outcome is unknown, look in Drafts before deciding whether to make a new draft with a new key. Keys stay reserved until the connection is removed."
