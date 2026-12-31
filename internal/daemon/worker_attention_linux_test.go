//go:build linux

package daemon

import (
	"encoding/json"
	"testing"
	"time"
)

func attentionRun(t *testing.T, data string) nativeSpinoff {
	t.Helper()
	var r nativeSpinoff
	if err := json.Unmarshal([]byte(data), &r); err != nil {
		t.Fatal(err)
	}
	return r
}

func TestWorkerAttentionObservations(t *testing.T) {
	now := parseStamp("2026-12-29T12:00:00Z")
	a := attentionRun(t, `{"run_id":"a","status":"running","title":"Packager","open_ask":{"state":"open","ask_id":1,"asked_at":"2026-12-29T11:59:00Z","expires_at":"2026-12-29T12:07:00Z"}}`)
	b := attentionRun(t, `{"run_id":"b","status":"running","title":"Checker","open_ask":{"state":"open","ask_id":2,"asked_at":"2026-12-29T11:59:00Z","expires_at":"2026-12-29T12:01:00Z"}}`)
	passed := attentionRun(t, `{"run_id":"c","status":"running","title":"Passed on","open_ask":{"state":"escalated","ask_id":3,"asked_at":"2026-12-29T11:59:00Z","expires_at":"2026-12-29T12:01:00Z"}}`)
	resident := attentionRun(t, `{"run_id":"d","status":"running","attention_required":true,"resident":{"name":"helper","round_state":"waiting"}}`)
	offer := handoffOffers{Offer: &handoffOffer{handoffOfferRequest: handoffOfferRequest{Key: "offer"}}}
	isNew := func(nativeSpinoff) bool { return true }
	input := now.Add(-time.Hour)

	ordinary := chooseWorkerAttention(now, input, offer, []nativeSpinoff{a, b}, map[string]bool{"b": true}, isNew)
	var sample workerAttentionSample
	if sample = sample.next(ordinary, now); ordinary.Title != "Packager" || sample.ready.Key != "" {
		t.Fatalf("nonurgent or covered worker raised at first look: %+v %+v", ordinary, sample)
	}
	if sample = sample.next(ordinary, now.Add(time.Minute)); sample.ready.Key != ordinary.Key {
		t.Fatalf("persistent uncovered worker did not raise: %+v", sample)
	}
	urgent := chooseWorkerAttention(now, input, offer, []nativeSpinoff{a, b, passed, resident}, nil, isNew)
	if first := (workerAttentionSample{}).next(urgent, now); urgent.Title != "Checker" || urgent.Others != 1 || first.ready.Key != urgent.Key {
		t.Fatalf("urgent question must raise once, count peers and exclude helpers and passed-on questions: %+v %+v", urgent, first)
	}
	if next := sample.next(urgent, now); next.ready.Title != "Checker" || next.ready.Key != sample.ready.Key {
		t.Fatalf("new reason changed an existing episode's sound key: %+v", next)
	}
	if afterWrite := chooseWorkerAttention(now, now.Add(-5*time.Second), handoffOffers{}, []nativeSpinoff{a, b}, nil, isNew); afterWrite.Key != "" {
		t.Fatalf("a prompt after the ask must clear it: %+v", afterWrite)
	}
	b.OpenAsk.State, b.Status = "expired", "done"
	got := chooseWorkerAttention(now.Add(2*time.Minute), input, offer, []nativeSpinoff{b}, nil, isNew)
	if next := sample.next(got, now); got.Kind != "finished" || next.ready.Key != sample.ready.Key {
		t.Fatalf("expired question did not fall back to the outcome in the same episode: %+v %+v", got, next)
	}
	if old := chooseWorkerAttention(now, input, offer, []nativeSpinoff{b}, nil, func(nativeSpinoff) bool { return false }); old.Key != "" {
		t.Fatalf("an old or unproved result claimed the person's turn: %+v", old)
	}
	if none := chooseWorkerAttention(now, input, handoffOffers{}, []nativeSpinoff{b}, nil, isNew); none.Key != "" {
		t.Fatalf("ended worker raised a conversation without a handoff: %+v", none)
	}
}

func TestWorkerAttentionCoverageDoesNotTreatUnknownAsUncovered(t *testing.T) {
	inv := processInventory{Availability: "available", ForegroundRunIDs: []string{"foreground"}, Processes: []processRecord{
		{Status: "running", RunIDs: []string{"non-waking"}, runIDsKnown: true},
		{Status: "exited", RunIDs: []string{"ended"}},
	}}
	covered, ok := workerWaitCoverage(inv)
	if !ok || !covered["foreground"] || !covered["non-waking"] || covered["ended"] {
		t.Fatalf("coverage followed notification preference or old waits: %v %v", covered, ok)
	}
	inv.Processes[0].runIDsKnown = false
	if _, ok := workerWaitCoverage(inv); ok {
		t.Fatal("an unreadable live process may still be waiting for the worker")
	}
}
