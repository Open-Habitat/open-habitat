//go:build linux

package host

import (
	"encoding/json"
	"errors"
	"os"
	"time"

	"golang.org/x/sys/unix"

	"github.com/open-habitat/open-habitat/internal/core"
	"github.com/open-habitat/open-habitat/internal/gateway"
	"github.com/open-habitat/open-habitat/internal/siterules"
	"github.com/open-habitat/open-habitat/internal/siterules/installed"
)

const gatewayStateDir = "/var/lib/open-habitat-gateway"

// publicLinkImpact observes the existing gateway-owned store once. A version
// 1 store still needs the old address reset; otherwise report only the count
// of current publications that a positive declared limit would end early.
// This forecast is informational, never part of a plan's approval.
func publicLinkImpact(uid uint32, days int) (pastLimit *int, legacy bool) {
	fd, err := openDir(gatewayStateDir, uid, true)
	if err != nil {
		return nil, false
	}
	defer unix.Close(fd)
	data, err := readPrivateAtLimit(fd, "view-links.json", uid, 32<<20)
	if errors.Is(err, os.ErrNotExist) && days > 0 {
		return new(int), false
	}
	if err != nil {
		return nil, false
	}
	var head struct {
		Version int `json:"version"`
	}
	if json.Unmarshal(data, &head) == nil && head.Version == 1 {
		return nil, true
	}
	if n, known := gateway.CountPublicLinksPastSiteLimit(data, time.Now(), days); known {
		return &n, false
	}
	return nil, false
}

// A browser limit already shortened existing publications.
func declaredPublicLinkDays(facts siterules.Snapshot) int {
	days, source, err := siterules.Value[int](facts, siterules.PublicLinks)
	if err != nil || source != siterules.Declared {
		return 0
	}
	return days
}

// Upgrade does not apply the proposed rules, so read what is installed. On
// pre-snapshot installations the gateway uses its configured maximum instead.
func upgradePublicLinkDays(s Site) int {
	if s.Views == nil {
		return 0
	}
	facts, err := installed.Read()
	if errors.Is(err, core.ErrOperatorFileMissing) {
		if days, ok := explicitSiteRule[int](s, siterules.PublicLinks); ok {
			return days
		}
		if s.Views.LinkMaxDays != nil {
			return *s.Views.LinkMaxDays
		}
	}
	if err != nil {
		return 0
	}
	return declaredPublicLinkDays(facts)
}
