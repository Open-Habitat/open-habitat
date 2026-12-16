package integrations

import (
	"encoding/json"
	"errors"
	"io"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"

	"golang.org/x/sys/unix"
)

func TestMicrosoftPinArchiveWithoutMovingKeptFiles(t *testing.T) {
	f, _, state, j, _ := microsoftPinTestRefresh(t)
	c := New(Env{Home: f.home}, nil, nil)
	c.pinPolicy = microsoftPinSharedDisk
	key := f.quote.key
	p := microsoftPinConfirm(f.quote)
	if err := microsoftPinLinkComplete(state, microsoftPinConfirmed, func(f *os.File) error {
		return json.NewEncoder(f).Encode(p)
	}); err != nil {
		t.Fatal(err)
	}
	transaction := p.Transaction
	last := time.Now().UTC().Truncate(time.Second)
	summary := microsoftPinPassSummary{Pending: 1, PendingFiles: []microsoftPinPendingFile{{Path: "Example.txt", Reason: "local_only"}}}
	if err := microsoftPinWriteStatus(state, microsoftPinStatusRecord{transaction, last, last, summary}); err != nil {
		t.Fatal(err)
	}
	if _, err := microsoftPinReadStatus(state, microsoftPinChoiceToken()); !errors.Is(err, errMicrosoftPinLocal) {
		t.Fatal("accepted status from another transaction", err)
	}
	if transaction == microsoftPinConfirm(f.quote).Transaction {
		t.Fatal("the same quote creates a fresh transaction")
	}
	if _, err := c.archiveMicrosoftPin(t.Context(), key, transaction); !errors.Is(err, errMicrosoftPinStopPending) {
		t.Fatal("archive bypassed a held lease", err)
	}
	if err := unix.Flock(state, unix.LOCK_UN); err != nil {
		t.Fatal(err)
	}
	if _, err := c.archiveMicrosoftPin(t.Context(), key, transaction); !errors.Is(err, errMicrosoftPinStopPending) {
		t.Fatal("an active pin was archivable", err)
	}
	for _, staleJob := range []bool{false, true} {
		if staleJob {
			// An earlier copy job was recorded as invalidated, but disk
			// now proves the copy was published by the lease holder.
			job := &microsoftPinJob{done: make(chan struct{}), copied: make(chan struct{}), err: errMicrosoftPinChanged}
			close(job.done)
			c.pinJobs = map[string]*microsoftPinJob{key: job}
		}
		status, err := c.microsoftPinLifecycle(key)
		if err != nil || status.Phase != "published" || status.Archive {
			t.Fatalf("published without a live worker: %+v, %v", status, err)
		}
		if !status.Historical || !status.LastPass.Equal(last) || status.microsoftPinPassSummary == nil || status.Pending != 1 || len(status.PendingFiles) != 1 || status.PendingFiles[0] != summary.PendingFiles[0] {
			t.Fatalf("last check did not survive worker loss: %+v", status)
		}
		if _, err := c.archiveMicrosoftPin(t.Context(), key, status.Transaction); !errors.Is(err, errMicrosoftPinStopPending) {
			t.Fatal("archived a published folder", err)
		}
	}
	delete(c.pinJobs, key)
	failedObservation := microsoftPinPassSummary{complete: true, Pending: 1, PendingFiles: []microsoftPinPendingFile{{Path: "Reports", Reason: "blocked"}}}
	job := &microsoftPinJob{done: make(chan struct{}), copied: make(chan struct{})}
	close(job.copied)
	job.recordPass(state, transaction, errMicrosoftPinStructurePending, &failedObservation)
	// An incomplete scan cannot replace usable details with a false zero.
	job.recordPass(state, transaction, errMicrosoftPinIncomplete, &microsoftPinPassSummary{})
	if got := job.health.Load(); got.issue != "retry" || got.record.Pending != 1 || got.record.PendingFiles[0].Path != "Reports" {
		t.Fatalf("failed scan erased completed observation: %+v", got)
	}
	c.pinJobs = map[string]*microsoftPinJob{key: job}
	if active, err := c.microsoftPinLifecycle(key); err != nil || !active.Retrying || active.Issue != "retry" {
		t.Fatalf("running retry not reported: %+v, %v", active, err)
	}
	if err := microsoftPinLinkComplete(state, microsoftPinCreateSent, func(*os.File) error { return nil }); err != nil {
		t.Fatal(err)
	}
	if unknown, err := c.microsoftPinLifecycle(key); err != nil || unknown.Retrying || !unknown.Uncertain || !unknown.CanCheck {
		t.Fatalf("uncertain upload should offer read-back, not claim a retry: %+v, %v", unknown, err)
	}
	if err := microsoftPinUnlinkPrivate(state, microsoftPinCreateSent); err != nil {
		t.Fatal(err)
	}
	job.err = errMicrosoftPinIncomplete
	close(job.done)
	if failed, err := c.microsoftPinLifecycle(key); err != nil || failed.Retrying || failed.Issue != "retry" {
		t.Fatalf("stopped job shown as retrying: %+v, %v", failed, err)
	}
	delete(c.pinJobs, key)
	fresh, err := c.microsoftPinLifecycle(key)
	if err != nil || fresh.Retrying || !fresh.Historical || !fresh.LastPass.Equal(last) || !fresh.ObservedAt.After(last) || fresh.PendingFiles[0].Path != "Reports" {
		t.Fatalf("failed pass lost completed observation or last success: %+v, %v", fresh, err)
	}
	if err := unix.Renameat(state, microsoftPinConfirmed, state, microsoftPinDetached); err != nil {
		t.Fatal(err)
	}
	if err := microsoftPinWriteStop(state, microsoftPinStopping, microsoftPinStopKeep); err != nil {
		t.Fatal(err)
	}
	paused, err := c.microsoftPinLifecycle(key)
	if err != nil || paused.Phase != "stopping" || paused.Issue != "pending" || paused.StopMode != microsoftPinStopKeep || paused.Transaction != transaction {
		t.Fatalf("detached stop without a worker: %+v, %v", paused, err)
	}
	if err := unix.Renameat(state, microsoftPinStopping, state, microsoftPinStopped); err != nil {
		t.Fatal(err)
	}
	view, err := c.microsoftPinLifecycle(key)
	if err != nil || view.Phase != "stopped" || !view.Archive || view.Destination != "~/cloud/"+f.quote.destination {
		t.Fatalf("stopped view: %+v, %v", view, err)
	}
	if _, err := c.archiveMicrosoftPin(t.Context(), key, "stale"); !errors.Is(err, errMicrosoftPinChanged) {
		t.Fatal("an earlier dialog archived this transaction", err)
	}
	archive, err := c.archiveMicrosoftPin(t.Context(), key, view.Transaction)
	if err != nil || !strings.HasPrefix(archive, "~/"+microsoftPinStateBase+"/archive-") {
		t.Fatalf("archive: %q, %v", archive, err)
	}
	if _, err := os.Stat(filepath.Join(f.home, strings.TrimPrefix(archive, "~/"), microsoftPinReady)); err != nil {
		t.Fatal("journal not preserved", err)
	}
	if view, err := c.microsoftPinLifecycle(key); err != nil || view.Phase != "none" {
		t.Fatalf("slot not released: %+v, %v", view, err)
	}
	// The next daemon has never seen the archive response.
	restarted := New(Env{Home: f.home}, nil, nil)
	restarted.pinPolicy = microsoftPinSharedDisk
	if archives, err := restarted.listMicrosoftPinArchives(key); err != nil || archives.More || len(archives.Items) != 1 || archives.Items[0].Directory != archive {
		t.Fatalf("archive not rediscovered: %+v, %v", archives, err)
	}
	if err := os.WriteFile(filepath.Join(f.home, strings.TrimPrefix(archive, "~/"), microsoftPinDetached), []byte("unreadable confirmation"), 0600); err != nil {
		t.Fatal(err)
	}
	if archives, err := restarted.listMicrosoftPinArchives(key); err != nil || len(archives.Items) != 1 || archives.Items[0] != (microsoftPinArchiveView{Directory: archive}) {
		t.Fatalf("unreadable metadata hid the recovery directory: %+v, %v", archives, err)
	}
	other := "other@example.test~00000000-0000-4000-8000-0000000000bb"
	if archives, err := restarted.listMicrosoftPinArchives(other); err != nil || len(archives.Items) != 0 {
		t.Fatalf("archive listed under another connection: %+v, %v", archives, err)
	}
	live := filepath.Join(f.dest, j.Entries[1].Path)
	if err := os.WriteFile(live, []byte("kept edit"), 0600); err != nil {
		t.Fatal(err)
	}
	q, err := microsoftPinQuoteRoom(t.Context(), f.home, key, f.quote.binding, f.quote.plan, microsoftPinSharedDisk)
	if err != nil || q.destination == f.quote.destination || !microsoftPinValidDestination(key, q.destination) {
		t.Fatalf("safe new destination: %q, %v", q.destination, err)
	}
	f.quote = q
	if err := f.run(t.Context(), microsoftPinTestDownload, func(publish func() error) error { return publish() }); err != nil {
		t.Fatal(err)
	}
	microsoftPinTestAssertBytes(t, live, "kept edit")
	if _, err := os.Stat(filepath.Join(f.home, "cloud", q.destination, j.Entries[1].Path)); err != nil {
		t.Fatal("fresh copy not published", err)
	}
}

func TestMicrosoftPinArchiveWaitingReusePreservesMovedEdit(t *testing.T) {
	f := microsoftPinTestCopy(t)
	source, receipt := microsoftPinTestFetched(t, f, "abc")
	f.quote.reuse = map[string]microsoftFetchReceipt{"file": receipt}
	editor, err := os.OpenFile(source, os.O_WRONLY, 0)
	if err != nil {
		t.Fatal(err)
	}
	defer editor.Close()
	if err := f.run(t.Context(), microsoftPinTestDownload, func(func() error) error {
		if _, err := editor.WriteString("edit"); err != nil {
			t.Fatal(err)
		}
		return errMicrosoftPinLocal
	}); !errors.Is(err, errMicrosoftPinLocal) {
		t.Fatal(err)
	}
	stage := filepath.Base(f.stage(t))
	// The original name was reused by another editor. Archiving must not
	// overwrite it, and the moved inode still needs to be discoverable.
	if err := os.WriteFile(source, []byte("new"), 0600); err != nil {
		t.Fatal(err)
	}
	home, err := microsoftPinOpenHome(f.home)
	if err != nil {
		t.Fatal(err)
	}
	defer unix.Close(home)
	state, err := microsoftPinStateDir(home, f.quote.key, false)
	if err != nil {
		t.Fatal(err)
	}
	defer unix.Close(state)
	if err := microsoftPinLinkComplete(state, microsoftPinConfirmed, func(fw *os.File) error {
		return json.NewEncoder(fw).Encode(microsoftPinConfirm(f.quote))
	}); err != nil {
		t.Fatal(err)
	}
	if err := microsoftPinSaveCopyIssue(state, "attention"); err != nil {
		t.Fatal(err)
	}
	c := New(Env{Home: f.home}, nil, nil)
	c.pinPolicy = microsoftPinSharedDisk
	view, err := c.microsoftPinLifecycle(f.quote.key)
	if err != nil || view.Phase != "waiting" || view.Issue != "attention" || !view.Archive {
		t.Fatalf("waiting reuse has no recovery route: %+v, %v", view, err)
	}
	archive, err := c.archiveMicrosoftPin(t.Context(), f.quote.key, view.Transaction)
	if err != nil {
		t.Fatal(err)
	}
	for path, want := range map[string]string{
		source: "new",
		filepath.Join(f.home, strings.TrimPrefix(archive, "~/"), stage, "Sub", "Work.txt"): "edit",
	} {
		if data, err := os.ReadFile(path); err != nil || string(data) != want {
			t.Fatalf("recovery changed a local version: %q, %v", data, err)
		}
	}
}

func TestMicrosoftPinArchiveInvalidatedStage(t *testing.T) {
	f := microsoftPinTestCopy(t)
	// The staged bytes reached disk, but the final cloud recheck refused
	// publication. Keep the exact partial state without replaying the copy.
	err := f.run(t.Context(), microsoftPinTestDownload, func(func() error) error { return errMicrosoftPinChanged })
	if !errors.Is(err, errMicrosoftPinChanged) {
		t.Fatal("expected refused recheck", err)
	}
	stage := filepath.Base(f.stage(t))
	home, err := microsoftPinOpenHome(f.home)
	if err != nil {
		t.Fatal(err)
	}
	defer unix.Close(home)
	state, err := microsoftPinStateDir(home, f.quote.key, false)
	if err != nil {
		t.Fatal(err)
	}
	defer unix.Close(state)
	if err := microsoftPinLinkComplete(state, microsoftPinConfirmed, func(fw *os.File) error {
		return json.NewEncoder(fw).Encode(microsoftPinConfirm(f.quote))
	}); err != nil {
		t.Fatal(err)
	}
	if err := microsoftPinSaveCopyIssue(state, "space"); err != nil {
		t.Fatal(err)
	}
	c := New(Env{Home: f.home}, nil, nil)
	c.pinPolicy = microsoftPinSharedDisk
	view, err := c.microsoftPinLifecycle(f.quote.key)
	if err != nil || view.Phase != "waiting" || view.Issue != "space" {
		t.Fatalf("copy issue lost after restart: %+v, %v", view, err)
	}
	if err := microsoftPinSaveCopyIssue(state, "changed"); err != nil {
		t.Fatal(err)
	}
	view, err = c.microsoftPinLifecycle(f.quote.key)
	if err != nil || view.Phase != "invalidated" || view.Issue != "changed" || !view.Archive {
		t.Fatalf("invalidated view: %+v, %v", view, err)
	}
	archive, err := c.archiveMicrosoftPin(t.Context(), f.quote.key, view.Transaction)
	if err != nil {
		t.Fatal(err)
	}
	if _, err := microsoftPinWorkConfirmation(state); !errors.Is(err, unix.ENOENT) {
		t.Fatal("an archived stage still authorizes a copy", err)
	}
	j, err := microsoftPinReadJournal(state)
	if err != nil {
		t.Fatal(err)
	}
	p := filepath.Join(f.home, strings.TrimPrefix(archive, "~/"), stage, j.Entries[1].Path)
	file, err := os.Open(p)
	if err != nil {
		t.Fatal("stage not recoverable", err)
	}
	defer file.Close()
	got, err := io.ReadAll(file)
	if err != nil || len(got) == 0 {
		t.Fatal("stage bytes missing", err)
	}
	if _, err := os.Stat(f.dest); !errors.Is(err, os.ErrNotExist) {
		t.Fatal("invalidated tree was published", err)
	}
}
