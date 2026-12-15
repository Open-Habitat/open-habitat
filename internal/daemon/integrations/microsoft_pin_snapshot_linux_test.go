package integrations

import (
	"context"
	"errors"
	"fmt"
	stdmaps "maps"
	"slices"
	"testing"
)

var (
	pinTestDrive   = microsoftPinItem{"root", "", microsoftPinFolder}
	pinTestFolder  = microsoftPinItem{"pin", "root", microsoftPinFolder}
	pinTestOutside = microsoftPinItem{"outside", "root", microsoftPinFolder}
)

func pinTestPages(pages ...microsoftPinPage) func(context.Context) (microsoftPinPage, error) {
	return func(context.Context) (microsoftPinPage, error) {
		if len(pages) == 0 {
			return microsoftPinPage{}, errors.New("synthetic Graph feed interrupted")
		}
		page := pages[0]
		pages = pages[1:]
		return page, nil
	}
}

func TestMicrosoftPinSnapshotFoldsFullDriveBeforeResolvingAncestry(t *testing.T) {
	got, err := microsoftPinSnapshot(t.Context(), "root", "pin", 3, 12, pinTestPages(
		microsoftPinPage{items: []microsoftPinItem{
			{"child", "moved-in", microsoftPinFile},
			{"moved-in", "outside", microsoftPinFolder},
			{"moved-out", "pin", microsoftPinFolder},
			{"other-child", "moved-out", microsoftPinFile},
			{"deleted", "pin", microsoftPinFile},
		}},
		microsoftPinPage{}, // an empty intermediate page still has a next page
		microsoftPinPage{terminal: true, items: []microsoftPinItem{
			pinTestDrive, pinTestFolder, pinTestOutside,
			{"outside-shortcut", "outside", microsoftPinUnsupported},
			{"moved-in", "pin", microsoftPinFolder},
			{"moved-out", "outside", microsoftPinFolder},
			{"deleted", "", microsoftPinDeleted},
		}},
	))
	if err != nil {
		t.Fatal(err)
	}
	if keys := slices.Sorted(stdmaps.Keys(got)); !slices.Equal(keys, []string{"child", "moved-in", "pin"}) {
		t.Fatalf("membership = %v", keys)
	}
	if got["moved-in"].parentID != "pin" {
		t.Fatal("snapshot retained the old parent")
	}
}

func TestMicrosoftPinSnapshotRefusesAmbiguousAncestry(t *testing.T) {
	for _, tc := range []struct {
		name string
		more []microsoftPinItem
	}{
		{"pin disappeared", []microsoftPinItem{{"pin", "", microsoftPinDeleted}}},
		{"root disappeared", []microsoftPinItem{{"root", "", microsoftPinDeleted}}},
		{"pin beneath missing parent", []microsoftPinItem{{"pin", "missing", microsoftPinFolder}}},
		{"pin beneath deleted parent", []microsoftPinItem{{"pin", "outside", microsoftPinFolder}, {"outside", "", microsoftPinDeleted}}},
		{"live orphan could be in pin", []microsoftPinItem{{"orphan", "missing", microsoftPinFile}}},
		{"cycle includes selected", []microsoftPinItem{{"pin", "cycle", microsoftPinFolder}, {"cycle", "pin", microsoftPinFolder}}},
		{"shortcut in pin", []microsoftPinItem{{"shortcut", "pin", microsoftPinUnsupported}}},
		{"file used as parent", []microsoftPinItem{{"file", "pin", microsoftPinFile}, {"child", "file", microsoftPinFile}}},
		{"empty item id", []microsoftPinItem{{"", "pin", microsoftPinFile}}},
		{"unknown item kind", []microsoftPinItem{{"odd", "pin", 0}}},
		{"second parentless item", []microsoftPinItem{{"stray", "", microsoftPinFolder}}},
		{"self parent", []microsoftPinItem{{"loop", "loop", microsoftPinFolder}}},
	} {
		t.Run(tc.name, func(t *testing.T) {
			items := append([]microsoftPinItem{pinTestDrive, pinTestFolder, pinTestOutside}, tc.more...)
			got, err := microsoftPinSnapshot(t.Context(), "root", "pin", 1, 10, pinTestPages(microsoftPinPage{items: items, terminal: true}))
			if got != nil || !errors.Is(err, errMicrosoftPinIncomplete) {
				t.Fatalf("expected incomplete inventory, got %v, %v", got, err)
			}
		})
	}
}

func TestMicrosoftPinSnapshotDoesNotReturnPartialInventory(t *testing.T) {
	first := microsoftPinPage{items: []microsoftPinItem{pinTestDrive, pinTestFolder}}
	last := microsoftPinPage{items: []microsoftPinItem{pinTestFolder}, terminal: true}
	for _, budget := range [][2]int{{1, 9}, {2, 2}} {
		got, err := microsoftPinSnapshot(t.Context(), "root", "pin", budget[0], budget[1], pinTestPages(first, last))
		if got != nil || !errors.Is(err, errMicrosoftPinScanLimit) {
			t.Fatalf("budget %v: got %v, %v", budget, got, err)
		}
	}
	gone := errors.New("synthetic delta HTTP 410")
	calls := 0
	got, err := microsoftPinSnapshot(t.Context(), "root", "pin", 2, 9, func(context.Context) (microsoftPinPage, error) {
		calls++
		if calls == 1 {
			return first, nil
		}
		return microsoftPinPage{}, gone
	})
	if got != nil || !errors.Is(err, gone) {
		t.Fatalf("expired scan: got %v, %v", got, err)
	}
	ctx, cancel := context.WithCancel(t.Context())
	defer cancel()
	got, err = microsoftPinSnapshot(ctx, "root", "pin", 2, 9, func(context.Context) (microsoftPinPage, error) {
		cancel()
		first.terminal = true
		return first, nil
	})
	if got != nil || !errors.Is(err, context.Canceled) {
		t.Fatalf("cancelled scan: got %v, %v", got, err)
	}
}

func TestMicrosoftPinSnapshotDeepTree(t *testing.T) {
	items := []microsoftPinItem{pinTestDrive, pinTestFolder}
	parent := "pin"
	for i := range 10_000 {
		id := fmt.Sprintf("folder-%d", i)
		items = append(items, microsoftPinItem{id, parent, microsoftPinFolder})
		parent = id
	}
	got, err := microsoftPinSnapshot(t.Context(), "root", "pin", 1, len(items), pinTestPages(microsoftPinPage{items: items, terminal: true}))
	if err != nil || len(got) != len(items)-1 {
		t.Fatalf("expected all descendants, got %d, %v", len(got), err)
	}
}
