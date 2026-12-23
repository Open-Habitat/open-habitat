//go:build linux

package provision

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"log/slog"
	"math"
	"os"
	"path/filepath"
	"slices"
	"time"

	"golang.org/x/sys/unix"

	"github.com/open-habitat/open-habitat/internal/siterules"
	"github.com/open-habitat/open-habitat/internal/subject"
)

const (
	rulesRecord      = "site-rules.json"
	rulesPending     = "site-rules.pending.json"
	rulesPublicStage = ".site-rules.json.next"
)

type rulesStore struct {
	privateDir, publicPath string
	owner                  uint32
	publicSearch           bool
}

func installedRules() rulesStore {
	return rulesStore{privateDir: brokerState, publicPath: siterules.Path, publicSearch: true}
}

type siteTextChoice struct {
	Text string `json:"text"`
	By   string `json:"by"`
	At   string `json:"at"`
}

type rulesRecordData struct {
	snapshot     siterules.Snapshot
	declared     siterules.Declarations
	browser      siterules.Browser
	browserBytes json.RawMessage
	siteText     *siteTextChoice
}

func readRulesRecord(fd int, name string, owner uint32) (*rulesRecordData, error) {
	if fd == -1 || absent(fd, name) {
		return nil, nil
	}
	b, err := readAt(fd, name, owner)
	if err != nil {
		return nil, err
	}
	m, err := siterules.DecodeWithOptional(b, "site_text", "version", "revision", "declared", "browser")
	if err != nil {
		return nil, err
	}
	var record rulesRecordData
	if json.Unmarshal(m["version"], &record.snapshot.Version) != nil || json.Unmarshal(m["revision"], &record.snapshot.Revision) != nil || record.snapshot.Revision == 0 {
		return nil, siterules.ErrInvalid
	}
	if err = siterules.CheckVersion(record.snapshot.Version); err != nil {
		return nil, err
	}
	if err = json.Unmarshal(m["declared"], &record.declared); err != nil {
		return nil, err
	}
	if err = json.Unmarshal(m["browser"], &record.browser); err != nil {
		return nil, err
	}
	if raw := m["site_text"]; raw != nil {
		var choice siteTextChoice
		if _, err := siterules.DecodeObject(raw, "text", "by", "at"); err != nil || json.Unmarshal(raw, &choice) != nil {
			return nil, siterules.ErrInvalid
		}
		t, err := time.Parse(time.RFC3339Nano, choice.At)
		if !siterules.ValidSiteText(choice.Text) || !subject.Valid(choice.By) || err != nil || t.IsZero() || t.UTC().Format(time.RFC3339Nano) != choice.At {
			return nil, siterules.ErrInvalid
		}
		record.siteText = &choice
		record.snapshot.SiteText = choice.Text
	}
	record.browserBytes = m["browser"]
	record.snapshot.Entries, err = siterules.Resolve(record.declared, record.browser)
	return &record, err
}

// SiteRulesProjection is root's read-only plan view, not a runtime policy.
// Revision is the observed committed revision (zero before the first apply).
type SiteRulesProjection struct {
	Revision uint64           `json:"revision"`
	Entries  []siterules.Fact `json:"entries"`
	Unlocks  []siterules.Key  `json:"unlocks"`
}

func ProjectSiteRules(d siterules.Declarations) (SiteRulesProjection, error) {
	return installedRules().project(d)
}

// PublishSiteRules is the host apply writer. Call only while holding the host
// operation lock, after the broker and public directories exist.
func PublishSiteRules(ctx context.Context, d siterules.Declarations) error {
	if err := installedRules().publish(ctx, d); err != nil {
		return errors.Join(siterules.ErrUnavailable, err)
	}
	return nil
}

// SiteRulesApplied verifies the apply postcondition, without repairing it.
func SiteRulesApplied(d siterules.Declarations) bool {
	s := installedRules()
	private, public, err := s.open(false)
	if err != nil {
		return false
	}
	defer unix.Close(private)
	defer unix.Close(public)
	state, err := s.observe(private, public)
	if err != nil || state.current == nil || state.pending != nil || state.repair || state.earlierCatalog || !s.rulesRequired(public) {
		return false
	}
	p, err := state.project(d)
	return err == nil && siterules.EqualFacts(p.Entries, state.current.snapshot.Entries)
}

func (s rulesStore) open(allowMissing bool) (int, int, error) {
	private, err := privateDir(s.privateDir, s.owner)
	if err != nil && !(allowMissing && missingRuleDir(s.privateDir)) {
		return -1, -1, err
	}
	public, err := trustedParentSearch(s.publicPath, s.owner, s.publicSearch)
	if err != nil && !(allowMissing && missingRuleDir(filepath.Dir(s.publicPath))) {
		if private >= 0 {
			unix.Close(private)
		}
		return -1, -1, err
	}
	return private, public, nil
}

func missingRuleDir(path string) bool {
	_, err := os.Lstat(path)
	return errors.Is(err, os.ErrNotExist)
}

type rulesObservation struct {
	current, pending *rulesRecordData
	committed        *rulesRecordData
	repair           bool // regenerate the exact committed public revision before editing
	earlierCatalog   bool // an earlier release's catalog; publish a new revision even if all choices are unchanged
}

func (s rulesStore) observe(private, public int) (rulesObservation, error) {
	var o rulesObservation
	var err error
	if o.current, err = readRulesRecord(private, rulesRecord, s.owner); err != nil {
		return o, err
	}
	if o.pending, err = readRulesRecord(private, rulesPending, s.owner); err != nil {
		return o, err
	}
	var data []byte
	var mode uint32
	if public >= 0 {
		data, mode, err = readRootFileMode(public, filepath.Base(s.publicPath), s.owner, siterules.MaxBytes)
		if err != nil {
			return o, err
		}
	}
	snap, snapErr := siterules.ParseSnapshot(data)
	if snapErr != nil {
		if old, err := siterules.ParseEarlierSnapshot(data); err == nil {
			snap, snapErr = old, nil
			o.earlierCatalog = true
		}
	}
	matches := func(r *rulesRecordData) bool {
		if snapErr != nil || r == nil || snap.Revision != r.snapshot.Revision || snap.SiteText != r.snapshot.SiteText {
			return false
		}
		facts := r.snapshot.Entries
		if o.earlierCatalog {
			facts = slices.DeleteFunc(slices.Clone(facts), func(f siterules.Fact) bool {
				return f.Source == siterules.Default && !slices.ContainsFunc(snap.Entries, func(old siterules.Fact) bool { return old.Key == f.Key })
			})
		}
		return siterules.EqualFacts(snap.Entries, facts)
	}
	o.committed = o.current
	if o.pending != nil {
		var revision uint64
		if o.current != nil {
			revision = o.current.snapshot.Revision
		}
		if revision == math.MaxUint64 || o.pending.snapshot.Revision != revision+1 {
			return o, siterules.ErrUnavailable
		}
		switch {
		case matches(o.pending):
			o.committed = o.pending
			o.repair = !o.earlierCatalog && mode != 0644
		case matches(o.current):
			o.repair = !o.earlierCatalog && mode != 0644
		case o.current == nil && data == nil:
			// Publication never took effect. Preserve the previous record.
		default:
			// Do not guess whether a browser choice took effect if the activation
			// record is unusable or the revision does not match either candidate.
			return o, siterules.ErrUnavailable
		}
		return o, nil
	}
	if matches(o.current) {
		o.repair = !o.earlierCatalog && mode != 0644
		return o, nil
	}
	if o.current == nil && data == nil {
		return o, nil
	}
	if o.current != nil && (data == nil || !json.Valid(data)) {
		o.repair = true
		return o, nil
	}
	return o, siterules.ErrUnavailable
}

func (o rulesObservation) project(d siterules.Declarations) (SiteRulesProjection, error) {
	p := SiteRulesProjection{Unlocks: []siterules.Key{}}
	browser := siterules.EmptyBrowser()
	if o.committed != nil {
		p.Revision = o.committed.snapshot.Revision
		browser = o.committed.browser
		for _, f := range o.committed.snapshot.Entries {
			if f.Source == siterules.Declared && !slices.ContainsFunc(d.Entries, func(e siterules.Entry) bool { return e.Key == f.Key }) {
				p.Unlocks = append(p.Unlocks, f.Key)
			}
		}
	}
	var err error
	p.Entries, err = siterules.Resolve(d, browser)
	return p, err
}

func (s rulesStore) project(d siterules.Declarations) (SiteRulesProjection, error) {
	private, public, err := s.open(true)
	if err != nil {
		return SiteRulesProjection{}, err
	}
	if private >= 0 {
		defer unix.Close(private)
	}
	if public >= 0 {
		defer unix.Close(public)
	}
	o, err := s.observe(private, public)
	if err != nil {
		return SiteRulesProjection{}, err
	}
	return o.project(d)
}

func (s rulesStore) publish(ctx context.Context, d siterules.Declarations) error {
	if err := d.Validate(); err != nil {
		return err
	}
	private, public, err := s.open(false)
	if err != nil {
		return err
	}
	defer unix.Close(private)
	defer unix.Close(public)
	o, err := s.observe(private, public)
	if err != nil {
		return err
	}
	if err := ctx.Err(); err != nil {
		return err
	}
	if err := s.recover(private, public, o); err != nil {
		return err
	}
	p, err := o.project(d)
	if err != nil {
		return err
	}
	browser := marshal(siterules.EmptyBrowser())
	var choice *siteTextChoice
	if o.committed != nil {
		if !o.earlierCatalog && siterules.EqualFacts(p.Entries, o.committed.snapshot.Entries) {
			return s.requireRules(public)
		}
		browser, choice = o.committed.browserBytes, o.committed.siteText
	}
	if p.Revision == math.MaxUint64 {
		return siterules.ErrUnavailable
	}
	return s.commit(private, public, d, browser, p.Revision+1, choice)
}

func (w Writer) handleSiteText(ctx context.Context, r Request) Reply {
	if !validSiteTextRequest(r) {
		return failure(Invalid)
	}
	lock, err := hostLock(ctx, w.hostLockDir(), w.owner)
	if err != nil {
		return failure(HostBusy)
	}
	defer unix.Close(lock)
	revision, err := installedRules().editText(ctx, *r.SiteText, r.Actor, time.Now())
	switch {
	case errors.Is(err, errSiteTextConflict):
		return failure(SiteTextConflict)
	case err != nil:
		// Diagnostics must not include the administrator's text or raw request.
		slog.Warn("site_text_write_failed", "reason", "site_rules_unavailable")
		return failure(StateUnavailable)
	default:
		return Reply{Version: 1, SiteTextRevision: revision}
	}
}

var errSiteTextConflict = errors.New("site rules snapshot changed")

// editText is called with the same host operation lock as apply. It retains
// the committed declarations and the original browser choices byte for byte.
func (s rulesStore) editText(ctx context.Context, edit SiteTextEdit, actor string, now time.Time) (uint64, error) {
	if !siterules.ValidSiteText(edit.Text) || !subject.Valid(actor) || now.IsZero() {
		return 0, siterules.ErrInvalid
	}
	private, public, err := s.open(false)
	if err != nil {
		return 0, err
	}
	defer unix.Close(private)
	defer unix.Close(public)
	o, err := s.observe(private, public)
	if err != nil {
		return 0, err
	}
	// Only host apply may migrate the older capability catalog.
	if o.committed == nil || o.earlierCatalog || o.committed.snapshot.Revision == math.MaxUint64 {
		return 0, siterules.ErrUnavailable
	}
	if err := ctx.Err(); err != nil {
		return 0, err
	}
	if err := s.recover(private, public, o); err != nil {
		return 0, err
	}
	current := o.committed
	if edit.Revision != current.snapshot.Revision {
		return 0, errSiteTextConflict
	}
	if edit.Text == current.snapshot.SiteText {
		return edit.Revision, nil
	}
	revision := edit.Revision + 1
	choice := &siteTextChoice{edit.Text, actor, now.UTC().Format(time.RFC3339Nano)}
	if err := s.commit(private, public, current.declared, current.browserBytes, revision, choice); err != nil {
		return 0, err
	}
	return revision, nil
}

func (s rulesStore) recover(private, public int, o rulesObservation) error {
	if o.repair {
		if err := publishRootFile(public, rulesPublicStage, filepath.Base(s.publicPath), marshal(o.committed.snapshot)); err != nil {
			return err
		}
	}
	if o.pending != nil {
		if o.committed == o.pending {
			// The previous rename may have been visible without its directory
			// sync returning. Ensure durability before finalizing privately.
			if err := unix.Fsync(public); err != nil {
				return err
			}
			if err := finalizeRules(private); err != nil {
				return err
			}
		} else {
			if err := unix.Unlinkat(private, rulesPending, 0); err != nil {
				return err
			}
			if err := unix.Fsync(private); err != nil {
				return err
			}
		}
	}
	return nil
}

// stageRules embeds the original browser JSON without json.Marshal's RawMessage
// compaction. A shadowed choice (including its original attribution) survives.
func stageRules(private int, d siterules.Declarations, browser []byte, revision uint64, choice *siteTextChoice) error {
	data := fmt.Appendf(nil, `{"version":%d,"revision":%d,"declared":%s,"browser":`, siterules.Version, revision, marshal(d))
	data = append(data, browser...)
	if choice != nil {
		data = fmt.Appendf(data, `,"site_text":%s`, marshal(choice))
	}
	data = append(data, '}', '\n')
	if len(data) > siterules.MaxBytes {
		return siterules.ErrInvalid
	}
	if err := unix.Unlinkat(private, rulesPending+".next", 0); err != nil && err != unix.ENOENT {
		return err
	}
	return replace(private, rulesPending, data)
}

func finalizeRules(private int) error {
	if err := unix.Renameat(private, rulesPending, private, rulesRecord); err != nil {
		return err
	}
	return unix.Fsync(private)
}

const rulesRequiredBody = "required\n"

func (s rulesStore) rulesRequired(public int) bool {
	b, mode, err := readRootFileMode(public, siterules.RequiredName, s.owner, 16)
	return err == nil && mode == 0644 && string(b) == rulesRequiredBody
}

// A durable deny-only marker distinguishes this installation from an upgrade
// that has never applied rules. Publish it first: an interrupted first apply
// may refuse a missing snapshot, but must never restore legacy permissions
// after successfully publishing one.
func (s rulesStore) requireRules(public int) error {
	if s.rulesRequired(public) {
		return nil
	}
	return publishRootFile(public, "."+siterules.RequiredName+".next", siterules.RequiredName, []byte(rulesRequiredBody))
}

func (s rulesStore) commit(private, public int, d siterules.Declarations, browser []byte, revision uint64, choice *siteTextChoice) error {
	var b siterules.Browser
	if err := json.Unmarshal(browser, &b); err != nil {
		return err
	}
	entries, err := siterules.Resolve(d, b)
	if err != nil {
		return err
	}
	snapshot := siterules.Snapshot{Version: siterules.Version, Revision: revision, Entries: entries}
	if choice != nil {
		snapshot.SiteText = choice.Text
	}
	if err := s.requireRules(public); err != nil {
		return err
	}
	if err := stageRules(private, d, browser, revision, choice); err != nil {
		return err
	}
	if err := publishRootFile(public, rulesPublicStage, filepath.Base(s.publicPath), append(marshal(snapshot), '\n')); err != nil {
		return err
	}
	return finalizeRules(private)
}
