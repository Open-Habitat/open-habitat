//go:build linux

package secrets

import (
	"bytes"
	"crypto/rand"
	"encoding/hex"
	"encoding/json"
	"errors"
	"io"
	"os"
	"path/filepath"
	"regexp"
	"slices"
	"strings"
	"syscall"
	"time"

	"golang.org/x/sys/unix"

	"github.com/open-habitat/open-habitat/internal/integrationapps"
	"github.com/open-habitat/open-habitat/internal/msmcp"
)

// The companion's Microsoft connections (ADR 0042). Each one is a directory
// of the companion's private state, named by the connection's name exactly
// as the person's daemon names it (`<address>~<tenant GUID>`), holding the
// native server's own MSAL cache, its key and selected account, and
// connection.json: the operator application, level, granted scopes, the
// immutable account pin and a generation that every fresh sign-in changes.
// Nothing here is ever read from the person's home, and no route returns any
// of it but the name, level and a closed state.
//
// A directory becomes a connection only by one rename (or exchange) of a
// complete staged directory, under the slot's Pause with the ledger fenced,
// so the slot never runs a half-written cache and an approval shown under
// the old generation never reaches the new one. Leftover staging and
// removal directories are swept at start.
//
// The native server refreshes its tokens itself and rewrites its cache
// (temporary file and rename, without a sync), so a process that dies
// between Microsoft's answer and that write, or a host that goes down
// before it reaches disk, can leave an older refresh token than Microsoft
// last issued. Before a native process of a connection starts, the holder
// writes the rotation marker, holding the boot's identity, and syncs it.
// When the process is reaped:
//
//   - a clean exit (the pinned server exits 0 at the end of its input)
//     saved what it rotated: the files are synced and the marker goes;
//   - a SIGTERM the slot did not send is systemd stopping the companion's
//     whole service, which the companion outlives long enough to reap: the
//     marker becomes "<boot> stopped", settled at the next start;
//   - anything else (a crash, a kill, the slot's own signals) makes it
//     "uncertain".
//
// A marker that is uncertain, of an earlier boot, unreadable, or still the
// bare boot identity when the companion starts (it died without reaping)
// makes the connection unusable: the resolver and the slot refuse it and
// status says "signin_required" until a fresh sign-in replaces it.

const (
	microsoftStoreDir   = "microsoft"
	microsoftConnFile   = "connection.json"
	microsoftCacheFile  = ".token-cache.json"
	microsoftSelectFile = ".selected-account.json"
	microsoftRotation   = ".rotation-unsynced"
	maxConnFile         = 8 << 10
)

// microsoftAddress is the daemon's address rule (integrations.ValidAddress):
// lowercase, no slash or dot run, so a name is always one path segment.
var (
	microsoftAddress     = regexp.MustCompile(`^[a-z0-9._%+-]{1,64}@[a-z0-9-]{1,63}(\.[a-z0-9-]{1,63})+$`)
	microsoftAddressDots = regexp.MustCompile(`\.\.|^\.|\.@|@\.|\.$`)
	microsoftTenant      = regexp.MustCompile(`^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$`)
	// microsoftHome is MSAL's homeAccountId as the native adapter admits it.
	microsoftHome = regexp.MustCompile(`^[A-Za-z0-9._-]{1,160}$`)
)

func validMicrosoftAddress(s string) bool {
	return len(s) <= 254 && microsoftAddress.MatchString(s) && !microsoftAddressDots.MatchString(s)
}

// splitMicrosoftName returns a connection name's address and tenant.
func splitMicrosoftName(name string) (address, tenant string, ok bool) {
	address, tenant, found := strings.Cut(name, "~")
	if !found || !validMicrosoftAddress(address) || !microsoftTenant.MatchString(tenant) {
		return "", "", false
	}
	return address, tenant, true
}

func validMicrosoftLevel(level string) bool {
	return slices.Contains(integrationapps.MicrosoftLevels, level)
}

// microsoftConnection is connection.json.
type microsoftConnection struct {
	Version    int       `json:"version"`
	Name       string    `json:"name"`
	Level      string    `json:"level"`
	ClientID   string    `json:"client_id"`
	TenantID   string    `json:"tenant_id"`
	Allowed    string    `json:"allowed_scopes"`
	Home       string    `json:"home_account_id"`
	Generation string    `json:"generation"`
	SignedIn   time.Time `json:"signed_in"`
}

func (c microsoftConnection) valid(name string) bool {
	_, tenant, ok := splitMicrosoftName(name)
	return ok && c.Version == 1 && c.Name == name && validMicrosoftLevel(c.Level) && microsoftTenant.MatchString(strings.ToLower(c.ClientID)) &&
		strings.ToLower(c.TenantID) == tenant && c.Allowed != "" && len(c.Allowed) <= 1024 && !strings.ContainsAny(c.Allowed, "\x00\r\n") &&
		microsoftHome.MatchString(c.Home) && hexID(c.Generation) && !c.SignedIn.IsZero()
}

// loadOperator reads the operator's Microsoft applications and pinned tools
// from root's installation file, never from the person's home. Tests
// replace it.
var loadOperator = func() (integrationapps.MicrosoftOperator, bool) {
	data, err := readRootFile(integrationapps.Path, integrationapps.MaxFile)
	if err != nil {
		return integrationapps.MicrosoftOperator{}, false
	}
	return integrationapps.ParseMicrosoftOperator(data)
}

// operatorTool is a pinned tool's path when it is an absolute, clean path to
// an executable regular file.
func operatorTool(op integrationapps.MicrosoftOperator, name string) (string, bool) {
	path := op.Tools[name]
	if path == "" || !filepath.IsAbs(path) || filepath.Clean(path) != path {
		return "", false
	}
	var st unix.Stat_t
	if unix.Stat(path, &st) != nil || st.Mode&unix.S_IFMT != unix.S_IFREG || st.Mode&0111 == 0 {
		return "", false
	}
	// The tool runs as the companion with a grant on its stdin, so it must
	// be root's alone, as the daemon requires of an operator's tool.
	if fixtureTools {
		return path, true
	}
	if st.Uid != 0 || st.Mode&0022 != 0 {
		return "", false
	}
	for dir := filepath.Dir(path); ; dir = filepath.Dir(dir) {
		var d unix.Stat_t
		if unix.Stat(dir, &d) != nil || d.Uid != 0 || d.Mode&0022 != 0 {
			return "", false
		}
		if dir == "/" {
			break
		}
	}
	return path, true
}

// fixtureTools trusts tools as found; only tests set it.
var fixtureTools bool

// microsoftStore is the companion's Microsoft state directory.
type microsoftStore struct{ root string }

func newMicrosoftStore(state string) (*microsoftStore, error) {
	root := filepath.Join(state, microsoftStoreDir)
	if err := unix.Mkdir(root, 0700); err != nil && !errors.Is(err, unix.EEXIST) {
		return nil, ErrRefused
	}
	var st unix.Stat_t
	if unix.Lstat(root, &st) != nil || st.Mode&unix.S_IFMT != unix.S_IFDIR || int(st.Uid) != os.Geteuid() || st.Mode&07777 != 0700 {
		return nil, ErrRefused
	}
	s := &microsoftStore{root: root}
	s.sweep()
	s.settle()
	return s, nil
}

// bootID is this boot's identity; tests replace it.
var bootID = func() string {
	b, err := os.ReadFile("/proc/sys/kernel/random/boot_id")
	if err != nil {
		return ""
	}
	id := strings.TrimSpace(string(b))
	if !microsoftTenant.MatchString(id) { // the same lowercase GUID form
		return ""
	}
	return id
}

// Rotation states of a connection.
const (
	rotationSettled   = iota // nothing unsynced
	rotationRunning          // a native process of this boot was not yet reaped
	rotationStopped          // this boot's process ended with the service's stop
	rotationUncertain        // a fresh sign-in is needed
)

const rotationStopSuffix = " stopped"

// rotation reads the connection's marker.
func (s *microsoftStore) rotation(name string) int {
	b, err := readPrivate(filepath.Join(s.dir(name), microsoftRotation), 64)
	switch {
	case errors.Is(err, os.ErrNotExist):
		return rotationSettled
	case err != nil:
		return rotationUncertain
	}
	switch id := bootID(); {
	case id == "":
	case string(b) == id:
		return rotationRunning
	case string(b) == id+rotationStopSuffix:
		return rotationStopped
	}
	return rotationUncertain
}

// settle runs at the companion's start: a process that ended with the
// service's stop left its files as written, so they are synced and the
// marker goes; one never reaped died with a companion that did not stop
// cleanly, possibly mid-rotation, so its connection becomes uncertain.
func (s *microsoftStore) settle() {
	for _, name := range s.names() {
		switch s.rotation(name) {
		case rotationStopped:
			s.clearRotation(s.dir(name))
		case rotationRunning:
			_ = writeRotation(s.dir(name), rotationUnknown)
		}
	}
}

// clearRotation syncs the connection's files, then removes its marker;
// a marker that cannot be cleared stays, and reads as uncertain after a
// reboot, which is the safe side.
func (s *microsoftStore) clearRotation(dir string) {
	if syncTree(dir) != nil {
		return
	}
	if err := os.Remove(filepath.Join(dir, microsoftRotation)); err != nil && !errors.Is(err, os.ErrNotExist) {
		return
	}
	_ = syncDir(dir)
}

// starting is the slot's Starting: before a native process of a stored
// connection runs, its marker is on disk. A connection whose rotation is
// uncertain is never started; nor is one when the boot's identity, or a
// durable marker, cannot be had. A binding that is not a stored
// connection's (a synthetic one in qualification) is not marked.
func (s *microsoftStore) starting(b msmcp.Binding) error {
	if _, _, ok := splitMicrosoftName(b.Account); !ok || b.Dir != s.dir(b.Account) {
		return nil
	}
	// A bare marker here is a process whose end was never classified
	// (its uncertain marker could not be written): it counts as uncertain.
	if r := s.rotation(b.Account); r == rotationUncertain || r == rotationRunning {
		return ErrRefused
	}
	id := bootID()
	if id == "" || writeRotation(b.Dir, id) != nil {
		return ErrRefused
	}
	return nil
}

// rotationUnknown is the marker of a native process that ended abnormally:
// it is no boot's identity, so it reads as uncertain.
const rotationUnknown = "uncertain"

// writeRotation puts the marker in place by a synced rename, so a reader
// sees either the old marker or the complete new one, never an empty file.
func writeRotation(dir, content string) error {
	tmp := filepath.Join(dir, microsoftRotation+".tmp")
	f, err := os.OpenFile(tmp, os.O_WRONLY|os.O_CREATE|os.O_TRUNC|unix.O_NOFOLLOW|unix.O_CLOEXEC, 0600)
	if err != nil {
		return err
	}
	_, werr := f.WriteString(content)
	serr := f.Sync()
	if cerr := f.Close(); werr != nil || serr != nil || cerr != nil {
		_ = os.Remove(tmp)
		return ErrRefused
	}
	if err := os.Rename(tmp, filepath.Join(dir, microsoftRotation)); err != nil {
		_ = os.Remove(tmp)
		return err
	}
	return syncDir(dir)
}

// reaped is the slot's Reaped; the package comment says what each end
// means. A marker that cannot be rewritten stays bare, which the next start
// and the next settle both treat as uncertain.
func (s *microsoftStore) reaped(b msmcp.Binding, exit *os.ProcessState, signalled bool) {
	if _, _, ok := splitMicrosoftName(b.Account); !ok || b.Dir != s.dir(b.Account) {
		return
	}
	if s.rotation(b.Account) != rotationRunning {
		return
	}
	switch {
	case exit == nil || exit.Success():
		s.clearRotation(b.Dir)
	case !signalled && exitSignal(exit) == syscall.SIGTERM:
		if id := bootID(); id != "" {
			_ = writeRotation(b.Dir, id+rotationStopSuffix)
		}
	default:
		_ = writeRotation(b.Dir, rotationUnknown)
	}
}

func exitSignal(exit *os.ProcessState) syscall.Signal {
	if ws, ok := exit.Sys().(syscall.WaitStatus); ok && ws.Signaled() {
		return ws.Signal()
	}
	return 0
}

// sweep removes what an interrupted sign-in or disconnect left behind.
func (s *microsoftStore) sweep() {
	entries, err := os.ReadDir(s.root)
	if err != nil {
		return
	}
	for _, e := range entries {
		if strings.HasPrefix(e.Name(), ".pending-") || strings.HasPrefix(e.Name(), ".removing-") {
			_ = os.RemoveAll(filepath.Join(s.root, e.Name()))
		}
	}
}

func (s *microsoftStore) dir(name string) string { return filepath.Join(s.root, name) }

// read returns a connection whose directory and files are the companion's
// own and complete.
func (s *microsoftStore) read(name string) (microsoftConnection, bool) {
	if _, _, ok := splitMicrosoftName(name); !ok {
		return microsoftConnection{}, false
	}
	dir := s.dir(name)
	var st unix.Stat_t
	if unix.Lstat(dir, &st) != nil || st.Mode&unix.S_IFMT != unix.S_IFDIR || int(st.Uid) != os.Geteuid() || st.Mode&0077 != 0 {
		return microsoftConnection{}, false
	}
	b, err := readPrivate(filepath.Join(dir, microsoftConnFile), maxConnFile)
	if err != nil {
		return microsoftConnection{}, false
	}
	var c microsoftConnection
	d := json.NewDecoder(bytes.NewReader(b))
	d.DisallowUnknownFields()
	if d.Decode(&c) != nil || d.More() || !c.valid(name) {
		return microsoftConnection{}, false
	}
	for _, f := range []string{microsoftCacheFile, microsoftSelectFile} {
		if unix.Lstat(filepath.Join(dir, f), &st) != nil || st.Mode&unix.S_IFMT != unix.S_IFREG || int(st.Uid) != os.Geteuid() {
			return microsoftConnection{}, false
		}
	}
	return c, true
}

// names lists the directories that look like connections, sorted.
func (s *microsoftStore) names() []string {
	entries, err := os.ReadDir(s.root)
	if err != nil {
		return nil
	}
	var out []string
	for _, e := range entries {
		if _, _, ok := splitMicrosoftName(e.Name()); ok {
			out = append(out, e.Name())
		}
	}
	slices.Sort(out)
	return out
}

// stage makes a fresh private staging directory.
func (s *microsoftStore) stage() (string, error) {
	dir := filepath.Join(s.root, ".pending-"+randomHex())
	if unix.Mkdir(dir, 0700) != nil {
		return "", ErrRefused
	}
	return dir, nil
}

// publish puts a complete staged directory in the connection's place in one
// step, and removes what it replaced. The caller holds the slot paused.
// The stage must already be synced (syncTree); the store directory is
// synced before the replaced connection is deleted, and a failed sync after
// the rename is errPublishUncertain, not "nothing changed".
func (s *microsoftStore) publish(stage, name string) error {
	dir := s.dir(name)
	switch err := unix.Renameat2(unix.AT_FDCWD, stage, unix.AT_FDCWD, dir, unix.RENAME_EXCHANGE); {
	case err == nil:
		// stage now holds the replaced connection.
		if syncDir(s.root) != nil {
			return errPublishUncertain
		}
		_ = os.RemoveAll(stage)
		return nil
	case errors.Is(err, unix.ENOENT):
		if len(s.names()) >= maxHeldConnections {
			return ErrRefused
		}
		if unix.Renameat2(unix.AT_FDCWD, stage, unix.AT_FDCWD, dir, unix.RENAME_NOREPLACE) != nil {
			return ErrRefused
		}
		if syncDir(s.root) != nil {
			return errPublishUncertain
		}
		return nil
	}
	return ErrRefused
}

// errPublishUncertain is a rename whose durability could not be confirmed.
var errPublishUncertain = errors.New("publication not confirmed durable")

// maxHeldConnections is what one status reply may list (the gateway's
// decoder refuses more); a replacement does not count again.
const maxHeldConnections = 64

// syncTree syncs every regular file directly in dir, then dir itself: the
// native tools write their cache and key without syncing them.
func syncTree(dir string) error {
	entries, err := os.ReadDir(dir)
	if err != nil {
		return err
	}
	for _, e := range entries {
		if !e.Type().IsRegular() {
			continue
		}
		f, err := os.OpenFile(filepath.Join(dir, e.Name()), os.O_RDONLY|unix.O_NOFOLLOW, 0)
		if err != nil {
			return err
		}
		err = f.Sync()
		f.Close()
		if err != nil {
			return err
		}
	}
	return syncDir(dir)
}

// remove takes a connection out of use in one rename, then deletes it. The
// caller holds the slot paused.
func (s *microsoftStore) remove(name string) error {
	if _, _, ok := splitMicrosoftName(name); !ok {
		return ErrRefused
	}
	gone := filepath.Join(s.root, ".removing-"+randomHex())
	switch err := unix.Rename(s.dir(name), gone); {
	case errors.Is(err, unix.ENOENT):
		return nil
	case err != nil:
		return ErrRefused
	}
	// The rename out of use must be durable before the reply says so.
	if syncDir(s.root) != nil {
		return ErrRefused
	}
	_ = os.RemoveAll(gone)
	return nil
}

// resolver is the holder's Resolver: a binding built from the connection's
// own state and root's file now, so a removed operator application or tool
// stops the connection at its next call, as the daemon's does.
func (s *microsoftStore) resolver() msmcp.Resolver {
	return func(account string) (msmcp.Binding, error) {
		c, ok := s.read(account)
		if !ok || s.rotation(account) == rotationUncertain {
			return msmcp.Binding{}, ErrRefused
		}
		op, ok := loadOperator()
		if !ok {
			return msmcp.Binding{}, ErrRefused
		}
		app, ok := op.Cell(strings.ToLower(c.TenantID), c.Level)
		if !ok || app.ClientID != c.ClientID || !strings.EqualFold(app.TenantID, c.TenantID) {
			return msmcp.Binding{}, ErrRefused
		}
		tool, ok := operatorTool(op, "ms-365-mcp-server")
		if !ok {
			return msmcp.Binding{}, ErrRefused
		}
		dir := s.dir(account)
		args := microsoftNativeArgs(c.Allowed)
		env := microsoftNativeEnv(dir, c.ClientID, c.TenantID)
		env = append(env, "MS365_MCP_EXPECTED_HOME_ACCOUNT_ID="+c.Home)
		key, _ := json.Marshal([]any{account, c.Generation, tool, args, env})
		return msmcp.Binding{Account: account, Key: string(key), Path: tool, Args: args, Env: env, Dir: dir}, nil
	}
}

// microsoftNativeArgs are the native server's options for a grant: the
// holder's tools only (no sign-in or host-path tool), narrowed by the grant.
func microsoftNativeArgs(allowed string) []string {
	return []string{"--org-mode", "--enabled-tools", "^(?:" + strings.Join(msmcp.HolderTools(), "|") + ")$", "--allowed-scopes", allowed}
}

// microsoftNativeEnv is a native process's whole environment for the
// connection directory dir: its HOME is that directory, so nothing the
// native program writes lands anywhere else.
func microsoftNativeEnv(dir, client, tenant string) []string {
	return []string{
		"HOME=" + dir, "PATH=/usr/bin:/bin", "LANG=C.UTF-8",
		"MS365_MCP_CLIENT_ID=" + client, "MS365_MCP_TENANT_ID=" + tenant, "MS365_MCP_USE_KEYTAR=false",
		"MS365_MCP_TOKEN_CACHE_PATH=" + filepath.Join(dir, microsoftCacheFile),
		"MS365_MCP_SELECTED_ACCOUNT_PATH=" + filepath.Join(dir, microsoftSelectFile),
	}
}

// readRootFile reads a file only root may have written: every directory up
// to / and the file are root's and not group or world writable, the file is
// a single-link regular file, and no link is followed (the daemon's rule for
// operator files).
func readRootFile(path string, max int64) ([]byte, error) {
	for dir := filepath.Dir(path); ; dir = filepath.Dir(dir) {
		var st unix.Stat_t
		if unix.Lstat(dir, &st) != nil || st.Mode&unix.S_IFMT != unix.S_IFDIR || st.Uid != 0 || st.Mode&0022 != 0 {
			return nil, ErrRefused
		}
		if dir == "/" {
			break
		}
	}
	f, err := os.OpenFile(path, os.O_RDONLY|unix.O_NOFOLLOW|unix.O_NONBLOCK, 0)
	if err != nil {
		return nil, ErrRefused
	}
	defer f.Close()
	var st unix.Stat_t
	if unix.Fstat(int(f.Fd()), &st) != nil || st.Mode&unix.S_IFMT != unix.S_IFREG || st.Uid != 0 || st.Mode&0022 != 0 || st.Nlink != 1 || st.Size > max {
		return nil, ErrRefused
	}
	b, err := io.ReadAll(io.LimitReader(f, max+1))
	if err != nil || int64(len(b)) > max {
		return nil, ErrRefused
	}
	return b, nil
}

// readPrivate reads a regular file the companion owns, bounded.
func readPrivate(path string, max int64) ([]byte, error) {
	f, err := os.OpenFile(path, os.O_RDONLY|unix.O_NOFOLLOW, 0)
	if err != nil {
		return nil, err
	}
	defer f.Close()
	var st unix.Stat_t
	if unix.Fstat(int(f.Fd()), &st) != nil || st.Mode&unix.S_IFMT != unix.S_IFREG || int(st.Uid) != os.Geteuid() || st.Mode&0077 != 0 {
		return nil, ErrRefused
	}
	b, err := io.ReadAll(io.LimitReader(f, max+1))
	if err != nil || int64(len(b)) > max {
		return nil, ErrRefused
	}
	return b, nil
}

// writePrivate writes a new 0600 file and syncs it.
func writePrivate(path string, data []byte) error {
	f, err := os.OpenFile(path, os.O_WRONLY|os.O_CREATE|os.O_EXCL|unix.O_NOFOLLOW, 0600)
	if err != nil {
		return err
	}
	if _, err := f.Write(data); err != nil {
		f.Close()
		return err
	}
	if err := f.Sync(); err != nil {
		f.Close()
		return err
	}
	return f.Close()
}

func randomHex() string {
	b := make([]byte, 16)
	_, _ = rand.Read(b)
	return hex.EncodeToString(b)
}
