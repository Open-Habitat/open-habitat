package gateway

import (
	"context"
	"os"
	"sync"
	"time"

	"github.com/open-habitat/open-habitat/internal/procmetrics"
	"golang.org/x/sys/unix"
)

type receivedCensusReport struct {
	value procmetrics.Report
	byPID map[uint32]procmetrics.Row
}

type censusReports struct {
	mu        sync.Mutex
	version   CensusBindingVersion
	boundAt   time.Time
	subjects  map[uint32]string
	lastInput map[uint32]time.Time
	byUID     map[uint32][]receivedCensusReport
}

// RunCensusReports is independent of page visits. It exposes nothing to the
// sender and never calls or starts anyone's daemon. Failure is optional: the
// reader still produces its per-program numbers while other fields are unknown.
func (a *Auth) RunCensusReports(ctx context.Context) {
	c := a.census
	if c == nil || !c.enabled {
		return
	}
	reader, ok := a.broker.(CensusBindingReader)
	if !ok {
		return
	}
	boot := procmetrics.Boot()
	if boot == "" {
		return
	}
	l, err := procmetrics.Listen()
	if err != nil {
		return
	}
	defer l.Close()
	defer os.Remove(procmetrics.Socket)
	stop := context.AfterFunc(ctx, func() { l.Close() })
	defer stop()
	go c.reports.watch(ctx, reader)
	payload := make([]byte, procmetrics.MaxPacket)
	control := make([]byte, unix.CmsgSpace(unix.SizeofUcred)+unix.CmsgSpace(4*16))
	for {
		n, uid, err := procmetrics.Receive(l, payload, control)
		if err != nil {
			return
		}
		if n != 0 {
			c.reports.accept(uid, payload[:n], boot, time.Now())
		}
	}
}

func (s *censusReports) watch(ctx context.Context, registry CensusBindingReader) {
	refresh := func() {
		readCtx, cancel := context.WithTimeout(ctx, 2*time.Second)
		defer cancel()
		rows, version, err := registry.CensusBindings(readCtx, false)
		s.mu.Lock()
		defer s.mu.Unlock()
		now := time.Now()
		if err != nil && now.Sub(s.boundAt) >= 2*procmetrics.Cadence {
			s.version = CensusBindingVersion{}
			s.subjects, s.byUID, s.lastInput = nil, nil, nil
			return
		}
		if err == nil && s.version != version {
			s.version = version
			s.byUID = map[uint32][]receivedCensusReport{}
			s.lastInput = map[uint32]time.Time{}
			s.subjects = make(map[uint32]string, len(rows))
			for _, row := range rows {
				s.subjects[row.UID] = row.Subject
			}
		}
		if err == nil {
			s.boundAt = now
		}
		for uid, samples := range s.byUID {
			for len(samples) > 0 && now.Sub(samples[0].value.At) >= 2*procmetrics.Cadence {
				samples = samples[1:]
			}
			if len(samples) == 0 {
				delete(s.byUID, uid)
			} else {
				s.byUID[uid] = samples
			}
		}
	}
	refresh()
	tick := time.NewTicker(procmetrics.Cadence)
	defer tick.Stop()
	for {
		select {
		case <-ctx.Done():
			return
		case <-tick.C:
			refresh()
		}
	}
}

func (s *censusReports) accept(uid uint32, packet []byte, boot string, now time.Time) {
	s.mu.Lock()
	defer s.mu.Unlock()
	if s.subjects[uid] == "" || now.Sub(s.boundAt) >= 2*procmetrics.Cadence || now.Sub(s.lastInput[uid]) < procmetrics.Cadence/2 {
		return
	}
	s.lastInput[uid] = now
	r, ok := procmetrics.Decode(packet, now, boot)
	if !ok || r.Subject != s.subjects[uid] {
		return
	}
	old := s.byUID[uid]
	if len(old) > 0 && !r.At.After(old[len(old)-1].value.At) {
		return
	}
	byPID := make(map[uint32]procmetrics.Row, len(r.Rows))
	for _, row := range r.Rows {
		byPID[row.PID] = row
	}
	if len(old) < 2 {
		old = append(old, receivedCensusReport{r, byPID})
	} else {
		old[0], old[1] = old[1], receivedCensusReport{r, byPID}
	}
	s.byUID[uid] = old
}

func (s *censusReports) aligned(version CensusBindingVersion, boot string, at, now time.Time) map[uint32]receivedCensusReport {
	s.mu.Lock()
	defer s.mu.Unlock()
	if s.version != version || now.Sub(s.boundAt) >= 2*procmetrics.Cadence {
		return nil
	}
	out := make(map[uint32]receivedCensusReport, len(s.byUID))
	for uid, reports := range s.byUID {
		for i := len(reports) - 1; i >= 0; i-- {
			r := reports[i]
			diff := at.Sub(r.value.At)
			if r.value.Boot == boot && diff >= -procmetrics.Window && diff <= procmetrics.Window && now.Sub(r.value.At) < 2*procmetrics.Cadence {
				out[uid] = r
				break
			}
		}
	}
	return out
}
