//go:build linux

package daemon

import (
	"errors"
	"net/http"

	"github.com/open-habitat/open-habitat/internal/core"
	"github.com/open-habitat/open-habitat/internal/siterules"
)

const AgentPageReaderPolicyPath = "/agent/v1/page-reader-policy"

func pageReaderPolicy(home string) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Method != http.MethodGet || !browserBodyless(r) {
			snapshotError(w, 400, "invalid_arguments")
			return
		}
		read := homeRules(home)
		if read == nil {
			read = installedSiteRules
		}
		facts, err := read()
		if errors.Is(err, core.ErrOperatorFileMissing) {
			err = nil
		}
		_, _, enabled, known := siterules.ToolRules(facts, err)
		state := "on"
		if !known {
			state = "unknown"
		} else if !enabled {
			state = "off"
		}
		preferences, _ := readPreferences(home)
		historyJSON(w, map[string]any{"schema_version": 1, "state": state, "language": preferences.Language})
	})
}
