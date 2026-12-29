//go:build linux

package daemon

import (
	"bytes"
	"encoding/json"
	"errors"
	"io"
	"os"
	"regexp"
	"strings"
	"unicode"
	"unicode/utf8"

	"github.com/open-habitat/open-habitat/internal/jsoncheck"
	"golang.org/x/sys/unix"
)

const workspaceSubscriptionFile = "workspace-subscriptions.json"
const maximumAssignmentRevision = 1<<53 - 1 // exact in a browser JSON number

var subscriptionID = regexp.MustCompile(`^sub_[a-f0-9]{32}$`)
var nativeSubscriptionAccountID = regexp.MustCompile(`^[A-Za-z0-9_-]{1,128}$`)

var errSubscriptionRecords = errors.New("workspace subscription state unavailable")

// workspaceSubscriptionRecords contains no auth material and never selects a
// billing account from a model. The daemon must serialize mutations with
// starts and admission; the atomic file stores the outcome of that fence.
type workspaceSubscriptionRecords struct {
	SchemaVersion int                                  `json:"schema_version"`
	SignIns       map[string]workspaceSignIn           `json:"sign_ins"`
	Choices       map[string]workspaceSignInAssignment `json:"choices"`
}

type workspaceSignIn struct {
	Label     string `json:"label"`
	AccountID string `json:"account_id"`
	Store     string `json:"store"` // opaque generation of the native agent directory
}

// A saved personal choice after an assignment retains a nonzero revision to
// keep history from before the change read-only. Missing choice and personal
// are different when a second sign-in exists. Revisions never go backwards.
type workspaceSignInAssignment struct {
	Revision       uint64 `json:"revision"`
	SubscriptionID string `json:"subscription_id,omitempty"`
	Device         uint64 `json:"device"`
	Inode          uint64 `json:"inode"`
	Plain          bool   `json:"directory_anchor,omitempty"`
}

func emptyWorkspaceSubscriptionRecords() workspaceSubscriptionRecords {
	return workspaceSubscriptionRecords{SchemaVersion: 1, SignIns: map[string]workspaceSignIn{}, Choices: map[string]workspaceSignInAssignment{}}
}

func readWorkspaceSubscriptionRecords(home string) (workspaceSubscriptionRecords, error) {
	d, err := stateDir(home, false)
	if errors.Is(err, unix.ENOENT) {
		return emptyWorkspaceSubscriptionRecords(), nil
	}
	if err != nil {
		return workspaceSubscriptionRecords{}, errSubscriptionRecords
	}
	defer unix.Close(d)
	b, st, status := readSmallStat(unix.Openat2, d, workspaceSubscriptionFile, 1<<20)
	if status == "missing" {
		return emptyWorkspaceSubscriptionRecords(), nil
	}
	if status != "valid" || st.Mode&0777 != 0600 || st.Uid != uint32(os.Geteuid()) || st.Nlink != 1 || !utf8.Valid(b) || !jsoncheck.NoDuplicates(b) {
		return workspaceSubscriptionRecords{}, errSubscriptionRecords
	}
	var records workspaceSubscriptionRecords
	decoder := json.NewDecoder(bytes.NewReader(b))
	decoder.DisallowUnknownFields()
	if decoder.Decode(&records) != nil || decoder.Decode(new(any)) != io.EOF || !records.valid() {
		return workspaceSubscriptionRecords{}, errSubscriptionRecords
	}
	return records, nil
}

func (r workspaceSubscriptionRecords) valid() bool {
	if r.SchemaVersion != 1 || r.SignIns == nil || r.Choices == nil || len(r.SignIns) > 32 {
		return false
	}
	accounts, stores := map[string]bool{}, map[string]bool{}
	for id, signIn := range r.SignIns {
		if !subscriptionID.MatchString(id) || !validSubscriptionRecordText(signIn.Label, 80) ||
			!nativeSubscriptionAccountID.MatchString(signIn.AccountID) || !subscriptionID.MatchString(signIn.Store) || accounts[signIn.AccountID] || stores[signIn.Store] {
			return false
		}
		accounts[signIn.AccountID], stores[signIn.Store] = true, true
	}
	for workspace, choice := range r.Choices {
		if !idPattern.MatchString(workspace) || choice.Revision > maximumAssignmentRevision || choice.Inode == 0 {
			return false
		}
		if choice.SubscriptionID != "" {
			if _, ok := r.SignIns[choice.SubscriptionID]; !ok || choice.Revision == 0 {
				return false
			}
		}
	}
	return true
}

func validSubscriptionRecordText(value string, characters int) bool {
	return value != "" && utf8.ValidString(value) && utf8.RuneCountInString(value) <= characters &&
		strings.TrimSpace(value) == value && strings.IndexFunc(value, unicode.IsControl) < 0
}

func (r workspaceSubscriptionRecords) save(home string) error {
	if !r.valid() {
		return errSubscriptionRecords
	}
	b, err := json.Marshal(r)
	if err != nil {
		return errSubscriptionRecords
	}
	return writeStateFile(home, workspaceSubscriptionFile, b)
}

// includesPersonalWorkspace filters advisory catalogs. An unchosen or
// separately signed workspace is not an input for personal inference.
func (r workspaceSubscriptionRecords) includesPersonalWorkspace(id string) bool {
	choice, saved := r.Choices[id]
	return len(r.SignIns) == 0 || (saved && choice.SubscriptionID == "")
}

// choice returns what the exact checkout is permitted to use. It must not be
// called with an unverified workspace ID in place of its filesystem identity.
func (r workspaceSubscriptionRecords) choice(checkout subscriptionCheckout) (workspaceSignInAssignment, string) {
	if r.SchemaVersion != 1 || r.SignIns == nil || r.Choices == nil {
		return workspaceSignInAssignment{}, "subscription_enforcement_unavailable"
	}
	if !idPattern.MatchString(checkout.WorkspaceID) || checkout.Inode == 0 {
		return workspaceSignInAssignment{}, "subscription_checkout_changed"
	}
	if r.assignedCheckoutElsewhere(checkout) {
		return workspaceSignInAssignment{}, "subscription_checkout_changed"
	}
	current, ok := r.Choices[checkout.WorkspaceID]
	if !ok {
		if len(r.SignIns) != 0 {
			return workspaceSignInAssignment{}, "subscription_choice_required"
		}
		return workspaceSignInAssignment{}, ""
	}
	if !current.matchesCheckout(checkout) {
		return workspaceSignInAssignment{}, "subscription_checkout_changed"
	}
	return current, ""
}

// A choice made before a workspace had Git stays anchored to the same
// physical directory when Git is enabled. Git-backed choices are stricter:
// a newly created .git directory cannot replace their original common dir.
func (a workspaceSignInAssignment) matchesCheckout(checkout subscriptionCheckout) bool {
	if a.Plain {
		return a.Device == checkout.Root.dev && a.Inode == checkout.Root.ino
	}
	return !checkout.Plain && a.Device == checkout.Device && a.Inode == checkout.Inode
}

// A rename or regenerated workspace ID must not re-enroll the same assigned
// checkout as a new personal workspace. The person must restore its identity.
func (r workspaceSubscriptionRecords) assignedCheckoutElsewhere(checkout subscriptionCheckout) bool {
	for id, choice := range r.Choices {
		if id != checkout.WorkspaceID && choice.SubscriptionID != "" && choice.matchesCheckout(checkout) {
			return true
		}
	}
	return false
}

// subscriptionTransferProblem compares proven conversation routes, not the
// labels the browser renders. `current` means the conversation's own recorded
// provenance matches its current assignment, not simply that it is live.
func subscriptionTransferProblem(from, to workspaceSignInAssignment, fromCurrent, toCurrent bool) string {
	if !fromCurrent || !toCurrent {
		return "subscription_history_read_only"
	}
	if from.SubscriptionID != to.SubscriptionID {
		return "subscription_transfer_unavailable"
	}
	return ""
}
