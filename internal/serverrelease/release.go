package serverrelease

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"regexp"
	"strings"
	"sync"
	"time"

	"golang.org/x/mod/semver"
)

const (
	releaseList      = "https://api.github.com/repos/Open-Habitat/open-habitat/releases"
	releasePages     = 3
	releasePageSize  = 100
	releasePageBytes = 4 << 20
)

// The packaging contract allows prerelease identifiers but not build metadata.
// Require the full version: semver itself accepts abbreviated forms too.
var releaseTagPattern = regexp.MustCompile(`^v(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)(-[0-9A-Za-z-]+(\.[0-9A-Za-z-]+)*)?$`)

func validReleaseTag(tag string) bool {
	return len(tag) <= 64 && releaseTagPattern.MatchString(tag) && semver.IsValid(tag)
}

type Release struct {
	Tag         string    `json:"tag"`
	PublishedAt time.Time `json:"published_at"`
	Prerelease  bool      `json:"prerelease"`
}

type Result struct {
	SchemaVersion int        `json:"schema_version"`
	Status        string     `json:"status"`
	CheckedAt     *time.Time `json:"checked_at,omitempty"`
	Release       *Release   `json:"release,omitempty"`
}

// One cache per serving gateway. Waiters share a bounded in-flight read;
// disconnecting a tab does not cancel the shared read or allow another one.
// After a failed refresh, do not pass off a withdrawn or stale tag as current.
type Cache struct {
	mu        sync.Mutex
	transport http.RoundTripper
	pending   chan struct{}
	until     time.Time
	checked   time.Time
	latest    *Release
}

// NewCache uses transport for the fixed GitHub release lookup. A nil transport
// uses the standard HTTPS transport.
func NewCache(transport http.RoundTripper) *Cache { return &Cache{transport: transport} }

// Compare reports whether the latest published release is newer than version.
func (c *Cache) Compare(ctx context.Context, version string, now func() time.Time) (reply Result) {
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
		latest := *c.latest
		reply.Release = &latest
	}
	return
}

func (c *Cache) refresh(now func() time.Time) {
	ctx, cancel := context.WithTimeout(context.Background(), 6*time.Second)
	defer cancel()
	// Use the serving process's existing HTTPS egress. Never add authentication,
	// honor upstream redirects, or forward browser headers.
	client := &http.Client{Transport: c.transport, CheckRedirect: func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse }}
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

func readReleaseList(ctx context.Context, client *http.Client) (*Release, error) {
	var latest *Release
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

func readReleasePage(ctx context.Context, client *http.Client, page int) (bool, []Release, error) {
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
	var releases []Release
	for _, entry := range entries {
		if entry.Draft != nil && *entry.Draft {
			continue
		}
		if entry.Draft == nil || entry.Prerelease == nil || entry.PublishedAt == nil || entry.PublishedAt.IsZero() || entry.PublishedAt.Year() < 1 || entry.PublishedAt.Year() > 9999 || !validReleaseTag(entry.Tag) {
			return false, nil, errReleaseMetadata
		}
		releases = append(releases, Release{entry.Tag, *entry.PublishedAt, *entry.Prerelease})
	}
	link := strings.Join(res.Header.Values("Link"), ",")
	return nextReleasePage.MatchString(link), releases, nil
}
