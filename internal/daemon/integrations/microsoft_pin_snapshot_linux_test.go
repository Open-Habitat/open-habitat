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
	pinTestDrive   = pinTestItem("root", "", microsoftPinFolder)
	pinTestFolder  = pinTestItem("pin", "root", microsoftPinFolder)
	pinTestOutside = pinTestItem("outside", "root", microsoftPinFolder)
)

func pinTestItem(id, parent string, kind microsoftPinItemKind) microsoftPinItem {
	return microsoftPinItem{id: id, parentID: parent, kind: kind}
}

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
			pinTestItem("child", "moved-in", microsoftPinFile),
			pinTestItem("moved-in", "outside", microsoftPinFolder),
			pinTestItem("moved-out", "pin", microsoftPinFolder),
			pinTestItem("other-child", "moved-out", microsoftPinFile),
			pinTestItem("deleted", "pin", microsoftPinFile),
		}},
		microsoftPinPage{}, // an empty intermediate page still has a next page
		microsoftPinPage{terminal: true, items: []microsoftPinItem{
			pinTestDrive, pinTestFolder, pinTestOutside,
			pinTestItem("outside-shortcut", "outside", microsoftPinUnsupported),
			pinTestItem("moved-in", "pin", microsoftPinFolder),
			pinTestItem("moved-out", "outside", microsoftPinFolder),
			pinTestItem("deleted", "", microsoftPinDeleted),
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
		{"pin disappeared", []microsoftPinItem{pinTestItem("pin", "", microsoftPinDeleted)}},
		{"root disappeared", []microsoftPinItem{pinTestItem("root", "", microsoftPinDeleted)}},
		{"pin beneath missing parent", []microsoftPinItem{pinTestItem("pin", "missing", microsoftPinFolder)}},
		{"pin beneath deleted parent", []microsoftPinItem{pinTestItem("pin", "outside", microsoftPinFolder), pinTestItem("outside", "", microsoftPinDeleted)}},
		{"live orphan could be in pin", []microsoftPinItem{pinTestItem("orphan", "missing", microsoftPinFile)}},
		{"cycle includes selected", []microsoftPinItem{pinTestItem("pin", "cycle", microsoftPinFolder), pinTestItem("cycle", "pin", microsoftPinFolder)}},
		{"shortcut in pin", []microsoftPinItem{pinTestItem("shortcut", "pin", microsoftPinUnsupported)}},
		{"file used as parent", []microsoftPinItem{pinTestItem("file", "pin", microsoftPinFile), pinTestItem("child", "file", microsoftPinFile)}},
		{"empty item id", []microsoftPinItem{pinTestItem("", "pin", microsoftPinFile)}},
		{"unknown item kind", []microsoftPinItem{pinTestItem("odd", "pin", 0)}},
		{"second parentless item", []microsoftPinItem{pinTestItem("stray", "", microsoftPinFolder)}},
		{"self parent", []microsoftPinItem{pinTestItem("loop", "loop", microsoftPinFolder)}},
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
		items = append(items, pinTestItem(id, parent, microsoftPinFolder))
		parent = id
	}
	got, err := microsoftPinSnapshot(t.Context(), "root", "pin", 1, len(items), pinTestPages(microsoftPinPage{items: items, terminal: true}))
	if err != nil || len(got) != len(items)-1 {
		t.Fatalf("expected all descendants, got %d, %v", len(got), err)
	}
}
