//go:build linux

package gateway

import (
	"encoding/json"
	"io"
	"net/http"
	"sort"
	"time"

	"github.com/open-habitat/open-habitat/internal/ironproxy"
)

const siteAPILimitsPath = siteAPIKeysPath + "/limits"

// siteAPILimitsHTTP is the administrator's people by keys table and its one
// write. The counts come from the decision service's projection: totals per
// person and key, never anything of a request. Who may see whose totals is
// decided here; today that is administrators.
func (a *Auth) siteAPILimitsHTTP(w http.ResponseWriter, r *http.Request) {
	s, ok := a.authenticated(r)
	if !ok {
		safe(w, 401, "authentication_required")
		return
	}
	read := r.URL.Path == siteAPILimitsPath
	if !a.exact(r, r.URL.Path) || r.URL.RawQuery != "" {
		safe(w, 400, "invalid_request")
		return
	}
	if read && r.Method != http.MethodGet || !read && r.Method != http.MethodPost {
		safe(w, 405, "method_not_allowed")
		return
	}
	if !a.administrationAvailable() {
		safe(w, 503, "administration_unavailable")
		return
	}
	if !a.isAdministrator(s.identity.Subject) {
		safe(w, 403, "admin_required")
		return
	}
	w.Header().Set("Cache-Control", "no-store")
	w.Header().Set("Content-Type", "application/json")
	if !read {
		if reason := a.authorizeWrite(r, s); reason != "" {
			w.Header().Del("Content-Type")
			safe(w, 403, reason)
			return
		}
		var body struct {
			Service string          `json:"service"`
			Person  string          `json:"person"`
			Limit   json.RawMessage `json:"limit"` // absent, null or a number
			Reset   bool            `json:"reset"`
		}
		dec := json.NewDecoder(http.MaxBytesReader(w, r.Body, 4<<10))
		dec.DisallowUnknownFields()
		// Exactly one of a limit (a number or null) and a reset, and a reset
		// only for a person: a default has nothing to return to.
		if r.Header.Get("Content-Type") != "application/json" || dec.Decode(&body) != nil || dec.Decode(new(any)) != io.EOF ||
			(len(body.Limit) == 0) != body.Reset || (body.Reset && body.Person == "") {
			w.Header().Del("Content-Type")
			safe(w, 400, "invalid_request")
			return
		}
		var limit *int64
		if !body.Reset {
			var n *int64
			if json.Unmarshal(body.Limit, &n) != nil || (n != nil && (*n < 0 || *n > ironproxy.MaxSiteAPILimit)) {
				w.Header().Del("Content-Type")
				safe(w, 400, "invalid_request")
				return
			}
			switch {
			case n != nil:
				limit = n
			case body.Person != "":
				none := int64(ironproxy.NoSiteAPILimit)
				limit = &none
			}
		}
		// The body may have arrived long after the checks above: whoever
		// writes must still be an administrator now.
		if !a.isAdministrator(s.identity.Subject) {
			w.Header().Del("Content-Type")
			safe(w, 403, "admin_required")
			return
		}
		if err := a.keys.SetSiteAPILimit(r.Context(), body.Service, body.Person, limit); err != nil {
			w.Header().Del("Content-Type")
			siteAPIKeysError(w, err)
			return
		}
		_ = json.NewEncoder(w).Encode(map[string]any{"schema_version": 1})
		return
	}
	reader, ok := a.broker.(BrokerReader)
	if !ok {
		w.Header().Del("Content-Type")
		safe(w, 503, "broker_unavailable")
		return
	}
	users, err := reader.ListBound(r.Context())
	if err != nil {
		w.Header().Del("Content-Type")
		safe(w, 503, "broker_unavailable")
		return
	}
	services, err := a.keys.SiteAPIs()
	var limits ironproxy.SiteAPILimits
	if err == nil {
		limits, err = a.keys.SiteAPILimits()
	}
	if err != nil {
		w.Header().Del("Content-Type")
		siteAPIKeysError(w, err)
		return
	}
	now := a.now().In(time.Local)
	usage, usageErr := a.keys.SiteAPIUsage(now)
	type count struct{ used, refused int64 }
	today := map[[2]string]count{}
	for _, row := range usage.Rows {
		if usageErr == nil && row.Day == usage.Today {
			today[[2]string{row.Person, row.Service}] = count{row.Admitted, row.Refused}
		}
	}
	type serviceRow struct {
		ID    string `json:"id"`
		Name  string `json:"name"`
		Limit *int64 `json:"limit"`
	}
	type cell struct {
		Service string `json:"service"`
		Used    int64  `json:"used"`
		Refused int64  `json:"refused"`
		Limit   *int64 `json:"limit"`
		Own     bool   `json:"own"`
	}
	type person struct {
		ID    string `json:"id"`
		Name  string `json:"name"`
		Cells []cell `json:"cells"`
	}
	out := struct {
		Version  int          `json:"schema_version"`
		Today    string       `json:"today"`
		Renews   time.Time    `json:"renews"`
		Counts   string       `json:"counts"`
		Services []serviceRow `json:"services"`
		People   []person     `json:"people"`
	}{1, usage.Today, usage.Renews, "available", []serviceRow{}, []person{}}
	if usageErr != nil {
		out.Counts = "unavailable"
	}
	for _, v := range services {
		row := serviceRow{ID: v.ID, Name: v.Name}
		if n, limited := limits.Defaults[v.ID]; limited {
			row.Limit = &n
		}
		out.Services = append(out.Services, row)
	}
	sort.Slice(users, func(i, j int) bool { return users[i].Username < users[j].Username })
	for _, u := range users {
		p := person{ID: u.ID, Name: u.Username, Cells: []cell{}}
		for _, v := range services {
			c := cell{Service: v.ID}
			n := today[[2]string{u.ID, v.ID}]
			c.Used, c.Refused = n.used, n.refused
			if n, limited, own := limits.For(u.ID, v.ID); limited {
				c.Limit, c.Own = &n, own
			} else {
				c.Own = own
			}
			p.Cells = append(p.Cells, c)
		}
		out.People = append(out.People, p)
	}
	_ = json.NewEncoder(w).Encode(out)
}
