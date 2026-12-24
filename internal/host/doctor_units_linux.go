//go:build linux

package host

import (
	"errors"
	"fmt"
	"os"
	"path/filepath"
	"strings"

	"golang.org/x/sys/unix"
)

func doctorOverrideFinding(err error) Finding {
	f := Finding{Outcome: "blocked", Condition: "effective_unit_policy_unverified", Scope: "system services",
		Effect:        "An effective fragment or override cannot be trusted; restarting with it could change how the site runs. No override will be overwritten.",
		FixSuggestion: "/usr/bin/systemd-analyze --system unit-paths"}
	var override *unitOverrideError
	if !errors.As(err, &override) {
		return f
	}
	if override.unit != "" {
		f.Scope = override.unit
	}
	f.File = override.path
	f.FixSuggestion = unitStatCommand(f.File)
	if !override.directory {
		// The expected product policy has no such file. Never follow a mask,
		// symlink, or other untrusted file kind to read its target as root.
		if info, e := os.Lstat(f.File); e == nil && info.Mode().IsRegular() && info.Size() > 0 {
			f.FixSuggestion = "/usr/bin/diff --no-dereference -u -- /dev/null " + shellWord(f.File)
		}
	}
	return f
}

func doctorEffectiveUnitFinding(err error) Finding {
	var override *unitOverrideError
	if errors.As(err, &override) {
		return doctorOverrideFinding(err)
	}
	f := Finding{Outcome: "blocked", Condition: "effective_unit_policy_mismatch", Scope: "system services",
		Effect:        "The effective unit policy changed or could not be verified.",
		FixSuggestion: "/usr/bin/systemctl show --property=FragmentPath,DropInPaths --"}
	var unit *effectiveUnitError
	if errors.As(err, &unit) {
		f.Scope = unit.unit
		f.File = unit.expected
		if actual := unit.fields["FragmentPath"]; actual != unit.expected && filepath.IsAbs(actual) {
			f.File = actual
		} else if dropIn := unit.fields["DropInPaths"]; filepath.IsAbs(dropIn) {
			// With multiple loaded drop-ins systemctl shows the complete list.
			f.File = ""
			if !strings.ContainsAny(dropIn, " \t") {
				f.File = dropIn
			}
		}
		f.Effect = "The effective unit must use " + unit.expected + " with no overrides for this probe instance. Inspect what systemd actually loaded before restarting it."
		f.FixSuggestion += " " + shellWord(unitProbeName(unit.unit))
		return f
	}
	for _, base := range productUnitFragments {
		f.FixSuggestion += " " + shellWord(unitProbeName(base))
	}
	return f
}

func unitStatCommand(path string) string {
	return "/usr/bin/stat --printf='uid=%u mode=0%a type=%F %N\\n' -- " + shellWord(path)
}

func doctorPolicyDifference(p policyFile, got policySnapshot, err error, owner uint32) Finding {
	f := Finding{Outcome: "blocked", Condition: "local_policy_difference", Scope: p.Path, File: p.Path,
		Effect: "The managed file differs from the expected product file. Maintenance will not overwrite an unknown edit."}
	if base := filepath.Base(p.Path); strings.HasSuffix(base, ".service") || strings.HasSuffix(base, ".socket") {
		f.Scope = base
	} else if parent := filepath.Base(filepath.Dir(p.Path)); strings.HasSuffix(parent, ".service.d") || strings.HasSuffix(parent, ".socket.d") {
		f.Scope = strings.TrimSuffix(parent, ".d")
	}
	// Use the rendered product expectation for this site, not a byte list from
	// a generation that might predate it. Do not copy observed bytes to JSON.
	diff := func(path string) string {
		return "printf %s " + shellWord(p.Content) + " | /usr/bin/diff --no-dereference -u --label expected --label " + shellWord(p.Path) + " -- - " + shellWord(path)
	}
	var st unix.Stat_t
	switch {
	case errors.Is(err, os.ErrNotExist):
		f.Condition, f.Effect = "managed_policy_missing", "The product file is missing; a restart may not restore the affected service."
		f.FixSuggestion = diff("/dev/null")
	case unix.Lstat(p.Path, &st) == nil && st.Mode&unix.S_IFMT == unix.S_IFREG && (st.Uid != owner || st.Mode&0777 != 0644):
		f.Effect += fmt.Sprintf(" Actual uid=%d mode=%04o; expected uid=%d mode=0644.", st.Uid, st.Mode&0777, owner)
		f.FixSuggestion = unitStatCommand(p.Path)
		if err == nil && got.Content != p.Content {
			f.FixSuggestion += "; " + diff(p.Path)
		}
	case err == nil:
		f.FixSuggestion = diff(p.Path)
	default:
		f.FixSuggestion = unitStatCommand(p.Path)
	}
	return f
}
