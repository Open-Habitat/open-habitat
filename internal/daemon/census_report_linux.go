package daemon

import (
	"context"
	"os"
	"time"

	"github.com/open-habitat/open-habitat/internal/procmetrics"
)

func (c *ConversationController) watchCensusReports(ctx context.Context) {
	if c.cfg.UID != os.Geteuid() || c.cfg.Subject == "" {
		return
	}
	ticks := time.NewTicker(procmetrics.Cadence)
	defer ticks.Stop()
	var boot string
	for {
		select {
		case <-ctx.Done():
			return
		case <-ticks.C:
			if !procmetrics.Enabled(c.cfg.GatewayUID) {
				continue
			}
			if boot == "" {
				boot = procmetrics.Boot()
			}
			if boot == "" {
				continue
			}
			snapshot, err := c.accountResourcesSnapshot(ctx)
			if err != nil {
				continue
			}
			procmetrics.Send(ctx, c.cfg.GatewayUID, censusReport(snapshot, boot, c.cfg.Subject))
		}
	}
}

func censusReport(s *accountResourcesSnapshot, boot, subject string) procmetrics.Report {
	r := procmetrics.Report{Version: 1, Subject: subject, Boot: boot, At: s.SampledAt, Rows: []procmetrics.Row{}}
	type association struct {
		kind uint8
		key  int
	}
	groups := map[association]uint16{}
	for i, group := range s.Groups {
		for _, row := range group.Processes {
			if len(r.Rows) == procmetrics.MaxRows {
				return r
			}
			if row.startTicks == 0 {
				continue
			}
			a := association{}
			switch {
			case row.managedGroup != 0:
				a = association{procmetrics.ManagedProcess, row.managedGroup}
			case group.Kind == "worker":
				a = association{procmetrics.Worker, i}
			case group.Kind == "conversation":
				a = association{procmetrics.Conversation, i}
			}
			var id uint16
			if a.kind != procmetrics.Unassociated {
				id = groups[a]
				if id == 0 {
					id = uint16(len(groups) + 1)
					groups[a] = id
				}
			}
			r.Rows = append(r.Rows, procmetrics.Row{PID: uint32(row.PID), Start: row.startTicks, PSS: row.MemoryBytes, Disk: row.DiskBytesPerSecond, Kind: a.kind, Group: id})
		}
	}
	return r
}
