//go:build linux

package gateway

import (
	"bytes"
	"context"
	"crypto/sha256"
	"io"
	"net"
	"net/http"
	"net/http/httptest"
	"net/url"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"

	"github.com/open-habitat/open-habitat/internal/publication"
)

func (d *viewDesk) setFile(path, body string) {
	d.mu.Lock()
	d.files[path] = body
	d.mu.Unlock()
}

func (d *viewDesk) frozenOf(addressID string) string {
	d.a.mu.Lock()
	defer d.a.mu.Unlock()
	return d.a.viewAddresses[addressID].Frozen
}

func assertChanged(t *testing.T, res *http.Response, what string) {
	t.Helper()
	body := readBody(res)
	if res.StatusCode != 409 || strings.TrimSpace(body) != viewChanged.en || res.Header.Get("Set-Cookie") != "" || res.Header.Get("X-Robots-Tag") != "noindex, nofollow, noarchive" {
		t.Fatalf("%s: %d %q", what, res.StatusCode, body)
	}
}

func TestPublishedViewServesOnlyWhatWasPublished(t *testing.T) {
	d := newLinkDesk(t)
	l := d.publish(d.ensure(viewTestA).AddressID, 7)
	first := d.frozenOf(l.AddressID)
	if !publication.ValidDigest(first) {
		t.Fatalf("publication without a record: %q", first)
	}
	if res := d.open(l.ContentURL, "site/app.js"); readBody(res) != "1" {
		t.Fatalf("published file: %d", res.StatusCode)
	}
	// A rewritten file, of the same length or not, is refused.
	d.setFile("/view-export/"+viewTestA+"/site/app.js", "2")
	assertChanged(t, d.open(l.ContentURL, "site/app.js"), "same-length rewrite")
	d.setFile("/view-export/"+viewTestA+"/site/app.js", "22")
	assertChanged(t, d.open(l.ContentURL, "site/app.js"), "longer rewrite")
	// HTML is refused before anything of it is sent.
	d.setFile("/view-export/"+viewTestA+"/site/index.html", "<script>other()</script>")
	res := d.open(l.ContentURL, "site/index.html")
	assertViewCSP(t, res, "changed entry")
	assertChanged(t, res, "changed entry")
	// A file added to the export is not part of the publication.
	d.setFile("/view-export/"+viewTestA+"/site/new.js", "new")
	if res := d.open(l.ContentURL, "site/new.js"); res.StatusCode != 404 {
		t.Fatalf("added file: %d", res.StatusCode)
	}
	// A rewritten manifest moves neither the entry nor what the export holds.
	d.setFile("/view-export/"+viewTestA+"/", `{"schema_version":1,"view":{"title":"Muu","entry":"site/new.js"}}`)
	if res := d.open(l.ContentURL, ""); res.StatusCode != 302 || res.Header.Get("Location") != strings.TrimSuffix(mustPath(t, l.ContentURL), "/")+"/site/index.html" {
		t.Fatalf("root after a manifest rewrite: %d %q", res.StatusCode, res.Header.Get("Location"))
	}
	// Unchanged files are still served.
	if res := d.open(l.ContentURL, "site/part.html"); res.StatusCode != 200 || !strings.Contains(readBody(res), "<p>osa</p>") {
		t.Fatalf("unchanged file: %d", res.StatusCode)
	}
	// The owner's own private view is live: it shows the export as it is.
	cookie := d.openView(viewTestA)
	if res := d.do("GET", d.host(viewTestA), "/site/app.js", "", withCookie(cookie)); readBody(res) != "22" {
		t.Fatalf("owner's view: %d", res.StatusCode)
	}
	// Publishing again records the export as it is now, at the same address.
	d.setFile("/view-export/"+viewTestA+"/", `{"schema_version":1,"view":{"title":"Kassavirta","entry":"site/index.html"}}`)
	again := d.publish(l.AddressID, 7)
	if again.ContentURL != l.ContentURL || again.URL != l.URL || d.frozenOf(l.AddressID) == first {
		t.Fatalf("republished %+v", again)
	}
	if res := d.open(l.ContentURL, "site/app.js"); readBody(res) != "22" {
		t.Fatalf("republished file: %d", res.StatusCode)
	}
	if res := d.open(l.ContentURL, "site/new.js"); readBody(res) != "new" {
		t.Fatalf("republished added file: %d", res.StatusCode)
	}
	// A published file the export lost is refused too.
	d.mu.Lock()
	delete(d.files, "/view-export/"+viewTestA+"/site/data.bin")
	d.mu.Unlock()
	assertChanged(t, d.open(l.ContentURL, "site/data.bin"), "removed file")
	// Making private drops the record.
	ref := d.a.viewAddresses[l.AddressID].publicationRef()
	d.addressCall(viewAddressPrivatePath, `{"address_id":"`+l.AddressID+`"}`, 200)
	if digest := d.frozenOf(l.AddressID); digest != "" {
		t.Fatalf("private address kept a record reference: %q", digest)
	}
	for _, digest := range []string{first, ref.Digest} {
		ref.Digest = digest
		if _, ok := d.a.publications().Load(ref); ok {
			t.Fatal("private address kept a publication record")
		}
	}
}

func mustPath(t *testing.T, raw string) string {
	t.Helper()
	u, err := url.Parse(raw)
	if err != nil {
		t.Fatal(err)
	}
	return u.Path
}

func TestPublishedOfferServesOnlyWhatWasPublished(t *testing.T) {
	d := newOfferLinkDesk(t)
	l := d.publish(d.ensureOffer(pubOfferB).AddressID, 1)
	// A rewritten manifest changes neither the page's title nor its files.
	d.setFile("/api/v1/file-offers/"+pubOfferB, `{"schema_version":1,"offer":{"offer_id":"`+pubOfferB+`","title":"Muutettu","files":2,"bytes":30,"created_at":"2026-11-08T10:00:00Z","conversation_id":"pi:00000000-0000-4000-8000-000000000001"},"items":[{"path":"taulu.csv","bytes":29,"kind":"csv"},{"path":"lisa.txt","bytes":1,"kind":"text"}]}`)
	d.setFile("/api/v1/file-offers/"+pubOfferB+"/files/lisa.txt", "x")
	page := readBody(d.open(l.ContentURL, ""))
	if !strings.Contains(page, "<title>Taulu</title>") || strings.Contains(page, "Muutettu") || strings.Contains(page, "lisa.txt") || !strings.Contains(page, "<td>nimi</td>") {
		t.Fatalf("page after a manifest rewrite:\n%s", page)
	}
	// A file added to the offer is not part of the publication.
	if res := d.open(l.ContentURL, "d/lisa.txt"); res.StatusCode != 404 {
		t.Fatalf("added file: %d", res.StatusCode)
	}
	// A rewritten file is refused, and the page shows no preview of it.
	d.setFile("/api/v1/file-offers/"+pubOfferB+"/files/taulu.csv", "nimi;arvo\n<script>;9\nb;\"2;3\"\n")
	assertChanged(t, d.open(l.ContentURL, "d/taulu.csv"), "rewritten offer file")
	assertChanged(t, d.open(l.ContentURL, "f/taulu.csv"), "rewritten offer file inline")
	page = readBody(d.open(l.ContentURL, ""))
	if strings.Contains(page, "<td>9</td>") || strings.Contains(page, "<table>") || !strings.Contains(page, "taulu.csv") {
		t.Fatalf("page after a file rewrite:\n%s", page)
	}
	// Publishing again records the offer as it is now.
	d.publish(l.AddressID, 1)
	if res := d.open(l.ContentURL, "d/taulu.csv"); !strings.Contains(readBody(res), "<script>;9") {
		t.Fatalf("republished offer file: %d", res.StatusCode)
	}
	if page := readBody(d.open(l.ContentURL, "")); !strings.Contains(page, "<title>Muutettu</title>") || !strings.Contains(page, "lisa.txt") {
		t.Fatalf("republished page:\n%s", page)
	}
}

func TestPublishedFileIsCheckedChunkByChunk(t *testing.T) {
	d := newOfferLinkDesk(t)
	const offer = "fcccccccccccccccccccccccccc"
	const frozenChunk = 256 << 10 // version 1 on-disk chunk size
	big := make([]byte, 2*frozenChunk+1000)
	for i := range big {
		big[i] = byte(i * 7)
	}
	d.setFile("/api/v1/file-offers/"+offer, `{"schema_version":1,"offer":{"offer_id":"`+offer+`","title":"Video","files":1,"bytes":`+itoa(len(big))+`,"created_at":"2026-11-08T10:00:00Z","conversation_id":"pi:00000000-0000-4000-8000-000000000001"},"items":[{"path":"klippi.mp4","bytes":`+itoa(len(big))+`,"kind":"video"}]}`)
	d.setFile("/api/v1/file-offers/"+offer+"/files/klippi.mp4", string(big))
	l := d.publish(d.ensureOffer(offer).AddressID, 1)
	ranged := func(rng string) *http.Response {
		u, _ := url.Parse(l.ContentURL)
		return d.do("GET", u.Host, u.Path+"f/klippi.mp4", "", func(r *http.Request) { r.Header.Set("Range", rng) })
	}
	// A range across chunks is exactly those bytes; the daemon is asked
	// for whole chunks.
	d.drain()
	res := ranged("bytes=262000-262300")
	if body := readBody(res); res.StatusCode != 206 || body != string(big[262000:262301]) || res.Header.Get("Content-Range") != "bytes 262000-262300/"+itoa(len(big)) || res.Header.Get("Accept-Ranges") != "bytes" {
		t.Fatalf("range: %d %q %d", res.StatusCode, res.Header.Get("Content-Range"), len(body))
	}
	if got := <-d.seen; got.Header.Get("Range") != "bytes=0-"+itoa(2*frozenChunk-1) {
		t.Fatalf("daemon range %q", got.Header.Get("Range"))
	}
	if res := ranged("bytes=-10"); readBody(res) != string(big[len(big)-10:]) || res.StatusCode != 206 {
		t.Fatalf("suffix range: %d", res.StatusCode)
	}
	if res := ranged("bytes=" + itoa(len(big)) + "-"); res.StatusCode != 416 || res.Header.Get("Content-Range") != "bytes */"+itoa(len(big)) {
		t.Fatalf("unsatisfiable range: %d %q", res.StatusCode, res.Header.Get("Content-Range"))
	}
	// The last chunk changes: a read of the first chunks is still served,
	// a range in the last is refused, and a whole read stops before it.
	changed := bytes.Clone(big)
	changed[len(changed)-1] ^= 1
	d.setFile("/api/v1/file-offers/"+offer+"/files/klippi.mp4", string(changed))
	if res := ranged("bytes=0-99"); readBody(res) != string(big[:100]) {
		t.Fatalf("unchanged chunk: %d", res.StatusCode)
	}
	assertChanged(t, ranged("bytes=-1"), "range in the changed chunk")
	u, _ := url.Parse(l.ContentURL)
	req, _ := http.NewRequest("GET", d.server.URL+u.Path+"d/klippi.mp4", nil)
	req.Host = u.Host
	if res, err := d.server.Client().Do(req); err == nil {
		got, err := io.ReadAll(res.Body)
		res.Body.Close()
		if err == nil || len(got) > 2*frozenChunk || !bytes.Equal(got, big[:len(got)]) {
			t.Fatalf("whole read of a changed file: %d bytes, %v", len(got), err)
		}
	}
}

func TestPublicationsFromBeforeRecordsWaitForRepublishing(t *testing.T) {
	dir := t.TempDir()
	now := time.Now()
	owner := Identity{"github", "42", 1001, "alice", "/run/open-habitat/users/alice/daemon.sock"}
	a := storeAuth(dir, &now)
	a.loadViewLinks()
	// A store written before publications were recorded: public, no record.
	legacy := viewAddress{ID: "a" + strings.Repeat("a", 26), Entry: strings.Repeat("E", 43), Token: strings.Repeat("A", 43), Owner: owner, ViewID: viewTestA, Title: "Kassavirta", Created: now, PublicUntil: now.Add(24 * time.Hour)}
	if err := writeViewAddressFile(filepath.Join(dir, viewLinkStoreName), []viewAddress{legacy}); err != nil {
		t.Fatal(err)
	}
	var logs bytes.Buffer
	b := storeAuth(dir, &now)
	b.log = CallbackLogger(&logs)
	b.loadViewLinks()
	got := b.viewAddresses[legacy.ID]
	if b.viewAddressFault != "" || got.Token != legacy.Token || got.Entry != legacy.Entry || got.public(now) || b.viewAddressReply(got).State != "private" || !strings.Contains(logs.String(), "republish_required") {
		t.Fatalf("legacy publication after the upgrade: %q %+v %s", b.viewAddressFault, got, logs.String())
	}
	b.mu.Lock()
	servable := b.servableLocked(got)
	b.mu.Unlock()
	if servable {
		t.Fatal("a publication without a record is servable")
	}
}

func TestPublicationRecordsOnDisk(t *testing.T) {
	dir := t.TempDir()
	now := time.Now()
	owner := Identity{"github", "42", 1001, "alice", "/run/open-habitat/users/alice/daemon.sock"}
	a := storeAuth(dir, &now)
	a.loadViewLinks()
	v := viewAddress{ID: "a" + strings.Repeat("a", 26), Entry: strings.Repeat("E", 43), Token: strings.Repeat("A", 43), Owner: owner, ViewID: viewTestA, Title: "Kassavirta", Created: now}
	sum := sha256.Sum256([]byte("1"))
	rec := publication.Record{Version: 1, Address: v.ID, Item: v.ViewID, Entry: "index.html", Files: []publication.File{{Path: "index.html", Bytes: 1, Sums: sum[:]}}}
	publish := func(rec publication.Record) string {
		a.mu.Lock()
		defer a.mu.Unlock()
		digest, err := a.publications().SaveLocked(rec)
		if err != nil {
			t.Fatal(err)
		}
		v.PublicUntil, v.Frozen = now.Add(time.Hour), digest
		if err := a.changeViewAddresses(func(next map[string]viewAddress) bool { next[v.ID] = v; return true }); err != nil {
			t.Fatal(err)
		}
		return digest
	}
	first := publish(rec)
	records := filepath.Join(dir, "view-publications")
	path := filepath.Join(records, v.ID+"."+first+".json")
	if info, err := os.Stat(records); err != nil || info.Mode().Perm() != 0700 {
		t.Fatalf("record directory: %v %v", err, info)
	}
	if info, err := os.Stat(path); err != nil || info.Mode().Perm() != 0600 {
		t.Fatalf("record file: %v %v", err, info)
	}
	// A restarted gateway reads the record back through the address.
	b := storeAuth(dir, &now)
	b.loadViewLinks()
	if got, ok := b.frozenRecordOf(b.viewAddresses[v.ID]); !ok || got.Entry != "index.html" {
		t.Fatalf("record after a restart: %v %+v", ok, got)
	}
	// A record that is not the one the address names is not read.
	data, _ := os.ReadFile(path)
	if err := os.WriteFile(path, bytes.Replace(data, []byte(`"bytes":1`), []byte(`"bytes":2`), 1), 0600); err != nil {
		t.Fatal(err)
	}
	c := storeAuth(dir, &now)
	c.loadViewLinks()
	if _, ok := c.frozenRecordOf(c.viewAddresses[v.ID]); ok {
		t.Fatal("a rewritten record was read")
	}
	if err := os.WriteFile(path, data, 0644); err != nil {
		t.Fatal(err)
	}
	if err := os.Chmod(path, 0644); err != nil {
		t.Fatal(err)
	}
	if _, ok := storeAuth(dir, &now).frozenRecordOf(c.viewAddresses[v.ID]); ok {
		t.Fatal("a loosened record was read")
	}
	if err := os.Chmod(path, 0600); err != nil {
		t.Fatal(err)
	}
	// Publishing again replaces the record, and the old one is removed.
	rec.Entry, rec.Files[0].Path = "main.html", "main.html"
	second := publish(rec)
	if second == first {
		t.Fatal("a new publication kept its digest")
	}
	entries, _ := os.ReadDir(records)
	if len(entries) != 1 || entries[0].Name() != v.ID+"."+second+".json" {
		t.Fatalf("records after republishing: %v", entries)
	}
	// A store that fails keeps the records for the operator's repair.
	a.mu.Lock()
	a.viewAddressStoreFailed("invalid_view_address_store")
	a.pruneFrozenLocked()
	a.viewAddressFault = ""
	a.mu.Unlock()
	if entries, _ := os.ReadDir(records); len(entries) != 1 {
		t.Fatalf("a failed store pruned the records: %v", entries)
	}
	a.loadViewLinks()
	// Deleting the address removes its record.
	a.mu.Lock()
	err := a.changeViewAddresses(func(next map[string]viewAddress) bool { delete(next, v.ID); return true })
	a.mu.Unlock()
	if entries, _ := os.ReadDir(records); err != nil || len(entries) != 0 {
		t.Fatalf("records after deletion: %v %v", err, entries)
	}
}

func TestFailedPublicationSave(t *testing.T) {
	d := newLinkDesk(t)
	dir := t.TempDir()
	d.a.sessionFile = filepath.Join(dir, "sessions.json")
	if err := os.WriteFile(d.a.sessionFile, nil, 0600); err != nil {
		t.Fatal(err)
	}
	s := d.a.sessions["browser"]
	reserve := httptest.NewRecorder()
	d.a.ensureViewAddress(reserve, httptest.NewRequest(http.MethodPost, viewAddressesPath, nil), s, viewTestA, "")
	if reserve.Code != 200 {
		t.Fatalf("reserve: %d %s", reserve.Code, reserve.Body)
	}
	reserved, ok := d.a.ownedAddressLocked(s, viewTestA)
	if !ok {
		t.Fatal("reservation missing")
	}
	if err := os.WriteFile(filepath.Join(dir, "view-publications"), nil, 0600); err != nil {
		t.Fatal(err)
	}
	publish := httptest.NewRecorder()
	d.a.publishViewAddress(publish, httptest.NewRequest(http.MethodPost, viewAddressPublishPath, nil), s, reserved.ID, 7)
	if publish.Code != 503 || !strings.Contains(publish.Body.String(), "view_addresses_unavailable") {
		t.Fatalf("publish: %d %s", publish.Code, publish.Body)
	}
	address := d.a.viewAddresses[reserved.ID]
	if address.Frozen != "" || !address.PublicUntil.IsZero() {
		t.Fatal("an unwritable record changed the private address")
	}
}

func TestPublishAfterRevocation(t *testing.T) {
	d := newLinkDesk(t)
	reserved := d.ensure(viewTestA)
	d.a.mu.Lock()
	s := d.a.sessions["browser"]
	d.a.mu.Unlock()
	reading, release := make(chan struct{}), make(chan struct{})
	dial := d.a.snapshotDial
	d.a.snapshotDial = func(ctx context.Context, socket string) (net.Conn, error) {
		select {
		case <-reading:
		default:
			close(reading)
			select {
			case <-release:
			case <-ctx.Done():
				return nil, ctx.Err()
			}
		}
		return dial(ctx, socket)
	}
	ctx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()
	done := make(chan int, 1)
	go func() {
		reply := httptest.NewRecorder()
		d.a.publishViewAddress(reply, httptest.NewRequestWithContext(ctx, http.MethodPost, viewAddressPublishPath, nil), s, reserved.AddressID, 7)
		done <- reply.Code
	}()
	select {
	case <-reading:
	case <-ctx.Done():
		t.Fatal("capture never reached the daemon")
	}
	d.a.mu.Lock()
	_, err := d.a.revokeSessionsLocked(ctx, s.identity.Subject)
	d.a.mu.Unlock()
	close(release)
	if err != nil {
		t.Fatal(err)
	}
	select {
	case status := <-done:
		if status != 401 {
			t.Fatalf("publish after revocation: %d", status)
		}
	case <-ctx.Done():
		t.Fatal("publish did not finish after revocation")
	}
	d.a.mu.Lock()
	_, exists := d.a.viewAddresses[reserved.AddressID]
	d.a.mu.Unlock()
	if exists {
		t.Fatal("publish restored a revoked address")
	}
}

func TestOwnersViewWithALongFileListOpens(t *testing.T) {
	d := newViewDesk(t)
	// The export's summary lists every file; well past 64 KiB here.
	for i := 0; i < 400; i++ {
		d.setFile("/view-export/"+viewTestA+"/site/"+strings.Repeat("n", 180)+itoa(i)+".js", "x")
	}
	cookie := d.openView(viewTestA)
	if res := d.do("GET", d.host(viewTestA), "/", "", withCookie(cookie)); res.StatusCode != 302 || res.Header.Get("Location") != "/site/index.html" {
		t.Fatalf("owner's root: %d %q", res.StatusCode, res.Header.Get("Location"))
	}
}

func TestPublishingRefusesAnOversizedListingBeforeReading(t *testing.T) {
	d := newOfferLinkDesk(t)
	const offer = "fdddddddddddddddddddddddddd"
	d.setFile("/api/v1/file-offers/"+offer, `{"schema_version":1,"offer":{"offer_id":"`+offer+`","title":"Iso","files":2,"bytes":2147483648,"created_at":"2026-11-08T10:00:00Z","conversation_id":"pi:00000000-0000-4000-8000-000000000001"},"items":[{"path":"a.bin","bytes":1073741824,"kind":"binary"},{"path":"b.bin","bytes":1073741824,"kind":"binary"}]}`)
	a := d.ensureOffer(offer)
	d.drain()
	d.addressCall(viewAddressPublishPath, `{"address_id":"`+a.AddressID+`","days":1}`, 503)
	for {
		select {
		case r := <-d.seen:
			if strings.Contains(r.URL.Path, "/files/") {
				t.Fatalf("an oversized offer's file was read: %s", r.URL.Path)
			}
			continue
		default:
		}
		break
	}
}
