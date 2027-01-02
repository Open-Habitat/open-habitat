package nativegh

import (
	"context"
	"encoding/json"
	"errors"
	"os"
	"os/exec"
	"path/filepath"
	"regexp"
	"slices"
	"strconv"
	"strings"
	"syscall"
	"time"

	"github.com/open-habitat/open-habitat/internal/deathsig"
	"go.yaml.in/yaml/v3"
	"golang.org/x/sys/unix"
)

// The public client ID used by the packaged GitHub CLI's device sign-in.
const CLIClientID = "178c6fc778ccc68e1d6a"

const renewalDir = ".open-habitat-gh-renewal"

var ErrRenewalChanged = errors.New("native sign-in changed during renewal")
var ErrRenewalWrongAccount = errors.New("device login authorized a different GitHub account")
var renewalRepo = regexp.MustCompile(`^[A-Za-z0-9][A-Za-z0-9-]{0,38}/[A-Za-z0-9_.-]{1,100}$`)

// SetSiteAdapter shares the sign-in-bound adapter's mutation lock and identity
// on GitHub sign-in sites. There is only one code-host object per daemon.
func (c *CodeHost) SetSiteAdapter(a *Adapter) { c.site = a }

const renewalDirFlags = unix.O_RDONLY | unix.O_DIRECTORY | unix.O_CLOEXEC | unix.O_NOFOLLOW

func openRenewalRoot(home string) (int, *strings.Builder, bool) {
	stamp := new(strings.Builder)
	fd, err := unix.Openat2(unix.AT_FDCWD, home, &unix.OpenHow{Flags: renewalDirFlags, Resolve: unix.RESOLVE_NO_SYMLINKS})
	if err != nil {
		return -1, stamp, false
	}
	for _, name := range []string{".config", "gh"} {
		if !stampPrivate(stamp, fd, true) {
			unix.Close(fd)
			return -1, stamp, false
		}
		child, err := unix.Openat(fd, name, renewalDirFlags, 0)
		unix.Close(fd)
		if err != nil {
			return -1, stamp, false
		}
		fd = child
	}
	if !stampPrivate(stamp, fd, true) {
		unix.Close(fd)
		return -1, stamp, false
	}
	return fd, stamp, true
}

// CleanRenewal runs before the daemon accepts requests. The directory is a
// reserved, disposable subtree, never part of gh's normal config writes.
func (c *CodeHost) CleanRenewal() {
	if fd, _, ok := openRenewalRoot(c.home); ok {
		defer unix.Close(fd)
		_ = os.RemoveAll(renewalPath(fd))
	}
}

func renewalPath(fd int) string {
	return "/proc/self/fd/" + strconv.Itoa(fd) + "/" + renewalDir
}

type renewalCredential struct {
	login, stamp string
	doc          *yaml.Node
	top, entry   *yaml.Node
}

func readRenewalCredential(fd int, stamp *strings.Builder) (renewalCredential, bool) {
	config, ok := nativeYAML(fd, "config.yml", stamp)
	if !ok || !unsetSetting(config["http_unix_socket"]) || !unsetSetting(config["api_host"]) || config["hosts"] != nil || config["oauth_token"] != nil {
		return renewalCredential{}, false
	}
	version := config["version"]
	if version == nil || version.Kind != yaml.ScalarNode || version.Value != "1" || version.Tag != "!!int" && version.Tag != "!!str" {
		return renewalCredential{}, false
	}
	doc, ok := readNativeYAML(fd, "hosts.yml", stamp)
	if !ok || doc == nil {
		return renewalCredential{}, false
	}
	hosts, ok := yamlObject(doc.Content[0])
	if !ok {
		return renewalCredential{}, false
	}
	for name := range hosts {
		if name != "github.com" && strings.EqualFold(name, "github.com") {
			return renewalCredential{}, false
		}
	}
	host, ok := yamlObject(hosts["github.com"])
	if !ok || !unsetSetting(host["http_unix_socket"]) || !unsetSetting(host["api_host"]) {
		return renewalCredential{}, false
	}
	login := yamlString(host["user"])
	users, ok := yamlObject(host["users"])
	if !ok || !loginPattern.MatchString(login) {
		return renewalCredential{}, false
	}
	for name := range users {
		if name != login && strings.EqualFold(name, login) {
			return renewalCredential{}, false
		}
	}
	entry, ok := yamlObject(users[login])
	top, active := host["oauth_token"], entry["oauth_token"]
	// Never read or replace a keyring credential, or change a shared scalar
	// through a YAML anchor. gh writes both copies of the active file token.
	if !ok || yamlString(top) == "" || yamlString(top) != yamlString(active) || top.Anchor != "" || active.Anchor != "" {
		return renewalCredential{}, false
	}
	return renewalCredential{login, stamp.String(), doc, top, active}, true
}

func (c *CodeHost) SupportsRenewal() bool {
	fd, stamp, ok := openRenewalRoot(c.home)
	if !ok {
		return false
	}
	defer unix.Close(fd)
	_, ok = readRenewalCredential(fd, stamp)
	return ok
}

func (c *CodeHost) renewalAPI(ctx context.Context, dir, endpoint string) ([]byte, error) {
	ctx, cancel := context.WithTimeout(ctx, timeout)
	defer cancel()
	cmd := exec.CommandContext(ctx, c.program, "api", "--hostname", "github.com", "--method", "GET", "--include", endpoint)
	cmd.Dir, cmd.Env, cmd.WaitDelay = c.home, codeHostEnv(c.home), time.Second
	out := &repositoryOutput{}
	cmd.Stdout = out
	var err error
	if dir != "" {
		cmd.Env = deviceConfigEnv(cmd.Env, dir)
		err = deathsig.Run(cmd, syscall.SIGKILL)
	} else {
		err = cmd.Run()
	}
	if out.overflow || ctx.Err() != nil {
		return nil, denied
	}
	return out.buffer.Bytes(), err
}

func (c *CodeHost) renewalIdentity(ctx context.Context, dir, login string) (uint64, []string) {
	raw, err := c.renewalAPI(ctx, dir, "/user")
	body, scopes, ok := userReply(raw)
	var user struct {
		ID    uint64 `json:"id"`
		Login string `json:"login"`
	}
	if err != nil || !ok || scopes == nil || json.Unmarshal(body, &user) != nil || !strings.EqualFold(user.Login, login) {
		return 0, nil
	}
	return user.ID, scopes
}

func RenewalRepository(repository string) bool {
	return renewalRepo.MatchString(repository) && !strings.HasSuffix(repository, "/.") && !strings.HasSuffix(repository, "/..")
}

// RenewDevice rechecks the exact repository with the old file credential
// before starting the same device login used for a first connection. Only
// the atomic installation needs the live native mutation locks; running Git
// and Habitat readers keep using the old credential during device consent.
func (c *CodeHost) RenewDevice(ctx context.Context, repository string, refused, verify func([]byte) bool, relay func(string), commit func(func() error) error) error {
	if !RenewalRepository(repository) || refused == nil || relay == nil || commit == nil {
		return denied
	}
	fd, stamp, ok := openRenewalRoot(c.home)
	if !ok {
		return denied
	}
	defer unix.Close(fd)
	before, ok := readRenewalCredential(fd, stamp)
	if !ok {
		return denied
	}
	unchanged := func() bool {
		now, stamp, ok := openRenewalRoot(c.home)
		if !ok {
			return false
		}
		defer unix.Close(now)
		current, ok := readRenewalCredential(now, stamp)
		return ok && current.stamp == before.stamp && current.top.Value == before.top.Value
	}
	raw, err := c.renewalAPI(ctx, "", "/repos/"+repository)
	var exit *exec.ExitError
	if !errors.As(err, &exit) || exit.ExitCode() != 1 || !refused(raw) {
		return denied
	}
	id, scopes := c.renewalIdentity(ctx, "", before.login)
	if id == 0 || c.site != nil && strconv.FormatUint(id, 10) != c.site.subject {
		return denied
	}
	if !unchanged() {
		return ErrRenewalChanged
	}
	if err := unix.Mkdirat(fd, renewalDir, 0700); err != nil {
		return denied
	}
	defer os.RemoveAll(renewalPath(fd))
	stage, err := unix.Openat(fd, renewalDir, renewalDirFlags, 0)
	if err != nil {
		return denied
	}
	defer unix.Close(stage)
	var stageStamp strings.Builder
	if !stampPrivate(&stageStamp, stage, true) {
		return denied
	}
	dir := filepath.Join(c.home, ".config", "gh", renewalDir)
	login, err := runDeviceLogin(ctx, c.home, c.program, func(bool) bool { return ctx.Err() == nil }, relay, deviceConfig{dir, scopes})
	if err != nil {
		return err
	}
	fresh, ok := readRenewalCredential(stage, &stageStamp)
	if !ok || !strings.EqualFold(fresh.login, login) {
		return denied
	}
	newID, newScopes := c.renewalIdentity(ctx, dir, fresh.login)
	if newID != 0 && newID != id {
		return ErrRenewalWrongAccount
	}
	if newID != id || !strings.EqualFold(before.login, fresh.login) || slices.ContainsFunc(scopes, func(scope string) bool { return !slices.Contains(newScopes, scope) }) {
		return denied
	}
	if verify != nil {
		raw, err := c.renewalAPI(ctx, dir, "/repos/"+repository)
		if err != nil || !verify(raw) {
			return denied
		}
	}
	var checked strings.Builder
	if !stampPrivate(&checked, stage, true) {
		return denied
	}
	if after, ok := readRenewalCredential(stage, &checked); !ok || after.stamp != fresh.stamp || after.top.Value != fresh.top.Value {
		return denied
	}
	// Encode without its two changed scalars mutating the comparison baseline.
	oldToken := before.top.Value
	before.top.Value, before.entry.Value = fresh.top.Value, fresh.top.Value
	data, err := yaml.Marshal(before.doc)
	before.top.Value, before.entry.Value = oldToken, oldToken
	if err != nil {
		return denied
	}
	defer clear(data)
	tmp, err := unix.Openat(stage, "install.yml", unix.O_WRONLY|unix.O_CREAT|unix.O_EXCL|unix.O_CLOEXEC, 0600)
	if err != nil {
		return denied
	}
	f := os.NewFile(uintptr(tmp), "install.yml")
	_, err = f.Write(data)
	syncErr, closeErr := f.Sync(), f.Close()
	if err != nil || syncErr != nil || closeErr != nil {
		return denied
	}

	// A clone can hold a read lock for minutes. Fail without changing the
	// sign-in rather than retaining a staged credential past cancellation.
	if !c.mu.TryLock() {
		return denied
	}
	defer c.mu.Unlock()
	if c.site != nil {
		if !c.site.mu.TryLock() {
			return denied
		}
		defer c.site.mu.Unlock()
		c.site.mutations.Add(1)
		defer c.site.mutations.Add(1)
	}
	return commit(func() error {
		// Native gh does not take Habitat's locks. The last check followed
		// by one rename narrows, but cannot eliminate, that same-UID race.
		if !unchanged() {
			return ErrRenewalChanged
		}
		if err := ctx.Err(); err != nil {
			return err
		}
		if unix.Renameat(stage, "install.yml", fd, "hosts.yml") != nil {
			return denied
		}
		return nil
	})
}
