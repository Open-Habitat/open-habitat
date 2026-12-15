package integrations

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"os"
	"path/filepath"
	"testing"

	"golang.org/x/sys/unix"
)

func TestMicrosoftPinStopVerification(t *testing.T) {
	for _, tc := range []struct {
		name string
		edit func(*testing.T, microsoftPinCopyFixture, string)
		want error
	}{
		{name: "caught up"},
		{name: "local change", want: errMicrosoftPinStopPending, edit: func(t *testing.T, f microsoftPinCopyFixture, rel string) {
			if err := os.WriteFile(filepath.Join(f.dest, rel), []byte("new local work"), 0600); err != nil {
				t.Fatal(err)
			}
		}},
		{name: "local unlink", edit: func(t *testing.T, f microsoftPinCopyFixture, rel string) {
			if err := os.Remove(filepath.Join(f.dest, rel)); err != nil {
				t.Fatal(err)
			}
		}},
		{name: "unread create", want: errMicrosoftPinCreateUncertain, edit: func(t *testing.T, f microsoftPinCopyFixture, _ string) {
			if err := os.WriteFile(filepath.Join(f.state, microsoftPinCreateSent), nil, 0600); err != nil {
				t.Fatal(err)
			}
		}},
		{name: "foreign local file", want: errMicrosoftPinStopPending, edit: func(t *testing.T, f microsoftPinCopyFixture, _ string) {
			if err := os.WriteFile(filepath.Join(f.dest, "other"), nil, 0600); err != nil {
				t.Fatal(err)
			}
		}},
	} {
		t.Run(tc.name, func(t *testing.T) {
			f, live, state, j, _ := microsoftPinTestRefresh(t)
			if tc.edit != nil {
				tc.edit(t, f, j.Entries[1].Path)
			}
			if err := microsoftPinVerifyStop(t.Context(), state, live, j, &microsoftPinPassSummary{}); !errors.Is(err, tc.want) {
				t.Fatalf("verification: %v, want %v", err, tc.want)
			}
		})
	}
}

func TestMicrosoftPinStopDrainsMoreThanOneBatch(t *testing.T) {
	f, live, state, j, _ := microsoftPinTestRefresh(t)
	const files = 2*microsoftPinCreateLimit + 1
	for i := range files {
		name := fmt.Sprintf("new-%d.txt", i)
		if err := os.WriteFile(filepath.Join(f.dest, name), []byte("xyz"), 0600); err != nil {
			t.Fatal(err)
		}
	}
	created := 0
	obs := microsoftPinObservation{Nonce: j.Nonce, Entries: j.Entries}
	err := microsoftPinDrainStop(t.Context(), state, live, j, obs, microsoftPinTestAnchored, microsoftPinTestRoom,
		func(_ context.Context, c microsoftPinCreation, _ io.Reader, commit func() error) (microsoftPinCopyEntry, error) {
			if err := commit(); err != nil {
				return microsoftPinCopyEntry{}, err
			}
			created++
			e := c.entry()
			e.ID, e.Version = fmt.Sprintf("created-%d", created), "v1"
			return e, nil
		}, func(_ context.Context, _ microsoftPinItem, w io.Writer) ([32]byte, error) {
			return microsoftPinTestBytes("xyz", w)
		})
	if err != nil || created != files {
		t.Fatalf("verified creates: %d of %d (%v)", created, files, err)
	}
	if err := microsoftPinVerifyStop(t.Context(), state, live, j, &microsoftPinPassSummary{}); err != nil {
		t.Fatal("stop remained pending after all creates were verified", err)
	}
}

func TestMicrosoftPinStopCompletion(t *testing.T) {
	for _, test := range []struct {
		name     string
		mode     microsoftPinStopMode
		isolated bool
	}{
		{"keep", microsoftPinStopKeep, false},
		{"remove", microsoftPinStopRemove, false},
		{"restart after rename", microsoftPinStopRemove, true},
	} {
		t.Run(test.name, func(t *testing.T) {
			f, _, state, j, _ := microsoftPinTestRefresh(t)
			p := microsoftPinConfirm(f.quote)
			if err := microsoftPinLinkComplete(state, microsoftPinDetached, func(f *os.File) error {
				return json.NewEncoder(f).Encode(p)
			}); err != nil {
				t.Fatal(err)
			}
			if err := os.WriteFile(filepath.Join(f.state, microsoftPinStopping), []byte(test.mode), 0600); err != nil {
				t.Fatal(err)
			}
			home, err := microsoftPinOpenHome(f.home)
			if err != nil {
				t.Fatal(err)
			}
			defer unix.Close(home)
			rel := j.Entries[1].Path
			opened, err := os.OpenFile(filepath.Join(f.dest, rel), os.O_WRONLY, 0)
			if err != nil {
				t.Fatal(err)
			}
			defer opened.Close()
			recovery := filepath.Join(f.home, "cloud", microsoftPinStoppedCopy(f.quote.destination, j.Nonce))
			if test.isolated {
				if err := os.Rename(f.dest, recovery); err != nil {
					t.Fatal(err)
				}
				// A later occupant at the old name is not part of this pin.
				if err := os.Mkdir(f.dest, 0700); err != nil {
					t.Fatal(err)
				}
			}
			if got, err := microsoftPinWorkConfirmation(state); err != nil || !got.same(p) {
				t.Fatalf("could not resume detached stop: %v", err)
			}
			m := &microsoft{} // No adapter or credentials: completion is local only.
			if err := m.microsoftPinFinishStop(t.Context(), Env{}, f.quote.key, p, test.mode, microsoftPinSharedDisk, home, state, func(error, *microsoftPinPassSummary) {}); err != nil {
				t.Fatal(err)
			}
			if _, err := opened.WriteString("late edit"); err != nil {
				t.Fatal(err)
			}
			if _, err := microsoftPinWorkConfirmation(state); !errors.Is(err, unix.ENOENT) {
				t.Fatal("finished stop has work to resume", err)
			}
			if test.mode == microsoftPinStopRemove {
				microsoftPinTestAssertBytes(t, filepath.Join(recovery, rel), "late edit")
				if _, err := os.Stat(filepath.Join(f.dest, rel)); !errors.Is(err, os.ErrNotExist) {
					t.Fatal("removed pin still at managed path", err)
				}
				if test.isolated {
					if _, err := os.Stat(f.dest); err != nil {
						t.Fatal("restart removed a new occupant", err)
					}
				}
			} else {
				microsoftPinTestAssertBytes(t, filepath.Join(f.dest, rel), "late edit")
				if _, err := os.Stat(recovery); !errors.Is(err, os.ErrNotExist) {
					t.Fatal("keep unexpectedly moved files", err)
				}
			}
		})
	}
}
