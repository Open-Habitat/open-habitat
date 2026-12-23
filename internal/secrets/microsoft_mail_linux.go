//go:build linux

package secrets

import (
	"context"
	"net/http/httptrace"
	"net/mail"
	"strings"
	"time"
	"unicode"
	"unicode/utf8"
)

// Mail read, and drafts the agent made (ADR 0049). A draft stays in the
// person's Drafts until the person sends it: no operation here can.

const (
	maxMicrosoftMailText   = 100_000 // bytes of one message's text passed on
	maxMicrosoftRecipients = 50
	maxMicrosoftDraftText  = 100_000
	// How old a look at a draft may be when the change to it goes out.
	microsoftDraftFresh = 2 * time.Second
	// How long a change that got no answer may still be on its way.
	microsoftDraftUnsettled = 2 * time.Minute
)

type microsoftPerson struct {
	Name    string `json:"name,omitempty"`
	Address string `json:"address"`
}

type microsoftMailRowReply struct {
	Reference   string           `json:"reference"`
	Subject     string           `json:"subject"`
	From        *microsoftPerson `json:"from,omitempty"`
	Received    string           `json:"received,omitempty"`
	Draft       bool             `json:"draft,omitempty"`
	Attachments bool             `json:"has_attachments,omitempty"`
	Preview     string           `json:"preview,omitempty"`
	target      microsoftTarget
}

type microsoftMail struct {
	Subject     string            `json:"subject"`
	From        *microsoftPerson  `json:"from,omitempty"`
	To          []microsoftPerson `json:"to"`
	Cc          []microsoftPerson `json:"cc,omitempty"`
	Received    string            `json:"received,omitempty"`
	Draft       bool              `json:"draft,omitempty"`
	Attachments bool              `json:"has_attachments,omitempty"`
	Text        string            `json:"text"`
	// Truncated says the text or the recipients were cut or left out.
	Truncated bool `json:"truncated,omitempty"`
	// Reference is the message as read: a draft can be changed only from it.
	Reference string `json:"reference"`
	target    microsoftTarget
}

type microsoftMailAttachment struct {
	Name string `json:"name"`
	// Kind is file, item (an attached message or event) or cloud (a link to
	// a file kept elsewhere). Only a file has a reference: the others are
	// another service's, and its own switch decides about it.
	Kind      string `json:"kind"`
	Size      int64  `json:"size,omitempty"`
	Reference string `json:"reference,omitempty"`
	target    microsoftTarget
}

// microsoftWireAddress is Graph's shape for one person.
type microsoftWireAddress struct {
	EmailAddress struct {
		Name    string `json:"name"`
		Address string `json:"address"`
	} `json:"emailAddress"`
}

func (w *microsoftWireAddress) person() *microsoftPerson {
	if w == nil || w.EmailAddress.Address == "" {
		return nil
	}
	return &microsoftPerson{Name: microsoftLine(w.EmailAddress.Name, 256), Address: microsoftLine(w.EmailAddress.Address, 320)}
}

func microsoftPeople(in []microsoftWireAddress) (out []microsoftPerson, cut bool) {
	out = []microsoftPerson{}
	for i := range in {
		p := in[i].person()
		if p == nil || len(out) >= maxMicrosoftRecipients {
			cut = true
			continue
		}
		out = append(out, *p)
	}
	return out, cut
}

// microsoftLine is one line of provider text: what would break the line or
// reorder it is dropped, and the rest is bounded on a character.
func microsoftLine(s string, max int) string {
	return microsoftBounded(strings.Map(func(r rune) rune {
		switch {
		case r == '\t' || r == '\n' || r == '\r':
			return ' '
		case r == utf8.RuneError || unicode.In(r, unicode.Cc, unicode.Zl, unicode.Zp, unicode.Bidi_Control):
			return -1
		}
		return r
	}, s), max)
}

// microsoftFileName is a sender's name for a file, as a name and not a path.
func microsoftFileName(s string) string {
	s = strings.NewReplacer("/", "_", "\\", "_").Replace(microsoftLine(s, 1024))
	if !microsoftEntryName(s) {
		return "attachment"
	}
	return s
}

func microsoftBounded(s string, max int) string {
	if len(s) <= max {
		return s
	}
	s = s[:max]
	for {
		r, size := utf8.DecodeLastRuneInString(s)
		if r != utf8.RuneError || size != 1 {
			return s
		}
		s = s[:len(s)-1] // the first bytes of a character that was cut
	}
}

// microsoftBody is a message's text, with its lines.
func microsoftBody(s string) string {
	return strings.Map(func(r rune) rune {
		if r != '\n' && r != '\t' && (r == utf8.RuneError || unicode.In(r, unicode.Cc, unicode.Bidi_Control)) {
			return -1
		}
		return r
	}, s)
}

func (g microsoftGraph) listMail(ctx context.Context, a microsoftAuthority, token microsoftToken, search string) (rows []microsoftMailRowReply, more, omitted bool, err error) {
	op := microsoftRecentMail
	if search != "" {
		op = microsoftSearchMail
	}
	var wire struct {
		Value *[]struct {
			ID          string                `json:"id"`
			Subject     string                `json:"subject"`
			From        *microsoftWireAddress `json:"from"`
			Received    string                `json:"receivedDateTime"`
			Draft       bool                  `json:"isDraft"`
			Attachments bool                  `json:"hasAttachments"`
			Preview     string                `json:"bodyPreview"`
		} `json:"value"`
		Next string `json:"@odata.nextLink"`
	}
	if err := g.do(ctx, a, token, op, microsoftTarget{}, search, nil, &wire); err != nil {
		return nil, false, false, err
	}
	if wire.Value == nil || len(*wire.Value) > microsoftMailPageSize {
		return nil, false, false, errMicrosoftGraph
	}
	rows = []microsoftMailRowReply{}
	for _, m := range *wire.Value {
		t := microsoftTarget{kind: microsoftMessage, id: m.ID}
		if !t.valid() {
			omitted = true
			continue
		}
		rows = append(rows, microsoftMailRowReply{Subject: microsoftLine(m.Subject, 998), From: m.From.person(), Received: microsoftTime(m.Received), Draft: m.Draft,
			Attachments: m.Attachments, Preview: microsoftLine(m.Preview, 1024), target: t})
	}
	return rows, wire.Next != "", omitted, nil
}

func (g microsoftGraph) readMail(ctx context.Context, a microsoftAuthority, token microsoftToken, message microsoftTarget) (microsoftMail, error) {
	var wire struct {
		Subject     string                 `json:"subject"`
		From        *microsoftWireAddress  `json:"from"`
		To          []microsoftWireAddress `json:"toRecipients"`
		Cc          []microsoftWireAddress `json:"ccRecipients"`
		Received    string                 `json:"receivedDateTime"`
		Draft       bool                   `json:"isDraft"`
		Attachments bool                   `json:"hasAttachments"`
		ChangeKey   string                 `json:"changeKey"`
		Body        struct {
			Type    string `json:"contentType"`
			Content string `json:"content"`
		} `json:"body"`
	}
	if err := g.do(ctx, a, token, microsoftReadMail, message, "", nil, &wire); err != nil {
		return microsoftMail{}, err
	}
	out := microsoftMail{Subject: microsoftLine(wire.Subject, 998), From: wire.From.person(), Received: microsoftTime(wire.Received), Draft: wire.Draft, Attachments: wire.Attachments}
	var cutTo, cutCc bool
	out.To, cutTo = microsoftPeople(wire.To)
	out.Cc, cutCc = microsoftPeople(wire.Cc)
	// Text was asked for. HTML would carry a sender's links and pictures.
	if strings.EqualFold(wire.Body.Type, "text") {
		text := microsoftBody(wire.Body.Content)
		out.Text = microsoftBounded(text, maxMicrosoftMailText)
		out.Truncated = len(out.Text) < len(text)
	} else {
		out.Truncated = wire.Body.Content != ""
	}
	out.Truncated = out.Truncated || cutTo || cutCc
	out.target = microsoftTarget{kind: microsoftMessage, id: message.id, version: wire.ChangeKey}
	return out, nil
}

func (g microsoftGraph) listAttachments(ctx context.Context, a microsoftAuthority, token microsoftToken, message microsoftTarget) (rows []microsoftMailAttachment, more bool, err error) {
	var wire struct {
		Value *[]struct {
			Type string `json:"@odata.type"`
			ID   string `json:"id"`
			Name string `json:"name"`
			Size int64  `json:"size"`
		} `json:"value"`
		Next string `json:"@odata.nextLink"`
	}
	if err := g.do(ctx, a, token, microsoftListAttachments, message, "", nil, &wire); err != nil {
		return nil, false, err
	}
	if wire.Value == nil || len(*wire.Value) > microsoftMailPageSize {
		return nil, false, errMicrosoftGraph
	}
	rows = []microsoftMailAttachment{}
	for _, x := range *wire.Value {
		row := microsoftMailAttachment{Name: microsoftFileName(x.Name), Size: max(x.Size, 0)}
		switch strings.TrimPrefix(x.Type, "#") {
		case "microsoft.graph.fileAttachment":
			row.Kind = "file"
			if t := (microsoftTarget{kind: microsoftAttachment, within: message.id, id: x.ID}); t.valid() {
				row.target = t
			}
		case "microsoft.graph.referenceAttachment":
			row.Kind = "cloud"
		default:
			row.Kind = "item"
		}
		rows = append(rows, row)
	}
	return rows, wire.Next != "", nil
}

// MicrosoftDraft is a draft as the agent writes it. There is no blind copy:
// the person who sends the draft should see everyone it goes to at a glance.
type MicrosoftDraft struct {
	Subject *string   `json:"subject,omitempty"`
	Text    *string   `json:"text,omitempty"`
	To      *[]string `json:"to,omitempty"`
	Cc      *[]string `json:"cc,omitempty"`
}

// fields is the Graph body for the parts given, or false.
func (d MicrosoftDraft) fields() (map[string]any, bool) {
	out := map[string]any{}
	if d.Subject != nil {
		if len(*d.Subject) > 998 || !utf8.ValidString(*d.Subject) || microsoftLine(*d.Subject, 998) != *d.Subject {
			return nil, false
		}
		out["subject"] = *d.Subject
	}
	if d.Text != nil {
		if len(*d.Text) > maxMicrosoftDraftText || !utf8.ValidString(*d.Text) || strings.ContainsRune(*d.Text, 0) {
			return nil, false
		}
		out["body"] = map[string]string{"contentType": "text", "content": *d.Text}
	}
	for name, list := range map[string]*[]string{"toRecipients": d.To, "ccRecipients": d.Cc} {
		if list == nil {
			continue
		}
		people := []any{}
		for _, address := range *list {
			at, err := mail.ParseAddress(address)
			if err != nil || at.Address != address || len(address) > 320 || !microsoftText(address) || len(people) >= maxMicrosoftRecipients {
				return nil, false
			}
			people = append(people, map[string]any{"emailAddress": map[string]string{"address": address}})
		}
		out[name] = people
	}
	return out, len(out) > 0
}

type microsoftWireDraft struct {
	ID        string `json:"id"`
	Draft     bool   `json:"isDraft"`
	ChangeKey string `json:"changeKey"`
	Marks     []struct {
		ID    string `json:"id"`
		Value string `json:"value"`
	} `json:"singleValueExtendedProperties"`
}

func (g microsoftGraph) createDraft(ctx context.Context, a microsoftAuthority, token microsoftToken, d MicrosoftDraft) (microsoftTarget, error) {
	body, ok := d.fields()
	if !ok {
		return microsoftTarget{}, errMicrosoftReadRefused
	}
	body["singleValueExtendedProperties"] = []any{map[string]string{"id": microsoftDraftMark, "value": "1"}}
	var wire microsoftWireDraft
	if err := g.do(ctx, a, token, microsoftCreateDraft, microsoftTarget{}, "", body, &wire); err != nil {
		return microsoftTarget{}, err
	}
	t := microsoftTarget{kind: microsoftMessage, id: wire.ID, version: wire.ChangeKey}
	if !wire.Draft || wire.ChangeKey == "" || !t.valid() {
		return microsoftTarget{}, errMicrosoftOutcome
	}
	return t, nil
}

// editDraft changes a draft only if it is still unsent, was made here, and
// is as the agent last saw it. Graph documents no conditional update for
// messages, so the check is a read just before the write, in the same call.
func (g microsoftGraph) editDraft(ctx context.Context, a microsoftAuthority, token microsoftToken, draft microsoftTarget, d MicrosoftDraft) (microsoftTarget, error) {
	body, ok := d.fields()
	if !ok {
		return microsoftTarget{}, errMicrosoftReadRefused
	}
	var now microsoftWireDraft
	if err := g.do(ctx, a, token, microsoftDraftFacts, draft, "", nil, &now); err != nil {
		return microsoftTarget{}, err
	}
	ours := false
	for _, m := range now.Marks {
		ours = ours || strings.EqualFold(m.ID, microsoftDraftMark) && m.Value == "1"
	}
	switch {
	case !now.Draft || !ours:
		return microsoftTarget{}, errMicrosoftNotOurs
	case draft.version == "" || now.ChangeKey != draft.version:
		return microsoftTarget{}, errMicrosoftChanged
	}
	// The check is only as good as it is fresh, and a slow connection comes
	// in between. One that took too long is closed before it is written to.
	checked, stale := time.Now(), false
	ctx = httptrace.WithClientTrace(ctx, &httptrace.ClientTrace{GotConn: func(c httptrace.GotConnInfo) {
		if time.Since(checked) > microsoftDraftFresh {
			stale = true
			c.Conn.Close()
		}
	}})
	var wire microsoftWireDraft
	err := g.do(ctx, a, token, microsoftEditDraft, draft, "", body, &wire)
	if stale {
		return microsoftTarget{}, errMicrosoftGraph
	}
	if err != nil {
		return microsoftTarget{}, err
	}
	if wire.ChangeKey == "" {
		return microsoftTarget{}, errMicrosoftOutcome
	}
	return microsoftTarget{kind: microsoftMessage, id: draft.id, version: wire.ChangeKey}, nil
}
