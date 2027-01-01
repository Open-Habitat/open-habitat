//go:build linux

package cli

import (
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"github.com/open-habitat/open-habitat/internal/browserhost"
)

func TestBrowserActionLostContext(t *testing.T) {
	const lost = "Inspected target navigated or closed"
	const tab = "AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA"
	for _, tc := range []struct {
		name, verb, method, fragment, rejection, wantCode string
		wantAttempts                                      int
	}{
		{"goto-read", "goto", "Runtime.evaluate", "location.href", lost, "", 3},
		{"goto-attach", "goto", "Target.attachToTarget", "", "scripted failure", "browser_action_refused", 1},
		{"goto-person", "goto", "Runtime.evaluate", "location.href", browserhost.PersonTookControl, "browser_action_uncertain", 1},
		{"text-load", "text", "Runtime.evaluate", "document.readyState", lost, "", 2},
		{"text-read", "text", "Runtime.evaluate", "innerText", "Cannot find default execution context", "", 2},
		{"text-unrelated-refusal", "text", "Runtime.evaluate", "innerText", "scripted failure", "browser_action_uncertain", 1},
		{"eval-preflight", "eval", "Runtime.evaluate", "document.readyState", lost, "", 2},
		{"eval-write", "eval", "Runtime.evaluate", "writeOnce()", lost, "browser_action_uncertain", 1},
		{"click-press", "click", "Input.dispatchMouseEvent", "mousePressed", lost, "browser_action_uncertain", 1},
		{"click-after-press", "click", "Runtime.evaluate", "location.href", lost, "", 3},
	} {
		t.Run(tc.name, func(t *testing.T) {
			attempts := 0
			c, sent := fakeBrowserActionCDP(t, func(method, params string, sent []string) string {
				if method != tc.method || !strings.Contains(params, tc.fragment) {
					return ""
				}
				attempts++
				if attempts == 1 && tc.name != "click-after-press" || attempts == 2 && tc.name == "click-after-press" {
					return tc.rejection
				}
				return ""
			})
			a := browserAction{verb: tc.verb, tab: tab, value: "writeOnce()", text: "Next page"}
			if a.verb == "goto" {
				a.tab, a.value = "", "http://fixture/"
			}
			result, err := runBrowserAction(c, a, "")
			if tc.wantCode == "" {
				if err != nil {
					t.Fatal(err)
				}
				if got := result.(map[string]any); got["tab"] != tab || got["url"] != "http://fixture/" || got["after_click"] != nil {
					t.Fatalf("got %v, want the recovered page and tab", got)
				}
			} else {
				if err == nil {
					t.Fatal("expected failure")
				}
				var cli *cliError
				if !errors.As(classifyBrowserActionError(c, a, err), &cli) || cli.code != tc.wantCode || !strings.Contains(cli.message, "tab "+tab+":") {
					t.Fatalf("want %s with tab, got %v", tc.wantCode, cli)
				}
			}
			if attempts != tc.wantAttempts {
				t.Fatalf("got %d %s attempts, want %d", attempts, tc.fragment, tc.wantAttempts)
			}
			navigations, mouse := 0, 0
			for _, method := range sent() {
				if method == "Page.navigate" {
					navigations++
				}
				if method == "Input.dispatchMouseEvent" {
					mouse++
				}
			}
			if navigations > 1 || mouse > 3 {
				t.Fatalf("replayed navigation or click: %v", sent())
			}
		})
	}
}

func TestBrowserGotoRedirectNative(t *testing.T) {
	_, st, _, _ := startBrowserActionsNative(t)
	cross := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
		io.WriteString(w, `<!doctype html><title>Sign in</title>`)
	}))
	defer cross.Close()
	crossURL := strings.Replace(cross.URL, "127.0.0.1", "localhost", 1) + "/sign-in"
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		redirect := func(destination string, delay int) {
			fmt.Fprintf(w, `<!doctype html><title>Redirecting</title><script>addEventListener('load', () => setTimeout(() => location.replace(%q), %d))</script>`, destination, delay)
		}
		switch r.URL.Path {
		case "/immediate":
			io.WriteString(w, `<!doctype html><title>Redirecting</title><script>addEventListener('load', () => location.replace('/sign-in'))</script>`)
		case "/delayed":
			redirect("/sign-in", 200)
		case "/chain":
			redirect("/cross-delayed", 200)
		case "/cross-delayed":
			redirect(crossURL, 200)
		case "/cross":
			fmt.Fprintf(w, `<!doctype html><title>Redirecting</title><script>addEventListener('load', () => location.replace(%q))</script>`, crossURL)
		case "/loop-a":
			redirect("/loop-b", 50)
		case "/loop-b":
			redirect("/loop-a", 50)
		case "/sign-in":
			io.WriteString(w, `<!doctype html><title>Sign in</title>`)
		}
	}))
	defer server.Close()
	for _, tc := range []struct{ path, want string }{
		{"/immediate", server.URL + "/sign-in"},
		{"/delayed", server.URL + "/sign-in"},
		{"/chain", crossURL},
		{"/cross", crossURL},
	} {
		t.Run(tc.path[1:], func(t *testing.T) {
			out, err := executeBrowserAction(browserAction{verb: "goto", value: server.URL + tc.path, timeout: 5 * time.Second}, st)
			if err != nil {
				t.Fatal(err)
			}
			var envelope struct {
				Data struct {
					Result struct{ Tab, URL, Title string }
				}
			}
			raw, _ := json.Marshal(out)
			if err := json.Unmarshal(raw, &envelope); err != nil {
				t.Fatal(err)
			}
			got := envelope.Data.Result
			if !browserhost.TargetPattern.MatchString(got.Tab) || got.URL != tc.want || got.Title != "Sign in" {
				t.Fatalf("got %+v, want tab and final page %s", got, tc.want)
			}
			if _, err := executeBrowserAction(browserAction{verb: "close", tab: got.Tab, timeout: 5 * time.Second}, st); err != nil {
				t.Fatal(err)
			}
		})
	}
	t.Run("never-settles", func(t *testing.T) {
		_, err := executeBrowserAction(browserAction{verb: "goto", value: server.URL + "/loop-a", timeout: time.Second}, st)
		var cli *cliError
		if !errors.As(err, &cli) || cli.code != "browser_action_uncertain" {
			t.Fatalf("got %v, want uncertainty with a tab", err)
		}
		_, suffix, _ := strings.Cut(cli.message, "tab ")
		tab, _, _ := strings.Cut(suffix, ":")
		if !browserhost.TargetPattern.MatchString(tab) {
			t.Fatalf("missing tab ID: %v", err)
		}
	})
}
