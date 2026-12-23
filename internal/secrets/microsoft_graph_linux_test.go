//go:build linux

package secrets

import (
	"context"
	"crypto/tls"
	"crypto/x509"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net"
	"net/http"
	"net/http/httptest"
	"reflect"
	"strings"
	"sync/atomic"
	"testing"
	"time"
)

const syntheticDrive = "b!synthetic_drive-123"

// refusedBeforeDispatch is either of the two reasons nothing was sent.
func refusedBeforeDispatch(err error) bool {
	return errors.Is(err, errMicrosoftReadRefused) || errors.Is(err, errMicrosoftNotGranted)
}

func library(id string) microsoftTarget { return microsoftTarget{kind: microsoftLibrary, id: id} }

func syntheticMicrosoftRead() (microsoftAuthority, microsoftToken) {
	pin := microsoftIdentity{
		Tenant: "11111111-2222-4333-8444-555555555555", Client: "22222222-2222-4333-8444-555555555555",
		HomeAccount: "home-account", LocalObject: "33333333-2222-4333-8444-555555555555",
	}
	return microsoftAuthority{pin: pin, effectiveTenant: pin.Tenant, client: pin.Client, allowed: []string{MicrosoftFilesRead}},
		microsoftToken{identity: pin, scopes: []string{"User.Read", "Files.Read.All", "Sites.Read.All"},
			audience: "https://graph.microsoft.com", bearer: "synthetic-access", expires: time.Now().Add(time.Hour)}
}

// Keep the request built by production intact. Only the dial destination and
// TLS fixture trust are changed; the synthetic endpoint observes a real request.
func syntheticMicrosoftGraph(t *testing.T, handler http.HandlerFunc) (microsoftGraph, *atomic.Int32) {
	t.Helper()
	srv := httptest.NewTLSServer(handler)
	t.Cleanup(srv.Close)
	roots := x509.NewCertPool()
	roots.AddCert(srv.Certificate())
	dials := new(atomic.Int32)
	g := newMicrosoftGraph()
	tr := g.transport
	t.Cleanup(tr.CloseIdleConnections)
	tr.TLSClientConfig = &tls.Config{RootCAs: roots, ServerName: "127.0.0.1"}
	tr.DialContext = func(ctx context.Context, network, addr string) (net.Conn, error) {
		dials.Add(1)
		if addr != "graph.microsoft.com:443" {
			t.Errorf("unexpected outbound target: %q", addr)
			return nil, errors.New("unexpected synthetic target")
		}
		return (&net.Dialer{}).DialContext(ctx, network, srv.Listener.Addr().String())
	}
	return g, dials
}

func TestMicrosoftLibraryReadDispatchAndProjection(t *testing.T) {
	var dispatched atomic.Int32
	g, dials := syntheticMicrosoftGraph(t, func(w http.ResponseWriter, r *http.Request) {
		dispatched.Add(1)
		if r.Method != "GET" || r.Host != "graph.microsoft.com" || r.URL.EscapedPath() != "/v1.0/drives/b%21synthetic_drive-123/root/children" || r.ContentLength != 0 {
			t.Errorf("unexpected effect: %s %s %s (body %d)", r.Method, r.Host, r.URL, r.ContentLength)
		}
		q := r.URL.Query()
		if len(q) != 2 || !reflect.DeepEqual(q["$select"], []string{"id,name,file,folder,remoteItem"}) || !reflect.DeepEqual(q["$top"], []string{"100"}) {
			t.Errorf("unexpected query: %v", q)
		}
		if r.Header.Get("Authorization") != "Bearer synthetic-access" {
			t.Error("request missing synthetic bearer")
		}
		fmt.Fprint(w, `{"value":[
			{"name":"Budget.xlsx","file":{"nested":"https://store.invalid/capability"},"id":"cloud-item","@microsoft.graph.downloadUrl":"https://store.invalid/download","webUrl":"https://site.invalid/item"},
			{"name":"Reports","folder":{"childCount":2},"remoteItem":null},
			{"name":"Shortcut","file":{},"remoteItem":{"id":"other-account"}},
			{"name":"Incoming/Injected","file":{}},
			{"name":"Line\u2028Break","file":{}},
			{"name":"Reverse\u202eExtension","file":{}},
			{"name":"Invalid facet","file":true},
			{"name":"Ambiguous","folder":{},"file":{}}
		],"@odata.nextLink":"https://graph.microsoft.com/v1.0/next?capability=private"}`)
	})
	read, token := syntheticMicrosoftRead()
	out, err := g.listLibraryRoot(t.Context(), read, token, library(syntheticDrive))
	if err != nil {
		t.Fatal(err)
	}
	wire, err := json.Marshal(out)
	if err != nil || string(wire) != `{"entries":[{"name":"Budget.xlsx","kind":"file"},{"name":"Reports","kind":"folder"}],"more":true,"omitted":true}` {
		t.Fatalf("unexpected projection: %s, %v", wire, err)
	}
	if dispatched.Load() != 1 || dials.Load() != 1 {
		t.Fatalf("want one dispatch, got %d requests on %d dials", dispatched.Load(), dials.Load())
	}
}

func TestMicrosoftLibraryReadRefusalsNeverDispatch(t *testing.T) {
	g, dials := syntheticMicrosoftGraph(t, func(w http.ResponseWriter, _ *http.Request) {
		t.Error("denied call reached Graph")
		w.WriteHeader(http.StatusBadRequest)
	})
	cases := map[string]func(*microsoftAuthority, *microsoftToken){
		"off by default":   func(r *microsoftAuthority, _ *microsoftToken) { r.allowed = nil },
		"withdrawn tenant": func(r *microsoftAuthority, _ *microsoftToken) { r.effectiveTenant = "" },
		"app replaced":     func(r *microsoftAuthority, _ *microsoftToken) { r.client = r.pin.LocalObject },
		"no pinned object": func(r *microsoftAuthority, k *microsoftToken) { r.pin.LocalObject, k.identity.LocalObject = "", "" },
		"no home account":  func(r *microsoftAuthority, k *microsoftToken) { r.pin.HomeAccount, k.identity.HomeAccount = "", "" },
		"non-GUID authority": func(r *microsoftAuthority, k *microsoftToken) {
			r.pin.Tenant, r.effectiveTenant, k.identity.Tenant = "common", "common", "common"
		},
		"another token tenant": func(r *microsoftAuthority, k *microsoftToken) { k.identity.Tenant = r.pin.Client },
		"another token client": func(r *microsoftAuthority, k *microsoftToken) { k.identity.Client = r.pin.Tenant },
		"another home account": func(_ *microsoftAuthority, k *microsoftToken) { k.identity.HomeAccount = "other" },
		"another local object": func(r *microsoftAuthority, k *microsoftToken) { k.identity.LocalObject = r.pin.Client },
		"another audience":     func(_ *microsoftAuthority, k *microsoftToken) { k.audience = "https://site.invalid" },
		"narrower grant":       func(_ *microsoftAuthority, k *microsoftToken) { k.scopes = []string{"User.Read", "Sites.Read.All"} },
		"broader not inferred": func(_ *microsoftAuthority, k *microsoftToken) {
			k.scopes = []string{"User.Read", "Files.ReadWrite.All"}
		},
		"no identity scope": func(_ *microsoftAuthority, k *microsoftToken) { k.scopes = []string{"Files.Read.All"} },
		"empty bearer":      func(_ *microsoftAuthority, k *microsoftToken) { k.bearer = "" },
		"oversized bearer":  func(_ *microsoftAuthority, k *microsoftToken) { k.bearer = strings.Repeat("a", (32<<10)+1) },
		"invalid bearer":    func(_ *microsoftAuthority, k *microsoftToken) { k.bearer = "not\r\na-token" },
		"expired":           func(_ *microsoftAuthority, k *microsoftToken) { k.expires = time.Now().Add(-time.Second) },
	}
	for name, mutate := range cases {
		t.Run(name, func(t *testing.T) {
			read, token := syntheticMicrosoftRead()
			mutate(&read, &token)
			if page, err := g.listLibraryRoot(t.Context(), read, token, library(syntheticDrive)); !refusedBeforeDispatch(err) || page.Entries != nil || page.More || page.Omitted {
				t.Fatalf("not refused: %+v, %v", page, err)
			}
			if dials.Load() != 0 {
				t.Fatalf("denied call attempted %d network connections", dials.Load())
			}
		})
	}
	for name, call := range map[string]func(microsoftAuthority, microsoftToken) error{
		"raw drive reference": func(a microsoftAuthority, k microsoftToken) error {
			_, err := g.listLibraryRoot(t.Context(), a, k, library("b!a%2fb/../me"))
			return err
		},
		"no drive": func(a microsoftAuthority, k microsoftToken) error {
			_, err := g.listLibraryRoot(t.Context(), a, k, library(""))
			return err
		},
		"raw site reference": func(a microsoftAuthority, k microsoftToken) error {
			_, err := g.listLibraries(t.Context(), a, k, microsoftTarget{kind: microsoftSite, id: "root/../../me"})
			return err
		},
		"site search without Sites.Read.All": func(a microsoftAuthority, k microsoftToken) error {
			k.scopes = []string{"User.Read", "Files.Read.All"}
			_, err := g.findSites(t.Context(), a, k, "reports")
			return err
		},
		"site search switched off": func(a microsoftAuthority, k microsoftToken) error {
			a.allowed = nil
			_, err := g.findSites(t.Context(), a, k, "reports")
			return err
		},
	} {
		t.Run(name, func(t *testing.T) {
			read, token := syntheticMicrosoftRead()
			if err := call(read, token); !refusedBeforeDispatch(err) || dials.Load() != 0 {
				t.Fatalf("not refused before dialling: %v, %d dials", err, dials.Load())
			}
		})
	}
	t.Run("cancelled", func(t *testing.T) {
		ctx, cancel := context.WithCancel(t.Context())
		cancel()
		read, token := syntheticMicrosoftRead()
		if _, err := g.listLibraryRoot(ctx, read, token, library(syntheticDrive)); !errors.Is(err, errMicrosoftReadRefused) || dials.Load() != 0 {
			t.Fatalf("cancelled read: %v, %d dials", err, dials.Load())
		}
	})
}

func TestMicrosoftLibraryReadProviderFailures(t *testing.T) {
	for _, tc := range []struct {
		name   string
		status int
		body   string
	}{
		{"redirect", http.StatusTemporaryRedirect, `{"value":[{"name":"private","file":{}}]}`},
		{"provider error", http.StatusUnauthorized, `{"error":"private-token-and-URL"}`},
		{"noncollection", http.StatusOK, `{"@odata.nextLink":"private"}`},
		{"trailing response", http.StatusOK, `{"value":[]} {}`},
		{"oversized response", http.StatusOK, `{"value":[]}` + strings.Repeat(" ", 256<<10)},
		{"oversized page", http.StatusOK, `{"value":[` + strings.Repeat(`{"name":"ok","file":{}},`, 100) + `{}]}`},
	} {
		t.Run(tc.name, func(t *testing.T) {
			var dispatched atomic.Int32
			g, dials := syntheticMicrosoftGraph(t, func(w http.ResponseWriter, r *http.Request) {
				dispatched.Add(1)
				if tc.status == http.StatusTemporaryRedirect {
					w.Header().Set("Location", "https://graph.microsoft.com/v1.0/me")
				}
				w.WriteHeader(tc.status)
				_, _ = io.WriteString(w, tc.body)
			})
			read, token := syntheticMicrosoftRead()
			if page, err := g.listLibraryRoot(t.Context(), read, token, library(syntheticDrive)); !errors.Is(err, errMicrosoftGraph) || page.Entries != nil || page.More {
				t.Fatalf("provider failure escaped: %+v, %v", page, err)
			}
			if dispatched.Load() != 1 || dials.Load() != 1 {
				t.Fatalf("want one dispatch, got %d requests on %d dials", dispatched.Load(), dials.Load())
			}
		})
	}
}
