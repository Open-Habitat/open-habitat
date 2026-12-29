package main

import (
	_ "embed"
	"encoding/base64"
	"encoding/json"
	"fmt"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"sync"
	"time"

	"github.com/open-habitat/open-habitat/internal/core"
)

//go:embed subscriptions-stub.mjs
var subscriptionNetworkStub string

// The opt-in fixture replaces the usual fake Pi child with the real pinned
// CLI and its normal inference transport. Fetch is confined to this loopback
// endpoint. The tokens are invented and never go to an external provider.
func subscriptionFixture(home, node, piPackage string) (*core.PiRuntimeConfig, func(), http.HandlerFunc, error) {
	const personal, work = "fixture-personal", "fixture-atelier"
	access := func(account string) string {
		data, _ := json.Marshal(map[string]any{"https://api.openai.com/auth": map[string]string{"chatgpt_account_id": account}})
		return "fixture." + base64.RawURLEncoding.EncodeToString(data) + ".not-a-signature"
	}
	trace := os.Getenv("BROWSER_HOST_SUBSCRIPTIONS_TRACE")
	var mu sync.Mutex
	var calls []map[string]string
	var releaseRefresh chan struct{}
	record := func(kind, account string) {
		mu.Lock()
		defer mu.Unlock()
		event := map[string]string{"event": kind, "account": account}
		calls = append(calls, event)
		if trace != "" {
			if out, err := os.OpenFile(trace, os.O_APPEND|os.O_CREATE|os.O_WRONLY, 0600); err == nil {
				_ = json.NewEncoder(out).Encode(event)
				_ = out.Close()
			}
		}
	}
	attempts := 0
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		answer := func(v any) { _ = json.NewEncoder(w).Encode(v) }
		tokens := func(account string) {
			answer(map[string]any{"access_token": access(account), "refresh_token": account + "-replacement", "expires_in": 3600})
		}
		switch r.URL.Path {
		case "/api/accounts/deviceauth/usercode":
			mu.Lock()
			attempts++
			attempt := attempts
			mu.Unlock()
			answer(map[string]any{"device_auth_id": fmt.Sprint(attempt), "user_code": "MOON-1234", "interval": 0})
		case "/api/accounts/deviceauth/token":
			account := work
			mu.Lock()
			if attempts%2 == 0 {
				account = personal
			}
			mu.Unlock()
			answer(map[string]string{"authorization_code": account, "code_verifier": "fixture-verifier"})
		case "/oauth/token":
			_ = r.ParseForm()
			switch refresh := r.Form.Get("refresh_token"); {
			case strings.HasPrefix(refresh, personal):
				mu.Lock()
				gate := releaseRefresh
				mu.Unlock()
				record("refresh", personal)
				if gate != nil {
					select {
					case <-gate:
					case <-r.Context().Done():
						return
					}
				}
				tokens(personal)
			case strings.HasPrefix(refresh, work):
				record("refresh-refused", work)
				w.WriteHeader(http.StatusUnauthorized)
				answer(map[string]string{"error": "invalid_grant"})
			case r.Form.Get("code") == personal:
				tokens(personal)
			default:
				tokens(work)
			}
		case "/backend-api/codex/responses":
			account := r.Header.Get("chatgpt-account-id")
			if (account != personal && account != work) || r.Header.Get("Authorization") != "Bearer "+access(account) {
				record("mismatch", "unexpected")
				http.Error(w, "Synthetic account mismatch", http.StatusUnauthorized)
				return
			}
			record("turn", account)
			w.Header().Set("Content-Type", "text/event-stream")
			message := map[string]any{"id": "msg_fixture", "type": "message", "role": "assistant", "status": "completed", "content": []any{map[string]string{"type": "output_text", "text": "Reply from " + account}}}
			for _, event := range []map[string]any{
				{"type": "response.output_item.done", "output_index": 0, "item": message},
				{"type": "response.completed", "response": map[string]any{"id": "resp_fixture", "status": "completed", "output": []any{message}, "usage": map[string]int{"input_tokens": 9, "output_tokens": 4, "total_tokens": 13}}},
			} {
				b, _ := json.Marshal(event)
				_, _ = fmt.Fprintf(w, "data: %s\n\n", b)
			}
		default:
			record("unexpected", "endpoint")
			http.NotFound(w, r)
		}
	}))
	fail := func(err error) (*core.PiRuntimeConfig, func(), http.HandlerFunc, error) {
		server.Close()
		return nil, nil, nil, err
	}
	piHome := filepath.Join(home, ".pi", "agent")
	if err := os.MkdirAll(piHome, 0700); err != nil {
		return fail(err)
	}
	auth, _ := json.Marshal(map[string]any{"openai-codex": map[string]any{"type": "oauth", "accountId": personal, "access": access(personal), "refresh": personal + "-initial", "expires": time.Now().Add(time.Hour).UnixMilli()}})
	if err := os.WriteFile(filepath.Join(piHome, "auth.json"), auth, 0600); err != nil {
		return fail(err)
	}
	if err := os.WriteFile(filepath.Join(piHome, "settings.json"), []byte(`{"defaultProvider":"openai-codex","defaultModel":"gpt-5.4","transport":"sse"}`), 0600); err != nil {
		return fail(err)
	}
	stub := filepath.Join(home, "fixture-subscription.mjs")
	if err := os.WriteFile(stub, []byte(subscriptionNetworkStub), 0600); err != nil {
		return fail(err)
	}
	launcher := filepath.Join(home, "fixture-subscription-node")
	sh := fmt.Sprintf("#!/bin/sh\nexport OH_SUB_FIXTURE_ENDPOINT=%q PI_OFFLINE=1\nif [ \"$1\" = --input-type=module ]; then\n export OH_SUB_FIXTURE_DEVICE=1\n exec %q --import %q \"$@\"\nfi\nexec %q \"$@\" --extension %q --no-mcp\n", server.URL, node, stub, node, stub)
	if err := os.WriteFile(launcher, []byte(sh), 0700); err != nil {
		return fail(err)
	}
	release := func() {
		mu.Lock()
		defer mu.Unlock()
		if releaseRefresh != nil {
			close(releaseRefresh)
			releaseRefresh = nil
		}
	}
	control := func(w http.ResponseWriter, r *http.Request) {
		switch r.URL.Query().Get("action") {
		case "trace":
			mu.Lock()
			defer mu.Unlock()
			w.Header().Set("Content-Type", "application/json")
			_ = json.NewEncoder(w).Encode(calls)
		case "release":
			release()
			w.WriteHeader(204)
		case "expire-personal", "expire-assigned":
			paths := []string{filepath.Join(piHome, "auth.json")}
			if r.URL.Query().Get("action") == "expire-assigned" {
				paths, _ = filepath.Glob(filepath.Join(home, ".local", "state", "open-habitat", "pi-sub_*", "auth.json"))
			} else {
				mu.Lock()
				if releaseRefresh == nil {
					releaseRefresh = make(chan struct{})
				}
				mu.Unlock()
			}
			if len(paths) != 1 || expireSubscriptionFixture(paths[0]) != nil {
				http.Error(w, "fixture auth store unavailable", 409)
				return
			}
			w.WriteHeader(204)
		default:
			http.NotFound(w, r)
		}
	}
	return &core.PiRuntimeConfig{Node: launcher, Entry: filepath.Join(piPackage, "dist/index.js"), Manifest: filepath.Join(piPackage, "package.json")}, func() { release(); server.Close() }, control, nil
}

func expireSubscriptionFixture(path string) error {
	data, err := os.ReadFile(path)
	if err != nil {
		return err
	}
	var store map[string]map[string]any
	if err := json.Unmarshal(data, &store); err != nil {
		return err
	}
	store["openai-codex"]["expires"] = 1
	encoded, _ := json.Marshal(store)
	if err := os.WriteFile(path+".fixture", encoded, 0600); err != nil {
		return err
	}
	return os.Rename(path+".fixture", path)
}
