//go:build linux

package daemon

import (
	"crypto/rand"
	"encoding/json/v2"
	"errors"
	"io"
	"os"
	"path/filepath"
	"regexp"
	"strings"

	"golang.org/x/sys/unix"
)

const (
	taskfleetOwnerRouteLimit  = 128 << 10
	taskfleetOwnerCreateTitle = "Open Habitat Pi trial"
)

// A separate route namespace is intentional: neither a Taskfleet run ID nor
// a native session ID can become an ordinary conversation ID through this store.
var taskfleetOwnerRouteID = regexp.MustCompile(`^tfpi_[0-9a-f]{32}$`)

var errTaskfleetOwnerBusy = errors.New("Taskfleet owner route busy")

type taskfleetOwnerCheckout struct {
	Path         string `json:"path"`
	Device       uint64 `json:"device"`
	Inode        uint64 `json:"inode"`
	BirthSeconds int64  `json:"birth_seconds"`
	BirthNanos   uint32 `json:"birth_nanos"`
}

func taskfleetOwnerCheckoutAt(fd *os.File, path string) (taskfleetOwnerCheckout, error) {
	if fd == nil || !filepath.IsAbs(path) || filepath.Clean(path) != path || len(path) > 4096 || strings.ContainsAny(path, "\x00\r\n") {
		return taskfleetOwnerCheckout{}, errTaskfleetOwnerUnavailable
	}
	var st unix.Statx_t
	const want = unix.STATX_TYPE | unix.STATX_INO | unix.STATX_BTIME
	if unix.Statx(int(fd.Fd()), "", unix.AT_EMPTY_PATH, want, &st) != nil || st.Mask&want != want || st.Mode&unix.S_IFMT != unix.S_IFDIR || st.Ino == 0 {
		return taskfleetOwnerCheckout{}, errTaskfleetOwnerUnavailable
	}
	return taskfleetOwnerCheckout{path, unix.Mkdev(st.Dev_major, st.Dev_minor), st.Ino, st.Btime.Sec, st.Btime.Nsec}, nil
}

// taskfleetOwnerCreate can only be prepared from the installer policy and
// embedded hook bytes. The preview type cannot be passed to the create adapter.
type taskfleetOwnerCreate struct {
	Key    string                  `json:"key"`
	Title  string                  `json:"title"`
	Launch taskfleetExpectedLaunch `json:"launch"`
}

type taskfleetOwnerRoute struct {
	Schema            int                      `json:"schema_version"`
	ID                string                   `json:"id"`
	Subject           string                   `json:"subject"`
	UID               int                      `json:"uid"`
	Workspace         string                   `json:"workspace"`
	Checkout          taskfleetOwnerCheckout   `json:"checkout"`
	Create            taskfleetOwnerCreate     `json:"create"`
	Run               string                   `json:"run_id,omitempty"`
	Reserved          string                   `json:"reserved_run_id,omitempty"`
	CreateBlocked     bool                     `json:"create_blocked,omitempty"`
	Operation         *taskfleetOwnerOperation `json:"operation,omitempty"`
	DisplacedInput    *taskfleetOwnerOperation `json:"displaced_input,omitempty"`
	DisplacedSend     *taskfleetOwnerOperation `json:"displaced_send,omitempty"`
	DisplacedStop     *taskfleetOwnerOperation `json:"displaced_stop,omitempty"`
	DisplacedRecovery *taskfleetOwnerOperation `json:"displaced_recovery,omitempty"`
}

func (r taskfleetOwnerRoute) validFor(id, subject string, uid int) bool {
	p := r.Create.Launch
	return r.Schema == 1 && taskfleetOwnerRouteID.MatchString(id) && r.ID == id &&
		subject != "" && r.Subject == subject && uid > 0 && r.UID == uid &&
		r.Workspace != "" && filepath.IsAbs(r.Checkout.Path) && filepath.Clean(r.Checkout.Path) == r.Checkout.Path && r.Checkout.Inode != 0 &&
		taskfleetOwnerRouteID.MatchString(r.Create.Key) && r.Create.Title == taskfleetOwnerCreateTitle &&
		p.Harness == "pi" && taskfleetOwnerLabel(p.Profile) && taskfleetOwnerLabel(p.Provider) && taskfleetOwnerLabel(p.Model) &&
		filepath.IsAbs(p.NativeStorePath) && filepath.IsAbs(p.ExecutablePath) && len(p.ExecutableSHA256) == 64 &&
		len(p.Extensions) == 2 && p.ExtensionLaunchIdentity != nil && *p.ExtensionLaunchIdentity == "open-habitat" &&
		(r.Run == "" || taskfleetIDPattern.MatchString(r.Run)) &&
		(r.Reserved == "" || r.Run == "" && r.CreateBlocked && taskfleetIDPattern.MatchString(r.Reserved)) &&
		(r.Operation == nil || r.Operation.valid()) &&
		(r.DisplacedInput == nil || r.DisplacedInput.isInput() && r.DisplacedInput.valid()) &&
		(r.DisplacedSend == nil || r.DisplacedSend.Verb == "send" && r.DisplacedSend.valid()) &&
		(r.DisplacedStop == nil || r.DisplacedStop.Verb == "stop" && r.DisplacedStop.valid()) &&
		(r.DisplacedRecovery == nil || r.DisplacedRecovery.isRecovery() && r.DisplacedRecovery.valid())
}

func (r taskfleetOwnerRoute) operations() [5]*taskfleetOwnerOperation {
	return [5]*taskfleetOwnerOperation{r.Operation, r.DisplacedInput, r.DisplacedSend, r.DisplacedStop, r.DisplacedRecovery}
}

func (r taskfleetOwnerRoute) reopen(c *ConversationController) (*os.File, error) {
	if !r.validFor(r.ID, c.cfg.QualifiedSubject(), c.cfg.UID) {
		return nil, errTaskfleetOwnerUnavailable
	}
	ws, path, err := c.taskfleetOwnerWorkspace(r.Workspace)
	if err != nil {
		return nil, errTaskfleetOwnerUnavailable
	}
	present, err := taskfleetOwnerCheckoutAt(ws, path)
	if err != nil || present != r.Checkout {
		ws.Close()
		return nil, errTaskfleetOwnerUnavailable
	}
	return ws, nil
}

func (c *ConversationController) taskfleetOwnerWorkspace(id string) (*os.File, string, error) {
	observation := c.discover(c.cfg)
	if observation.State != "present" || !idPattern.MatchString(id) {
		return nil, "", errTaskfleetOwnerUnavailable
	}
	parent := id
	if p, ok := findPlace(c.cfg, c.home, observation, id); ok {
		parent = p.WorkspaceID
	}
	visible := func() bool {
		state, err := loadVisibility(c.home)
		return err == nil && !state.Workspaces[parent].Hidden && !state.Workspaces[id].Hidden
	}
	if !visible() {
		return nil, "", errTaskfleetOwnerUnavailable
	}
	ws, path, err := c.workspaceFD(id)
	if err != nil {
		return nil, "", errTaskfleetOwnerUnavailable
	}
	if !visible() {
		ws.Close()
		return nil, "", errTaskfleetOwnerUnavailable
	}
	return ws, path, nil
}

func taskfleetOwnerRouteDir(home string, uid int, create bool) (*os.File, error) {
	if !taskfleetOwnerHome(home, uid) {
		return nil, errTaskfleetOwnerUnavailable
	}
	d, err := personalDir(home, create, ".config", "open-habitat", "taskfleet-owner-routes")
	if err != nil {
		return nil, err
	}
	var st unix.Stat_t
	if unix.Fstat(int(d.Fd()), &st) != nil || st.Mode&0777 != 0700 || int(st.Uid) != uid {
		d.Close()
		return nil, errTaskfleetOwnerUnavailable
	}
	if create {
		// An fsync of the record directory alone does not make newly
		// created ancestor entries durable after a machine crash.
		parts := []string{".config", "open-habitat"}
		for i := len(parts); i >= 0; i-- {
			parent, err := personalDir(home, false, parts[:i]...)
			if err == nil {
				err = parent.Sync()
				parent.Close()
			}
			if err != nil {
				d.Close()
				return nil, errTaskfleetOwnerUnavailable
			}
		}
	}
	return d, nil
}

// A separate, never-replaced lock serializes changes across requests and
// daemon restarts. A contender is refused rather than queued for delivery later.
func lockTaskfleetOwnerRoute(d *os.File, id string, uid int, create bool) (*os.File, error) {
	if !taskfleetOwnerRouteID.MatchString(id) {
		return nil, errTaskfleetOwnerUnavailable
	}
	flags := unix.O_RDWR | unix.O_NOFOLLOW | unix.O_NONBLOCK | unix.O_CLOEXEC
	if create {
		flags |= unix.O_CREAT
	}
	fd, err := unix.Openat(int(d.Fd()), id+".lock", flags, 0600)
	if err != nil {
		return nil, err
	}
	f := os.NewFile(uintptr(fd), "trial lock")
	if !taskfleetOwnerRegular(fd, uid, 0) {
		f.Close()
		return nil, errTaskfleetOwnerUnavailable
	}
	if err := unix.Flock(fd, unix.LOCK_EX|unix.LOCK_NB); err != nil {
		f.Close()
		if errors.Is(err, unix.EWOULDBLOCK) {
			return nil, errTaskfleetOwnerBusy
		}
		return nil, errTaskfleetOwnerUnavailable
	}
	return f, nil
}

func taskfleetOwnerRegular(fd, uid int, limit int64) bool {
	var st unix.Stat_t
	return unix.Fstat(fd, &st) == nil && st.Mode&unix.S_IFMT == unix.S_IFREG && st.Mode&0777 == 0600 &&
		st.Nlink == 1 && int(st.Uid) == uid && st.Size <= limit
}

func readTaskfleetOwnerRoute(d *os.File, id, subject string, uid int) (*taskfleetOwnerRoute, error) {
	if !taskfleetOwnerRouteID.MatchString(id) {
		return nil, errTaskfleetOwnerUnavailable
	}
	fd, err := unix.Openat(int(d.Fd()), id+".json", unix.O_RDONLY|unix.O_NOFOLLOW|unix.O_NONBLOCK|unix.O_CLOEXEC, 0)
	if err != nil {
		return nil, err
	}
	f := os.NewFile(uintptr(fd), "trial route")
	defer f.Close()
	if !taskfleetOwnerRegular(fd, uid, taskfleetOwnerRouteLimit) {
		return nil, errTaskfleetOwnerUnavailable
	}
	b, err := io.ReadAll(io.LimitReader(f, taskfleetOwnerRouteLimit+1))
	var value taskfleetOwnerRoute
	if err != nil || len(b) > taskfleetOwnerRouteLimit || json.Unmarshal(b, &value, json.RejectUnknownMembers(true)) != nil || !value.validFor(id, subject, uid) {
		return nil, errTaskfleetOwnerUnavailable
	}
	return &value, nil
}

// Save under the route lock, before any create call. An unreadable record is
// never replaced with a fresh reservation. Sync both the data and its name.
func saveTaskfleetOwnerRoute(d *os.File, value taskfleetOwnerRoute, first bool) error {
	if !value.validFor(value.ID, value.Subject, os.Geteuid()) {
		return errTaskfleetOwnerUnavailable
	}
	b, err := json.Marshal(value)
	if err != nil || len(b) > taskfleetOwnerRouteLimit {
		return errTaskfleetOwnerUnavailable
	}
	name := ".route-" + rand.Text()
	dfd := int(d.Fd())
	fd, err := unix.Openat(dfd, name, unix.O_WRONLY|unix.O_CREAT|unix.O_EXCL|unix.O_NOFOLLOW|unix.O_CLOEXEC, 0600)
	if err != nil {
		return err
	}
	defer unix.Unlinkat(dfd, name, 0)
	f := os.NewFile(uintptr(fd), "trial route")
	_, err = f.Write(b)
	if err == nil {
		err = f.Sync()
	}
	if closeErr := f.Close(); err == nil {
		err = closeErr
	}
	if err != nil {
		return err
	}
	var flags uint
	if first {
		flags = unix.RENAME_NOREPLACE
	}
	if err = unix.Renameat2(dfd, name, dfd, value.ID+".json", flags); err != nil {
		return err
	}
	return d.Sync()
}
