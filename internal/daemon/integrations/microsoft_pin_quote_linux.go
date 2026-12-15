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

	"github.com/open-habitat/open-habitat/internal/storagebaseline"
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
	microsoftPinInstalledPolicy
)

func microsoftPinStorageMode(p storagebaseline.Policy, err error) microsoftPinQuotaPolicy {
	if err == nil && !p.UserQuota {
		return microsoftPinSharedDisk
	}
	return microsoftPinQuotaRequired
}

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
	label            string // display only; never used to bind or locate the folder
	room, additional uint64
	reuse            map[string]microsoftFetchReceipt // by item ID, only within the selected snapshot
	reusableBytes    uint64
	fitting          []microsoftPinChildQuote // private IDs; browser choices must be resolved server-side
}

type microsoftPinChildQuote struct {
	folder, name      string
	files             int
	bytes, additional uint64
}

// Offer only whole immediate subtrees from the same complete snapshot. The
// root plan has already validated names, ancestry and traversal budgets. Its
// pre-order entries let us visit each subtree once without another Graph read
// or repeatedly scanning the drive for each child.
func (p microsoftPinCopyPlan) fittingChildren(ctx context.Context, room, block uint64, reuse map[string]microsoftFetchReceipt) ([]microsoftPinChildQuote, error) {
	const maxOffers = 12
	var offers []microsoftPinChildQuote
	for i := 0; i < len(p.entries) && len(offers) < maxOffers; {
		if err := ctx.Err(); err != nil {
			return nil, err
		}
		root := p.entries[i]
		i++
		if root.Version != "" {
			continue
		}
		end, child, err := p.childPlan(i, root.Path)
		if err != nil {
			return nil, err
		}
		i = end
		additional, _ := child.reuseAllocation(block, reuse)
		if additional <= room {
			offers = append(offers, microsoftPinChildQuote{root.ID, root.Path, child.files, child.bytes, additional})
		}
	}
	return offers, nil
}

func (p microsoftPinCopyPlan) childPlan(start int, name string) (int, microsoftPinCopyPlan, error) {
	prefix := name + "/"
	child := microsoftPinCopyPlan{}
	i := start
	for ; i < len(p.entries) && strings.HasPrefix(p.entries[i].Path, prefix); i++ {
		e := p.entries[i]
		e.Path = strings.TrimPrefix(e.Path, prefix)
		child.add(e)
	}
	err := child.seal()
	return i, child, err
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
				plan.add(e)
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
				plan.add(e)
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
	if err := plan.seal(); err != nil {
		return microsoftPinCopyPlan{}, err
	}
	return plan, nil
}

func (p *microsoftPinCopyPlan) add(e microsoftPinCopyEntry) {
	if e.Version != "" {
		p.files++
		p.bytes += e.Size
	}
	p.entries = append(p.entries, e)
}

func (p *microsoftPinCopyPlan) seal() error {
	data, err := json.Marshal(p.entries)
	if err != nil || len(data) > microsoftPinJournalLimit/2 {
		return errMicrosoftPinScanLimit
	}
	p.fingerprint = sha256.Sum256(data)
	// Include the quoted paths/versions, JSON digest elements and space
	// for the bounded connection identifiers and transaction nonce.
	p.journalBytes = uint64(len(data) + p.files*2*sha256.Size + len(p.entries)*3 + 4096)
	return nil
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

func (p microsoftPinCopyPlan) reuseAllocation(block uint64, reuse map[string]microsoftFetchReceipt) (additional, reused uint64) {
	additional = p.allocation(block)
	if len(reuse) != 0 {
		// Account for the saved move sources in the confirmation, and keep
		// the per-file metadata allocation even when the payload moves.
		for _, e := range p.entries {
			if _, ok := reuse[e.ID]; ok && e.Version != "" {
				additional += ((4096 + block - 1) / block) * block
				additional -= microsoftFetchCredit(e, block)
				reused += e.Size
			}
		}
	}
	return additional, reused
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
	if policy == microsoftPinInstalledPolicy {
		// Check again at allocation time, not just when a quote was shown.
		policy = microsoftPinStorageMode(storagebaseline.Installed())
	}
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
