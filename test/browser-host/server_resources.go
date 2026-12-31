//go:build linux

package main

import (
	"encoding/json"
	"net/http"
	"strings"
	"sync"
	"time"

	"github.com/open-habitat/open-habitat/internal/gateway"
)

// serverResourcesFixture puts the synthetic gateway's server readings into
// named states for the browser lab. All numbers are invented and every
// response uses the closed contracts/v1/server-resources.schema.json shape.
type serverResourcesFixture struct {
	mu      sync.Mutex
	state   string
	since   time.Time
	reasons string
}

func newServerResourcesFixture() *serverResourcesFixture {
	return &serverResourcesFixture{state: "normal"}
}

type srLabReading struct {
	ObservedAt     string `json:"observed_at"`
	TotalBytes     uint64 `json:"total_bytes"`
	AvailableBytes uint64 `json:"available_bytes"`
}
type srLabCPU struct {
	ObservedAt  string `json:"observed_at"`
	BusyBP      int    `json:"busy_bp"`
	LogicalCPUs int    `json:"logical_cpus"`
	PerCPUBP    []int  `json:"per_cpu_bp"`
}
type srLabPSI struct {
	ObservedAt  string `json:"observed_at"`
	SomeAvg10BP int    `json:"some_avg10_bp"`
}
type srLabDisk struct {
	ObservedAt    string `json:"observed_at"`
	CapacityBytes uint64 `json:"capacity_bytes"`
	FreeBytes     uint64 `json:"free_bytes"`
}
type srLabWarning struct {
	Since   *string  `json:"since"`
	Reasons []string `json:"reasons"`
}
type srLabReply struct {
	SchemaVersion  int           `json:"schema_version"`
	SampledAt      string        `json:"sampled_at"`
	Memory         *srLabReading `json:"memory"`
	CPU            *srLabCPU     `json:"cpu"`
	MemoryPressure *srLabPSI     `json:"memory_pressure"`
	CPUPressure    *srLabPSI     `json:"cpu_pressure"`
	Disk           *srLabDisk    `json:"disk"`
	Warning        srLabWarning  `json:"warning"`
}

func srLabTimestamp(t time.Time) string { return t.UTC().Format("2006-01-02T15:04:05.000Z") }

func (f *serverResourcesFixture) ServerResourcesReply(now time.Time) gateway.ServerResourcesFixtureReply {
	f.mu.Lock()
	defer f.mu.Unlock()
	if f.state == "unavailable" {
		return gateway.ServerResourcesFixtureReply{Status: http.StatusServiceUnavailable}
	}
	if f.state == "silence" {
		return gateway.ServerResourcesFixtureReply{Silence: true}
	}
	stamp := srLabTimestamp(now)
	full := srLabReading{ObservedAt: stamp, TotalBytes: 16 << 30, AvailableBytes: 8 << 30}
	cpu := &srLabCPU{ObservedAt: stamp, BusyBP: 1200, LogicalCPUs: 4, PerCPUBP: []int{1000, 1200, 1300, 1300}}
	memPSI := &srLabPSI{ObservedAt: stamp, SomeAvg10BP: 10}
	cpuPSI := &srLabPSI{ObservedAt: stamp, SomeAvg10BP: 20}
	disk := &srLabDisk{ObservedAt: stamp, CapacityBytes: 100 << 30, FreeBytes: 50 << 30}
	memory := &full
	reasons := []string{}
	switch f.state {
	case "normal":
	case "falling_memory":
		memory = &srLabReading{ObservedAt: stamp, TotalBytes: 16 << 30, AvailableBytes: 12 * (16 << 30) / 100}
		reasons = []string{"memory_low"}
	case "full_disk":
		disk = &srLabDisk{ObservedAt: stamp, CapacityBytes: 100 << 30, FreeBytes: 3 * (100 << 30) / 100}
		reasons = []string{"disk_low"}
	case "waiting_processor", "legacy_waiting_processor":
		cpu = &srLabCPU{ObservedAt: stamp, BusyBP: 8500, LogicalCPUs: 4, PerCPUBP: []int{8000, 9000, 8500, 8500}}
		cpuPSI = &srLabPSI{ObservedAt: stamp, SomeAvg10BP: 2800}
		if f.state == "legacy_waiting_processor" {
			reasons = []string{"cpu_wait"}
		}
	case "missing_memory":
		memory = nil
	case "missing_cpu":
		cpu = nil
	case "missing_memory_pressure":
		memPSI = nil
	case "missing_cpu_pressure":
		cpuPSI = nil
	case "missing_disk":
		disk = nil
	case "all_missing":
		memory, cpu, memPSI, cpuPSI, disk = nil, nil, nil, nil, nil
	case "unconfirmed_memory":
		memory = nil
		reasons = []string{"memory_low"}
	default:
		// Unknown states are refused by serve; the reply stays healthy.
	}
	key := strings.Join(reasons, ",")
	var since *string
	if len(reasons) == 0 {
		f.since = time.Time{}
		f.reasons = ""
	} else {
		if f.reasons != key || f.since.IsZero() {
			f.since = now
			f.reasons = key
		}
		s := srLabTimestamp(f.since)
		since = &s
	}
	body, _ := json.Marshal(srLabReply{
		SchemaVersion: 1, SampledAt: stamp,
		Memory: memory, CPU: cpu, MemoryPressure: memPSI, CPUPressure: cpuPSI, Disk: disk,
		Warning: srLabWarning{Since: since, Reasons: reasons},
	})
	return gateway.ServerResourcesFixtureReply{Body: body}
}

var serverResourcesLabStates = map[string]bool{
	"normal": true, "falling_memory": true, "full_disk": true, "waiting_processor": true,
	"legacy_waiting_processor": true,
	"missing_memory":           true, "missing_cpu": true, "missing_memory_pressure": true,
	"missing_cpu_pressure": true, "missing_disk": true, "all_missing": true,
	"unconfirmed_memory": true, "unavailable": true, "silence": true,
}

func (f *serverResourcesFixture) serve(w http.ResponseWriter, r *http.Request) {
	state := r.URL.Query().Get("state")
	if !serverResourcesLabStates[state] {
		http.Error(w, "unknown server resources state", http.StatusBadRequest)
		return
	}
	f.mu.Lock()
	f.state = state
	f.mu.Unlock()
	w.WriteHeader(http.StatusNoContent)
}
