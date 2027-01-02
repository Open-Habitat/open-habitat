package nativegh

import (
	"bytes"
	"context"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"sync"
	"time"

	"go.yaml.in/yaml/v3"
	"golang.org/x/sys/unix"
)

const ghProgram = "/usr/bin/gh"

// CodeHost is separate from the broker-subject adapter. It belongs to one
// daemon, not a Habitat sign-in or a browser session. Its caller owns consent
// and the session relay. A CodeHostAccount proves API and storage readiness,
// not Git-helper readiness.
type CodeHost struct {
	home, program string
	mu            sync.RWMutex
	site          *Adapter // only for a GitHub broker subject, including after OIDC migration
}

func NewCodeHost(home string) *CodeHost { return &CodeHost{home: home, program: ghProgram} }

// NewFixtureCodeHost runs a synthetic executable in the isolated browser test host.
func NewFixtureCodeHost(home, program string) *CodeHost {
	return &CodeHost{home: home, program: program}
}

type CodeHostAccount struct {
	ID    uint64
	Login string
	// Opaque native generation; callers must reobserve it before acting on
	// a selection and must not treat it as a credential or authorization.
	Generation [32]byte
}

type nativeConfig struct {
	login, stamp string
	protected    bool
	migrate      bool
	otherHosts   bool
	multi        bool
}

// Observe returns a zero account only for an unambiguous absence. Even one
// stored login must agree with the authenticated /user reply. Do not isolate
// this probe from future API/clone consumers by giving them a different HOME
// or ambient credentials.
func (c *CodeHost) Observe(ctx context.Context) (CodeHostAccount, error) {
	if !c.mu.TryRLock() {
		return CodeHostAccount{}, denied
	}
	defer c.mu.RUnlock()
	return c.observe(ctx)
}

// ConnectDevice never replaces an existing account. The caller must own
// the browser consent and keep relay nonblocking. Nothing is rolled back on
// cancellation or ambiguity: an observed login may belong to a terminal.
func (c *CodeHost) ConnectDevice(ctx context.Context, relay func(string)) (CodeHostAccount, error) {
	if relay == nil || !c.mu.TryLock() {
		return CodeHostAccount{}, denied
	}
	defer c.mu.Unlock()
	before, ok := readNativeConfig(c.home)
	if ctx.Err() != nil || !ok || before.login != "" {
		return CodeHostAccount{}, denied
	}
	if before.migrate {
		// The pinned CLI upgrades old config when any command starts. Do
		// that before the prompt baseline, without rewriting other logins.
		if before.otherHosts || !c.initializeConfig(ctx) {
			return CodeHostAccount{}, denied
		}
		if before, ok = readNativeConfig(c.home); !ok || before.login != "" || before.otherHosts || before.migrate {
			return CodeHostAccount{}, denied
		}
	}
	login, err := runDeviceLogin(ctx, c.home, c.program, func(completing bool) bool {
		after, ok := readNativeConfig(c.home)
		// Stderr delivery is asynchronous. Once gh reports that consent
		// finished, its own writes may already be visible. Refuse detected
		// ambiguity, but do not require the pre-login files at that point.
		// The successful transcript and /user must still agree after exit.
		return ctx.Err() == nil && ok && !after.multi && (completing || after == before)
	}, relay)
	if err != nil {
		return CodeHostAccount{}, err
	}
	account, err := c.observe(ctx)
	if err != nil || !strings.EqualFold(account.Login, login) {
		return CodeHostAccount{}, denied
	}
	return account, nil
}

// Disconnect removes only the account the person confirmed. The pinned gh
// performs local-only logout; there is no helper setup to undo in this slice.
func (c *CodeHost) Disconnect(ctx context.Context, generation [32]byte) error {
	if !c.mu.TryLock() {
		return denied
	}
	defer c.mu.Unlock()
	account, err := c.observe(ctx)
	if err != nil || account.ID == 0 || account.Generation != generation {
		return denied
	}
	before, ok := readNativeConfig(c.home)
	if !ok || sha256.Sum256([]byte(before.stamp)) != generation || ctx.Err() != nil {
		return denied
	}
	// Once started, let the bounded native mutation and its readback finish
	// even if the browser leaves the page during the write.
	ctx, cancel := context.WithTimeout(context.WithoutCancel(ctx), timeout)
	defer cancel()
	cmd := exec.CommandContext(ctx, c.program, "auth", "logout", "--hostname", "github.com", "--user", account.Login)
	cmd.Dir, cmd.Env, cmd.WaitDelay = c.home, codeHostEnv(c.home), time.Second
	if cmd.Run() != nil {
		return denied
	}
	if after, err := c.observe(ctx); err != nil || after.ID != 0 {
		return denied
	}
	return nil
}

// Use holds the native account against Habitat Connect and Disconnect. A
// terminal of the same UID can still change it; consumers check before and
// after native commands. Release must be called once after the last check.
func (c *CodeHost) Use(ctx context.Context) (*CodeHostUse, error) {
	if !c.mu.TryRLock() {
		return nil, denied
	}
	account, err := c.observeActive(ctx, true)
	if err != nil || account.ID == 0 {
		c.mu.RUnlock()
		return nil, denied
	}
	return &CodeHostUse{Account: account, host: c}, nil
}

type CodeHostUse struct {
	Account CodeHostAccount
	host    *CodeHost
}

func (u *CodeHostUse) Release() { u.host.mu.RUnlock() }

// Binding includes both the API identity and the native generation. The
// browser can echo it, but only the owning daemon can establish either fact.
func (u *CodeHostUse) Binding() string {
	sum := sha256.Sum256([]byte(fmt.Sprintf("%d:%x", u.Account.ID, u.Account.Generation)))
	return hex.EncodeToString(sum[:])
}

func (u *CodeHostUse) Unchanged(ctx context.Context) bool {
	state, ok := readNativeConfig(u.host.home)
	return ok && ctx.Err() == nil && sha256.Sum256([]byte(state.stamp)) == u.Account.Generation
}

// RepositoryAPI runs only the caller's fixed github.com API reads. Stderr
// is never returned, and stdout is readable only across an unchanged hold.
func (u *CodeHostUse) RepositoryAPI(ctx context.Context, endpoint string, include bool) ([]byte, error) {
	if !u.Unchanged(ctx) {
		return nil, denied
	}
	args := []string{"api", "--hostname", "github.com", "--method", "GET"}
	if include {
		args = append(args, "--include")
	}
	cmd := exec.CommandContext(ctx, u.host.program, append(args, endpoint)...)
	cmd.Dir, cmd.Env, cmd.WaitDelay = u.host.home, codeHostEnv(u.host.home), time.Second
	out := &repositoryOutput{}
	cmd.Stdout = out
	err := cmd.Run()
	if out.overflow || !u.Unchanged(ctx) {
		return nil, denied
	}
	return out.buffer.Bytes(), err
}

type repositoryOutput struct {
	buffer   bytes.Buffer
	overflow bool
}

func (o *repositoryOutput) Write(p []byte) (int, error) {
	if o.buffer.Len()+len(p) > 2<<20 {
		o.overflow = true
		return 0, denied
	}
	return o.buffer.Write(p)
}

func (u *CodeHostUse) Program() string { return u.host.program }

func (c *CodeHost) initializeConfig(ctx context.Context) bool {
	ctx, cancel := context.WithTimeout(ctx, timeout)
	defer cancel()
	cmd := exec.CommandContext(ctx, c.program, "config", "get", "git_protocol")
	cmd.Dir, cmd.Env, cmd.WaitDelay = c.home, codeHostEnv(c.home), time.Second
	return cmd.Run() == nil && ctx.Err() == nil
}

func (c *CodeHost) observe(ctx context.Context) (CodeHostAccount, error) {
	return c.observeActive(ctx, false)
}

// Repository reads may use the unambiguous active account in a multi-account
// file. The Connect/Disconnect card keeps its existing sole-account boundary.
func (c *CodeHost) observeActive(ctx context.Context, allowMulti bool) (CodeHostAccount, error) {
	before, ok := readNativeConfig(c.home)
	if ctx.Err() != nil || !ok || before.multi && !allowMulti {
		return CodeHostAccount{}, denied
	}
	if before.login == "" {
		return CodeHostAccount{}, nil
	}
	// Only the protected file path is qualified here. A keyring-only account
	// is present, not available, and must never be treated as an empty slot.
	if !before.protected || before.migrate {
		return CodeHostAccount{}, denied
	}
	ctx, cancel := context.WithTimeout(ctx, timeout)
	defer cancel()
	cmd := exec.CommandContext(ctx, c.program, "api", "--hostname", "github.com", "/user", "--jq", "{id: .id, login: .login}")
	cmd.Dir, cmd.Env, cmd.WaitDelay = c.home, codeHostEnv(c.home), time.Second
	var out bounded
	cmd.Stdout = &out
	if err := cmd.Run(); err != nil || ctx.Err() != nil || out.overflow {
		return CodeHostAccount{}, denied
	}
	var user struct {
		ID    uint64 `json:"id"`
		Login string `json:"login"`
	}
	if json.Unmarshal(out.Bytes(), &user) != nil || user.ID == 0 || !strings.EqualFold(user.Login, before.login) {
		return CodeHostAccount{}, denied
	}
	if after, ok := readNativeConfig(c.home); !ok || after != before || ctx.Err() != nil {
		return CodeHostAccount{}, denied
	}
	return CodeHostAccount{ID: user.ID, Login: user.Login, Generation: sha256.Sum256([]byte(before.stamp))}, nil
}

func codeHostEnv(home string) []string {
	return []string{
		"HOME=" + home, "XDG_CONFIG_HOME=" + filepath.Join(home, ".config"),
		"PATH=/usr/bin:/bin", "GH_PROMPT_DISABLED=1", "NO_COLOR=1", "GIT_TERMINAL_PROMPT=0",
		// No Git global/system includes, hooks or URL rewrites in the native
		// control processes. A later Git transfer needs its own fixed policy.
		"GIT_CONFIG_GLOBAL=/dev/null", "GIT_CONFIG_NOSYSTEM=1",
	}
}

// readNativeConfig refuses ambiguity and never returns a token or raw file
// content. Descriptors pin each parent while inspecting the files. This is
// not a lock against a terminal acting as the same UID: callers reobserve.
func readNativeConfig(home string) (nativeConfig, bool) {
	var result nativeConfig
	if !filepath.IsAbs(home) || filepath.Clean(home) != home {
		return result, false
	}
	const dirFlags = unix.O_RDONLY | unix.O_DIRECTORY | unix.O_CLOEXEC | unix.O_NOFOLLOW
	fd, err := unix.Openat2(unix.AT_FDCWD, home, &unix.OpenHow{Flags: dirFlags, Resolve: unix.RESOLVE_NO_SYMLINKS})
	if err != nil {
		return result, false
	}
	defer unix.Close(fd)
	var stamp strings.Builder
	if !stampPrivate(&stamp, fd, true) {
		return result, false
	}
	child := fd
	for _, name := range []string{".config", "gh"} {
		fd, err := unix.Openat(child, name, dirFlags, 0)
		if errors.Is(err, unix.ENOENT) {
			result.stamp = stamp.String() + name + ":absent"
			return result, true
		}
		if err != nil {
			return result, false
		}
		defer unix.Close(fd)
		if !stampPrivate(&stamp, fd, true) {
			return result, false
		}
		child = fd
	}
	config, ok := nativeYAML(child, "config.yml", &stamp)
	if !ok || !unsetSetting(config["http_unix_socket"]) || !unsetSetting(config["api_host"]) || config["hosts"] != nil || config["oauth_token"] != nil {
		return result, false
	}
	version := config["version"]
	if !unsetSetting(version) && (version.Kind != yaml.ScalarNode || version.Value != "1" || version.Tag != "!!int" && version.Tag != "!!str") {
		return result, false
	}
	hosts, ok := nativeYAML(child, "hosts.yml", &stamp)
	if !ok {
		return result, false
	}
	// gh merges both files before choosing versioned defaults. A restored
	// hosts.yml alone can trigger the mutating multi-account migration.
	result.migrate = unsetSetting(version) && (len(config) > 0 || len(hosts) > 0)
	result.stamp = stamp.String()
	for name := range hosts {
		result.otherHosts = result.otherHosts || name != "github.com"
		if strings.EqualFold(name, "github.com") && name != "github.com" {
			return nativeConfig{}, false
		}
	}
	if hosts["github.com"] == nil {
		return result, true
	}
	host, ok := yamlObject(hosts["github.com"])
	if !ok || !unsetSetting(host["http_unix_socket"]) || !unsetSetting(host["api_host"]) {
		return nativeConfig{}, false
	}
	user := yamlString(host["user"])
	users, ok := yamlObject(host["users"])
	if !ok || !loginPattern.MatchString(user) || users[user] == nil {
		return nativeConfig{}, false
	}
	for name := range users {
		if name != user && strings.EqualFold(name, user) {
			return nativeConfig{}, false
		}
	}
	result.multi = len(users) > 1
	result.login = user
	entry, ok := yamlObject(users[user])
	if ok {
		token := yamlString(host["oauth_token"])
		result.protected = token != "" && token == yamlString(entry["oauth_token"])
	}
	return result, true
}

func stampPrivate(stamp *strings.Builder, fd int, dir bool) bool {
	var st unix.Stat_t
	if unix.Fstat(fd, &st) != nil || st.Uid != uint32(os.Geteuid()) {
		return false
	}
	mode := uint32(unix.S_IFREG | 0600)
	if dir {
		mode = unix.S_IFDIR | 0700
	}
	if st.Mode != mode || !dir && st.Nlink != 1 {
		return false
	}
	for _, attr := range []string{"system.posix_acl_access", "system.posix_acl_default"} {
		if _, err := unix.Fgetxattr(fd, attr, nil); !errors.Is(err, unix.ENODATA) {
			return false
		}
	}
	if dir {
		// Ignore unrelated directory activity (e.g. another tool writing in
		// ~/.config); the directory's identity and mode still matter.
		st.Mtim, st.Ctim, st.Size = unix.Timespec{}, unix.Timespec{}, 0
	}
	writeStat(stamp, &st)
	return true
}

func nativeYAML(dir int, name string, stamp *strings.Builder) (map[string]*yaml.Node, bool) {
	node, ok := readNativeYAML(dir, name, stamp)
	if !ok || node == nil {
		return nil, ok
	}
	return yamlObject(node.Content[0])
}

func readNativeYAML(dir int, name string, stamp *strings.Builder) (*yaml.Node, bool) {
	fd, err := unix.Openat(dir, name, unix.O_RDONLY|unix.O_NONBLOCK|unix.O_NOFOLLOW|unix.O_CLOEXEC, 0)
	if errors.Is(err, unix.ENOENT) {
		stamp.WriteString("-;")
		return nil, true
	}
	if err != nil {
		return nil, false
	}
	f := os.NewFile(uintptr(fd), name)
	defer f.Close()
	var before, after strings.Builder
	if !stampPrivate(&before, fd, false) {
		return nil, false
	}
	const limit = 64 << 10
	data, err := io.ReadAll(io.LimitReader(f, limit+1))
	defer clear(data)
	if err != nil || len(data) > limit || !stampPrivate(&after, fd, false) || before.String() != after.String() {
		return nil, false
	}
	stamp.WriteString(before.String())
	d := yaml.NewDecoder(bytes.NewReader(data))
	var node, extra yaml.Node
	if err := d.Decode(&node); errors.Is(err, io.EOF) {
		return nil, true
	} else if err != nil || len(node.Content) != 1 || !errors.Is(d.Decode(&extra), io.EOF) {
		return nil, false
	}
	return &node, true
}

func yamlObject(n *yaml.Node) (map[string]*yaml.Node, bool) {
	if n == nil || n.Kind != yaml.MappingNode || n.Tag != "!!map" {
		return nil, false
	}
	m := make(map[string]*yaml.Node, len(n.Content)/2)
	for i := 0; i < len(n.Content); i += 2 {
		key := yamlString(n.Content[i])
		if key == "" || m[key] != nil {
			return nil, false
		}
		m[key] = n.Content[i+1]
	}
	return m, true
}

func unsetSetting(n *yaml.Node) bool {
	return n == nil || n.Kind == yaml.ScalarNode && (n.Tag == "!!null" && n.Value == "" || n.Tag == "!!str" && n.Value == "")
}

func yamlString(n *yaml.Node) string {
	if n != nil && n.Kind == yaml.ScalarNode && n.Tag == "!!str" {
		return n.Value
	}
	return ""
}
