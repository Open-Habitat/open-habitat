package integrations

import (
	"context"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"math"
	"sort"
	"strings"
	"unicode"
	"unicode/utf8"

	"github.com/open-habitat/open-habitat/internal/storagequota"
	"golang.org/x/sys/unix"
	"golang.org/x/text/cases"
	"golang.org/x/text/unicode/norm"
)

var (
	errMicrosoftPinNames       = errors.New("Microsoft folder has unsupported or ambiguous names")
	errMicrosoftPinRoom        = errors.New("Microsoft folder copy has insufficient home space")
	errMicrosoftPinRoomUnknown = errors.New("Microsoft folder copy cannot determine home space")
	errMicrosoftPinChanged     = errors.New("Microsoft folder changed after the copy was quoted")
)

// A zero or unknown policy must not mean shared disk. The catalog caller will
// choose from installation policy, never from a browser parameter.
type microsoftPinQuotaPolicy uint8

const (
	microsoftPinQuotaRequired microsoftPinQuotaPolicy = iota + 1
	microsoftPinSharedDisk
)

const microsoftPinJournalLimit = 24 << 20
const microsoftPinTreeLimit = 4 << 30

// A file has a validated version and size. An entry without a version is an
// ordinary directory. The selected folder itself is represented by Binding.
type microsoftPinCopyEntry struct {
	Path, ID, Parent, Version string
	Size                      uint64
}

type microsoftPinCopyPlan struct {
	entries      []microsoftPinCopyEntry
	bytes        uint64
	files        int
	journalBytes uint64
	fingerprint  [sha256.Size]byte
}

type microsoftPinQuote struct {
	key              string
	binding          microsoftPinBinding
	plan             microsoftPinCopyPlan
	destination      string // single component relative to ~/cloud
	room, additional uint64
}

func microsoftPinQuotePlan(ctx context.Context, selected string, items map[string]microsoftPinItem) (microsoftPinCopyPlan, error) {
	var plan microsoftPinCopyPlan
	if len(items) > 12000 || items[selected].kind != microsoftPinFolder {
		return plan, errMicrosoftPinIncomplete
	}
	children := make(map[string][]microsoftPinItem)
	for id, item := range items {
		if id == selected {
			continue
		}
		if id != item.id || items[item.parentID].kind != microsoftPinFolder {
			return microsoftPinCopyPlan{}, errMicrosoftPinIncomplete
		}
		children[item.parentID] = append(children[item.parentID], item)
	}
	fold := cases.Fold()
	var walk func(string, string, int) error
	walk = func(parent, prefix string, depth int) error {
		if err := ctx.Err(); err != nil {
			return err
		}
		siblings := children[parent]
		if len(siblings) != 0 && depth > 32 {
			return errMicrosoftPinNames
		}
		sort.Slice(siblings, func(i, j int) bool { return siblings[i].name < siblings[j].name })
		names := make(map[string]bool, len(siblings))
		for _, item := range siblings {
			canonical := fold.String(norm.NFKC.String(item.name))
			if !microsoftPinComponent(item.name) || !microsoftPinComponent(canonical) || names[canonical] || len(prefix)+len(item.name) > 1024 {
				return errMicrosoftPinNames
			}
			names[canonical] = true
			e := microsoftPinCopyEntry{Path: prefix + item.name, ID: item.id, Parent: parent}
			switch item.kind {
			case microsoftPinFolder:
				plan.entries = append(plan.entries, e)
				if err := walk(item.id, e.Path+"/", depth+1); err != nil {
					return err
				}
			case microsoftPinFile:
				if !microsoftPinDownloadable(item) {
					return errMicrosoftPinIncomplete
				}
				e.Version, e.Size = item.etag, *item.size
				if e.Size > microsoftPinTreeLimit-plan.bytes {
					return errMicrosoftPinScanLimit
				}
				plan.files++
				plan.bytes += e.Size
				plan.entries = append(plan.entries, e)
			default:
				return errMicrosoftPinIncomplete
			}
		}
		return nil
	}
	if err := walk(selected, "", 1); err != nil {
		return microsoftPinCopyPlan{}, err
	}
	if len(plan.entries)+1 != len(items) {
		return microsoftPinCopyPlan{}, errMicrosoftPinIncomplete
	}
	data, err := json.Marshal(plan.entries)
	if err != nil || len(data) > microsoftPinJournalLimit/2 {
		return microsoftPinCopyPlan{}, errMicrosoftPinScanLimit
	}
	plan.fingerprint = sha256.Sum256(data)
	// Include the quoted paths/versions, JSON digest elements and space
	// for the bounded connection identifiers and transaction nonce.
	plan.journalBytes = uint64(len(data) + plan.files*2*sha256.Size + len(plan.entries)*3 + 4096)
	return plan, nil
}

func microsoftPinComponent(name string) bool {
	return name != "" && name != "." && name != ".." && len(name) <= 255 && utf8.ValidString(name) &&
		strings.TrimSpace(name) == name && !strings.HasSuffix(name, ".") && !strings.ContainsAny(name, "\\/:*?\"<>|") &&
		strings.IndexFunc(name, func(r rune) bool { return !unicode.IsPrint(r) }) < 0
}

func microsoftPinDestination(key string) string {
	sum := sha256.Sum256([]byte(key))
	return "microsoft-pin-" + hex.EncodeToString(sum[:12])
}

// Count payload blocks, metadata, directories and the simultaneously staged
// journal. This is an estimate, not a reservation or an EDQUOT guarantee.
func (p microsoftPinCopyPlan) allocation(block uint64) uint64 {
	estimate := (32 + (p.journalBytes+block-1)/block) * block
	for _, e := range p.entries {
		estimate += e.allocation(block)
	}
	return estimate
}

func (e microsoftPinCopyEntry) allocation(block uint64) uint64 {
	return (4 + (e.Size+block-1)/block) * block
}

func microsoftPinHomeSpace(fd int, policy microsoftPinQuotaPolicy) (room, block uint64, err error) {
	var fs unix.Statfs_t
	if unix.Fstatfs(fd, &fs) != nil || fs.Frsize <= 0 || fs.Frsize > 1<<20 || fs.Blocks == 0 || fs.Bavail > fs.Blocks || fs.Bavail > math.MaxUint64/uint64(fs.Frsize) {
		return 0, 0, errMicrosoftPinRoomUnknown
	}
	block = uint64(fs.Frsize)
	room = fs.Bavail * block
	switch policy {
	case microsoftPinSharedDisk:
	case microsoftPinQuotaRequired:
		q, err := storagequota.ReadFD(fd, uint32(unix.Geteuid()))
		if err != nil {
			return 0, 0, errMicrosoftPinRoomUnknown
		}
		room = min(room, q.Limit-min(q.Usage, q.Limit))
	default:
		return 0, 0, errMicrosoftPinRoomUnknown
	}
	return room, block, nil
}
