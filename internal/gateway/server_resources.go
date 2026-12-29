package gateway

import (
	"bufio"
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"io"
	"math/bits"
	"net/http"
	"os"
	"path/filepath"
	"sort"
	"strconv"
	"strings"
	"sync"
	"sync/atomic"
	"time"

	"github.com/open-habitat/open-habitat/internal/experimental"
)

const (
	serverResourcesPath       = "/api/v1/server/resources"
	serverResourcesExperiment = "server-resources"

	serverResourcesSampleInterval = 2 * time.Second
	serverResourcesStopAfter      = 30 * time.Second
	serverResourcesFreshFor       = 5 * time.Second
	serverResourcesDiskEvery      = 60 * time.Second
	serverResourcesDiskFreshFor   = 65 * time.Second
	serverResourcesDiskTimeout    = 3 * time.Second
	serverResourcesMaxReply       = 8 << 10
	serverResourcesMaxRequest     = 4 * time.Second

	serverResourcesMemorySetLowPct    = 15
	serverResourcesMemoryClearHighPct = 20
	serverResourcesDiskSetLowPct      = 5
	serverResourcesDiskClearHighPct   = 8
	serverResourcesCPUWaitSetBP       = 2000 // above 20%
	serverResourcesCPUWaitClearBP     = 1000 // below 10%
	serverResourcesMemoryClearAfter   = 60 * time.Second
	serverResourcesCPUWaitSetAfter    = 5 * time.Minute
	serverResourcesCPUWaitClearAfter  = 60 * time.Second

	serverResourcesRateBurst  = 12.0
	serverResourcesRateRefill = 6.0
)

// serverResourcesWithheld is a test seam over the release catalog. The
// server half ships before the browser half, so production withholds the
// experiment until the browser half lands. Overrides are atomic because a
// sampler's background probes may still be finishing in tests.
var serverResourcesWithheldState atomic.Int32 // 0 release catalog, 1 false, 2 true

func serverResourcesWithheld() bool {
	switch serverResourcesWithheldState.Load() {
	case 1:
		return false
	case 2:
		return true
	}
	return experimental.Withheld(serverResourcesExperiment)
}

// ServerResourcesFixtureReply is one synthetic answer for the browser lab.
type ServerResourcesFixtureReply struct {
	Body    []byte
	Status  int
	Silence bool
}

// ServerResourcesFixture replaces the machine readings in the synthetic
// browser host only. Production leaves AuthOptions.ServerResourcesFixture nil
// and samples the machine through the gateway's own sampler.
type ServerResourcesFixture interface {
	ServerResourcesReply(now time.Time) ServerResourcesFixtureReply
}

type serverResourcesClock interface {
	Now() time.Time
	NewTimer(time.Duration) (<-chan time.Time, func())
}

type realServerResourcesClock struct{ now func() time.Time }

func (c realServerResourcesClock) Now() time.Time { return c.now() }
func (c realServerResourcesClock) NewTimer(d time.Duration) (<-chan time.Time, func()) {
	t := time.NewTimer(d)
	return t.C, func() { t.Stop() }
}

type serverResourcesSampler struct {
	a     *Auth
	clock serverResourcesClock
	mu    sync.Mutex

	running  bool
	runID    uint64
	ticks    uint64
	wg       sync.WaitGroup
	diskWg   sync.WaitGroup
	lastRead time.Time
	callers  map[string]serverResourcesCaller

	latest          *serverResourcesTick
	waiters         map[chan struct{}]struct{}
	warning         serverWarningEngine
	cpu             cpuBaseline
	disk            serverDiskCache
	diskSeen        time.Time
	diskBusy        bool
	lastDiskAttempt time.Time

	rate    map[string]*serverResourcesBucket
	history *serverResourcesHistory
}

type serverResourcesCaller struct {
	at          time.Time
	key         string
	sessionID   string
	identity    Identity
	accessEmail string
}

type serverResourcesBucket struct {
	tokens float64
	at     time.Time
}

type serverResourcesTick struct {
	sampledAt time.Time
	memory    *serverMemoryReading
	cpu       *serverCPUReading
	memPSI    *serverPSIReading
	cpuPSI    *serverPSIReading
	disk      *serverDiskReading
	warning   serverResourcesWarning
}

type serverResourcesWarning struct {
	since   time.Time
	reasons []string
}

type serverMemoryReading struct {
	observed         time.Time
	total, available uint64
}

type serverCPUReading struct {
	observed    time.Time
	busyBP      int
	logicalCPUs int
	perCPUBP    []int
}

type serverPSIReading struct {
	observed time.Time
	avg10BP  int
}

type serverDiskReading struct {
	observed       time.Time
	capacity, free uint64
}

type serverDiskCache struct {
	valid   bool
	reading serverDiskReading
}

type cpuCounters struct {
	fields [8]uint64 // user nice system idle iowait irq softirq steal
}
type cpuBaseline struct {
	valid   bool
	agg     cpuCounters
	nums    []int
	cores   []cpuCounters // parallel to nums
	ordered []int         // sorted CPU numbers, same length
}

func newServerResourcesSampler(a *Auth) *serverResourcesSampler {
	clock := a.resourcesClock
	if clock == nil {
		clock = realServerResourcesClock{now: a.now}
	}
	s := &serverResourcesSampler{
		a:       a,
		clock:   clock,
		callers: map[string]serverResourcesCaller{},
		waiters: map[chan struct{}]struct{}{},
		rate:    map[string]*serverResourcesBucket{},
		history: newServerResourcesHistory(a, clock),
	}
	s.history.load(clock.Now())
	return s
}

func (a *Auth) serverResources() *serverResourcesSampler {
	a.resourcesOnce.Do(func() { a.resources = newServerResourcesSampler(a) })
	return a.resources
}

func formatServerTimestamp(t time.Time) string {
	return t.UTC().Format("2006-01-02T15:04:05.000Z")
}

func (t *serverResourcesTick) reply() serverResourcesReply {
	r := serverResourcesReply{SchemaVersion: 1, SampledAt: formatServerTimestamp(t.sampledAt)}
	if t.memory != nil {
		r.Memory = &serverMemoryReply{ObservedAt: formatServerTimestamp(t.memory.observed), TotalBytes: t.memory.total, AvailableBytes: t.memory.available}
	}
	if t.cpu != nil {
		var per []int
		if t.cpu.perCPUBP != nil {
			per = append([]int{}, t.cpu.perCPUBP...)
		}
		r.CPU = &serverCPUReply{ObservedAt: formatServerTimestamp(t.cpu.observed), BusyBP: t.cpu.busyBP, LogicalCPUs: t.cpu.logicalCPUs, PerCPUBP: per}
	}
	if t.memPSI != nil {
		r.MemoryPressure = &serverPSIReply{ObservedAt: formatServerTimestamp(t.memPSI.observed), SomeAvg10BP: t.memPSI.avg10BP}
	}
	if t.cpuPSI != nil {
		r.CPUPressure = &serverPSIReply{ObservedAt: formatServerTimestamp(t.cpuPSI.observed), SomeAvg10BP: t.cpuPSI.avg10BP}
	}
	if t.disk != nil {
		r.Disk = &serverDiskReply{ObservedAt: formatServerTimestamp(t.disk.observed), CapacityBytes: t.disk.capacity, FreeBytes: t.disk.free}
	}
	r.Warning.Reasons = append([]string{}, t.warning.reasons...)
	if !t.warning.since.IsZero() {
		since := formatServerTimestamp(t.warning.since)
		r.Warning.Since = &since
	}
	return r
}

type serverResourcesReply struct {
	SchemaVersion  int                `json:"schema_version"`
	SampledAt      string             `json:"sampled_at"`
	Memory         *serverMemoryReply `json:"memory"`
	CPU            *serverCPUReply    `json:"cpu"`
	MemoryPressure *serverPSIReply    `json:"memory_pressure"`
	CPUPressure    *serverPSIReply    `json:"cpu_pressure"`
	Disk           *serverDiskReply   `json:"disk"`
	Warning        serverWarningReply `json:"warning"`
}
type serverMemoryReply struct {
	ObservedAt     string `json:"observed_at"`
	TotalBytes     uint64 `json:"total_bytes"`
	AvailableBytes uint64 `json:"available_bytes"`
}
type serverCPUReply struct {
	ObservedAt  string `json:"observed_at"`
	BusyBP      int    `json:"busy_bp"`
	LogicalCPUs int    `json:"logical_cpus"`
	PerCPUBP    []int  `json:"per_cpu_bp"`
}
type serverPSIReply struct {
	ObservedAt  string `json:"observed_at"`
	SomeAvg10BP int    `json:"some_avg10_bp"`
}
type serverDiskReply struct {
	ObservedAt    string `json:"observed_at"`
	CapacityBytes uint64 `json:"capacity_bytes"`
	FreeBytes     uint64 `json:"free_bytes"`
}
type serverWarningReply struct {
	Since   *string  `json:"since"`
	Reasons []string `json:"reasons"`
}

func (a *Auth) procPath(parts ...string) string {
	root := a.resourcesProcRoot
	if root == "" {
		root = "/proc"
	}
	return filepath.Join(append([]string{root}, parts...)...)
}

func readFileBounded(path string, limit int64) ([]byte, bool) {
	f, err := os.Open(path)
	if err != nil {
		return nil, false
	}
	defer f.Close()
	b, err := io.ReadAll(io.LimitReader(f, limit+1))
	if err != nil || int64(len(b)) > limit {
		return nil, false
	}
	return b, true
}

func (s *serverResourcesSampler) readMemory(now func() time.Time) *serverMemoryReading {
	b, ok := readFileBounded(s.a.procPath("meminfo"), 64<<10)
	if !ok {
		return nil
	}
	m, ok := parseMeminfo(b)
	if !ok {
		return nil
	}
	return &serverMemoryReading{observed: now(), total: m.TotalBytes, available: m.AvailableBytes}
}

func parsePSIBasisPoints(s string) (int, bool) {
	if s == "" {
		return 0, false
	}
	parts := strings.Split(s, ".")
	if len(parts) > 2 || parts[0] == "" {
		return 0, false
	}
	whole := parts[0]
	for _, c := range whole {
		if c < '0' || c > '9' {
			return 0, false
		}
	}
	n, err := strconv.ParseUint(whole, 10, 64)
	if err != nil || n > 100 {
		return 0, false
	}
	frac := ""
	if len(parts) == 2 {
		frac = parts[1]
		if frac == "" {
			return 0, false
		}
		for _, c := range frac {
			if c < '0' || c > '9' {
				return 0, false
			}
		}
	}
	if n == 100 && strings.Trim(frac, "0") != "" {
		return 0, false
	}
	bp := n * 100
	if len(frac) >= 1 {
		bp += uint64(frac[0]-'0') * 10
	}
	if len(frac) >= 2 {
		bp += uint64(frac[1] - '0')
	}
	if len(frac) >= 3 && frac[2] >= '5' {
		bp++
	}
	if bp > 10000 {
		return 0, false
	}
	return int(bp), true
}

func parsePSI(b []byte) (int, bool) {
	found, hasAvg10 := false, false
	value := 0
	for _, line := range strings.Split(string(b), "\n") {
		fields := strings.Fields(line)
		if len(fields) == 0 || fields[0] != "some" {
			continue
		}
		if found {
			return 0, false
		}
		found = true
		for _, f := range fields[1:] {
			if !strings.HasPrefix(f, "avg10=") {
				continue
			}
			if hasAvg10 {
				return 0, false
			}
			v, ok := parsePSIBasisPoints(strings.TrimPrefix(f, "avg10="))
			if !ok {
				return 0, false
			}
			value, hasAvg10 = v, true
		}
	}
	if !found || !hasAvg10 {
		return 0, false
	}
	return value, true
}

func (s *serverResourcesSampler) readPSI(dir string, now func() time.Time) *serverPSIReading {
	b, ok := readFileBounded(s.a.procPath("pressure", dir), 4<<10)
	if !ok {
		return nil
	}
	bp, ok := parsePSI(b)
	if !ok {
		return nil
	}
	return &serverPSIReading{observed: now(), avg10BP: bp}
}

func parseCPULine(fields []string) (cpuCounters, bool) {
	if len(fields) < 9 { // name + eight counters
		return cpuCounters{}, false
	}
	var c cpuCounters
	for i := 0; i < 8; i++ {
		v, err := strconv.ParseUint(fields[i+1], 10, 64)
		if err != nil {
			return cpuCounters{}, false
		}
		c.fields[i] = v
	}
	return c, true
}

func parseProcStat(b []byte) (cpuCounters, []int, []cpuCounters, bool) {
	var agg cpuCounters
	aggOK := false
	cores := map[int]cpuCounters{}
	sc := bufio.NewScanner(bytes.NewReader(b))
	sc.Buffer(make([]byte, 0, 4096), len(b)+1)
	for sc.Scan() {
		f := strings.Fields(sc.Text())
		if len(f) == 0 {
			continue
		}
		if f[0] == "cpu" {
			if aggOK {
				return cpuCounters{}, nil, nil, false
			}
			c, ok := parseCPULine(f)
			if !ok {
				return cpuCounters{}, nil, nil, false
			}
			agg, aggOK = c, true
			continue
		}
		if !strings.HasPrefix(f[0], "cpu") {
			continue
		}
		numPart := strings.TrimPrefix(f[0], "cpu")
		if numPart == "" || numPart[0] == '0' && len(numPart) > 1 {
			return cpuCounters{}, nil, nil, false
		}
		n, err := strconv.Atoi(numPart)
		if err != nil || n < 0 || strconv.Itoa(n) != numPart {
			return cpuCounters{}, nil, nil, false
		}
		if _, dup := cores[n]; dup {
			return cpuCounters{}, nil, nil, false
		}
		c, ok := parseCPULine(f)
		if !ok {
			return cpuCounters{}, nil, nil, false
		}
		cores[n] = c
	}
	if sc.Err() != nil || !aggOK || len(cores) == 0 || len(cores) > 65536 {
		return cpuCounters{}, nil, nil, false
	}
	nums := make([]int, 0, len(cores))
	for n := range cores {
		nums = append(nums, n)
	}
	sort.Ints(nums)
	ordered := make([]cpuCounters, len(nums))
	for i, n := range nums {
		ordered[i] = cores[n]
	}
	return agg, nums, ordered, true
}

func counterDelta(prev, next cpuCounters) (total, idle, iowait uint64, ok bool) {
	var sum uint64
	for i := range next.fields {
		if next.fields[i] < prev.fields[i] {
			return 0, 0, 0, false
		}
		d := next.fields[i] - prev.fields[i]
		if ^uint64(0)-sum < d {
			return 0, 0, 0, false
		}
		sum += d
	}
	if sum == 0 {
		return 0, 0, 0, false
	}
	idle = next.fields[3] - prev.fields[3]
	iowait = next.fields[4] - prev.fields[4]
	if idle > sum || iowait > sum || idle > sum-iowait {
		return 0, 0, 0, false
	}
	return sum, idle, iowait, true
}

func roundBasisPoints(part, whole uint64) (int, bool) {
	if whole == 0 || part > whole {
		return 0, false
	}
	hi, lo := bits.Mul64(part, 10000)
	half := whole / 2
	var carry uint64
	lo, carry = bits.Add64(lo, half, 0)
	hi += carry
	if hi >= whole {
		return 0, false
	}
	q, _ := bits.Div64(hi, lo, whole)
	if q > 10000 {
		return 0, false
	}
	return int(q), true
}

func (s *serverResourcesSampler) readCPU(gap bool, now func() time.Time) *serverCPUReading {
	b, ok := readFileBounded(s.a.procPath("stat"), 8<<20)
	if !ok {
		s.mu.Lock()
		s.cpu = cpuBaseline{}
		s.mu.Unlock()
		return nil
	}
	agg, nums, cores, ok := parseProcStat(b)
	if !ok {
		s.mu.Lock()
		s.cpu = cpuBaseline{}
		s.mu.Unlock()
		return nil
	}
	s.mu.Lock()
	base := s.cpu
	topologySame := base.valid && len(base.nums) == len(nums)
	if topologySame {
		for i := range nums {
			if base.nums[i] != nums[i] {
				topologySame = false
				break
			}
		}
	}
	// The baseline moves to this tick even when the delta is unusable: the
	// next tick re-primes from here.
	s.cpu = cpuBaseline{valid: true, agg: agg, nums: nums, cores: cores}
	s.mu.Unlock()
	if gap || !base.valid || !topologySame {
		return nil
	}
	total, idle, iowait, ok := counterDelta(base.agg, agg)
	if !ok {
		return nil
	}
	busy := total - idle - iowait
	bp, ok := roundBasisPoints(busy, total)
	if !ok {
		return nil
	}
	var per []int
	if len(nums) <= 256 {
		good := true
		values := make([]int, len(nums))
		for i := range nums {
			ct, ci, cio, ok := counterDelta(base.cores[i], cores[i])
			if !ok {
				good = false
				break
			}
			cb := ct - ci - cio
			v, ok := roundBasisPoints(cb, ct)
			if !ok {
				good = false
				break
			}
			values[i] = v
		}
		if good {
			per = values
		}
	}
	return &serverCPUReading{observed: now(), busyBP: bp, logicalCPUs: len(nums), perCPUBP: per}
}

// serverWarningEngine keeps active reasons and their episode start apart from
// qualification streaks, which a gap resets.
type serverWarningEngine struct {
	active [3]bool
	since  time.Time

	memLowCount   int
	memClearStart time.Time
	diskClear     int
	cpuSetStart   time.Time
	cpuClearStart time.Time
}

func (w *serverWarningEngine) resetStreaks() {
	w.memLowCount = 0
	w.memClearStart = time.Time{}
	w.diskClear = 0
	w.cpuSetStart = time.Time{}
	w.cpuClearStart = time.Time{}
}

func belowPercent(value, total uint64, pct uint64) bool {
	return value*100 < total*pct
}
func abovePercent(value, total uint64, pct uint64) bool {
	return value*100 > total*pct
}

func (w *serverWarningEngine) update(tick time.Time, gap bool, mem *serverMemoryReading, disk *serverDiskReading, cpuPSI *serverPSIReading) serverResourcesWarning {
	return w.updateWithDiskFresh(tick, gap, mem, disk, true, cpuPSI)
}

func (w *serverWarningEngine) updateWithDiskFresh(tick time.Time, gap bool, mem *serverMemoryReading, disk *serverDiskReading, diskFresh bool, cpuPSI *serverPSIReading) serverResourcesWarning {
	if gap {
		w.resetStreaks()
	}
	// Memory: set below 15% twice, clear above 20% for 60 s.
	if mem == nil {
		w.memLowCount, w.memClearStart = 0, time.Time{}
	} else if !w.active[0] {
		w.memClearStart = time.Time{}
		if belowPercent(mem.available, mem.total, serverResourcesMemorySetLowPct) {
			w.memLowCount++
			if w.memLowCount >= 2 {
				w.active[0] = true
				w.memLowCount = 0
				w.memClearStart = time.Time{}
			}
		} else {
			w.memLowCount = 0
		}
	} else {
		w.memLowCount = 0
		if abovePercent(mem.available, mem.total, serverResourcesMemoryClearHighPct) {
			if w.memClearStart.IsZero() {
				w.memClearStart = tick
			} else if tick.Sub(w.memClearStart) >= serverResourcesMemoryClearAfter {
				w.active[0] = false
				w.memClearStart = time.Time{}
			}
		} else {
			w.memClearStart = time.Time{}
		}
	}
	// Disk: set below 5%, clear above 8% on two consecutive fresh
	// observations. Cached repetitions of the same observation neither
	// advance nor reset the streak.
	if disk == nil {
		w.diskClear = 0
	} else if !diskFresh {
		// The same validated volume reading served on another tick.
	} else if !w.active[1] {
		w.diskClear = 0
		if belowPercent(disk.free, disk.capacity, serverResourcesDiskSetLowPct) {
			w.active[1] = true
			w.diskClear = 0
		}
	} else if abovePercent(disk.free, disk.capacity, serverResourcesDiskClearHighPct) {
		w.diskClear++
		if w.diskClear >= 2 {
			w.active[1] = false
			w.diskClear = 0
		}
	} else {
		w.diskClear = 0
	}
	// CPU PSI some avg10: above 20% for 5 min, below 10% for 60 s.
	if cpuPSI == nil {
		w.cpuSetStart, w.cpuClearStart = time.Time{}, time.Time{}
	} else if !w.active[2] {
		w.cpuClearStart = time.Time{}
		if cpuPSI.avg10BP > serverResourcesCPUWaitSetBP {
			if w.cpuSetStart.IsZero() {
				w.cpuSetStart = tick
			} else if tick.Sub(w.cpuSetStart) >= serverResourcesCPUWaitSetAfter {
				w.active[2] = true
				w.cpuSetStart = time.Time{}
			}
		} else {
			w.cpuSetStart = time.Time{}
		}
	} else {
		w.cpuSetStart = time.Time{}
		if cpuPSI.avg10BP < serverResourcesCPUWaitClearBP {
			if w.cpuClearStart.IsZero() {
				w.cpuClearStart = tick
			} else if tick.Sub(w.cpuClearStart) >= serverResourcesCPUWaitClearAfter {
				w.active[2] = false
				w.cpuClearStart = time.Time{}
			}
		} else {
			w.cpuClearStart = time.Time{}
		}
	}
	reasons := []string{}
	if w.active[0] {
		reasons = append(reasons, "memory_low")
	}
	if w.active[1] {
		reasons = append(reasons, "disk_low")
	}
	if w.active[2] {
		reasons = append(reasons, "cpu_wait")
	}
	if len(reasons) == 0 {
		w.since = time.Time{}
	} else if w.since.IsZero() {
		w.since = tick
	}
	return serverResourcesWarning{since: w.since, reasons: reasons}
}

func (s *serverResourcesSampler) closeWaitersLocked() {
	for ch := range s.waiters {
		close(ch)
	}
	s.waiters = map[chan struct{}]struct{}{}
}

func (s *serverResourcesSampler) startLocked(now time.Time) {
	if s.running {
		return
	}
	s.running = true
	s.runID++
	runID := s.runID
	s.warning.resetStreaks()
	s.cpu = cpuBaseline{}
	s.latest = nil
	s.history.noteRunStart()
	s.wg.Add(1)
	go func() {
		defer s.wg.Done()
		s.loop(runID, now)
	}()
}

func (s *serverResourcesSampler) stillRunning(runID uint64) bool {
	s.mu.Lock()
	defer s.mu.Unlock()
	return s.running && s.runID == runID
}

func (s *serverResourcesSampler) stopCondition(now time.Time) bool {
	s.mu.Lock()
	running, last := s.running, s.lastRead
	s.mu.Unlock()
	if !running {
		return true
	}
	if serverResourcesWithheld() || !s.a.experiments().Allows(serverResourcesExperiment) {
		return true
	}
	if s.a.serverHistoryCollectionEnabled() {
		return false
	}
	return last.IsZero() || now.Sub(last) >= serverResourcesStopAfter
}

func (s *serverResourcesSampler) finish(runID uint64) {
	s.mu.Lock()
	defer s.mu.Unlock()
	if !s.running || s.runID != runID {
		return
	}
	s.running = false
	s.warning.resetStreaks()
	s.cpu = cpuBaseline{}
	s.latest = nil
	s.closeWaitersLocked()
}

func (s *serverResourcesSampler) loop(runID uint64, anchor time.Time) {
	interval := serverResourcesSampleInterval
	next := anchor
	gap := false
	for {
		now := s.clock.Now()
		if now.Before(next) {
			ch, stop := s.clock.NewTimer(next.Sub(now))
			<-ch
			stop()
			now = s.clock.Now()
			if now.Before(next) {
				continue
			}
		}
		if !now.Before(next.Add(interval)) {
			gap = true
			skip := now.Sub(next) / interval
			next = next.Add(skip * interval)
		}
		if s.stopCondition(now) {
			s.finish(runID)
			return
		}
		s.tick(gap)
		if !s.stillRunning(runID) {
			return
		}
		next = next.Add(interval)
		after := s.clock.Now()
		gap = false
		for next.Before(after) {
			next = next.Add(interval)
			gap = true
		}
	}
}

func (s *serverResourcesSampler) permit(c serverResourcesCaller) {
	now := s.clock.Now()
	c.at = now
	s.mu.Lock()
	defer s.mu.Unlock()
	s.callers[c.key] = c
	for k, v := range s.callers {
		if now.Sub(v.at) >= serverResourcesStopAfter {
			delete(s.callers, k)
		}
	}
	s.lastRead = now
	if !s.running {
		s.startLocked(now)
	}
}

func (s *serverResourcesSampler) pickCallerLocked(now time.Time) serverResourcesCaller {
	var best serverResourcesCaller
	for _, c := range s.callers {
		if now.Sub(c.at) >= serverResourcesStopAfter {
			continue
		}
		if best.key == "" || c.at.After(best.at) {
			best = c
		}
	}
	return best
}

func (s *serverResourcesSampler) tick(gap bool) {
	memory := s.readMemory(func() time.Time { return s.clock.Now() })
	cpu := s.readCPU(gap, func() time.Time { return s.clock.Now() })
	memPSI := s.readPSI("memory", func() time.Time { return s.clock.Now() })
	cpuPSI := s.readPSI("cpu", func() time.Time { return s.clock.Now() })
	tickTime := s.clock.Now()
	collection := s.a.serverHistoryCollectionEnabled()

	s.mu.Lock()
	var disk *serverDiskReading
	diskFresh := false
	if s.disk.valid {
		d := s.disk.reading
		age := tickTime.Sub(d.observed)
		if !d.observed.IsZero() && age >= 0 && age <= serverResourcesDiskFreshFor {
			disk = &d
			diskFresh = !d.observed.Equal(s.diskSeen)
			if diskFresh {
				s.diskSeen = d.observed
			}
		}
	}
	warn := s.warning.updateWithDiskFresh(tickTime, gap, memory, disk, diskFresh, cpuPSI)
	t := &serverResourcesTick{sampledAt: tickTime, memory: memory, cpu: cpu, memPSI: memPSI, cpuPSI: cpuPSI, disk: disk, warning: warn}
	s.latest = t
	s.ticks++
	s.closeWaitersLocked()

	launch := false
	unattended := false
	var caller serverResourcesCaller
	if !s.diskBusy && (s.lastDiskAttempt.IsZero() || tickTime.Sub(s.lastDiskAttempt) >= serverResourcesDiskEvery) && (len(s.callers) > 0 || collection) {
		caller = s.pickCallerLocked(tickTime)
		if caller.key != "" {
			launch = true
		} else if collection {
			launch = true
			unattended = true
		}
		if launch {
			s.lastDiskAttempt = tickTime
			s.diskBusy = true
		}
	}
	s.mu.Unlock()
	if launch {
		s.diskWg.Add(1)
		go func() {
			defer s.diskWg.Done()
			s.diskProbeFor(caller, unattended)
		}()
	}
	if s.a.serverHistoryFeaturePermitted() {
		s.history.record(t, gap)
	}
}

func (s *serverResourcesSampler) diskProbe(caller serverResourcesCaller) {
	s.diskProbeFor(caller, false)
}

func (s *serverResourcesSampler) diskProbeFor(caller serverResourcesCaller, unattended bool) {
	ctx, cancel := context.WithTimeout(context.Background(), serverResourcesDiskTimeout)
	defer cancel()
	ok := false
	store := func(f QuotaFilesystem, observed time.Time) bool {
		if observed.IsZero() || f.CapacityBytes == 0 || f.CapacityBytes > maxJSONQuota || f.FreeBytes > f.CapacityBytes {
			return false
		}
		s.mu.Lock()
		s.disk = serverDiskCache{valid: true, reading: serverDiskReading{observed: observed, capacity: f.CapacityBytes, free: f.FreeBytes}}
		s.diskBusy = false
		s.mu.Unlock()
		return true
	}
	if broker, isFS := s.a.broker.(BrokerFilesystem); isFS {
		permitted := false
		if unattended {
			permitted = s.a.serverHistoryCollectionEnabled()
		} else if caller.key != "" {
			_, permitted = s.a.serverResourcesPermittedSubject(ctx, caller)
		}
		if permitted {
			f, err := broker.ReadFilesystem(ctx)
			observed := s.clock.Now()
			if err == nil && (!unattended || s.a.serverHistoryCollectionEnabled()) {
				ok = store(f, observed)
			}
		}
	}
	if !ok && !unattended && caller.key != "" {
		// Brokers without the fixed filesystem read keep the live caller read.
		subject, permitted := s.a.serverResourcesPermittedSubject(ctx, caller)
		if permitted {
			if broker, isQuota := s.a.broker.(BrokerQuota); isQuota {
				_, f, err := broker.ReadQuota(ctx, subject)
				observed := s.clock.Now()
				if err == nil || errors.Is(err, ErrQuotaNotInUse) {
					ok = store(f, observed)
				}
			}
		}
	}
	if !ok {
		s.mu.Lock()
		s.disk = serverDiskCache{}
		s.diskBusy = false
		s.mu.Unlock()
	}
}

var errServerResourcesDisabled = errors.New("server resources experiment disabled")

func (s *serverResourcesSampler) await(ctx context.Context) (*serverResourcesTick, error) {
	for {
		now := s.clock.Now()
		s.mu.Lock()
		if t := s.latest; t != nil {
			age := now.Sub(t.sampledAt)
			if age >= 0 && age <= serverResourcesFreshFor {
				s.mu.Unlock()
				return t, nil
			}
		}
		if !s.running {
			s.mu.Unlock()
			if serverResourcesWithheld() || !s.a.experiments().Allows(serverResourcesExperiment) {
				return nil, errServerResourcesDisabled
			}
			s.mu.Lock()
			if !s.running {
				s.startLocked(s.clock.Now())
			}
		}
		ch := make(chan struct{})
		s.waiters[ch] = struct{}{}
		s.mu.Unlock()
		select {
		case <-ch:
		case <-ctx.Done():
			s.mu.Lock()
			delete(s.waiters, ch)
			s.mu.Unlock()
			return nil, ctx.Err()
		}
	}
}

func (s *serverResourcesSampler) allow(key string) bool {
	now := s.clock.Now()
	s.mu.Lock()
	defer s.mu.Unlock()
	b := s.rate[key]
	if b == nil {
		b = &serverResourcesBucket{tokens: serverResourcesRateBurst, at: now}
		s.rate[key] = b
	}
	if elapsed := now.Sub(b.at).Seconds(); elapsed > 0 {
		b.tokens += elapsed * serverResourcesRateRefill
		if b.tokens > serverResourcesRateBurst {
			b.tokens = serverResourcesRateBurst
		}
		b.at = now
	}
	if len(s.rate) > 1024 {
		for k, v := range s.rate {
			if now.Sub(v.at) > 60*time.Second {
				delete(s.rate, k)
			}
		}
	}
	if b.tokens < 1 {
		return false
	}
	b.tokens--
	return true
}

// serverResourcesCallerPermitted is the gateway-local part of a permitted
// caller: the release switch, site ceiling and a live session of the same
// identity and access email. It never performs daemon I/O.
func (a *Auth) serverResourcesCallerPermitted(c serverResourcesCaller) bool {
	if serverResourcesWithheld() || !a.experiments().Allows(serverResourcesExperiment) {
		return false
	}
	now := a.now()
	a.mu.Lock()
	defer a.mu.Unlock()
	s, ok := a.sessions[c.key]
	return ok && (c.sessionID == "" || s.id == c.sessionID) && s.identity == c.identity &&
		now.Before(s.idle) && now.Before(s.absolute) && !a.deniedLocked(s.identity.Subject) &&
		a.sessionHonouredLocked(s) && s.accessEmail == c.accessEmail &&
		(a.sessionFile == "" || a.sessionStoreHealthy())
}

func (a *Auth) serverResourcesPermittedSubject(ctx context.Context, c serverResourcesCaller) (string, bool) {
	if !a.serverResourcesCallerPermitted(c) {
		return "", false
	}
	on, err := a.accountExperimentEnabledShared(ctx, c.identity, serverResourcesExperiment)
	if err != nil || !on {
		return "", false
	}
	// The preference read may have waited; only a still-current caller may
	// make the broker read.
	if !a.serverResourcesCallerPermitted(c) {
		return "", false
	}
	return c.identity.Subject, true
}

type serverResourcesPrefCheck struct {
	done chan struct{}
	on   bool
	err  error
}

func (a *Auth) accountExperimentEnabledShared(ctx context.Context, target Identity, experiment string) (bool, error) {
	key := target.Provider + "\x00" + target.Subject + "\x00" + strconv.Itoa(target.UID) + "\x00" + target.Socket + "\x00" + experiment
	a.prefMu.Lock()
	if a.prefChecks == nil {
		a.prefChecks = map[string]*serverResourcesPrefCheck{}
	}
	if c := a.prefChecks[key]; c != nil {
		a.prefMu.Unlock()
		select {
		case <-c.done:
			return c.on, c.err
		case <-ctx.Done():
			return false, ctx.Err()
		}
	}
	c := &serverResourcesPrefCheck{done: make(chan struct{})}
	a.prefChecks[key] = c
	a.prefMu.Unlock()
	go func() {
		on, err := a.accountExperimentEnabled(context.Background(), target, experiment)
		c.on, c.err = on, err
		a.prefMu.Lock()
		if a.prefChecks[key] == c {
			delete(a.prefChecks, key)
		}
		a.prefMu.Unlock()
		close(c.done)
	}()
	select {
	case <-c.done:
		return c.on, c.err
	case <-ctx.Done():
		return false, ctx.Err()
	}
}

func (a *Auth) serverResourcesRequestShape(r *http.Request) bool {
	host := strings.TrimPrefix(a.cfg.Origin, "https://")
	return a.exact(r, serverResourcesPath) && r.URL.Path == serverResourcesPath &&
		r.URL.EscapedPath() == serverResourcesPath && r.URL.RawPath == "" &&
		r.URL.RawQuery == "" && !r.URL.ForceQuery && r.URL.Fragment == "" &&
		r.Host == host && r.TLS != nil
}

func (a *Auth) serverResourcesCommitCheck(w http.ResponseWriter, r *http.Request, s session) bool {
	again, ok := a.authenticatedNoRenew(r)
	if !ok || again.identity != s.identity || again.csrf != s.csrf {
		safe(w, 401, "authentication_required")
		return false
	}
	if serverResourcesWithheld() || !a.experiments().Allows(serverResourcesExperiment) {
		safe(w, 403, "experiment_disabled")
		return false
	}
	return true
}

func (a *Auth) serverResourcesHTTP(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Cache-Control", "no-store")
	s, ok := a.authenticatedNoRenew(r)
	if !ok {
		safe(w, 401, "authentication_required")
		return
	}
	if !a.serverResourcesRequestShape(r) {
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
	if serverResourcesWithheld() || !a.experiments().Allows(serverResourcesExperiment) {
		safe(w, 403, "experiment_disabled")
		return
	}
	sampler := a.serverResources()
	key := ""
	if c, err := r.Cookie(cookieName); err == nil {
		key = a.cookieKey(c.Value)
	}
	if key == "" {
		key = s.id
	}
	if key == "" {
		key = s.csrf
	}
	if !sampler.allow(key) {
		w.Header().Set("Retry-After", "2")
		safe(w, 429, "rate_limited")
		return
	}
	ctx, cancel := context.WithTimeout(r.Context(), serverResourcesMaxRequest)
	defer cancel()
	on, err := a.accountExperimentEnabledShared(ctx, s.identity, serverResourcesExperiment)
	if err != nil {
		if !a.serverResourcesCommitCheck(w, r, s) {
			return
		}
		safe(w, 503, "resources_unavailable")
		return
	}
	if !on {
		if !a.serverResourcesCommitCheck(w, r, s) {
			return
		}
		safe(w, 403, "experiment_disabled")
		return
	}
	if f := a.resourcesFixture; f != nil {
		reply := f.ServerResourcesReply(sampler.clock.Now())
		if reply.Silence {
			select {
			case <-r.Context().Done():
			case <-time.After(60 * time.Second):
			}
			return
		}
		if reply.Status == http.StatusServiceUnavailable {
			if !a.serverResourcesCommitCheck(w, r, s) {
				return
			}
			safe(w, 503, "resources_unavailable")
			return
		}
		if reply.Status != 0 && reply.Status != http.StatusOK || len(reply.Body) > serverResourcesMaxReply {
			if !a.serverResourcesCommitCheck(w, r, s) {
				return
			}
			safe(w, 503, "resources_unavailable")
			return
		}
		if !a.serverResourcesCommitCheck(w, r, s) {
			return
		}
		w.Header().Set("Content-Type", "application/json")
		_, _ = w.Write(reply.Body)
		return
	}
	if !a.serverResourcesCommitCheck(w, r, s) {
		return
	}
	sampler.permit(serverResourcesCaller{key: key, sessionID: s.id, identity: s.identity, accessEmail: s.accessEmail})
	tick, err := sampler.await(ctx)
	if err != nil {
		if !a.serverResourcesCommitCheck(w, r, s) {
			return
		}
		if errors.Is(err, errServerResourcesDisabled) {
			safe(w, 403, "experiment_disabled")
			return
		}
		safe(w, 503, "resources_unavailable")
		return
	}
	body, err := json.Marshal(tick.reply())
	if err != nil || len(body) > serverResourcesMaxReply {
		safe(w, 503, "resources_unavailable")
		return
	}
	if !a.serverResourcesCommitCheck(w, r, s) {
		return
	}
	w.Header().Set("Content-Type", "application/json")
	_, _ = w.Write(body)
}
