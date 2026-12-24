//go:build linux && newest_release_trial

package host

import (
	"bytes"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"strings"
	"testing"
	"time"
)

type trialRoundTrip func(*http.Request) (*http.Response, error)

func (f trialRoundTrip) RoundTrip(req *http.Request) (*http.Response, error) { return f(req) }

func TestNewestReleaseTrialOfficialCatalog(t *testing.T) {
	at := time.Date(2026, 1, 2, 0, 0, 0, 0, time.UTC)
	for _, scenario := range []string{"complete", "mutable head", "duplicate", "redirect", "failed page"} {
		t.Run(scenario, func(t *testing.T) {
			pages := 0
			client := &http.Client{Transport: trialRoundTrip(func(req *http.Request) (*http.Response, error) {
				pages++
				if req.Method != http.MethodGet || req.URL.String() != fmt.Sprintf("%s?per_page=100&page=%d", trialOfficialReleases, pages) || pages > 2 {
					t.Fatalf("unexpected official request: %s %s", req.Method, req.URL)
				}
				if scenario == "redirect" {
					return &http.Response{StatusCode: 302, Header: http.Header{"Location": {"https://mirror.invalid/releases"}}, Body: io.NopCloser(strings.NewReader(""))}, nil
				}
				if scenario == "failed page" && pages == 2 {
					return &http.Response{StatusCode: 503, Body: io.NopCloser(strings.NewReader(""))}, nil
				}
				var entries []trialPublication
				published := at.Add(-time.Hour)
				if pages == 1 {
					// Publication order is not the version order.
					for i := 99; i >= 0; i-- {
						entries = append(entries, trialPublication{Tag: fmt.Sprintf("v1.0.%d", i), Immutable: true, PublishedAt: published})
					}
				} else {
					entries = []trialPublication{{Tag: "v1.0.100", Immutable: scenario != "mutable head", PublishedAt: published}}
					if scenario == "duplicate" {
						entries[0].Tag = "v1.0.99"
					}
				}
				b, err := json.Marshal(entries)
				mustSelector(t, err)
				return &http.Response{StatusCode: http.StatusOK, Body: io.NopCloser(bytes.NewReader(b))}, nil
			})}
			catalog, err := trialOfficialCatalog(t.Context(), client, at)
			if scenario != "complete" {
				if err == nil || catalog != nil {
					t.Fatalf("used an incomplete catalog: %v", err)
				}
				return
			}
			mustSelector(t, err)
			head, err := trialHead(catalog, at)
			if err != nil || pages != 2 || head.Tag != "v1.0.100" {
				t.Fatalf("selected %+v in %d pages: %v", head, pages, err)
			}
		})
	}
}
