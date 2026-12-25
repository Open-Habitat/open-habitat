//go:build linux

package cli

import (
	"encoding/json"
	"net"
	"net/http"
	"path/filepath"
	"strings"
	"testing"
)

func TestAgentSiteAPIListReadsDiscoverySocket(t *testing.T) {
	dir := t.TempDir()
	sock := filepath.Join(dir, "discovery.sock")
	ln, err := net.Listen("unix", sock)
	if err != nil {
		t.Fatal(err)
	}
	defer ln.Close()
	old := siteAPIClientSocket
	siteAPIClientSocket = sock
	t.Cleanup(func() { siteAPIClientSocket = old })
	reply := `{"schema_version":1,"proxy_url":"http://127.0.0.1:18080","ca_file":"/run/example/ca.crt","services":[{"name":"Maps","purpose":"Place lookup","header":"Authorization","prefix":"Bearer","hosts":["maps.example.test"],"placeholder":"ohs_synthetic-placeholder"}]}`
	done := make(chan struct{})
	go func() {
		defer close(done)
		srv := &http.Server{Handler: http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			if r.Method != http.MethodGet || r.URL.Path != "/v1/site-api-keys" {
				http.NotFound(w, r)
				return
			}
			w.Header().Set("Content-Type", "application/json")
			_, _ = w.Write([]byte(reply))
		})}
		_ = srv.Serve(ln)
	}()
	out, err := agentSiteAPICommand([]string{"list"})
	if err != nil {
		t.Fatal(err)
	}
	data := out.(map[string]any)["data"].(map[string]any)
	result, ok := data["result"].(json.RawMessage)
	if !ok {
		t.Fatalf("result type %T", data["result"])
	}
	var got struct {
		SchemaVersion int    `json:"schema_version"`
		ProxyURL      string `json:"proxy_url"`
		CAFile        string `json:"ca_file"`
		Services      []struct {
			Name        string   `json:"name"`
			Purpose     string   `json:"purpose"`
			Header      string   `json:"header"`
			Prefix      string   `json:"prefix"`
			Hosts       []string `json:"hosts"`
			Placeholder string   `json:"placeholder"`
		} `json:"services"`
	}
	if json.Unmarshal(result, &got) != nil || got.SchemaVersion != 1 || got.ProxyURL != "http://127.0.0.1:18080" || got.CAFile != "/run/example/ca.crt" || len(got.Services) != 1 || got.Services[0].Placeholder != "ohs_synthetic-placeholder" {
		t.Fatalf("unexpected discovery result: %s", result)
	}
	if _, err := agentSiteAPICommand([]string{"show"}); err == nil || !strings.Contains(err.Error(), "site-api") {
		t.Fatalf("accepted wrong verb: %v", err)
	}
}

func TestAgentSiteAPIListHelpExplainsRoutingAndRefusals(t *testing.T) {
	help := helpAllText(helpDataForTest(t, "agent site-api list"))
	for _, want := range []string{"proxy_url", "ca_file", "hosts", "header", "prefix", "placeholder", "X-Open-Habitat-Refusal", "site-api-daily-limit", "site-api-credential", "site-api-paused", "site-api-answer-not-relayed", "site-api-removed", "site-api-unavailable", "earlier answer", "not a key"} {
		if !strings.Contains(help, want) {
			t.Errorf("site-api help missing %q", want)
		}
	}
}

func TestAgentSiteAPIListNon200IsUnavailable(t *testing.T) {
	dir := t.TempDir()
	sock := filepath.Join(dir, "discovery.sock")
	ln, err := net.Listen("unix", sock)
	if err != nil {
		t.Fatal(err)
	}
	defer ln.Close()
	old := siteAPIClientSocket
	siteAPIClientSocket = sock
	t.Cleanup(func() { siteAPIClientSocket = old })
	go func() {
		srv := &http.Server{Handler: http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			w.WriteHeader(http.StatusServiceUnavailable)
		})}
		_ = srv.Serve(ln)
	}()
	_, err = agentSiteAPICommand([]string{"list"})
	ce, ok := err.(*cliError)
	if !ok || ce.code != "site_api_unavailable" || ce.exit != 1 {
		t.Fatalf("non-200 discovery status: %#v", err)
	}
}
