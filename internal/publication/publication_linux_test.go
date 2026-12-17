package publication_test

import (
	"context"
	"crypto/sha256"
	"encoding/hex"
	"errors"
	"io"
	"net/http"
	"os"
	"path/filepath"
	"strings"
	"sync"
	"testing"

	"github.com/open-habitat/open-habitat/internal/publication"
)

func daemonResponse(status int, body string) *http.Response {
	return &http.Response{StatusCode: status, ContentLength: int64(len(body)), Body: io.NopCloser(strings.NewReader(body))}
}

func TestVersionOneRecordRoundTrip(t *testing.T) {
	const address = "aaaaaaaaaaaaaaaaaaaaaaaaaaa"
	const view = "vaaaaaaaaaaaaaaaaaaaaaaaaaa"
	// The v1 wire form predates the package boundary. Field order matters:
	// the address points at a digest of these exact bytes, not a JSON value.
	const legacy = `{"version":1,"address_id":"aaaaaaaaaaaaaaaaaaaaaaaaaaa","item":"vaaaaaaaaaaaaaaaaaaaaaaaaaa","entry":"index.html","files":[{"path":"index.html","bytes":1,"sums":"a4ayc/80/OGda4BO/1o/V0etpOqiLx1JwB5S3beHW0s="}]}`
	sum := sha256.Sum256([]byte(legacy))
	ref := publication.Ref{Key: publication.Key{Address: address, ViewID: view}, Digest: hex.EncodeToString(sum[:])}
	dir := t.TempDir()
	path := filepath.Join(dir, address+"."+ref.Digest+".json")
	if err := os.WriteFile(path, []byte(legacy), 0600); err != nil {
		t.Fatal(err)
	}
	var mu sync.Mutex
	store := publication.NewStore(dir, &mu)
	rec, ok := store.Load(ref)
	if !ok || rec.Entry != "index.html" {
		t.Fatalf("legacy record: %+v, %v", rec, ok)
	}
	other := ref
	other.Key.ViewID = "vbbbbbbbbbbbbbbbbbbbbbbbbbb"
	if _, ok := store.Load(other); ok {
		t.Fatal("cached record verified for a different item")
	}
	get := func(_ context.Context, route string, header http.Header) (*http.Response, error) {
		if !mu.TryLock() {
			t.Fatal("capture held the address registry lock during a daemon read")
		}
		mu.Unlock()
		if len(header) != 0 {
			t.Fatalf("unexpected capture headers: %v", header)
		}
		switch route {
		case "/view-export/" + view + "/":
			return daemonResponse(200, `{"view":{"entry":"index.html"},"items":[{"path":"index.html","bytes":1}]}`), nil
		case "/view-export/" + view + "/index.html":
			return daemonResponse(200, "1"), nil
		default:
			t.Fatalf("unexpected daemon route: %s", route)
			return nil, nil
		}
	}
	captured, status := store.Freeze(context.Background(), get, ref.Key)
	if status != 200 {
		t.Fatalf("capture status: %d", status)
	}
	mu.Lock()
	digest, err := store.SaveLocked(captured)
	store.PruneLocked([]publication.Ref{ref})
	mu.Unlock()
	if err != nil || digest != ref.Digest {
		t.Fatalf("saved digest: %s, %v; want %s", digest, err, ref.Digest)
	}
	if got, err := os.ReadFile(path); err != nil || string(got) != legacy {
		t.Fatalf("stored %q, %v", got, err)
	}
}

func TestCheckedOfferReaderAndPreview(t *testing.T) {
	key := publication.Key{Address: "aaaaaaaaaaaaaaaaaaaaaaaaaaa", OfferID: "faaaaaaaaaaaaaaaaaaaaaaaaaa"}
	manifest := publication.FileOffersPath + "/" + key.OfferID
	body := "first,second\n1,2\n"
	get := func(_ context.Context, route string, header http.Header) (*http.Response, error) {
		if len(header) != 0 {
			t.Fatalf("unexpected daemon headers: %v", header)
		}
		switch route {
		case manifest:
			return daemonResponse(200, `{"offer":{"title":"Numbers","created_at":"2025-01-02T03:04:05Z"},"items":[{"path":"data.csv","bytes":17,"kind":"csv"}]}`), nil
		case manifest + "/files/data.csv":
			return daemonResponse(200, body), nil
		default:
			t.Fatalf("unexpected daemon route: %s", route)
			return nil, nil
		}
	}
	store := publication.NewStore("", &sync.Mutex{})
	ctx := context.Background()
	rec, status := store.Freeze(ctx, get, key)
	if status != 200 {
		t.Fatalf("capture status: %d", status)
	}
	f, ok := rec.File("data.csv")
	if !ok {
		t.Fatal("captured file missing")
	}
	if got, more, ok := publication.Preview(ctx, get, key, f); !ok || more || got != body {
		t.Fatalf("preview: %q, %v, %v", got, more, ok)
	}
	body = strings.Replace(body, "2", "3", 1)
	// Even a read of an unchanged byte must check the rest of its chunk.
	if reader, closer, err := publication.Open(ctx, get, key, f, 0, 1); reader != nil || closer != nil || !errors.Is(err, publication.ErrChanged) {
		t.Fatalf("partial read of changed chunk: reader=%v, closer=%v, err=%v", reader != nil, closer != nil, err)
	}
	if got, _, ok := publication.Preview(ctx, get, key, f); ok || got != "" {
		t.Fatalf("preview exposed changed bytes: %q, %v", got, ok)
	}
}
