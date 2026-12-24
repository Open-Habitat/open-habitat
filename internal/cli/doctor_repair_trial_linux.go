//go:build linux && newest_release_trial

package cli

import "github.com/open-habitat/open-habitat/internal/host"

func init() { doctorRepair = host.Repair }
