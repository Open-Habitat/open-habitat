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
	mode, ok := map[string]int32{"off": 0, "accounts": 1, "partial": 2, "unavailable": 3, "three": 4}[name]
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
	type program struct {
		name     string
		count    int
		ram, cpu uint64
	}
	populate := func(uid uint32, programs []program) {
		for _, p := range programs {
			for i := 0; i < p.count; i++ {
				add(uid, p.name, p.ram<<20, p.cpu, false)
			}
		}
	}
	// Two people with two hundred processes each, but only a handful of
	// different programs. This exercises paging as well as browser grouping.
	populate(21001, []program{
		{"bash", 30, 6, 2}, {"taskfleet", 20, 22, 10}, {"chromium", 13, 60, 90}, {"cargo", 8, 14, 20}, {"rustc", 2, 245, 4900}, {"npm", 12, 31, 24}, {"node", 28, 49, 60}, {"rg", 6, 7, 10}, {"shell-tools", 40, 6, 2}, {"podman", 3, 18, 40}, {"tigervnc", 1, 70, 95}, {"python", 37, 22, 12},
	})
	populate(21002, []program{
		{"bash", 36, 6, 2}, {"taskfleet", 18, 28, 12}, {"chromium", 21, 92, 140}, {"node", 40, 62, 70}, {"compile", 12, 97, 420}, {"shell-tools", 40, 9, 2}, {"python", 33, 30, 40},
	})
	if f.mode.Load() == 4 {
		populate(21003, []program{{"pi", 2, 300, 800}, {"cargo", 2, 19, 28}, {"unknown", 2, 90, 120}})
	}
	add(0, "systemd-journal", 82<<20, 10, true)
	add(0, "systemd-logind", 16<<20, 10, true)
	add(0, "sshd", 31<<20, 12, true)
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
		disk := uint64((i%22 + 1) * 200_000)
		kind, group := procmetrics.Conversation, uint16(i%4+1)
		if row.Program == "rustc" {
			kind, group = procmetrics.Worker, 2
		}
		if row.Program == "unknown" {
			kind, group = procmetrics.Unassociated, 0
		}
		measurement := &pss
		if row.UID == 21002 && row.Program == "shell-tools" {
			measurement = nil
		}
		p.Rows = append(p.Rows, procmetrics.Row{PID: row.PID, Start: row.StartTicks, PSS: measurement, Disk: &disk, Kind: kind, Group: group})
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
