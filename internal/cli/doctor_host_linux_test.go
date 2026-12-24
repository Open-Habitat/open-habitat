//go:build linux

package cli

import (
	"bytes"
	"strings"
	"testing"
)

func TestDoctorHostArgumentAndHelpContract(t *testing.T) {
	for _, args := range [][]string{{"--host", "--host"}, {"--host", "--component", "daemon"}, {"--host", "--site", "relative"}, {"--host", "--site"}, {"--host", "--repair"}, {"--host", "--dry-run"}} {
		if _, err := parseHostDoctor(args); err == nil {
			t.Errorf("unexpected acceptance: %v", args)
		}
	}
	for _, args := range [][]string{{"--host"}, {"--host", "--site", "/etc/open-habitat/site.json"}} {
		if site, err := parseHostDoctor(args); err != nil || site != "/etc/open-habitat/site.json" {
			t.Errorf("site = %q, err = %v", site, err)
		}
	}
	var out, stderr bytes.Buffer
	if code := Run([]string{"doctor", "--host", "--help", "--json"}, &out, &stderr); code != 0 {
		t.Fatalf("help failed: %s", &stderr)
	}
	text := out.String()
	if !strings.Contains(text, `"--host"`) || !strings.Contains(text, `"--site"`) || strings.Contains(text, `"--repair"`) != (doctorRepair != nil) {
		t.Fatalf("help differs from compiled routes: %s", text)
	}
	out.Reset()
	stderr.Reset()
	args := []string{"doctor", "--host", "--repair", "--site", "/fictional/place/site.json", "--json"}
	if code := Run(args, &out, &stderr); code != 1 || !strings.Contains(stderr.String(), "invalid_arguments") || out.Len() != 0 {
		t.Fatalf("unapproved repair did not refuse at argument parsing: %d %s %s", code, &out, &stderr)
	}
}
