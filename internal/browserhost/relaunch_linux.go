//go:build linux

package browserhost

import (
	"os"
	"strconv"
	"strings"
	"time"

	"golang.org/x/sys/unix"
)

// Google Chrome comes from Google's apt repository and the system's package
// updates replace it on disk while a person's browser keeps running the old
// program. Chrome notices and, an hour later, starts asking to be relaunched.
// The host relaunches Chrome itself before that, at a moment when it
// interrupts nobody, inside the same display and with the same profile:
// the person's sign-ins and, through restore_on_startup, their tabs come
// back, and a viewer that is open stays connected to the display.
//
// No flag or policy hides Chrome's own prompt: the only switch that turns
// its upgrade detection off (--disable-background-networking) also stops
// Safe Browsing list and extension updates, and Linux has no policy that
// turns it off (RelaunchNotification only adds prompts). Chrome shows
// nothing during the first hour after it notices a new version, so relaunching
// within that hour keeps the prompt from appearing.

// relaunchSettle lets a package upgrade finish replacing Chrome's files
// before the new program starts: dpkg renames them one at a time. A native
// test shortens it, since a file's change time cannot be set back.
var relaunchSettle = 2 * time.Minute

const (
	// relaunchQuiet is how long nobody may have used the browser before a
	// relaunch that nobody asked for. It is longer than the daemon's
	// viewer touch, so an open viewer always counts as use.
	relaunchQuiet = 10 * time.Minute
	// relaunchOpening is how long the agent must have been away for a
	// relaunch when a viewer opens the view: an agent between two steps of
	// a task still holds pages it is filling in.
	relaunchOpening = 2 * time.Minute
)

// binaryID is one file on one filesystem.
type binaryID struct{ dev, ino uint64 }

// runningBinary is the program a process runs, and the path it was started
// from. A program its package replaced still runs from the old file, which
// /proc names with " (deleted)".
func runningBinary(pid int) (string, binaryID, error) {
	exe := "/proc/" + strconv.Itoa(pid) + "/exe"
	path, err := os.Readlink(exe)
	if err != nil {
		return "", binaryID{}, err
	}
	var st unix.Stat_t
	if err := unix.Stat(exe, &st); err != nil {
		return "", binaryID{}, err
	}
	return strings.TrimSuffix(path, " (deleted)"), binaryID{uint64(st.Dev), st.Ino}, nil
}

// installedBinary is the file now at path and when it last changed. ctime
// changes when dpkg renames a new file into place; mtime keeps the
// package's build time.
func installedBinary(path string) (binaryID, time.Time, error) {
	var st unix.Stat_t
	if err := unix.Stat(path, &st); err != nil {
		return binaryID{}, time.Time{}, err
	}
	return binaryID{uint64(st.Dev), st.Ino}, time.Unix(st.Ctim.Sec, st.Ctim.Nsec), nil
}

// relaunchFacts is what a relaunch for an update is decided on.
type relaunchFacts struct {
	// Updated: the program at the running browser's path is no longer the
	// one it runs. Installed is false while no program is at the path.
	Updated, Installed bool
	// Changed is when the installed program last changed.
	Changed time.Time
	Now     time.Time
	// Use is the browser's use now.
	Use usage
	// Opening: a viewer is opening the person's view now.
	Opening bool
}

// relaunchDue decides whether to relaunch the browser for an update now.
// Never while the person drives, an agent's command holds the browser or
// the agent waits for the person in a window: those would lose input, a
// step or the window the request names. Otherwise, when a viewer opens the
// view (the next look after the browser was put aside) once the agent has
// been away for a while, or when nobody has used it for relaunchQuiet.
func relaunchDue(f relaunchFacts) bool {
	if !f.Updated || !f.Installed || f.Now.Sub(f.Changed) < relaunchSettle {
		return false
	}
	u := f.Use
	if u.person || u.agent || u.request {
		return false
	}
	agentAway := u.agentLeft.IsZero() || f.Now.Sub(u.agentLeft) >= relaunchOpening
	if f.Opening {
		return agentAway
	}
	quiet := func(t time.Time) bool { return t.IsZero() || f.Now.Sub(t) >= relaunchQuiet }
	return quiet(u.agentLeft) && quiet(u.looked)
}
