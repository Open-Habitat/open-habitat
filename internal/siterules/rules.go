// Package siterules defines the site-wide policy facts shared by host apply,
// the broker and runtime readers. It does not grant capabilities.
package siterules

import (
	"bytes"
	"encoding/json"
	"errors"
	"fmt"
	"slices"
	"strings"
	"time"
	"unicode"
	"unicode/utf8"

	"github.com/open-habitat/open-habitat/internal/jsoncheck"
	"github.com/open-habitat/open-habitat/internal/subject"
)

const (
	Version  = 1
	Everyone = "everyone"
	Path     = "/opt/open-habitat/site-rules.json"
	// RequiredName records that legacy fallback must not resume if the
	// snapshot later disappears. It contains no configuration or revision.
	RequiredName = "site-rules-required"
	MaxBytes     = 32 << 10
	// Keep the typed edit within the broker's existing frame, even after JSON escaping.
	MaxTextBytes = 600
)

func ValidSiteText(text string) bool {
	return len(text) <= MaxTextBytes && utf8.ValidString(text) && strings.TrimSpace(text) == text &&
		!strings.ContainsFunc(text, func(r rune) bool { return unicode.IsControl(r) && r != '\n' && r != '\t' })
}

// ApplyCommand previews the apply that publishes the rules; the site file is
// where the operator guide keeps it.
const ApplyCommand = "open-habitat host apply --site /etc/open-habitat/site.json --dry-run --json"

type ID string

const (
	ScheduledRuns       ID = "scheduled_runs"
	EditorExtensions    ID = "editor.extensions"
	Editor              ID = "editor"
	ServerBrowser       ID = "server_browser"
	ServerHistory       ID = "server_history"
	ReadPage            ID = "read_page"
	OwnMachines         ID = "own_machines"
	PublicLinks         ID = "public_links"
	FileOfferMaxBytes   ID = "file_offers.max_bytes"
	AIProviders         ID = "ai.providers"
	AIOwnKeys           ID = "ai.own_keys"
	MailAccounts        ID = "mail_accounts"
	ExperimentSet       ID = "experiments"
	SharedConversations ID = "shared_conversations"
)

const (
	DefaultFileOfferBytes int64 = 512 << 20
	MaxFileOfferBytes     int64 = 5 << 30
)

type ExtensionMode string

const (
	Gallery ExtensionMode = "gallery"
	Builtin ExtensionMode = "builtin"
)

type spec struct {
	id    ID
	since int    // catalog generation that first published this rule
	value string // canonical default JSON
	parse func(json.RawMessage) (json.RawMessage, error)
}

var fileOfferChoices = []int64{DefaultFileOfferBytes, 1 << 30, 2 << 30, MaxFileOfferBytes}

// Register a rule only when both operator and browser values are enforced.
// A release that adds rules raises generation, and every rule keeps the
// generation it arrived in: a snapshot published by an earlier release lists
// exactly the rules up to its own generation (parseSnapshot).
const generation = 11

var catalog = []spec{
	{AIOwnKeys, 3, `true`, parseValue(func(bool) bool { return true })},
	{AIProviders, 3, `"all"`, parseAIProviders},
	{EditorExtensions, 1, `"gallery"`, parseValue(func(v ExtensionMode) bool { return v == Gallery || v == Builtin })},
	{ExperimentSet, 6, `"all"`, parseExperiments},
	{FileOfferMaxBytes, 2, fmt.Sprint(DefaultFileOfferBytes), parseValue(func(v int64) bool {
		return slices.Contains(fileOfferChoices, v)
	})},
	{MailAccounts, 4, `true`, parseValue(func(bool) bool { return true })},
	{MicrosoftMaxLevel, 7, `"full"`, parseValue(validMicrosoftLevel)},
	{GoogleMaxLevel, 8, `"full"`, parseValue(func(v CloudLevel) bool { return slices.Contains(googleLevels, v) })},
	{DropboxMaxLevel, 8, `"full"`, parseValue(func(v CloudLevel) bool { return slices.Contains(dropboxLevels, v) })},
	{Editor, 9, `true`, parseValue(func(bool) bool { return true })},
	{ReadPage, 9, `true`, parseValue(func(bool) bool { return true })},
	{ServerBrowser, 9, `"full"`, parseValue(func(v BrowserMode) bool { return slices.Contains(browserModes, v) })},
	{ServerHistory, 11, `true`, parseValue(func(bool) bool { return true })},
	{OwnMachines, 10, `true`, parseValue(func(bool) bool { return true })},
	{PublicLinks, 1, `0`, parseValue(func(v int) bool { return v >= 0 && v <= MaxPublicLinkDays })},
	{ScheduledRuns, 1, fmt.Sprint(DefaultScheduleLimit), parseValue(func(v int) bool { return v >= 0 && v <= MaxScheduleLimit })},
	{SharedConversations, 5, `"full"`, parseValue(func(v SharedMode) bool { return slices.Contains(sharedModes, v) })},
}

var (
	ErrInvalid     = errors.New("invalid site rules")
	ErrVersion     = errors.New("unsupported site rules version")
	ErrUnsupported = errors.New("unsupported site rule")
	ErrDeclared    = errors.New("rule_declared_in_site")
	ErrConflict    = errors.New("site rules snapshot changed")
	ErrUnavailable = errors.New("site rules unavailable")
	// ErrApplyRequired says that the record is sound but host apply has not
	// published it for this release yet.
	ErrApplyRequired = errors.New("site rules need host apply")
)

func parseValue[T any](valid func(T) bool) func(json.RawMessage) (json.RawMessage, error) {
	return func(b json.RawMessage) (json.RawMessage, error) {
		var v T
		if bytes.Equal(bytes.TrimSpace(b), []byte("null")) || json.Unmarshal(b, &v) != nil || !valid(v) {
			return nil, ErrInvalid
		}
		return json.Marshal(v)
	}
}

type Key struct {
	For string `json:"for"`
	ID  ID     `json:"id"`
}

type Entry struct {
	Key
	Value json.RawMessage `json:"value"`
}

type Choice struct {
	Entry
	By string `json:"by"`
	At string `json:"at"`
}

type Source string

const (
	Declared    Source = "declared"
	FromBrowser Source = "browser"
	Default     Source = "default"
)

type Fact struct {
	Entry
	Source Source `json:"source"`
}

type Declarations struct {
	Version int     `json:"version"`
	Entries []Entry `json:"entries"`
}

type Browser struct {
	Version int      `json:"version"`
	Entries []Choice `json:"entries"`
}

type Snapshot struct {
	Version  int    `json:"version"`
	Revision uint64 `json:"revision"`
	Entries  []Fact `json:"entries"`
	SiteText string `json:"site_text,omitempty"`
}

func EmptyDeclarations() Declarations { return Declarations{Version, []Entry{}} }
func EmptyBrowser() Browser           { return Browser{Version, []Choice{}} }

func DecodeObject(b []byte, fields ...string) (map[string]json.RawMessage, error) {
	return DecodeWithOptional(b, "", fields...)
}

// DecodeWithOptional keeps the original schema valid when the optional site text is absent.
func DecodeWithOptional(b []byte, optional string, fields ...string) (map[string]json.RawMessage, error) {
	var m map[string]json.RawMessage
	if len(b) > MaxBytes || !utf8.Valid(b) || !jsoncheck.NoDuplicates(b) || json.Unmarshal(b, &m) != nil {
		return nil, ErrInvalid
	}
	if optional != "" && len(m[optional]) != 0 {
		fields = append(slices.Clone(fields), optional)
	}
	if len(m) != len(fields) {
		return nil, ErrInvalid
	}
	for _, f := range fields {
		if len(m[f]) == 0 || bytes.Equal(m[f], []byte("null")) {
			return nil, ErrInvalid
		}
	}
	return m, nil
}

func CheckVersion(v int) error {
	if v != Version {
		return ErrVersion
	}
	return nil
}

func validateEntries[T any](items []T, parts func(*T) (*Entry, bool)) error {
	if items == nil || len(items) > len(catalog) {
		return ErrInvalid
	}
	seen := map[Key]bool{}
	for i := range items {
		e, ok := parts(&items[i])
		var p func(json.RawMessage) (json.RawMessage, error)
		for _, s := range catalog {
			if s.id == e.ID {
				p = s.parse
				break
			}
		}
		if p == nil {
			return ErrUnsupported
		}
		if !ok || e.For != Everyone || seen[e.Key] {
			return ErrInvalid
		}
		seen[e.Key] = true
		if _, err := p(e.Value); err != nil {
			return fmt.Errorf("%s: %w", e.ID, err)
		}
	}
	return nil
}

func (d Declarations) Validate() error {
	if err := CheckVersion(d.Version); err != nil {
		return err
	}
	return validateEntries(d.Entries, func(e *Entry) (*Entry, bool) { return e, true })
}

func (b Browser) Validate() error {
	if err := CheckVersion(b.Version); err != nil {
		return err
	}
	return validateEntries(b.Entries, func(e *Choice) (*Entry, bool) {
		t, err := time.Parse(time.RFC3339Nano, e.At)
		return &e.Entry, subject.Valid(e.By) && err == nil && !t.IsZero() && t.UTC().Format(time.RFC3339Nano) == e.At
	})
}

func decodeSection[T any](b []byte, dst *T, fields []string, entryFields ...string) error {
	return decodeSectionWithOptional(b, dst, "", fields, entryFields...)
}

func decodeSectionWithOptional[T any](b []byte, dst *T, optional string, fields []string, entryFields ...string) error {
	m, err := DecodeWithOptional(b, optional, fields...)
	if err != nil {
		return err
	}
	var version int
	if json.Unmarshal(m["version"], &version) != nil {
		return ErrInvalid
	}
	if err := CheckVersion(version); err != nil {
		return err
	}
	var entries []json.RawMessage
	if json.Unmarshal(m["entries"], &entries) != nil || len(entries) > len(catalog) {
		return ErrInvalid
	}
	for _, row := range entries {
		if _, err := DecodeObject(row, entryFields...); err != nil {
			return err
		}
	}
	if json.Unmarshal(b, dst) != nil {
		return ErrInvalid
	}
	return nil
}

func (d *Declarations) UnmarshalJSON(b []byte) error {
	type plain Declarations
	var p plain
	if err := decodeSection(b, &p, []string{"version", "entries"}, "for", "id", "value"); err != nil {
		return err
	}
	if err := Declarations(p).Validate(); err != nil {
		return err
	}
	*d = Declarations(p)
	return nil
}

func (b *Browser) UnmarshalJSON(data []byte) error {
	type plain Browser
	var p plain
	if err := decodeSection(data, &p, []string{"version", "entries"}, "for", "id", "value", "by", "at"); err != nil {
		return err
	}
	if err := Browser(p).Validate(); err != nil {
		return err
	}
	*b = Browser(p)
	return nil
}

func ParseSnapshot(b []byte) (Snapshot, error) {
	return parseSnapshot(b, generation)
}

// ParseEarlierSnapshot recognizes the exact catalog of an earlier release, for
// runtime reads before apply and for the broker's catalog migration. A rule it
// does not list did not exist when it was published, so its default applies.
func ParseEarlierSnapshot(b []byte) (Snapshot, error) {
	for g := generation - 1; g > 0; g-- {
		if s, err := parseSnapshot(b, g); err == nil {
			return s, nil
		}
	}
	return Snapshot{}, ErrInvalid
}

func parseSnapshot(b []byte, through int) (Snapshot, error) {
	var s Snapshot
	want, optional := 0, "site_text"
	for _, rule := range catalog {
		if rule.since <= through {
			want++
		}
	}
	if through == 1 {
		optional = "" // The original catalog had no text.
	}
	if err := decodeSectionWithOptional(b, &s, optional, []string{"version", "revision", "entries"}, "for", "id", "value", "source"); err != nil {
		return Snapshot{}, err
	}
	if s.Revision == 0 || len(s.Entries) != want || !ValidSiteText(s.SiteText) {
		return Snapshot{}, ErrInvalid
	}
	if err := validateEntries(s.Entries, func(f *Fact) (*Entry, bool) {
		if slices.ContainsFunc(catalog, func(s spec) bool { return s.id == f.ID && s.since > through }) {
			return &f.Entry, false
		}
		return &f.Entry, f.Source == Declared || f.Source == FromBrowser || f.Source == Default
	}); err != nil {
		return Snapshot{}, err
	}
	for i := range s.Entries {
		f := &s.Entries[i]
		for _, rule := range catalog {
			if f.ID != rule.id {
				continue
			}
			f.Value, _ = rule.parse(f.Value)
			if f.Source == Default && string(f.Value) != rule.value {
				// The preceding release published an off default. An explicit
				// browser or operator choice remains authoritative, not that default.
				if f.ID != ServerHistory || string(f.Value) != "false" {
					return Snapshot{}, ErrInvalid
				}
				f.Value = json.RawMessage(rule.value)
			}
		}
	}
	return s, nil
}

// An older installation without a required snapshot uses the default. The
// installed reader distinguishes that case from an unreadable or missing
// required snapshot, which is not permission to collect.
func ServerHistoryCollection(s Snapshot, err error) bool {
	if err != nil {
		return false
	}
	for _, f := range s.Entries {
		if f.For == Everyone && f.ID == ServerHistory {
			var on bool
			return json.Unmarshal(f.Value, &on) == nil && (f.Source == Default || on)
		}
	}
	return true
}

// FileOfferLimit reads the enforced value from a validated snapshot. The
// predecessor catalog has no offer limit, so it uses the built-in default.
func (s Snapshot) FileOfferLimit() (int64, error) {
	for _, f := range s.Entries {
		if f.ID == FileOfferMaxBytes {
			var limit int64
			if json.Unmarshal(f.Value, &limit) == nil && limit > 0 {
				return limit, nil
			}
			return 0, ErrUnavailable
		}
	}
	return DefaultFileOfferBytes, nil
}

func Resolve(d Declarations, b Browser) ([]Fact, error) {
	if err := d.Validate(); err != nil {
		return nil, err
	}
	if err := b.Validate(); err != nil {
		return nil, err
	}
	out := make([]Fact, 0, len(catalog))
	for _, s := range catalog {
		key := Key{Everyone, s.id}
		f := Fact{Entry{key, json.RawMessage(s.value)}, Default}
		if i := slices.IndexFunc(d.Entries, func(e Entry) bool { return e.Key == key }); i >= 0 {
			f.Value, _ = s.parse(d.Entries[i].Value)
			f.Source = Declared
		} else if i := slices.IndexFunc(b.Entries, func(e Choice) bool { return e.Key == key }); i >= 0 {
			f.Value, _ = s.parse(b.Entries[i].Value)
			f.Source = FromBrowser
		}
		out = append(out, f)
	}
	return out, nil
}

// ChangeChoice edits exactly one validated, unlocked key. nil is reset; null
// is not. Runtime mutation must also enforce the broker's revision and peer
// checks, and must not expose any row before its consumers switch over.
func ChangeChoice(d Declarations, b Browser, key Key, value json.RawMessage, actor string, now time.Time) (Browser, error) {
	if _, err := Resolve(d, b); err != nil {
		return Browser{}, err
	}
	if !subject.Valid(actor) || now.IsZero() || key.For != Everyone {
		return Browser{}, ErrInvalid
	}
	if !slices.ContainsFunc(catalog, func(s spec) bool { return s.id == key.ID }) {
		return Browser{}, ErrUnsupported
	}
	if slices.ContainsFunc(d.Entries, func(e Entry) bool { return e.Key == key }) {
		return Browser{}, ErrDeclared
	}
	out := EmptyBrowser()
	for _, e := range b.Entries {
		if e.Key != key {
			out.Entries = append(out.Entries, e)
		}
	}
	if value != nil {
		out.Entries = append(out.Entries, Choice{Entry{key, bytes.Clone(value)}, actor, now.UTC().Format(time.RFC3339Nano)})
	}
	return out, out.Validate()
}

// EqualFacts compares effective values and their sources, independently of
// row ordering. The resolver and snapshot decoder canonicalize values.
func EqualFacts(a, b []Fact) bool {
	return len(a) == len(b) && slices.EqualFunc(sorted(a), sorted(b), func(a, b Fact) bool {
		return a.Key == b.Key && a.Source == b.Source && bytes.Equal(a.Value, b.Value)
	})
}

func sorted(in []Fact) []Fact {
	out := slices.Clone(in)
	slices.SortFunc(out, func(a, b Fact) int { return strings.Compare(string(a.ID), string(b.ID)) })
	return out
}
