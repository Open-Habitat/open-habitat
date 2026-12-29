//go:build linux

package main

import (
	"encoding/json"
	"net/http"
	"sync"
	"time"

	"github.com/open-habitat/open-habitat/internal/gateway"
)

// serverResourcesHistoryFixture puts the administrator's machine history into
// named states for the browser lab. All numbers are invented and every body
// uses the closed contracts/v1/server-resources-history.schema.json shape.
type serverResourcesHistoryFixture struct {
	mu    sync.Mutex
	state string
}

func newServerResourcesHistoryFixture() *serverResourcesHistoryFixture {
	return &serverResourcesHistoryFixture{state: "ordinary_day"}
}

type shSummary struct {
	ObservedAt string `json:"observed_at"`
	Last       int64  `json:"last"`
	Min        int64  `json:"min"`
	Max        int64  `json:"max"`
	Samples    int    `json:"samples"`
}
type shDayBucket struct {
	At               string     `json:"at"`
	Coverage         string     `json:"coverage"`
	Samples          int        `json:"samples"`
	MemoryTotalBytes *uint64    `json:"memory_total_bytes"`
	Memory           *shSummary `json:"memory"`
	CPU              *shSummary `json:"cpu"`
	MemoryPressure   *shSummary `json:"memory_pressure"`
	CPUPressure      *shSummary `json:"cpu_pressure"`
	DiskCapacity     *uint64    `json:"disk_capacity_bytes"`
	Disk             *shSummary `json:"disk"`
}
type shHourMemory struct {
	ObservedAt     string `json:"observed_at"`
	TotalBytes     uint64 `json:"total_bytes"`
	AvailableBytes uint64 `json:"available_bytes"`
}
type shHourCPU struct {
	ObservedAt string `json:"observed_at"`
	BusyBP     int    `json:"busy_bp"`
}
type shHourPSI struct {
	ObservedAt  string `json:"observed_at"`
	SomeAvg10BP int    `json:"some_avg10_bp"`
}
type shHourDisk struct {
	ObservedAt    string `json:"observed_at"`
	CapacityBytes uint64 `json:"capacity_bytes"`
	FreeBytes     uint64 `json:"free_bytes"`
}
type shHourBucket struct {
	At             string        `json:"at"`
	Coverage       string        `json:"coverage"`
	Samples        int           `json:"samples"`
	Memory         *shHourMemory `json:"memory"`
	CPU            *shHourCPU    `json:"cpu"`
	MemoryPressure *shHourPSI    `json:"memory_pressure"`
	CPUPressure    *shHourPSI    `json:"cpu_pressure"`
	Disk           *shHourDisk   `json:"disk"`
}
type shGap struct {
	From   string `json:"from"`
	To     string `json:"to"`
	Reason string `json:"reason"`
}
type shWarning struct {
	At      string   `json:"at"`
	Since   *string  `json:"since"`
	Reasons []string `json:"reasons"`
}
type shHourReply struct {
	SchemaVersion     int            `json:"schema_version"`
	Range             string         `json:"range"`
	ResolutionSeconds int            `json:"resolution_seconds"`
	From              string         `json:"from"`
	To                string         `json:"to"`
	Collection        string         `json:"collection"`
	Buckets           []shHourBucket `json:"buckets"`
	Gaps              []shGap        `json:"gaps"`
	Warnings          []shWarning    `json:"warnings"`
}
type shDayReply struct {
	SchemaVersion     int           `json:"schema_version"`
	Range             string        `json:"range"`
	ResolutionSeconds int           `json:"resolution_seconds"`
	From              string        `json:"from"`
	To                string        `json:"to"`
	Collection        string        `json:"collection"`
	Buckets           []shDayBucket `json:"buckets"`
	Gaps              []shGap       `json:"gaps"`
	Warnings          []shWarning   `json:"warnings"`
}

func shStamp(t time.Time) string {
	return t.UTC().Truncate(time.Millisecond).Format("2006-01-02T15:04:05.000Z")
}
func shString(v string) *string { return &v }
func shUint(v uint64) *uint64   { return &v }

func shSummaryAt(t time.Time, last, delta int64, samples int) *shSummary {
	return &shSummary{ObservedAt: shStamp(t), Last: last, Min: last - delta, Max: last + delta, Samples: samples}
}

func (f *serverResourcesHistoryFixture) ServerResourcesHistoryReply(now time.Time, rangeName string) gateway.ServerResourcesFixtureReply {
	f.mu.Lock()
	state := f.state
	f.mu.Unlock()
	to := now.UTC().Truncate(time.Millisecond)
	const totalMem = uint64(16) << 30
	const diskCap = uint64(100) << 30
	res := "hour"
	window := time.Hour
	resolution := 2 * time.Second
	if rangeName == "day" {
		res = "day"
		window = 24 * time.Hour
		resolution = time.Minute
	}
	from := to.Add(-window)
	collection := "on"
	if state == "collection_off" {
		collection = "off"
	}
	if state == "nothing_measured" || state == "collection_off" {
		if res == "hour" {
			body, _ := json.Marshal(shHourReply{1, "hour", 2, shStamp(from), shStamp(to), collection, []shHourBucket{}, []shGap{}, []shWarning{}})
			return gateway.ServerResourcesFixtureReply{Body: body}
		}
		body, _ := json.Marshal(shDayReply{1, "day", 60, shStamp(from), shStamp(to), collection, []shDayBucket{}, []shGap{}, []shWarning{}})
		return gateway.ServerResourcesFixtureReply{Body: body}
	}

	gapStart := to.Add(-25 * time.Minute)
	gapEnd := to.Add(-14 * time.Minute)
	warnOn := gapStart.Add(-6 * time.Minute)
	warnOff := gapEnd.Add(2 * time.Minute)
	var gaps []shGap
	var warnings []shWarning
	if state == "slowdown_gap" {
		gaps = []shGap{{From: shStamp(gapStart), To: shStamp(gapEnd), Reason: "stopped"}}
		on := shStamp(warnOn)
		warnings = []shWarning{
			{At: shStamp(warnOn), Since: &on, Reasons: []string{"memory_low"}},
			{At: shStamp(warnOff), Since: nil, Reasons: []string{}},
		}
	}
	availableAt := func(at time.Time) uint64 {
		if state != "slowdown_gap" {
			// A gentle ordinary-day variation around 10 GiB.
			phase := at.Unix() / 60
			return uint64(9<<30) + uint64(phase%5)*uint64(256<<20)
		}
		if !at.After(warnOn) {
			// Falling from about 12 GiB towards 1 GiB at the slowdown.
			// Milliseconds keep the product inside int64.
			spanMs := warnOn.Sub(from).Milliseconds()
			elapsedMs := at.Sub(from).Milliseconds()
			if spanMs <= 0 || elapsedMs < 0 {
				return uint64(12) << 30
			}
			hi := int64(12) << 30
			lo := int64(1) << 30
			v := hi - (hi-lo)*elapsedMs/spanMs
			if v < 0 {
				v = 0
			}
			return uint64(v)
		}
		if !at.After(gapEnd) {
			return uint64(1) << 30
		}
		after := at.Sub(gapEnd)
		v := int64(1)<<30 + int64(after/time.Minute)*(int64(256)<<20)
		if v > int64(5)<<30 {
			v = int64(5) << 30
		}
		return uint64(v)
	}
	cpuAt := func(at time.Time) int {
		if state == "slowdown_gap" && !at.Before(warnOn) && at.Before(warnOff) {
			return 8200
		}
		return 1500 + int((at.Unix()/5)%1200)
	}

	if res == "hour" {
		out := shHourReply{1, "hour", 2, shStamp(from), shStamp(to), collection, []shHourBucket{}, []shGap{}, warnings}
		if gaps == nil {
			out.Gaps = []shGap{}
		} else {
			out.Gaps = gaps
		}
		if out.Warnings == nil {
			out.Warnings = []shWarning{}
		}
		gapFrom := gapStart.Truncate(resolution)
		gapTo := gapEnd.Truncate(resolution)
		for at := from; at.Before(to); at = at.Add(resolution) {
			if state == "slowdown_gap" && !at.Before(gapFrom) && at.Before(gapTo) {
				continue
			}
			cpu := cpuAt(at)
			avail := availableAt(at)
			out.Buckets = append(out.Buckets, shHourBucket{
				At: shStamp(at), Coverage: "complete", Samples: 1,
				Memory:         &shHourMemory{ObservedAt: shStamp(at), TotalBytes: totalMem, AvailableBytes: avail},
				CPU:            &shHourCPU{ObservedAt: shStamp(at), BusyBP: cpu},
				MemoryPressure: &shHourPSI{ObservedAt: shStamp(at), SomeAvg10BP: 10},
				CPUPressure:    &shHourPSI{ObservedAt: shStamp(at), SomeAvg10BP: 30},
				Disk:           &shHourDisk{ObservedAt: shStamp(at), CapacityBytes: diskCap, FreeBytes: 52 << 30},
			})
		}
		body, _ := json.Marshal(out)
		return gateway.ServerResourcesFixtureReply{Body: body}
	}

	out := shDayReply{1, "day", 60, shStamp(from), shStamp(to), collection, []shDayBucket{}, []shGap{}, warnings}
	if gaps == nil {
		out.Gaps = []shGap{}
	} else {
		out.Gaps = gaps
	}
	if out.Warnings == nil {
		out.Warnings = []shWarning{}
	}
	first := from.Truncate(time.Minute)
	if first.Before(from) {
		first = first.Add(time.Minute)
	}
	gapFrom := gapStart.Truncate(time.Minute)
	gapTo := gapEnd.Truncate(time.Minute)
	for at := first; at.Before(to); at = at.Add(time.Minute) {
		if state == "slowdown_gap" && !at.Before(gapFrom) && at.Before(gapTo) {
			continue
		}
		cpu := cpuAt(at)
		avail := availableAt(at)
		mem := int64(avail)
		disk := (int64(52) << 30) + int64((at.Minute()%5)<<20)
		out.Buckets = append(out.Buckets, shDayBucket{
			At: shStamp(at), Coverage: "complete", Samples: 30,
			MemoryTotalBytes: shUint(totalMem),
			Memory:           shSummaryAt(at.Add(58*time.Second), mem, int64(128)<<20, 30),
			CPU:              shSummaryAt(at.Add(58*time.Second), int64(cpu), 200, 30),
			MemoryPressure:   shSummaryAt(at.Add(58*time.Second), 40, 30, 30),
			CPUPressure:      shSummaryAt(at.Add(58*time.Second), 80, 40, 30),
			DiskCapacity:     shUint(diskCap),
			Disk:             shSummaryAt(at.Add(5*time.Second), disk, int64(64)<<20, 1),
		})
	}
	body, _ := json.Marshal(out)
	return gateway.ServerResourcesFixtureReply{Body: body}
}

var serverResourcesHistoryLabStates = map[string]bool{
	"ordinary_day": true, "slowdown_gap": true,
	"nothing_measured": true, "collection_off": true,
}

func (f *serverResourcesHistoryFixture) serve(w http.ResponseWriter, r *http.Request) {
	state := r.URL.Query().Get("state")
	if !serverResourcesHistoryLabStates[state] {
		http.Error(w, "unknown server resources history state", http.StatusBadRequest)
		return
	}
	f.mu.Lock()
	f.state = state
	f.mu.Unlock()
	w.WriteHeader(http.StatusNoContent)
}
