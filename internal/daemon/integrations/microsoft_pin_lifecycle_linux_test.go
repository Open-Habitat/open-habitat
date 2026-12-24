package integrations

import (
	"context"
	"errors"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"sync"
	"sync/atomic"
	"testing"
	"time"

	"github.com/open-habitat/open-habitat/internal/siterules"
	"golang.org/x/sys/unix"
)

func TestMicrosoftPinCatalogRestartAndRemoval(t *testing.T) {
	for _, name := range []string{"restart", "changed-copy-restart", "remove-account", "stop-keep", "stop-remove", "stop-keep-restart", "stop-remove-restart", "stop-disconnect", "stop-readback", "poll-readback", "site-rule", "site-ceiling"} {
		remove := name == "remove-account"
		t.Run(name, func(t *testing.T) {
			env := microsoftEnv(t)
			var paused atomic.Bool
			if name == "site-ceiling" {
				env.MicrosoftCeiling = func() siterules.MicrosoftLevel {
					if paused.Load() {
						return siterules.MicrosoftRead
					}
					return siterules.MicrosoftFull
				}
			} else {
				env.PinsPaused = paused.Load
			}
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
printf '%s\n' "$1" >> "$HOME/pin-ops"
case "$1" in
pin-inventory)
  cat >/dev/null
  if [ -e "$HOME/stop-offline" ]; then
    echo "$$" > "$HOME/stop-blocked"
    exec sleep 300
  fi
  extra=''
  if [ -e "$HOME/visible-in-inventory" ]; then
    extra=',{"id":"created","parent_id":"selected","kind":1,"name":"New.txt","etag":"v1","size":3}'
  fi
  version=v1
  if [ -e "$HOME/revised" ]; then version=v2; fi
  printf '%s\n' '{"state":"ok","local_account_id":"`+testObjectID+`","root_id":"root","delta_link":"https://graph.microsoft.com/v1.0/drives/drive/root/delta?token=finished","records":[{"id":"root","kind":2},{"id":"selected","parent_id":"root","kind":2},{"id":"first","parent_id":"selected","kind":1,"name":"A.txt","etag":"'"$version"'","size":3},{"id":"second","parent_id":"selected","kind":1,"name":"B.txt","etag":"v1","size":3}'"$extra"']}' ;;
pin-download)
  IFS= read -r request
  printf 'READY\n'
  IFS= read -r go
  [ "$go" = GO ]
  case "$request" in
    *'"item_id":"first"'*) echo first >> "$HOME/downloads" ;;
    *'"item_id":"created"'*) [ -e "$HOME/created" ] ;;
    *'"item_id":"second"'*)
      echo second >> "$HOME/downloads"
      if [ -e "$HOME/offline" ]; then
        echo "$$" > "$HOME/blocked"
        exec sleep 300
      fi ;;
    *) exit 1 ;;
  esac
  printf 'DATA\nxyzOK\n' ;;
pin-create)
  IFS= read -r request
  case "$request" in *'"name":"New.txt"'*'"size":"3"'*) ;; *) exit 1 ;; esac
  printf 'READY\n'
  IFS= read -r go
  [ "$go" = GO ]
  printf 'INPUT\n'
  [ "$(dd bs=1 count=3 2>/dev/null)" = xyz ]
  printf 'COMMIT\n'
  IFS= read -r go
  [ "$go" = GO ]
  if [ -e "$HOME/block-create" ]; then
    : > "$HOME/create-blocked"
    while [ -e "$HOME/block-create" ]; do sleep 0.1; done
  fi
  (set -C; : > "$HOME/created")
  [ ! -e "$HOME/drop-create-reply" ] || exit 1
  printf '%s\nOK\n' '{"id":"created","etag":"v1"}' ;;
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
			if name == "site-rule" || name == "site-ceiling" {
				microsoftPinUnderRule(t, c, env, key, q, &paused, name == "site-ceiling")
				return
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
			waitBootStart := func(c *Catalog) {
				t.Helper()
				microsoftPinEventually(t, func() bool {
					c.write.Lock()
					defer c.write.Unlock()
					job = c.pinJobs[key]
					return job != nil
				})
			}
			waitBootJob := func(c *Catalog) {
				t.Helper()
				waitBootStart(c)
				select {
				case <-job.copied:
				case <-job.done:
					t.Fatalf("copy did not publish: %v", job.err)
				case <-time.After(5 * time.Second):
					t.Fatal("boot did not finish interrupted pin")
				}
			}
			if name == "changed-copy-restart" {
				// The first file was staged against v1 before shutdown. Simulate
				// a cloud edit while the catalog was away, then restart twice.
				put("revised", "", 0600)
				c, stop = start(m, microsoftPinSharedDisk)
				waitBootStart(c)
				select {
				case <-job.done:
					if !errors.Is(job.err, errMicrosoftPinChanged) {
						t.Fatalf("changed snapshot was not refused: %v", job.err)
					}
				case <-time.After(5 * time.Second):
					t.Fatal("boot never rejected the changed snapshot")
				}
				stop()
				m = syntheticMicrosoft(t, address, "")
				c, _ = start(m, microsoftPinSharedDisk)
				// Drive the same boot hook synchronously: merely waiting for
				// a lifecycle response could race an unintended restart.
				c.resumeMicrosoftPins(t.Context(), m.mux.Serving())
				c.write.Lock()
				restarted := c.pinJobs[key] != nil
				c.write.Unlock()
				if restarted {
					t.Fatal("boot replayed the invalidated confirmation")
				}
				v, err := c.microsoftPinLifecycle(key)
				if err != nil || v.Phase != "invalidated" || v.Issue != "changed" || v.Retrying || !v.Archive || v.Transaction == "" {
					t.Fatalf("cold catalog lost the failure or recovery choice: %+v, %v", v, err)
				}
				if _, err := os.Stat(dest); !errors.Is(err, os.ErrNotExist) {
					t.Fatal("invalidated copy was published", err)
				}
				microsoftPinTestAssertBytes(t, filepath.Join(env.Home, "downloads"), "first\nsecond\n")
				return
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
			view, err := c.microsoftPinLifecycle(key)
			if err != nil || view.Transaction == "" {
				t.Fatalf("no stop transaction: %+v, %v", view, err)
			}
			if err := c.stopMicrosoftPin(t.Context(), key, microsoftPinStopRemove, "stale"); !errors.Is(err, errMicrosoftPinChanged) {
				t.Fatalf("stale stop changed the pin: %v", err)
			}
			if name == "stop-keep-restart" || name == "stop-remove-restart" || name == "stop-disconnect" {
				mode := microsoftPinStopRemove
				if name == "stop-keep-restart" {
					mode = microsoftPinStopKeep
				}
				put("stop-offline", "", 0600)
				if err := c.stopMicrosoftPin(t.Context(), key, mode, view.Transaction); err != nil {
					t.Fatal(err)
				}
				c.write.Lock()
				job := c.pinJobs[key]
				c.write.Unlock()
				microsoftPinEventually(t, func() bool {
					_, err := os.Stat(filepath.Join(env.Home, "stop-blocked"))
					return err == nil
				})
				if name == "stop-disconnect" {
					reply := httptest.NewRecorder()
					c.remove(reply, httptest.NewRequest("DELETE", "/", nil), m, key, true)
					if reply.Code != 200 {
						t.Fatalf("removal failed: %d %s", reply.Code, reply.Body.String())
					}
					select {
					case <-job.done:
					default:
						t.Fatal("credential removal did not join the stop worker")
					}
					if _, err := os.Stat(filepath.Join(state, microsoftPinRetired)); err != nil {
						t.Fatal("stop retained authority after credential removal", err)
					}
					microsoftPinTestAssertBytes(t, filepath.Join(dest, "A.txt"), "xyz")
					return
				}
				stop()
				if !errors.Is(job.err, context.Canceled) {
					t.Fatal("offline stop cancellation", job.err)
				}
				microsoftPinTestAssertBytes(t, filepath.Join(state, microsoftPinStopping), string(mode))
				microsoftPinTestAssertBytes(t, filepath.Join(dest, "A.txt"), "xyz")
				if err := os.Remove(filepath.Join(env.Home, "stop-offline")); err != nil {
					t.Fatal(err)
				}
				c, _ = start(syntheticMicrosoft(t, address, ""), microsoftPinSharedDisk)
				microsoftPinEventually(t, func() bool {
					_, err := os.Stat(filepath.Join(state, microsoftPinStopped))
					return err == nil
				})
				stopped, err := c.microsoftPinLifecycle(key)
				if err != nil || stopped.Phase != "stopped" || stopped.Destination == "" {
					t.Fatalf("restart did not complete the saved stop: %+v, %v", stopped, err)
				}
				copyPath := filepath.Join(env.Home, strings.TrimPrefix(stopped.Destination, "~/"))
				if mode == microsoftPinStopKeep && copyPath != dest {
					t.Fatal("restart moved the copy the person chose to keep")
				}
				if mode == microsoftPinStopRemove {
					if _, err := os.Stat(dest); !errors.Is(err, os.ErrNotExist) {
						t.Fatal("restart did not resume the saved remove choice", err)
					}
				}
				microsoftPinTestAssertBytes(t, filepath.Join(copyPath, "A.txt"), "xyz")
				return
			}
			if name == "poll-readback" {
				stop()
				put(filepath.Join("cloud", q.destination, "New.txt"), "xyz", 0600)
				put("block-create", "", 0600)
				put("drop-create-reply", "", 0600)
				c, _ = start(syntheticMicrosoft(t, address, ""), microsoftPinSharedDisk)
				microsoftPinEventually(t, func() bool {
					_, err := os.Stat(filepath.Join(env.Home, "create-blocked"))
					return err == nil
				})
				inFlight, err := c.microsoftPinLifecycle(key)
				if err != nil || !inFlight.Uncertain || inFlight.CanCheck {
					t.Fatalf("normal upload offered read-back: %+v, %v", inFlight, err)
				}
				if err := c.checkMicrosoftPinWrite(t.Context(), key, view.Transaction); !errors.Is(err, errMicrosoftPinIncomplete) {
					t.Fatal("read-back interrupted a running upload", err)
				}
				if err := os.Remove(filepath.Join(env.Home, "block-create")); err != nil {
					t.Fatal(err)
				}
				microsoftPinEventually(t, func() bool {
					v, err := c.microsoftPinLifecycle(key)
					return err == nil && v.CanCheck
				})
				put("visible-in-inventory", "", 0600)
				if err := c.checkMicrosoftPinWrite(t.Context(), key, view.Transaction); err != nil {
					t.Fatal(err)
				}
				microsoftPinEventually(t, func() bool {
					v, err := c.microsoftPinLifecycle(key)
					return err == nil && v.Phase == "published" && !v.Uncertain && !v.Checking
				})
				ops, err := os.ReadFile(filepath.Join(env.Home, "pin-ops"))
				if err != nil || strings.Count(string(ops), "pin-create\n") != 1 {
					t.Fatalf("expected the original create only: %s (%v)", ops, err)
				}
				return
			}
			if name == "stop-keep" || name == "stop-remove" || name == "stop-readback" {
				mode, firstMode := microsoftPinStopKeep, microsoftPinStopRemove
				if name == "stop-remove" {
					mode, firstMode = microsoftPinStopRemove, microsoftPinStopKeep
				}
				finish := func(mode microsoftPinStopMode) error {
					t.Helper()
					if err := c.stopMicrosoftPin(t.Context(), key, mode, view.Transaction); err != nil {
						t.Fatal(err)
					}
					c.write.Lock()
					job := c.pinJobs[key]
					c.write.Unlock()
					select {
					case <-job.done:
						return job.err
					case <-time.After(5 * time.Second):
						t.Fatal("stop did not finish")
						return nil
					}
				}
				if name == "stop-readback" {
					put("drop-create-reply", "", 0600)
					put(filepath.Join("cloud", q.destination, "New.txt"), "xyz", 0600)
					if err := finish(mode); !errors.Is(err, errMicrosoftPinCreateUncertain) {
						t.Fatal("lost reply did not pause stopping", err)
					}
					check := func(want error) {
						t.Helper()
						if err := c.checkMicrosoftPinWrite(t.Context(), key, view.Transaction); err != nil {
							t.Fatal(err)
						}
						c.write.Lock()
						checkJob := c.pinJobs[key]
						c.write.Unlock()
						select {
						case <-checkJob.done:
							if !errors.Is(checkJob.err, want) {
								t.Fatalf("read-back: %v, want %v", checkJob.err, want)
							}
						case <-time.After(5 * time.Second):
							t.Fatal("read-back did not return")
						}
					}
					if err := c.checkMicrosoftPinWrite(t.Context(), key, microsoftPinChoiceToken()); !errors.Is(err, errMicrosoftPinChanged) {
						t.Fatal("stale read-back command was not refused", err)
					}
					check(errMicrosoftPinCreateUncertain) // not yet visible
					put("visible-in-inventory", "", 0600)
					check(nil)
					if err := c.checkMicrosoftPinWrite(t.Context(), key, view.Transaction); err != nil {
						t.Fatal("retry after the check already finished", err)
					}
					paused, err := c.microsoftPinLifecycle(key)
					if err != nil || paused.Uncertain || paused.CanCheck || paused.Phase != "stopping" || paused.Issue != "pending" {
						t.Fatalf("verified check did not leave stop paused: %+v, %v", paused, err)
					}
					microsoftPinTestAssertBytes(t, filepath.Join(dest, "New.txt"), "xyz")
					if err := finish(mode); err != nil {
						t.Fatal("verified stop could not finish", err)
					}
					ops, err := os.ReadFile(filepath.Join(env.Home, "pin-ops"))
					if err != nil || strings.Count(string(ops), "pin-create\n") != 1 {
						t.Fatalf("read-back replayed a write: %s (%v)", ops, err)
					}
					return
				}
				// Empty local uploads are deliberately held. Stop cannot
				// report success or remove the tree while one is pending.
				held := filepath.Join(dest, "Held.txt")
				const swap = ".Draft.txt.swp"
				put(filepath.Join("cloud", q.destination, swap), "recovery bytes", 0600)
				put(filepath.Join("cloud", q.destination, "Held.txt"), "", 0600)
				put(filepath.Join("cloud", q.destination, "A.txt"), "local edits", 0600)
				put(filepath.Join("cloud", q.destination, "New.txt"), "xyz", 0600)
				if err := finish(firstMode); !errors.Is(err, errMicrosoftPinStopPending) {
					t.Fatal("stopped without verifying the held file", err)
				}
				saved, err := c.microsoftPinLifecycle(key)
				if err != nil || saved.Phase != "stopping" || saved.ObservedAt.IsZero() || !saved.ObservedAt.After(saved.LastPass) {
					t.Fatalf("missing paused stop observation: %+v, %v", saved, err)
				}
				var pendingEdit bool
				for _, file := range saved.PendingFiles {
					pendingEdit = pendingEdit || file.Path == "A.txt" && file.Reason == "local_edit"
				}
				if !pendingEdit {
					t.Fatalf("stop-only edit was not reported: %+v", saved.PendingFiles)
				}
				if _, err := os.Stat(filepath.Join(state, microsoftPinConfirmed)); err != nil {
					t.Fatal("pending stop detached", err)
				}
				microsoftPinTestAssertBytes(t, filepath.Join(dest, "A.txt"), "local edits")
				microsoftPinTestAssertBytes(t, filepath.Join(env.Home, "created"), "")
				microsoftPinTestAssertBytes(t, filepath.Join(dest, "New.txt"), "xyz")
				if err := os.Rename(filepath.Join(dest, "A.txt"), filepath.Join(env.Home, "A-edited.txt")); err != nil {
					t.Fatal(err)
				}
				put(filepath.Join("cloud", q.destination, "A.txt"), "xyz", 0600)
				if err := os.Rename(held, filepath.Join(env.Home, "Held.txt")); err != nil {
					t.Fatal(err)
				}
				if err := finish(mode); err != nil {
					t.Fatal(err)
				}
				if _, err := os.Stat(filepath.Join(state, microsoftPinStopped)); err != nil {
					t.Fatal("missing stop outcome", err)
				}
				ops, err := os.ReadFile(filepath.Join(env.Home, "pin-ops"))
				if err != nil || strings.Count(string(ops), "pin-create\n") != 1 {
					t.Fatalf("expected one verified create across both stop attempts: %s (%v)", ops, err)
				}
				for _, op := range strings.Fields(string(ops)) {
					if op != "pin-inventory" && op != "pin-create" && op != "pin-download" {
						t.Fatalf("unexpected operation during pin lifecycle: %s", op)
					}
				}
				if mode == microsoftPinStopKeep {
					microsoftPinTestAssertBytes(t, filepath.Join(dest, "A.txt"), "xyz")
					microsoftPinTestAssertBytes(t, filepath.Join(dest, swap), "recovery bytes")
				} else {
					if _, err := os.Stat(dest); !errors.Is(err, os.ErrNotExist) {
						t.Fatal("managed directory not retired", err)
					}
					stopped, err := c.microsoftPinLifecycle(key)
					if err != nil || stopped.Phase != "stopped" {
						t.Fatalf("no stopped copy for recovery: %+v, %v", stopped, err)
					}
					microsoftPinTestAssertBytes(t, filepath.Join(env.Home, strings.TrimPrefix(stopped.Destination, "~/"), swap), "recovery bytes")
				}
				return
			}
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
