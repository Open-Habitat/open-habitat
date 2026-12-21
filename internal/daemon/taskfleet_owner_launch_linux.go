//go:build linux

package daemon

import (
	"context"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json/v2"
	"errors"
	"io"
	"os"
	"os/exec"
	"path/filepath"
	"runtime"
	"slices"
	"strconv"
	"strings"
	"time"

	"github.com/open-habitat/open-habitat/internal/core"
	"golang.org/x/sys/unix"
)

// The standalone Pi pin belongs to the installer, not to the account's
// Taskfleet profile or its capabilities reply. This file is optional.
const taskfleetOwnerPolicyPath = "/opt/open-habitat/taskfleet-pi-owner.json"

var errTaskfleetOwnerUnavailable = errors.New("Taskfleet owner launch unavailable")

type taskfleetOwnerPolicy struct {
	Schema           int    `json:"schema_version"`
	Architecture     string `json:"architecture"`
	Profile          string `json:"profile"`
	ExecutablePath   string `json:"executable_path"`
	ExecutableSHA256 string `json:"executable_sha256"`
	Provider         string `json:"provider"`
	Model            string `json:"model"`
}

func loadTaskfleetOwnerPolicy() (taskfleetOwnerPolicy, error) {
	b, err := core.ReadOperatorFile(taskfleetOwnerPolicyPath, 4096)
	if err != nil {
		return taskfleetOwnerPolicy{}, errTaskfleetOwnerUnavailable
	}
	return decodeTaskfleetOwnerPolicy(b, runtime.GOARCH)
}

func decodeTaskfleetOwnerPolicy(b []byte, arch string) (taskfleetOwnerPolicy, error) {
	var p taskfleetOwnerPolicy
	if len(b) > 4096 || json.Unmarshal(b, &p, json.RejectUnknownMembers(true)) != nil ||
		arch != "amd64" || p.Architecture != arch || p.Schema != 1 ||
		!taskfleetOwnerLabel(p.Profile) || !taskfleetOwnerLabel(p.Provider) || !taskfleetOwnerLabel(p.Model) ||
		!filepath.IsAbs(p.ExecutablePath) || filepath.Clean(p.ExecutablePath) != p.ExecutablePath ||
		p.ExecutablePath == "/" || strings.ContainsAny(p.ExecutablePath, "\x00\r\n") ||
		len(p.ExecutableSHA256) != 64 || strings.IndexFunc(p.ExecutableSHA256, func(r rune) bool {
		return !(r >= '0' && r <= '9' || r >= 'a' && r <= 'f')
	}) >= 0 {
		return taskfleetOwnerPolicy{}, errTaskfleetOwnerUnavailable
	}
	return p, nil
}

func taskfleetOwnerLabel(s string) bool {
	return s != "" && len(s) <= 128 && strings.IndexFunc(s, func(r rune) bool {
		return !(r >= 'a' && r <= 'z' || r >= 'A' && r <= 'Z' || r >= '0' && r <= '9' || r == '-' || r == '_' || r == '.')
	}) == -1
}

// expectedLaunch is a preparation step for create, not a browser admission
// decision. The caller must take home and uid from the validated daemon
// binding. Taskfleet still checks the exact executable and hook bytes both
// when resolving the preview and at create/resume against this expectation.
// A Settings read must not provision files or require a launchable session.
func (p taskfleetOwnerPolicy) expectedLaunch(home string, uid int) (*taskfleetExpectedLaunch, error) {
	// Use the very same settings source that the Pi Settings probe can attest.
	agent := filepath.Join(home, ".pi", "agent")
	if !taskfleetOwnerHome(home, uid) {
		return nil, errTaskfleetOwnerUnavailable
	}
	store, err := personalDir(home, false, ".pi", "agent")
	if err != nil {
		return nil, errTaskfleetOwnerUnavailable
	}
	store.Close()
	const hooksDir = "taskfleet-owner-hooks"
	dir, err := personalDir(home, true, ".config", "open-habitat", hooksDir)
	if err != nil {
		return nil, errTaskfleetOwnerUnavailable
	}
	defer dir.Close()
	var st unix.Stat_t
	if unix.Fstat(int(dir.Fd()), &st) != nil || st.Mode&0777 != 0700 {
		return nil, errTaskfleetOwnerUnavailable
	}
	var extensions []taskfleetLaunchExtension
	// The Microsoft permission hook uses the RPC question bridge provided by
	// the process extension. No process socket or integration is provisioned.
	for _, hook := range []struct {
		name string
		body []byte
	}{{"process", processExtension}, {"microsoft-permission", microsoftPermission}} {
		name, digest, err := putTaskfleetOwnerHook(dir, hook.name, hook.body, uint32(uid))
		if err != nil {
			return nil, errTaskfleetOwnerUnavailable
		}
		extensions = append(extensions, taskfleetLaunchExtension{filepath.Join(home, ".config", "open-habitat", hooksDir, name), digest})
	}
	identity := "open-habitat"
	return &taskfleetExpectedLaunch{
		Harness: "pi", Profile: p.Profile, ExecutablePath: p.ExecutablePath, ExecutableSHA256: p.ExecutableSHA256,
		Provider: p.Provider, Model: p.Model, Extensions: extensions, ExtensionLaunchIdentity: &identity, NativeStorePath: agent,
	}, nil
}

func taskfleetOwnerHome(path string, uid int) bool {
	if !filepath.IsAbs(path) || filepath.Clean(path) != path || uid <= 0 || uid != os.Geteuid() {
		return false
	}
	fd, err := unix.Openat2(unix.AT_FDCWD, path, &unix.OpenHow{
		Flags:   unix.O_PATH | unix.O_DIRECTORY | unix.O_CLOEXEC,
		Resolve: unix.RESOLVE_NO_SYMLINKS,
	})
	if err != nil {
		return false
	}
	defer unix.Close(fd)
	var st unix.Stat_t
	return unix.Fstat(fd, &st) == nil && st.Uid == uint32(uid) && st.Mode&0022 == 0
}

// Each version gets its own path so installing changed bytes does not replace
// a parked attempt's approved extension. Publish only complete files; never
// repair an existing path, which may still be in use or not ours to replace.
func putTaskfleetOwnerHook(dir *os.File, name string, b []byte, uid uint32) (string, string, error) {
	sum := sha256.Sum256(b)
	digest := hex.EncodeToString(sum[:])
	name += "-" + digest + ".mjs"
	fd, err := unix.Openat(int(dir.Fd()), name, unix.O_RDONLY|unix.O_NOFOLLOW|unix.O_CLOEXEC|unix.O_NONBLOCK, 0)
	if errors.Is(err, unix.ENOENT) {
		// Use an unnamed inode in the target directory and link only after
		// syncing. If the filesystem cannot do this, leave the trial unavailable.
		fd, err = unix.Openat(int(dir.Fd()), ".", unix.O_WRONLY|unix.O_TMPFILE|unix.O_CLOEXEC, 0600)
		if err != nil {
			return "", "", err
		}
		f := os.NewFile(uintptr(fd), name)
		defer f.Close()
		if err = f.Chmod(0600); err != nil {
			return "", "", err
		}
		if _, err = f.Write(b); err != nil {
			return "", "", err
		}
		if err = f.Sync(); err != nil {
			return "", "", err
		}
		if err = unix.Linkat(unix.AT_FDCWD, "/proc/self/fd/"+strconv.Itoa(fd), int(dir.Fd()), name, unix.AT_SYMLINK_FOLLOW); err != nil && !errors.Is(err, unix.EEXIST) {
			return "", "", err
		}
		if err = dir.Sync(); err != nil {
			return "", "", err
		}
		fd, err = unix.Openat(int(dir.Fd()), name, unix.O_RDONLY|unix.O_NOFOLLOW|unix.O_CLOEXEC|unix.O_NONBLOCK, 0)
	}
	if err != nil {
		return "", "", err
	}
	f := os.NewFile(uintptr(fd), name)
	defer f.Close()
	var st unix.Stat_t
	if unix.Fstat(fd, &st) != nil || st.Mode&unix.S_IFMT != unix.S_IFREG || st.Mode&0777 != 0600 || st.Uid != uid || st.Nlink != 1 || st.Size != int64(len(b)) {
		return "", "", errTaskfleetOwnerUnavailable
	}
	h := sha256.New()
	n, err := io.Copy(h, io.LimitReader(f, int64(len(b))+1))
	if err != nil || n != int64(len(b)) || !slices.Equal(h.Sum(nil), sum[:]) {
		return "", "", errTaskfleetOwnerUnavailable
	}
	return name, digest, nil
}

// previewTaskfleetOwnerProfile is a bounded native capabilities read. Its
// binary comes from the authenticated core selector, never the PATH helper
// used for terminal/spinoff discovery. It is not a conversation history read.
func previewTaskfleetOwnerProfile(ctx context.Context, home string, uid int, p taskfleetOwnerPolicy) (*taskfleetCapabilities, error) {
	rt, err := core.LoadSharedPiRuntime()
	if err != nil || rt == nil || filepath.Base(rt.Node) != "node" || filepath.Base(filepath.Dir(rt.Node)) != "bin" {
		return nil, errTaskfleetOwnerUnavailable
	}
	guard := filepath.Join(filepath.Dir(filepath.Dir(rt.Node)), "taskfleet", "bin", "taskfleet")
	if _, err := core.ReadOperatorFile(guard, 16<<10); err != nil {
		return nil, errTaskfleetOwnerUnavailable
	}
	return runTaskfleetOwnerPreview(ctx, guard, home, uid, p.Profile)
}

// guard is already authenticated by the caller. Keep the subprocess private
// to the canonical daemon home even if its parent has unrelated settings.
func runTaskfleetOwnerPreview(ctx context.Context, guard, home string, uid int, profile string) (*taskfleetCapabilities, error) {
	if !filepath.IsAbs(guard) || filepath.Clean(guard) != guard || !taskfleetOwnerLabel(profile) ||
		!taskfleetOwnerHome(home, uid) {
		return nil, errTaskfleetOwnerUnavailable
	}
	ctx, cancel := context.WithTimeout(ctx, 7*time.Second)
	defer cancel()
	cmd := exec.CommandContext(ctx, guard, "run", "capabilities", "--profile="+profile, "--json")
	cmd.Dir = home
	cmd.Env = []string{"HOME=" + home, "TASKFLEET_HOME=" + filepath.Join(home, ".taskfleet"), "PATH=/usr/bin:/bin", "LANG=C"}
	cmd.WaitDelay = 100 * time.Millisecond
	var out taskfleetOwnerPreviewOutput
	cmd.Stdout = &out
	if err := cmd.Run(); err != nil {
		return nil, errTaskfleetOwnerUnavailable
	}
	c, err := decodeTaskfleetCapabilities(out, profile)
	if err != nil {
		return nil, errTaskfleetOwnerUnavailable
	}
	return c, nil
}

type taskfleetOwnerPreviewOutput []byte

func (b *taskfleetOwnerPreviewOutput) Write(p []byte) (int, error) {
	if len(*b)+len(p) > 64<<10 {
		return 0, errTaskfleetOwnerUnavailable
	}
	*b = append(*b, p...)
	return len(p), nil
}

// matchesExpectedLaunch decides whether the preview describes the policy, not
// the other way round. Create must pass the independently constructed tuple.
func (c *taskfleetCapabilities) matchesExpectedLaunch(expected *taskfleetExpectedLaunch) bool {
	if c == nil || !c.ExpectedLaunchSupported || !c.Interactive || c.AutomatedInput || c.ConversationPolicy != "manual_only" || c.ExpectedLaunch == nil || expected == nil {
		return false
	}
	a := c.ExpectedLaunch
	return c.Profile == expected.Profile && c.Harness != nil && *c.Harness == expected.Harness &&
		a.Profile == expected.Profile && a.Harness == expected.Harness && a.ExecutablePath == expected.ExecutablePath &&
		a.ExecutableSHA256 == expected.ExecutableSHA256 && a.Provider == expected.Provider && a.Model == expected.Model &&
		a.NativeStorePath == expected.NativeStorePath && slices.Equal(a.Extensions, expected.Extensions) &&
		a.ExtensionLaunchIdentity != nil && expected.ExtensionLaunchIdentity != nil && *a.ExtensionLaunchIdentity == *expected.ExtensionLaunchIdentity
}
