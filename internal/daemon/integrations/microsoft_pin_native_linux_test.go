package integrations

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"

	"github.com/open-habitat/open-habitat/internal/msmcp"
	"golang.org/x/sys/unix"
)

func TestMicrosoftPinNativeInventory(t *testing.T) {
	env := microsoftEnv(t)
	m := syntheticMicrosoft(t, "person@example.test", "")
	login := msLogin(t, m, env, "")
	key, err := login.Wait(t.Context())
	if err != nil {
		t.Fatal(err)
	}
	if err := login.Commit(t.Context(), key); err != nil {
		t.Fatal(err)
	}
	put := func(relative, text string) {
		t.Helper()
		file := filepath.Join(env.Home, relative)
		if err := os.MkdirAll(filepath.Dir(file), 0700); err != nil {
			t.Fatal(err)
		}
		if err := os.WriteFile(file, []byte(text), 0700); err != nil {
			t.Fatal(err)
		}
	}
	put("pin-adapter", `#!/bin/sh
set -eu
[ "$*" = pin-inventory ]
[ -f "$MS365_MCP_TOKEN_CACHE_PATH" ]
[ "$MS365_MCP_EXPECTED_HOME_ACCOUNT_ID" = '`+testHome+`' ]
cat > "$HOME/pin-request"
if [ -e "$HOME/expire-cursor" ] && grep -q '"delta_link":' "$HOME/pin-request"; then
  echo '{"state":"expired"}'
else
  cat "$HOME/pin-answer"
fi
`)
	env.Config.Tools["microsoft-native"] = filepath.Join(env.Home, "pin-adapter")
	const drive, folder = "drive-0", "selected"
	read := func(ctx context.Context, b *microsoftPinBinding) (microsoftPinBinding, map[string]microsoftPinItem, error) {
		t.Helper()
		return m.microsoftPinInventory(ctx, env, key, drive, folder, b)
	}
	if _, got, err := read(t.Context(), nil); got != nil || err == nil {
		t.Fatalf("inventory without an owned MCP slot: %v, %v", got, err)
	}
	slot := msmcp.NewServer(nil, msmcp.Options{})
	m.mux = slot
	ctx, cancel := context.WithCancel(t.Context())
	done := make(chan error, 1)
	go func() { done <- slot.Serve(ctx, env.Home) }()
	t.Cleanup(func() { cancel(); <-done })
	select {
	case <-slot.Serving():
	case <-time.After(5 * time.Second):
		t.Fatal("MCP slot did not start")
	}
	assertResume := func() {
		t.Helper()
		ctx, cancel := context.WithTimeout(t.Context(), time.Second)
		defer cancel()
		resume, err := slot.Pause(ctx)
		if err != nil {
			t.Fatal("native reader did not resume MCP", err)
		}
		resume()
	}
	legacy := "legacy@example.test"
	// This merely discovered alias in another connection is not a writer.
	put(microsoftDir+"/"+legacy+".conf", testMicrosoftRoots("onedrive", "cloud/onedrive/"+legacy))
	const records = `[{"id":"root","kind":2}, {"id":"selected","parent_id":"root","kind":2},
{"id":"outside","parent_id":"root","kind":2}, {"id":"outside-file","parent_id":"outside","kind":1},
{"id":"file","parent_id":"selected","kind":1,"name":"File.txt","etag":"old","size":3},
{"id":"file","parent_id":"selected","kind":1,"name":"File.txt","etag":"new","size":0}]`
	const link = `https://graph.microsoft.com/v1.0/drives/drive-0/root/delta?token=finished`
	const answer = `{"state":"ok","local_account_id":"` + testObjectID + `","root_id":"root","delta_link":"` + link + `","records":` + records + `}`
	put("pin-answer", answer)
	binding, members, err := read(t.Context(), nil)
	file := members["file"]
	if err != nil || binding.home != testHome || binding.local != testObjectID || binding.app.TenantID != testTenant ||
		len(members) != 2 || file.name != "File.txt" || file.etag != "new" || file.size == nil || *file.size != 0 {
		t.Fatalf("inventory (%+v, %+v): %v", binding, members, err)
	}
	assertResume()
	if again, _, err := read(t.Context(), &binding); err != nil || again != binding {
		t.Fatal("cannot reuse the immutable binding", err)
	}
	data, err := os.ReadFile(filepath.Join(env.Home, "pin-request"))
	var input map[string]string
	if err != nil || json.Unmarshal(data, &input) != nil || len(input) != 5 || input["home_account_id"] != testHome ||
		input["local_account_id"] != testObjectID || input["tenant_id"] != testTenant || input["drive_id"] != drive ||
		input["client_id"] != binding.app.ClientID {
		t.Fatal("unexpected private selector")
	}
	batch, err := m.microsoftPinReadDelta(t.Context(), env, key, drive, folder, &binding, nil)
	if err != nil || batch.cursor != (microsoftPinCursor{"root", link}) {
		t.Fatalf("initial delta cursor: %v", err)
	}
	const nextLink = `https://graph.microsoft.com/v1.0/drives/drive-0/root/delta?token=next`
	put("pin-answer", `{"state":"ok","local_account_id":"`+testObjectID+`","root_id":"root","delta_link":"`+nextLink+`","records":[]}`)
	if next, err := m.microsoftPinReadDelta(t.Context(), env, key, drive, folder, &binding, &batch.cursor); err != nil || next.cursor.link != nextLink || len(next.items) != 0 {
		t.Fatal("empty incremental batch did not deliver the next cursor", err)
	}
	data, err = os.ReadFile(filepath.Join(env.Home, "pin-request"))
	if err != nil || json.Unmarshal(data, &input) != nil || input["delta_link"] != link || input["root_id"] != "root" {
		t.Fatal("cursor not sent to native reader")
	}
	put("pin-answer", `{"state":"expired"}`)
	if next, err := m.microsoftPinReadDelta(t.Context(), env, key, drive, folder, &binding, &batch.cursor); !errors.Is(err, errMicrosoftPinCursorExpired) || next.items != nil || next.cursor.link != "" {
		t.Fatal("expired cursor yielded usable state", err)
	}
	changed := binding
	changed.app.TenantID = "00000000-0000-4000-8000-0000000000bb"
	if _, got, err := read(t.Context(), &changed); got != nil || !errors.Is(err, errMicrosoftPinBinding) {
		t.Fatalf("tenant rebind: %v, %v", got, err)
	}
	for _, tc := range []struct {
		answer string
		want   error
	}{
		{`{"state":"read_only"}`, errMicrosoftPinBinding},
		{`{"state":"expired"}`, errMicrosoftPinIncomplete},
		{`{"state":"ok","access_token":"must_not_pass"}`, errMicrosoftPinIncomplete},
		{answer + ` {}`, errMicrosoftPinIncomplete},
		{strings.Replace(answer, testObjectID, changed.app.TenantID, 1), errMicrosoftPinBinding},
	} {
		put("pin-answer", tc.answer)
		if result, got, err := read(t.Context(), &binding); result != (microsoftPinBinding{}) || got != nil || !errors.Is(err, tc.want) {
			t.Fatalf("failed batch returned a result or wrong error: %v, %v", got, err)
		}
		assertResume()
	}
	const child = `, {"id":"child","parent_id":"selected","kind":2,"name":"Subfolder"}, {"id":"nested","parent_id":"child","kind":1,"name":"Nested.txt","etag":"new","size":3}`
	childAnswer := strings.Replace(answer, `]}`, child+`]}`, 1)
	put("pin-answer", childAnswer)
	parent, err := m.microsoftPinQuote(t.Context(), env, key, drive, folder, &binding, microsoftPinSharedDisk)
	if err != nil {
		t.Fatal(err)
	}
	// The same helper that produces a short-room offer identifies the child
	// from the server-owned plan. The native re-quote reads current metadata.
	parent.fitting, err = parent.plan.fittingChildren(t.Context(), parent.room, 4096, nil)
	if err != nil || len(parent.fitting) != 1 {
		t.Fatal("expected one child", err)
	}
	c := New(env, []Entry{m}, nil)
	c.pinPolicy, c.pinContext = microsoftPinSharedDisk, ctx
	parent.additional = parent.room + 1
	offerParent := func() microsoftPinOffer {
		t.Helper()
		p, err := c.reserveMicrosoftPinChoice(key)
		if err != nil {
			t.Fatal(err)
		}
		offer, err := c.finishMicrosoftPinChoice(ctx, key, p, parent, nil)
		if err != nil || offer.Confirm != "" || len(offer.Children) != 1 || offer.Children[0].Choice == "child" {
			t.Fatalf("oversize parent choice: %+v, %v", offer, err)
		}
		return offer
	}
	offer := offerParent()
	if _, err := c.quoteMicrosoftPinChild(ctx, key, "child"); !errors.Is(err, errMicrosoftPinChanged) {
		t.Fatal("raw Graph ID was accepted", err)
	}
	if _, err := c.quoteMicrosoftPinChild(ctx, microsoftName("other@example.test", testTenant), offer.Children[0].Choice); !errors.Is(err, errMicrosoftPinChanged) {
		t.Fatal("choice worked for a different connection", err)
	}
	put("pin-answer", strings.Replace(childAnswer, `"size":3}]}`, `"size":5}]}`, 1))
	fresh, err := c.quoteMicrosoftPinChild(ctx, key, offer.Children[0].Choice)
	if err != nil || fresh.Confirm == "" || fresh.Confirm == offer.Children[0].Choice || fresh.Files != 1 || fresh.Bytes != 5 {
		t.Fatalf("did not freshly quote child: %+v, %v", fresh, err)
	}
	q := c.pinChoices[key].quote
	if q.binding.folder != "child" || q.plan.entries[0].Path != "Nested.txt" {
		t.Fatal("choice confirmed the wrong subtree")
	}
	if _, err := c.quoteMicrosoftPinChild(ctx, key, offer.Children[0].Choice); !errors.Is(err, errMicrosoftPinChanged) {
		t.Fatal("parent child choice could be replayed", err)
	}
	put("pin-answer", strings.Replace(childAnswer, `"id":"child","parent_id":"selected"`, `"id":"child","parent_id":"outside"`, 1))
	offer = offerParent()
	if _, err := c.quoteMicrosoftPinChild(ctx, key, offer.Children[0].Choice); !errors.Is(err, errMicrosoftPinChanged) {
		t.Fatal("stale child offer accepted", err)
	}
	put("pin-answer", answer)
	t.Run("observation", func(t *testing.T) {
		p, err := microsoftPinQuotePlan(ctx, folder, members)
		if err != nil {
			t.Fatal(err)
		}
		j := microsoftPinNewJournal(microsoftPinQuote{binding: binding, plan: p})
		first, err := m.microsoftPinObserve(ctx, env, key, binding, j, microsoftPinObservation{})
		if err != nil || first.Link != link || len(first.Entries) != 1 || first.Entries[0].ID != "file" {
			t.Fatalf("initial observation: %+v, %v", first, err)
		}
		put("pin-answer", `{"state":"ok","local_account_id":"`+testObjectID+`","root_id":"root","delta_link":"`+nextLink+`","records":[{"id":"file","parent_id":"selected","kind":1,"name":"File.txt","etag":"v2","size":3},{"id":"file","parent_id":"selected","kind":1,"name":"File.txt","etag":"v3","size":4}]}`)
		next, err := m.microsoftPinObserve(ctx, env, key, binding, j, first)
		if err != nil || next.Link != nextLink || len(next.Entries) != 1 || next.Entries[0].Version != "v3" || first.Entries[0].Version != "new" {
			t.Fatalf("incremental observation: %+v, %v", next, err)
		}
		put("expire-cursor", "")
		put("pin-answer", childAnswer)
		rescan, err := m.microsoftPinObserve(ctx, env, key, binding, j, next)
		if err != nil || rescan.Link != link || len(rescan.Entries) != 3 || len(j.Entries) != 1 || j.Entries[0].Version != "new" {
			t.Fatalf("full observation after expiry: %+v, %v", rescan, err)
		}
		if err := os.Remove(filepath.Join(env.Home, "expire-cursor")); err != nil {
			t.Fatal(err)
		}
		put("pin-answer", answer)
	})
	// The scan cannot prove legacy exclusion when it reaches its read limit.
	initial, err := os.ReadDir(filepath.Join(env.Home, microsoftDir))
	if err != nil {
		t.Fatal(err)
	}
	for i := 0; i <= microsoftPinLegacyScanLimit-len(initial); i++ {
		put(filepath.Join(microsoftDir, fmt.Sprintf("extra-%04d", i)), "fixture")
	}
	if _, got, err := read(t.Context(), &binding); got != nil || !errors.Is(err, errMicrosoftPinScanLimit) {
		t.Fatalf("truncated legacy inventory: %v, %v", got, err)
	}
	if err := os.Remove(filepath.Join(env.Home, microsoftDir, "extra-0000")); err != nil {
		t.Fatal(err)
	}
	if _, _, err := read(t.Context(), &binding); err != nil {
		t.Fatal("an exactly-full but complete enumeration must be usable", err)
	}
	if err := os.Remove(filepath.Join(env.Home, microsoftDir, "extra-0001")); err != nil {
		t.Fatal(err)
	}
	// A first pass with just one file (not ready) must already exclude the drive.
	put(microsoftWork(legacy, "onedrive")+"/unfinished.path1.lst", "not finished")
	if _, got, err := read(t.Context(), &binding); got != nil || !errors.Is(err, errMicrosoftPinLegacy) {
		t.Fatalf("legacy overlap: %v, %v", got, err)
	}
}

func TestMicrosoftPinInitialCopyNativeHandoff(t *testing.T) {
	for _, scenario := range []string{"stable", "changed-after-transfer", "interrupted-publication"} {
		t.Run(scenario, func(t *testing.T) {
			change, retry := scenario == "changed-after-transfer", scenario == "interrupted-publication"
			env := microsoftEnv(t)
			m := syntheticMicrosoft(t, "person@example.test", "")
			login := msLogin(t, m, env, "")
			key, err := login.Wait(t.Context())
			if err != nil {
				t.Fatal(err)
			}
			if err := login.Commit(t.Context(), key); err != nil {
				t.Fatal(err)
			}
			slot := msmcp.NewServer(nil, msmcp.Options{})
			m.mux = slot
			ctx, cancel := context.WithCancel(t.Context())
			done := make(chan error, 1)
			go func() { done <- slot.Serve(ctx, env.Home) }()
			t.Cleanup(func() { cancel(); <-done })
			select {
			case <-slot.Serving():
			case <-time.After(5 * time.Second):
				t.Fatal("MCP slot did not start")
			}
			adapter := filepath.Join(env.Home, "pin-adapter")
			mutate := ":"
			if change {
				mutate = `touch "$HOME/changed"`
			}
			if retry {
				mutate = `
[ ! -e "$HOME/download-started" ]
touch "$HOME/download-started"
while [ ! -e "$HOME/download-go" ]; do sleep 0.02; done
`
			}
			script := `#!/bin/sh
set -eu
[ -f "$MS365_MCP_TOKEN_CACHE_PATH" ]
case "$1" in
pin-libraries)
  cat >/dev/null
  echo '{"state":"ok","local_account_id":"` + testObjectID + `","choices":[{"id":"primary-drive","name":"OneDrive","service":"onedrive"},{"id":"library-drive","name":"Team / Documents","service":"sharepoint"}],"limited":true}' ;;
pin-browse)
  request=$(cat)
  case "$request" in
    *'"drive_id":"primary-drive"'*'"folder_id":"selected"'*)
      echo '{"state":"ok","local_account_id":"` + testObjectID + `","choices":[]}' ;;
    *'"drive_id":"primary-drive"'*)
      echo '{"state":"ok","local_account_id":"` + testObjectID + `","choices":[{"id":"selected","name":"Projects"}]}' ;;
    *) exit 1 ;;
  esac ;;
pin-inventory)
  cat >/dev/null
  version=v1
  if [ -e "$HOME/changed" ]; then version=v2; fi
  printf '{"state":"ok","local_account_id":"` + testObjectID + `","root_id":"root","delta_link":"https://graph.microsoft.com/v1.0/drives/primary-drive/root/delta?token=finished","records":[{"id":"root","kind":2},{"id":"selected","parent_id":"root","kind":2},{"id":"file","parent_id":"selected","kind":1,"name":"File.txt","etag":"%s","size":3}]}\n' "$version" ;;
pin-download)
  IFS= read -r request
  case "$request" in *'"item_id":"file"'*'"size":"3"'*) ;; *) exit 1 ;; esac
  printf 'READY\n'
  IFS= read -r go
  [ "$go" = GO ]
  ` + mutate + `
  case "$request" in
    *'"etag":"v2"'*) printf 'DATA\nnewOK\n' ;;
    *) printf 'DATA\nxyzOK\n' ;;
  esac ;;
*) exit 1 ;;
esac
`
			if err := os.WriteFile(adapter, []byte(script), 0700); err != nil {
				t.Fatal(err)
			}
			env.Config.Tools["microsoft-native"] = adapter
			q, err := m.microsoftPinQuote(ctx, env, key, "primary-drive", "selected", nil, microsoftPinSharedDisk)
			if err != nil || q.plan.files != 1 || q.plan.bytes != 3 || q.additional < q.plan.bytes || q.room < q.additional {
				t.Fatalf("bad quote: %+v, %v", q, err)
			}
			c := New(env, []Entry{m}, nil)
			c.pinPolicy, c.pinContext = microsoftPinSharedDisk, ctx
			t.Cleanup(c.Stop)
			roots, err := c.browseMicrosoftPin(ctx, key, "")
			if err != nil || len(roots.Folders) != 2 || roots.Selected != nil || !roots.Limited {
				t.Fatalf("root choices: %+v, %v", roots, err)
			}
			var oneDrive string
			for _, root := range roots.Folders {
				if root.Service == "onedrive" {
					oneDrive = root.Choice
				}
			}
			if _, err := c.quoteMicrosoftPin(ctx, key, oneDrive); !errors.Is(err, errMicrosoftPinChanged) {
				t.Fatal("accepted a library root instead of an ordinary folder", err)
			}
			if _, err := c.browseMicrosoftPin(ctx, key, "primary-drive"); !errors.Is(err, errMicrosoftPinChanged) {
				t.Fatal("accepted a raw Graph ID", err)
			}
			m.native.Lock()
			_, busy := c.browseMicrosoftPin(ctx, key, oneDrive)
			m.native.Unlock()
			if !errors.Is(busy, errMicrosoftPinIncomplete) {
				t.Fatal("expected native contention", busy)
			}
			page, err := c.browseMicrosoftPin(ctx, key, oneDrive)
			if err != nil || len(page.Folders) != 1 || page.Folders[0].Name != "Projects" || page.Folders[0].Choice == "selected" {
				t.Fatalf("folder choices: %+v, %v", page, err)
			}
			opened, err := c.browseMicrosoftPin(ctx, key, page.Folders[0].Choice)
			if err != nil || opened.Selected == nil || opened.Selected.Name != "Projects" || len(opened.Folders) != 0 {
				t.Fatalf("selected folder: %+v, %v", opened, err)
			}
			if _, err := c.quoteMicrosoftPin(ctx, key, page.Folders[0].Choice); !errors.Is(err, errMicrosoftPinChanged) {
				t.Fatal("accepted a choice from a stale page", err)
			}
			if _, err := c.quoteMicrosoftPin(ctx, microsoftName("other@example.test", testTenant), opened.Selected.Choice); !errors.Is(err, errMicrosoftPinChanged) {
				t.Fatal("accepted a choice for a different connection", err)
			}
			offer, err := c.quoteMicrosoftPin(ctx, key, opened.Selected.Choice)
			if err != nil || offer.Confirm == "" || offer.Files != 1 || offer.Bytes != 3 {
				t.Fatalf("catalog offer: %+v, %v", offer, err)
			}
			if err := c.confirmMicrosoftPinChoice(ctx, key, offer.Confirm); err != nil {
				t.Fatal(err)
			}
			if err := c.confirmMicrosoftPinChoice(ctx, key, offer.Confirm); !errors.Is(err, errMicrosoftPinChanged) {
				t.Fatal("confirmation was not consumed", err)
			}
			job := c.pinJobs[key]
			dest := filepath.Join(env.Home, "cloud", q.destination)
			if retry {
				deadline := time.Now().Add(5 * time.Second)
				for {
					_, err := os.Stat(filepath.Join(env.Home, "download-started"))
					if err == nil {
						break
					}
					if time.Now().After(deadline) {
						t.Fatal("download did not start", err)
					}
					time.Sleep(10 * time.Millisecond)
				}
				view, err := c.microsoftPinLifecycle(key)
				if err != nil || view.Phase != "copying" || view.Copy == nil || *view.Copy != (microsoftPinCopyProgress{Total: 1}) || view.Transaction != "" {
					t.Fatalf("copy in flight: %+v, %v", view, err)
				}
				if err := os.Mkdir(dest, 0700); err != nil {
					t.Fatal(err)
				}
				if err := os.WriteFile(filepath.Join(env.Home, "download-go"), nil, 0600); err != nil {
					t.Fatal(err)
				}
				select {
				case <-job.done:
					if !errors.Is(job.err, unix.EEXIST) {
						t.Fatal("publication did not stop at the occupied name", job.err)
					}
				case <-time.After(5 * time.Second):
					t.Fatal("copy did not stop")
				}
				view, err = c.microsoftPinLifecycle(key)
				if err != nil || view.Phase != "waiting" || view.Transaction == "" {
					t.Fatalf("paused copy: %+v, %v", view, err)
				}
				if err := c.retryMicrosoftPinCopy(ctx, key, microsoftPinChoiceToken()); !errors.Is(err, errMicrosoftPinChanged) {
					t.Fatal("stale transaction resumed", err)
				}
				if err := os.Remove(dest); err != nil {
					t.Fatal(err)
				}
				if err := c.retryMicrosoftPinCopy(ctx, key, view.Transaction); err != nil {
					t.Fatal(err)
				}
				job = c.pinJobs[key]
			}
			select {
			case <-job.copied:
				if change {
					t.Fatal("changed snapshot published")
				}
			case <-job.done:
				err = job.err
			case <-time.After(5 * time.Second):
				t.Fatal("catalog pin copy did not settle")
			}
			if change {
				if !errors.Is(err, errMicrosoftPinChanged) {
					t.Fatal("metadata changed but copy did not fail", err)
				}
				if _, err := os.Lstat(dest); !errors.Is(err, os.ErrNotExist) {
					t.Fatal("stale snapshot published", err)
				}
				return
			}
			if err != nil {
				t.Fatal(err)
			}
			local := filepath.Join(dest, "File.txt")
			microsoftPinTestAssertBytes(t, local, "xyz")
			if retry {
				progress := job.progress.Load()
				if progress == nil || *progress != (microsoftPinCopyProgress{Staged: 1, Total: 1}) {
					t.Fatal("verified stage was not counted on resume", progress)
				}
				return
			}
			// Run the next read pass under a fresh lease without waiting for
			// the periodic timer. The real Go/native handoff sees v2, and the
			// observations, live bytes and common version must agree.
			job.cancel()
			<-job.done
			if err := os.WriteFile(filepath.Join(env.Home, "changed"), nil, 0o600); err != nil {
				t.Fatal(err)
			}
			home, err := microsoftPinOpenHome(env.Home)
			if err != nil {
				t.Fatal(err)
			}
			defer unix.Close(home)
			state, err := microsoftPinState(home, key, false)
			if err != nil {
				t.Fatal(err)
			}
			defer unix.Close(state)
			j, err := microsoftPinReadJournal(state)
			if err != nil {
				t.Fatal(err)
			}
			var obs microsoftPinObservation
			if err := m.microsoftPinReadPass(ctx, env, key, microsoftPinConfirm(q), microsoftPinSharedDisk, home, state, j, &obs, nil); err != nil {
				t.Fatal(err)
			}
			common, err := microsoftPinReadRefresh(state, microsoftPinCommonName("file"), j.Nonce)
			if err != nil || len(obs.Entries) != 1 || common.Entry != obs.Entries[0] || common.Entry.Version != "v2" {
				t.Fatal("read pass did not checkpoint v2", common, err)
			}
			microsoftPinTestAssertBytes(t, local, "new")
			microsoftPinTestAssertBytes(t, filepath.Join(env.Home, microsoftPinStateRel(key), common.retainedName()), "xyz")
		})
	}
}

func TestMicrosoftPinInventoryDoesNotWaitBehindNativeWriter(t *testing.T) {
	m := &microsoft{}
	m.native.Lock()
	defer m.native.Unlock()
	result := make(chan error, 1)
	go func() {
		_, _, err := m.microsoftPinInventory(t.Context(), Env{}, testName, "drive", "folder", nil)
		result <- err
	}()
	select {
	case err := <-result:
		if !errors.Is(err, errMicrosoftPinIncomplete) {
			t.Fatal("busy inventory error", err)
		}
	case <-time.After(time.Second):
		t.Fatal("inventory blocked behind the native writer")
	}
}
