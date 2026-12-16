package integrations

import (
	"errors"
	"io"
	"os"
	"path/filepath"
	"testing"

	"golang.org/x/sys/unix"
)

// Run as a non-root UID with a 1 MiB hard block quota on a disposable
// filesystem, and TMPDIR pointing at a private directory on that filesystem.
func TestMicrosoftPinKernelQuota(t *testing.T) {
	if os.Getenv("OH_TEST_MICROSOFT_PIN_KERNEL_QUOTA") != "1" {
		t.Skip("requires a disposable user-quota filesystem")
	}
	if unix.Geteuid() == 0 {
		t.Fatal("root bypasses the user quota")
	}
	f := microsoftPinTestCopy(t)
	home, err := microsoftPinOpenHome(f.home)
	if err != nil {
		t.Fatal(err)
	}
	defer unix.Close(home)
	space := func(fd int) (uint64, uint64, error) { return microsoftPinHomeSpace(fd, microsoftPinQuotaRequired) }
	room, _, err := space(home)
	free, _, sharedErr := microsoftPinHomeSpace(home, microsoftPinSharedDisk)
	if err != nil || sharedErr != nil || room > 1<<20 || free <= 2<<20 {
		t.Fatalf("need a 1 MiB quota and ample free space: quota=%d free=%d errors=%v, %v", room, free, err, sharedErr)
	}
	quote := func() microsoftPinQuote {
		q, err := microsoftPinQuoteRoom(t.Context(), f.home, f.quote.key, f.quote.binding, f.quote.plan, microsoftPinQuotaRequired)
		if err != nil {
			t.Fatal(err)
		}
		return q
	}
	q := quote()
	if q.room < q.additional {
		t.Fatal("copy should initially fit")
	}
	fillerPath := filepath.Join(f.home, "quota-filler")
	commit := func(publish func() error) error { return publish() }
	err = microsoftPinCopy(t.Context(), f.home, q, space, func(item microsoftPinItem, w io.Writer) ([32]byte, error) {
		// Consume the remaining quota after admission, before payload I/O.
		filler, err := os.OpenFile(fillerPath, os.O_CREATE|os.O_EXCL|os.O_WRONLY, 0600)
		if err != nil {
			t.Fatal(err)
		}
		defer filler.Close()
		remaining, block, err := space(home)
		if err != nil || remaining < block {
			t.Fatalf("no quota left to consume: %d, %v", remaining, err)
		}
		if err := unix.Fallocate(int(filler.Fd()), 0, 0, int64(remaining/block*block)); err != nil {
			t.Fatal(err)
		}
		return microsoftPinTestDownload(item, w)
	}, commit)
	if !errors.Is(err, unix.EDQUOT) || microsoftPinStatusIssue(err) != "space" {
		t.Fatalf("wanted a real quota refusal mapped to space, got %v", err)
	}
	if _, err := os.Lstat(f.dest); !errors.Is(err, os.ErrNotExist) {
		t.Fatalf("quota failure published an incomplete tree: %v", err)
	}
	if full := quote(); full.room >= full.additional {
		t.Fatalf("quote missed exhausted quota: %d free, %d needed", full.room, full.additional)
	}
	if err := os.Remove(fillerPath); err != nil {
		t.Fatal(err)
	}
	if err := microsoftPinCopy(t.Context(), f.home, q, space, microsoftPinTestDownload, commit); err != nil {
		t.Fatal("copy did not resume after freeing quota:", err)
	}
	microsoftPinTestAssertBytes(t, filepath.Join(f.dest, "Sub", "Work.txt"), "abc")
}
