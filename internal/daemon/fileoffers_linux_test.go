//go:build linux

package daemon

import (
	"archive/zip"
	"bytes"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strconv"
	"strings"
	"syscall"
	"testing"

	"github.com/open-habitat/open-habitat/internal/core"
	"github.com/open-habitat/open-habitat/internal/siterules"
	"github.com/open-habitat/open-habitat/internal/storagequota"
)

type fileOfferReply struct {
	Reused        bool             `json:"reused"`
	DryRun        bool             `json:"dry_run"`
	Offer         fileOfferSummary `json:"offer"`
	SkippedHidden int              `json:"skipped_hidden"`
	Plan          struct {
		Names []string `json:"names"`
		Bytes int64    `json:"bytes"`
	} `json:"plan"`
	// OfferCard is the reply's offer object read for the fields view offer
	// has there too; Notice is their deprecated alias.
	OfferCard offerCard `json:"-"`
	Notice    offerCard `json:"notice"`
	Error     struct {
		Code    string                `json:"code"`
		Message string                `json:"message"`
		Details fileOfferLimitDetails `json:"details"`
	} `json:"error"`
}

func offerFiles(t *testing.T, c *ConversationController, query string, body map[string]any) (int, fileOfferReply) {
	t.Helper()
	b, _ := json.Marshal(body)
	target := "http://unix" + AgentFileOffersPath
	if query != "" {
		target += "?" + query
	}
	r := httptest.NewRequest("POST", target, strings.NewReader(string(b)))
	r.Header.Set("Content-Type", "application/json")
	w := httptest.NewRecorder()
	c.agentFileOffers(w, r)
	var v fileOfferReply
	var card struct {
		Offer offerCard `json:"offer"`
	}
	if json.Unmarshal(w.Body.Bytes(), &v) != nil || json.Unmarshal(w.Body.Bytes(), &card) != nil {
		t.Fatalf("reply %d %q", w.Code, w.Body.String())
	}
	v.OfferCard = card.Offer
	return w.Code, v
}

func fileOfferFixture(t *testing.T) viewFx {
	t.Helper()
	root := t.TempDir()
	ws := filepath.Join(root, "src", "project")
	secret := filepath.Join(root, "secret")
	for _, d := range []string{secret, filepath.Join(ws, "out", "kuvat"), filepath.Join(ws, "out", ".cache"), filepath.Join(ws, "linked"), filepath.Join(ws, "empty")} {
		if err := os.MkdirAll(d, 0700); err != nil {
			t.Fatal(err)
		}
	}
	var z bytes.Buffer
	zw := zip.NewWriter(&z)
	for _, n := range []string{"a/1.gpx", "a/", "b.txt"} {
		f, _ := zw.Create(n)
		if !strings.HasSuffix(n, "/") {
			f.Write([]byte("12345"))
		}
	}
	zw.Close()
	for path, data := range map[string][]byte{
		filepath.Join(secret, "token.txt"):                []byte("salaisuus"),
		filepath.Join(ws, "raportti.pdf"):                 []byte("%PDF-1.7 v1"),
		filepath.Join(ws, "vale.pdf"):                     []byte("not a pdf"),
		filepath.Join(ws, "taulukko.csv"):                 []byte("a,\"b,c\",d\n1,2,3\n4,5,6"),
		filepath.Join(ws, "out", "kaavio.png"):            fixturePNG(30, 20),
		filepath.Join(ws, "out", "reitit.zip"):            z.Bytes(),
		filepath.Join(ws, "out", "kuvat", "nauvo ä.png"):  fixturePNG(4, 3),
		filepath.Join(ws, "out", ".env"):                  []byte("TOKEN=x"),
		filepath.Join(ws, "out", ".cache", "x"):           []byte("x"),
		filepath.Join(ws, "kuvat.png"):                    fixturePNG(2, 2),
		filepath.Join(ws, "linked", "ok.txt"):             []byte("ok"),
		filepath.Join(ws, "out", "kuvat", "muistiot.txt"): []byte("x\n"),
	} {
		if err := os.WriteFile(path, data, 0600); err != nil {
			t.Fatal(err)
		}
	}
	for link, to := range map[string]string{
		filepath.Join(ws, "leak.txt"):          filepath.Join(secret, "token.txt"),
		filepath.Join(ws, "linked", "s.txt"):   filepath.Join(secret, "token.txt"),
		filepath.Join(ws, "linked-secret-dir"): secret,
	} {
		if err := os.Symlink(to, link); err != nil {
			t.Fatal(err)
		}
	}
	c, q, _ := viewConversation(t, root, ws)
	return viewFx{root: root, cfg: c.cfg, c: c, ws: workspaceIDNamed(t, c.cfg, "project"), q: q}
}

func defaultFileOfferFixturePolicy(c *ConversationController) {
	c.fileOfferRules = func() (siterules.Snapshot, error) {
		facts, err := siterules.Resolve(siterules.EmptyDeclarations(), siterules.EmptyBrowser())
		return siterules.Snapshot{Revision: 1, Entries: facts}, err
	}
	c.fileOfferQuota = func() (storagequota.Quota, error) { return storagequota.Quota{Limit: 20 << 30}, nil }
	c.fileOfferCapacity = func() (storagequota.Filesystem, error) { return storagequota.Filesystem{Free: 20 << 30}, nil }
}

func TestFileOfferLimitAndQuotaPreflight(t *testing.T) {
	h := fileOfferFixture(t)
	limit := int64(512 << 20)
	h.c.fileOfferRules = func() (siterules.Snapshot, error) {
		entries := []siterules.Entry{{Key: siterules.Key{For: siterules.Everyone, ID: siterules.FileOfferMaxBytes}, Value: json.RawMessage(strconv.FormatInt(limit, 10))}}
		facts, err := siterules.Resolve(siterules.Declarations{Version: 1, Entries: entries}, siterules.EmptyBrowser())
		return siterules.Snapshot{Revision: 1, Entries: facts}, err
	}
	quota := storagequota.Quota{Usage: 300 << 20, Limit: 900 << 20}
	capacity := storagequota.Filesystem{Free: 20 << 30}
	h.c.fileOfferQuota = func() (storagequota.Quota, error) { return quota, nil }
	h.c.fileOfferCapacity = func() (storagequota.Filesystem, error) { return capacity, nil }
	ws := filepath.Join(h.root, "src", "project")
	if err := os.Mkdir(filepath.Join(ws, "videos"), 0700); err != nil {
		t.Fatal(err)
	}
	for name, size := range map[string]int64{"videos/a.mp4": 400 << 20, "videos/b.mp4": 300 << 20, "c.mp4": 513 << 20} {
		p := filepath.Join(ws, name)
		if err := os.WriteFile(p, nil, 0600); err != nil {
			t.Fatal(err)
		}
		if err := os.Truncate(p, size); err != nil { // sparse: only the size is needed for preflight
			t.Fatal(err)
		}
	}
	body := map[string]any{"idempotency_key": "00000000-0000-4000-8000-000000000033", "workspace_id": h.ws, "paths": []string{"videos"}}
	check := func(status int, code, message string, total, largest int64, files int, free uint64) {
		t.Helper()
		got, reply := offerFiles(t, h.c, h.q, body)
		d := reply.Error.Details
		if got != status || reply.Error.Code != code || !strings.Contains(reply.Error.Message, message) || !strings.Contains(reply.Error.Message, "Nothing was copied") ||
			d.Bytes != total || d.Limit != limit || d.Largest != largest || d.Files != files || d.Storage == nil || *d.Storage != (fileOfferStorage{quota.Usage, quota.Limit, free}) {
			t.Fatalf("refusal: %d %+v (storage %+v)", got, reply.Error, d.Storage)
		}
		if _, err := openFileOffers(h.root); !os.IsNotExist(err) {
			t.Fatalf("refused offer created a store: %v", err)
		}
	}
	// The size refusal wins even when there is also insufficient quota.
	check(413, "file_offer_too_large", "each file fits", 700<<20, 400<<20, 2, 600<<20)
	body["paths"] = []string{"c.mp4"}
	check(413, "file_offer_too_large", "at least one file", 513<<20, 513<<20, 1, 600<<20)
	body["paths"] = []string{"videos"}
	limit = 1 << 30 // A new effective value is used without restarting the daemon.
	check(507, "file_offer_storage_full", "storage quota", 700<<20, 400<<20, 2, 600<<20)
	quota.Usage = quota.Limit + 1
	check(507, "file_offer_storage_full", "storage quota", 700<<20, 400<<20, 2, 0)
	quota = storagequota.Quota{} // The site can operate without hard user quotas.
	capacity.Free = 600 << 20
	if code, got := offerFiles(t, h.c, h.q, body); code != 507 || got.Error.Code != "file_offer_storage_full" || got.Error.Details.Storage != nil ||
		!strings.Contains(got.Error.Message, "server filesystem") || !strings.Contains(got.Error.Message, "Nothing was copied") {
		t.Fatalf("shared filesystem preflight without a user quota: %d %+v", code, got)
	}
	if _, err := openFileOffers(h.root); !os.IsNotExist(err) {
		t.Fatalf("refused offer created a store: %v", err)
	}
	capacity.Free = 20 << 30
	quota = storagequota.Quota{Usage: 200 << 20, Limit: 900 << 20} // An exact fit is accepted by the advisory preflight.
	body["dry_run"] = true
	if code, got := offerFiles(t, h.c, h.q, body); code != 200 || !got.DryRun || got.Plan.Bytes != 700<<20 {
		t.Fatalf("raised limit dry run: %d %+v", code, got)
	}
	// An unreadable or invalid snapshot fails closed, including for previews.
	h.c.fileOfferRules = func() (siterules.Snapshot, error) { return siterules.Snapshot{}, siterules.ErrUnavailable }
	if code, got := offerFiles(t, h.c, h.q, body); code != 503 || got.Error.Code != "site_rules_unavailable" {
		t.Fatalf("unavailable rules: %d %+v", code, got)
	}
}

func TestFileOfferUpgradeWithoutApply(t *testing.T) {
	const predecessor = `{"version":1,"revision":7,"entries":[
		{"for":"everyone","id":"editor.extensions","value":"gallery","source":"default"},
		{"for":"everyone","id":"public_links","value":0,"source":"default"},
		{"for":"everyone","id":"scheduled_runs","value":20,"source":"default"}
	]}`
	for name, read := range map[string]func() (siterules.Snapshot, error){
		"predecessor catalog": func() (siterules.Snapshot, error) {
			return siterules.ParsePreFileOfferSnapshot([]byte(predecessor))
		},
		"no published rules": func() (siterules.Snapshot, error) {
			return siterules.Snapshot{}, fmt.Errorf("%w: %w", siterules.ErrUnavailable, core.ErrOperatorFileMissing)
		},
	} {
		t.Run(name, func(t *testing.T) {
			h := fileOfferFixture(t)
			h.c.fileOfferRules = read
			body := map[string]any{"idempotency_key": "00000000-0000-4000-8000-000000000035", "workspace_id": h.ws, "paths": []string{"raportti.pdf"}}
			if code, got := offerFiles(t, h.c, h.q, body); code != 200 || got.Offer.ID == "" || got.Offer.Files != 1 || got.Reused {
				t.Fatalf("new offer without apply: %d %+v", code, got)
			}

			ws := filepath.Join(h.root, "src", "project")
			clip := filepath.Join(ws, "clip.mp4")
			if err := os.WriteFile(clip, nil, 0600); err != nil {
				t.Fatal(err)
			}
			if err := os.Truncate(clip, (512<<20)+1); err != nil { // sparse: refused before copying
				t.Fatal(err)
			}
			body["idempotency_key"] = "00000000-0000-4000-8000-000000000036"
			body["paths"] = []string{"clip.mp4"}
			if code, got := offerFiles(t, h.c, h.q, body); code != 413 || got.Error.Code != "file_offer_too_large" || got.Error.Details.Limit != 512<<20 {
				t.Fatalf("default size limit without apply: %d %+v", code, got)
			}
		})
	}
}

func TestLargeFrozenOfferSurvivesLoweredLimit(t *testing.T) {
	h := fileOfferFixture(t) // Effective limit is the default 512 MiB.
	const id = "fabcdefghijklmnopqrstuvwxyz"
	const key = "00000000-0000-4000-8000-000000000034"
	const size = int64(5 << 30)
	manifest := fileOfferManifest{
		SchemaVersion: 1, WorkspaceID: h.ws, IdempotencyKey: key, Paths: []string{"clip.mp4"},
		fileOfferSummary: fileOfferSummary{ID: id, Title: "clip.mp4", Files: 1, Bytes: size, CreatedAt: "2026-01-02T03:04:05Z", ConversationID: strings.TrimPrefix(h.q, "id=")},
		Items:            []fileOfferItem{{Path: "clip.mp4", Kind: "video", Bytes: size}},
	}
	store := filepath.Join(append([]string{h.root}, fileOffersDirParts...)...)
	if err := os.MkdirAll(filepath.Join(store, id, "files"), 0700); err != nil {
		t.Fatal(err)
	}
	file := filepath.Join(store, id, "files", "clip.mp4")
	if err := os.WriteFile(file, nil, 0600); err != nil {
		t.Fatal(err)
	}
	if err := os.Truncate(file, size); err != nil {
		t.Fatal(err)
	}
	b, _ := json.Marshal(manifest)
	if err := os.WriteFile(filepath.Join(store, id, "manifest.json"), b, 0600); err != nil {
		t.Fatal(err)
	}
	h.c.fileOfferRules = func() (siterules.Snapshot, error) {
		t.Fatal("existing offers do not consult the site limit")
		return siterules.Snapshot{}, nil
	}
	if code, got := offerFiles(t, h.c, h.q, map[string]any{"idempotency_key": key, "workspace_id": h.ws, "paths": manifest.Paths, "dry_run": true}); code != 200 || got.Plan.Bytes != size {
		t.Fatalf("existing offer: %d %+v", code, got)
	}
	r := httptest.NewRequest("HEAD", "http://unix"+FileOffersPath+"/"+id+"/files/clip.mp4", nil)
	r.Header.Set("Range", fmt.Sprintf("bytes=%d-", size-1))
	w := httptest.NewRecorder()
	read := FileOffersHandler(h.cfg, func(*http.Request) bool { return true })
	read.ServeHTTP(w, r)
	if w.Code != 206 || w.Body.Len() != 0 || w.Header().Get("Content-Length") != "1" || w.Header().Get("Content-Range") != fmt.Sprintf("bytes %d-%d/%d", size-1, size-1, size) {
		t.Fatalf("large range: %d %v (%d bytes)", w.Code, w.Header(), w.Body.Len())
	}
	zipHead := httptest.NewRecorder()
	read.ServeHTTP(zipHead, httptest.NewRequest("HEAD", "http://unix"+FileOffersPath+"/"+id+"/zip", nil))
	if zipHead.Code != 200 || zipHead.Header().Get("Content-Length") != "" {
		t.Fatalf("ZIP64 advertised a classic ZIP length: %d %v", zipHead.Code, zipHead.Header())
	}
	if err := removeFileOffer(h.root, id); err != nil {
		t.Fatal(err)
	}
}

func TestFileOfferFreezesOnlyWhatItNames(t *testing.T) {
	h := fileOfferFixture(t)
	c, ws := h.c, h.ws
	key := func(n string) string { return "00000000-0000-4000-8000-0000000000" + n }
	store := filepath.Join(h.root, ".local", "state", "open-habitat", "files")
	// Dry run reports the plan and writes nothing.
	code, dry := offerFiles(t, c, h.q, map[string]any{"idempotency_key": key("01"), "workspace_id": ws, "paths": []string{"out"}, "dry_run": true})
	if code != 200 || !dry.DryRun || strings.Join(dry.Plan.Names, ",") != "kaavio.png,kuvat/muistiot.txt,kuvat/nauvo ä.png,reitit.zip" {
		t.Fatalf("dry run: %d %+v", code, dry)
	}
	if _, err := os.Stat(store); !os.IsNotExist(err) {
		t.Fatalf("dry run created the store: %v", err)
	}
	// There is no offer without a conversation.
	if code, v := offerFiles(t, c, "", map[string]any{"idempotency_key": key("02"), "workspace_id": ws, "paths": []string{"raportti.pdf"}}); code != 400 || v.Error.Code != "invalid_arguments" {
		t.Fatalf("offer without conversation: %d %+v", code, v)
	}
	code, single := offerFiles(t, c, h.q, map[string]any{"idempotency_key": key("02"), "workspace_id": ws, "paths": []string{"raportti.pdf"}})
	if code != 200 || single.Offer.Title != "raportti.pdf" || single.Offer.Files != 1 || single.Offer.Folder != "" || single.OfferCard.AgentID != strings.TrimPrefix(h.q, "id=") {
		t.Fatalf("file offer: %d %+v", code, single)
	}
	// Persistence is at offer.persistence as in view offer's reply, and the
	// deprecated notice alias still carries the same values.
	if single.OfferCard.Persistence == "" || single.Notice != single.OfferCard {
		t.Fatalf("file offer persistence: offer %+v notice %+v", single.OfferCard, single.Notice)
	}
	code, folder := offerFiles(t, c, h.q, map[string]any{"idempotency_key": key("03"), "workspace_id": ws, "paths": []string{"out"}})
	if code != 200 || folder.Offer.Files != 4 || folder.SkippedHidden != 2 || folder.Offer.Folder != "out" || folder.Offer.Title != "out" {
		t.Fatalf("directory offer: %d %+v", code, folder)
	}
	code, mixed := offerFiles(t, c, h.q, map[string]any{"idempotency_key": key("04"), "workspace_id": ws, "paths": []string{"taulukko.csv", "out/kuvat"}, "title": "Paketti"})
	if code != 200 || mixed.Offer.Files != 3 || mixed.Offer.Folder != "" {
		t.Fatalf("mixed offer: %d %+v", code, mixed)
	}
	// The same key and offer recover the same offer; another offer with the
	// key is a conflict, never a second copy.
	if code, again := offerFiles(t, c, h.q, map[string]any{"idempotency_key": key("02"), "workspace_id": ws, "paths": []string{"raportti.pdf"}}); code != 200 || !again.Reused || again.Offer != single.Offer {
		t.Fatalf("idempotent replay: %d %+v", code, again)
	}
	if code, v := offerFiles(t, c, h.q, map[string]any{"idempotency_key": key("02"), "workspace_id": ws, "paths": []string{"vale.pdf"}}); code != 409 || v.Error.Code != "idempotency_conflict" {
		t.Fatalf("conflicting replay: %d %+v", code, v)
	}
	for _, tc := range []struct {
		body map[string]any
		code string
	}{
		{map[string]any{"paths": []string{"raportti.pdf", "taulukko.csv"}}, "invalid_arguments"}, // several need a title
		{map[string]any{"paths": []string{}}, "invalid_arguments"},
		{map[string]any{"paths": []string{"../secret/token.txt"}}, "invalid_arguments"},
		{map[string]any{"paths": []string{"/var/tmp/../report.pdf"}}, "invalid_arguments"},
		{map[string]any{"paths": []string{".", "raportti.pdf"}, "title": "x"}, "invalid_arguments"},
		{map[string]any{"paths": []string{"out/kaavio.png", "out/kaavio.png"}, "title": "x"}, "duplicate_file_name"},
		{map[string]any{"paths": []string{"leak.txt"}}, "unsafe_file_source"},
		{map[string]any{"paths": []string{"linked-secret-dir"}}, "unsafe_file_source"},
		{map[string]any{"paths": []string{"linked"}}, "file_source_symlink"},
		{map[string]any{"paths": []string{"empty"}}, "file_offer_empty"},
		{map[string]any{"paths": []string{"out/.env"}}, "unsupported_file_name"},
		{map[string]any{"paths": []string{"missing.pdf"}}, "file_source_not_found"},
		{map[string]any{"paths": []string{"raportti.pdf"}, "unknown": true}, "invalid_arguments"},
	} {
		body := map[string]any{"idempotency_key": key("09"), "workspace_id": ws}
		for k, v := range tc.body {
			body[k] = v
		}
		if code, v := offerFiles(t, c, h.q, body); code < 400 || v.Error.Code != tc.code {
			t.Errorf("%v: %d %q, want %s", tc.body, code, v.Error.Code, tc.code)
		}
	}
	if entries, _ := os.ReadDir(store); len(entries) != 3 {
		t.Fatalf("refused offers or staging left behind: %v", entries)
	}
	// The copy is frozen: later edits to the workspace do not reach it.
	if err := os.WriteFile(filepath.Join(h.root, "src", "project", "raportti.pdf"), []byte("%PDF-1.7 v2"), 0600); err != nil {
		t.Fatal(err)
	}
	read := FileOffersHandler(h.cfg, func(*http.Request) bool { return true })
	if w := readExport(read, FileOffersPath+"/"+single.Offer.ID+"/files/raportti.pdf"); w.Code != 200 || w.Body.String() != "%PDF-1.7 v1" || w.Header().Get("Content-Type") != "application/octet-stream" {
		t.Fatalf("frozen file: %d %q %v", w.Code, w.Body.String(), w.Header())
	}
	// The offer is a native notice in its conversation, carrying the summary.
	id := strings.TrimPrefix(h.q, "id=pi:")
	notices, err := readNativeNotices(filepath.Join(h.root, historyRoot, "native.jsonl"), os.Geteuid(), id, filepath.Join(h.root, "src", "project"))
	if err != nil || len(notices) == 0 || notices[len(notices)-1].Files == nil || notices[len(notices)-1].View != nil {
		t.Fatalf("native notices: %v %+v", err, notices)
	}
	if len(c.journal.frames) == 0 || !strings.Contains(string(c.journal.frames[0]), `"file_offer":{"offer_id":"`+single.Offer.ID) {
		t.Fatal("offer not published to the conversation")
	}
	// Removal takes the copy away; the card's reads are then 404.
	r := httptest.NewRequest("POST", "http://unix"+AgentFileOfferRemovePath, strings.NewReader(`{"offer_id":"`+single.Offer.ID+`"}`))
	r.Header.Set("Content-Type", "application/json")
	w := httptest.NewRecorder()
	c.agentFileOffers(w, r)
	if w.Code != 200 {
		t.Fatalf("remove: %d %s", w.Code, w.Body.String())
	}
	for _, p := range []string{"", "/files/raportti.pdf", "/zip"} {
		if w := readExport(read, FileOffersPath+"/"+single.Offer.ID+p); w.Code != 404 {
			t.Fatalf("removed offer still served at %q: %d", p, w.Code)
		}
	}
}

func TestFileOfferReadsOnlyFilesOfThatOffer(t *testing.T) {
	h := fileOfferFixture(t)
	c, ws := h.c, h.ws
	_, a := offerFiles(t, c, h.q, map[string]any{"idempotency_key": "00000000-0000-4000-8000-000000000011", "workspace_id": ws, "paths": []string{"out"}})
	_, b := offerFiles(t, c, h.q, map[string]any{"idempotency_key": "00000000-0000-4000-8000-000000000012", "workspace_id": ws, "paths": []string{"taulukko.csv", "vale.pdf"}, "title": "Data"})
	if a.Offer.ID == "" || b.Offer.ID == "" || a.Offer.ID == b.Offer.ID {
		t.Fatalf("offers: %+v %+v", a, b)
	}
	read := FileOffersHandler(h.cfg, func(*http.Request) bool { return true })
	// The facts are read from the frozen copies.
	var m struct {
		Offer fileOfferSummary `json:"offer"`
		Items []fileOfferItem  `json:"items"`
	}
	w := readExport(read, FileOffersPath+"/"+b.Offer.ID)
	if w.Code != 200 || json.Unmarshal(w.Body.Bytes(), &m) != nil || strings.Contains(w.Body.String(), "idempotency_key") || strings.Contains(w.Body.String(), ws) {
		t.Fatalf("manifest: %d %s", w.Code, w.Body.String())
	}
	if len(m.Items) != 2 || m.Items[0].Kind != "csv" || m.Items[0].Lines != 3 || m.Items[0].Columns != 3 || m.Items[1].Kind != "file" {
		t.Fatalf("facts: %+v", m.Items)
	}
	w = readExport(read, FileOffersPath+"/"+a.Offer.ID)
	json.Unmarshal(w.Body.Bytes(), &m)
	facts := map[string]fileOfferItem{}
	for _, i := range m.Items {
		facts[i.Path] = i
	}
	if png := facts["kaavio.png"]; png.Kind != "image" || png.Width != 30 || png.Height != 20 {
		t.Fatalf("image facts: %+v", png)
	}
	if z := facts["reitit.zip"]; z.Kind != "zip" || z.Archive == nil || z.Archive.Entries != 2 || z.Archive.Bytes != 10 || len(z.Archive.Names) != 2 {
		t.Fatalf("zip facts: %+v", z)
	}
	// A byte range is served for media seeking.
	r := httptest.NewRequest("GET", "http://unix"+FileOffersPath+"/"+b.Offer.ID+"/files/taulukko.csv", nil)
	r.Header.Set("Range", "bytes=0-1")
	rw := httptest.NewRecorder()
	read.ServeHTTP(rw, r)
	if rw.Code != 206 || rw.Body.String() != "a," || rw.Header().Get("Content-Range") != "bytes 0-1/21" {
		t.Fatalf("range: %d %q %v", rw.Code, rw.Body.String(), rw.Header())
	}
	// A name with a space and a non-ASCII letter arrives percent-encoded.
	if w := readExport(read, FileOffersPath+"/"+a.Offer.ID+"/files/kuvat/nauvo%20%C3%A4.png"); w.Code != 200 || !bytes.HasPrefix(w.Body.Bytes(), []byte("\x89PNG")) {
		t.Fatalf("encoded name: %d", w.Code)
	}
	// The zip holds exactly the offer's files, including a UTF-8 name.
	// Compare the declared length with actual archive bytes, not the formula.
	w = readExport(read, FileOffersPath+"/"+a.Offer.ID+"/zip")
	if got := w.Header().Get("Content-Length"); got != strconv.Itoa(w.Body.Len()) {
		t.Fatalf("zip length: header %q, written %d", got, w.Body.Len())
	}
	head := httptest.NewRecorder()
	read.ServeHTTP(head, httptest.NewRequest("HEAD", "http://unix"+FileOffersPath+"/"+a.Offer.ID+"/zip", nil))
	if head.Code != 200 || head.Body.Len() != 0 || head.Header().Get("Content-Length") != w.Header().Get("Content-Length") {
		t.Fatalf("zip HEAD: %d %v, %d bytes", head.Code, head.Header(), head.Body.Len())
	}
	zr, err := zip.NewReader(bytes.NewReader(w.Body.Bytes()), int64(w.Body.Len()))
	if w.Code != 200 || err != nil || len(zr.File) != 4 {
		t.Fatalf("zip: %d %v", w.Code, err)
	}
	for _, f := range zr.File {
		rc, _ := f.Open()
		data, err := io.ReadAll(rc)
		rc.Close()
		if err != nil {
			t.Fatalf("zip entry %s: %v", f.Name, err)
		}
		if int64(len(data)) != facts[f.Name].Bytes {
			t.Fatalf("zip entry %s: %d bytes", f.Name, len(data))
		}
	}
	// A file planted in the copy afterwards as a symlink, or a special file,
	// is not served: the reader opens beneath that offer only.
	files := filepath.Join(h.root, ".local", "state", "open-habitat", "files", a.Offer.ID, "files")
	os.Symlink(filepath.Join(h.root, "secret", "token.txt"), filepath.Join(files, "planted.txt"))
	os.Symlink(filepath.Join(h.root, "secret"), filepath.Join(files, "planted-dir"))
	if err := syscall.Mkfifo(filepath.Join(files, "pipe.txt"), 0600); err != nil {
		t.Fatal(err)
	}
	for _, path := range []string{
		"/" + a.Offer.ID + "/files/planted.txt",
		"/" + a.Offer.ID + "/files/planted-dir/token.txt",
		"/" + a.Offer.ID + "/files/pipe.txt",
		"/" + a.Offer.ID + "/files/taulukko.csv", // another offer's file
		"/" + a.Offer.ID + "/files/../" + b.Offer.ID + "/files/taulukko.csv",
		"/" + a.Offer.ID + "/files/kuvat/../../manifest.json",
		"/" + a.Offer.ID + "/manifest.json",
		"/" + a.Offer.ID + "/files/.env",
		"/" + a.Offer.ID + "/files/kuvat%2Fmuistiot.txt",
		"/" + a.Offer.ID + "/",
		"/fzzzzzzzzzzzzzzzzzzzzzzzzzz/files/kaavio.png",
		"/../../secret/token.txt",
	} {
		w := readExport(read, FileOffersPath+path)
		if w.Code == 200 || w.Code == 206 || strings.Contains(w.Body.String(), "salaisuus") {
			t.Errorf("%s: %d %q", path, w.Code, w.Body.String())
		}
	}
	untrusted := FileOffersHandler(h.cfg, func(*http.Request) bool { return false })
	if w := readExport(untrusted, FileOffersPath+"/"+a.Offer.ID+"/files/kaavio.png"); w.Code != 403 {
		t.Fatalf("untrusted peer: %d", w.Code)
	}
	// One conversation's list holds its offers; another's is empty, and any
	// other query is refused.
	if w := readExport(read, FileOffersPath+"?conversation_id=pi:33333333-3333-4333-8333-333333333333"); w.Code != 200 || strings.Contains(w.Body.String(), a.Offer.ID) {
		t.Fatalf("other conversation: %d %s", w.Code, w.Body.String())
	}
	if w := readExport(read, FileOffersPath+"?conversation_id="+strings.TrimPrefix(h.q, "id=")); w.Code != 200 || !strings.Contains(w.Body.String(), a.Offer.ID) || !strings.Contains(w.Body.String(), b.Offer.ID) {
		t.Fatalf("own conversation: %d %s", w.Code, w.Body.String())
	}
	for _, q := range []string{"?x=1", "?conversation_id=../x", "?conversation_id=pi:33333333-3333-4333-8333-333333333333&conversation_id=pi:33333333-3333-4333-8333-333333333333"} {
		if w := readExport(read, FileOffersPath+q); w.Code != 400 {
			t.Fatalf("list query %q: %d", q, w.Code)
		}
	}
	if w := readExport(read, FileOffersPath+"/"+a.Offer.ID+"?conversation_id="+strings.TrimPrefix(h.q, "id=")); w.Code != 400 {
		t.Fatalf("query on an offer: %d", w.Code)
	}
	// The browser list carries summaries only, never workspace paths or keys.
	w = readExport(read, FileOffersPath)
	if w.Code != 200 || !strings.Contains(w.Body.String(), a.Offer.ID) || strings.Contains(w.Body.String(), "idempotency_key") || strings.Contains(w.Body.String(), `"paths"`) || strings.Contains(w.Body.String(), ws) {
		t.Fatalf("browser list: %d %s", w.Code, w.Body.String())
	}
}

// A zip whose central directory is too large to hold in memory is offered
// without a listing rather than read whole.
func TestArchiveListingIsBounded(t *testing.T) {
	dir := t.TempDir()
	write := func(name string, entries int) *os.File {
		var b bytes.Buffer
		zw := zip.NewWriter(&b)
		for i := 0; i < entries; i++ {
			zw.CreateHeader(&zip.FileHeader{Name: strings.Repeat("x", 200) + string(rune('a'+i%26)) + strings.Repeat("y", i/26), Method: zip.Store})
		}
		zw.Close()
		os.WriteFile(filepath.Join(dir, name), b.Bytes(), 0600)
		f, _ := os.Open(filepath.Join(dir, name))
		t.Cleanup(func() { f.Close() })
		return f
	}
	small := write("small.zip", 3)
	st, _ := small.Stat()
	if a := readArchive(small, st.Size()); a == nil || a.Entries != 3 {
		t.Fatalf("small archive: %+v", a)
	}
	large := write("large.zip", 4500) // a directory of about 1.1 MiB
	st, _ = large.Stat()
	if a := readArchive(large, st.Size()); a != nil {
		t.Fatalf("large directory was read: %d entries", a.Entries)
	}
}

func TestFileKindNeedsAgreeingBytes(t *testing.T) {
	for _, tc := range []struct {
		name, head, kind string
	}{
		{"a.pdf", "%PDF-1.4", "pdf"},
		{"a.pdf", "<html>", "file"},
		{"a.docx", "PK\x03\x04", "docx"},
		{"a.xlsx", "not zip", "file"},
		{"A.PNG", "", "image"},
		{"a.svg", "", "svg"},
		{"a.py", "", "code"},
		{"a.parquet", "PAR1", "file"},
		{"noext", "", "file"},
	} {
		if got := fileKind(tc.name, []byte(tc.head)); got != tc.kind {
			t.Errorf("%s: %s, want %s", tc.name, got, tc.kind)
		}
	}
}

func TestCountTextColumnsFollowTheFirstRowsSeparator(t *testing.T) {
	for _, tc := range []struct {
		text    string
		tsv     bool
		columns int
	}{
		// A Finnish spreadsheet's CSV: semicolons, decimal commas in quotes.
		{"päivä;käynnit;keskustelut\nma;12;4\n", false, 3},
		{"nimi;\"1,5\";\"a,b,c\"\n", false, 3},
		{"a,\"b;c;d\",e\n", false, 3},
		{"a\tb\tc\n", false, 3},
		// A tie keeps the comma; a .tsv is always split at tabs.
		{"a;b,c\n", false, 2},
		{"a,b,c\td\n", true, 2},
	} {
		if _, columns := countText(strings.NewReader(tc.text), true, tc.tsv); columns != tc.columns {
			t.Errorf("%q: %d columns, want %d", tc.text, columns, tc.columns)
		}
	}
}
