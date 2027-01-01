//go:build linux

package cli

import (
	"bytes"
	"encoding/json"
	"strings"
	"testing"
)

func TestCalendarCommandHelp(t *testing.T) {
	for _, suffix := range []string{"", "list", "show", "create", "update", "delete"} {
		var out, stderr bytes.Buffer
		args := strings.Fields("agent calendar " + suffix + " --help --json")
		if code := Run(args, &out, &stderr); code != 0 || !json.Valid(out.Bytes()) || stderr.Len() != 0 {
			t.Fatalf("%v: status %d, out %s, error %s", args, code, &out, &stderr)
		}
	}
}

func TestCalendarCommandRejectsInvalidInputBeforeNetwork(t *testing.T) {
	const target = ` --account person@example.test --calendar /home --event /home/event.ics --timezone UTC `
	for _, suffix := range []string{
		"update" + target + `--if-match * --title New`,
		"update" + target + `--if-match W/"weak" --title New`,
		"update" + target + `--if-match "v1" --series --occurrence 2027-01-03 --title New`,
		"update" + target + `--if-match "v1" --start 2027-01-03`,
		"update" + target + `--if-match "v1"`,
		"delete" + target + `--if-match "v1"`,
		"delete" + target + `--if-match "v1" --dry-run --title invalid`,
		"list --from 2027-01-02 --to 2027-01-01 --timezone UTC",
		"list --from 2027-01-01 --to 2027-02-01 --timezone Local",
		"list --from 2027-01-01 --to 2027-02-01 --timezone UTC --timezone UTC",
		"show --account person@example.test --calendar /home --event /home/%2e%2e --timezone UTC",
		"show --account person@example.test --calendar /home --event https://provider.example.test/home/item.ics --timezone UTC",
		"create --account person@example.test --calendar /home --title Plan --start 2027-01-01 --end 2027-01-01T10:00:00Z --idempotency-key once",
		"create --account person@example.test --calendar /home --title Plan --start 2027-01-01 --end 2027-01-02 --attendee synthetic-secret --idempotency-key once",
		"create --account person@example.test --calendar /home --title Plan --start 2027-01-01 --end 2027-01-02 --idempotency-key",
		"create --account person@example.test --calendar /home --title Plan --start 2027-01-01 --end 2027-01-02 --idempotency-key once --dry-run --dry-run",
		"delete --account person@example.test --calendar /home --event /home/event.ics",
	} {
		var out, stderr bytes.Buffer
		args := strings.Fields("agent calendar " + suffix + " --json")
		if code := Run(args, &out, &stderr); code != 1 || out.Len() != 0 || !json.Valid(stderr.Bytes()) || !strings.Contains(stderr.String(), `"code":"invalid_arguments"`) || strings.Contains(stderr.String(), "synthetic-secret") {
			t.Errorf("unexpected validation result for %q: exit %d, out %s, error %s", suffix, code, &out, &stderr)
		}
	}
}
