//go:build linux

package gateway

import (
	"context"
	"errors"
	"net/http"
	"path/filepath"
	"strconv"
	"strings"

	"github.com/open-habitat/open-habitat/internal/publication"
)

func (v viewAddress) publicationKey() publication.Key {
	return publication.Key{Address: v.ID, ViewID: v.ViewID, OfferID: v.OfferID}
}

func (v viewAddress) publicationRef() publication.Ref {
	return publication.Ref{Key: v.publicationKey(), Digest: v.Frozen}
}

func (v viewAddress) internalPublicationRef() publication.Ref {
	return publication.Ref{Key: v.at(v.showsItem(), "").publicationKey(), Digest: v.InternalFrozen}
}

func (a *Auth) publications() *publication.Store {
	a.publicationOnce.Do(func() {
		dir := ""
		if a.sessionFile != "" {
			dir = filepath.Join(filepath.Dir(a.sessionFile), "view-publications")
		}
		a.publicationStore = publication.NewStore(dir, &a.mu)
	})
	return a.publicationStore
}

func (a *Auth) publicationDaemon(owner Identity) publication.DaemonGet {
	return func(ctx context.Context, p string, header http.Header) (*http.Response, error) {
		return a.daemonGet(ctx, owner, p, header)
	}
}

func (a *Auth) frozenRecordOf(v viewAddress) (*publication.Record, bool) {
	return a.publications().Load(v.publicationRef())
}

// The registry is authoritative; a failed load must not erase its records.
func (a *Auth) pruneFrozenLocked() {
	if a.viewAddressFault != "" {
		return
	}
	var refs []publication.Ref
	for _, v := range a.viewAddresses {
		if v.Frozen != "" {
			refs = append(refs, v.publicationRef())
		}
		if v.InternalFrozen != "" {
			refs = append(refs, v.internalPublicationRef())
		}
		if v.Follow != nil {
			for _, x := range v.Follow.Versions {
				if x.Frozen != "" {
					refs = append(refs, publication.Ref{Key: v.at(x.Item, "").publicationKey(), Digest: x.Frozen})
				}
			}
		}
	}
	a.publications().PruneLocked(refs)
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

// frozenFailure is the content host's reply to a published file that cannot
// be read as published.
func (a *Auth) frozenFailure(w http.ResponseWriter, r *http.Request, err error, id string) {
	if errors.Is(err, publication.ErrChanged) {
		if a.log != nil {
			a.log.Warn("view_relay", "outcome", "rejected", "reason", "published_content_changed", "link", id)
		}
		viewFailure(w, r, 409, viewChanged)
		return
	}
	viewFailure(w, r, 503, viewUnavailable)
}
