//go:build linux

package main

import (
	"encoding/json"
	"net/http"
	"sync"
	"time"

	"github.com/open-habitat/open-habitat/internal/gateway"
)

// accountResourcesFixture puts the synthetic gateway's own-work reply into
// named states for the browser lab. All numbers and identities are invented
// and every 200 response uses the closed account-resources.schema.json shape.
type accountResourcesFixture struct {
	mu    sync.Mutex
	state string
}

func newAccountResourcesFixture() *accountResourcesFixture {
	return &accountResourcesFixture{state: "normal"}
}

type arLabGroup struct {
	Kind      string         `json:"kind"`
	AgentID   *string        `json:"agent_id"`
	RunID     *string        `json:"run_id"`
	Processes []arLabProcess `json:"processes"`
}

type arLabProcess struct {
	PID                int     `json:"pid"`
	Program            string  `json:"program"`
	AgeSeconds         int64   `json:"age_seconds"`
	MemoryBytes        *uint64 `json:"memory_bytes"`
	CPUBP              *int    `json:"cpu_bp"`
	DiskBytesPerSecond *uint64 `json:"disk_bytes_per_second"`
}

type arLabReply struct {
	SchemaVersion  int          `json:"schema_version"`
	SampledAt      string       `json:"sampled_at"`
	Coverage       string       `json:"coverage"`
	Truncated      bool         `json:"truncated"`
	RemainderBytes *uint64      `json:"remainder_bytes"`
	Groups         []arLabGroup `json:"groups"`
}

func arLabTimestamp(t time.Time) string { return t.UTC().Format("2006-01-02T15:04:05.000Z") }

const (
	arNormalUsed = uint64(8) << 30 // server fixture normal: 16 GiB total - 8 GiB available
	arStep       = uint64(64) << 20
)

func arRound64(v uint64) uint64 {
	return ((v + arStep/2) / arStep) * arStep
}

func arUint(v uint64) *uint64 { return &v }
func arInt(v int) *int        { return &v }
func arString(v string) *string {
	return &v
}

func (f *accountResourcesFixture) reply(now time.Time) gateway.AccountResourcesFixtureReply {
	f.mu.Lock()
	state := f.state
	f.mu.Unlock()
	if state == "daemon_not_answering" {
		return gateway.AccountResourcesFixtureReply{Status: http.StatusServiceUnavailable}
	}
	stamp := arLabTimestamp(now)
	normal := []arLabGroup{
		{
			Kind: "conversation", AgentID: arString("pi:a1a1a1a1-0000-4000-8000-000000000001"), RunID: nil,
			Processes: []arLabProcess{
				{PID: 3401, Program: "pi", AgeSeconds: 2460, MemoryBytes: arUint(322122547), CPUBP: arInt(1000), DiskBytesPerSecond: arUint(0)},
				{PID: 3412, Program: "magick", AgeSeconds: 830, MemoryBytes: arUint(1717986918), CPUBP: arInt(14000), DiskBytesPerSecond: arUint(27000000)},
			},
		},
		{
			Kind: "conversation", AgentID: arString("pi:a1a1a1a1-0000-4000-8000-000000000002"), RunID: nil,
			Processes: []arLabProcess{
				{PID: 4102, Program: "pi", AgeSeconds: 940, MemoryBytes: arUint(322122547), CPUBP: arInt(1000), DiskBytesPerSecond: arUint(0)},
				{PID: 4120, Program: "python3", AgeSeconds: 606, MemoryBytes: arUint(1181116006), CPUBP: arInt(2000), DiskBytesPerSecond: arUint(7000000)},
			},
		},
		{
			Kind: "worker", AgentID: arString("pi:a1a1a1a1-0000-4000-8000-000000000001"), RunID: arString("01m00000000000000000000001"),
			Processes: []arLabProcess{
				{PID: 4230, Program: "cargo", AgeSeconds: 73, MemoryBytes: arUint(1610612736), CPUBP: arInt(13000), DiskBytesPerSecond: arUint(35000000)},
			},
		},
		{
			Kind: "unassociated", AgentID: nil, RunID: nil,
			Processes: []arLabProcess{
				{PID: 5310, Program: "ffmpeg", AgeSeconds: 12340, MemoryBytes: arUint(2952790016), CPUBP: arInt(7000), DiskBytesPerSecond: arUint(32000000)},
			},
		},
	}
	var reply arLabReply
	reply.SchemaVersion = 1
	reply.SampledAt = stamp
	reply.Coverage = "complete"
	reply.Groups = normal
	reply.RemainderBytes = arUint(268435456)
	switch state {
	case "unassociated":
		reply.Groups = []arLabGroup{{
			Kind: "unassociated", AgentID: nil, RunID: nil,
			Processes: []arLabProcess{
				{PID: 5310, Program: "ffmpeg", AgeSeconds: 12340, MemoryBytes: arUint(2952790016), CPUBP: arInt(7000), DiskBytesPerSecond: arUint(32000000)},
			},
		}}
	case "incomplete_sweep":
		reply.Coverage = "partial"
		reply.Truncated = true
		reply.RemainderBytes = nil
		reply.Groups = []arLabGroup{
			{
				Kind: "conversation", AgentID: arString("pi:a1a1a1a1-0000-4000-8000-000000000001"), RunID: nil,
				Processes: []arLabProcess{
					{PID: 3401, Program: "pi", AgeSeconds: 2460, MemoryBytes: arUint(322122547), CPUBP: nil, DiskBytesPerSecond: nil},
				},
			},
			{
				Kind: "unassociated", AgentID: nil, RunID: nil,
				Processes: []arLabProcess{
					{PID: 5310, Program: "unknown", AgeSeconds: 12340, MemoryBytes: nil, CPUBP: arInt(4000), DiskBytesPerSecond: arUint(32000000)},
				},
			},
		}
	case "hundreds":
		var memSum uint64
		groups := []arLabGroup{}
		programs := []string{"python3", "node", "sleep", "magick", "cargo", "ffmpeg"}
		for g := 0; g < 3; g++ {
			var agent *string
			var run *string
			kind := "conversation"
			if g == 0 {
				agent = arString("pi:a1a1a1a1-0000-4000-8000-000000000001")
			} else if g == 1 {
				agent = arString("pi:a1a1a1a1-0000-4000-8000-000000000002")
			} else {
				kind = "worker"
				agent = arString("pi:a1a1a1a1-0000-4000-8000-000000000001")
				run = arString("01m00000000000000000000001")
			}
			processes := make([]arLabProcess, 0, 100)
			for i := 0; i < 100; i++ {
				pid := 1000 + g*100 + i
				memory := uint64(8<<20 + i*1024)
				memSum += memory
				processes = append(processes, arLabProcess{
					PID: pid, Program: programs[(g+i)%len(programs)], AgeSeconds: int64(60 + i),
					MemoryBytes: arUint(memory), CPUBP: arInt(60 + i%30), DiskBytesPerSecond: arUint(uint64(i * 512)),
				})
			}
			groups = append(groups, arLabGroup{Kind: kind, AgentID: agent, RunID: run, Processes: processes})
		}
		reply.Groups = groups
		reply.RemainderBytes = arUint(arRound64(arNormalUsed - memSum))
	default:
		// Unknown states are refused by serve; the reply stays normal.
	}
	body, _ := json.Marshal(reply)
	return gateway.AccountResourcesFixtureReply{Body: body}
}

func (f *accountResourcesFixture) AccountResourcesReply(now time.Time) gateway.AccountResourcesFixtureReply {
	return f.reply(now)
}

var accountResourcesLabStates = map[string]bool{
	"normal": true, "unassociated": true, "incomplete_sweep": true,
	"daemon_not_answering": true, "hundreds": true,
}

func (f *accountResourcesFixture) serve(w http.ResponseWriter, r *http.Request) {
	state := r.URL.Query().Get("state")
	if !accountResourcesLabStates[state] {
		http.Error(w, "unknown account resources state", http.StatusBadRequest)
		return
	}
	f.mu.Lock()
	f.state = state
	f.mu.Unlock()
	w.WriteHeader(http.StatusNoContent)
}
