//go:build linux

package ironproxy

import (
	"bufio"
	"bytes"
	"encoding/base64"
	"encoding/json"
	"fmt"
	"io"
	"os"
	"regexp"
	"slices"
	"strconv"
	"strings"
	"sync"
	"syscall"
	"time"
)

// Which request spends a site API key, and whose. Iron substitutes a
// placeholder wherever it finds one as a substring of the configured header
// (inside a decoded Basic credential too), so the question asked here must
// never be narrower than iron's: every header value in which any placeholder
// could be found is either recognized as exactly one person's call to one
// service, or refused before iron substitutes. A request with no placeholder
// in it at all is none of this service's business and passes untouched; that
// is every model, search and Slack call on a host a site API shares.

// decisionTransform is the name iron's log gives the decision service.
const decisionTransform = "site-api-limits"

// placeholderShape is what siteAPIPlaceholder makes. The shape, not the list
// of current placeholders, marks a header: an iron that still runs an older
// configuration may know a placeholder this process no longer does.
var placeholderShape = regexp.MustCompile(`ohs_[A-Za-z0-9_-]{43}`)

// Refusal reasons a client sees in the X-Open-Habitat-Refusal header and the
// body. They say whose decision it was: none of these is the provider's.
const (
	refusalCredential  = "site-api-credential" // a placeholder that is not exactly one known call
	refusalUnavailable = "site-api-unavailable"
	refusalRemoved     = "site-api-removed" // the person's limit is 0
	refusalLimit       = "site-api-daily-limit"
	refusalPaused      = "site-api-paused" // a site rule leaves site API keys out
	// Iron could not pass on an answer from this host a moment ago.
	refusalUnrelayable = "site-api-answer-not-relayed"
)

func refusal(status int, reason, message string, headers ...[2]string) decisionReply {
	body, _ := json.Marshal(map[string]any{"error": map[string]string{"type": "open_habitat_site_api", "code": reason, "message": message}})
	return decisionReply{status: status, body: string(body),
		headers: append([][2]string{{"Content-Type", "application/json"}, {"Cache-Control", "no-store"}, {"X-Open-Habitat-Refusal", reason}}, headers...)}
}

func retryAfter(seconds int64) [2]string {
	return [2]string{"Retry-After", strconv.FormatInt(max(seconds, 1), 10)}
}

// siteCall is one recognized use of a site API key.
type siteCall struct{ person, service, host string }

// decisionIndex is what the state directory says about site API keys now.
type decisionIndex struct {
	routes    map[string]siteCall // placeholder to its person and service
	services  map[string]SiteAPI
	suspended map[string]bool
}

func (d Dir) decisionIndex() (*decisionIndex, error) {
	r, err := d.readSiteAPIs()
	if err != nil {
		return nil, err
	}
	tokens, err := d.readTokens()
	if err != nil {
		return nil, err
	}
	x := &decisionIndex{routes: map[string]siteCall{}, services: map[string]SiteAPI{}}
	if x.suspended, err = d.readSuspended(); err != nil {
		return nil, err
	}
	for _, v := range r.list {
		x.services[v.ID] = v
		for person, token := range tokens {
			x.routes[siteAPIPlaceholder(token, v.ID)] = siteCall{person: person, service: v.ID}
		}
	}
	return x, nil
}

// marked lists the header values iron could substitute a placeholder in.
func marked(q decisionRequest) (found []decisionHeader) {
	for _, h := range q.headers {
		for _, v := range h.values {
			text := v
			if strings.EqualFold(h.name, "Authorization") {
				// Exactly iron's own reading of a Basic credential.
				if rest, ok := strings.CutPrefix(v, "Basic "); ok {
					if decoded, err := base64.StdEncoding.DecodeString(rest); err == nil {
						text = string(decoded)
					}
				}
			}
			if placeholderShape.MatchString(text) || placeholderShape.MatchString(v) {
				found = append(found, decisionHeader{h.name, []string{v}})
			}
		}
	}
	return found
}

// recognize returns the call q makes with a site key, nil with a zero reply
// when q carries no placeholder, or the refusal. found is marked(q).
func (x *decisionIndex) recognize(q decisionRequest, found []decisionHeader) (*siteCall, decisionReply) {
	if len(found) == 0 {
		return nil, decisionReply{}
	}
	refuse := refusal(403, refusalCredential, "This request does not carry exactly one site API placeholder in the header and form its service uses on that service's own host.")
	if len(found) != 1 || q.method == "CONNECT" || q.sni == "" {
		return nil, refuse
	}
	name, value := found[0].name, found[0].values[0]
	for _, h := range q.headers {
		if strings.EqualFold(h.name, name) && (len(h.values) != 1 || h.name != name) {
			return nil, refuse // the same header again, or under another spelling
		}
	}
	call, known := x.routes[placeholderShape.FindString(value)]
	svc := x.services[call.service]
	host := strings.TrimSuffix(strings.ToLower(q.host), ":443")
	if !known || host != q.sni || !slices.Contains(svc.Hosts, host) || !strings.EqualFold(name, svc.Header) ||
		value != (SiteAPIDraft{SiteAPI: svc}).HeaderValue(placeholderShape.FindString(value)) {
		return nil, refuse
	}
	if x.suspended[call.person] {
		return nil, refusal(403, refusalRemoved, "This service is not available to you.")
	}
	call.host = host
	return &call, decisionReply{}
}

// Decider answers iron for one state directory. It reads what the gateway
// filed there whenever a file has changed, so nothing has to tell it about a
// new key, person, suspension or limit, and it never trusts a snapshot older
// than the files.
type Decider struct {
	dir    Dir
	now    func() time.Time
	ledger *usageLedger // nil when the counts could not be opened
	// paused reads the site's rule at each call with a site key; nil where
	// there is none. Keys, limits and counts stay as they are.
	paused func() bool

	mu     sync.Mutex
	stamp  string
	index  *decisionIndex
	limits SiteAPILimits
	// known is the last index admission read, for the reader of iron's log,
	// which must not read files itself.
	known *decisionIndex
	// held is until when site key calls to a host are refused because iron
	// could not relay an answer from it (see observeLog).
	held map[string]time.Time
}

// NewDecider opens the counts of dir. With counts it cannot open it still
// answers: calls without a placeholder pass and every site key call is
// refused, which is what an unknown count must mean.
func NewDecider(dir Dir, now func() time.Time) *Decider {
	s := &Decider{dir: dir, now: now, held: map[string]time.Time{}}
	s.ledger, _ = openUsageLedger(dir, now)
	return s
}

// Counting reports whether the counts opened.
func (s *Decider) Counting() bool { return s.ledger != nil }

func (s *Decider) Close() {
	if s.ledger != nil {
		s.ledger.close()
	}
}

func (s *Decider) snapshot() (*decisionIndex, SiteAPILimits, error) {
	var stamp strings.Builder
	for _, path := range []string{s.dir.siteAPIs(), s.dir.tokens(), s.dir.suspended(), s.dir.siteAPILimits()} {
		if st, err := os.Lstat(path); err == nil {
			sys, _ := st.Sys().(*syscall.Stat_t)
			var ino uint64
			if sys != nil {
				ino = sys.Ino
			}
			fmt.Fprintf(&stamp, "%d.%d.%d;", ino, st.Size(), st.ModTime().UnixNano())
		} else {
			stamp.WriteString("-;")
		}
	}
	s.mu.Lock()
	defer s.mu.Unlock()
	if s.index != nil && s.stamp == stamp.String() {
		return s.index, s.limits, nil
	}
	s.index = nil
	index, err := s.dir.decisionIndex()
	if err != nil {
		return nil, SiteAPILimits{}, err
	}
	limits, err := s.dir.readSiteAPILimits()
	if err != nil {
		return nil, SiteAPILimits{}, err
	}
	// The stamp is from before the read: a file replaced meanwhile differs
	// from it at the next call, which then reads again.
	s.stamp, s.index, s.limits, s.known = stamp.String(), index, limits, index
	return index, limits, nil
}

func (s *Decider) decide(q decisionRequest) decisionReply {
	found := marked(q)
	if len(found) == 0 {
		return decisionReply{}
	}
	if s.paused != nil && s.paused() {
		return refusal(403, refusalPaused, "The site administrator has paused site API keys.")
	}
	unavailable := refusal(503, refusalUnavailable, "Site API keys cannot be used right now.", retryAfter(30))
	if s.ledger == nil {
		return unavailable
	}
	index, limits, err := s.snapshot()
	if err != nil {
		return unavailable
	}
	call, reply := index.recognize(q, found)
	if call == nil {
		return reply
	}
	now := s.now()
	s.mu.Lock()
	until := s.held[call.host]
	s.mu.Unlock()
	if until.After(now) {
		return refusal(503, refusalUnrelayable, "An answer from this service could not be passed on, so calls with its site key are paused for a while. The earlier call may have been carried out.", retryAfter(int64(until.Sub(now).Seconds())+1))
	}
	limit, limited, _ := limits.For(call.person, call.service)
	switch {
	case !limited:
		limit = -1
	case limit == 0:
		return refusal(403, refusalRemoved, "This service is not available to you.")
	}
	admitted, err := s.ledger.admit(call.person, call.service, limit)
	if err != nil {
		return unavailable
	}
	if !admitted {
		return refusal(429, refusalLimit, "Your daily limit for this service's key is used up. It renews at midnight; the site administrator decides the limit.",
			retryAfter(int64(nextMidnight(now).Sub(now).Seconds())+1))
	}
	return decisionReply{}
}

// relayHold is how long site key calls to a host are refused after iron
// failed to pass on an answer from it.
const relayHold = 10 * time.Minute

// observeLog copies iron's log to out unchanged and reads one thing from it.
// Iron asks the decision service a second time when the upstream has
// answered, and when that call fails (it does for an answer header that is
// not UTF-8, before the call even leaves iron) the client gets a 502 for a
// request the upstream carried out. Nothing in iron's configuration prevents
// the client's repeat from being carried out as well; a site key call that is
// refused here, before forwarding, is. So the host of such a failure takes no
// site key calls for a while. Calls without a placeholder are not touched.
//
// It returns when in ends, and never stops reading before that: iron must not
// block on its own log.
func (s *Decider) observeLog(in io.Reader, out io.Writer) {
	r := bufio.NewReaderSize(in, 64<<10)
	var line []byte
	whole := true
	for {
		part, err := r.ReadSlice('\n')
		if len(part) > 0 {
			_, _ = out.Write(part)
			if whole && len(line)+len(part) <= 1<<20 {
				line = append(line, part...)
			} else {
				whole = false // too long to be a record this reads
			}
		}
		if err == bufio.ErrBufferFull {
			continue
		}
		if whole && len(line) > 0 {
			s.observe(line)
		}
		line, whole = line[:0], true
		if err != nil {
			return
		}
	}
}

func (s *Decider) observe(line []byte) {
	s.observeAnswer(line)
	if !bytes.Contains(line, []byte(`"response_transforms"`)) || !bytes.Contains(line, []byte(`"error"`)) {
		return
	}
	var record struct {
		Audit struct {
			Host string `json:"host"`
		} `json:"audit"`
		Response []struct {
			Name   string `json:"name"`
			Action string `json:"action"`
		} `json:"response_transforms"`
	}
	if json.Unmarshal(line, &record) != nil || record.Audit.Host == "" {
		return
	}
	for _, t := range record.Response {
		if t.Name == decisionTransform && t.Action == "error" {
			s.mu.Lock()
			s.held[strings.TrimSuffix(strings.ToLower(record.Audit.Host), ":443")] = s.now().Add(relayHold)
			s.mu.Unlock()
			return
		}
	}
}

// observeAnswer reads from iron's record of a call whether the service took
// the site key iron put in: the status of an answer the upstream gave to a
// request in which iron swapped a site key. 401 and 403 count against the
// key, any other answer below 500 for it; an answer iron made itself or could
// not pass on says nothing. Iron's record names the host and the header of
// the swap, not the service, so services that share both are counted
// together: this is a signal for the gateway to test the key, never by
// itself the finding that a key stopped working. Nothing of the request is
// kept: not its path, its person or its time beyond the run's first and last.
func (s *Decider) observeAnswer(line []byte) {
	if s.ledger == nil || !bytes.Contains(line, []byte(`"swapped"`)) {
		return
	}
	var record struct {
		Audit struct {
			Host   string `json:"host"`
			Action string `json:"action"`
			Status int    `json:"status_code"`
		} `json:"audit"`
		Request []struct {
			Name        string `json:"name"`
			Annotations struct {
				Swapped []struct {
					Secret    string   `json:"secret"`
					Locations []string `json:"locations"`
				} `json:"swapped"`
			} `json:"annotations"`
		} `json:"request_transforms"`
		Response []struct {
			Action string `json:"action"`
		} `json:"response_transforms"`
	}
	if json.Unmarshal(line, &record) != nil || record.Audit.Action != "allow" || len(record.Response) == 0 ||
		record.Audit.Status < 200 || record.Audit.Status >= 500 {
		return
	}
	for _, t := range record.Response {
		if t.Action != "allow" {
			return
		}
	}
	var headers []string
	for _, t := range record.Request {
		if t.Name != "secrets" {
			continue
		}
		for _, swap := range t.Annotations.Swapped {
			if swap.Secret != s.dir.siteAPIs() {
				continue
			}
			for _, location := range swap.Locations {
				if name, ok := strings.CutPrefix(location, "header:"); ok {
					headers = append(headers, name)
				}
			}
		}
	}
	if len(headers) == 0 {
		return
	}
	// What admission last read: the call this record is of was admitted from
	// it or from a later one. The log's reader touches no file.
	s.mu.Lock()
	index := s.known
	s.mu.Unlock()
	if index == nil {
		return
	}
	host := strings.TrimSuffix(strings.ToLower(record.Audit.Host), ":443")
	denied := record.Audit.Status == 401 || record.Audit.Status == 403
	for id, svc := range index.services {
		if slices.Contains(svc.Hosts, host) && slices.ContainsFunc(headers, func(name string) bool { return strings.EqualFold(name, svc.Header) }) {
			s.ledger.answered(id, denied)
		}
	}
}
