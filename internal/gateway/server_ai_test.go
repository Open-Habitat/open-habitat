package gateway

import (
	"context"
	"encoding/json"
	"fmt"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"

	"github.com/open-habitat/open-habitat/runtime/core/providerregistry"
)

func serverAIPut(h http.Handler, cookie *http.Cookie, origin, csrf, body string) *httptest.ResponseRecorder {
	r := httptest.NewRequest(http.MethodPut, "https://host.test"+serverAIPath, strings.NewReader(body))
	r.AddCookie(cookie)
	r.Header.Set("Origin", origin)
	r.Header.Set("X-Agent-Host-CSRF", csrf)
	r.Header.Set("Content-Type", "application/json")
	w := httptest.NewRecorder()
	h.ServeHTTP(w, r)
	return w
}

func TestServerAISettings(t *testing.T) {
	h, a, cookie, csrf, state := signedIn(t)
	withSiteKeyFile(t, a, state)
	china := `{"region":"mainland_china","world":"cn"}`
	global := `{"region":"global","world":"both"}`
	put := func(body string) *httptest.ResponseRecorder {
		return serverAIPut(h, cookie, "https://host.test", csrf, body)
	}
	check := func(w *httptest.ResponseRecorder, status int, code string) {
		t.Helper()
		if w.Code != status || code != "" && errorCode(t, w) != code {
			t.Fatalf("wanted %d/%s, got %d: %s", status, code, w.Code, w.Body)
		}
	}
	check(request(h, "GET", serverAIPath), 401, "authentication_required")
	check(serverAIPut(h, cookie, "https://host.test", "wrong", china), 403, "csrf_denied")
	check(serverAIPut(h, cookie, "https://other.example", csrf, china), 403, "origin_denied")
	check(put(`{"region":"mainland_china","world":"both"}`), 400, "invalid_ai_settings")
	check(put(`{"region":"mainland_china","world":"west"}`), 400, "invalid_ai_settings")
	check(put(`{"region":"global","world":"both","extra":true}`), 400, "invalid_request")
	check(onboardingPut(h, cookie, csrf, withExpected(onboardingBody, 0)), 200, "")
	check(put(china), 400, "onboarding_world_conflict")
	all := strings.Replace(onboardingBody, "claude-bridge", "all", 1)
	check(onboardingPut(h, cookie, csrf, withExpected(all, 1)), 200, "")
	check(put(china), 200, "")
	check(onboardingPut(h, cookie, csrf, withExpected(onboardingBody, 2)), 400, "onboarding_world_conflict")
	check(siteKeyPost(h, cookie, csrf, "set", fmt.Sprintf(`{"provider":"openai","key":%q}`, openaiKey)), 400, "onboarding_world_conflict")
	check(siteKeyPost(h, cookie, csrf, "set", fmt.Sprintf(`{"provider":"moonshotai-cn","key":%q}`, openaiKey)), 200, "")
	check(siteKeyPost(h, cookie, csrf, "delete", `{"offer":"claude-bridge"}`), 400, "onboarding_world_conflict")
	check(put(`{"region":"global","world":"west"}`), 400, "onboarding_world_conflict")
	check(put(global), 200, "")
	if err := a.loadAdministration(state); err != nil {
		t.Fatal(err)
	}
	if err := a.changeRole(context.Background(), "42", false); err != nil {
		t.Fatal(err)
	}
	check(put(china), 403, "admin_required")
	read := request(h, "GET", serverAIPath, cookie)
	check(read, 200, "")
	var view serverAIReply
	if json.Unmarshal(read.Body.Bytes(), &view) != nil || view.Region != "global" || view.World != "both" || len(view.Routes) != len(providerregistry.Routes()) || strings.Contains(read.Body.String(), openaiKey) || read.Header().Get("Cache-Control") != "no-store" {
		t.Fatal("bad person-side settings", read.Body.String())
	}
	var site siteOnboarding
	if w := request(h, "GET", "/api/v1/onboarding/site", cookie); w.Code != 200 || json.Unmarshal(w.Body.Bytes(), &site) != nil || site.AISettings == nil || site.AISettings.World != view.World || site.AIAccount.Offer != "all" {
		t.Fatal("bad person-side onboarding settings", w.Body.String())
	}
}

func TestLegacyOnboardingOffersMigrate(t *testing.T) {
	_, a, _, _, _ := signedIn(t)
	for old, expected := range map[string]string{
		"chatgpt": "openai-codex", "claude": "claude-bridge", "openai_key": "openai", "anthropic_key": "anthropic", "deepseek_key": "deepseek", "all": "all", "site_key": "site_key",
	} {
		t.Run(old, func(t *testing.T) {
			path := filepath.Join(t.TempDir(), "administration.json")
			body := strings.Replace(onboardingBody, "claude-bridge", old, 1)
			record := fmt.Sprintf(`{"version":1,"name":"","administrators":[],"onboarding":%s}`, strings.Replace(body, "{", `{"version":1,`, 1))
			// Stored integration order is canonical.
			record = strings.Replace(record, `[{"provider":"dropbox","required":false},{"provider":"google","required":true}]`, `[{"provider":"google","required":true},{"provider":"dropbox","required":false}]`, 1)
			if err := os.WriteFile(path, []byte(record), 0600); err != nil {
				t.Fatal(err)
			}
			if err := a.loadAdministration(path); err != nil {
				t.Fatal(err)
			}
			got, ok := a.onboardingView()
			if !ok || got.AIAccount.Offer != expected || got.Version != 1 || a.settings.aiSettings().World != "both" {
				t.Fatalf("old offer did not migrate: %+v", got)
			}
		})
	}
}

func TestAnotherRouteRefusalKeepsEarlierSiteCopy(t *testing.T) {
	_, a, _, _, state := signedIn(t)
	withSiteKeyFile(t, a, state)
	if _, _, err := a.setSiteKey("42", "moonshotai", openaiKey, false); err != nil {
		t.Fatal(err)
	}
	if err := a.recordCopyLocked("43", *a.siteKey, true); err != nil {
		t.Fatal(err)
	}
	// The same literal in two regional accounts must be bound to the route
	// from which it was given; refusing the second one observes only that route.
	if _, _, err := a.setSiteKey("42", "moonshotai-cn", openaiKey, false); err != nil {
		t.Fatal(err)
	}
	if err := a.recordCopyLocked("43", *a.siteKey, false); err != nil {
		t.Fatal(err)
	}
	if err := a.loadSiteKeyLedger(); err != nil {
		t.Fatal(err)
	}
	if c := a.copyView("43"); c == nil || c.Provider != "moonshotai" || c.Current {
		t.Fatalf("another route's refusal changed the held copy: %+v", c)
	}
	if got := a.replacedBy("moonshotai", openaiKey+"new"); len(got) != 1 || got[0] != "43" {
		t.Fatal("original route's rotation lost its recipient", got)
	}
}

func TestSiteKeyForEveryAPIKeyRoute(t *testing.T) {
	for _, r := range providerregistry.Routes() {
		t.Run(r.Provider, func(t *testing.T) {
			_, a, _, _, state := signedIn(t)
			file := withSiteKeyFile(t, a, state)
			key := openaiKey
			switch r.KeyShape {
			case "google":
				key = "AIza" + strings.Repeat("a", 35)
			case "xai":
				key = "xai-" + strings.Repeat("a", 30)
			case "glm":
				key = strings.Repeat("a", 16) + ".aaaa"
			case "minimax":
				key = "sk-cp-" + strings.Repeat("a", 30)
			case "kimi-code":
				key = "sk-kimi-" + strings.Repeat("a", 30)
			case "qwen":
				key = "sk-sp-" + strings.Repeat("a", 30)
			}
			if r.Provider == "anthropic" {
				key = anthropicKey
			}
			_, view, err := a.setSiteKey("42", r.Provider, key, false)
			if r.Payment != "api_key" {
				if err == nil || view != nil || a.siteKeySeed() != nil {
					t.Fatalf("site took a non-API-key route: %s", r.Provider)
				}
				return
			}
			if err != nil || view == nil || view.Provider != r.Provider {
				t.Fatalf("site key rejected: %v", err)
			}
			if err := a.loadSiteKey(file); err != nil {
				t.Fatal(err)
			}
			if err := a.loadSiteKeyLedger(); err != nil {
				t.Fatal(err)
			}
			if seed := a.siteKeySeed(); seed == nil || seed.Provider != r.Provider || seed.Key != key {
				t.Fatal("seed did not keep its route")
			}
		})
	}
}
