package integrations

import (
	"context"
	"errors"
)

var (
	errMicrosoftPinIncomplete = errors.New("Microsoft folder inventory is incomplete")
	errMicrosoftPinScanLimit  = errors.New("Microsoft folder inventory exceeded its scan budget")
)

type microsoftPinItemKind uint8

const (
	microsoftPinFile microsoftPinItemKind = iota + 1
	microsoftPinFolder
	microsoftPinDeleted
	microsoftPinUnsupported // e.g. a shortcut to another drive, never followed
)

// IDs refer to one drive. The transport must reject foreign parent references
// and map remote items to unsupported, not to ordinary folders. Neither display
// paths nor names are evidence of membership.
type microsoftPinItem struct {
	id, parentID string
	kind         microsoftPinItemKind
	name, etag   string  // metadata, not approved filesystem components
	size         *uint64 // nil means unknown, not zero bytes
}

type microsoftPinPage struct {
	items    []microsoftPinItem
	terminal bool // transport observed a delta link and no next link
}

// microsoftPinSnapshot enumerates a full drive-root delta sequence, not an
// incremental response. next owns bounded network I/O and cursor validation;
// it must start without a saved cursor, because an incremental response can
// pass the structural checks below. Callers must bound retries: a structural
// error may recur on every scan. The result includes the selected folder; its
// parent is outside the result. Membership is not authorization for a later write.
func microsoftPinSnapshot(ctx context.Context, driveRoot, selected string, maxPages, maxRecords int, next func(context.Context) (microsoftPinPage, error)) (map[string]microsoftPinItem, error) {
	if driveRoot == "" || selected == "" || selected == driveRoot {
		return nil, errMicrosoftPinIncomplete
	}
	items := make(map[string]microsoftPinItem)
	for page := 0; page < maxPages; page++ {
		if err := ctx.Err(); err != nil {
			return nil, err
		}
		result, err := next(ctx)
		if err != nil {
			return nil, err
		}
		if len(result.items) > maxRecords {
			return nil, errMicrosoftPinScanLimit
		}
		maxRecords -= len(result.items) // repeated IDs still cost scan work
		for _, item := range result.items {
			if item.id == "" {
				return nil, errMicrosoftPinIncomplete
			}
			items[item.id] = item
		}
		if result.terminal {
			return microsoftPinMembers(ctx, items, driveRoot, selected)
		}
	}
	return nil, errMicrosoftPinScanLimit
}

type microsoftPinMembership uint8

const (
	microsoftPinVisiting microsoftPinMembership = iota + 1
	microsoftPinOutside
	microsoftPinInside
	microsoftPinAbsent
)

func microsoftPinMembers(ctx context.Context, items map[string]microsoftPinItem, driveRoot, selected string) (map[string]microsoftPinItem, error) {
	// Require positive evidence for both roots. In particular a tombstoned pin
	// or a pin under a deleted ancestor is not an empty synchronized folder.
	if root := items[driveRoot]; root.kind != microsoftPinFolder || root.parentID != "" || items[selected].kind != microsoftPinFolder {
		return nil, errMicrosoftPinIncomplete
	}
	membership := map[string]microsoftPinMembership{driveRoot: microsoftPinOutside}
	members := make(map[string]microsoftPinItem)
	// Memoize ancestry for linear work, without recursion on remote input.
	var trail []string
	for id := range items {
		if err := ctx.Err(); err != nil {
			return nil, err
		}
		trail = trail[:0]
		ancestor := id
		for membership[ancestor] == 0 {
			item, ok := items[ancestor]
			if !ok || item.kind < microsoftPinFile || item.kind > microsoftPinUnsupported {
				return nil, errMicrosoftPinIncomplete
			}
			if item.kind == microsoftPinDeleted {
				membership[ancestor] = microsoftPinAbsent
				break
			}
			parent := items[item.parentID]
			if parent.kind != microsoftPinFolder && parent.kind != microsoftPinDeleted {
				return nil, errMicrosoftPinIncomplete
			}
			membership[ancestor] = microsoftPinVisiting
			trail = append(trail, ancestor)
			ancestor = item.parentID
		}
		state := membership[ancestor]
		// A live item with a deleted ancestor is contradictory. Do not
		// turn ambiguous membership into evidence of removal.
		if state == microsoftPinVisiting || (state == microsoftPinAbsent && len(trail) != 0) {
			return nil, errMicrosoftPinIncomplete
		}
		for i := len(trail) - 1; i >= 0; i-- {
			id := trail[i]
			if id == selected {
				if state != microsoftPinOutside {
					return nil, errMicrosoftPinIncomplete
				}
				state = microsoftPinInside
			}
			if state == microsoftPinInside {
				item := items[id]
				if item.kind == microsoftPinUnsupported {
					return nil, errMicrosoftPinIncomplete
				}
				members[id] = item
			}
			membership[id] = state
		}
	}
	if err := ctx.Err(); err != nil {
		return nil, err
	}
	return members, nil
}
