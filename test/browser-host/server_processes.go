package main

import (
	"context"
	"sync/atomic"
	"time"

	"github.com/open-habitat/open-habitat/internal/gateway"
	"github.com/open-habitat/open-habitat/internal/procmetrics"
	"github.com/open-habitat/open-habitat/internal/procreader"
)

type censusFixture struct{ mode atomic.Int32 }

func (f *censusFixture) enabled() bool { return f.mode.Load() != 0 }
func (f *censusFixture) set(name string) bool {
	mode, ok := map[string]int32{"off": 0, "accounts": 1, "partial": 2, "unavailable": 3}[name]
	if ok {
		f.mode.Store(mode)
	}
	return ok
}

func (f *censusFixture) read(now time.Time) procreader.Snapshot {
	rows := []procreader.Row{}
	add := func(uid uint32, name string, ram, cpu uint64, svc bool) {
		rows = append(rows, procreader.Row{UID: uid, PID: uint32(800 + len(rows)), StartTicks: 50000, UniformUID: true, Program: name, AgeSeconds: 1760, RSSBytes: &ram, CPUBP: &cpu, Service: svc})
	}
	add(21001, "pi", 785<<20, 3200, false)
	add(21001, "node", 315<<20, 1200, false)
	add(21002, "chromium", 4100<<20, 14000, false)
	add(21002, "python", 460<<20, 4300, false)
	add(21003, "rustc", 2300<<20, 8600, false)
	add(21003, "cargo", 580<<20, 1250, false)
	add(21003, "unknown", 160<<20, 150, false)
	add(0, "systemd-journal", 82<<20, 10, true)
	return procreader.Snapshot{Boot: "00000000-0000-4000-8000-000000000001", SampledAt: now, Partial: f.mode.Load() == 2, Rows: rows}
}

func (b *fixtureBroker) CensusReportsFixture(s procreader.Snapshot) map[uint32]procmetrics.Report {
	subject := map[uint32]string{21001: "42", 21002: "43", 21003: "44"}
	out := map[uint32]procmetrics.Report{}
	for i, row := range s.Rows {
		if subject[row.UID] == "" {
			continue
		}
		if s.Partial && i%2 == 0 {
			continue
		}
		p := out[row.UID]
		p.Version, p.Subject, p.At, p.Boot = 1, subject[row.UID], s.SampledAt, s.Boot
		pss := *row.RSSBytes * 3 / 4
		disk := uint64((i*i + 1) * 200_000)
		kind, group := procmetrics.Conversation, uint16(1)
		if row.Program == "rustc" {
			kind, group = procmetrics.Worker, 2
		}
		if row.Program == "unknown" {
			kind, group = procmetrics.Unassociated, 0
		}
		p.Rows = append(p.Rows, procmetrics.Row{PID: row.PID, Start: row.StartTicks, PSS: &pss, Disk: &disk, Kind: kind, Group: group})
		out[row.UID] = p
	}
	return out
}

func (b *fixtureBroker) CensusBindings(_ context.Context, headOnly bool) ([]gateway.CensusBinding, gateway.CensusBindingVersion, error) {
	v := gateway.CensusBindingVersion{Generation: 1, Epoch: 1}
	if headOnly {
		return nil, v, nil
	}
	return []gateway.CensusBinding{{UID: 21001, Subject: "42"}, {UID: 21002, Subject: "43"}, {UID: 21003, Subject: "44"}}, v, nil
}
