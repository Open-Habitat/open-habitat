package integrations

import (
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"io"
	"os"
	"path/filepath"
	"strings"
	"testing"

	"golang.org/x/sys/unix"
)

func microsoftPinTestFetched(t *testing.T, f microsoftPinCopyFixture, body string) (string, microsoftFetchReceipt) {
	t.Helper()
	rel := microsoftFetchRoot(f.quote.key) + "/library/Work alternate.txt"
	source := filepath.Join(f.home, rel)
	if err := os.MkdirAll(filepath.Dir(source), 0755); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(source, []byte(body), 0600); err != nil {
		t.Fatal(err)
	}
	sum := sha256.Sum256([]byte(body))
	r := microsoftFetchReceipt{Identity: microsoftFetchIdentity(f.quote.key, f.quote.binding), Local: f.quote.binding.local,
		Drive: "drive", Item: "file", Path: rel, ETag: `"v1"`, Size: uint64(len(body)), Digest: hex.EncodeToString(sum[:])}
	data, err := json.Marshal(r)
	if err != nil {
		t.Fatal(err)
	}
	if err := unix.Setxattr(source, microsoftFetchXattr, data, unix.XATTR_CREATE); err != nil {
		t.Fatal(err)
	}
	return source, r
}

func TestMicrosoftPinReuseSurvivesInterruptedCopy(t *testing.T) {
	f := microsoftPinTestCopy(t)
	source, r := microsoftPinTestFetched(t, f, "abc")
	before, err := os.Stat(source)
	if err != nil {
		t.Fatal(err)
	}
	items := microsoftPinCopyItems()
	size := uint64(3)
	items["later"] = microsoftPinItem{id: "later", parentID: "sub", kind: microsoftPinFile, name: "Z.txt", etag: `"v1"`, size: &size}
	f.quote.plan, err = microsoftPinQuotePlan(t.Context(), "selected", items)
	if err != nil {
		t.Fatal(err)
	}
	home, err := microsoftPinOpenHome(f.home)
	if err != nil {
		t.Fatal(err)
	}
	defer unix.Close(home)
	f.quote.reuse = microsoftPinFindReuse(t.Context(), home, f.quote)
	if got := f.quote.reuse["file"]; got != r {
		t.Fatalf("alternate named download not recognized: %#v", got)
	}
	publish := func(fn func() error) error { return fn() }
	stop := errors.New("interrupted before move")
	err = f.run(t.Context(), func(item microsoftPinItem, w io.Writer) ([32]byte, error) {
		if item.id != "later" {
			t.Fatalf("unexpected first transfer %s", item.id)
		}
		return [32]byte{}, stop
	}, publish)
	if !errors.Is(err, stop) {
		t.Fatal(err)
	}
	if _, err := os.Stat(source); err != nil {
		t.Fatal("an in-progress cloud download hid the fetched file", err)
	}
	err = microsoftPinCopy(t.Context(), f.home, f.quote, func(fd int) (uint64, uint64, error) {
		if _, err := os.Lstat(source); errors.Is(err, os.ErrNotExist) {
			return 0, 4096, stop // stage moved; ready journal not written
		}
		return microsoftPinHomeSpace(fd, microsoftPinSharedDisk)
	}, func(item microsoftPinItem, w io.Writer) ([32]byte, error) {
		if item.id != "later" {
			t.Fatalf("unexpected fetch of %s", item.id)
		}
		_, err := io.WriteString(w, "def")
		return sha256.Sum256([]byte("def")), err
	}, publish)
	if !errors.Is(err, stop) {
		t.Fatal("expected interruption after move", err)
	}
	if err := f.run(t.Context(), func(item microsoftPinItem, w io.Writer) ([32]byte, error) {
		t.Fatalf("redownloaded %s", item.id)
		return [32]byte{}, nil
	}, publish); err != nil {
		t.Fatal(err)
	}
	final, err := os.Stat(filepath.Join(f.dest, "Sub", "Work.txt"))
	if err != nil || !os.SameFile(before, final) {
		t.Fatalf("expected the original fetched inode in the published pin, got %v", err)
	}
}

func TestMicrosoftPinReuseRestoresLateEditOnResume(t *testing.T) {
	f := microsoftPinTestCopy(t)
	source, r := microsoftPinTestFetched(t, f, "abc")
	f.quote.reuse = map[string]microsoftFetchReceipt{"file": r}
	editor, err := os.OpenFile(source, os.O_WRONLY, 0)
	if err != nil {
		t.Fatal(err)
	}
	defer editor.Close()
	publish := func(fn func() error) error { return fn() }
	stop := errors.New("interrupted before ready journal")
	err = microsoftPinCopy(t.Context(), f.home, f.quote, func(fd int) (uint64, uint64, error) {
		if _, err := os.Stat(source); errors.Is(err, os.ErrNotExist) {
			return 0, 4096, stop
		}
		return microsoftPinHomeSpace(fd, microsoftPinSharedDisk)
	}, microsoftPinTestDownload, publish)
	if !errors.Is(err, stop) {
		t.Fatal("could not interrupt move", err)
	}
	if _, err := editor.WriteString("edit"); err != nil {
		t.Fatal(err)
	}
	if err := f.run(t.Context(), microsoftPinTestDownload, publish); err != nil {
		t.Fatal("resume could not separate the local edit", err)
	}
	for path, want := range map[string]string{source: "edit", filepath.Join(f.dest, "Sub", "Work.txt"): "abc"} {
		if data, err := os.ReadFile(path); err != nil || string(data) != want {
			t.Fatalf("got %q, want %q (%v)", data, want, err)
		}
	}
}

func TestMicrosoftPinReuseCreditsRoomOnlyWhileVerified(t *testing.T) {
	f := microsoftPinTestCopy(t)
	body := strings.Repeat("a", 32<<10)
	source, r := microsoftPinTestFetched(t, f, body)
	items := microsoftPinCopyItems()
	item := items["file"]
	item.size = &r.Size
	items["file"] = item
	var err error
	f.quote.plan, err = microsoftPinQuotePlan(t.Context(), "selected", items)
	if err != nil {
		t.Fatal(err)
	}
	home, err := microsoftPinOpenHome(f.home)
	if err != nil {
		t.Fatal(err)
	}
	defer unix.Close(home)
	f.quote.reuse = microsoftPinFindReuse(t.Context(), home, f.quote)
	const block = 4096
	room, reused := f.quote.plan.reuseAllocation(block, f.quote.reuse)
	if reused != r.Size || room >= f.quote.plan.allocation(block) {
		t.Fatalf("quoted reuse %d and additional space %d", reused, room)
	}
	space := func(int) (uint64, uint64, error) { return room, block, nil }
	if _, err := microsoftPinAdmit(t.Context(), home, f.quote, space); err != nil {
		t.Fatal("verified reuse should fit", err)
	}
	if err := os.WriteFile(source, []byte("b"+body[1:]), 0600); err != nil {
		t.Fatal(err)
	}
	if _, err := microsoftPinAdmit(t.Context(), home, f.quote, space); !errors.Is(err, errMicrosoftPinRoom) {
		t.Fatalf("same-length edit did not revoke allocation credit: %v", err)
	}
}

func TestMicrosoftPinFetchEditedOrUnprovenStaysSeparate(t *testing.T) {
	for _, change := range []string{"edit", "different tenant", "moved path", "no receipt", "read-only", "not private"} {
		t.Run(change, func(t *testing.T) {
			f := microsoftPinTestCopy(t)
			source, r := microsoftPinTestFetched(t, f, "abc")
			expected := "abc"
			switch change {
			case "edit":
				expected = "edit"
				if err := os.WriteFile(source, []byte(expected), 0600); err != nil {
					t.Fatal(err)
				}
			case "different tenant":
				f.quote.binding.app.TenantID = "other"
			case "moved path":
				if err := os.Rename(source, source+" renamed"); err != nil {
					t.Fatal(err)
				}
				source += " renamed"
			case "no receipt":
				if err := unix.Removexattr(source, microsoftFetchXattr); err != nil {
					t.Fatal(err)
				}
			case "read-only", "not private":
				mode := os.FileMode(0400)
				if change == "not private" {
					mode = 0644
				}
				if err := os.Chmod(source, mode); err != nil {
					t.Fatal(err)
				}
			}
			// Simulate the change after quoting the original verified source.
			f.quote.reuse = map[string]microsoftFetchReceipt{"file": r}
			if err := f.run(t.Context(), microsoftPinTestDownload, func(publish func() error) error { return publish() }); err != nil {
				t.Fatal(err)
			}
			if b, err := os.ReadFile(source); err != nil || string(b) != expected {
				t.Fatalf("source was not preserved: %q, %v", b, err)
			}
			if b, err := os.ReadFile(filepath.Join(f.dest, "Sub", "Work.txt")); err != nil || string(b) != "abc" {
				t.Fatalf("pin did not fetch the cloud version: %q, %v", b, err)
			}
		})
	}
}
