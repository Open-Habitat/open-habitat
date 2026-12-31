package gateway

import (
	"bytes"
	"encoding/json"
	"errors"
	"io"
	"log/slog"
	"net/http"
	"os"
	"path/filepath"
	"sort"
	"strings"
	"sync"
	"time"
	"unicode/utf8"

	"github.com/open-habitat/open-habitat/internal/siterules"
)

const (
	serverResourcesHistoryPath       = "/api/v1/server/resources/history"
	serverHistoryStoreName           = "server-history.json"
	serverHistoryHourInterval        = 2 * time.Second
	serverHistoryDayInterval         = 60 * time.Second
	serverHistoryHourWindow          = time.Hour
	serverHistoryDayWindow           = 24 * time.Hour
	serverHistoryMaxHourBuckets      = 1800
	serverHistoryMaxDayBuckets       = 1440
	serverHistoryMaxGaps             = 2048
	serverHistoryMaxWarnings         = 2048
	serverHistoryMaxRestarts         = 1440
	serverHistoryFileMaxBytes        = 2 << 20
	serverHistoryCompactBytes        = 1536 << 10
	serverHistoryCompactInterval     = 24 * time.Hour
	serverHistoryMaxReply            = 2 << 20
	serverHistoryMinGap              = time.Second
	serverHistoryWriteLogEvery       = 10 * time.Minute
	serverHistoryWriteRetry          = time.Minute
	serverHistoryRejectedSuffix      = ".rejected"
	serverHistoryExpectedDaySamples  = 30
	serverHistoryMaxMetricValue      = int64(9007199254740991)
	serverHistoryCompleteDayCoverage = serverHistoryExpectedDaySamples
)

// ServerResourcesHistoryFixture replaces the machine history in the synthetic
// browser host only. Production leaves AuthOptions.ServerResourcesHistoryFixture nil.
type ServerResourcesHistoryFixture interface {
	ServerResourcesHistoryReply(now time.Time, rangeName string) ServerResourcesFixtureReply
}

type serverHistorySummary struct {
	valid      bool
	last       int64
	min        int64
	max        int64
	observedAt time.Time
	samples    int
}

type serverHistoryMinute struct {
	start          time.Time
	samples        int
	memTotal       uint64
	hasMemTotal    bool
	memory         serverHistorySummary // available bytes
	cpu            serverHistorySummary // busy basis points
	memPressure    serverHistorySummary
	cpuPressure    serverHistorySummary
	diskCapacity   uint64
	hasDiskCapcity bool
	disk           serverHistorySummary // free bytes
}

type serverHistorySample struct {
	at      time.Time
	memory  *serverMemoryReading
	cpu     *serverCPUReading
	memPSI  *serverPSIReading
	cpuPSI  *serverPSIReading
	disk    *serverDiskReading
	warning serverResourcesWarning
}

type serverHistoryGap struct {
	from   time.Time
	to     time.Time
	reason string
}

type serverHistoryWarningEdge struct {
	at       time.Time
	since    time.Time
	hasSince bool
	reasons  []string
}

type serverResourcesHistory struct {
	mu       sync.Mutex
	log      *slog.Logger
	clock    serverResourcesClock
	path     string
	fileOff  bool
	loaded   bool
	ring     []serverHistorySample
	minutes  []serverHistoryMinute
	current  *serverHistoryMinute
	gaps     []serverHistoryGap
	warnings []serverHistoryWarningEdge
	restarts []time.Time

	lastTick         time.Time
	lastCovered      time.Time
	runPending       bool
	lastWarning      serverResourcesWarning
	warningKnown     bool
	lastWriteLog     time.Time
	lastWriteAttempt time.Time

	// Test seam for short filesystem writes, including ENOSPC after a prefix.
	writeLine func(*os.File, []byte) (int, error)

	fileBytes     int64
	compactedAt   time.Time
	flushedAt     time.Time
	flushedMinute time.Time
	dirty         bool // append failed or the wall clock moved backwards; checkpoint before appending again
	maintRunning  bool
	maintClosed   bool
	maintClose    chan struct{}
	maintWake     chan struct{}
	maintDone     chan struct{}
}

func (a *Auth) serverHistoryFile() string {
	if a.resourcesHistoryPath != "" {
		return a.resourcesHistoryPath
	}
	if a.sessionFile == "" {
		return ""
	}
	return filepath.Join(filepath.Dir(a.sessionFile), serverHistoryStoreName)
}

func newServerResourcesHistory(a *Auth, clock serverResourcesClock) *serverResourcesHistory {
	return &serverResourcesHistory{
		log:        a.log,
		clock:      clock,
		path:       a.serverHistoryFile(),
		runPending: true,
		maintClose: make(chan struct{}),
		maintWake:  make(chan struct{}, 1),
	}
}

func cloneMemoryReading(v *serverMemoryReading) *serverMemoryReading {
	if v == nil {
		return nil
	}
	c := *v
	return &c
}
func cloneCPUReading(v *serverCPUReading) *serverCPUReading {
	if v == nil {
		return nil
	}
	c := *v
	c.perCPUBP = nil
	return &c
}
func clonePSIReading(v *serverPSIReading) *serverPSIReading {
	if v == nil {
		return nil
	}
	c := *v
	return &c
}
func cloneDiskReading(v *serverDiskReading) *serverDiskReading {
	if v == nil {
		return nil
	}
	c := *v
	return &c
}

func (h *serverResourcesHistory) noteRunStart() {
	h.mu.Lock()
	h.runPending = true
	h.mu.Unlock()
}

func (h *serverResourcesHistory) logWriteFailure(now time.Time, reason string) {
	if h.log == nil {
		return
	}
	if !h.lastWriteLog.IsZero() && now.Sub(h.lastWriteLog) < serverHistoryWriteLogEvery {
		return
	}
	h.lastWriteLog = now
	h.log.Warn("server_history_state", "outcome", "degraded", "reason", reason)
}

func (h *serverResourcesHistory) addGapLocked(from, to time.Time, reason string) {
	if !to.After(from) || to.Sub(from) < serverHistoryMinGap {
		return
	}
	g := serverHistoryGap{from: from, to: to, reason: reason}
	// Keep gaps sorted and merge touching gaps of the same reason. A new gap
	// never paints over a recorded bucket: the caller ends it at the next sample.
	out := make([]serverHistoryGap, 0, len(h.gaps)+1)
	inserted := false
	for _, old := range h.gaps {
		if old.to.Before(g.from) || old.to.Equal(g.from) {
			out = append(out, old)
			continue
		}
		if !g.to.After(old.from) {
			if !inserted {
				out = append(out, g)
				inserted = true
			}
			out = append(out, old)
			continue
		}
		// Overlap: trim the new gap out of the old one, keeping the old reason
		// where the old gap is authoritative.
		if old.from.Before(g.from) {
			out = append(out, serverHistoryGap{from: old.from, to: g.from, reason: old.reason})
		}
		if old.to.After(g.to) {
			if !inserted {
				out = append(out, g)
				inserted = true
			}
			out = append(out, serverHistoryGap{from: g.to, to: old.to, reason: old.reason})
		}
	}
	if !inserted {
		out = append(out, g)
	}
	sort.Slice(out, func(i, j int) bool {
		if !out[i].from.Equal(out[j].from) {
			return out[i].from.Before(out[j].from)
		}
		return out[i].to.Before(out[j].to)
	})
	// Merge adjacent intervals with the same reason.
	merged := out[:0]
	for _, g := range out {
		if !g.to.After(g.from) {
			continue
		}
		if n := len(merged); n > 0 && merged[n-1].reason == g.reason && !g.from.After(merged[n-1].to) {
			if g.to.After(merged[n-1].to) {
				merged[n-1].to = g.to
			}
			continue
		}
		merged = append(merged, g)
	}
	if len(merged) > serverHistoryMaxGaps {
		merged = merged[len(merged)-serverHistoryMaxGaps:]
	}
	h.gaps = merged
}

func (h *serverResourcesHistory) addWarningLocked(at time.Time, w serverResourcesWarning) {
	reasons := append([]string{}, w.reasons...)
	since := w.since
	if !since.IsZero() {
		since = since.Round(0).UTC()
	}
	changed := !h.warningKnown || !stringsSliceEqual(h.lastWarning.reasons, reasons) ||
		(h.lastWarning.since.IsZero() != since.IsZero()) ||
		(!since.IsZero() && !h.lastWarning.since.Equal(since))
	if changed {
		// The first observation of an empty warning is not an edge: a state
		// that was already clear has not changed. The first active state and
		// every later transition are recorded with their time.
		if h.warningKnown || len(reasons) > 0 {
			h.warnings = append(h.warnings, serverHistoryWarningEdge{
				at: at, since: since, hasSince: !since.IsZero(), reasons: reasons,
			})
			if len(h.warnings) > serverHistoryMaxWarnings {
				h.warnings = h.warnings[len(h.warnings)-serverHistoryMaxWarnings:]
			}
		}
	}
	h.lastWarning = serverResourcesWarning{since: since, reasons: reasons}
	h.warningKnown = true
}

func stringsSliceEqual(a, b []string) bool {
	if len(a) != len(b) {
		return false
	}
	for i := range a {
		if a[i] != b[i] {
			return false
		}
	}
	return true
}

func updateHistorySummary(s *serverHistorySummary, value int64, observed time.Time, maxValue int64) {
	if value < 0 || value > maxValue {
		return
	}
	if !s.valid {
		s.valid = true
		s.last, s.min, s.max = value, value, value
		s.observedAt = observed
		s.samples = 1
		return
	}
	s.last = value
	if value < s.min {
		s.min = value
	}
	if value > s.max {
		s.max = value
	}
	s.observedAt = observed
	if s.samples < serverHistoryExpectedDaySamples {
		s.samples++
	}
}

func updateHistoryMinute(m *serverHistoryMinute, t *serverResourcesTick) {
	if m.samples < serverHistoryExpectedDaySamples {
		m.samples++
	}
	if t.memory != nil {
		m.memTotal, m.hasMemTotal = t.memory.total, true
		updateHistorySummary(&m.memory, int64(t.memory.available), t.memory.observed, serverHistoryMaxMetricValue)
	}
	if t.cpu != nil {
		updateHistorySummary(&m.cpu, int64(t.cpu.busyBP), t.cpu.observed, 10000)
	}
	if t.memPSI != nil {
		updateHistorySummary(&m.memPressure, int64(t.memPSI.avg10BP), t.memPSI.observed, 10000)
	}
	if t.cpuPSI != nil {
		updateHistorySummary(&m.cpuPressure, int64(t.cpuPSI.avg10BP), t.cpuPSI.observed, 10000)
	}
	if t.disk != nil {
		m.diskCapacity, m.hasDiskCapcity = t.disk.capacity, true
		updateHistorySummary(&m.disk, int64(t.disk.free), t.disk.observed, serverHistoryMaxMetricValue)
	}
}

// dropFromLocked removes timeline at and after cut. It is used for a backward
// wall-clock jump: the repeated interval is discarded and marked with a clock
// gap rather than drawn over.
func (h *serverResourcesHistory) dropFromLocked(cut time.Time) {
	keptRing := h.ring[:0]
	for _, s := range h.ring {
		if s.at.Add(serverHistoryHourInterval).After(cut) {
			continue
		}
		keptRing = append(keptRing, s)
	}
	h.ring = keptRing
	keptMinutes := h.minutes[:0]
	for _, m := range h.minutes {
		if m.start.Add(serverHistoryDayInterval).After(cut) {
			continue
		}
		keptMinutes = append(keptMinutes, m)
	}
	h.minutes = keptMinutes
	if h.current != nil && h.current.start.Add(serverHistoryDayInterval).After(cut) {
		h.current = nil
	}
	keptGaps := h.gaps[:0]
	for _, g := range h.gaps {
		if !g.from.Before(cut) {
			continue
		}
		if g.to.After(cut) {
			g.to = cut
		}
		if g.to.After(g.from) {
			keptGaps = append(keptGaps, g)
		}
	}
	h.gaps = keptGaps
	keptWarnings := h.warnings[:0]
	for _, w := range h.warnings {
		if w.at.Before(cut) {
			keptWarnings = append(keptWarnings, w)
		}
	}
	h.warnings = keptWarnings
	keptRestarts := h.restarts[:0]
	for _, r := range h.restarts {
		if r.Before(cut) {
			keptRestarts = append(keptRestarts, r)
		}
	}
	h.restarts = keptRestarts
	// Recover the warning state from the remaining edges.
	h.warningKnown = false
	if n := len(h.warnings); n > 0 {
		last := h.warnings[n-1]
		h.lastWarning = serverResourcesWarning{since: last.since, reasons: append([]string{}, last.reasons...)}
		h.warningKnown = true
	}
	h.lastTick = time.Time{}
	h.lastCovered = cut
}

func (h *serverResourcesHistory) pruneLocked(now time.Time) bool {
	changed := false
	hourCutoff := now.Add(-serverHistoryHourWindow)
	if len(h.ring) > 0 {
		kept := h.ring[:0]
		for _, s := range h.ring {
			if !s.at.Add(serverHistoryHourInterval).After(hourCutoff) {
				changed = true
				continue
			}
			kept = append(kept, s)
		}
		h.ring = kept
		if len(h.ring) > serverHistoryMaxHourBuckets {
			h.ring = h.ring[len(h.ring)-serverHistoryMaxHourBuckets:]
			changed = true
		}
	}
	dayCutoff := now.Add(-serverHistoryDayWindow)
	// Only the sampler seals a minute. A maintenance timer or read may
	// observe the next minute before a timestamped tick is recorded.
	if h.current != nil && !h.current.start.Add(serverHistoryDayInterval).After(dayCutoff) {
		h.current = nil
		changed = true
	}
	if len(h.minutes) > 0 {
		kept := h.minutes[:0]
		for _, m := range h.minutes {
			if !m.start.Add(serverHistoryDayInterval).After(dayCutoff) {
				changed = true
				continue
			}
			kept = append(kept, m)
		}
		h.minutes = kept
		if len(h.minutes) > serverHistoryMaxDayBuckets {
			h.minutes = h.minutes[len(h.minutes)-serverHistoryMaxDayBuckets:]
			changed = true
		}
	}
	if len(h.gaps) > 0 {
		kept := h.gaps[:0]
		for _, g := range h.gaps {
			if !g.to.After(dayCutoff) {
				changed = true
				continue
			}
			if g.from.Before(dayCutoff) {
				g.from = dayCutoff
				changed = true
			}
			if g.to.After(g.from) {
				kept = append(kept, g)
			}
		}
		h.gaps = kept
		if len(h.gaps) > serverHistoryMaxGaps {
			h.gaps = h.gaps[len(h.gaps)-serverHistoryMaxGaps:]
			changed = true
		}
	}
	if len(h.warnings) > 0 {
		// Keep the last edge before the cutoff as the state in force at the
		// start of the window, then every edge inside it.
		keepFrom := 0
		for i, w := range h.warnings {
			if !w.at.After(dayCutoff) {
				keepFrom = i
			} else {
				break
			}
		}
		if keepFrom > 0 {
			changed = true
		}
		if len(h.warnings)-keepFrom > serverHistoryMaxWarnings {
			keepFrom = len(h.warnings) - serverHistoryMaxWarnings
			changed = true
		}
		h.warnings = h.warnings[keepFrom:]
	}
	if len(h.restarts) > 0 {
		kept := h.restarts[:0]
		for _, r := range h.restarts {
			if r.Before(dayCutoff) {
				changed = true
				continue
			}
			kept = append(kept, r)
		}
		h.restarts = kept
		if len(h.restarts) > serverHistoryMaxRestarts {
			h.restarts = h.restarts[len(h.restarts)-serverHistoryMaxRestarts:]
			changed = true
		}
	}
	return changed
}

// Keep old history readable when collection is off, but do not add samples.
func (h *serverResourcesHistory) pause() {
	h.mu.Lock()
	defer h.mu.Unlock()
	h.current = nil
	h.runPending = true
}

func (h *serverResourcesHistory) record(t *serverResourcesTick, gap bool) {
	if t == nil {
		return
	}
	now := t.sampledAt.Round(0).UTC()
	h.mu.Lock()
	defer h.mu.Unlock()
	h.pruneLocked(now)

	runReset := h.runPending
	h.runPending = false

	ref := h.lastTick
	if ref.IsZero() {
		ref = h.lastCovered
	}
	backward := !ref.IsZero() && now.Before(ref)
	if backward {
		cut := now.Add(-serverHistoryHourInterval)
		h.dropFromLocked(cut)
		h.addGapLocked(cut, now, "clock")
		runReset = false
	}
	if !backward {
		if runReset {
			end := h.lastCovered
			if end.IsZero() && !h.lastTick.IsZero() {
				end = h.lastTick.Add(serverHistoryHourInterval)
			}
			if !end.IsZero() && now.After(end) {
				h.addGapLocked(end, now, "stopped")
			}
		} else if !h.lastTick.IsZero() && now.After(h.lastTick) {
			delta := now.Sub(h.lastTick)
			if gap || delta > serverHistoryHourInterval+serverHistoryHourInterval/2 {
				start := h.lastTick.Add(serverHistoryHourInterval)
				if start.Before(now) && now.Sub(start) >= serverHistoryMinGap {
					reason := "missed"
					if delta > time.Minute {
						reason = "clock"
					}
					h.addGapLocked(start, now, reason)
				}
			}
		}
	}
	if runReset {
		h.restarts = append(h.restarts, now)
		if len(h.restarts) > serverHistoryMaxRestarts {
			h.restarts = h.restarts[len(h.restarts)-serverHistoryMaxRestarts:]
		}
	}

	warning := t.warning
	if warning.since.After(now) {
		// The episode was active across a backward wall-clock adjustment.
		// Keep its reasons, but cannot date its onset on the new clock.
		warning.since = now
	}

	// Ring sample (the hour in memory).
	sample := serverHistorySample{
		at: now, memory: cloneMemoryReading(t.memory), cpu: cloneCPUReading(t.cpu),
		memPSI: clonePSIReading(t.memPSI), cpuPSI: clonePSIReading(t.cpuPSI),
		disk:    cloneDiskReading(t.disk),
		warning: serverResourcesWarning{since: warning.since, reasons: append([]string{}, warning.reasons...)},
	}
	if n := len(h.ring); n > 0 && !now.After(h.ring[n-1].at) {
		if now.Equal(h.ring[n-1].at) {
			h.ring[n-1] = sample
		} else {
			h.ring = append(h.ring, sample)
		}
	} else {
		h.ring = append(h.ring, sample)
	}
	if len(h.ring) > serverHistoryMaxHourBuckets {
		h.ring = h.ring[len(h.ring)-serverHistoryMaxHourBuckets:]
	}

	// Day minute summary.
	minuteStart := now.UTC().Truncate(time.Minute)
	rolled := false
	if h.current != nil && !h.current.start.Equal(minuteStart) {
		if h.current.samples > 0 {
			h.minutes = append(h.minutes, *h.current)
		}
		h.current = nil
		rolled = true
	}
	if h.current == nil {
		h.current = &serverHistoryMinute{start: minuteStart}
	}
	updateHistoryMinute(h.current, t)
	h.addWarningLocked(now, warning)

	if !h.lastTick.IsZero() && now.After(h.lastTick) {
		h.lastCovered = h.lastTick.Add(serverHistoryHourInterval)
	}
	if end := now.Add(serverHistoryHourInterval); end.After(h.lastCovered) {
		h.lastCovered = end
	}
	h.lastTick = now

	if backward {
		h.dirty = true
	}
	if backward || rolled || len(h.minutes) > 0 && h.minutes[len(h.minutes)-1].start.After(h.flushedMinute) {
		h.persistLocked(now)
	}
	h.ensureMaintenanceLocked()
}

// One JSON object per line. The first is a checkpoint; subsequent lines
// append a completed minute and new events. Values are machine figures only.
type serverHistoryDisk struct {
	Version  int                        `json:"version"`
	Minutes  []serverHistoryDiskMinute  `json:"minutes"`
	Gaps     []serverHistoryDiskGap     `json:"gaps,omitempty"`
	Warnings []serverHistoryDiskWarning `json:"warnings,omitempty"`
	Restarts []int64                    `json:"restarts,omitempty"`
}
type serverHistoryDiskMinute struct {
	Start        int64   `json:"s"`
	Samples      int     `json:"n"`
	MemTotal     *uint64 `json:"mt,omitempty"`
	Memory       []int64 `json:"m,omitempty"`
	CPU          []int64 `json:"c,omitempty"`
	MemPressure  []int64 `json:"mp,omitempty"`
	CPUPressure  []int64 `json:"cp,omitempty"`
	DiskCapacity *uint64 `json:"dc,omitempty"`
	Disk         []int64 `json:"d,omitempty"`
}
type serverHistoryDiskGap struct {
	From   int64  `json:"f"`
	To     int64  `json:"t"`
	Reason string `json:"r"`
}
type serverHistoryDiskWarning struct {
	At      int64    `json:"a"`
	Since   *int64   `json:"s,omitempty"`
	Reasons []string `json:"r"`
}

func diskSummary(s serverHistorySummary) []int64 {
	if !s.valid {
		return nil
	}
	return []int64{s.last, s.min, s.max, s.observedAt.UnixMilli(), int64(s.samples)}
}

func (h *serverResourcesHistory) toDiskLocked() serverHistoryDisk {
	return h.diskSinceLocked(time.Time{}, time.Time{})
}

func (h *serverResourcesHistory) diskSinceLocked(minute, at time.Time) serverHistoryDisk {
	out := serverHistoryDisk{Version: 1, Minutes: []serverHistoryDiskMinute{}}
	for _, m := range h.minutes {
		if !m.start.After(minute) {
			continue
		}
		d := serverHistoryDiskMinute{
			Start: m.start.UnixMilli(), Samples: m.samples,
			Memory: diskSummary(m.memory), CPU: diskSummary(m.cpu),
			MemPressure: diskSummary(m.memPressure), CPUPressure: diskSummary(m.cpuPressure),
			Disk: diskSummary(m.disk),
		}
		if m.hasMemTotal {
			v := m.memTotal
			d.MemTotal = &v
		}
		if m.hasDiskCapcity {
			v := m.diskCapacity
			d.DiskCapacity = &v
		}
		out.Minutes = append(out.Minutes, d)
	}
	for _, g := range h.gaps {
		if !g.to.After(at) {
			continue
		}
		out.Gaps = append(out.Gaps, serverHistoryDiskGap{From: g.from.UnixMilli(), To: g.to.UnixMilli(), Reason: g.reason})
	}
	for _, w := range h.warnings {
		if !w.at.After(at) {
			continue
		}
		dw := serverHistoryDiskWarning{At: w.at.UnixMilli(), Reasons: append([]string{}, w.reasons...)}
		if w.hasSince {
			v := w.since.UnixMilli()
			dw.Since = &v
		}
		out.Warnings = append(out.Warnings, dw)
	}
	for _, r := range h.restarts {
		if r.After(at) {
			out.Restarts = append(out.Restarts, r.UnixMilli())
		}
	}
	return out
}

func (h *serverResourcesHistory) persistLocked(now time.Time) {
	if h.path == "" || h.fileOff {
		h.dirty = false
		return
	}
	if h.dirty && !h.lastWriteAttempt.IsZero() && now.Sub(h.lastWriteAttempt) >= 0 && now.Sub(h.lastWriteAttempt) < serverHistoryWriteRetry {
		return
	}
	h.lastWriteAttempt = now
	wasDirty := h.dirty
	defer func() {
		if h.dirty && !wasDirty {
			h.wakeMaintenanceLocked()
		}
	}()
	checkpoint := h.dirty || h.fileBytes == 0 || now.Sub(h.compactedAt) >= serverHistoryCompactInterval
	var data []byte
	var err error
	if !checkpoint {
		delta := h.diskSinceLocked(h.flushedMinute, h.flushedAt)
		if len(delta.Minutes) == 0 {
			return
		}
		data, err = historyLine(delta)
		checkpoint = h.fileBytes+int64(len(data)) > serverHistoryCompactBytes
	}
	if checkpoint {
		data, err = historyLine(h.toDiskLocked())
	}
	if err != nil {
		h.dirty = true
		h.logWriteFailure(now, "state_too_large")
		return
	}
	if checkpoint {
		err = h.replaceHistory(data)
	} else {
		err = h.appendHistory(data)
	}
	if err != nil {
		h.dirty = true
		h.logWriteFailure(now, "state_write_failed")
		return
	}
	if checkpoint {
		h.fileBytes = 0
		h.compactedAt = now
		if err := syncDir(filepath.Dir(h.path)); err != nil {
			h.logWriteFailure(now, "state_write_failed")
		}
	}
	h.fileBytes += int64(len(data))
	h.dirty = false
	// The timer may hold the lock while a sampler tick already has its
	// timestamp. Advance through events written, not through wall time.
	h.flushedAt = time.Time{}
	advance := func(at time.Time) {
		if at.After(h.flushedAt) {
			h.flushedAt = at
		}
	}
	if n := len(h.gaps); n > 0 {
		advance(h.gaps[n-1].to)
	}
	if n := len(h.warnings); n > 0 {
		advance(h.warnings[n-1].at)
	}
	if n := len(h.restarts); n > 0 {
		advance(h.restarts[n-1])
	}
	h.flushedMinute = time.Time{}
	if len(h.minutes) > 0 {
		h.flushedMinute = h.minutes[len(h.minutes)-1].start
	}
}

func historyLine(disk serverHistoryDisk) ([]byte, error) {
	data, err := json.Marshal(disk)
	if len(data) >= serverHistoryFileMaxBytes {
		return nil, errors.New("history line too large")
	}
	return append(data, '\n'), err
}

func (h *serverResourcesHistory) writeHistory(f *os.File, data []byte) error {
	write := h.writeLine
	if write == nil {
		write = (*os.File).Write
	}
	n, err := write(f, data)
	if err == nil && n != len(data) {
		err = io.ErrShortWrite
	}
	return err
}

func (h *serverResourcesHistory) appendHistory(data []byte) error {
	// Never append behind a short write: the next attempt after any error
	// replaces the file with a checkpoint, leaving the good prefix readable.
	f, err := os.OpenFile(h.path, os.O_WRONLY|os.O_APPEND, 0600)
	if err != nil {
		return err
	}
	info, err := f.Stat()
	if err == nil && (!privateSessionFile(info) || info.Size() != h.fileBytes) {
		err = errors.New("history file changed")
	}
	if err == nil {
		err = h.writeHistory(f, data)
	}
	if err == nil {
		err = f.Sync()
	}
	closeErr := f.Close()
	if err != nil {
		return err
	}
	return closeErr
}

func (h *serverResourcesHistory) replaceHistory(data []byte) error {
	dir := filepath.Dir(h.path)
	f, err := os.CreateTemp(dir, ".server-history-*")
	if err != nil {
		return err
	}
	defer os.Remove(f.Name())
	if err = h.writeHistory(f, data); err == nil {
		err = f.Sync()
	}
	if closeErr := f.Close(); err == nil {
		err = closeErr
	}
	if err != nil {
		return err
	}
	return os.Rename(f.Name(), h.path)
}

func (h *serverResourcesHistory) nextExpiryLocked(now time.Time) (time.Time, bool) {
	var next time.Time
	consider := func(at time.Time) {
		if !at.After(now) {
			at = now.Add(time.Millisecond)
		}
		if next.IsZero() || at.Before(next) {
			next = at
		}
	}
	for _, m := range h.minutes {
		consider(m.start.Add(serverHistoryDayInterval + serverHistoryDayWindow))
	}
	for _, g := range h.gaps {
		consider(g.to.Add(serverHistoryDayWindow))
	}
	for _, r := range h.restarts {
		consider(r.Add(serverHistoryDayWindow + time.Millisecond))
	}
	if len(h.warnings) > 1 {
		consider(h.warnings[1].at.Add(serverHistoryDayWindow))
	}
	return next, !next.IsZero()
}

func (h *serverResourcesHistory) wakeMaintenanceLocked() {
	if !h.maintRunning || h.maintClosed {
		return
	}
	select {
	case h.maintWake <- struct{}{}:
	default:
	}
}

func (h *serverResourcesHistory) ensureMaintenanceLocked() {
	if h.path == "" || h.maintClosed || h.clock == nil {
		return
	}
	if h.maintRunning {
		return
	}
	if !h.dirty {
		if _, ok := h.nextExpiryLocked(h.clock.Now().Round(0)); !ok {
			return
		}
	}
	h.maintRunning = true
	done := make(chan struct{})
	h.maintDone = done
	go h.maintenanceLoop(done)
}

func (h *serverResourcesHistory) maintenanceLoop(done chan struct{}) {
	defer close(done)
	for {
		h.mu.Lock()
		if h.maintClosed {
			h.maintRunning, h.maintDone = false, nil
			h.mu.Unlock()
			return
		}
		now := h.clock.Now().Round(0)
		h.pruneLocked(now)
		// With collection stopped there will be no next append to tidy the
		// file. Replace it once its last stored minute has expired, not once
		// per expired minute.
		if !h.flushedMinute.IsZero() && !h.flushedMinute.Add(serverHistoryDayInterval+serverHistoryDayWindow).After(now) {
			h.dirty = true
			h.persistLocked(now)
		}
		delay := time.Duration(-1)
		if h.dirty {
			delay = serverHistoryWriteRetry
		} else if next, ok := h.nextExpiryLocked(now); ok {
			delay = next.Sub(now)
			if delay < time.Millisecond {
				delay = time.Millisecond
			}
		} else {
			h.maintRunning, h.maintDone = false, nil
			h.mu.Unlock()
			return
		}
		h.mu.Unlock()
		ch, stop := h.clock.NewTimer(delay)
		select {
		case <-ch:
		case <-h.maintWake:
			stop()
			continue
		case <-h.maintClose:
			stop()
			h.mu.Lock()
			h.maintRunning, h.maintDone = false, nil
			h.mu.Unlock()
			return
		}
		stop()
		after := h.clock.Now().Round(0)
		h.mu.Lock()
		if h.maintClosed {
			h.maintRunning, h.maintDone = false, nil
			h.mu.Unlock()
			return
		}
		if !after.After(now) {
			// A closed synthetic clock returns already-due timers; stop instead
			// of spinning.
			h.maintRunning, h.maintDone = false, nil
			h.mu.Unlock()
			return
		}
		if h.dirty {
			h.pruneLocked(after)
			h.persistLocked(after)
		}
		h.mu.Unlock()
	}
}

func (h *serverResourcesHistory) closeMaintenance() {
	h.mu.Lock()
	if !h.maintClosed {
		h.maintClosed = true
		close(h.maintClose)
	}
	done := h.maintDone
	h.mu.Unlock()
	if done != nil {
		<-done
	}
}

func quarantineHistoryFile(path string, log *slog.Logger) bool {
	if err := os.Rename(path, path+serverHistoryRejectedSuffix); err != nil {
		if err := os.Remove(path + serverHistoryRejectedSuffix); err == nil {
			err = os.Rename(path, path+serverHistoryRejectedSuffix)
		}
		if err != nil {
			if log != nil {
				log.Warn("server_history_state", "outcome", "rejected", "reason", "set_aside_failed")
			}
			return false
		}
	}
	if log != nil {
		log.Warn("server_history_state", "outcome", "rejected", "reason", "invalid_server_history")
	}
	return true
}

func validHistorySummary(raw []int64, maxValue int64, bucketStart time.Time, maxSamples int) (serverHistorySummary, bool) {
	var s serverHistorySummary
	if len(raw) == 0 {
		return s, true
	}
	if len(raw) != 5 {
		return s, false
	}
	last, min, max, observedMS, samples := raw[0], raw[1], raw[2], raw[3], raw[4]
	if last < 0 || min < 0 || max < 0 || last > maxValue || min > maxValue || max > maxValue || min > last || last > max || observedMS <= 0 || samples < 1 || samples > int64(maxSamples) {
		return s, false
	}
	observed := time.UnixMilli(observedMS).UTC()
	if observed.After(bucketStart.Add(serverHistoryDayInterval)) || observed.Before(bucketStart.Add(-2*time.Minute)) {
		return s, false
	}
	s = serverHistorySummary{valid: true, last: last, min: min, max: max, observedAt: observed, samples: int(samples)}
	return s, true
}

func decodeHistoryDisk(data []byte) ([]serverHistoryMinute, []serverHistoryGap, []serverHistoryWarningEdge, []time.Time, bool) {
	dec := json.NewDecoder(bytes.NewReader(data))
	dec.DisallowUnknownFields()
	var disk serverHistoryDisk
	if err := dec.Decode(&disk); !utf8.Valid(data) || err != nil || dec.Decode(new(any)) != io.EOF || disk.Version != 1 || len(disk.Minutes) > serverHistoryMaxDayBuckets+2 || len(disk.Gaps) > serverHistoryMaxGaps || len(disk.Warnings) > serverHistoryMaxWarnings || len(disk.Restarts) > serverHistoryMaxRestarts {
		return nil, nil, nil, nil, false
	}
	minutes := make([]serverHistoryMinute, 0, len(disk.Minutes))
	var prevStart time.Time
	for i, d := range disk.Minutes {
		if d.Start <= 0 || d.Start%int64(serverHistoryDayInterval/time.Millisecond) != 0 || d.Samples < 1 || d.Samples > serverHistoryExpectedDaySamples {
			return nil, nil, nil, nil, false
		}
		start := time.UnixMilli(d.Start).UTC()
		if i > 0 && !start.After(prevStart) {
			return nil, nil, nil, nil, false
		}
		prevStart = start
		m := serverHistoryMinute{start: start, samples: d.Samples}
		if d.MemTotal != nil {
			if *d.MemTotal == 0 || *d.MemTotal > uint64(serverHistoryMaxMetricValue) {
				return nil, nil, nil, nil, false
			}
			m.memTotal, m.hasMemTotal = *d.MemTotal, true
		}
		if d.DiskCapacity != nil {
			if *d.DiskCapacity == 0 || *d.DiskCapacity > uint64(serverHistoryMaxMetricValue) {
				return nil, nil, nil, nil, false
			}
			m.diskCapacity, m.hasDiskCapcity = *d.DiskCapacity, true
		}
		var ok bool
		if m.memory, ok = validHistorySummary(d.Memory, serverHistoryMaxMetricValue, start, d.Samples); !ok {
			return nil, nil, nil, nil, false
		}
		if m.cpu, ok = validHistorySummary(d.CPU, 10000, start, d.Samples); !ok {
			return nil, nil, nil, nil, false
		}
		if m.memPressure, ok = validHistorySummary(d.MemPressure, 10000, start, d.Samples); !ok {
			return nil, nil, nil, nil, false
		}
		if m.cpuPressure, ok = validHistorySummary(d.CPUPressure, 10000, start, d.Samples); !ok {
			return nil, nil, nil, nil, false
		}
		if m.disk, ok = validHistorySummary(d.Disk, serverHistoryMaxMetricValue, start, d.Samples); !ok {
			return nil, nil, nil, nil, false
		}
		minutes = append(minutes, m)
	}
	gaps := make([]serverHistoryGap, 0, len(disk.Gaps))
	var prevEnd int64
	validReason := func(r string) bool { return r == "missed" || r == "stopped" || r == "clock" }
	for i, d := range disk.Gaps {
		if d.From <= 0 || d.To <= d.From || !validReason(d.Reason) || (i > 0 && d.From < prevEnd) {
			return nil, nil, nil, nil, false
		}
		prevEnd = d.To
		gaps = append(gaps, serverHistoryGap{from: time.UnixMilli(d.From).UTC(), to: time.UnixMilli(d.To).UTC(), reason: d.Reason})
	}
	warnings := make([]serverHistoryWarningEdge, 0, len(disk.Warnings))
	var prevWarn int64
	for i, w := range disk.Warnings {
		if w.At <= 0 || (i > 0 && w.At < prevWarn) || len(w.Reasons) > 3 {
			return nil, nil, nil, nil, false
		}
		prevWarn = w.At
		seen := map[string]bool{}
		ordered := true
		lastRank := -1
		for _, r := range w.Reasons {
			// CPU wait is no longer a warning, but v0.5.0 recorded it. Keep
			// those edges so that the rest of the day stays readable too.
			if seen[r] || (r != "memory_low" && r != "disk_low" && r != "cpu_wait") {
				return nil, nil, nil, nil, false
			}
			seen[r] = true
			rank := map[string]int{"memory_low": 0, "disk_low": 1, "cpu_wait": 2}[r]
			if rank <= lastRank {
				ordered = false
			}
			lastRank = rank
		}
		if !ordered || (w.Since != nil) != (len(w.Reasons) > 0) || w.Since != nil && (*w.Since <= 0 || *w.Since > w.At) {
			return nil, nil, nil, nil, false
		}
		edge := serverHistoryWarningEdge{at: time.UnixMilli(w.At).UTC(), reasons: append([]string{}, w.Reasons...)}
		if w.Since != nil {
			edge.since, edge.hasSince = time.UnixMilli(*w.Since).UTC(), true
		}
		warnings = append(warnings, edge)
	}
	restarts := make([]time.Time, 0, len(disk.Restarts))
	for i, r := range disk.Restarts {
		if r <= 0 || i > 0 && r < disk.Restarts[i-1] {
			return nil, nil, nil, nil, false
		}
		restarts = append(restarts, time.UnixMilli(r).UTC())
	}
	return minutes, gaps, warnings, restarts, true
}

func (h *serverResourcesHistory) load(now time.Time) {
	if h.loaded {
		return
	}
	now = now.Round(0).UTC()
	h.loaded = true
	if h.path == "" {
		return
	}
	reject := func() {
		if !quarantineHistoryFile(h.path, h.log) {
			h.fileOff = true
		}
	}
	info, err := os.Lstat(h.path)
	if errors.Is(err, os.ErrNotExist) {
		return
	}
	if err != nil || !privateSessionFile(info) || info.Size() > serverHistoryFileMaxBytes {
		reject()
		return
	}
	f, err := os.Open(h.path)
	if err != nil {
		reject()
		return
	}
	data, readErr := io.ReadAll(io.LimitReader(f, serverHistoryFileMaxBytes+1))
	_ = f.Close()
	if readErr != nil || len(data) > serverHistoryFileMaxBytes {
		reject()
		return
	}
	// The predecessor wrote one JSON document without a newline. Import it
	// on the next checkpoint. In a log, only a newline commits a record.
	h.mu.Lock()
	defer h.mu.Unlock()
	if !h.replayHistoryLocked(data, now) {
		reject()
		return
	}
	if n := len(h.minutes); n > 0 {
		h.lastCovered = h.minutes[n-1].start.Add(serverHistoryDayInterval)
	}
	if n := len(h.warnings); n > 0 {
		last := h.warnings[n-1]
		h.lastWarning = serverResourcesWarning{since: last.since, reasons: append([]string{}, last.reasons...)}
		h.warningKnown = true
	}
	h.pruneLocked(now)
	h.dirty = true
	h.persistLocked(now)
	h.ensureMaintenanceLocked()
}

func (h *serverResourcesHistory) replayHistoryLocked(data []byte, now time.Time) bool {
	type record struct {
		minutes  []serverHistoryMinute
		gaps     []serverHistoryGap
		warnings []serverHistoryWarningEdge
		restarts []time.Time
	}
	var records []record
	if !bytes.ContainsRune(data, '\n') {
		m, g, w, r, ok := decodeHistoryDisk(data)
		if !ok {
			return false
		}
		records = append(records, record{m, g, w, r})
	} else {
		for len(data) > 0 {
			line, rest, complete := bytes.Cut(data, []byte{'\n'})
			if !complete {
				break
			}
			m, g, w, r, ok := decodeHistoryDisk(line)
			if !ok {
				return false
			}
			records = append(records, record{m, g, w, r})
			data = rest
		}
	}
	if len(records) == 0 {
		return false
	}
	// Validate the appends as a sequence before touching live state.
	var minute, warning, restart time.Time
	for _, v := range records {
		if len(v.minutes) > 0 {
			if !v.minutes[0].start.After(minute) {
				return false
			}
			minute = v.minutes[len(v.minutes)-1].start
		}
		if len(v.warnings) > 0 {
			if !v.warnings[0].at.After(warning) {
				return false
			}
			warning = v.warnings[len(v.warnings)-1].at
		}
		if len(v.restarts) > 0 {
			if !v.restarts[0].After(restart) {
				return false
			}
			restart = v.restarts[len(v.restarts)-1]
		}
	}
	cut := now.Add(-serverHistoryDayWindow)
	for _, v := range records {
		for _, m := range v.minutes {
			if m.start.Add(serverHistoryDayInterval).After(cut) {
				h.minutes = append(h.minutes, m)
			}
		}
		for _, g := range v.gaps {
			if g.to.After(cut) {
				h.addGapLocked(g.from, g.to, g.reason)
			}
		}
		h.warnings = append(h.warnings, v.warnings...)
		h.restarts = append(h.restarts, v.restarts...)
	}
	return true
}

func (h *serverResourcesHistory) summaryReply(s serverHistorySummary) *serverHistorySummaryReply {
	if !s.valid {
		return nil
	}
	return &serverHistorySummaryReply{
		ObservedAt: formatServerTimestamp(s.observedAt),
		Last:       s.last, Min: s.min, Max: s.max, Samples: s.samples,
	}
}

type serverHistorySummaryReply struct {
	ObservedAt string `json:"observed_at"`
	Last       int64  `json:"last"`
	Min        int64  `json:"min"`
	Max        int64  `json:"max"`
	Samples    int    `json:"samples"`
}

type serverHistoryGapReply struct {
	From   string `json:"from"`
	To     string `json:"to"`
	Reason string `json:"reason"`
}
type serverHistoryWarningReply struct {
	At      string   `json:"at"`
	Since   *string  `json:"since"`
	Reasons []string `json:"reasons"`
}
type serverHistoryHourBucket struct {
	At             string                    `json:"at"`
	Coverage       string                    `json:"coverage"`
	Samples        int                       `json:"samples"`
	Memory         *serverMemoryReply        `json:"memory"`
	CPU            *serverHistoryCPUReading  `json:"cpu"`
	MemoryPressure *serverHistoryPSIReading  `json:"memory_pressure"`
	CPUPressure    *serverHistoryPSIReading  `json:"cpu_pressure"`
	Disk           *serverHistoryDiskReading `json:"disk"`
}
type serverHistoryCPUReading struct {
	ObservedAt string `json:"observed_at"`
	BusyBP     int    `json:"busy_bp"`
}
type serverHistoryPSIReading struct {
	ObservedAt  string `json:"observed_at"`
	SomeAvg10BP int    `json:"some_avg10_bp"`
}
type serverHistoryDiskReading struct {
	ObservedAt    string `json:"observed_at"`
	CapacityBytes uint64 `json:"capacity_bytes"`
	FreeBytes     uint64 `json:"free_bytes"`
}
type serverHistoryDayBucket struct {
	At               string                     `json:"at"`
	Coverage         string                     `json:"coverage"`
	Samples          int                        `json:"samples"`
	MemoryTotalBytes *uint64                    `json:"memory_total_bytes"`
	Memory           *serverHistorySummaryReply `json:"memory"`
	CPU              *serverHistorySummaryReply `json:"cpu"`
	MemoryPressure   *serverHistorySummaryReply `json:"memory_pressure"`
	CPUPressure      *serverHistorySummaryReply `json:"cpu_pressure"`
	DiskCapacity     *uint64                    `json:"disk_capacity_bytes"`
	Disk             *serverHistorySummaryReply `json:"disk"`
}
type serverHistoryHourReply struct {
	SchemaVersion     int                         `json:"schema_version"`
	Range             string                      `json:"range"`
	ResolutionSeconds int                         `json:"resolution_seconds"`
	From              string                      `json:"from"`
	To                string                      `json:"to"`
	Collection        string                      `json:"collection"`
	Buckets           []serverHistoryHourBucket   `json:"buckets"`
	Gaps              []serverHistoryGapReply     `json:"gaps"`
	Warnings          []serverHistoryWarningReply `json:"warnings"`
}
type serverHistoryDayReply struct {
	SchemaVersion     int                         `json:"schema_version"`
	Range             string                      `json:"range"`
	ResolutionSeconds int                         `json:"resolution_seconds"`
	From              string                      `json:"from"`
	To                string                      `json:"to"`
	Collection        string                      `json:"collection"`
	Buckets           []serverHistoryDayBucket    `json:"buckets"`
	Gaps              []serverHistoryGapReply     `json:"gaps"`
	Warnings          []serverHistoryWarningReply `json:"warnings"`
}

func historyWarningReplies(edges []serverHistoryWarningEdge, from, to time.Time) []serverHistoryWarningReply {
	out := make([]serverHistoryWarningReply, 0)
	var initial *serverHistoryWarningEdge
	for i := range edges {
		if edges[i].at.After(from) {
			break
		}
		initial = &edges[i]
	}
	reply := func(at time.Time, e serverHistoryWarningEdge) serverHistoryWarningReply {
		r := serverHistoryWarningReply{At: formatServerTimestamp(at), Reasons: append([]string{}, e.reasons...)}
		if e.hasSince {
			s := formatServerTimestamp(e.since)
			r.Since = &s
		}
		return r
	}
	if initial != nil && len(initial.reasons) > 0 {
		out = append(out, reply(from, *initial))
	}
	for _, e := range edges {
		if !e.at.After(from) || e.at.After(to) {
			continue
		}
		out = append(out, reply(e.at, e))
	}
	if len(out) > serverHistoryMaxWarnings {
		out = out[len(out)-serverHistoryMaxWarnings:]
	}
	return out
}

type historyInterval struct{ from, to time.Time }

func mergeHistoryCoverage(in []historyInterval, tolerance time.Duration) []historyInterval {
	if len(in) == 0 {
		return nil
	}
	sort.Slice(in, func(i, j int) bool {
		if !in[i].from.Equal(in[j].from) {
			return in[i].from.Before(in[j].from)
		}
		return in[i].to.Before(in[j].to)
	})
	out := in[:0]
	for _, iv := range in {
		if !iv.to.After(iv.from) {
			continue
		}
		if n := len(out); n > 0 && !iv.from.After(out[n-1].to.Add(tolerance)) {
			if iv.to.After(out[n-1].to) {
				out[n-1].to = iv.to
			}
			continue
		}
		out = append(out, iv)
	}
	return out
}

func historyGapReplies(uncovered []historyInterval, stored []serverHistoryGap, collection bool, leading map[int]bool) []serverHistoryGapReply {
	out := make([]serverHistoryGapReply, 0)
	defaultReason := func(i int) string {
		if !collection || leading[i] {
			return "stopped"
		}
		return "missed"
	}
	appendPiece := func(from, to time.Time, reason string) {
		if !to.After(from) || to.Sub(from) < time.Millisecond {
			return
		}
		if len(out) > 0 {
			last := &out[len(out)-1]
			if last.Reason == reason && last.To == formatServerTimestamp(from) {
				last.To = formatServerTimestamp(to)
				return
			}
		}
		if len(out) < serverHistoryMaxGaps {
			out = append(out, serverHistoryGapReply{From: formatServerTimestamp(from), To: formatServerTimestamp(to), Reason: reason})
		}
	}
	for i, u := range uncovered {
		cursor := u.from
		for _, g := range stored {
			if !g.to.After(cursor) || !g.from.Before(u.to) {
				continue
			}
			start := g.from
			if start.Before(cursor) {
				start = cursor
			}
			end := g.to
			if end.After(u.to) {
				end = u.to
			}
			if start.After(cursor) {
				appendPiece(cursor, start, defaultReason(i))
			}
			if end.After(start) {
				appendPiece(start, end, g.reason)
				cursor = end
			}
			if !cursor.Before(u.to) {
				break
			}
		}
		if cursor.Before(u.to) {
			appendPiece(cursor, u.to, defaultReason(i))
		}
	}
	return out
}

func historyUncovered(from, to time.Time, covered []historyInterval) []historyInterval {
	out := []historyInterval{}
	cursor := from
	for _, iv := range covered {
		if !iv.to.After(from) || !iv.from.Before(to) {
			continue
		}
		if iv.from.After(cursor) {
			out = append(out, historyInterval{cursor, iv.from})
		}
		if iv.to.After(cursor) {
			cursor = iv.to
		}
	}
	if cursor.Before(to) {
		out = append(out, historyInterval{cursor, to})
	}
	return out
}

func (h *serverResourcesHistory) hourReply(now time.Time, collection bool) serverHistoryHourReply {
	now = now.Round(0).UTC()
	from := now.Add(-serverHistoryHourWindow)
	h.mu.Lock()
	h.pruneLocked(now)
	h.ensureMaintenanceLocked()
	ring := append([]serverHistorySample{}, h.ring...)
	stored := append([]serverHistoryGap{}, h.gaps...)
	warnings := append([]serverHistoryWarningEdge{}, h.warnings...)
	h.mu.Unlock()

	out := serverHistoryHourReply{
		SchemaVersion: 1, Range: "hour", ResolutionSeconds: 2,
		From: formatServerTimestamp(from), To: formatServerTimestamp(now),
		Collection: map[bool]string{true: "on", false: "off"}[collection],
		Buckets:    make([]serverHistoryHourBucket, 0), Gaps: make([]serverHistoryGapReply, 0),
		Warnings: historyWarningReplies(warnings, from, now),
	}
	coverage := make([]historyInterval, 0, len(ring))
	for _, s := range ring {
		if !s.at.Add(serverHistoryHourInterval).After(from) || s.at.After(now) {
			continue
		}
		b := serverHistoryHourBucket{
			At: formatServerTimestamp(s.at), Coverage: "complete", Samples: 1,
		}
		if s.memory != nil {
			b.Memory = &serverMemoryReply{ObservedAt: formatServerTimestamp(s.memory.observed), TotalBytes: s.memory.total, AvailableBytes: s.memory.available}
		}
		if s.cpu != nil {
			b.CPU = &serverHistoryCPUReading{ObservedAt: formatServerTimestamp(s.cpu.observed), BusyBP: s.cpu.busyBP}
		}
		if s.memPSI != nil {
			b.MemoryPressure = &serverHistoryPSIReading{ObservedAt: formatServerTimestamp(s.memPSI.observed), SomeAvg10BP: s.memPSI.avg10BP}
		}
		if s.cpuPSI != nil {
			b.CPUPressure = &serverHistoryPSIReading{ObservedAt: formatServerTimestamp(s.cpuPSI.observed), SomeAvg10BP: s.cpuPSI.avg10BP}
		}
		if s.disk != nil {
			b.Disk = &serverHistoryDiskReading{ObservedAt: formatServerTimestamp(s.disk.observed), CapacityBytes: s.disk.capacity, FreeBytes: s.disk.free}
		}
		out.Buckets = append(out.Buckets, b)
		coverage = append(coverage, historyInterval{s.at, s.at.Add(serverHistoryHourInterval)})
	}
	if len(out.Buckets) == 0 {
		return out
	}
	merged := mergeHistoryCoverage(coverage, serverHistoryHourInterval/2)
	uncovered := historyUncovered(from, now, merged)
	leading := map[int]bool{}
	if len(uncovered) > 0 && len(out.Buckets) > 0 {
		first, _ := time.Parse(time.RFC3339Nano, out.Buckets[0].At)
		for i, u := range uncovered {
			if !u.to.After(first) {
				leading[i] = true
			}
		}
	}
	out.Gaps = historyGapReplies(uncovered, stored, collection, leading)
	return out
}

func (h *serverResourcesHistory) dayReply(now time.Time, collection bool) serverHistoryDayReply {
	now = now.Round(0).UTC()
	from := now.Add(-serverHistoryDayWindow)
	h.mu.Lock()
	h.pruneLocked(now)
	h.ensureMaintenanceLocked()
	minutes := append([]serverHistoryMinute{}, h.minutes...)
	if h.current != nil && h.current.samples > 0 {
		minutes = append(minutes, *h.current)
	}
	stored := append([]serverHistoryGap{}, h.gaps...)
	warnings := append([]serverHistoryWarningEdge{}, h.warnings...)
	h.mu.Unlock()
	sort.Slice(minutes, func(i, j int) bool { return minutes[i].start.Before(minutes[j].start) })

	out := serverHistoryDayReply{
		SchemaVersion: 1, Range: "day", ResolutionSeconds: 60,
		From: formatServerTimestamp(from), To: formatServerTimestamp(now),
		Collection: map[bool]string{true: "on", false: "off"}[collection],
		Buckets:    make([]serverHistoryDayBucket, 0), Gaps: make([]serverHistoryGapReply, 0),
		Warnings: historyWarningReplies(warnings, from, now),
	}
	coverage := make([]historyInterval, 0, len(minutes))
	for _, m := range minutes {
		if !m.start.Add(serverHistoryDayInterval).After(from) || m.start.After(now) {
			continue
		}
		b := serverHistoryDayBucket{
			At: formatServerTimestamp(m.start), Samples: m.samples,
			Coverage: "partial",
			Memory:   h.summaryReply(m.memory), CPU: h.summaryReply(m.cpu),
			MemoryPressure: h.summaryReply(m.memPressure), CPUPressure: h.summaryReply(m.cpuPressure),
			Disk: h.summaryReply(m.disk),
		}
		if m.samples >= serverHistoryCompleteDayCoverage {
			b.Coverage = "complete"
		}
		if m.hasMemTotal {
			v := m.memTotal
			b.MemoryTotalBytes = &v
		}
		if m.hasDiskCapcity {
			v := m.diskCapacity
			b.DiskCapacity = &v
		}
		out.Buckets = append(out.Buckets, b)
		coverage = append(coverage, historyInterval{m.start, m.start.Add(serverHistoryDayInterval)})
	}
	if len(out.Buckets) > serverHistoryMaxDayBuckets {
		drop := len(out.Buckets) - serverHistoryMaxDayBuckets
		out.Buckets = out.Buckets[drop:]
		coverage = coverage[drop:]
	}
	if len(out.Buckets) == 0 {
		return out
	}
	merged := mergeHistoryCoverage(coverage, 0)
	uncovered := historyUncovered(from, now, merged)
	leading := map[int]bool{}
	if len(uncovered) > 0 && len(out.Buckets) > 0 {
		first, _ := time.Parse(time.RFC3339Nano, out.Buckets[0].At)
		for i, u := range uncovered {
			if !u.to.After(first) {
				leading[i] = true
			}
		}
	}
	out.Gaps = historyGapReplies(uncovered, stored, collection, leading)
	return out
}

func (a *Auth) serverHistoryCollectionEnabled() bool {
	p, ok := a.broker.(siteRuleSnapshots)
	if !ok {
		return false
	}
	return siterules.ServerHistoryCollection(p.ReadSiteRulesSnapshot())
}

func (s *serverResourcesSampler) syncHistoryCollection() {
	if s.a.resourcesFixture != nil || s.a.historyFixture != nil {
		return
	}
	if !s.a.serverHistoryCollectionEnabled() {
		return
	}
	now := s.clock.Now()
	s.mu.Lock()
	if !s.running {
		s.startLocked(now)
	}
	s.mu.Unlock()
}

func (a *Auth) serverHistoryRequestShapeStrict(r *http.Request) (string, bool) {
	host := strings.TrimPrefix(a.cfg.Origin, "https://")
	if r.URL.Path != serverResourcesHistoryPath || r.URL.EscapedPath() != serverResourcesHistoryPath ||
		r.URL.RawPath != "" || r.URL.Fragment != "" || r.Host != host || r.TLS == nil || r.URL.ForceQuery {
		return "", false
	}
	// Only the one canonical literal query spelling is accepted.
	switch r.URL.RawQuery {
	case "range=hour":
		return "hour", true
	case "range=day":
		return "day", true
	}
	return "", false
}

func (a *Auth) serverResourcesHistoryHTTP(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Cache-Control", "no-store")
	s, ok := a.authenticatedNoRenew(r)
	if !ok {
		safe(w, 401, "authentication_required")
		return
	}
	rangeName, ok := a.serverHistoryRequestShapeStrict(r)
	if !ok {
		safe(w, 400, "invalid_request")
		return
	}
	if r.Method != http.MethodGet {
		w.Header().Set("Allow", "GET")
		safe(w, 405, "method_not_allowed")
		return
	}
	if r.ContentLength != 0 || len(r.TransferEncoding) != 0 || r.Header.Get("Upgrade") != "" {
		safe(w, 400, "invalid_request")
		return
	}
	if !a.serverResourcesAdmin(w, r, s, false) {
		return
	}
	if f := a.historyFixture; f != nil {
		reply := f.ServerResourcesHistoryReply(a.serverResources().clock.Now(), rangeName)
		if reply.Silence {
			select {
			case <-r.Context().Done():
			case <-time.After(60 * time.Second):
			}
			return
		}
		if reply.Status == http.StatusServiceUnavailable {
			if !a.serverResourcesAdmin(w, r, s, false) {
				return
			}
			safe(w, 503, "resources_unavailable")
			return
		}
		if reply.Status != 0 && reply.Status != http.StatusOK || len(reply.Body) > serverHistoryMaxReply {
			if !a.serverResourcesAdmin(w, r, s, false) {
				return
			}
			safe(w, 503, "resources_unavailable")
			return
		}
		if !a.serverResourcesAdmin(w, r, s, false) {
			return
		}
		w.Header().Set("Content-Type", "application/json")
		_, _ = w.Write(reply.Body)
		return
	}
	sampler := a.serverResources()
	sampler.syncHistoryCollection()
	collection := a.serverHistoryCollectionEnabled()
	now := sampler.clock.Now()
	var reply any
	if rangeName == "hour" {
		reply = sampler.history.hourReply(now, collection)
	} else {
		reply = sampler.history.dayReply(now, collection)
	}
	body, err := json.Marshal(reply)
	if err != nil || len(body) > serverHistoryMaxReply {
		if !a.serverResourcesAdmin(w, r, s, false) {
			return
		}
		safe(w, 503, "resources_unavailable")
		return
	}
	if !a.serverResourcesAdmin(w, r, s, false) {
		return
	}
	w.Header().Set("Content-Type", "application/json")
	_, _ = w.Write(body)
}
