//go:build linux

package secrets

import (
	"bytes"
	"context"
	"crypto/sha256"
	"crypto/tls"
	"crypto/x509"
	"encoding/binary"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net"
	"net/http"
	"net/http/httptest"
	"net/netip"
	"slices"
	"strings"
	"sync"
	"sync/atomic"
	"testing"
	"time"
)

const (
	msItem    = "01SYNTHETICITEM"
	msMail    = "AAkSynthetic_mail-1="
	msAttach  = "AAkSynthetic_attachment-1="
	msStorage = "https://contoso.sharepoint.com/_layouts/15/download.aspx?tempauth=synthetic-capability"
	msMark    = `"singleValueExtendedProperties":[{"id":"` + microsoftDraftMark + `","value":"1"}]`
)

var mailScopes = []string{"Files.Read.All", "Mail.ReadWrite", "Sites.Read.All", "User.Read"}

// contentWorld answers Graph from one table and records every request.
type contentWorld struct {
	*msWorld
	id string

	cm       sync.Mutex
	answers  map[string]func(http.ResponseWriter, *http.Request) // "METHOD path"
	requests []string
	bodies   []string
	storage  atomic.Int32
}

func (c *contentWorld) on(route string, status int, body string) {
	c.cm.Lock()
	defer c.cm.Unlock()
	c.answers[route] = func(w http.ResponseWriter, _ *http.Request) {
		w.WriteHeader(status)
		_, _ = io.WriteString(w, body)
	}
}

func (c *contentWorld) seen() []string {
	c.cm.Lock()
	defer c.cm.Unlock()
	return slices.Clone(c.requests)
}

func newContentWorld(t *testing.T, storage http.HandlerFunc, switches ...string) *contentWorld {
	return newContentWorldWithScopes(t, storage, mailScopes, switches...)
}

func newContentWorldWithScopes(t *testing.T, storage http.HandlerFunc, scopes []string, switches ...string) *contentWorld {
	w := newMSWorld(t)
	w.scopes = scopes
	c := &contentWorld{msWorld: w, answers: map[string]func(http.ResponseWriter, *http.Request){}}
	c.id = w.connect(switches...)
	w.h.graph.transport = c.serve(func(rw http.ResponseWriter, r *http.Request) {
		body, _ := io.ReadAll(r.Body)
		c.cm.Lock()
		c.requests = append(c.requests, r.Method+" "+r.URL.Path)
		c.bodies = append(c.bodies, string(body))
		answer := c.answers[r.Method+" "+r.URL.Path]
		c.cm.Unlock()
		if answer == nil {
			t.Errorf("unexpected Graph request %s %s", r.Method, r.URL)
			rw.WriteHeader(404)
			return
		}
		answer(rw, r)
	}, "graph.microsoft.com:443", nil)
	w.h.graph.storage = c.serve(storage, "contoso.sharepoint.com:443", &c.storage)
	c.on("GET /v1.0/drives/"+syntheticDrive+"/items/"+msItem, 200, `{"name":"Plan.docx","size":5,"file":{}}`)
	c.answers["GET /v1.0/drives/"+syntheticDrive+"/items/"+msItem+"/content"] = func(rw http.ResponseWriter, _ *http.Request) {
		rw.Header().Set("Location", msStorage)
		rw.WriteHeader(302)
	}
	return c
}

func (c *contentWorld) serve(h http.HandlerFunc, want string, dials *atomic.Int32) *http.Transport {
	srv := httptest.NewTLSServer(h)
	c.t.Cleanup(srv.Close)
	roots := x509.NewCertPool()
	roots.AddCert(srv.Certificate())
	tr := newMicrosoftStorage()
	c.t.Cleanup(tr.CloseIdleConnections)
	tr.TLSClientConfig = &tls.Config{RootCAs: roots, ServerName: "127.0.0.1"}
	tr.DialContext = func(ctx context.Context, network, addr string) (net.Conn, error) {
		if dials != nil {
			dials.Add(1)
		}
		if addr != want {
			c.t.Errorf("dialled %s", addr)
			return nil, errors.New("unexpected target")
		}
		return (&net.Dialer{}).DialContext(ctx, network, srv.Listener.Addr().String())
	}
	return tr
}

func (c *contentWorld) ask(r microsoftUseRequest) (microsoftUseReply, error) {
	r.Connection = c.id
	return c.use(c.h, c.t.Context(), r)
}

// fileRef finds the file by search, as an agent does.
func (c *contentWorld) fileRef() string {
	c.t.Helper()
	c.on("POST /v1.0/search/query", 200, `{"value":[{"hitsContainers":[{"hits":[{"resource":{"@odata.type":"#microsoft.graph.driveItem","id":"`+msItem+`","name":"Plan.docx","size":5,"parentReference":{"driveId":"`+syntheticDrive+`"}}}]}]}]}`)
	found, err := c.ask(microsoftUseRequest{Operation: "search_files", Search: "plan"})
	if err != nil || len(*found.Files) != 1 {
		c.t.Fatalf("search: %+v %v", found, err)
	}
	return (*found.Files)[0].Reference
}

func (c *contentWorld) messageRef() string {
	c.t.Helper()
	c.on("GET /v1.0/me/mailFolders/inbox/messages", 200, `{"value":[{"id":"`+msMail+`","subject":"Hello"}]}`)
	rows, err := c.ask(microsoftUseRequest{Operation: "recent_mail"})
	if err != nil || len(*rows.Messages) != 1 {
		c.t.Fatalf("mail: %+v %v", rows, err)
	}
	return (*rows.Messages)[0].Reference
}

// served runs the use route on a real server, so that a cut connection is one.
func (c *contentWorld) served() *httptest.Server {
	srv := httptest.NewServer(c.h.useHandler())
	c.t.Cleanup(srv.Close)
	return srv
}

func fetch(srv *httptest.Server, id, operation, ref string) (*http.Response, error) {
	return http.Post(srv.URL+microsoftUsePath, "application/json", strings.NewReader(fmt.Sprintf(`{"operation":%q,"connection":%q,"reference":%q}`, operation, id, ref)))
}

// unframe is what a careful reader accepts: whole frames and a true receipt.
func unframe(b []byte) ([]byte, bool) {
	var out []byte
	for len(b) >= 4 {
		n := int(binary.BigEndian.Uint32(b))
		b = b[4:]
		if n == 0 {
			sum := sha256.Sum256(out)
			return out, len(b) == MicrosoftReceiptSize && bytes.Equal(b[:32], sum[:]) && binary.BigEndian.Uint64(b[32:]) == uint64(len(out))
		}
		if len(b) < n {
			break
		}
		out, b = append(out, b[:n]...), b[n:]
	}
	return out, false
}

func TestMicrosoftFileIsFetchedWithoutHandingOutItsAddress(t *testing.T) {
	content := bytes.Repeat([]byte("synthetic file "), 20_000) // several frames
	c := newContentWorld(t, func(w http.ResponseWriter, r *http.Request) {
		if r.Header.Get("Authorization") != "" || r.Header.Get("Referer") != "" || r.Method != "GET" || r.URL.Query().Get("tempauth") == "" {
			t.Errorf("storage was sent %s %v", r.URL, r.Header)
		}
		_, _ = w.Write(content)
	}, MicrosoftFilesRead, MicrosoftFilesContent)
	res, err := fetch(c.served(), c.id, "fetch_file", c.fileRef())
	if err != nil {
		t.Fatal(err)
	}
	b, err := io.ReadAll(res.Body)
	got, ok := unframe(b)
	if err != nil || res.StatusCode != 200 || !ok || !bytes.Equal(got, content) {
		t.Fatalf("fetched %d bytes, whole %v: %v", len(got), ok, err)
	}
	head := fmt.Sprint(res.Header)
	for _, secret := range []string{"tempauth", "sharepoint", syntheticDrive, msItem, "synthetic-access"} {
		if strings.Contains(head, secret) || strings.Contains(string(b), secret) {
			t.Errorf("%s reached the agent", secret)
		}
	}
}

func TestMicrosoftFileTransfersAreRefused(t *testing.T) {
	route := "/v1.0/drives/" + syntheticDrive + "/items/" + msItem
	redirect := func(to string) func(*contentWorld) {
		return func(c *contentWorld) {
			c.answers["GET "+route+"/content"] = func(w http.ResponseWriter, _ *http.Request) {
				w.Header().Set("Location", to)
				w.WriteHeader(302)
			}
		}
	}
	for name, tc := range map[string]struct {
		set     func(*contentWorld)
		storage http.HandlerFunc
		want    error
		dialled int32
	}{
		"another host":          {redirect("https://files.example.test/x?tempauth=1"), nil, errMicrosoftUnavailable, 0},
		"a lookalike":           {redirect("https://contoso.sharepoint.com.example.test/x"), nil, errMicrosoftUnavailable, 0},
		"no tenant label":       {redirect("https://sharepoint.com/x"), nil, errMicrosoftUnavailable, 0},
		"plain HTTP":            {redirect("http://contoso.sharepoint.com/x"), nil, errMicrosoftUnavailable, 0},
		"another port":          {redirect("https://contoso.sharepoint.com:8443/x"), nil, errMicrosoftUnavailable, 0},
		"credentials in it":     {redirect("https://u:p@contoso.sharepoint.com/x"), nil, errMicrosoftUnavailable, 0},
		"no address":            {redirect(""), nil, errMicrosoftUnavailable, 0},
		"an answer, not a move": {func(c *contentWorld) { c.on("GET "+route+"/content", 200, "bytes") }, nil, errMicrosoftUnavailable, 0},
		"a second redirect": {nil, func(w http.ResponseWriter, r *http.Request) {
			http.Redirect(w, r, "https://contoso.sharepoint.com/again", 302)
		},
			errMicrosoftUnavailable, 1},
		"too large by its own word": {func(c *contentWorld) { c.on("GET "+route, 200, `{"size":52428801,"file":{}}`) }, nil, errMicrosoftTooLarge, 0},
		"a folder":                  {func(c *contentWorld) { c.on("GET "+route, 200, `{"size":1,"folder":{}}`) }, nil, errMicrosoftNotAFile, 0},
		"a shortcut elsewhere":      {func(c *contentWorld) { c.on("GET "+route, 200, `{"size":1,"file":{},"remoteItem":{"id":"x"}}`) }, nil, errMicrosoftNotAFile, 0},
	} {
		t.Run(name, func(t *testing.T) {
			c := newContentWorld(t, tc.storage, MicrosoftFilesRead, MicrosoftFilesContent)
			ref := c.fileRef()
			if tc.set != nil {
				tc.set(c)
			}
			res, err := fetch(c.served(), c.id, "fetch_file", ref)
			if err != nil {
				t.Fatal(err)
			}
			b, _ := io.ReadAll(res.Body)
			if res.StatusCode != microsoftUseStatus(tc.want) || !strings.Contains(string(b), tc.want.Error()) || c.storage.Load() != tc.dialled {
				t.Fatalf("%d %s, %d dials", res.StatusCode, b, c.storage.Load())
			}
			if strings.Contains(string(b), "https://") || strings.Contains(string(b), "http://") {
				t.Fatalf("an address in the refusal: %s", b)
			}
		})
	}
}

func TestMicrosoftStorageIsPublicOnly(t *testing.T) {
	for address, public := range map[string]bool{"13.107.136.8": true, "2620:1ec:8f8::8": true, "127.0.0.1": false, "10.1.2.3": false, "169.254.169.254": false, "100.64.0.1": false,
		"192.168.1.1": false, "0.0.0.0": false, "::1": false, "fe80::1": false, "fd00::1": false, "::ffff:127.0.0.1": false, "64:ff9b::7f00:1": false, "224.0.0.1": false, "198.18.0.1": false} {
		if publicMicrosoftAddress(netip.MustParseAddr(address)) != public {
			t.Errorf("%s: public should be %v", address, public)
		}
	}
	srv := httptest.NewTLSServer(http.NotFoundHandler())
	defer srv.Close()
	if c, err := newMicrosoftStorage().DialContext(t.Context(), "tcp", srv.Listener.Addr().String()); err == nil {
		c.Close()
		t.Fatal("storage transport connected inward")
	}
}

func TestMicrosoftTransferIsCutWhereItStands(t *testing.T) {
	for name, cut := range map[string]func(*contentWorld, *http.Response){
		"the person turns it off": func(c *contentWorld, _ *http.Response) {
			began := time.Now()
			c.allow(MicrosoftFilesRead)
			if took := time.Since(began); took > 5*time.Second {
				t.Errorf("the change waited %v for the transfer", took)
			}
		},
		"the person disconnects": func(c *contentWorld, _ *http.Response) {
			if err := c.h.disconnect(c.id); err != nil {
				t.Error(err)
			}
		},
		"the agent goes away": func(_ *contentWorld, r *http.Response) { r.Body.Close() },
	} {
		t.Run(name, func(t *testing.T) {
			gone := make(chan struct{})
			c := newContentWorld(t, func(w http.ResponseWriter, r *http.Request) {
				defer close(gone)
				chunk := bytes.Repeat([]byte("x"), 128<<10)
				for r.Context().Err() == nil {
					if _, err := w.Write(chunk); err != nil {
						return
					}
					w.(http.Flusher).Flush()
					time.Sleep(20 * time.Millisecond)
				}
			}, MicrosoftFilesRead, MicrosoftFilesContent)
			res, err := fetch(c.served(), c.id, "fetch_file", c.fileRef())
			if err != nil || res.StatusCode != 200 {
				t.Fatal(res, err)
			}
			head := make([]byte, 4+64<<10)
			if _, err := io.ReadFull(res.Body, head); err != nil {
				t.Fatal(err)
			}
			cut(c, res)
			select {
			case <-gone:
			case <-time.After(10 * time.Second):
				t.Fatal("the download from Microsoft went on")
			}
			rest, _ := io.ReadAll(res.Body)
			if _, whole := unframe(append(head, rest...)); whole {
				t.Fatal("a cut file came with a receipt")
			}
		})
	}
}

// blockedAtReceipt is an agent's connection that stalls on the last frame.
type blockedAtReceipt struct {
	*httptest.ResponseRecorder
	last    chan struct{}
	expired chan struct{}
	once    sync.Once
}

func (b *blockedAtReceipt) SetReadDeadline(time.Time) error { return nil }
func (b *blockedAtReceipt) SetWriteDeadline(at time.Time) error {
	if !at.After(time.Now()) {
		b.once.Do(func() { close(b.expired) })
	}
	return nil
}
func (b *blockedAtReceipt) Write(p []byte) (int, error) {
	if len(p) == MicrosoftReceiptSize {
		close(b.last)
		<-b.expired
		return 0, errors.New("deadline")
	}
	return b.ResponseRecorder.Write(p)
}

func TestMicrosoftChangeCutsEvenTheReceipt(t *testing.T) {
	c := newContentWorld(t, func(w http.ResponseWriter, _ *http.Request) { _, _ = io.WriteString(w, "whole") }, MicrosoftFilesRead, MicrosoftFilesContent)
	ref := c.fileRef()
	out := &blockedAtReceipt{ResponseRecorder: httptest.NewRecorder(), last: make(chan struct{}), expired: make(chan struct{})}
	aborted := make(chan any, 1)
	go func() {
		defer func() { aborted <- recover() }()
		body := fmt.Sprintf(`{"operation":"fetch_file","connection":%q,"reference":%q}`, c.id, ref)
		c.h.useHandler().ServeHTTP(out, httptest.NewRequest("POST", microsoftUsePath, strings.NewReader(body)))
	}()
	<-out.last
	began := time.Now()
	c.allow(MicrosoftFilesRead)
	if took := time.Since(began); took > 5*time.Second {
		t.Fatalf("the change waited %v for the receipt", took)
	}
	if got := <-aborted; got != http.ErrAbortHandler {
		t.Fatalf("the connection was not cut: %v", got)
	}
}

// A reader that takes nothing must not hold a change up.
func TestMicrosoftStalledReaderDoesNotHoldAChange(t *testing.T) {
	c := newContentWorld(t, func(w http.ResponseWriter, _ *http.Request) {
		_, _ = w.Write(bytes.Repeat([]byte("x"), maxMicrosoftFile))
	}, MicrosoftFilesRead, MicrosoftFilesContent)
	res, err := fetch(c.served(), c.id, "fetch_file", c.fileRef())
	if err != nil {
		t.Fatal(err)
	}
	defer res.Body.Close()
	time.Sleep(300 * time.Millisecond) // the socket's buffers are full now
	began := time.Now()
	c.allow(MicrosoftFilesRead)
	if took := time.Since(began); took > 5*time.Second {
		t.Fatalf("the change waited %v", took)
	}
}

func TestMicrosoftTransferIsBoundedAndNeedsItsEnd(t *testing.T) {
	for name, storage := range map[string]http.HandlerFunc{
		"more than allowed": func(w http.ResponseWriter, _ *http.Request) {
			w.(http.Flusher).Flush() // no length said
			_, _ = io.CopyN(w, zeros{}, maxMicrosoftFile+1)
		},
		"less than promised": func(w http.ResponseWriter, _ *http.Request) {
			w.Header().Set("Content-Length", "1000000")
			_, _ = w.Write(bytes.Repeat([]byte("x"), 200<<10))
			panic(http.ErrAbortHandler)
		},
	} {
		t.Run(name, func(t *testing.T) {
			c := newContentWorld(t, storage, MicrosoftFilesRead, MicrosoftFilesContent)
			res, err := fetch(c.served(), c.id, "fetch_file", c.fileRef())
			if err != nil {
				t.Fatal(err)
			}
			b, err := io.ReadAll(res.Body)
			if _, whole := unframe(b); whole || err == nil {
				t.Fatalf("taken for a whole file: %v", err)
			}
		})
	}
}

type zeros struct{}

func (zeros) Read(p []byte) (int, error) { clear(p); return len(p), nil }

func TestMicrosoftSearchPassesOnFilesAndNothingElse(t *testing.T) {
	c := newContentWorld(t, nil, MicrosoftFilesRead, MicrosoftFilesContent) // mail stays blocked
	c.on("POST /v1.0/search/query", 200, `{"value":[{"hitsContainers":[{"moreResultsAvailable":true,"hits":[
		{"summary":"secret <c0>excerpt</c0>","resource":{"@odata.type":"#microsoft.graph.driveItem","id":"`+msItem+`","name":"Plan.docx","size":7,"lastModifiedDateTime":"2026-12-01T10:00:00Z","webUrl":"https://contoso.sharepoint.com/x","@microsoft.graph.downloadUrl":"https://store.invalid/capability","parentReference":{"driveId":"`+syntheticDrive+`","siteId":"site"}}},
		{"summary":"private mail","resource":{"@odata.type":"#microsoft.graph.message","id":"`+msMail+`","name":"Salary","subject":"Salary","parentReference":{"driveId":"`+syntheticDrive+`"}}},
		{"resource":{"@odata.type":"#microsoft.graph.chatMessage","id":"1","name":"Chat","parentReference":{"driveId":"`+syntheticDrive+`"}}},
		{"resource":{"id":"`+msItem+`","name":"Untyped","parentReference":{"driveId":"`+syntheticDrive+`"}}},
		{"resource":{"@odata.type":"#microsoft.graph.driveItem","id":"`+msItem+`","name":"Folder","folder":{},"parentReference":{"driveId":"`+syntheticDrive+`"}}}
	]}]}]}`)
	found, err := c.ask(microsoftUseRequest{Operation: "search_files", Search: "salary"})
	if err != nil {
		t.Fatal(err)
	}
	(*found.Files)[0].Reference = "ref"
	b, _ := json.Marshal(found)
	if string(b) != `{"files":[{"name":"Plan.docx","size":7,"modified":"2026-12-01T10:00:00Z","reference":"ref"}],"more":true,"omitted":true}` {
		t.Fatalf("passed on: %s", b)
	}
	if want := `{"requests":[{"entityTypes":["driveItem"],"from":0,"query":{"queryString":"salary"},"size":25}]}`; c.bodies[len(c.bodies)-1] != want {
		t.Fatalf("asked for %s", c.bodies[len(c.bodies)-1])
	}
}

func TestMicrosoftMailIsReadAsText(t *testing.T) {
	c := newContentWorld(t, nil, MicrosoftMailRead)
	ref := c.messageRef()
	route := "GET /v1.0/me/messages/" + msMail
	c.on(route, 200, `{"subject":"Hi\r\nBcc: x","from":{"emailAddress":{"name":"Aino‮","address":"aino@example.test"}},"toRecipients":[{"emailAddress":{"address":"b@example.test"}}],
		"body":{"contentType":"text","content":"Line\u0000 one\r\nTwo"},"changeKey":"k1","webLink":"https://outlook.invalid/x","internetMessageHeaders":[{"name":"X","value":"private"}]}`)
	got, err := c.ask(microsoftUseRequest{Operation: "read_mail", Reference: ref})
	if err != nil || got.Message.Text != "Line one\nTwo" || got.Message.Subject != "Hi  Bcc: x" || got.Message.From.Name != "Aino" || got.Message.To[0].Address != "b@example.test" {
		t.Fatalf("read: %+v %v", got.Message, err)
	}
	if b, _ := json.Marshal(got); strings.Contains(string(b), "outlook.invalid") || strings.Contains(string(b), "private") || strings.Contains(string(b), msMail) || strings.Contains(string(b), "k1") {
		t.Fatalf("passed on: %s", b)
	}
	c.on(route, 200, `{"body":{"contentType":"html","content":"<img src=https://tracker.invalid>"}}`)
	if got, err := c.ask(microsoftUseRequest{Operation: "read_mail", Reference: ref}); err != nil || got.Message.Text != "" || !got.Message.Truncated {
		t.Fatalf("HTML was passed on: %+v %v", got.Message, err)
	}
	c.on(route, 200, `{"body":{"contentType":"text","content":"`+strings.Repeat("ä", maxMicrosoftMailText)+`"}}`)
	if got, err := c.ask(microsoftUseRequest{Operation: "read_mail", Reference: ref}); err != nil || len(got.Message.Text) != maxMicrosoftMailText || !got.Message.Truncated || strings.Contains(got.Message.Text, "�") {
		t.Fatalf("a long text: %d bytes, %v", len(got.Message.Text), err)
	}
	// A guest without a mailbox is told so, and only that.
	c.on(route, 404, `{"error":{"code":"MailboxNotEnabledForRESTAPI","message":"private text"}}`)
	if _, err := c.ask(microsoftUseRequest{Operation: "read_mail", Reference: ref}); !errors.Is(err, errMicrosoftNoMailbox) {
		t.Fatal(err)
	}
	c.on(route, 404, `{"error":{"code":"ErrorItemNotFound","message":"private text"}}`)
	if _, err := c.ask(microsoftUseRequest{Operation: "read_mail", Reference: ref}); !errors.Is(err, errMicrosoftUnavailable) {
		t.Fatal(err)
	}
	for _, search := range []string{`a" OR "b`, `a\`} {
		if _, err := c.ask(microsoftUseRequest{Operation: "search_mail", Search: search}); !errors.Is(err, ErrRefused) {
			t.Fatalf("search %q: %v", search, err)
		}
	}
}

func TestMicrosoftAttachmentsOpenOnlyWhatIsMail(t *testing.T) {
	c := newContentWorld(t, nil, MicrosoftMailRead) // files stay blocked
	ref := c.messageRef()
	c.on("GET /v1.0/me/messages/"+msMail+"/attachments", 200, `{"value":[
		{"@odata.type":"#microsoft.graph.fileAttachment","id":"`+msAttach+`","name":"offer.pdf","size":3,"contentBytes":"c2VjcmV0"},
		{"@odata.type":"#microsoft.graph.referenceAttachment","id":"`+msAttach+`","name":"Cloud plan","sourceUrl":"https://contoso.sharepoint.com/secret"},
		{"@odata.type":"#microsoft.graph.itemAttachment","id":"`+msAttach+`","name":"Meeting","item":{"subject":"private event"}}]}`)
	c.on("GET /v1.0/me/messages/"+msMail+"/attachments/"+msAttach+"/$value", 200, "pdf")
	got, err := c.ask(microsoftUseRequest{Operation: "list_attachments", Reference: ref})
	if err != nil || len(*got.Attachments) != 3 {
		t.Fatal(got, err)
	}
	b, _ := json.Marshal(got)
	for _, secret := range []string{"sharepoint", "c2VjcmV0", "private event", msAttach} {
		if strings.Contains(string(b), secret) {
			t.Errorf("%s passed on", secret)
		}
	}
	rows := *got.Attachments
	if rows[0].Kind != "file" || rows[0].Reference == "" || rows[1].Kind != "cloud" || rows[1].Reference != "" || rows[2].Kind != "item" || rows[2].Reference != "" {
		t.Fatalf("attachments: %+v", rows)
	}
	srv := c.served()
	res, err := fetch(srv, c.id, "fetch_attachment", rows[0].Reference)
	if err != nil {
		t.Fatal(err)
	}
	b, _ = io.ReadAll(res.Body)
	if file, ok := unframe(b); !ok || string(file) != "pdf" || c.storage.Load() != 0 {
		t.Fatalf("attachment: %q %v", file, ok)
	}
	// An attachment is not a file of the files service, nor the reverse.
	before := len(c.seen())
	res, _ = fetch(srv, c.id, "fetch_file", rows[0].Reference)
	if b, _ := io.ReadAll(res.Body); res.StatusCode != 403 || !strings.Contains(string(b), "not_allowed") || len(c.seen()) != before {
		t.Fatalf("an attachment opened as a file: %d %s", res.StatusCode, b)
	}
}

// The look at a draft is spent before a connection that took long is used.
func TestMicrosoftStaleLookChangesNothing(t *testing.T) {
	c := newContentWorld(t, nil, MicrosoftMailRead, MicrosoftMailDrafts)
	c.on("GET /v1.0/me/messages/"+msMail, 200, `{"isDraft":true,"changeKey":"k1",`+msMark+`}`)
	dial, dials := c.h.graph.transport.DialContext, 0
	c.h.graph.transport.DialContext = func(ctx context.Context, network, addr string) (net.Conn, error) {
		if dials++; dials == 2 {
			time.Sleep(microsoftDraftFresh + 200*time.Millisecond)
		}
		return dial(ctx, network, addr)
	}
	conn := c.h.connection(c.id)
	target := microsoftTarget{kind: microsoftMessage, id: msMail, version: "k1"}
	_, err := c.h.graph.editDraft(t.Context(), microsoftAuthority{pin: conn.rec.identity(), effectiveTenant: msTenant, client: msClient, allowed: conn.rec.Allowed}, conn.token, target, MicrosoftDraft{Text: text("x")})
	if !errors.Is(err, errMicrosoftGraph) || slices.Contains(c.seen(), "PATCH /v1.0/me/messages/"+msMail) {
		t.Fatalf("a late change went out: %v %v", err, c.seen())
	}
}

func TestMicrosoftAttachmentNameIsNotAPath(t *testing.T) {
	for in, want := range map[string]string{"offer.pdf": "offer.pdf", "/etc/passwd": "_etc_passwd", `..\..\x`: ".._.._x", "..": "attachment", "": "attachment", "a\nb": "a b"} {
		if got := microsoftFileName(in); got != want {
			t.Errorf("%q became %q", in, got)
		}
	}
}

func text(s string) *string { return &s }

func TestMicrosoftDraftsAreTheAgentsOwnAndNeverSent(t *testing.T) {
	c := newContentWorld(t, nil, MicrosoftMailRead, MicrosoftMailDrafts)
	c.on("POST /v1.0/me/messages", 201, `{"id":"`+msMail+`","isDraft":true,"changeKey":"k1"}`)
	to := []string{"b@example.test"}
	made, err := c.ask(microsoftUseRequest{Operation: "create_draft", Draft: &MicrosoftDraft{Subject: text("Offer"), Text: text("Hello"), To: &to}})
	if err != nil || made.Draft == "" {
		t.Fatal(made, err)
	}
	if want := `{"body":{"content":"Hello","contentType":"text"},"singleValueExtendedProperties":[{"id":"` + microsoftDraftMark + `","value":"1"}],"subject":"Offer","toRecipients":[{"emailAddress":{"address":"b@example.test"}}]}`; c.bodies[len(c.bodies)-1] != want {
		t.Fatalf("sent %s", c.bodies[len(c.bodies)-1])
	}
	facts, patch := "GET /v1.0/me/messages/"+msMail, "PATCH /v1.0/me/messages/"+msMail
	c.on(patch, 200, `{"id":"`+msMail+`","isDraft":true,"changeKey":"k2"}`)
	edit := func(ref string) (microsoftUseReply, error) {
		return c.ask(microsoftUseRequest{Operation: "edit_draft", Reference: ref, Draft: &MicrosoftDraft{Text: text("Better")}})
	}
	for name, tc := range map[string]struct {
		now  string
		want error
	}{
		"already sent":            {`{"isDraft":false,"changeKey":"k1",` + msMark + `}`, errMicrosoftNotOurs},
		"the person's own":        {`{"isDraft":true,"changeKey":"k1"}`, errMicrosoftNotOurs},
		"changed by the person":   {`{"isDraft":true,"changeKey":"k9",` + msMark + `}`, errMicrosoftChanged},
		"another program's label": {`{"isDraft":true,"changeKey":"k1","singleValueExtendedProperties":[{"id":"String {0} Name X","value":"1"}]}`, errMicrosoftNotOurs},
	} {
		c.on(facts, 200, tc.now)
		if _, err := edit(made.Draft); !errors.Is(err, tc.want) {
			t.Errorf("%s: %v", name, err)
		}
		if slices.Contains(c.seen(), patch) {
			t.Fatalf("%s: the draft was changed", name)
		}
	}
	c.on(facts, 200, `{"isDraft":true,"changeKey":"k1",`+msMark+`}`)
	next, err := edit(made.Draft)
	if err != nil || next.Draft == "" || c.bodies[len(c.bodies)-1] != `{"body":{"content":"Better","contentType":"text"}}` {
		t.Fatal(next, err, c.bodies[len(c.bodies)-1])
	}
	// The old reference is of the version before.
	c.on(facts, 200, `{"isDraft":true,"changeKey":"k2",`+msMark+`}`)
	if _, err := edit(made.Draft); !errors.Is(err, errMicrosoftChanged) {
		t.Fatal(err)
	}
	// Two calls that saw the same draft: one changes it.
	key := atomic.Int32{}
	key.Store(2)
	c.answers[facts] = func(w http.ResponseWriter, _ *http.Request) {
		at := key.Load()
		time.Sleep(20 * time.Millisecond)
		fmt.Fprintf(w, `{"isDraft":true,"changeKey":"k%d",%s}`, at, msMark)
	}
	c.answers[patch] = func(w http.ResponseWriter, _ *http.Request) {
		fmt.Fprintf(w, `{"isDraft":true,"changeKey":"k%d"}`, key.Add(1))
	}
	results := make(chan error, 2)
	for range 2 {
		go func() { _, err := edit(next.Draft); results <- err }()
	}
	if a, b := <-results, <-results; (a == nil) == (b == nil) || !errors.Is(errors.Join(a, b), errMicrosoftChanged) {
		t.Fatalf("two edits of one version: %v, %v", a, b)
	}
	// A change whose answer was lost may still arrive, so nothing else goes
	// out from the version it was made from, however it was seen.
	c.on("GET /v1.0/me/messages/"+msMail, 200, `{"isDraft":true,"changeKey":"k3","body":{"contentType":"text","content":""},`+msMark+`}`)
	read, err := c.ask(microsoftUseRequest{Operation: "read_mail", Reference: c.messageRef()})
	if err != nil {
		t.Fatal(err)
	}
	c.answers[patch] = func(http.ResponseWriter, *http.Request) { panic(http.ErrAbortHandler) }
	if _, err := edit(read.Message.Reference); !errors.Is(err, errMicrosoftOutcome) {
		t.Fatal(err)
	}
	read, _ = c.ask(microsoftUseRequest{Operation: "read_mail", Reference: c.messageRef()})
	sent := len(c.seen())
	if _, err := edit(read.Message.Reference); !errors.Is(err, errMicrosoftChanged) || len(c.seen()) != sent {
		t.Fatalf("a second change beside an unsettled one: %v", err)
	}
	for name, d := range map[string]MicrosoftDraft{
		"nothing":        {},
		"a header":       {Subject: text("x\r\nBcc: y@example.test")},
		"a display name": {To: &[]string{"B <b@example.test>"}},
		"two in one":     {To: &[]string{"a@example.test, b@example.test"}},
	} {
		before := len(c.seen())
		if _, err := c.ask(microsoftUseRequest{Operation: "create_draft", Draft: &d}); !errors.Is(err, ErrRefused) || len(c.seen()) != before {
			t.Errorf("%s: %v", name, err)
		}
	}
	for _, r := range c.seen() {
		for _, act := range []string{"send", "reply", "forward", "move", "copy", "DELETE"} {
			if strings.Contains(r, act) {
				t.Errorf("a request that %ss: %s", act, r)
			}
		}
	}
}

// Nothing the companion can send may reach anyone or remove anything.
func TestMicrosoftHasNoOperationThatSends(t *testing.T) {
	writes := 0
	for _, op := range []*microsoftOperation{microsoftReadMe, microsoftFindSites, microsoftListLibraries, microsoftListLibrary, microsoftSearchFiles, microsoftFileFacts, microsoftFileContent,
		microsoftRecentMail, microsoftSearchMail, microsoftReadMail, microsoftListAttachments, microsoftAttachmentContent, microsoftCreateDraft, microsoftDraftFacts, microsoftEditDraft} {
		if op.writes() {
			writes++
		}
		if op.method != "" && op != microsoftSearchFiles && !op.writes() || op.method == http.MethodDelete || op.method == http.MethodPut {
			t.Errorf("%s %s", op.method, op.path)
		}
		for _, set := range op.scopes {
			for _, scope := range set {
				if strings.Contains(scope, "Send") {
					t.Errorf("%s needs %s", op.path, scope)
				}
			}
		}
	}
	if writes != 2 {
		t.Errorf("%d operations write", writes)
	}
}

func TestMicrosoftLostWriteIsNotCalledUndone(t *testing.T) {
	c := newContentWorld(t, nil, MicrosoftMailRead, MicrosoftMailDrafts)
	draft := microsoftUseRequest{Operation: "create_draft", Draft: &MicrosoftDraft{Text: text("Hello")}}
	for name, answer := range map[string]http.HandlerFunc{
		"no answer":      func(http.ResponseWriter, *http.Request) { panic(http.ErrAbortHandler) },
		"a server error": func(w http.ResponseWriter, _ *http.Request) { w.WriteHeader(503) },
		"half an answer": func(w http.ResponseWriter, _ *http.Request) { w.WriteHeader(201); _, _ = io.WriteString(w, `{"id"`) },
	} {
		c.answers["POST /v1.0/me/messages"] = answer
		before := len(c.seen())
		if _, err := c.ask(draft); !errors.Is(err, errMicrosoftOutcome) || len(c.seen()) != before+1 {
			t.Errorf("%s: %v after %d requests", name, err, len(c.seen())-before)
		}
	}
	c.on("POST /v1.0/me/messages", 400, `{}`)
	if _, err := c.ask(draft); !errors.Is(err, errMicrosoftUnavailable) {
		t.Errorf("a plain refusal: %v", err)
	}
	// Turned off after Microsoft made the draft: it still exists.
	arrived, changed := make(chan struct{}), make(chan struct{})
	c.answers["POST /v1.0/me/messages"] = func(_ http.ResponseWriter, r *http.Request) {
		close(arrived)
		<-r.Context().Done()
	}
	go func() { defer close(changed); <-arrived; c.allow(MicrosoftMailRead) }()
	if _, err := c.ask(draft); !errors.Is(err, errMicrosoftOutcome) {
		t.Errorf("turned off meanwhile: %v", err)
	}
	<-changed
}

func TestMicrosoftEachSwitchStandsAlone(t *testing.T) {
	all := []microsoftUseRequest{
		{Operation: "find_sites", Search: "x"}, {Operation: "search_files", Search: "x"}, {Operation: "recent_mail"}, {Operation: "search_mail", Search: "x"},
		{Operation: "create_draft", Draft: &MicrosoftDraft{Text: text("x")}},
	}
	need := []string{MicrosoftFilesRead, MicrosoftFilesContent, MicrosoftMailRead, MicrosoftMailRead, MicrosoftMailDrafts}
	for _, switches := range [][]string{{}, {MicrosoftFilesRead}, {MicrosoftMailRead}, {MicrosoftFilesRead, MicrosoftFilesContent}} {
		c := newContentWorld(t, nil, switches...)
		before := c.dials.Load()
		for i, r := range all {
			if slices.Contains(switches, need[i]) {
				continue
			}
			if _, err := c.ask(r); !errors.Is(err, errMicrosoftNotAllowed) {
				t.Errorf("%v: %s: %v", switches, r.Operation, err)
			}
		}
		if len(c.seen()) != 0 || c.dials.Load() != before {
			t.Errorf("%v: a blocked call was dispatched: %v", switches, c.seen())
		}
	}
	// No choice without the one it rests on.
	c := newContentWorld(t, nil)
	v := c.view()
	for _, bad := range [][]string{{MicrosoftFilesContent}, {MicrosoftMailDrafts}, {MicrosoftFilesRead, MicrosoftMailDrafts}} {
		if c.h.allow(c.id, v.Generation, bad) == nil {
			t.Errorf("stored %v", bad)
		}
	}
}

func TestMicrosoftMissingGrantIsNotThePersonsBlock(t *testing.T) {
	w := newMSWorld(t) // files only
	id := w.connect(MicrosoftFilesRead)
	if v := w.view(); slices.Contains(v.Granted, MicrosoftMailRead) {
		t.Fatal(v.Granted)
	}
	before := w.dials.Load()
	ask := func(op string) error {
		_, err := w.use(w.h, t.Context(), microsoftUseRequest{Operation: op, Connection: id, Search: map[string]string{"search_files": "x"}[op]})
		return err
	}
	if err := ask("recent_mail"); !errors.Is(err, errMicrosoftNotGranted) {
		t.Errorf("mail without its permission: %v", err)
	}
	if err := ask("search_files"); !errors.Is(err, errMicrosoftNotAllowed) {
		t.Errorf("a blocked switch that is granted: %v", err)
	}
	if w.dials.Load() != before {
		t.Error("a refusal dialled")
	}
	// Read-only mail allows reading, not drafts.
	w.scopes = []string{"Files.Read.All", "Mail.Read", "Sites.Read.All", "User.Read"}
	if err := w.signIn(); err != nil {
		t.Fatal(err)
	}
	if v := w.view(); !slices.Contains(v.Granted, MicrosoftMailRead) || slices.Contains(v.Granted, MicrosoftMailDrafts) {
		t.Fatal(v.Granted)
	}
}

func TestMicrosoftLaterSwitchesArriveOffAndNew(t *testing.T) {
	w := newMSWorld(t)
	w.scopes = mailScopes
	id := w.connect(MicrosoftFilesRead)
	// As an earlier release left the record.
	r, ok := w.h.store.read(id)
	if !ok {
		t.Fatal("record")
	}
	r.Known = nil
	if err := w.h.store.write(r); err != nil {
		t.Fatal(err)
	}
	w.start()
	v := w.view()
	if !slices.Equal(v.Allowed, []string{MicrosoftFilesRead}) || !slices.Equal(v.New, []string{MicrosoftFilesContent, MicrosoftMailRead, MicrosoftMailDrafts, MicrosoftCalendarRead}) {
		t.Fatalf("after an upgrade: %+v", v)
	}
	// A fresh sign-in is not a look at the new choices.
	if err := w.signIn(); err != nil || len(w.view().New) != 4 || !slices.Equal(w.view().Allowed, []string{MicrosoftFilesRead}) {
		t.Fatalf("after a sign-in: %v %+v", err, w.view())
	}
	w.allow(MicrosoftFilesRead)
	if v := w.view(); len(v.New) != 0 {
		t.Fatalf("still new after choosing: %v", v.New)
	}
}
