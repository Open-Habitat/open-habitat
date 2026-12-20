//go:build linux

package provision

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"math"
	"os"
	"path/filepath"
	"slices"

	"golang.org/x/sys/unix"

	"github.com/open-habitat/open-habitat/internal/siterules"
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

type rulesRecordData struct {
	snapshot     siterules.Snapshot
	browser      siterules.Browser
	browserBytes json.RawMessage
}

func readRulesRecord(fd int, name string, owner uint32) (*rulesRecordData, error) {
	if fd == -1 || absent(fd, name) {
		return nil, nil
	}
	b, err := readAt(fd, name, owner)
	if err != nil {
		return nil, err
	}
	m, err := siterules.DecodeObject(b, "version", "revision", "declared", "browser")
	if err != nil {
		return nil, err
	}
	var record rulesRecordData
	var d siterules.Declarations
	if json.Unmarshal(m["version"], &record.snapshot.Version) != nil || json.Unmarshal(m["revision"], &record.snapshot.Revision) != nil || record.snapshot.Revision == 0 {
		return nil, siterules.ErrInvalid
	}
	if err = siterules.CheckVersion(record.snapshot.Version); err != nil {
		return nil, err
	}
	if err = json.Unmarshal(m["declared"], &d); err != nil {
		return nil, err
	}
	if err = json.Unmarshal(m["browser"], &record.browser); err != nil {
		return nil, err
	}
	record.browserBytes = m["browser"]
	record.snapshot.Entries, err = siterules.Resolve(d, record.browser)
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
// operation lock, after the broker and public directories exist. The future
// browser writer must take that same lock before observing or changing a rule.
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
	if err != nil || state.current == nil || state.pending != nil || state.repair || state.preFileOffer {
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
	preFileOffer     bool // original catalog; publish a new revision even if all choices are unchanged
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
		if old, err := siterules.ParsePreFileOfferSnapshot(data); err == nil {
			snap, snapErr = old, nil
			o.preFileOffer = true
		}
	}
	matches := func(r *rulesRecordData) bool {
		if snapErr != nil || r == nil || snap.Revision != r.snapshot.Revision {
			return false
		}
		facts := r.snapshot.Entries
		if o.preFileOffer {
			facts = slices.DeleteFunc(slices.Clone(facts), func(f siterules.Fact) bool {
				return f.ID == siterules.FileOfferMaxBytes && f.Source == siterules.Default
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
			o.repair = !o.preFileOffer && mode != 0644
		case matches(o.current):
			o.repair = !o.preFileOffer && mode != 0644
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
		o.repair = !o.preFileOffer && mode != 0644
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
	p, err := o.project(d)
	if err != nil {
		return err
	}
	browser := marshal(siterules.EmptyBrowser())
	if o.committed != nil {
		if !o.preFileOffer && siterules.EqualFacts(p.Entries, o.committed.snapshot.Entries) {
			return nil
		}
		browser = o.committed.browserBytes
	}
	if p.Revision == math.MaxUint64 {
		return siterules.ErrUnavailable
	}
	return s.commit(private, public, d, browser, p.Revision+1)
}

// stageRules embeds the original browser JSON without json.Marshal's RawMessage
// compaction. A shadowed choice (including its original attribution) survives.
func stageRules(private int, d siterules.Declarations, browser []byte, revision uint64) error {
	data := fmt.Appendf(nil, `{"version":%d,"revision":%d,"declared":%s,"browser":`, siterules.Version, revision, marshal(d))
	data = append(append(data, browser...), '}', '\n')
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

func (s rulesStore) commit(private, public int, d siterules.Declarations, browser []byte, revision uint64) error {
	var b siterules.Browser
	if err := json.Unmarshal(browser, &b); err != nil {
		return err
	}
	entries, err := siterules.Resolve(d, b)
	if err != nil {
		return err
	}
	snapshot := siterules.Snapshot{Version: siterules.Version, Revision: revision, Entries: entries}
	if err := stageRules(private, d, browser, revision); err != nil {
		return err
	}
	if err := publishRootFile(public, rulesPublicStage, filepath.Base(s.publicPath), append(marshal(snapshot), '\n')); err != nil {
		return err
	}
	return finalizeRules(private)
}
