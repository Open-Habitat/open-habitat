//go:build linux && newest_release_trial

package host

import (
	"context"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"time"
)

const trialOfficialReleases = "https://api.github.com/repos/Open-Habitat/open-habitat/releases"

// Collect the official list, not /latest (which is not numeric selection).
// Page URLs are constructed, never supplied by a mirror or a Link header.
// A duplicate tag or a publication newer than the dated observation causes
// the consumer to refuse and obtain a fresh handoff.
func trialOfficialCatalog(ctx context.Context, client *http.Client, asOf time.Time) ([]trialPublication, error) {
	c := *client
	c.CheckRedirect = func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse }
	if c.Timeout == 0 || c.Timeout > 45*time.Second {
		c.Timeout = 45 * time.Second
	}
	const pageSize, maxPages, maxBytes = 100, 50, 16 << 20
	var all []trialPublication
	for page := 1; page <= maxPages; page++ {
		req, err := http.NewRequestWithContext(ctx, http.MethodGet, fmt.Sprintf("%s?per_page=%d&page=%d", trialOfficialReleases, pageSize, page), nil)
		if err != nil {
			return nil, err
		}
		req.Header.Set("Accept", "application/vnd.github+json")
		req.Header.Set("X-GitHub-Api-Version", "2022-11-28")
		resp, err := c.Do(req)
		if err != nil {
			return nil, err
		}
		if resp.StatusCode != http.StatusOK {
			resp.Body.Close()
			return nil, fmt.Errorf("%w: official release list HTTP %d on page %d", errTrialPublication, resp.StatusCode, page)
		}
		b, err := io.ReadAll(io.LimitReader(resp.Body, maxBytes+1))
		resp.Body.Close()
		var entries []trialPublication
		if err != nil || len(b) > maxBytes || json.Unmarshal(b, &entries) != nil || entries == nil || len(entries) > pageSize {
			return nil, fmt.Errorf("%w: unreadable official release list on page %d", errTrialPublication, page)
		}
		all = append(all, entries...)
		if len(entries) < pageSize {
			if _, err := trialHead(all, asOf); err != nil {
				return nil, err
			}
			return all, nil
		}
	}
	return nil, fmt.Errorf("%w: official release list exceeds %d pages", errTrialPublication, maxPages)
}

// Construct the connected agent's dated handoff from the authenticated head
// manifest. Offline the same refs are rechecked against separately delivered
// trusted metadata, never looked up from the asset source.
func trialOfflineHandoff(ctx context.Context, catalog []trialPublication, asOf time.Time, installedTag, arch string, open trialOpenAsset) (trialHandoff, error) {
	if asOf.IsZero() || !trialStable.MatchString(installedTag) || arch != "amd64" && arch != "arm64" {
		return trialHandoff{}, errTrialPublication
	}
	head, err := trialHead(catalog, asOf)
	if err != nil || trialVersionOrder(head.Tag, installedTag) < 0 {
		return trialHandoff{}, errTrialPublication
	}
	r, err := trialManifest(ctx, head, arch, asOf, open)
	if err != nil {
		return trialHandoff{}, err
	}
	sources := make(map[string]string, len(r.manifest.Artifacts))
	for _, a := range r.manifest.Artifacts {
		tag := a.ArchiveRelease
		if tag == "" {
			tag = head.Tag
		}
		sources[a.Archive] = tag
	}
	return trialHandoff{asOf, head.Tag, installedTag, sources, catalog}, nil
}
