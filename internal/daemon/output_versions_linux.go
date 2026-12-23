//go:build linux

package daemon

import (
	"context"
	"crypto/sha256"
	"encoding/hex"
	"errors"
	"net/http"
	"os"
	"path"
	"sort"
	"strings"
	"sync"
	"time"

	"github.com/open-habitat/open-habitat/internal/transport"
	"golang.org/x/sys/unix"
)

// A named share may follow its output (ADR 0032). The gateway owns the share;
// this daemon answers what the output is. Two exports are versions of one
// output when the agent offered them in the same conversation from the same
// source (and, for a view, the same entry file). The paths stay here: the
// gateway gets a digest that only compares equal.
//
// The daemon cannot call the gateway. While the person has a following share,
// the gateway keeps one request waiting here, which an offer or a removal
// answers, and the offer waits a bounded time for what became of the share so
// that the agent can say it. Both routes are the gateway's own requests on
// daemon.sock, never proxied from a browser and absent from the agent
// listener.

const (
	// OutputVersionsPath + <view or file offer ID> lists its output's versions.
	OutputVersionsPath = "/api/v1/output-versions/"
	// OutputOffersPath answers the previous offers and waits for the next.
	OutputOffersPath = "/api/v1/output-offers"

	maxOutputVersions = 20
	outputPollTime    = 25 * time.Second
	// How long an offer waits for the gateway to record and show it.
	outputShareTime = 20 * time.Second
	// How long after its last request the gateway is still expected back: it
	// may be recording a version or restarting. It says itself when no share
	// follows this person's outputs anymore.
	outputLease      = 10 * time.Minute
	maxWaitingOffers = 64
)

type outputVersion struct {
	ItemID    string `json:"item_id"`
	Title     string `json:"title"`
	CreatedAt string `json:"created_at"`
	Change    string `json:"change,omitempty"`
}

func validChangeNote(s string) bool { return s == "" || validViewTitle(s) }

func outputKey(parts ...string) string {
	sum := sha256.Sum256([]byte("output\x00" + strings.Join(parts, "\x00")))
	return hex.EncodeToString(sum[:])
}

// output is empty for a view offered outside a conversation or before its
// source was recorded: it has no other versions.
func (m viewManifest) output() string {
	if m.ConversationID == "" || m.Source == "" {
		return ""
	}
	return outputKey("view", m.ConversationID, m.Source, m.Entry)
}

func (h fileOfferHead) output() string {
	sources := h.Sources
	if len(sources) == 0 {
		// The CLI has always sent absolute paths.
		sources = h.Paths
	}
	for _, p := range sources {
		if !path.IsAbs(p) {
			return ""
		}
	}
	if h.ConversationID == "" || len(sources) == 0 {
		return ""
	}
	sources = append([]string(nil), sources...)
	sort.Strings(sources)
	return outputKey(append([]string{"files", h.ConversationID}, sources...)...)
}

// offeredSources are a file offer's sources as absolute paths, or none when
// one of them cannot be told.
func offeredSources(root int, paths []string) []string {
	out := make([]string, 0, len(paths))
	for _, p := range paths {
		source := offeredSource(root, p)
		if source == "" {
			return nil
		}
		out = append(out, source)
	}
	return out
}

// outputVersions lists the versions of item's output, newest first. An item
// that is gone is os.ErrNotExist; anything unreadable is another error, so a
// failed read never looks like a removal.
func outputVersions(home, item string) (string, []outputVersion, error) {
	var output string
	all := []outputVersion{}
	if fileOfferIDPattern.MatchString(item) {
		store, err := openFileOffers(home)
		if err != nil {
			return "", nil, err
		}
		defer store.Close()
		own, err := readFileOfferHead(int(store.Fd()), item)
		if err != nil {
			return "", nil, err
		}
		output = own.output()
		if output == "" {
			return "", []outputVersion{{own.ID, own.Title, own.CreatedAt, own.Change}}, nil
		}
		list, err := listFileOffers(home, own.ConversationID)
		if err != nil {
			return "", nil, err
		}
		for _, h := range list {
			if h.output() == output {
				all = append(all, outputVersion{h.ID, h.Title, h.CreatedAt, h.Change})
			}
		}
	} else {
		views, err := openViews(home)
		if err != nil {
			return "", nil, err
		}
		defer views.Close()
		own, err := readViewManifest(int(views.Fd()), item)
		if err != nil {
			return "", nil, err
		}
		output = own.output()
		if output == "" {
			return "", []outputVersion{{own.ID, own.Title, own.CreatedAt, own.Change}}, nil
		}
		list, err := listViews(home)
		if err != nil {
			return "", nil, err
		}
		for _, m := range list {
			if m.output() == output {
				all = append(all, outputVersion{m.ID, m.Title, m.CreatedAt, m.Change})
			}
		}
	}
	// The asked item always stays: it is what somebody sees now.
	out := make([]outputVersion, 0, maxOutputVersions)
	found := false
	for _, v := range all {
		found = found || v.ItemID == item
		if len(out) < maxOutputVersions-1 || len(out) < maxOutputVersions && (found || v.ItemID == item) {
			out = append(out, v)
		}
	}
	if !found {
		return "", nil, os.ErrNotExist
	}
	return output, out, nil
}

// offerShare is what became of the share when a version of it was offered.
// It names a number, never the people.
type offerShare struct {
	State  string `json:"state"`
	People int    `json:"people,omitempty"`
}

var offerShareStates = map[string]bool{"updated": true, "held_by_owner": true, "superseded": true, "not_updated": true, "unconfirmed": true}

// offerShareUnconfirmed: somebody follows an output of this person, but the
// gateway did not answer in time.
var offerShareUnconfirmed = &offerShare{State: "unconfirmed"}

type waitingOffer struct {
	id   int64
	item string
	sent bool
	done chan *offerShare
}

// outputWatch is the meeting point of offers and the gateway's one waiting
// request. It holds nothing that must survive a restart: the gateway reads
// the versions again whenever it reconnects.
type outputWatch struct {
	mu      sync.Mutex
	news    bool
	polls   int
	lease   time.Time
	next    int64
	waiting []*waitingOffer
	wake    chan struct{}
}

func (o *outputWatch) signalLocked() {
	o.news = true
	if o.wake != nil {
		close(o.wake)
		o.wake = nil
	}
}

// changed tells the gateway that an export was removed.
func (o *outputWatch) changed() {
	o.mu.Lock()
	o.signalLocked()
	o.mu.Unlock()
}

// offered tells the gateway of a new export and waits for what became of the
// share, nil when none is known to be concerned.
func (o *outputWatch) offered(ctx context.Context, item string, wait time.Duration) *offerShare {
	o.mu.Lock()
	o.signalLocked()
	if o.polls == 0 && !time.Now().Before(o.lease) {
		o.mu.Unlock()
		return nil
	}
	if len(o.waiting) >= maxWaitingOffers {
		o.mu.Unlock()
		return offerShareUnconfirmed
	}
	o.next++
	w := &waitingOffer{id: o.next, item: item, done: make(chan *offerShare, 1)}
	o.waiting = append(o.waiting, w)
	o.mu.Unlock()
	timer := time.NewTimer(wait)
	defer timer.Stop()
	defer o.settle(w.id, nil)
	select {
	case share := <-w.done:
		return share
	case <-timer.C:
	case <-ctx.Done():
	}
	return offerShareUnconfirmed
}

func (o *outputWatch) settle(id int64, share *offerShare) {
	o.mu.Lock()
	defer o.mu.Unlock()
	for i, w := range o.waiting {
		if w.id == id {
			w.done <- share
			o.waiting = append(o.waiting[:i:i], o.waiting[i+1:]...)
			return
		}
	}
}

type outputEvent struct {
	ID     int64  `json:"id"`
	ItemID string `json:"item_id"`
}

// poll waits for news: a new export or a removal since the last answer.
func (o *outputWatch) poll(ctx context.Context, wait time.Duration) (bool, []outputEvent) {
	timer := time.NewTimer(wait)
	defer timer.Stop()
	o.mu.Lock()
	o.polls++
	o.lease = time.Now().Add(outputLease)
	for !o.news && ctx.Err() == nil {
		if o.wake == nil {
			o.wake = make(chan struct{})
		}
		wake := o.wake
		o.mu.Unlock()
		stop := false
		select {
		case <-wake:
		case <-timer.C:
			stop = true
		case <-ctx.Done():
		}
		o.mu.Lock()
		if stop {
			break
		}
	}
	defer o.mu.Unlock()
	o.polls--
	o.lease = time.Now().Add(outputLease)
	if ctx.Err() != nil {
		// The gateway went away; nothing it was told has been received.
		return false, nil
	}
	news := o.news
	o.news = false
	events := []outputEvent{}
	for _, w := range o.waiting {
		if !w.sent {
			w.sent = true
			events = append(events, outputEvent{w.id, w.item})
		}
	}
	return news, events
}

func (o *outputWatch) detach() {
	o.mu.Lock()
	o.lease = time.Time{}
	waiting := o.waiting
	o.waiting = nil
	o.mu.Unlock()
	for _, w := range waiting {
		w.done <- nil
	}
}

// OutputHandler serves the gateway's two routes about outputs.
func (c *ConversationController) OutputHandler(cfg transport.Config, trusted func(*http.Request) bool) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if !historyAuthorized(cfg, trusted, r) {
			snapshotError(w, 403, "cross_user_denied")
			return
		}
		if r.URL.RawPath != "" || r.URL.RawQuery != "" || len(r.TransferEncoding) != 0 {
			snapshotError(w, 400, "invalid_request")
			return
		}
		if r.URL.Path == OutputOffersPath {
			c.outputOffers(w, r)
			return
		}
		item, ok := strings.CutPrefix(r.URL.Path, OutputVersionsPath)
		if !ok || r.Method != http.MethodGet || r.ContentLength > 0 || !viewIDPattern.MatchString(item) && !fileOfferIDPattern.MatchString(item) {
			snapshotError(w, 400, "invalid_request")
			return
		}
		output, versions, err := outputVersions(cfg.Home, item)
		if errors.Is(err, os.ErrNotExist) || errors.Is(err, unix.ENOENT) {
			snapshotError(w, 404, "view_not_found")
			return
		}
		if err != nil {
			snapshotError(w, 503, "view_store_unavailable")
			return
		}
		historyJSON(w, map[string]any{"schema_version": 1, "output": output, "versions": versions})
	})
}

func (c *ConversationController) outputOffers(w http.ResponseWriter, r *http.Request) {
	var req struct {
		Results []struct {
			ID    int64       `json:"id"`
			Share *offerShare `json:"share"`
		} `json:"results"`
		Detach bool `json:"detach"`
	}
	if r.Method != http.MethodPost || !strictViewBody(w, r, &req) {
		snapshotError(w, 400, "invalid_request")
		return
	}
	for _, result := range req.Results {
		if s := result.Share; s != nil && (!offerShareStates[s.State] || s.People > 64 || (s.People < 1) != (s.State == "unconfirmed")) {
			snapshotError(w, 400, "invalid_request")
			return
		}
	}
	for _, result := range req.Results {
		c.outputs.settle(result.ID, result.Share)
	}
	news, events := false, []outputEvent{}
	if req.Detach {
		c.outputs.detach()
	} else {
		_ = http.NewResponseController(w).SetWriteDeadline(time.Now().Add(outputPollTime + 10*time.Second))
		ctx, cancel := context.WithCancel(r.Context())
		defer cancel()
		if c.life != nil {
			// A stopping daemon does not wait for the gateway's request.
			defer context.AfterFunc(c.life, cancel)()
		}
		news, events = c.outputs.poll(ctx, outputPollTime)
	}
	historyJSON(w, map[string]any{"schema_version": 1, "news": news, "offers": events})
}
