//go:build linux

package daemon

import (
	"errors"
	"os"
	"path/filepath"
	"testing"
)

// The owner CLI only names the refusals a caller can act on. Taskfleet 0.36
// refuses a cancel during a pending merge and a create under a cancelled
// creator; both reach these callers as typed refusals, not "unavailable".
func TestTaskfleetOwnerNamedRefusals(t *testing.T) {
	home := t.TempDir()
	guard := filepath.Join(home, "guard")
	script := `#!/bin/sh
case "$2" in
cancel) code=merge_in_progress ;;
create) code=run_closed ;;
*) code=invented ;;
esac
printf '{"schema_version":1,"error":{"code":"%s","message":"synthetic"}}\n' "$code" >&2
exit 1
`
	if err := os.WriteFile(guard, []byte(script), 0700); err != nil {
		t.Fatal(err)
	}
	cli := taskfleetOwnerCLI{guard: guard, home: home, uid: os.Geteuid()}
	for _, tc := range []struct {
		args []string
		want error
	}{
		{[]string{"cancel", "01m53wnktnxb4w2xgdd79a66de"}, taskfleetOwnerRefusal("merge_in_progress")},
		{[]string{"create", "--kind=conversation"}, taskfleetOwnerRefusal("run_closed")},
		{[]string{"show", "01m53wnktnxb4w2xgdd79a66de"}, errTaskfleetOwnerUnavailable},
	} {
		_, err := cli.invoke(t.Context(), nil, nil, 64<<10, tc.args...)
		if !errors.Is(err, tc.want) && err != tc.want {
			t.Fatalf("%v: got %v, want %v", tc.args, err, tc.want)
		}
	}
	if !definitiveTaskfleetOwnerRefusal(taskfleetOwnerRefusal("merge_in_progress")) {
		t.Fatal("merge_in_progress is a definitive refusal of End")
	}
}
