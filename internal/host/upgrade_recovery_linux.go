//go:build linux

package host

import (
	"errors"
	"regexp"
)

// UpgradeRecovery says why host upgrade stopped with recovery_required. The
// causes need opposite responses (a mistyped approval, a journal that split,
// a release that changed what it promised to preserve), and only the owner
// knows which at the moment it refuses. It names a record, never its
// contents, and grants no route past the check.
type UpgradeRecovery struct {
	Reason string `json:"reason"`
	// Record names the record a preservation reason found different or
	// could not read, such as broker.admission or gateway.sessions.
	Record string `json:"record,omitempty"`
}

// The stable reasons, an implementation-owned enum like operation phases.
func upgradeRecoveryReason(s string) bool {
	switch s {
	case "plan_mismatch", // the journal holds another plan or another kind of operation
		"inputs_changed",          // the site inputs differ from those the operation recorded
		"publication_split",       // a journal, proof or acceptance publication is split or malformed
		"proof_unreadable",        // the preservation proof is missing, unreadable or another operation's
		"preservation_mismatch",   // a preserved record differs from the proof
		"preservation_unreadable", // a preserved record cannot be read to compare
		"acceptance_incomplete",   // acceptance is missing or a fence marker remains
		"selector_unexpected",     // a selector names neither the predecessor nor the successor
		"admission_unpublished",   // the accepted successor's admission is not the published one
		"lease_unavailable",       // the live-upgrade lease is held or unsafe
		"unclassified":            // a shared journal refusal the upgrade did not name
		return true
	}
	return false
}

var recoveryRecordRE = regexp.MustCompile(`^(broker(\.(configuration|admission|ledger_head|ledger|binding:([1-9][0-9]{0,19}|local:[a-z2-7]{26}|oidc:[0-9a-f]{64})))?|gateway\.(sessions|administration|local-identities|sign-in-identities))$`)

func validRecovery(r UpgradeRecovery) bool {
	if r == (UpgradeRecovery{}) {
		return true
	}
	if !upgradeRecoveryReason(r.Reason) {
		return false
	}
	preservation := r.Reason == "preservation_mismatch" || r.Reason == "preservation_unreadable"
	return preservation && recoveryRecordRE.MatchString(r.Record) || !preservation && r.Record == ""
}

type recoveryError struct {
	UpgradeRecovery
	cause error
}

func (e *recoveryError) Error() string {
	s := ErrRecovery.Error() + " (" + e.Reason
	if e.Record != "" {
		s += ": " + e.Record
	}
	return s + ")"
}
func (e *recoveryError) Is(target error) bool { return target == ErrRecovery }
func (e *recoveryError) Unwrap() error        { return e.cause }

func upgradeRecovery(reason string) error {
	return &recoveryError{UpgradeRecovery: UpgradeRecovery{Reason: reason}}
}
func preservationRecovery(reason, record string) error {
	return &recoveryError{UpgradeRecovery: UpgradeRecovery{Reason: reason, Record: record}}
}

// recoveryAs names a bare recovery refusal from the shared journal code. An
// already named refusal, or any other error, passes unchanged.
func recoveryAs(e error, reason string) error {
	var r *recoveryError
	if e == nil || errors.As(e, &r) || !errors.Is(e, ErrRecovery) {
		return e
	}
	return &recoveryError{UpgradeRecovery: UpgradeRecovery{Reason: reason}, cause: e}
}

// RecoveryOf reports the reason of a recovery refusal; one nobody named is
// unclassified. ok is false for any other error.
func RecoveryOf(e error) (UpgradeRecovery, bool) {
	var r *recoveryError
	if errors.As(e, &r) {
		return r.UpgradeRecovery, true
	}
	if errors.Is(e, ErrRecovery) {
		return UpgradeRecovery{Reason: "unclassified"}, true
	}
	return UpgradeRecovery{}, false
}

// brokerRecord is the record a broker preservation refusal names: the first
// one provision reports, or the broker as a whole.
func brokerRecord(names []string) string {
	if len(names) == 0 {
		return "broker"
	}
	if r := "broker." + names[0]; recoveryRecordRE.MatchString(r) {
		return r
	}
	return "broker"
}
