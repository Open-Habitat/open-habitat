package cli

import (
	"bytes"
	"os"
	"strings"
	"testing"
)

func TestHostAuditCommand(t *testing.T) {
	for _, tc := range []struct {
		args    []string
		code    int
		inError string
	}{
		{[]string{"show", "--help"}, 0, ""},
		{[]string{}, 1, "expected host audit show"},
		{[]string{"show", "--path", "/untrusted"}, 1, "expected host audit show"},
		{[]string{"show"}, 1, "root_required"},
	} {
		if tc.inError == "root_required" && os.Geteuid() == 0 {
			continue
		} // never read live audit files
		var out, diagnostic bytes.Buffer
		args := append([]string{"host", "audit", "--json"}, tc.args...)
		if code := Run(args, &out, &diagnostic); code != tc.code || !strings.Contains(diagnostic.String(), tc.inError) || code != 0 && out.Len() != 0 {
			t.Fatalf("%v: %d; stdout %q, stderr %q", args, code, &out, &diagnostic)
		}
		if tc.code == 0 && !strings.Contains(out.String(), `"command_path":["open-habitat","host","audit","show"]`) {
			t.Fatalf("missing command help: %s", &out)
		}
	}
}
