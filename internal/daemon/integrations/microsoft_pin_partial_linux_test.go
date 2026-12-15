package integrations

import (
	"context"
	"crypto/sha256"
	"errors"
	"io"
	"os"
	"path/filepath"
	"testing"
)

func TestMicrosoftPinPartialResume(t *testing.T) {
	for _, change := range []string{"none", "version", "tenant", "staged bytes", "swapped completed files"} {
		t.Run(change, func(t *testing.T) {
			f := microsoftPinTestCopy(t)
			items := microsoftPinCopyItems()
			size := uint64(3)
			items["later"] = microsoftPinItem{id: "later", parentID: "sub", kind: microsoftPinFile, name: "Z.txt", etag: `"v1"`, size: &size}
			if change == "swapped completed files" {
				items["earlier"] = microsoftPinItem{id: "earlier", parentID: "sub", kind: microsoftPinFile, name: "A.txt", etag: `"v1"`, size: &size}
			}
			plan, err := microsoftPinQuotePlan(t.Context(), "selected", items)
			if err != nil {
				t.Fatal(err)
			}
			f.quote.plan = plan
			publish := func(fn func() error) error { return fn() }
			if err := f.run(t.Context(), func(item microsoftPinItem, w io.Writer) ([32]byte, error) {
				switch item.id {
				case "file":
					return microsoftPinTestDownload(item, w)
				case "earlier":
					_, err := io.WriteString(w, "ghi")
					return sha256.Sum256([]byte("ghi")), err
				}
				_, _ = io.WriteString(w, "a")
				return [32]byte{}, context.Canceled
			}, publish); !errors.Is(err, context.Canceled) {
				t.Fatal("expected partial copy", err)
			}
			var expected error
			switch change {
			case "version":
				e := items["file"]
				e.etag = `"v2"`
				items["file"] = e
				f.quote.plan, err = microsoftPinQuotePlan(t.Context(), "selected", items)
				if err != nil {
					t.Fatal(err)
				}
				expected = errMicrosoftPinChanged
			case "tenant":
				f.quote.binding.app.TenantID = "other"
				expected = errMicrosoftPinChanged
			case "staged bytes":
				if err := os.WriteFile(filepath.Join(f.stage(t), "Sub", "Work.txt"), []byte("xyz"), 0600); err != nil {
					t.Fatal(err)
				}
				expected = errMicrosoftPinLocal
			case "swapped completed files":
				sub := filepath.Join(f.stage(t), "Sub")
				for _, rename := range [][2]string{{"A.txt", "swap"}, {"Work.txt", "A.txt"}, {"swap", "Work.txt"}} {
					if err := os.Rename(filepath.Join(sub, rename[0]), filepath.Join(sub, rename[1])); err != nil {
						t.Fatal(err)
					}
				}
				expected = errMicrosoftPinLocal
			}
			const block = 4096
			room := plan.allocation(block) - plan.entries[0].allocation(block) - plan.entries[1].allocation(block)
			err = microsoftPinCopy(t.Context(), f.home, f.quote, func(int) (uint64, uint64, error) {
				return room, block, nil
			}, func(item microsoftPinItem, w io.Writer) ([32]byte, error) {
				if change != "none" || item.id != "later" {
					t.Fatal("unexpected download", item.id)
				}
				_, err := io.WriteString(w, "def")
				return sha256.Sum256([]byte("def")), err
			}, publish)
			if !errors.Is(err, expected) {
				t.Fatalf("resume = %v, want %v", err, expected)
			}
			if expected != nil {
				if _, err := os.Lstat(f.dest); !errors.Is(err, os.ErrNotExist) {
					t.Fatal("changed resume published", err)
				}
				return
			}
			for name, want := range map[string]string{"Work.txt": "abc", "Z.txt": "def"} {
				if b, err := os.ReadFile(filepath.Join(f.dest, "Sub", name)); err != nil || string(b) != want {
					t.Fatalf("%s = %q, %v", name, b, err)
				}
			}
		})
	}
}
