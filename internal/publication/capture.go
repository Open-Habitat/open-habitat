package publication

import (
	"context"
	"crypto/sha256"
	"encoding/json"
	"io"
	"net/http"
	"time"
)

const FileOffersPath = "/api/v1/file-offers"

// DaemonGet reads a fixed publication route through the already selected
// owner's daemon. The caller closes the response body. The gateway makes
// the routing and peer-identity decisions before any content is trusted.
type DaemonGet func(context.Context, string, http.Header) (*http.Response, error)

// Freeze reads key's whole view or offer through the owner's daemon and
// records it. It answers 404 when the item is gone and 503 when it cannot
// be read whole.
func (s *Store) Freeze(ctx context.Context, get DaemonGet, key Key) (Record, int) {
	s.mu.Lock()
	busy := s.reading >= frozenReaders
	if !busy {
		s.reading++
	}
	s.mu.Unlock()
	if busy {
		return Record{}, 503
	}
	defer func() {
		s.mu.Lock()
		s.reading--
		s.mu.Unlock()
	}()
	ctx, cancel := context.WithTimeout(ctx, 5*time.Minute)
	defer cancel()
	rec := Record{Version: frozenVersion, Address: key.Address, Item: key.item()}
	if key.OfferID != "" {
		facts, status := readOfferFacts(ctx, get, key)
		if status != 200 {
			return Record{}, status
		}
		rec.Title, rec.Folder, rec.Created = facts.Offer.Title, facts.Offer.Folder, facts.Offer.Created
		for _, item := range facts.Items {
			rec.Files = append(rec.Files, File{Path: item.Path, Bytes: item.Bytes, Kind: item.Kind})
		}
	} else {
		res, err := get(ctx, key.itemPath(), nil)
		if err != nil {
			return Record{}, 503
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
		if status == 200 && json.NewDecoder(io.LimitReader(res.Body, ManifestBytes)).Decode(&body) != nil {
			status = 503
		}
		res.Body.Close()
		if status == 404 {
			return Record{}, 404
		}
		if status != 200 {
			return Record{}, 503
		}
		rec.Entry = body.View.Entry
		for _, item := range body.Items {
			rec.Files = append(rec.Files, File{Path: item.Path, Bytes: item.Bytes})
		}
	}
	// The record is checked before any file is read, with each file's sums
	// standing in for those not yet taken.
	// The bounds come first, so a listing of huge files allocates nothing.
	if len(rec.Files) == 0 || len(rec.Files) > frozenMaxFiles {
		return Record{}, 503
	}
	var total int64
	for _, f := range rec.Files {
		if f.Bytes < 0 || f.Bytes > frozenMaxBytes-total {
			return Record{}, 503
		}
		total += f.Bytes
	}
	probe := rec
	probe.Files = make([]File, len(rec.Files))
	for i, f := range rec.Files {
		probe.Files[i] = f
		probe.Files[i].Sums = make([]byte, sha256.Size*frozenChunks(f.Bytes))
	}
	if !probe.valid(key) {
		return Record{}, 503
	}
	buf := make([]byte, frozenChunk)
	for i, f := range rec.Files {
		sums, ok := freezeFile(ctx, get, key.filePath(f.Path), f.Bytes, buf)
		if !ok {
			return Record{}, 503
		}
		rec.Files[i].Sums = sums
	}
	return rec, 200
}

// freezeFile takes the chunk sums of one whole file of exactly size bytes.
func freezeFile(ctx context.Context, get DaemonGet, p string, size int64, buf []byte) ([]byte, bool) {
	res, err := get(ctx, p, nil)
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

type offerFactsItem struct {
	Path  string `json:"path"`
	Bytes int64  `json:"bytes"`
	Kind  string `json:"kind"`
}

type offerFacts struct {
	Offer struct {
		Title   string `json:"title"`
		Folder  string `json:"folder"`
		Files   int    `json:"files"`
		Bytes   int64  `json:"bytes"`
		Created string `json:"created_at"`
	} `json:"offer"`
	Items []offerFactsItem `json:"items"`
}

// readOfferFacts answers the offer's facts, or 404 when it is gone and 503
// otherwise.
func readOfferFacts(ctx context.Context, get DaemonGet, key Key) (offerFacts, int) {
	ctx, cancel := context.WithTimeout(ctx, 10*time.Second)
	defer cancel()
	res, err := get(ctx, key.itemPath(), nil)
	if err != nil {
		return offerFacts{}, 503
	}
	defer res.Body.Close()
	if res.StatusCode == 404 {
		return offerFacts{}, 404
	}
	var facts offerFacts
	if res.StatusCode != 200 || json.NewDecoder(io.LimitReader(res.Body, ManifestBytes)).Decode(&facts) != nil || !ValidTitle(facts.Offer.Title) || len(facts.Items) == 0 || len(facts.Items) > 1000 {
		return offerFacts{}, 503
	}
	for _, item := range facts.Items {
		if !ValidOfferPath(item.Path) || item.Bytes < 0 {
			return offerFacts{}, 503
		}
	}
	return facts, 200
}

// ItemStatus asks the owner's daemon whether the published view or
// offer still exists: 200, 404 when its owner or agent removed it, or 503.
// What it holds now is never read from the answer.
func ItemStatus(ctx context.Context, get DaemonGet, key Key) int {
	ctx, cancel := context.WithTimeout(ctx, 10*time.Second)
	defer cancel()
	res, err := get(ctx, key.itemPath(), nil)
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
