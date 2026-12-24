//go:build linux && newest_release_trial

package host

import (
	"context"
	"encoding/json"
	"fmt"
	"path/filepath"
	"strings"
)

// A fresh trial must not inherit a previous owner's pending admission. Observe
// only under the bound UID and never run a home-selected writer. Neither a
// completed host journal nor a stale callback file alone proves admission.
const trialHomeProbe = canonicalTaskfleetHome + `
if [ ! -e "$TASKFLEET_HOME" ]; then
    printf '%s\n' empty
    exit 0
fi
[ -d "$TASKFLEET_HOME" ] && [ -r "$TASKFLEET_HOME" ] && [ -x "$TASKFLEET_HOME" ] || exit 41
inhibit=$TASKFLEET_HOME/.worker-admission-inhibited
[ ! -e "$inhibit" ] && [ ! -L "$inhibit" ] || exit 42
entry=$(/usr/bin/find "$TASKFLEET_HOME" -mindepth 1 -maxdepth 1 -printf x -quit)
if [ -z "$entry" ]; then
    printf '%s\n' empty
    exit 0
fi
proof=$("$1" version --json)
[ ! -e "$inhibit" ] && [ ! -L "$inhibit" ] || exit 42
admitted=$TASKFLEET_HOME/formats/$2/.habitat-admitted
if [ -f "$admitted" ] && [ ! -L "$admitted" ] && [ -O "$admitted" ]; then
    printf '%s\n' admitted
else
    printf '%s\n' unmarked
fi
printf '%s\n' "$proof"
`

type trialUserCommand func(context.Context, upgradeUser, string, ...string) ([]byte, []byte, error)

func trialPriorHomes(ctx context.Context, pin trialWriterPin, runtime string, owner uint32, users []upgradeUser, run trialUserCommand) error {
	writer, err := verifyTrialWriter(pin, runtime, owner)
	if err != nil {
		return err
	}
	format := "3"
	if schemaFiveTaskfleet(pin.Version) {
		format = "5"
	} else if pin.Version == "0.29.1" {
		format = "4"
	}
	for _, u := range users {
		b, _, err := run(ctx, u, "/bin/sh", "-c", trialHomeProbe, "taskfleet-prior-home", writer, format)
		if err != nil || !trialPriorHomeReady(b, pin.Version, format) {
			return fmt.Errorf("%w: taskfleet_previous_admission_pending (%s)", ErrTaskfleetCutover, u.Name)
		}
	}
	return nil
}

func verifyTrialWriter(pin trialWriterPin, runtime string, owner uint32) (string, error) {
	if pin.Path != legacyTaskfleetFile && pin.Path != isolatedTaskfleetFile || !absolute(runtime) || !digestRE.MatchString(pin.SHA) {
		return "", ErrTaskfleetCutover
	}
	writer := filepath.Join(runtime, strings.TrimPrefix(pin.Path, "runtime/"))
	if err := trialInstalledBinary(writer, pin.SHA, owner); err != nil {
		return "", ErrTaskfleetCutover
	}
	return writer, nil
}

func trialPriorHomeReady(b []byte, version, format string) bool {
	if string(b) == "empty\n" {
		return true
	}
	marker, reply, ok := strings.Cut(string(b), "\n")
	if !ok || (marker != "admitted" && marker != "unmarked") || !qualifiedTaskfleetProbe([]byte(reply), version) {
		return false
	}
	if format == "3" {
		return true // native schema-3 probe, not permission to admit it to 5
	}
	var p taskfleetVersion
	if json.Unmarshal([]byte(reply), &p) != nil {
		return false
	}
	policy := "isolated-" + format
	return activeTaskfleetWriter(p.Data.Transition, policy, false) || marker == "admitted" && activeTaskfleetWriter(p.Data.Transition, policy, true)
}
