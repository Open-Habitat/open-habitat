//go:build linux

package provision

import (
	"path/filepath"
	"testing"
)

func TestWriterPublicationIsSeparateFromReadiness(t *testing.T) {
	w, host := writerFixture(t)
	var published []string
	w.Published = func(user string) { published = append(published, user) }
	host.readyErr = true
	reply := handle(w, "ensure", "42", "carol")
	if reply.Route != nil || len(published) != 1 || published[0] != "carol" {
		t.Fatalf("publication and readiness conflated: %+v, %v", reply, published)
	}
}

func TestWriterPreReservationGuardDiagnostic(t *testing.T) {
	for _, tc := range []struct {
		name, fail, stage, candidate, ledger, refused string
		occupied, poolFull                            bool
		want                                          Failure
		uidProbes                                     int
	}{
		{name: "host error", fail: "available", stage: "availability_error", want: Drift},
		// An occupied name is answered by one name probe, never by walking
		// the UID pool, and the reply names it for the gateway's journal.
		{name: "host occupied", occupied: true, stage: "name_occupied", want: NameCollision, refused: "carol"},
		{name: "pool full", poolFull: true, stage: "no_available_binding", want: UIDsExhausted, uidProbes: 3},
		{name: "companion suffix", candidate: "Carol-Secrets", stage: "name_reserved_suffix", want: NameCollision, refused: "carol-secrets"},
		{name: "bound to another person", ledger: `{"version":1,"generation":7,"bindings":[{"id":"43","uid":2100,"username":"carol"}]}`, stage: "name_bound", want: NameCollision, refused: "carol"},
		{name: "allowlist denial", want: Denied},
	} {
		t.Run(tc.name, func(t *testing.T) {
			w, h := writerFixture(t)
			h.fail = tc.fail
			if tc.occupied {
				h.occupied["carol"] = true
			}
			if tc.poolFull {
				for uid := w.UIDMin; uid <= w.UIDMax; uid++ {
					h.uids[uid] = true
				}
			}
			if tc.ledger != "" {
				put(t, w.Dir, "bindings.json", tc.ledger)
			}
			var stages []string
			w.GuardEvent = func(stage string) { stages = append(stages, stage) }
			id := "42"
			if tc.want == Denied {
				id = "43"
			}
			candidate := "carol"
			if tc.candidate != "" {
				candidate = tc.candidate
			}
			r := handle(w, "ensure", id, candidate)
			if r.Failure != tc.want || r.Route != nil || r.Name != tc.refused {
				t.Fatalf("reply: %+v", r)
			}
			if tc.stage == "" && len(stages) != 0 || tc.stage != "" && (len(stages) != 1 || stages[0] != tc.stage) {
				t.Fatalf("guard stages: %v", stages)
			}
			if h.uidProbes != tc.uidProbes {
				t.Fatalf("uid probes: %d, want %d", h.uidProbes, tc.uidProbes)
			}
			if !fileAbsent(filepath.Join(w.Dir, "pending.json")) {
				t.Fatal("pre-reservation guard wrote pending state")
			}
			// What the broker writes, the gateway's client accepts.
			if b, err := EncodeReply(r); err != nil {
				t.Fatalf("encode: %v", err)
			} else if back, err := ParseReply(b); err != nil || back.Name != tc.refused {
				t.Fatalf("parse: %+v %v", back, err)
			}
		})
	}
}

// Only a name collision may name an account, and only with a valid Unix
// name: the gateway logs the field, so nothing else may ride in it.
func TestReplyNameOnlyOnCollision(t *testing.T) {
	for _, raw := range []string{
		`{"version":1,"failure":"denied","name":"carol"}`,
		`{"version":1,"failure":"uids_exhausted","name":"carol"}`,
		`{"version":1,"failure":"name_collision","name":""}`,
		`{"version":1,"failure":"name_collision","name":"../etc"}`,
		`{"version":1,"failure":"name_collision","name":"Carol"}`,
		`{"version":1,"route":{"uid":2100,"username":"carol","socket":"/run/open-habitat/users/carol/daemon.sock"},"generation":1,"epoch":1,"name":"carol"}`,
	} {
		if _, err := ParseReply([]byte(raw)); err == nil {
			t.Fatalf("accepted %s", raw)
		}
	}
	if r, err := ParseReply([]byte(`{"version":1,"failure":"name_collision","name":"carol"}`)); err != nil || r.Name != "carol" {
		t.Fatalf("collision reply: %+v %v", r, err)
	}
}
