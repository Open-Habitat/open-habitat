//go:build linux

package cli

import (
	"encoding/json"
	"testing"

	"github.com/open-habitat/open-habitat/internal/host"
)

func TestDoctorOptionalBrowser(t *testing.T) {
	for _, status := range []string{"pass", "fail", "unavailable"} {
		result, err := doctorBrowserResult("gateway", nil, host.Check{Code: "server_browser.chrome", Status: status, Reason: "test_reason"})
		if err != nil {
			t.Fatal(err)
		}
		var data struct {
			Data struct {
				Checks []struct {
					ID, Status, Verification string
					Fix                      string `json:"fix_suggestion"`
				}
				Summary map[string]int
			}
		}
		b, err := json.Marshal(result)
		if err != nil {
			t.Fatal(err)
		}
		if err := json.Unmarshal(b, &data); err != nil {
			t.Fatal(err)
		}
		if len(data.Data.Checks) != 1 || data.Data.Summary["fail"] != 0 {
			t.Fatalf("result=%s", b)
		}
		row := data.Data.Checks[0]
		if status == "pass" {
			if row.Status != "ok" {
				t.Fatalf("result=%s", b)
			}
		} else if row.Status != "warn" || row.Fix != host.ServerBrowserInstallCommand || row.Verification != host.ServerBrowserVerifyCommand {
			t.Fatalf("result=%s", b)
		}
	}
}
