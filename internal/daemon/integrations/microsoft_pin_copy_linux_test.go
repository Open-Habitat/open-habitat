package integrations

import (
	"context"
	"crypto/sha256"
	"errors"
	"io"
	"os"
	"path/filepath"
	"testing"

	"golang.org/x/sys/unix"
)

func microsoftPinCopyItems() map[string]microsoftPinItem {
	size := uint64(3)
	return map[string]microsoftPinItem{
		"selected": {id: "selected", kind: microsoftPinFolder},
		"sub":      {id: "sub", parentID: "selected", kind: microsoftPinFolder, name: "Sub"},
		"file":     {id: "file", parentID: "sub", kind: microsoftPinFile, name: "Work.txt", etag: `"v1"`, size: &size},
	}
}

func TestMicrosoftPinQuotePlan(t *testing.T) {
	plan, err := microsoftPinQuotePlan(t.Context(), "selected", microsoftPinCopyItems())
	if err != nil || len(plan.entries) != 2 || plan.files != 1 || plan.bytes != 3 || plan.entries[1].Path != "Sub/Work.txt" || plan.allocation(4096) < 3+4096 {
		t.Fatalf("bad quote: %+v, %v", plan, err)
	}
	again, err := microsoftPinQuotePlan(t.Context(), "selected", microsoftPinCopyItems())
	if err != nil || again.fingerprint != plan.fingerprint {
		t.Fatal("quote is not deterministic", err)
	}
	items := microsoftPinCopyItems()
	file := items["file"]
	file.etag = `"v2"`
	items["file"] = file
	changed, err := microsoftPinQuotePlan(t.Context(), "selected", items)
	if err != nil || changed.fingerprint == plan.fingerprint {
		t.Fatal("changed version must invalidate the quote", err)
	}
	for _, name := range []string{"../outside", "a/b", `a\b`, "bad\x00", "a.", ".", "..", "ｓｕｂ", "SUB", "trailing "} {
		items := microsoftPinCopyItems()
		items["other"] = microsoftPinItem{id: "other", parentID: "selected", kind: microsoftPinFolder, name: name}
		if result, err := microsoftPinQuotePlan(t.Context(), "selected", items); !errors.Is(err, errMicrosoftPinNames) || len(result.entries) != 0 {
			t.Fatalf("%q: got %v, %v", name, result, err)
		}
	}
	for _, size := range []*uint64{nil, new(uint64)} {
		if size != nil {
			*size = microsoftPinDownloadLimit + 1
		}
		items := microsoftPinCopyItems()
		file := items["file"]
		file.size = size
		items["file"] = file
		if _, err := microsoftPinQuotePlan(t.Context(), "selected", items); !errors.Is(err, errMicrosoftPinIncomplete) {
			t.Fatal("admitted uncopyable file", err)
		}
	}
}

func TestMicrosoftPinOffersFittingImmediateChildren(t *testing.T) {
	ctx := t.Context()
	items := microsoftPinCopyItems()
	items["large"] = microsoftPinItem{id: "large", parentID: "selected", kind: microsoftPinFolder, name: "Sub Extra"}
	large := uint64(64 << 10)
	items["large-file"] = microsoftPinItem{id: "large-file", parentID: "large", kind: microsoftPinFile, name: "Large.txt", etag: `"v1"`, size: &large}
	plan, err := microsoftPinQuotePlan(ctx, "selected", items)
	if err != nil {
		t.Fatal(err)
	}
	delete(items, "selected")
	delete(items, "large")
	delete(items, "large-file")
	child, err := microsoftPinQuotePlan(ctx, "sub", items)
	if err != nil {
		t.Fatal(err)
	}
	const block = 4096
	room := child.allocation(block)
	got, err := plan.fittingChildren(ctx, room, block)
	if err != nil || len(got) != 1 || got[0] != (microsoftPinChildQuote{"sub", "Sub", 1, 3, room}) {
		t.Fatalf("fitting = %+v, %v", got, err)
	}
	if got, err := plan.fittingChildren(ctx, room-1, block); err != nil || len(got) != 0 {
		t.Fatalf("over-budget offer: %+v, %v", got, err)
	}
}

type microsoftPinCopyFixture struct {
	quote             microsoftPinQuote
	home, dest, state string
}

func microsoftPinTestCopy(t *testing.T) microsoftPinCopyFixture {
	t.Helper()
	home := t.TempDir()
	key := "person@example.test"
	plan, err := microsoftPinQuotePlan(t.Context(), "selected", microsoftPinCopyItems())
	if err != nil {
		t.Fatal(err)
	}
	name := microsoftPinDestination(key)
	return microsoftPinCopyFixture{
		quote: microsoftPinQuote{key: key, binding: microsoftPinBinding{app: MicrosoftApp{ClientID: "app", TenantID: "tenant-a"},
			level: LevelFull, home: "home-account", local: "local-account", drive: "drive", folder: "selected"}, plan: plan, destination: name},
		home: home, dest: filepath.Join(home, "cloud", name), state: filepath.Join(home, ".local/state/open-habitat/microsoft-pins", name),
	}
}

func (f microsoftPinCopyFixture) stage(t *testing.T) string {
	t.Helper()
	fd, err := unix.Open(f.state, unix.O_RDONLY|unix.O_DIRECTORY|unix.O_CLOEXEC, 0)
	if err != nil {
		t.Fatal(err)
	}
	defer unix.Close(fd)
	i, err := microsoftPinReadIntent(fd)
	if err != nil {
		t.Fatal(err)
	}
	return filepath.Join(f.state, microsoftPinStageName(i.Nonce))
}

func (f microsoftPinCopyFixture) run(ctx context.Context, dl func(microsoftPinItem, io.Writer) ([32]byte, error), commit func(func() error) error) error {
	return microsoftPinCopy(ctx, f.home, f.quote, func(fd int) (uint64, uint64, error) {
		return microsoftPinHomeSpace(fd, microsoftPinSharedDisk)
	}, dl, commit)
}

func microsoftPinTestDownload(item microsoftPinItem, w io.Writer) ([32]byte, error) {
	if item.id != "file" || item.parentID != "sub" || item.etag != `"v1"` || *item.size != 3 {
		return [32]byte{}, errors.New("wrong file selector")
	}
	_, err := io.WriteString(w, "abc")
	return sha256.Sum256([]byte("abc")), err
}

func TestMicrosoftPinReadyPublicationAndRestart(t *testing.T) {
	f := microsoftPinTestCopy(t)
	stopped := errors.New("interrupted before rename")
	if err := f.run(t.Context(), microsoftPinTestDownload, func(func() error) error { return stopped }); !errors.Is(err, stopped) {
		t.Fatal(err)
	}
	if _, err := os.Lstat(f.dest); !errors.Is(err, os.ErrNotExist) {
		t.Fatal("ready must not mean published", err)
	}
	noDownload := func(microsoftPinItem, io.Writer) ([32]byte, error) {
		t.Fatal("a ready or published tree must not be downloaded again")
		return [32]byte{}, nil
	}
	otherTenant := f
	otherTenant.quote.binding.app.TenantID = "tenant-b"
	if err := otherTenant.run(t.Context(), noDownload, func(publish func() error) error { return publish() }); !errors.Is(err, errMicrosoftPinChanged) {
		t.Fatal("same address, other tenant adopted old journal", err)
	}
	if err := f.run(t.Context(), noDownload, func(publish func() error) error { return publish() }); err != nil {
		t.Fatal("restart could not publish ready tree", err)
	}
	file := filepath.Join(f.dest, "Sub", "Work.txt")
	if got, err := os.ReadFile(file); err != nil || string(got) != "abc" {
		t.Fatalf("published bytes: %q, %v", got, err)
	}
	if _, err := os.Stat(f.stage(t)); !errors.Is(err, os.ErrNotExist) {
		t.Fatal("publication did not move stage", err)
	}
	if err := os.WriteFile(file, []byte("edited"), 0600); err != nil {
		t.Fatal(err)
	}
	noRoom := func(int) (uint64, uint64, error) { return 0, 4096, nil }
	if err := microsoftPinCopy(t.Context(), f.home, f.quote, noRoom, noDownload, func(func() error) error { return errors.New("published twice") }); err != nil {
		t.Fatal("cannot recover lost response after rename with full quota", err)
	}
	if got, err := os.ReadFile(file); err != nil || string(got) != "edited" {
		t.Fatalf("local edit lost: %q, %v", got, err)
	}
	if err := os.Rename(f.dest, f.dest+"-detached"); err != nil {
		t.Fatal(err)
	}
	if err := os.Mkdir(f.dest, 0700); err != nil {
		t.Fatal(err)
	}
	if err := f.run(t.Context(), noDownload, nil); !errors.Is(err, errMicrosoftPinLocal) {
		t.Fatal("existing ordinary directory adopted as pin", err)
	}
}

func TestMicrosoftPinPublicationDoesNotOverwriteRacingDestination(t *testing.T) {
	f := microsoftPinTestCopy(t)
	concurrent := filepath.Join(f.dest, "keep.txt")
	err := f.run(t.Context(), microsoftPinTestDownload, func(publish func() error) error {
		if err := os.Mkdir(f.dest, 0700); err != nil {
			t.Fatal(err)
		}
		if err := os.WriteFile(concurrent, []byte("local"), 0600); err != nil {
			t.Fatal(err)
		}
		return publish()
	})
	if !errors.Is(err, unix.EEXIST) {
		t.Fatal("destination should block publication", err)
	}
	if b, err := os.ReadFile(concurrent); err != nil || string(b) != "local" {
		t.Fatalf("destination clobbered: %q, %v", b, err)
	}
	if b, err := os.ReadFile(filepath.Join(f.stage(t), "Sub", "Work.txt")); err != nil || string(b) != "abc" {
		t.Fatalf("stage lost: %q, %v", b, err)
	}
}

func TestMicrosoftPinResumeRejectsModifiedStage(t *testing.T) {
	for _, change := range []string{"symlink", "hardlink", "fifo", "file edit", "unexpected file"} {
		t.Run(change, func(t *testing.T) {
			f := microsoftPinTestCopy(t)
			stopped := errors.New("stopped after ready")
			if err := f.run(t.Context(), microsoftPinTestDownload, func(func() error) error { return stopped }); !errors.Is(err, stopped) {
				t.Fatal(err)
			}
			file := filepath.Join(f.stage(t), "Sub", "Work.txt")
			outside := filepath.Join(f.home, "elsewhere")
			if err := os.WriteFile(outside, []byte("abc"), 0600); err != nil {
				t.Fatal(err)
			}
			var err error
			switch change {
			case "file edit":
				err = os.WriteFile(file, []byte("xyz"), 0600)
			case "unexpected file":
				err = os.WriteFile(file+".local", []byte("xyz"), 0600)
			default:
				if err := os.Remove(file); err != nil {
					t.Fatal(err)
				}
				switch change {
				case "symlink":
					err = os.Symlink(outside, file)
				case "hardlink":
					err = os.Link(outside, file)
				case "fifo":
					err = unix.Mkfifo(file, 0600)
				}
			}
			if err != nil {
				t.Fatal(err)
			}
			if err := f.run(t.Context(), nil, nil); err == nil {
				t.Fatal("published unsafe stage")
			}
			if _, err := os.Lstat(f.dest); !errors.Is(err, os.ErrNotExist) {
				t.Fatal("unsafe stage was moved", err)
			}
		})
	}
}

func TestMicrosoftPinCopyExclusiveAndQuotaFailurePreservesStage(t *testing.T) {
	f := microsoftPinTestCopy(t)
	downloading := make(chan struct{})
	unblock := make(chan struct{})
	result := make(chan error, 1)
	go func() {
		result <- f.run(t.Context(), func(_ microsoftPinItem, w io.Writer) ([32]byte, error) {
			close(downloading)
			<-unblock
			_, _ = io.WriteString(w, "a")
			return [32]byte{}, unix.EDQUOT
		}, nil)
	}()
	select {
	case err := <-result:
		t.Fatalf("copy did not start: %v", err)
	case <-downloading:
	}
	err := f.run(t.Context(), nil, nil)
	close(unblock)
	if !errors.Is(err, unix.EWOULDBLOCK) || !errors.Is(<-result, unix.EDQUOT) {
		t.Fatal("expected exclusive lock and a surfaced quota failure", err)
	}
	if _, err := os.Lstat(filepath.Join(f.stage(t), "Sub", "Work.txt")); !errors.Is(err, os.ErrNotExist) {
		t.Fatal("quota failure left a named partial file", err)
	}
	if _, err := os.Lstat(f.dest); !errors.Is(err, os.ErrNotExist) {
		t.Fatal("failed transfer published", err)
	}
	if err := f.run(t.Context(), microsoftPinTestDownload, func(publish func() error) error { return publish() }); err != nil {
		t.Fatal("cannot recover quota failure", err)
	}
}

func TestMicrosoftPinCloudDoesNotFollowSymlink(t *testing.T) {
	f := microsoftPinTestCopy(t)
	outside := t.TempDir()
	if err := os.Symlink(outside, filepath.Join(f.home, "cloud")); err != nil {
		t.Fatal(err)
	}
	if err := f.run(t.Context(), nil, nil); !errors.Is(err, unix.ELOOP) {
		t.Fatal("expected a refused symlink", err)
	}
	if names, err := os.ReadDir(outside); err != nil || len(names) != 0 {
		t.Fatal("wrote through symlink", names, err)
	}
}

func TestMicrosoftPinNotEnoughRoomDoesNotStartCopy(t *testing.T) {
	f := microsoftPinTestCopy(t)
	err := microsoftPinCopy(t.Context(), f.home, f.quote, func(int) (uint64, uint64, error) { return 0, 4096, nil }, nil, nil)
	if !errors.Is(err, errMicrosoftPinRoom) {
		t.Fatal("copy started without room", err)
	}
	if _, err := os.Lstat(filepath.Join(f.home, ".local")); !errors.Is(err, os.ErrNotExist) {
		t.Fatal("admission created local state without room", err)
	}
}

func TestMicrosoftPinQuotaPolicyDoesNotFallBack(t *testing.T) {
	fd, err := unix.Open("/dev/shm", unix.O_RDONLY|unix.O_DIRECTORY|unix.O_CLOEXEC, 0)
	if err != nil {
		t.Fatal(err)
	}
	defer unix.Close(fd)
	if _, _, err := microsoftPinHomeSpace(fd, microsoftPinSharedDisk); err != nil {
		t.Fatal("explicit shared disk should use available blocks", err)
	}
	for _, policy := range []microsoftPinQuotaPolicy{0, microsoftPinQuotaRequired} {
		if _, _, err := microsoftPinHomeSpace(fd, policy); !errors.Is(err, errMicrosoftPinRoomUnknown) {
			t.Fatalf("policy %d admitted copy without a usable quota: %v", policy, err)
		}
	}
}
