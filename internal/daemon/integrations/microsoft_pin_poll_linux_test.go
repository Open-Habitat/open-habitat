package integrations

import (
	"encoding/json"
	"errors"
	"os"
	"path/filepath"
	"testing"
	"time"

	"golang.org/x/sys/unix"
)

func TestMicrosoftPinObservationRetry(t *testing.T) {
	for _, err := range []error{errMicrosoftPinRoom, unix.EDQUOT, unix.ENOSPC, errMicrosoftPinIncomplete} {
		delay, retry := microsoftPinObserveDelay(err, microsoftPinObserveInterval)
		if delay != microsoftPinObserveInterval || retry != 30*time.Minute {
			t.Errorf("unexpected delay after %v: %s, %s", err, delay, retry)
		}
		if delay, retry = microsoftPinObserveDelay(err, retry); delay != 30*time.Minute || retry != delay {
			t.Errorf("retry didn't stay bounded after %v: %s, %s", err, delay, retry)
		}
	}
	if delay, retry := microsoftPinObserveDelay(nil, 30*time.Minute); delay != microsoftPinObserveInterval || retry != delay {
		t.Fatal("success did not restore the normal cadence")
	}
	if delay, _ := microsoftPinObserveDelay(errMicrosoftPinBinding, microsoftPinObserveInterval); delay != 0 {
		t.Fatal("an ineligible binding should not retry")
	}
}

func TestMicrosoftPinObservationReclaimsUnpublishedSpace(t *testing.T) {
	home := t.TempDir()
	state, err := microsoftPinOpenHome(home)
	if err != nil {
		t.Fatal(err)
	}
	defer unix.Close(state)
	const nonce = "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa"
	const old = "old cursor and observation"
	committed, pending := filepath.Join(home, microsoftPinObserved), filepath.Join(home, "observing.json")
	for name, data := range map[string]string{committed: old, pending: "unpublished"} {
		if err := os.WriteFile(name, []byte(data), 0600); err != nil {
			t.Fatal(err)
		}
	}
	obs := microsoftPinObservation{Nonce: nonce, Root: "root", Link: "opaque-next", Entries: []microsoftPinCopyEntry{{Path: "new.txt", ID: "new", Parent: "pin", Version: "v1", Size: 1}}}
	space := func() (uint64, uint64, error) {
		if _, err := os.Lstat(pending); !errors.Is(err, os.ErrNotExist) {
			return 0, 4096, nil // no space unless the abandoned attempt was discarded
		}
		if data, err := os.ReadFile(committed); err != nil || string(data) != old {
			t.Fatal("preflight touched the committed observation", err)
		}
		return 64 << 10, 4096, nil
	}
	if err := microsoftPinWriteObservation(t.Context(), state, obs, space); err != nil {
		t.Fatal(err)
	}
	data, err := os.ReadFile(committed)
	var got microsoftPinObservation
	if err != nil || json.Unmarshal(data, &got) != nil || got.Link != obs.Link || len(got.Entries) != 1 || got.Entries[0] != obs.Entries[0] {
		t.Fatalf("cursor and work were not committed together: %+v, %v", got, err)
	}
}
