//go:build linux

package daemon

import (
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"
)

func readVersions(t *testing.T, h http.Handler, item string) (int, string, []outputVersion) {
	t.Helper()
	w := readExport(h, OutputVersionsPath+item)
	var body struct {
		Output   string          `json:"output"`
		Versions []outputVersion `json:"versions"`
	}
	if w.Code == 200 && json.Unmarshal(w.Body.Bytes(), &body) != nil {
		t.Fatalf("versions: %s", w.Body.String())
	}
	return w.Code, body.Output, body.Versions
}

func TestOutputVersionsOfOneSource(t *testing.T) {
	h := viewFixture(t)
	handler := h.c.OutputHandler(h.cfg, func(*http.Request) bool { return true })
	dir := t.TempDir()
	key := 0
	offer := func(kind, name, change string) string {
		t.Helper()
		file := filepath.Join(dir, name)
		if err := os.WriteFile(file, []byte("<p>x</p>"), 0600); err != nil {
			t.Fatal(err)
		}
		key++
		body := map[string]any{"idempotency_key": "22222222-2222-4222-8222-22222222222" + string(rune('0'+key)), "workspace_id": h.ws, "dry_run": false, "title": "Prices", "change": change}
		if kind == "file" {
			body["paths"] = []string{file}
			code, v := offerFiles(t, h.c, h.q, body)
			if code != 200 {
				t.Fatalf("file offer: %d", code)
			}
			return v.Offer.ID
		}
		body["path"] = file
		code, v := offerView(t, h.c, h.q, body)
		if code != 200 {
			t.Fatalf("view offer: %d", code)
		}
		return v.View.ID
	}
	for _, kind := range []string{"view", "file"} {
		first := offer(kind, "prices.html", "")
		other := offer(kind, "plan.html", "")
		second := offer(kind, "prices.html", "Bag price corrected")
		code, output, list := readVersions(t, handler, first)
		if code != 200 || output == "" || strings.Contains(output, "/") || len(list) != 2 || list[0].ItemID != second || list[0].Change != "Bag price corrected" || list[1].ItemID != first {
			t.Fatalf("%s versions: %d %q %+v", kind, code, output, list)
		}
		if _, key, _ := readVersions(t, handler, other); key == output {
			t.Fatalf("%s: another source is the same output", kind)
		}
	}
	first := offer("view", "gone.html", "")
	second := offer("view", "gone.html", "")
	if err := removeView(h.cfg.Home, first); err != nil {
		t.Fatal(err)
	}
	if code, _, _ := readVersions(t, handler, first); code != 404 {
		t.Fatalf("a removed version: %d", code)
	}
	if code, _, list := readVersions(t, handler, second); code != 200 || len(list) != 1 {
		t.Fatalf("the remaining version: %d %+v", code, list)
	}
	// A manifest that cannot be read is not a removal.
	if err := os.WriteFile(filepath.Join(append([]string{h.cfg.Home}, append(viewsDirParts, second, "manifest.json")...)...), []byte("{"), 0600); err != nil {
		t.Fatal(err)
	}
	if code, _, _ := readVersions(t, handler, second); code != 503 {
		t.Fatalf("an unreadable version: %d", code)
	}
	refused := httptest.NewRecorder()
	h.c.OutputHandler(h.cfg, func(*http.Request) bool { return false }).ServeHTTP(refused, httptest.NewRequest("GET", "http://unix"+OutputVersionsPath+second, nil))
	if refused.Code != 403 {
		t.Fatalf("another peer: %d", refused.Code)
	}
}

func TestOutputWatchAnswersEveryOffer(t *testing.T) {
	var o outputWatch
	ctx := context.Background()
	if share := o.offered(ctx, "v1", time.Second); share != nil {
		t.Fatalf("nobody follows, yet the offer waited: %+v", share)
	}
	// An offer made while nobody waited is still news to the next request.
	if news, offers := o.poll(ctx, time.Second); !news || len(offers) != 0 {
		t.Fatalf("missed news: %v %v", news, offers)
	}
	answers := make(chan *offerShare, 2)
	for _, item := range []string{"v2", "v3"} {
		go func() { answers <- o.offered(ctx, item, 10*time.Second) }()
	}
	for answered := 0; answered < 2; {
		_, offers := o.poll(ctx, 10*time.Second)
		for _, e := range offers {
			o.settle(e.ID, &offerShare{State: "updated", People: 1})
			if share := <-answers; share == nil || share.State != "updated" {
				t.Fatalf("offer's answer: %+v", share)
			}
			answered++
		}
	}
	// A gateway that took the offer and never answered leaves it unconfirmed.
	done := make(chan *offerShare)
	go func() { done <- o.offered(ctx, "v4", 200*time.Millisecond) }()
	o.poll(ctx, 10*time.Second)
	if share := <-done; share == nil || share.State != "unconfirmed" {
		t.Fatalf("an unanswered offer: %+v", share)
	}
	// A gateway that vanished may only be restarting: nobody has said that no
	// share follows, so the agent is not left to believe it.
	gone, cancel := context.WithCancel(ctx)
	cancel()
	o.poll(gone, time.Second)
	if share := o.offered(ctx, "v5", 50*time.Millisecond); share == nil || share.State != "unconfirmed" {
		t.Fatalf("a vanished gateway: %+v", share)
	}
	o.poll(ctx, time.Second)
	o.detach()
	if share := o.offered(ctx, "v6", 10*time.Second); share != nil {
		t.Fatalf("waited after the last share ended: %+v", share)
	}
}
