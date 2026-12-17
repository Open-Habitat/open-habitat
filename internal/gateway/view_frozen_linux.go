//go:build linux

package gateway

import (
	"bytes"
	"context"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"io"
	"net/http"
	"net/url"
	"os"
	"path/filepath"
	"regexp"
	"strconv"
	"strings"
	"syscall"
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
	frozenChunk       = 256 << 10
	frozenDirName     = "view-publications"
	frozenVersion     = 1
	frozenMaxFiles    = 1000
	frozenMaxBytes    = int64(1) << 30
	frozenRecordBytes = 4 << 20
	// Publishing reads the whole view or offer; only this many at once.
	frozenReaders = 2
	// Records read back from disk kept in memory, keyed by digest.
	frozenCacheMax = 64
)

var frozenDigestPattern = regexp.MustCompile(`^[0-9a-f]{64}$`)

var (
	// errFrozenChanged: the owner's bytes no longer match what was published.
	errFrozenChanged = errors.New("published content changed")
	// errFrozenUnavailable: the daemon did not answer with the bytes.
	errFrozenUnavailable = errors.New("published content unavailable")
)

type frozenFile struct {
	Path  string `json:"path"`
	Bytes int64  `json:"bytes"`
	Kind  string `json:"kind,omitempty"`
	// Sums is the SHA-256 of each frozenChunk of the file, in order.
	Sums []byte `json:"sums"`
}

type frozenRecord struct {
	Version int    `json:"version"`
	Address string `json:"address_id"`
	Item    string `json:"item"`
	// A view's entry; an offer's title, folder and creation time, which its
	// page and zip show.
	Entry   string       `json:"entry,omitempty"`
	Title   string       `json:"title,omitempty"`
	Folder  string       `json:"folder,omitempty"`
	Created string       `json:"created_at,omitempty"`
	Files   []frozenFile `json:"files"`
}

func frozenChunks(n int64) int64 { return (n + frozenChunk - 1) / frozenChunk }

func (rec *frozenRecord) file(p string) (frozenFile, bool) {
	for _, f := range rec.Files {
		if f.Path == p {
			return f, true
		}
	}
	return frozenFile{}, false
}

func (rec *frozenRecord) bytes() int64 {
	var n int64
	for _, f := range rec.Files {
		n += f.Bytes
	}
	return n
}

// frozenPathOK is a path a view host or an offer page can name.
func frozenPathOK(offer bool, p string) bool {
	if offer {
		return validOfferPath(p)
	}
	rel, ok := viewRelPath(&http.Request{URL: &url.URL{Path: "/" + p}})
	return ok && rel == p && !strings.HasSuffix(p, "/")
}

// valid is whether rec is a whole record of v's view or offer.
func (rec *frozenRecord) valid(v viewAddress) bool {
	offer := v.OfferID != ""
	if rec.Version != frozenVersion || rec.Address != v.ID || rec.Item != v.item() || len(rec.Files) == 0 || len(rec.Files) > frozenMaxFiles {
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
		return rec.Entry == "" && validViewTitle(rec.Title) && err == nil && !created.IsZero() && (rec.Folder == "" || validOfferPath(rec.Folder))
	}
	return seen[rec.Entry] && rec.Title == "" && rec.Folder == "" && rec.Created == ""
}

// freezeAddress reads v's whole view or offer through the owner's daemon and
// records it. It answers 404 when the item is gone and 503 when it cannot
// be read whole.
func (a *Auth) freezeAddress(ctx context.Context, owner Identity, v viewAddress) (frozenRecord, int) {
	a.mu.Lock()
	busy := a.frozenReading >= frozenReaders
	if !busy {
		a.frozenReading++
	}
	a.mu.Unlock()
	if busy {
		return frozenRecord{}, 503
	}
	defer func() {
		a.mu.Lock()
		a.frozenReading--
		a.mu.Unlock()
	}()
	ctx, cancel := context.WithTimeout(ctx, 5*time.Minute)
	defer cancel()
	rec := frozenRecord{Version: frozenVersion, Address: v.ID, Item: v.item()}
	prefix := ""
	if v.OfferID != "" {
		facts, status := a.readOfferFacts(ctx, owner, v.OfferID)
		if status != 200 {
			return frozenRecord{}, status
		}
		rec.Title, rec.Folder, rec.Created = facts.Offer.Title, facts.Offer.Folder, facts.Offer.Created
		for _, item := range facts.Items {
			rec.Files = append(rec.Files, frozenFile{Path: item.Path, Bytes: item.Bytes, Kind: item.Kind})
		}
		prefix = fileOffersPath + "/" + v.OfferID + "/files/"
	} else {
		res, err := a.daemonGet(ctx, owner, "/view-export/"+v.ViewID+"/", nil)
		if err != nil {
			return frozenRecord{}, 503
		}
		var body struct {
			View struct {
				Entry string `json:"entry"`
			} `json:"view"`
			Items []struct {
				Path  string `json:"path"`
				Bytes int64  `json:"bytes"`
			} `json:"items"`
		}
		status := res.StatusCode
		if status == 200 && json.NewDecoder(io.LimitReader(res.Body, frozenRecordBytes)).Decode(&body) != nil {
			status = 503
		}
		res.Body.Close()
		if status == 404 {
			return frozenRecord{}, 404
		}
		if status != 200 {
			return frozenRecord{}, 503
		}
		rec.Entry = body.View.Entry
		for _, item := range body.Items {
			rec.Files = append(rec.Files, frozenFile{Path: item.Path, Bytes: item.Bytes})
		}
		prefix = "/view-export/" + v.ViewID + "/"
	}
	// The record is checked before any file is read, with each file's sums
	// standing in for those not yet taken.
	// The bounds come first, so a listing of huge files allocates nothing.
	if len(rec.Files) == 0 || len(rec.Files) > frozenMaxFiles {
		return frozenRecord{}, 503
	}
	var total int64
	for _, f := range rec.Files {
		if f.Bytes < 0 || f.Bytes > frozenMaxBytes-total {
			return frozenRecord{}, 503
		}
		total += f.Bytes
	}
	probe := rec
	probe.Files = make([]frozenFile, len(rec.Files))
	for i, f := range rec.Files {
		probe.Files[i] = f
		probe.Files[i].Sums = make([]byte, sha256.Size*frozenChunks(f.Bytes))
	}
	if !probe.valid(v) {
		return frozenRecord{}, 503
	}
	buf := make([]byte, frozenChunk)
	for i, f := range rec.Files {
		sums, ok := a.freezeFile(ctx, owner, prefix+f.Path, f.Bytes, buf)
		if !ok {
			return frozenRecord{}, 503
		}
		rec.Files[i].Sums = sums
	}
	return rec, 200
}

// freezeFile takes the chunk sums of one whole file of exactly size bytes.
func (a *Auth) freezeFile(ctx context.Context, owner Identity, p string, size int64, buf []byte) ([]byte, bool) {
	res, err := a.daemonGet(ctx, owner, p, nil)
	if err != nil {
		return nil, false
	}
	defer res.Body.Close()
	if res.StatusCode != 200 || res.ContentLength != size {
		return nil, false
	}
	sums := make([]byte, 0, sha256.Size*frozenChunks(size))
	for left := size; left > 0; {
		n := min(left, frozenChunk)
		if _, err := io.ReadFull(res.Body, buf[:n]); err != nil {
			return nil, false
		}
		sum := sha256.Sum256(buf[:n])
		sums = append(sums, sum[:]...)
		left -= n
	}
	return sums, true
}

func (a *Auth) frozenDir() string {
	if a.sessionFile == "" {
		return ""
	}
	return filepath.Join(filepath.Dir(a.sessionFile), frozenDirName)
}

func frozenFileName(id, digest string) string {
	return id + "." + digest + ".json"
}

// saveFrozenLocked writes rec durably and answers its digest. A store
// without a file keeps records in memory only. Call under mu, so a prune
// cannot remove a record between its write and the address naming it.
func (a *Auth) saveFrozenLocked(rec frozenRecord) (string, error) {
	data, err := json.Marshal(rec)
	if err != nil {
		return "", err
	}
	if len(data) > frozenRecordBytes {
		return "", errors.New("publication record too large")
	}
	sum := sha256.Sum256(data)
	digest := hex.EncodeToString(sum[:])
	if dir := a.frozenDir(); dir != "" {
		if err := os.Mkdir(dir, 0700); err != nil && !errors.Is(err, os.ErrExist) {
			return "", err
		}
		if info, err := os.Lstat(dir); err != nil || !privateFrozenDir(info) {
			return "", errors.New("publication record directory is not private")
		}
		f, err := os.CreateTemp(dir, ".frozen-*")
		if err != nil {
			return "", err
		}
		defer os.Remove(f.Name())
		if err = f.Chmod(0600); err == nil {
			_, err = f.Write(data)
		}
		if err == nil {
			err = f.Sync()
		}
		if closeErr := f.Close(); err == nil {
			err = closeErr
		}
		if err == nil {
			err = os.Rename(f.Name(), filepath.Join(dir, frozenFileName(rec.Address, digest)))
		}
		if err == nil {
			err = syncDir(dir)
		}
		if err != nil {
			return "", err
		}
	}
	a.cacheFrozenLocked(digest, &rec)
	return digest, nil
}

func privateFrozenDir(info os.FileInfo) bool {
	stat, ok := info.Sys().(*syscall.Stat_t)
	return ok && info.IsDir() && info.Mode().Perm() == 0700 && stat.Uid == uint32(os.Getuid())
}

func (a *Auth) cacheFrozenLocked(digest string, rec *frozenRecord) {
	if a.frozenCache == nil {
		a.frozenCache = map[string]*frozenRecord{}
	}
	// A store with files can always read a record again; one without has
	// nowhere else to keep it.
	if a.frozenDir() != "" && len(a.frozenCache) >= frozenCacheMax {
		clear(a.frozenCache)
	}
	a.frozenCache[digest] = rec
}

// frozenRecordOf is the record v names, or false when v has none or it is
// missing, loosened or not the one v's digest names.
func (a *Auth) frozenRecordOf(v viewAddress) (*frozenRecord, bool) {
	if !frozenDigestPattern.MatchString(v.Frozen) {
		return nil, false
	}
	a.mu.Lock()
	rec, ok := a.frozenCache[v.Frozen]
	a.mu.Unlock()
	if ok {
		return rec, rec.Address == v.ID && rec.Item == v.item()
	}
	dir := a.frozenDir()
	if dir == "" {
		return nil, false
	}
	path := filepath.Join(dir, frozenFileName(v.ID, v.Frozen))
	info, err := os.Lstat(path)
	if err != nil || !privateSessionFile(info) {
		return nil, false
	}
	f, err := os.Open(path)
	if err != nil {
		return nil, false
	}
	data, err := io.ReadAll(io.LimitReader(f, frozenRecordBytes+1))
	f.Close()
	if err != nil || len(data) > frozenRecordBytes {
		return nil, false
	}
	if sum := sha256.Sum256(data); hex.EncodeToString(sum[:]) != v.Frozen {
		return nil, false
	}
	d := json.NewDecoder(bytes.NewReader(data))
	d.DisallowUnknownFields()
	rec = &frozenRecord{}
	if d.Decode(rec) != nil || !rec.valid(v) {
		return nil, false
	}
	a.mu.Lock()
	a.cacheFrozenLocked(v.Frozen, rec)
	a.mu.Unlock()
	return rec, true
}

// pruneFrozenLocked removes every record no address names, and anything
// else left in the directory. A failed store holds no addresses in memory,
// so it prunes nothing: the records wait for the operator's repair. Call
// under mu.
func (a *Auth) pruneFrozenLocked() {
	if a.viewAddressFault != "" {
		return
	}
	keep := map[string]bool{}
	names := map[string]bool{}
	for _, v := range a.viewAddresses {
		if v.Frozen != "" {
			keep[v.Frozen] = true
			names[frozenFileName(v.ID, v.Frozen)] = true
		}
	}
	for digest := range a.frozenCache {
		if !keep[digest] {
			delete(a.frozenCache, digest)
		}
	}
	dir := a.frozenDir()
	if dir == "" {
		return
	}
	entries, err := os.ReadDir(dir)
	if err != nil {
		return
	}
	for _, e := range entries {
		if !names[e.Name()] {
			_ = os.Remove(filepath.Join(dir, e.Name()))
		}
	}
}

// frozenReader yields bytes [from, to) of one published file from a daemon
// stream that starts at from's chunk, releasing no byte of a chunk before
// the whole chunk matched its recorded sum.
type frozenReader struct {
	src   io.Reader
	f     frozenFile
	chunk int64
	skip  int64
	left  int64
	mem   []byte
	buf   []byte
	err   error
}

func (z *frozenReader) fill() error {
	for len(z.buf) == 0 && z.left > 0 {
		if z.err != nil {
			return z.err
		}
		n := min(frozenChunk, z.f.Bytes-z.chunk*frozenChunk)
		if z.mem == nil {
			z.mem = make([]byte, frozenChunk)
		}
		b := z.mem[:n]
		if _, err := io.ReadFull(z.src, b); err != nil {
			z.err = errFrozenUnavailable
			return z.err
		}
		sum := sha256.Sum256(b)
		if !bytes.Equal(sum[:], z.f.Sums[z.chunk*sha256.Size:(z.chunk+1)*sha256.Size]) {
			z.err = errFrozenChanged
			return z.err
		}
		z.chunk++
		b = b[z.skip:]
		z.skip = 0
		if int64(len(b)) > z.left {
			b = b[:z.left]
		}
		z.buf = b
	}
	return nil
}

func (z *frozenReader) Read(p []byte) (int, error) {
	if err := z.fill(); err != nil {
		return 0, err
	}
	if len(z.buf) == 0 {
		return 0, io.EOF
	}
	n := copy(p, z.buf)
	z.buf = z.buf[n:]
	z.left -= int64(n)
	return n, nil
}

// openFrozen reads bytes [from, to) of f, the file at daemon path p, from
// the owner's daemon, in whole chunks. The first chunk is checked before it
// answers, so a reply can still refuse a changed file cleanly. The caller
// closes the stream.
func (a *Auth) openFrozen(ctx context.Context, owner Identity, p string, f frozenFile, from, to int64) (*frozenReader, io.Closer, error) {
	z := &frozenReader{f: f, left: to - from}
	if from >= to {
		return z, io.NopCloser(nil), nil
	}
	first := from / frozenChunk
	start := first * frozenChunk
	end := min(((to-1)/frozenChunk+1)*frozenChunk, f.Bytes)
	var header http.Header
	if start > 0 || end < f.Bytes {
		header = http.Header{"Range": {"bytes=" + strconv.FormatInt(start, 10) + "-" + strconv.FormatInt(end-1, 10)}}
	}
	res, err := a.daemonGet(ctx, owner, p, header)
	if err != nil {
		return nil, nil, errFrozenUnavailable
	}
	fail := func(err error) (*frozenReader, io.Closer, error) {
		res.Body.Close()
		return nil, nil, err
	}
	switch {
	case res.StatusCode == 404:
		return fail(errFrozenChanged)
	case res.StatusCode == 200:
		if res.ContentLength >= 0 && res.ContentLength != f.Bytes {
			return fail(errFrozenChanged)
		}
		// A daemon that ignored the range sends the file from its start.
		if _, err := io.CopyN(io.Discard, res.Body, start); err != nil {
			return fail(errFrozenUnavailable)
		}
	case res.StatusCode == 206 && header != nil:
		want := "bytes " + strconv.FormatInt(start, 10) + "-" + strconv.FormatInt(end-1, 10) + "/"
		total, ok := strings.CutPrefix(res.Header.Get("Content-Range"), want)
		if !ok {
			return fail(errFrozenUnavailable)
		}
		if total != strconv.FormatInt(f.Bytes, 10) {
			return fail(errFrozenChanged)
		}
	case res.StatusCode == 416:
		return fail(errFrozenChanged)
	default:
		return fail(errFrozenUnavailable)
	}
	z.src, z.chunk, z.skip = res.Body, first, from-start
	if err := z.fill(); err != nil {
		return fail(err)
	}
	return z, res.Body, nil
}

// frozenRange is the one byte range a public read asks of a file of size
// bytes: the whole file unless the request names one satisfiable range. A
// range the file cannot satisfy answers ok false. If-Range is never
// matched, since a published file has no validator.
func frozenRange(r *http.Request, size int64) (from, to int64, partial, ok bool) {
	v := r.Header.Get("Range")
	if v == "" || !singleRangePattern.MatchString(v) || r.Header.Get("If-Range") != "" {
		return 0, size, false, true
	}
	first, last, _ := strings.Cut(strings.TrimPrefix(v, "bytes="), "-")
	if first == "" {
		n, _ := strconv.ParseInt(last, 10, 64)
		if n == 0 || size == 0 {
			return 0, 0, false, false
		}
		return size - min(n, size), size, true, true
	}
	start, _ := strconv.ParseInt(first, 10, 64)
	end := size - 1
	if last != "" {
		e, _ := strconv.ParseInt(last, 10, 64)
		if e < start {
			// Not a valid range: the whole file, as a server ignores it.
			return 0, size, false, true
		}
		end = min(end, e)
	}
	if start >= size {
		return 0, 0, false, false
	}
	return start, end + 1, true, true
}

// publishedItemStatus asks the owner's daemon whether the published view or
// offer still exists: 200, 404 when its owner or agent removed it, or 503.
// What it holds now is never read from the answer.
func (a *Auth) publishedItemStatus(ctx context.Context, owner Identity, v viewAddress) int {
	p := "/view-export/" + v.ViewID + "/"
	if v.OfferID != "" {
		p = fileOffersPath + "/" + v.OfferID
	}
	ctx, cancel := context.WithTimeout(ctx, 10*time.Second)
	defer cancel()
	res, err := a.daemonGet(ctx, owner, p, nil)
	if err != nil {
		return 503
	}
	res.Body.Close()
	switch res.StatusCode {
	case 200, 404:
		return res.StatusCode
	}
	return 503
}

// frozenFailure is the content host's reply to a published file that cannot
// be read as published.
func (a *Auth) frozenFailure(w http.ResponseWriter, r *http.Request, err error, id string) {
	if errors.Is(err, errFrozenChanged) {
		if a.log != nil {
			a.log.Warn("view_relay", "outcome", "rejected", "reason", "published_content_changed", "link", id)
		}
		viewFailure(w, r, 409, viewChanged)
		return
	}
	viewFailure(w, r, 503, viewUnavailable)
}
