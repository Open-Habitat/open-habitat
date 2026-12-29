//go:build linux

package daemon

import (
	"errors"
	"os"
	"path/filepath"
	"testing"
)

const sampleAdditionalSubscriptionID = "sub_00000000000000000000000000000001"

func TestWorkspaceSubscriptionRecordsKeepsPersonalAndRequiresChoiceOnlyForNewCheckout(t *testing.T) {
	home := t.TempDir()
	personal := subscriptionCheckout{WorkspaceID: "ws_example123", Device: 1, Inode: 12}
	assigned := subscriptionCheckout{WorkspaceID: "ws_example456", Device: 1, Inode: 45}
	fresh := subscriptionCheckout{WorkspaceID: "ws_example789", Device: 1, Inode: 78}
	records, err := readWorkspaceSubscriptionRecords(home)
	if err != nil {
		t.Fatal(err)
	}
	if choice, reason := records.choice(fresh); choice.SubscriptionID != "" || reason != "" {
		t.Fatalf("no added sign-in should keep default routing: %+v %q", choice, reason)
	}
	records.SignIns[sampleAdditionalSubscriptionID] = workspaceSignIn{"Lunar Workshop", "fixture-moons", sampleAdditionalSubscriptionID}
	records.Choices[personal.WorkspaceID] = workspaceSignInAssignment{Device: personal.Device, Inode: personal.Inode}
	records.Choices[assigned.WorkspaceID] = workspaceSignInAssignment{Device: assigned.Device, Inode: assigned.Inode, Revision: 2, SubscriptionID: sampleAdditionalSubscriptionID}
	if err := records.save(home); err != nil {
		t.Fatal(err)
	}
	records, err = readWorkspaceSubscriptionRecords(home)
	if err != nil {
		t.Fatal(err)
	}
	if choice, reason := records.choice(personal); choice.SubscriptionID != "" || reason != "" {
		t.Fatalf("existing personal checkout: %+v %q", choice, reason)
	}
	if choice, reason := records.choice(assigned); choice.SubscriptionID != sampleAdditionalSubscriptionID || choice.Revision != 2 || reason != "" {
		t.Fatalf("assigned checkout: %+v %q", choice, reason)
	}
	if _, reason := records.choice(fresh); reason != "subscription_choice_required" {
		t.Fatalf("fresh checkout: %q", reason)
	}
	assigned.Inode++
	if _, reason := records.choice(assigned); reason != "subscription_checkout_changed" {
		t.Fatalf("replacement of assigned checkout: %q", reason)
	}
}

func TestWorkspaceSubscriptionRecordsRefusesUnreadableOrSharedState(t *testing.T) {
	home := t.TempDir()
	records := emptyWorkspaceSubscriptionRecords()
	if err := records.save(home); err != nil {
		t.Fatal(err)
	}
	path := filepath.Join(home, ".local", "state", "open-habitat", workspaceSubscriptionFile)
	if err := os.Chmod(path, 0644); err != nil {
		t.Fatal(err)
	}
	if _, err := readWorkspaceSubscriptionRecords(home); !errors.Is(err, errSubscriptionRecords) {
		t.Fatalf("shared state read: %v", err)
	}
	if err := records.save(home); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(path, []byte(`{"schema_version":1,"sign_ins":{},"choices":null}`), 0600); err != nil {
		t.Fatal(err)
	}
	if _, err := readWorkspaceSubscriptionRecords(home); !errors.Is(err, errSubscriptionRecords) {
		t.Fatalf("damaged state read: %v", err)
	}
}

func TestSubscriptionTransferComparesBothProvenConversationSignIns(t *testing.T) {
	personal := workspaceSignInAssignment{}
	a := workspaceSignInAssignment{Revision: 2, SubscriptionID: sampleAdditionalSubscriptionID}
	b := workspaceSignInAssignment{Revision: 5, SubscriptionID: sampleAdditionalSubscriptionID}
	for _, tc := range []struct {
		name         string
		from, to     workspaceSignInAssignment
		fromOK, toOK bool
		want         string
	}{
		{"personal to personal", personal, personal, true, true, ""},
		{"same sign-in across workspaces", a, b, true, true, ""},
		{"assigned to personal", a, personal, true, true, "subscription_transfer_unavailable"},
		{"personal to assigned", personal, a, true, true, "subscription_transfer_unavailable"},
		{"superseded sender", a, b, false, true, "subscription_history_read_only"},
		{"unmarked recipient", a, b, true, false, "subscription_history_read_only"},
	} {
		t.Run(tc.name, func(t *testing.T) {
			if got := subscriptionTransferProblem(tc.from, tc.to, tc.fromOK, tc.toOK); got != tc.want {
				t.Fatalf("problem %q, want %q", got, tc.want)
			}
		})
	}
}
