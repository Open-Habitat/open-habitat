package daemon

import (
	"context"
	"encoding/json"
	"fmt"
	"net/http"
	"net/http/httptest"
	"net/url"
	"os"
	"path/filepath"
	"strings"
	"testing"

	"github.com/open-habitat/open-habitat/internal/nativegh"
)

func TestLocalGitHubCatalogBindsCloneToObservedAccount(t *testing.T) {
	home := t.TempDir()
	dir := filepath.Join(home, ".config", "gh")
	if err := os.MkdirAll(dir, 0700); err != nil {
		t.Fatal(err)
	}
	write := func(path, contents string, mode os.FileMode) {
		t.Helper()
		if err := os.WriteFile(path, []byte(contents), mode); err != nil {
			t.Fatal(err)
		}
	}
	write(filepath.Join(dir, "config.yml"), "version: 1\n", 0600)
	account := func(login string) {
		write(filepath.Join(dir, "hosts.yml"), fmt.Sprintf("github.com:\n  user: %[1]s\n  oauth_token: fixture\n  users:\n    %[1]s:\n      oauth_token: fixture\n", login), 0600)
	}
	account("fixture-one")
	gh := filepath.Join(home, "gh")
	write(gh, `#!/bin/sh
case "$*" in
 'api --hostname github.com /user --jq {id: .id, login: .login}')
  if grep -q 'user: fixture-one' "$HOME/.config/gh/hosts.yml"; then
   printf '%s' '{"id":12,"login":"fixture-one"}'
  else
   printf '%s' '{"id":13,"login":"fixture-two"}'
  fi ;;
 'api --hostname github.com --method GET /user/repos?affiliation=owner%2Ccollaborator%2Corganization_member&per_page=100&page=1&sort=pushed&direction=desc')
  printf '%s' '[{"name":"work","full_name":"org/work","private":true,"html_url":"https://github.com/org/work","size":2,"owner":{"login":"org","type":"Organization"}}]' ;;
 'api --hostname github.com --method GET --include /repos/org/private')
  printf 'HTTP/2.0 403 Forbidden\r\nX-GitHub-SSO: required; url=https://github.com/orgs/org/sso?authorization_request=fixture\r\n\r\n%s' '{"message":"Forbidden"}'
  exit 1 ;;
 'api --hostname github.com --method GET --include /repos/org/reauthorize')
  printf 'HTTP/2.0 403 Forbidden\r\n\r\n%s' '{"message":"The org organization has enabled or enforced SAML SSO. To access this repository, you must re-authorize the OAuth Application GitHub CLI."}'
  exit 1 ;;
 'api --hostname github.com --method GET --include /repos/org/no-access')
  printf 'HTTP/2.0 403 Forbidden\r\n\r\n%s' '{"message":"Resource not accessible by personal access token"}'
  exit 1 ;;
 'api --hostname github.com --method GET --include /repos/org/work')
  printf 'HTTP/2.0 200 OK\r\n\r\n%s' '{"name":"work","full_name":"org/work","private":true,"html_url":"https://github.com/org/work","size":2,"owner":{"login":"org","type":"Organization"}}' ;;
 'api --hostname github.com --method GET /repos/org/work')
  touch "$HOME/repository-lookup"
  printf '%s' '{"name":"work","full_name":"org/work","clone_url":"https://github.com/org/work.git","owner":{"login":"org"}}' ;;
 *) touch "$HOME/unexpected-api"; exit 1 ;;
esac
`, 0700)
	f := newCloneJobsFixture(t, home, "/usr/bin/git")
	f.jobs.WithLocalGitHub(nativegh.NewFixtureCodeHost(home, gh))
	catalog := LocalGitHubCatalog(f.cfg, func(*http.Request) bool { return true }, f.jobs.localGitHub)
	get := httptest.NewRequest("GET", "http://unix"+RepoCatalogPath, nil)
	get.RequestURI = RepoCatalogPath
	w := httptest.NewRecorder()
	catalog.ServeHTTP(w, get)
	var reply repoReply
	if w.Code != 200 || json.Unmarshal(w.Body.Bytes(), &reply) != nil || len(reply.Repositories) != 1 || !reply.Repositories[0].Private || reply.Repositories[0].OwnerType != "Organization" || !githubSelection.MatchString(reply.Connection) {
		t.Fatalf("catalog: %d %s", w.Code, w.Body.String())
	}
	lookup := LocalGitHubLookup(f.cfg, func(*http.Request) bool { return true }, f.jobs.localGitHub)
	for _, tc := range []struct {
		repo string
		code int
		want string
	}{
		{"org/private", 200, `"restriction":"saml"`},
		{"org/reauthorize", 200, `"restriction":"saml"`},
		{"org/no-access", 503, `"code":"native_source_unavailable"`},
		{"org/work", 200, `"github_connection":"` + reply.Connection + `"`},
	} {
		t.Run(tc.repo, func(t *testing.T) {
			uri := RepoLookupPath + "?full_name=" + url.QueryEscape(tc.repo)
			req := httptest.NewRequest("GET", "http://unix"+uri, nil)
			req.RequestURI = uri
			w := httptest.NewRecorder()
			lookup.ServeHTTP(w, req)
			if body := w.Body.String(); w.Code != tc.code || !strings.Contains(body, tc.want) || strings.Contains(body, "authorization_request") {
				t.Fatalf("lookup: %d %s", w.Code, body)
			}
		})
	}
	account("fixture-two")
	base := `{"action":"start","full_name":"org/work","mode":"full"`
	for _, body := range []string{base + `}`, base + `,"github_connection":"` + reply.Connection + `"}`} {
		status, response := f.action(body)
		if status != 409 || strings.Contains(fmt.Sprint(response), "fixture-two") {
			t.Fatalf("stale selection: %d %v", status, response)
		}
	}
	if _, err := os.Stat(filepath.Join(home, "repository-lookup")); !os.IsNotExist(err) {
		t.Fatalf("looked up the repository with another account: %v", err)
	}
	w = httptest.NewRecorder()
	catalog.ServeHTTP(w, get)
	if w.Code != 200 || json.Unmarshal(w.Body.Bytes(), &reply) != nil {
		t.Fatalf("replacement catalog: %d %s", w.Code, w.Body.String())
	}
	target, status, code := f.jobs.resolveLocalGitHub(context.Background(), "org/work", false, reply.Connection)
	if status != 0 {
		t.Fatalf("replacement selection: %d %s", status, code)
	}
	defer target.release()
	if err := f.jobs.localGitHub.Disconnect(context.Background(), target.local.Account.Generation); err == nil {
		t.Fatal("disconnect succeeded during clone hold")
	}
	if _, err := os.Stat(filepath.Join(home, "unexpected-api")); !os.IsNotExist(err) {
		t.Fatalf("disconnect invoked gh while held: %v", err)
	}
}
