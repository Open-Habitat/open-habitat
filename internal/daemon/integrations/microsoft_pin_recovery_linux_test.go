package integrations

import (
	"encoding/json"
	"errors"
	"io"
	"os"
	"path/filepath"
	"strings"
	"testing"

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
		if _, err := c.archiveMicrosoftPin(t.Context(), key, status.Transaction); !errors.Is(err, errMicrosoftPinStopPending) {
			t.Fatal("archived a published folder", err)
		}
	}
	delete(c.pinJobs, key)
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
	job := &microsoftPinJob{cancel: func() {}, done: make(chan struct{}), copied: make(chan struct{}), err: errMicrosoftPinChanged}
	close(job.done)
	c := New(Env{Home: f.home}, nil, nil)
	c.pinPolicy = microsoftPinSharedDisk
	c.pinJobs = map[string]*microsoftPinJob{f.quote.key: job}
	view, err := c.microsoftPinLifecycle(f.quote.key)
	if err != nil || view.Phase != "invalidated" || !view.Archive {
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
