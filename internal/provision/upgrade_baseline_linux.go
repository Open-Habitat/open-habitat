//go:build linux

package provision

import (
	"context"
	"crypto/sha256"
	"encoding/hex"
	"errors"
	"os"
	"slices"
	"sort"

	"golang.org/x/sys/unix"
)

// BrokerBaseline is what a host upgrade records of the broker after it has
// stopped and before the successor starts. The upgrade later requires the
// broker to be exactly this state except for the migrations the successor
// itself declares (brokerMigrations). A raw token cannot serve: a successor
// broker's first start legitimately rewrites the ledger.
type BrokerBaseline struct {
	Version int `json:"version"`
	// Digest covers broker.json and allowlist.json byte for byte and the
	// parsed ledger and head in canonical form.
	Digest string `json:"digest"`
	// WithoutCompanion lists the bound subjects that had no companion_uid:
	// only these may gain one.
	WithoutCompanion []string `json:"without_companion"`
}

// BrokerMigration is one declared change the verifier accepted.
type BrokerMigration struct {
	Name    string `json:"name"`
	Subject string `json:"subject"`
}

// brokerMigrations are the changes this release's broker makes on its own
// to state an older release left, by name. The verifier accepts each only in
// its declared shape; anything else, including a change these names do not
// cover, fails preservation and keeps the upgrade fenced.
//
//   - companion_uid (ADR 0040): broker startup records a secrets companion
//     for an admitted binding that has none, one binding and one ledger and
//     head generation at a time, leaving every other field in place.
var brokerMigrations = []string{"companion_uid"}

const brokerBaselineVersion = 1

// ErrBrokerChanged is a broker state that is not the baseline plus declared
// migrations.
var ErrBrokerChanged = errors.New("broker state not preserved")

// CaptureBrokerBaseline is root-local and read-only, under the broker's
// directory lock.
func CaptureBrokerBaseline(ctx context.Context) (BrokerBaseline, error) {
	if os.Geteuid() != 0 {
		return BrokerBaseline{}, ErrInvalid
	}
	return captureBrokerBaseline(ctx, brokerState, 0)
}

// VerifyBrokerPreserved reports the declared migrations it accepted, or
// ErrBrokerChanged.
func VerifyBrokerPreserved(ctx context.Context, b BrokerBaseline) ([]BrokerMigration, error) {
	if os.Geteuid() != 0 {
		return nil, ErrInvalid
	}
	return verifyBrokerPreserved(ctx, brokerState, 0, b)
}

type brokerSnapshot struct {
	config, allow []byte
	ledger        ledgerFile
	head          head
}

func readBrokerSnapshot(ctx context.Context, dir string, owner uint32) (brokerSnapshot, error) {
	var s brokerSnapshot
	fd, e := lockedDir(ctx, dir, owner)
	if e != nil {
		return s, e
	}
	defer unix.Close(fd)
	// The same strict reading host check and apply use, including refusal of
	// pending or staged writes.
	if _, e = installationAt(ctx, fd, owner); e != nil {
		return s, e
	}
	if s.config, e = readAt(fd, "broker.json", owner); e != nil {
		return s, e
	}
	_, l, ab, _, e := stateAt(ctx, fd, owner)
	if e != nil {
		return s, e
	}
	hb, e := readAt(fd, "head.json", owner)
	if e != nil || decode(hb, &s.head, "version", "epoch", "generation") != nil {
		return s, ErrInvalid
	}
	s.allow, s.ledger = ab, l
	return s, nil
}

func (s brokerSnapshot) digest() string {
	sum := sha256.New()
	for _, b := range [][]byte{s.config, s.allow, marshal(s.ledger), marshal(s.head)} {
		sum.Write(b)
		sum.Write([]byte{0})
	}
	return hex.EncodeToString(sum.Sum(nil))
}

func captureBrokerBaseline(ctx context.Context, dir string, owner uint32) (BrokerBaseline, error) {
	s, e := readBrokerSnapshot(ctx, dir, owner)
	if e != nil {
		return BrokerBaseline{}, e
	}
	b := BrokerBaseline{Version: brokerBaselineVersion, Digest: s.digest(), WithoutCompanion: []string{}}
	for _, x := range s.ledger.Bindings {
		if x.CompanionUID == 0 {
			b.WithoutCompanion = append(b.WithoutCompanion, x.ID)
		}
	}
	sort.Strings(b.WithoutCompanion)
	return b, nil
}

func verifyBrokerPreserved(ctx context.Context, dir string, owner uint32, b BrokerBaseline) ([]BrokerMigration, error) {
	if b.Version != brokerBaselineVersion || len(b.Digest) != 64 || b.WithoutCompanion == nil {
		return nil, ErrBrokerChanged
	}
	s, e := readBrokerSnapshot(ctx, dir, owner)
	if e != nil {
		return nil, e
	}
	// Undo exactly the declared migrations, then require the baseline. A
	// companion recorded for a binding that had one, a binding that was not
	// in the baseline, or any other field therefore still differs.
	migrated := []BrokerMigration{}
	ledger := s.ledger
	ledger.Bindings = slices.Clone(s.ledger.Bindings)
	for i, x := range ledger.Bindings {
		if x.CompanionUID == 0 || !slices.Contains(b.WithoutCompanion, x.ID) {
			continue
		}
		// The strict parser already holds a companion to the system range,
		// apart from every person, other companion and the gateway (whose
		// UID is at least 1000).
		if !companionUIDValid(x.CompanionUID) {
			return nil, ErrBrokerChanged
		}
		ledger.Bindings[i].CompanionUID = 0
		migrated = append(migrated, BrokerMigration{Name: brokerMigrations[0], Subject: x.ID})
	}
	n := uint64(len(migrated))
	if ledger.Generation < n+1 || s.head.Generation != ledger.Generation {
		return nil, ErrBrokerChanged
	}
	ledger.Generation -= n
	s.ledger = ledger
	s.head.Generation -= n
	if s.digest() != b.Digest {
		return nil, ErrBrokerChanged
	}
	return migrated, nil
}
