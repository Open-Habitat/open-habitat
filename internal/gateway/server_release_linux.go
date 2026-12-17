package gateway

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net"
	"net/http"
	"regexp"
	"strings"
	"sync"
	"time"

	"github.com/open-habitat/open-habitat/internal/udssecure"
	"golang.org/x/mod/semver"
)

const (
	serverReleasePath = "/api/v1/server/release"
	releaseList       = "https://api.github.com/repos/Open-Habitat/open-habitat/releases"
	releasePages      = 3
	releasePageSize   = 100
	releasePageBytes  = 4 << 20
)

// The packaging contract allows prerelease identifiers but not build metadata.
// Require the full version: semver itself accepts abbreviated forms too.
var releaseTagPattern = regexp.MustCompile(`^v(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)(-[0-9A-Za-z-]+(\.[0-9A-Za-z-]+)*)?$`)

func validReleaseTag(tag string) bool {
	return len(tag) <= 64 && releaseTagPattern.MatchString(tag) && semver.IsValid(tag)
}

type publishedRelease struct {
	Tag         string    `json:"tag"`
	PublishedAt time.Time `json:"published_at"`
	Prerelease  bool      `json:"prerelease"`
}

type serverReleaseReply struct {
	SchemaVersion int               `json:"schema_version"`
	Status        string            `json:"status"`
	CheckedAt     *time.Time        `json:"checked_at,omitempty"`
	Release       *publishedRelease `json:"release,omitempty"`
}

// One cache per serving gateway. Waiters share a bounded in-flight read;
// disconnecting a tab does not cancel the shared read or allow another one.
// After a failed refresh, do not pass off a withdrawn or stale tag as current.
type serverReleaseCache struct {
	mu      sync.Mutex
	client  *http.Client // only overridden in synthetic tests
	pending chan struct{}
	until   time.Time
	checked time.Time
	latest  *publishedRelease
}

func (c *serverReleaseCache) compare(ctx context.Context, version string, now func() time.Time) (reply serverReleaseReply) {
	reply.SchemaVersion = 1
	installed := "v" + strings.TrimPrefix(version, "v")
	if installed == "v0.0.0-dev" || !validReleaseTag(installed) {
		reply.Status = "unknown_version"
		return
	}
	reply.Status = "unavailable"
	c.mu.Lock()
	if c.pending == nil && (c.until.IsZero() || !now().Before(c.until)) {
		c.pending = make(chan struct{})
		go c.refresh(now)
	}
	pending := c.pending
	if pending != nil {
		c.mu.Unlock()
		select {
		case <-pending:
		case <-ctx.Done():
			return
		}
		c.mu.Lock()
	}
	defer c.mu.Unlock()
	if c.checked.IsZero() {
		return
	}
	checked := c.checked
	reply.CheckedAt = &checked
	reply.Status = "no_newer"
	if c.latest != nil && semver.Compare(c.latest.Tag, installed) > 0 {
		reply.Status = "newer"
		reply.Release = c.latest
	}
	return
}

func (c *serverReleaseCache) refresh(now func() time.Time) {
	ctx, cancel := context.WithTimeout(context.Background(), 6*time.Second)
	defer cancel()
	client := c.client
	if client == nil {
		// Use the gateway's existing HTTPS egress. Never add authentication,
		// honor upstream redirects, or forward browser headers.
		client = &http.Client{CheckRedirect: func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse }}
	}
	latest, err := readReleaseList(ctx, client)
	c.mu.Lock()
	defer c.mu.Unlock()
	finished := now()
	c.checked = time.Time{}
	c.latest = nil
	c.until = finished.Add(5 * time.Minute)
	if err == nil {
		c.checked = finished.UTC().Truncate(time.Second)
		c.latest = latest
		c.until = finished.Add(time.Hour)
	}
	close(c.pending)
	c.pending = nil
}

var errReleaseMetadata = errors.New("release metadata unavailable")
var nextReleasePage = regexp.MustCompile(`(?:^|;)\s*rel="next"(?:\s*[,;]|\s*$)`)

func readReleaseList(ctx context.Context, client *http.Client) (*publishedRelease, error) {
	var latest *publishedRelease
	seen := make(map[string]bool)
	for page := 1; page <= releasePages; page++ {
		// Only the presence of a next relation matters. Its URI is never used.
		next, releases, err := readReleasePage(ctx, client, page)
		if err != nil {
			return nil, err
		}
		if page > 1 && len(releases) == 0 {
			return nil, errReleaseMetadata
		}
		for _, release := range releases {
			if seen[release.Tag] {
				return nil, errReleaseMetadata
			}
			seen[release.Tag] = true
			if latest == nil || semver.Compare(release.Tag, latest.Tag) > 0 {
				latest = &release
			}
		}
		if !next {
			return latest, nil
		}
	}
	return nil, errReleaseMetadata
}

func readReleasePage(ctx context.Context, client *http.Client, page int) (bool, []publishedRelease, error) {
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, fmt.Sprintf("%s?per_page=%d&page=%d", releaseList, releasePageSize, page), nil)
	if err != nil {
		return false, nil, err
	}
	req.Header.Set("Accept", "application/vnd.github+json")
	res, err := client.Do(req)
	if err != nil {
		return false, nil, err
	}
	defer res.Body.Close()
	if res.StatusCode != http.StatusOK {
		return false, nil, errReleaseMetadata
	}
	body, err := io.ReadAll(io.LimitReader(res.Body, releasePageBytes+1))
	var entries []struct {
		Tag         string     `json:"tag_name"`
		Draft       *bool      `json:"draft"`
		Prerelease  *bool      `json:"prerelease"`
		PublishedAt *time.Time `json:"published_at"`
	}
	if err != nil || len(body) > releasePageBytes || json.Unmarshal(body, &entries) != nil || entries == nil || len(entries) > releasePageSize {
		return false, nil, errReleaseMetadata
	}
	var releases []publishedRelease
	for _, entry := range entries {
		if entry.Draft != nil && *entry.Draft {
			continue
		}
		if entry.Draft == nil || entry.Prerelease == nil || entry.PublishedAt == nil || entry.PublishedAt.IsZero() || entry.PublishedAt.Year() < 1 || entry.PublishedAt.Year() > 9999 || !validReleaseTag(entry.Tag) {
			return false, nil, errReleaseMetadata
		}
		releases = append(releases, publishedRelease{entry.Tag, *entry.PublishedAt, *entry.Prerelease})
	}
	link := strings.Join(res.Header.Values("Link"), ",")
	return nextReleasePage.MatchString(link), releases, nil
}

func (a *Auth) serverReleaseHTTP(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Cache-Control", "no-store")
	if r.Method != http.MethodGet || r.RequestURI != serverReleasePath || !a.exact(r, serverReleasePath) || !browserHTTP(r) || r.ContentLength != 0 || len(r.TransferEncoding) != 0 {
		safe(w, 400, "invalid_request")
		return
	}
	s, ok := a.authenticated(r)
	if !ok {
		safe(w, 401, "authentication_required")
		return
	}
	if !a.isAdministrator(s.identity.Subject) {
		safe(w, 403, "admin_required")
		return
	}
	enabled, err := a.serverReleaseEnabled(r.Context(), s.identity)
	if err != nil {
		safe(w, 503, "daemon_unavailable")
		return
	}
	if !enabled {
		safe(w, 403, "feature_disabled")
		return
	}
	if !a.isAdministrator(s.identity.Subject) {
		safe(w, 403, "admin_required")
		return
	}
	reply := a.serverReleases.compare(r.Context(), a.version, a.now)
	// The role or session may have been withdrawn during the network read.
	current, ok := a.authenticated(r)
	if !ok || current.identity.Subject != s.identity.Subject {
		safe(w, 401, "authentication_required")
		return
	}
	if !a.isAdministrator(s.identity.Subject) {
		safe(w, 403, "admin_required")
		return
	}
	w.Header().Set("Content-Type", "application/json")
	_ = json.NewEncoder(w).Encode(reply)
}

// The switch is a preference of the signed-in person. Read it via the same
// mapped, peer-checked daemon as the browser's account preferences; neither
// a browser assertion nor a gateway copy of the account file can enable it.
func (a *Auth) serverReleaseEnabled(ctx context.Context, target Identity) (bool, error) {
	return a.accountExperimentEnabled(ctx, target, "server-update-bell")
}

func (a *Auth) accountExperimentEnabled(ctx context.Context, target Identity, experiment string) (bool, error) {
	if a.snapshotDial == nil && udssecure.Mapped(target.Socket, target.UID) != nil {
		return false, errReleaseMetadata
	}
	ctx, cancel := context.WithTimeout(ctx, 3*time.Second)
	defer cancel()
	transport := &http.Transport{
		DisableKeepAlives:      true,
		MaxResponseHeaderBytes: 16 << 10,
		DialContext: func(ctx context.Context, _, _ string) (net.Conn, error) {
			return a.dialDaemon(ctx, target)
		},
	}
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, "http://unix"+accountPreferencesPath, nil)
	if err != nil {
		return false, err
	}
	res, err := transport.RoundTrip(req)
	if err != nil {
		return false, err
	}
	defer res.Body.Close()
	const capBytes = 16 << 10
	b, err := io.ReadAll(io.LimitReader(res.Body, capBytes+1))
	var prefs struct {
		SchemaVersion int             `json:"schema_version"`
		Experimental  map[string]bool `json:"experimental"`
	}
	if err != nil || res.StatusCode != http.StatusOK || len(b) > capBytes || json.Unmarshal(b, &prefs) != nil || prefs.SchemaVersion != 1 || prefs.Experimental == nil {
		return false, errReleaseMetadata
	}
	return prefs.Experimental[experiment], nil
}
