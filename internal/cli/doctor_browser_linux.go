//go:build linux

package cli

import (
	"context"

	"github.com/open-habitat/open-habitat/internal/host"
)

func doctorWithServerBrowser(component any, checks []any) (any, error) {
	return doctorBrowserResult(component, checks, host.ServerBrowserCheck(context.Background()))
}

func doctorBrowserResult(component any, checks []any, check host.Check) (any, error) {
	ok, warn := len(checks), 0
	row := map[string]any{"id": check.Code, "status": "ok", "message": check.Reason}
	if check.Status == "pass" {
		ok++
	} else {
		warn++
		row["status"] = "warn"
		row["fix_suggestion"] = host.ServerBrowserInstallCommand
		row["verification"] = host.ServerBrowserVerifyCommand
	}
	checks = append(checks, row)
	return envelope(map[string]any{"component": component, "checks": checks, "summary": map[string]int{"ok": ok, "warn": warn, "fail": 0}}), nil
}
