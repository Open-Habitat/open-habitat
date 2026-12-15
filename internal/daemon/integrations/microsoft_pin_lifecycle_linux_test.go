package integrations

import (
	"context"
	"errors"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"sync"
	"testing"
	"time"

	"golang.org/x/sys/unix"
)

func TestMicrosoftPinCatalogRestartAndRemoval(t *testing.T) {
	for _, remove := range []bool{false, true} {
		name := "restart"
		if remove {
			name = "remove"
		}
		t.Run(name, func(t *testing.T) {
			env := microsoftEnv(t)
			const address = "person@example.test"
			m := syntheticMicrosoft(t, address, "")
			login := msLogin(t, m, env, "")
			key, err := login.Wait(t.Context())
			if err != nil {
				t.Fatal(err)
			}
			if err := login.Commit(t.Context(), key); err != nil {
				t.Fatal(err)
			}
			put := func(name, data string, mode os.FileMode) {
				t.Helper()
				if err := os.WriteFile(filepath.Join(env.Home, name), []byte(data), mode); err != nil {
					t.Fatal(err)
				}
			}
			put("offline", "", 0600)
			put("pin-adapter", `#!/bin/sh
set -eu
[ -f "$MS365_MCP_TOKEN_CACHE_PATH" ]
case "$1" in
pin-inventory)
  cat >/dev/null
  printf '%s\n' '{"state":"ok","local_account_id":"`+testObjectID+`","root_id":"root","delta_link":"https://graph.microsoft.com/v1.0/drives/drive/root/delta?token=finished","records":[{"id":"root","kind":2},{"id":"selected","parent_id":"root","kind":2},{"id":"first","parent_id":"selected","kind":1,"name":"A.txt","etag":"v1","size":3},{"id":"second","parent_id":"selected","kind":1,"name":"B.txt","etag":"v1","size":3}]}' ;;
pin-download)
  IFS= read -r request
  printf 'READY\n'
  IFS= read -r go
  [ "$go" = GO ]
  case "$request" in
    *'"item_id":"first"'*) echo first >> "$HOME/downloads" ;;
    *'"item_id":"second"'*)
      echo second >> "$HOME/downloads"
      if [ -e "$HOME/offline" ]; then
        echo "$$" > "$HOME/blocked"
        exec sleep 300
      fi ;;
    *) exit 1 ;;
  esac
  printf 'DATA\nxyzOK\n' ;;
*) exit 1 ;;
esac
`, 0700)
			loginAdapter := env.Config.Tools["microsoft-native"]
			pinAdapter := filepath.Join(env.Home, "pin-adapter")
			env.Config.Tools["microsoft-native"] = pinAdapter
			start := func(m *microsoft, policy microsoftPinQuotaPolicy) (*Catalog, func()) {
				t.Helper()
				c := New(env, []Entry{m}, nil)
				c.pinPolicy = policy
				c.Start(t.Context())
				stop := sync.OnceFunc(c.Stop)
				t.Cleanup(stop)
				select {
				case <-m.mux.Serving():
				case <-time.After(5 * time.Second):
					t.Fatal("MCP slot did not start")
				}
				return c, stop
			}
			c, stop := start(m, microsoftPinSharedDisk)
			q, err := m.microsoftPinQuote(t.Context(), env, key, "drive", "selected", nil, microsoftPinSharedDisk)
			if err != nil {
				t.Fatal(err)
			}
			if err := c.startMicrosoftPin(t.Context(), q); err != nil {
				t.Fatal(err)
			}
			microsoftPinEventually(t, func() bool {
				_, err := os.Stat(filepath.Join(env.Home, "blocked"))
				return err == nil
			})
			c.write.Lock()
			job := c.pinJobs[key]
			c.write.Unlock()
			if err := c.startMicrosoftPin(t.Context(), q); !errors.Is(err, unix.EWOULDBLOCK) {
				t.Fatal("a second job obtained the state lease", err)
			}
			var stateName = microsoftPinConfirmed
			if remove {
				reply := httptest.NewRecorder()
				c.remove(reply, httptest.NewRequest("DELETE", "/", nil), m, key, true)
				if reply.Code != 200 {
					t.Fatalf("removal failed: %d %s", reply.Code, reply.Body.String())
				}
				select {
				case <-job.done:
				default:
					t.Fatal("credential removal returned before the transfer ended")
				}
				stateName = microsoftPinRetired
			}
			stop()
			if !errors.Is(job.err, context.Canceled) {
				t.Fatalf("interrupted transfer: %v", job.err)
			}
			state := filepath.Join(env.Home, microsoftPinStateRel(key))
			if _, err := os.Stat(filepath.Join(state, stateName)); err != nil {
				t.Fatal("missing consent record", err)
			}
			dest := filepath.Join(env.Home, "cloud", q.destination)
			if _, err := os.Stat(dest); !errors.Is(err, os.ErrNotExist) {
				t.Fatal("partial tree published", err)
			}
			if err := os.Remove(filepath.Join(env.Home, "offline")); err != nil {
				t.Fatal(err)
			}
			m = syntheticMicrosoft(t, address, "")
			if remove {
				if _, err := os.Stat(filepath.Join(env.Home, BootSignal)); !errors.Is(err, os.ErrNotExist) {
					t.Fatal("retired pin still requests boot", err)
				}
				// Even reconnecting the very same identity cannot replay retired consent.
				env.Config.Tools["microsoft-native"] = loginAdapter
				login := msLogin(t, m, env, "")
				newKey, err := login.Wait(t.Context())
				if err != nil || newKey != key {
					t.Fatalf("reconnect: %v", err)
				}
				if err := login.Commit(t.Context(), newKey); err != nil {
					t.Fatal(err)
				}
				env.Config.Tools["microsoft-native"] = pinAdapter
				c, _ = start(m, microsoftPinSharedDisk)
				if err := c.startMicrosoftPin(t.Context(), q); !errors.Is(err, errMicrosoftPinLocal) {
					t.Fatal("new confirmation adopted retired state", err)
				}
				if _, err := os.Stat(filepath.Join(state, microsoftPinIntent)); err != nil {
					t.Fatal("removal discarded staging state", err)
				}
				return
			}
			if _, err := os.Stat(filepath.Join(env.Home, BootSignal)); err != nil {
				t.Fatal("unfinished pin did not request boot", err)
			}
			waitBootJob := func(c *Catalog) {
				t.Helper()
				microsoftPinEventually(t, func() bool {
					c.write.Lock()
					defer c.write.Unlock()
					job = c.pinJobs[key]
					return job != nil
				})
				select {
				case <-job.copied:
				case <-job.done:
					t.Fatalf("copy did not publish: %v", job.err)
				case <-time.After(5 * time.Second):
					t.Fatal("boot did not finish interrupted pin")
				}
			}
			c, stop = start(m, microsoftPinSharedDisk)
			waitBootJob(c)
			for _, name := range []string{"A.txt", "B.txt"} {
				if data, err := os.ReadFile(filepath.Join(dest, name)); err != nil || string(data) != "xyz" {
					t.Fatalf("published %s: %q, %v", name, data, err)
				}
			}
			data, err := os.ReadFile(filepath.Join(env.Home, "downloads"))
			if err != nil || strings.TrimSpace(string(data)) != "first\nsecond\nsecond" {
				t.Fatalf("verified stage was not reused: %q, %v", data, err)
			}
			var observed []byte
			microsoftPinEventually(t, func() bool {
				observed, err = os.ReadFile(filepath.Join(state, microsoftPinObserved))
				return err == nil
			})
			stop()
			put("pin-adapter", "#!/bin/sh\ncat > \"$HOME/restarted-request\"\nexit 1\n", 0700)
			put(filepath.Join("cloud", q.destination, "A.txt"), "local edits", 0600)
			c, _ = start(syntheticMicrosoft(t, address, ""), microsoftPinSharedDisk)
			waitBootJob(c) // a completed rename needs no Graph, even offline
			microsoftPinEventually(t, func() bool {
				request, err := os.ReadFile(filepath.Join(env.Home, "restarted-request"))
				return err == nil && strings.Contains(string(request), `"delta_link":"https://graph.microsoft.com/v1.0/drives/drive/root/delta?token=finished"`)
			})
			if data, err := os.ReadFile(filepath.Join(state, microsoftPinObserved)); err != nil || string(data) != string(observed) {
				t.Fatal("an offline poll advanced the checkpoint", err)
			}
			if data, err := os.ReadFile(filepath.Join(dest, "A.txt")); err != nil || string(data) != "local edits" {
				t.Fatalf("publication recovery touched edits: %q, %v", data, err)
			}
		})
	}
}

func microsoftPinEventually(t *testing.T, ok func() bool) {
	t.Helper()
	deadline := time.Now().Add(5 * time.Second)
	for !ok() {
		if time.Now().After(deadline) {
			t.Fatal("timed out waiting for pin job")
		}
		time.Sleep(10 * time.Millisecond)
	}
}
