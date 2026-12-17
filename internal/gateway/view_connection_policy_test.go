//go:build linux

package gateway

import (
	"net/http"
	"strings"
	"testing"
)

func TestConnectionAllowlistVersionGate(t *testing.T) {
	const grease = `"Not.A/Brand";v="99", `
	for _, tc := range []struct {
		name, brands, full string
		want               bool
	}{
		{"no client hints (Firefox, Safari, older browsers)", "", "", false},
		{"Chromium 152", grease + `"Chromium";v="152"`, "", false},
		{"Chromium 156", grease + `"Chromium";v="156", "Google Chrome";v="156"`, "", false},
		{"Chromium 157 with only the major known", grease + `"Chromium";v="157"`, "", false},
		{"Chromium 157, build before the fix", grease + `"Chromium";v="157"`, grease + `"Chromium";v="157.0.8093.0"`, false},
		{"Chromium 157, first fixed build", grease + `"Chromium";v="157"`, grease + `"Chromium";v="157.0.8094.0"`, true},
		{"Chromium 157, later build", grease + `"Chromium";v="157"`, grease + `"Chromium";v="157.0.8103.78"`, true},
		{"Chromium 158 by major alone", grease + `"Chromium";v="158", "Microsoft Edge";v="158"`, "", true},
		{"full version wins over the major", grease + `"Chromium";v="158"`, `"Chromium";v="156.0.8072.0"`, false},
		{"Chromium 156 full version", grease + `"Chromium";v="156"`, `"Chromium";v="156.0.8078.80"`, false},
		{"brand other than Chromium", `"Google Chrome";v="170"`, "", false},
		{"unreadable version", `"Chromium";v="x"`, "", false},
	} {
		r, _ := http.NewRequest("GET", "https://x.test/", nil)
		if tc.brands != "" {
			r.Header.Set("Sec-CH-UA", tc.brands)
		}
		if tc.full != "" {
			r.Header.Set("Sec-CH-UA-Full-Version-List", tc.full)
		}
		if got := connectionAllowlistFor(r); got != tc.want {
			t.Errorf("%s: %v", tc.name, got)
		}
	}
}

// Every response of a view host and of the public link host, errors
// included, carries the header for a browser that handles it, and none
// carries it for one that does not.
func TestViewHostsSendConnectionAllowlistByBrowserVersion(t *testing.T) {
	d := newLinkHostDesk(t)
	a := d.publish(d.ensure(viewTestA).AddressID, 7)
	ta := linkToken(t, a)
	type request struct{ name, host, path string }
	requests := []request{
		{"link host file", linkHost, "/" + ta + "/site/app.js"},
		{"link host unknown token", linkHost, "/" + strings.Repeat("A", 43) + "/x"},
		{"link host root", linkHost, "/"},
		{"view host without a session", d.host(viewTestA), "/site/index.html"},
		{"old link host file", d.a.viewLinkHost(a.AddressID), "/" + ta + "/site/app.js"},
	}
	for _, browser := range []struct {
		name, brands, full string
		want               bool
	}{
		{"current Chromium", `"Chromium";v="158"`, "", true},
		{"Chromium 155", `"Chromium";v="155"`, "", false},
		{"no hints", "", "", false},
	} {
		for _, q := range requests {
			res := d.do("GET", q.host, q.path, "", func(r *http.Request) {
				if browser.brands != "" {
					r.Header.Set("Sec-CH-UA", browser.brands)
				}
			})
			readBody(res)
			d.drain()
			got := res.Header.Get("Connection-Allowlist")
			if browser.want && got != "(response-origin)" || !browser.want && got != "" {
				t.Errorf("%s, %s: %d Connection-Allowlist %q", browser.name, q.name, res.StatusCode, got)
			}
			if res.Header.Get("Accept-CH") != "Sec-CH-UA-Full-Version-List" || res.Header.Get("Critical-CH") != "" {
				t.Errorf("%s, %s: hints requested as %q / %q", browser.name, q.name, res.Header.Get("Accept-CH"), res.Header.Get("Critical-CH"))
			}
			assertViewCSP(t, res, q.name)
		}
	}
}
