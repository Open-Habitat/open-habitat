package integrations

import (
	"bufio"
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"net/http/httptest"
	"net/url"
	"os"
	"path/filepath"
	"strings"
	"sync/atomic"
	"testing"
	"time"

	"github.com/open-habitat/open-habitat/internal/msmcp"
	"golang.org/x/sys/unix"
)

type microsoftUploadTestTransport func(*http.Request) (*http.Response, error)

func (f microsoftUploadTestTransport) RoundTrip(r *http.Request) (*http.Response, error) { return f(r) }

func TestMicrosoftManagedUpload(t *testing.T) {
	for _, tc := range []struct {
		name, outcome, reason, cleanup string
		open, final, lookup, puts      int
	}{
		{name: "saved", outcome: "saved", puts: 2},
		{name: "lost-final-reply", outcome: "unknown", reason: "unverified", cleanup: "unconfirmed", puts: 2},
		{name: "moved-after-commit", outcome: "unknown", reason: "unverified", cleanup: "unconfirmed", puts: 2},
		{name: "401", outcome: "not_saved", reason: "transfer_refused", cleanup: "cancelled", final: 401, puts: 2},
		{name: "409-existing", outcome: "not_saved", reason: "already_exists", open: 409, lookup: 200},
		{name: "409-held-at-open", outcome: "not_saved", reason: "name_unavailable", open: 409, lookup: 404},
		{name: "409-held-at-commit", outcome: "not_saved", reason: "name_unavailable", final: 409, lookup: 404, cleanup: "cancelled", puts: 2},
		{name: "412", outcome: "not_saved", reason: "precondition_failed", cleanup: "cancelled", final: 412, puts: 2},
		{name: "expired", outcome: "not_saved", reason: "session_expired", cleanup: "unconfirmed"},
		{name: "redirect", outcome: "unknown", reason: "unverified", cleanup: "cancelled", final: 307, puts: 2},
		{name: "different-tenant", outcome: "not_saved", reason: "session_host", cleanup: "unconfirmed"},
		{name: "wrong-next-range", outcome: "not_saved", reason: "range_unverified", cleanup: "cancelled", puts: 1},
		{name: "file-edited", outcome: "not_saved", reason: "local_changed", cleanup: "cancelled", puts: 1},
		{name: "cancelled-at-open", outcome: "not_saved", reason: "interrupted", cleanup: "cancelled"},
		{name: "permission-withdrawn", outcome: "not_saved", reason: "interrupted", cleanup: "cancelled", puts: 1},
	} {
		t.Run(tc.name, func(t *testing.T) {
			ctx, cancel := context.WithCancel(t.Context())
			defer cancel()
			path := filepath.Join(t.TempDir(), "source")
			data := bytes.Repeat([]byte("x"), microsoftUploadChunk+7)
			copy(data[len(data)-7:], "the end")
			if err := os.WriteFile(path, data, 0600); err != nil {
				t.Fatal(err)
			}
			in := microsoftUploadArgs{Path: path, Name: "new file.txt", Parent: "folder", Drive: "drive"}
			const requestURI = "/session%2fopaque?tempauth=synthetic-secret%2B%3D&other='exact'"
			const host = "tenant.sharepoint.com"
			var puts, deletes atomic.Int32
			var readbacks int
			var revoked atomic.Bool
			stopServer := httptest.NewTLSServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
				if r.RequestURI != requestURI || r.Host != host || r.Header.Get("Authorization") != "" {
					t.Error("unexpected destination, changed request target or leaked bearer")
					w.WriteHeader(400)
					return
				}
				if r.Method == http.MethodDelete {
					deletes.Add(1)
					if tc.cleanup == "unconfirmed" {
						w.WriteHeader(404)
					} else {
						w.WriteHeader(204)
					}
					return
				}
				if r.Method != http.MethodPut {
					t.Error("unexpected method")
					w.WriteHeader(400)
					return
				}
				put := puts.Add(1)
				begin := int(put-1) * microsoftUploadChunk
				end := min(begin+microsoftUploadChunk, len(data))
				chunk, err := io.ReadAll(r.Body)
				if err != nil || end <= begin || r.ContentLength != int64(end-begin) ||
					r.Header.Get("Content-Range") != fmt.Sprintf("bytes %d-%d/%d", begin, end-1, len(data)) || !bytes.Equal(chunk, data[begin:end]) {
					t.Error("incorrect file bytes or range")
					w.WriteHeader(400)
					return
				}
				if put == 1 {
					if tc.name == "file-edited" {
						_ = os.WriteFile(path, []byte("edited"), 0600)
					}
					if tc.name == "permission-withdrawn" {
						revoked.Store(true)
					}
					w.WriteHeader(202)
					if tc.name == "wrong-next-range" {
						end--
					}
					fmt.Fprintf(w, `{"nextExpectedRanges":["%d-"]}`, end)
					return
				}
				if tc.name == "lost-final-reply" {
					conn, _, err := w.(http.Hijacker).Hijack()
					if err != nil {
						t.Error(err)
						return
					}
					_ = conn.Close()
					return
				}
				if tc.final != 0 {
					w.Header().Set("Location", "https://redirect.example.test/file")
					w.WriteHeader(tc.final)
					_, _ = io.WriteString(w, `{"message":"synthetic-secret"}`)
					return
				}
				w.WriteHeader(201)
				_, _ = io.WriteString(w, `{"id":"created","eTag":"\"version\""}`)
			}))
			defer stopServer.Close()
			local, _ := url.Parse(stopServer.URL)
			client := *microsoftUploadHTTP
			client.Transport = microsoftUploadTestTransport(func(r *http.Request) (*http.Response, error) {
				if r.URL.Scheme != "https" || r.URL.Host != host {
					t.Error("followed redirect or contacted wrong host")
					return nil, os.ErrInvalid
				}
				r = r.Clone(r.Context())
				r.URL.Host = local.Host
				return stopServer.Client().Transport.RoundTrip(r)
			})
			var requested bool
			graph := msmcp.UploadGraph{
				Allowed: func() bool { return !revoked.Load() },
				GetItem: func(_ context.Context, drive, item string) (int, []byte) {
					if drive != in.Drive {
						t.Error("wrong drive")
					}
					switch item {
					case in.Parent:
						return 200, []byte(`{"id":"folder","folder":{},"webUrl":"https://tenant.sharepoint.com/folder"}`)
					case "created", "folder:/new file.txt:":
						readbacks++
						if item != "created" && tc.lookup != 200 {
							return tc.lookup, nil
						}
						parent := in.Parent
						if tc.name == "moved-after-commit" {
							parent = "elsewhere"
						}
						return 200, fmt.Appendf(nil, `{"id":"created","name":%q,"size":%d,"file":{},"eTag":"\"version\"","parentReference":{"id":%q,"driveId":%q}}`, in.Name, len(data), parent, drive)
					default:
						t.Error("unexpected item lookup")
						return 0, nil
					}
				},
				CreateSession: func(opening context.Context, drive, parent, name string) (int, []byte) {
					requested = true
					if drive != in.Drive || parent != in.Parent || name != in.Name {
						t.Error("wrong session target")
					}
					if tc.name == "cancelled-at-open" {
						cancel()
						if opening.Err() != nil {
							t.Error("cannot collect the capability for cleanup")
						}
					}
					if tc.open != 0 {
						return tc.open, nil
					}
					uploadHost := host
					if tc.name == "different-tenant" {
						uploadHost = "different.sharepoint.com"
					}
					exp := time.Now().Add(time.Hour)
					if tc.name == "expired" {
						exp = time.Now().Add(-time.Hour)
					}
					return 200, fmt.Appendf(nil, `{"uploadUrl":%q,"expirationDateTime":%q}`, "https://"+uploadHost+requestURI, exp.Format(time.RFC3339))
				},
			}
			got := microsoftUploadFile(ctx, in, graph, &client)
			stopServer.Close() // join the handler even for a lost reply
			if !requested || got.Outcome != tc.outcome || got.Reason != tc.reason || got.Cleanup != tc.cleanup || int(puts.Load()) != tc.puts {
				t.Fatalf("got %+v after %d PUTs and %d DELETEs", got, puts.Load(), deletes.Load())
			}
			wantDelete := tc.cleanup != "" && tc.name != "different-tenant" // never call an unapproved host, even for cleanup
			if (deletes.Load() == 1) != wantDelete || deletes.Load() > 1 {
				t.Fatalf("unexpected DELETE count: %d", deletes.Load())
			}
			if tc.outcome == "saved" && (readbacks != 1 || got.Item == nil || got.Item.ID != "created" || got.Item.Size != int64(len(data))) {
				t.Fatalf("not read back: %+v", got)
			}
			wire, _ := json.Marshal(got)
			if bytes.Contains(wire, []byte("synthetic-secret")) || bytes.Contains(wire, []byte("tempauth")) {
				t.Fatal("capability escaped the transfer")
			}
		})
	}
}

// Use the pinned MCP tool implementation, not a reconstruction of its
// response envelope, on the full files-socket path. All I/O is synthetic.
func TestMicrosoftManagedUploadPinnedStandIn(t *testing.T) {
	runtime := os.Getenv("OH_TEST_MICROSOFT_RUNTIME")
	if runtime == "" {
		t.Skip("OH_TEST_MICROSOFT_RUNTIME not set")
	}
	const host = "tenant.sharepoint.com"
	var puts atomic.Int32
	httpServer := httptest.NewTLSServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		puts.Add(1)
		b, _ := io.ReadAll(r.Body)
		if r.Method != "PUT" || r.Host != host || r.RequestURI != "/upload?tempauth=synthetic-secret" ||
			r.Header.Get("Authorization") != "" || r.Header.Get("Content-Range") != "bytes 0-6/7" || string(b) != "payload" {
			t.Error("invalid transfer")
			w.WriteHeader(400)
			return
		}
		w.WriteHeader(201)
		_, _ = io.WriteString(w, `{"id":"created"}`) // Graph may omit the ETag in this reply
	}))
	defer httpServer.Close()
	local, _ := url.Parse(httpServer.URL)
	httpClient := *microsoftUploadHTTP
	httpClient.Transport = microsoftUploadTestTransport(func(r *http.Request) (*http.Response, error) {
		if r.URL.Scheme != "https" || r.URL.Host != host {
			return nil, os.ErrInvalid
		}
		r = r.Clone(r.Context())
		r.URL.Host = local.Host
		return httpServer.Client().Transport.RoundTrip(r)
	})
	home := newHome(t)
	fixture, err := filepath.Abs("testdata/microsoft-managed-upload.mjs")
	if err != nil {
		t.Fatal(err)
	}
	const account = "person@example.test"
	srv := msmcp.NewServer(func(a string) (msmcp.Binding, error) {
		if a != account {
			return msmcp.Binding{}, os.ErrPermission
		}
		return msmcp.Binding{Account: a, Key: a, Path: filepath.Join(runtime, "bin/node"),
			Args: []string{fixture, runtime, microsoftMCPTools}, Env: []string{"HOME=" + home}, Dir: home}, nil
	}, msmcp.Options{Upload: func(ctx context.Context, raw json.RawMessage, graph msmcp.UploadGraph) any {
		return microsoftUploadWithClient(ctx, raw, graph, &httpClient)
	}})
	ctx, cancel := context.WithCancel(t.Context())
	done := make(chan struct{})
	go func() { defer close(done); _ = srv.Serve(ctx, home) }()
	defer func() { cancel(); <-done }()
	select {
	case <-srv.Serving():
	case <-time.After(5 * time.Second):
		t.Fatal("files socket did not start")
	}
	conn, err := msmcp.Dial(home, msmcp.Hello{Provider: "microsoft", Account: account, Area: "files"}, nil, time.Second)
	if err != nil {
		t.Fatal(err)
	}
	defer conn.Close()
	_ = conn.SetDeadline(time.Now().Add(20 * time.Second))
	file := filepath.Join(home, "fixture.txt")
	if err := os.WriteFile(file, []byte("payload"), 0600); err != nil {
		t.Fatal(err)
	}
	scan := bufio.NewScanner(conn)
	for id, want := range []string{"saved", "not_saved"} {
		request := map[string]any{"jsonrpc": "2.0", "id": id + 1, "method": "tools/call", "params": map[string]any{
			"name": msmcp.UploadTool, "arguments": map[string]any{"path": file, "driveId": "drive", "parentId": "folder", "name": "fixture.txt", "confirm": true},
		}}
		if err := json.NewEncoder(conn).Encode(request); err != nil {
			t.Fatal(err)
		}
		var reply struct {
			Result struct {
				Receipt microsoftUploadReceipt `json:"structuredContent"`
			}
		}
		if !scan.Scan() || bytes.Contains(scan.Bytes(), []byte("synthetic-secret")) || json.Unmarshal(scan.Bytes(), &reply) != nil {
			t.Fatal("missing, invalid or unsafe tool reply", scan.Err())
		}
		got := reply.Result.Receipt
		if got.Outcome != want || (id == 0 && (got.Item == nil || got.Item.ETag != `"v1"`)) ||
			(id == 1 && (got.Reason != "already_exists" || got.HTTPStatus != 409)) {
			t.Fatalf("upload %d: %+v", id, got)
		}
	}
	if puts.Load() != 1 {
		t.Fatal("duplicate wrote data")
	}
}

func TestMicrosoftManagedUploadSourceAndHost(t *testing.T) {
	dir := t.TempDir()
	fifo := filepath.Join(dir, "fifo")
	if err := unix.Mkfifo(fifo, 0600); err != nil {
		t.Fatal(err)
	}
	link := filepath.Join(dir, "link")
	if err := os.Symlink(fifo, link); err != nil {
		t.Fatal(err)
	}
	for _, path := range []string{dir, fifo, link, "/dev/zero"} {
		if file, _, err := microsoftUploadOpen(path); err == nil {
			file.Close()
			t.Errorf("opened a non-regular source: %s", path)
		}
	}
	for _, raw := range []string{
		`{"path":"/x","driveId":"d","parentId":"p","name":"f","confirm":false}`,
		`{"path":"/x","driveId":"d","parentId":"p","name":"f","replace":true}`,
		`{"path":"/x","driveId":"d","parentId":"p","name":"../f","confirm":true}`,
	} {
		if _, ok := microsoftUploadInput(json.RawMessage(raw)); ok {
			t.Error("accepted improper arguments")
		}
	}
	for _, host := range []string{"tenant.sharepoint.com.evil.test", "tenant.sharepoint.com:8443", "user@tenant.sharepoint.com", "other.sharepoint.com"} {
		if _, ok := microsoftUploadURL("https://"+host+"/up?tempauth=opaque", "tenant.sharepoint.com", false); ok {
			t.Errorf("accepted %s", host)
		}
	}
	if _, ok := microsoftUploadURL("https://tenant.sharepoint.com/up", "tenant.sharepoint.com", false); ok {
		t.Error("unsupported SharePoint authentication mode accepted")
	}
	if got, ok := microsoftUploadURL("https://region.up.1drv.com/path", "onedrive.live.com", true); !ok || !strings.HasSuffix(got, "/path") {
		t.Error("rejected OneDrive capability")
	}
}
