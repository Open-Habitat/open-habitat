package publication

import (
	"crypto/sha256"
	"errors"
	"regexp"
	"strings"
	"time"
)

// A public address serves its view or file offer as it was when the owner
// published it. The export lives in the owner's home, where their agent can
// still write, so the export alone cannot keep that promise. When the owner
// publishes, the gateway reads every file of the view or offer through the
// owner's daemon and records, in its own state that no person's process can
// write, each file's path and size and the SHA-256 of each fixed-size chunk.
// The address names that record by its own digest. A public read then sends
// only chunks that match the record: a request whose first chunk no longer
// matches is refused with a page that says so, and a later chunk that does
// not match cuts the response, so a reader never receives a byte the owner
// did not publish. The record holds digests and names, never a copy of the
// content. Publishing again takes a new record; the owner's own private reads
// stay live and show the export as it is now.

const (
	frozenChunk    = 256 << 10
	frozenVersion  = 1
	frozenMaxFiles = 1000
	frozenMaxBytes = int64(1) << 30
	ManifestBytes  = 4 << 20
)

// ValidDigest reports whether a digest can name a stored publication.
func ValidDigest(digest string) bool { return digestPattern.MatchString(digest) }

var digestPattern = regexp.MustCompile(`^[0-9a-f]{64}$`)

var (
	// ErrChanged: the owner's bytes no longer match what was published.
	ErrChanged = errors.New("published content changed")
	// ErrUnavailable: the daemon did not answer with the bytes.
	ErrUnavailable = errors.New("published content unavailable")
)

type File struct {
	Path  string `json:"path"`
	Bytes int64  `json:"bytes"`
	Kind  string `json:"kind,omitempty"`
	// Sums is the SHA-256 of each frozenChunk of the file, in order.
	Sums []byte `json:"sums"`
}

type Record struct {
	Version int    `json:"version"`
	Address string `json:"address_id"`
	Item    string `json:"item"`
	// A view's entry; an offer's title, folder and creation time, which its
	// page and zip show.
	Entry   string `json:"entry,omitempty"`
	Title   string `json:"title,omitempty"`
	Folder  string `json:"folder,omitempty"`
	Created string `json:"created_at,omitempty"`
	Files   []File `json:"files"`
}

func frozenChunks(n int64) int64 { return (n + frozenChunk - 1) / frozenChunk }

func (rec *Record) File(p string) (File, bool) {
	for _, f := range rec.Files {
		if f.Path == p {
			return f, true
		}
	}
	return File{}, false
}

func (rec *Record) Bytes() int64 {
	var n int64
	for _, f := range rec.Files {
		n += f.Bytes
	}
	return n
}

// frozenPathOK is a path a view host or an offer page can name.
func frozenPathOK(offer bool, p string) bool {
	if offer {
		return ValidOfferPath(p)
	}
	rel, ok := ViewRelPath("/" + p)
	return ok && rel == p && !strings.HasSuffix(p, "/")
}

// valid is whether rec is a whole record of v's view or offer.
func (rec *Record) valid(v Key) bool {
	offer := v.OfferID != ""
	if rec.Version != frozenVersion || rec.Address != v.Address || rec.Item != v.item() || len(rec.Files) == 0 || len(rec.Files) > frozenMaxFiles {
		return false
	}
	seen := make(map[string]bool, len(rec.Files))
	var total int64
	for _, f := range rec.Files {
		if seen[f.Path] || f.Bytes < 0 || f.Bytes > frozenMaxBytes || int64(len(f.Sums)) != sha256.Size*frozenChunks(f.Bytes) || !frozenPathOK(offer, f.Path) || len(f.Kind) > 32 || !offer && f.Kind != "" {
			return false
		}
		seen[f.Path] = true
		if total += f.Bytes; total > frozenMaxBytes {
			return false
		}
	}
	if offer {
		created, err := time.Parse(time.RFC3339Nano, rec.Created)
		return rec.Entry == "" && ValidTitle(rec.Title) && err == nil && !created.IsZero() && (rec.Folder == "" || ValidOfferPath(rec.Folder))
	}
	return seen[rec.Entry] && rec.Title == "" && rec.Folder == "" && rec.Created == ""
}

// Key identifies the address and exactly one item selected by the gateway.
// Address is a gateway-validated address ID, not a path.
type Key struct {
	Address string
	ViewID  string
	OfferID string
}

func (k Key) item() string {
	if k.OfferID != "" {
		return k.OfferID
	}
	return k.ViewID
}

func (k Key) itemPath() string {
	if k.OfferID != "" {
		return FileOffersPath + "/" + k.OfferID
	}
	return "/view-export/" + k.ViewID + "/"
}

func (k Key) filePath(rel string) string {
	if k.OfferID != "" {
		return k.itemPath() + "/files/" + rel
	}
	return k.itemPath() + rel
}

// Ref identifies a record selected by the address registry.
type Ref struct {
	Key    Key
	Digest string
}
