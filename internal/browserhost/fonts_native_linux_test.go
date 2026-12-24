//go:build linux

package browserhost

import (
	"encoding/json"
	"fmt"
	"html"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"slices"
	"strings"
	"testing"
)

// Run with the Ubuntu Noto packages installed (or set FONTCONFIG_FILE to
// an isolated configuration for unpacked packages). This tests the real
// fonts Chrome used, not just whether the DOM contains the expected text.
func TestNativeBrowserFontFallback(t *testing.T) {
	if os.Getenv("OH_BROWSER_NATIVE_FONTS") != "1" {
		t.Skip("set OH_BROWSER_NATIVE_FONTS=1 to qualify the Ubuntu browser font set")
	}
	samples := []struct{ lang, text, family string }{
		{"zh-CN", "骨直令", "Noto Sans CJK SC"},
		{"zh-TW", "骨直令", "Noto Sans CJK TC"},
		{"ja", "骨直令", "Noto Sans CJK JP"},
		{"ko", "한글 읽기", "Noto Sans CJK KR"},
		{"ar", "أهلاً بالعالم", "Noto"},
		{"he", "שלום עולם", "Noto Sans Hebrew"},
		{"hi", "नमस्ते दुनिया", "Noto Sans Devanagari"},
		{"bn", "পৃথিবী", "Noto Sans Bengali"},
		{"th", "สวัสดีชาวโลก", "Noto Sans Thai"},
		{"en", "🌻🦋", "Noto Color Emoji"},
	}
	var body strings.Builder
	body.WriteString(`<!doctype html><html lang="en"><meta charset="utf-8"><title>Font fallback fixture</title><style>
body{font:36px sans-serif;margin:32px} section{line-height:1.55;border-bottom:1px solid #ccc}
label{display:inline-block;width:100px;font-size:20px;color:#444}</style>`)
	for _, s := range samples {
		fmt.Fprintf(&body, `<section><label>%s</label><span id="%s" lang="%s" dir="auto">%s</span></section>`, s.lang, s.lang, s.lang, html.EscapeString(s.text))
	}
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
		w.Header().Set("Content-Type", "text/html; charset=utf-8")
		fmt.Fprint(w, body.String())
	}))
	defer srv.Close()
	if path := os.Getenv("OH_BROWSER_NATIVE_FONT_CAPTURE"); path != "" {
		if err := os.WriteFile(filepath.Join(path, "font-fallback.html"), []byte(body.String()), 0600); err != nil {
			t.Fatal(err)
		}
	}

	dir, stop := nativeHostConfig(t, "", func(cfg *Config) {
		if conf := os.Getenv("FONTCONFIG_FILE"); conf != "" {
			cfg.Env = append(cfg.Env, "FONTCONFIG_FILE="+conf)
		}
	}, "--disable-background-networking")
	defer stop()
	n := dialNative(t, dir)
	defer n.close()
	var page struct{ TargetID string }
	if err := json.Unmarshal(n.call("Target.createTarget", map[string]any{"url": "about:blank"}, ""), &page); err != nil {
		t.Fatal(err)
	}
	var att struct{ SessionID string }
	if err := json.Unmarshal(n.call("Target.attachToTarget", map[string]any{"targetId": page.TargetID, "flatten": true}, ""), &att); err != nil {
		t.Fatal(err)
	}
	session := att.SessionID
	n.call("Page.navigate", map[string]any{"url": srv.URL}, session)
	var content struct{ Result struct{ Value string } }
	if err := json.Unmarshal(n.call("Runtime.evaluate", map[string]any{
		"expression":   `new Promise(resolve => {const done = () => document.fonts.ready.then(() => resolve(document.body.innerText)); if (document.readyState === 'complete') done(); else window.addEventListener('load', done, {once:true});})`,
		"awaitPromise": true, "returnByValue": true,
	}, session), &content); err != nil {
		t.Fatal(err)
	}
	n.call("DOM.enable", nil, session)
	n.call("CSS.enable", nil, session)
	var document struct{ Root struct{ NodeID int } }
	if err := json.Unmarshal(n.call("DOM.getDocument", nil, session), &document); err != nil {
		t.Fatal(err)
	}
	for _, s := range samples {
		if !strings.Contains(content.Result.Value, s.text) {
			t.Errorf("%s text missing from page read: %q", s.lang, content.Result.Value)
		}
		var node struct{ NodeID int }
		if err := json.Unmarshal(n.call("DOM.querySelector", map[string]any{"nodeId": document.Root.NodeID, "selector": "#" + s.lang}, session), &node); err != nil {
			t.Fatal(err)
		}
		var used struct {
			Fonts []struct {
				FamilyName string
				GlyphCount int
			}
		}
		if err := json.Unmarshal(n.call("CSS.getPlatformFontsForNode", map[string]any{"nodeId": node.NodeID}, session), &used); err != nil {
			t.Fatal(err)
		}
		if !slices.ContainsFunc(used.Fonts, func(f struct {
			FamilyName string
			GlyphCount int
		}) bool {
			// Liberation Sans, already pulled in by Chrome, also covers Hebrew.
			return strings.HasPrefix(f.FamilyName, s.family) || (s.lang == "he" && f.FamilyName == "Liberation Sans")
		}) {
			t.Errorf("%s: wanted %s, got %+v", s.lang, s.family, used.Fonts)
		} else {
			t.Logf("%s: %+v", s.lang, used.Fonts)
		}
	}
	var screenshot struct{ Data []byte }
	if err := json.Unmarshal(n.call("Page.captureScreenshot", map[string]any{"format": "png"}, session), &screenshot); err != nil {
		t.Fatal(err)
	}
	if len(screenshot.Data) == 0 {
		t.Fatal("Chrome returned an empty screenshot")
	}
	if path := os.Getenv("OH_BROWSER_NATIVE_FONT_CAPTURE"); path != "" {
		if err := os.WriteFile(filepath.Join(path, "font-fallback.png"), screenshot.Data, 0600); err != nil {
			t.Fatal(err)
		}
	}
}
