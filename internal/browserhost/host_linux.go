//go:build linux

// Package browserhost is the person's own server browser: a virtual display
// (TigerVNC's Xvnc) and Google Chrome, run as the person and reachable only
// through 0600 Unix sockets in a 0700 directory of theirs.
//
//   - vnc.sock is Xvnc's own RFB socket. The daemon relays the person's
//     viewer to it; there is no TCP listener and no abstract X socket, and
//     the X display itself takes a fresh MIT cookie on every start, because
//     its socket in /tmp is the one place another local user could reach.
//   - cdp.sock is the DevTools WebSocket for the person's agents. Chrome
//     runs with --remote-debugging-pipe, so it opens no debugging port;
//     this host owns the pipe and shares it (cdp_linux.go).
//   - control.sock is what the daemon reads and asks: the windows, their
//     pictures, the agent's pointer, a request for the person, and whether
//     the person or the agent has control.
//
// The host holds no authority of its own. It trusts nothing it is told
// except over its own sockets, which only the same Unix user can reach, and
// it never logs a URL or page content: they can carry credentials.
package browserhost

import (
	"bufio"
	"context"
	"crypto/rand"
	"encoding/binary"
	"encoding/json"
	"errors"
	"fmt"
	"log/slog"
	"net"
	"net/http"
	"os"
	"os/exec"
	"path/filepath"
	"strconv"
	"strings"
	"sync"
	"syscall"
	"time"

	"github.com/open-habitat/open-habitat/internal/chromeruntime"
	"github.com/open-habitat/open-habitat/internal/deathsig"
	"github.com/open-habitat/open-habitat/internal/wsframe"
	"golang.org/x/sys/unix"
)

// Socket and file names inside the host's directory. The daemon and the
// agent CLI find them by these names.
const (
	VNCSocket     = "vnc.sock"
	CDPSocket     = "cdp.sock"
	ControlSocket = "control.sock"
	NoSaveRuntime = "open-habitat-browser-nosave"
	lockFile      = "host.lock"
	cookieFile    = "xauthority"
)

// Config is one browser's start. Every path is absolute and chosen by the
// daemon that starts the host.
type Config struct {
	// Dir is the 0700 directory of the sockets.
	Dir string
	// Xvnc is TigerVNC's X server; Chrome is Google Chrome's launcher.
	Xvnc, Chrome string
	// Xkbcomp defaults to the system loader. Tests with a headless Chrome
	// and a synthetic display supply a stand-in, as they do for Xvnc.
	Xkbcomp string
	// Profile and Cache are Chrome's data in the person's home.
	Profile, Cache string
	// NoSaveDir is the transient service's private RuntimeDirectory. The
	// service manager reclaims it even if this process cannot run defers.
	NoSaveDir string
	// Allowed reports whether the mode this process started in still applies.
	Allowed func() bool
	// Idle stops a browser nobody has used.
	Idle          time.Duration
	Width, Height int
	// Env is the base environment of Xvnc and Chrome.
	Env []string
	// ChromeArgs are extra arguments, used only by tests that run a
	// stand-in browser.
	ChromeArgs []string
	// BlockHosts are host names this browser never reaches: the site's own
	// address, whose sign-in must not be completed from the server browser.
	// Chrome itself refuses to resolve them, so navigation, redirects,
	// frames, fetches, popups and new targets are all covered, and the
	// agent's DevTools commands cannot lift it.
	BlockHosts []string
	Log        *slog.Logger
}

// Run starts the display and the browser and serves the sockets until the
// browser exits, ctx ends, the control socket asks it to stop or nobody has
// used it for cfg.Idle.
func Run(ctx context.Context, cfg Config) error {
	log := cfg.Log
	if log == nil {
		log = slog.New(slog.NewTextHandler(os.Stderr, nil))
	}
	if err := ownDir(cfg.Dir); err != nil {
		return err
	}
	lock, err := os.OpenFile(filepath.Join(cfg.Dir, lockFile), os.O_RDWR|os.O_CREATE|unix.O_NOFOLLOW|unix.O_CLOEXEC, 0o600)
	if err != nil {
		return err
	}
	defer lock.Close()
	if unix.Flock(int(lock.Fd()), unix.LOCK_EX|unix.LOCK_NB) != nil {
		return errors.New("browser already running")
	}
	for _, name := range []string{VNCSocket, CDPSocket, ControlSocket} {
		_ = os.Remove(filepath.Join(cfg.Dir, name))
	}
	if cfg.Allowed != nil && !cfg.Allowed() {
		return errors.New("browser mode no longer permitted")
	}
	if cfg.NoSaveDir != "" {
		if err := prepareNoSave(&cfg); err != nil {
			return err
		}
	}
	for _, d := range []string{cfg.Profile, cfg.Cache} {
		if err := os.MkdirAll(d, 0o700); err != nil {
			return err
		}
	}
	if err := preparePreferences(cfg.Profile); err != nil {
		log.Warn("browser_profile", "outcome", "failed", "reason", "preferences_unavailable")
		return err
	}
	cookie := filepath.Join(cfg.Dir, cookieFile)
	if err := writeCookie(cookie); err != nil {
		return err
	}
	ctx, cancel := context.WithCancel(ctx)
	defer cancel()

	display, xvnc, err := startXvnc(ctx, cfg, cookie)
	if err != nil {
		log.Warn("browser_start", "outcome", "failed", "reason", "display_failed")
		return err
	}
	defer func() { stopProcess(xvnc) }()
	if err := prepareKeyboard(ctx, cfg.Xkbcomp, display, cookie, cfg.Env); err != nil {
		log.Warn("browser_start", "outcome", "failed", "reason", "keyboard_failed")
		return errors.New("browser keyboard unavailable")
	}

	h := &host{cfg: cfg, log: log, stop: cancel, opening: make(chan struct{}, 1), images: map[string]*image{}, metrics: map[string]viewport{}, failed: map[string]time.Time{}}
	chrome, err := startChrome(cfg, display, cookie, log)
	if err != nil {
		log.Warn("browser_start", "outcome", "failed", "reason", "chrome_failed")
		return err
	}
	h.mux = chrome.mux
	cdp, err := listenOwn(filepath.Join(cfg.Dir, CDPSocket))
	if err != nil {
		chrome.close(log)
		return err
	}
	control, err := listenOwn(filepath.Join(cfg.Dir, ControlSocket))
	if err != nil {
		chrome.close(log)
		return err
	}
	cdpServer := &http.Server{Handler: http.HandlerFunc(h.serveCDP), ReadHeaderTimeout: 10 * time.Second, IdleTimeout: 2 * time.Minute, MaxHeaderBytes: 64 << 10}
	controlServer := &http.Server{Handler: h.controlHandler(), ReadHeaderTimeout: 10 * time.Second, IdleTimeout: 2 * time.Minute, MaxHeaderBytes: 64 << 10}
	go func() { _ = cdpServer.Serve(personListener{cdp}) }()
	go func() { _ = controlServer.Serve(personListener{control}) }()
	log.Info("browser_start", "outcome", "accepted", "reason", "running")

	idle := time.NewTicker(time.Minute)
	defer idle.Stop()
	var policy <-chan time.Time
	if cfg.Allowed != nil {
		ticker := time.NewTicker(time.Second)
		defer ticker.Stop()
		policy = ticker.C
	}
	reason := "stopped"
loop:
	for {
		select {
		case <-ctx.Done():
			break loop
		case <-policy:
			if !cfg.Allowed() {
				reason = "site_rule_changed"
				break loop
			}
		case <-chrome.done:
			reason = "chrome_exited"
			chrome.cmd = nil
			break loop
		case <-h.opening:
			if next, ok := h.relaunchIfDue(chrome, display, cookie, true); ok {
				chrome = next
			} else if next == nil {
				reason = "relaunch_failed"
				break loop
			}
		case <-idle.C:
			if since := h.cdp().idleSince(); cfg.Idle > 0 && !since.IsZero() && time.Since(since) > cfg.Idle {
				reason = "idle"
				break loop
			}
			if next, ok := h.relaunchIfDue(chrome, display, cookie, false); ok {
				chrome = next
			} else if next == nil {
				reason = "relaunch_failed"
				break loop
			}
		}
	}
	// The control socket answers until Chrome has gone, so the daemon sees
	// the browser stopped only when a new one can start.
	_ = cdpServer.Close()
	if reason == "site_rule_changed" {
		m := h.cdp()
		m.mu.Lock()
		a := m.agent
		m.mu.Unlock()
		if a != nil {
			a.disconnect(1008, "server_browser site rule changed")
		}
	}
	chrome.close(log)
	stopProcess(xvnc)
	xvnc = nil
	_ = unix.Flock(int(lock.Fd()), unix.LOCK_UN)
	_ = controlServer.Close()
	log.Info("browser_stop", "outcome", "closed", "reason", reason)
	return nil
}

// Keep Chrome's profile, default downloads and incidental user files (such
// as Crashpad data) under the service manager's disposable directory.
func prepareNoSave(cfg *Config) error {
	st, err := os.Lstat(cfg.NoSaveDir)
	if err != nil || !st.IsDir() || st.Mode().Perm() != 0o700 || st.Sys().(*syscall.Stat_t).Uid != uint32(os.Getuid()) {
		return errors.New("unsafe disposable browser directory")
	}
	root, err := os.MkdirTemp(cfg.NoSaveDir, "session-")
	if err != nil {
		return err
	}
	cfg.Profile, cfg.Cache = filepath.Join(root, "profile"), filepath.Join(root, "cache")
	var env []string
	for _, kv := range cfg.Env {
		key, _, _ := strings.Cut(kv, "=")
		switch key {
		case "HOME", "TMPDIR", "XDG_CONFIG_HOME", "XDG_CACHE_HOME", "XDG_DATA_HOME", "XDG_STATE_HOME", "XDG_RUNTIME_DIR":
		default:
			env = append(env, kv)
		}
	}
	// Chrome creates Unix sockets in its temporary path, which must stay
	// short even after it appends its own directory and socket names.
	cfg.Env = append(env, "HOME="+root, "TMPDIR="+cfg.NoSaveDir, "XDG_CONFIG_HOME="+root, "XDG_CACHE_HOME="+root,
		"XDG_DATA_HOME="+root, "XDG_STATE_HOME="+root, "XDG_RUNTIME_DIR="+cfg.NoSaveDir)
	return nil
}

// chromeProcess is one run of Chrome on the display and the host's share of
// its DevTools pipe.
type chromeProcess struct {
	cmd  *exec.Cmd
	done chan error
	mux  *cdpMux
}

func startChrome(cfg Config, display, cookie string, log *slog.Logger) (*chromeProcess, error) {
	toChrome, chromeIn, err := os.Pipe()
	if err != nil {
		return nil, err
	}
	chromeOut, fromChrome, err := os.Pipe()
	if err != nil {
		toChrome.Close()
		chromeIn.Close()
		return nil, err
	}
	args := chromeArgs(cfg)
	if cfg.NoSaveDir != "" {
		args = append(args, "--disable-breakpad", "--disable-crash-reporter")
	}
	cmd := exec.Command(cfg.Chrome, args...)
	cmd.Env = append(append([]string{}, cfg.Env...), "DISPLAY=:"+display, "XAUTHORITY="+cookie)
	cmd.Dir = filepath.Dir(cfg.Profile)
	// Chrome reads commands from fd 3 and writes to fd 4.
	cmd.ExtraFiles = []*os.File{toChrome, fromChrome}
	cmd.SysProcAttr = &syscall.SysProcAttr{Setpgid: true}
	err = deathsig.Start(cmd, syscall.SIGKILL)
	toChrome.Close()
	fromChrome.Close()
	if err != nil {
		chromeIn.Close()
		chromeOut.Close()
		return nil, err
	}
	p := &chromeProcess{cmd: cmd, done: make(chan error, 1)}
	go func() {
		p.done <- cmd.Wait()
		chromeIn.Close()
		chromeOut.Close()
	}()
	p.mux = newCDPMux(chromeIn, log, time.Now)
	p.mux.blocked = normalHosts(cfg.BlockHosts)
	if cfg.NoSaveDir != "" {
		p.mux.disposableDownloads = DefaultDownloadDirectory(cfg.Profile)
	}
	go func() { _ = p.mux.readChrome(chromeOut) }()
	return p, nil
}

// close lets Chrome save the session it restores next time, and kills it
// if it does not exit.
func (p *chromeProcess) close(log *slog.Logger) {
	if p.cmd != nil {
		// Browser.close is sent aside: a Chrome that no longer reads its
		// pipe would block the write, and the kill below must still come.
		go func() {
			cctx, ccancel := context.WithTimeout(context.Background(), 5*time.Second)
			defer ccancel()
			_, _ = p.mux.call(cctx, "Browser.close", map[string]any{}, "")
		}()
		select {
		case <-p.done:
		case <-time.After(10 * time.Second):
			_ = syscall.Kill(-p.cmd.Process.Pid, syscall.SIGKILL)
			<-p.done
		}
		p.cmd = nil
	}
	p.mux.shutdown()
}

// updated says whether the program at the running Chrome's path has been
// replaced, whether one is there at all, and when it changed.
// It reads the process afresh each time: the launcher is a script that execs
// Chrome, so a read just after the start can still see the shell.
func (p *chromeProcess) updated() (updated, installed bool, changed time.Time) {
	if p.cmd == nil || p.cmd.Process == nil {
		return false, false, time.Time{}
	}
	path, running, err := runningBinary(p.cmd.Process.Pid)
	if err != nil {
		return false, false, time.Time{}
	}
	id, changed, err := installedBinary(path)
	if err != nil {
		return false, false, time.Time{}
	}
	return id != running, true, changed
}

// relaunchIfDue relaunches Chrome for an update when relaunchDue says so.
// It answers the Chrome that runs afterwards and whether it is a new one;
// nil when the new one could not start. While it runs, requests that change
// the browser and new agent connections wait for it, and the decision is
// made again under that lock, so nothing begins in between.
func (h *host) relaunchIfDue(cur *chromeProcess, display, cookie string, opening bool) (*chromeProcess, bool) {
	updated, installed, changed := cur.updated()
	if !updated {
		return cur, false
	}
	facts := func() relaunchFacts {
		now := time.Now()
		if h.clock != nil {
			now = h.clock()
		}
		return relaunchFacts{Updated: updated, Installed: installed, Changed: changed, Now: now, Use: cur.mux.usage(), Opening: opening}
	}
	if !relaunchDue(facts()) {
		return cur, false
	}
	h.chromeMu.Lock()
	defer h.chromeMu.Unlock()
	if !relaunchDue(facts()) {
		return cur, false
	}
	started := time.Now()
	// Do not launch an unverified replacement, or close the verified process
	// already serving the person just because apt is in the middle of a write.
	if h.cfg.Chrome == chromeruntime.Launcher && !chromeruntime.Verified(context.Background(), chromeruntime.Product) {
		h.log.Warn("browser_relaunch", "outcome", "refused", "reason", "chrome_unverified")
		return cur, false
	}
	cur.close(h.log)
	next, err := startChrome(h.cfg, display, cookie, h.log)
	if err != nil {
		h.log.Warn("browser_relaunch", "outcome", "failed", "reason", "chrome_failed")
		return nil, false
	}
	// Reads answer from the last list until the new Chrome answers once: a
	// first read that waited on a Chrome still starting would look like a
	// stopped browser to the daemon.
	rctx, rcancel := context.WithTimeout(context.Background(), 20*time.Second)
	_, _ = next.mux.call(rctx, "Browser.getVersion", map[string]any{}, "")
	rcancel()
	next.mux.carry(cur.mux)
	h.muxMu.Lock()
	h.mux = next.mux
	h.muxMu.Unlock()
	// The relaunched Chrome has new target ids.
	h.mu.Lock()
	h.windows, h.listed = nil, time.Time{}
	h.images, h.metrics, h.failed = map[string]*image{}, map[string]viewport{}, map[string]time.Time{}
	h.popup, h.fitted, h.windowOf = nil, nil, nil
	h.mu.Unlock()
	h.log.Info("browser_relaunch", "outcome", "accepted", "reason", map[bool]string{true: "viewer_opened", false: "quiet"}[opening], "duration_ms", time.Since(started).Milliseconds())
	return next, true
}

func chromeArgs(cfg Config) []string {
	cacheBytes := "268435456"
	if cfg.NoSaveDir != "" {
		// The runtime directory shares a tmpfs with the person's sockets.
		cacheBytes = "16777216"
	}
	args := []string{
		"--remote-debugging-pipe",
		"--user-data-dir=" + cfg.Profile,
		"--disk-cache-dir=" + cfg.Cache,
		"--disk-cache-size=" + cacheBytes,
		// Without a desktop keyring Chrome would wait for one; the profile
		// is protected by the home's permissions, like gh's and Pi's tokens.
		"--password-store=basic",
		// Site defaults belong to this server browser, not the person's other
		// Chrome installations via account sync.
		"--disable-sync",
		"--no-first-run",
		"--no-default-browser-check",
		// The search engine choice dialog on a new profile in some regions
		// covers every page until answered, and no policy turns it off short
		// of imposing a search engine. The rest of Chrome's own prompts are
		// off through the managed policy host apply installs.
		"--disable-search-engine-choice-screen",
		"--window-position=0,0",
		fmt.Sprintf("--window-size=%d,%d", cfg.Width, cfg.Height),
	}
	if rules := resolverRules(cfg.BlockHosts); rules != "" {
		args = append(args, "--host-resolver-rules="+rules)
	}
	return append(args, cfg.ChromeArgs...)
}

// ownDir accepts only the person's own 0700 directory.
func ownDir(dir string) error {
	if !filepath.IsAbs(dir) || filepath.Clean(dir) != dir {
		return errors.New("browser directory must be absolute")
	}
	if err := os.MkdirAll(dir, 0o700); err != nil {
		return err
	}
	var st unix.Stat_t
	if unix.Lstat(dir, &st) != nil || st.Mode&unix.S_IFMT != unix.S_IFDIR || int(st.Uid) != os.Getuid() || st.Mode&0o077 != 0 {
		return errors.New("unsafe browser directory")
	}
	return nil
}

// writeCookie writes a fresh MIT-MAGIC-COOKIE-1 in Xauthority format. The
// one entry is for any address and display: the server reads every entry
// regardless, and the display number is known only once Xvnc has chosen it.
func writeCookie(path string) error {
	var secret [16]byte
	if _, err := rand.Read(secret[:]); err != nil {
		return err
	}
	var b []byte
	b = binary.BigEndian.AppendUint16(b, 0xffff)
	b = binary.BigEndian.AppendUint16(b, 0)
	b = binary.BigEndian.AppendUint16(b, 0)
	name := "MIT-MAGIC-COOKIE-1"
	b = binary.BigEndian.AppendUint16(b, uint16(len(name)))
	b = append(b, name...)
	b = binary.BigEndian.AppendUint16(b, uint16(len(secret)))
	b = append(b, secret[:]...)
	_ = os.Remove(path)
	f, err := os.OpenFile(path, os.O_WRONLY|os.O_CREATE|os.O_EXCL|unix.O_NOFOLLOW|unix.O_CLOEXEC, 0o600)
	if err != nil {
		return err
	}
	if _, err := f.Write(b); err != nil {
		f.Close()
		return err
	}
	return f.Close()
}

// startXvnc starts the display and returns the number Xvnc chose.
func startXvnc(ctx context.Context, cfg Config, cookie string) (string, *exec.Cmd, error) {
	r, w, err := os.Pipe()
	if err != nil {
		return "", nil, err
	}
	defer r.Close()
	args := []string{
		"-displayfd", "3",
		// Keep the prepared keyboard when xkbcomp disconnects before Chrome.
		"-noreset",
		"-rfbport", "-1",
		"-rfbunixpath", filepath.Join(cfg.Dir, VNCSocket),
		"-rfbunixmode", "0600",
		// The socket's permissions are the authentication; the daemon relays
		// only the person's own viewer to it.
		"-SecurityTypes", "None",
		"-nolisten", "tcp",
		"-nolisten", "local",
		"-auth", cookie,
		"-geometry", fmt.Sprintf("%dx%d", cfg.Width, cfg.Height),
		"-depth", "24",
		"-AlwaysShared",
		// Only an explicit copy leaves the browser for the person's viewer,
		// not every selection, and text the person pastes goes only to the
		// clipboard the viewer clears when they give control back.
		"-SendPrimary=0",
		"-SetPrimary=0",
		"-desktop", "Open Habitat",
	}
	cmd := exec.Command(cfg.Xvnc, args...)
	cmd.Env = cfg.Env
	cmd.Dir = cfg.Dir
	cmd.ExtraFiles = []*os.File{w}
	cmd.SysProcAttr = &syscall.SysProcAttr{Setpgid: true}
	if err := deathsig.Start(cmd, syscall.SIGKILL); err != nil {
		w.Close()
		return "", nil, err
	}
	w.Close()
	type answer struct {
		line string
		err  error
	}
	got := make(chan answer, 1)
	go func() {
		line, err := bufio.NewReader(r).ReadString('\n')
		got <- answer{strings.TrimSpace(line), err}
	}()
	select {
	case a := <-got:
		if _, err := strconv.Atoi(a.line); err != nil || a.err != nil {
			stopProcess(cmd)
			return "", nil, errors.New("display did not start")
		}
		// Xvnc names its display before its RFB socket is listening.
		deadline := time.Now().Add(10 * time.Second)
		for time.Now().Before(deadline) {
			if c, err := net.Dial("unix", filepath.Join(cfg.Dir, VNCSocket)); err == nil {
				c.Close()
				return a.line, cmd, nil
			}
			time.Sleep(50 * time.Millisecond)
		}
		stopProcess(cmd)
		return "", nil, errors.New("display socket did not appear")
	case <-time.After(15 * time.Second):
		stopProcess(cmd)
		return "", nil, errors.New("display did not start")
	case <-ctx.Done():
		stopProcess(cmd)
		return "", nil, ctx.Err()
	}
}

func stopProcess(cmd *exec.Cmd) {
	if cmd == nil || cmd.Process == nil {
		return
	}
	_ = syscall.Kill(-cmd.Process.Pid, syscall.SIGTERM)
	done := make(chan struct{})
	go func() { _ = cmd.Wait(); close(done) }()
	select {
	case <-done:
	case <-time.After(5 * time.Second):
		_ = syscall.Kill(-cmd.Process.Pid, syscall.SIGKILL)
		<-done
	}
}

// listenOwn listens on a 0600 socket. The umask makes it so from the start.
func listenOwn(path string) (*net.UnixListener, error) {
	old := unix.Umask(0o177)
	l, err := net.ListenUnix("unix", &net.UnixAddr{Name: path, Net: "unix"})
	unix.Umask(old)
	if err != nil {
		return nil, err
	}
	if err := os.Chmod(path, 0o600); err != nil {
		l.Close()
		return nil, err
	}
	return l, nil
}

// samePerson refuses a connection from any other Unix user. The directory's
// permissions already do; this keeps a mistaken mode from widening it.
func samePerson(c net.Conn) bool {
	uc, ok := c.(*net.UnixConn)
	if !ok {
		return false
	}
	raw, err := uc.SyscallConn()
	if err != nil {
		return false
	}
	same := false
	_ = raw.Control(func(fd uintptr) {
		cred, err := unix.GetsockoptUcred(int(fd), unix.SOL_SOCKET, unix.SO_PEERCRED)
		same = err == nil && int(cred.Uid) == os.Getuid()
	})
	return same
}

// personListener drops connections from any other Unix user.
type personListener struct{ *net.UnixListener }

func (l personListener) Accept() (net.Conn, error) {
	for {
		c, err := l.UnixListener.Accept()
		if err != nil || samePerson(c) {
			return c, err
		}
		c.Close()
	}
}

type viewport struct{ w, h float64 }

type image struct {
	jpeg []byte
	at   time.Time
}

type host struct {
	cfg Config
	// mux is the running Chrome's; a relaunch replaces it (cdp reads it).
	muxMu sync.Mutex
	mux   *cdpMux
	// chromeMu is held by a relaunch; requests that change the browser and
	// agent connections take it for reading.
	chromeMu sync.RWMutex
	log      *slog.Logger
	stop     func()
	// opening is signalled when a viewer opens the person's view.
	opening chan struct{}
	// clock, when set, is the relaunch decision's time (tests).
	clock func() time.Time

	// Serialize person window/control actions across viewer sessions.
	windowAction sync.Mutex
	mu           sync.Mutex
	images       map[string]*image
	metrics      map[string]viewport
	failed       map[string]time.Time
	shot         sync.Mutex
	windows      []window
	listed       time.Time
	// popup is each page's judgement, windowOf its Chrome window and
	// fitted the popups already fitted to the display.
	popup    map[string]bool
	windowOf map[string]int
	fitted   map[string]bool
}

// cdp is the running Chrome's share of the DevTools pipe.
func (h *host) cdp() *cdpMux {
	h.muxMu.Lock()
	defer h.muxMu.Unlock()
	return h.mux
}

// serveCDP accepts one agent's DevTools WebSocket on any path, as Chrome's
// own endpoint does, so ordinary CDP clients connect to
// ws+unix://<dir>/cdp.sock:/devtools/browser.
func (h *host) serveCDP(w http.ResponseWriter, r *http.Request) {
	if h.cfg.Allowed != nil && !h.cfg.Allowed() {
		http.Error(w, "The site rule server_browser does not permit this browser session.", http.StatusForbidden)
		return
	}
	if !wsframe.IsUpgrade(r) {
		if r.URL.Path == "/json/version" && r.Method == http.MethodGet {
			w.Header().Set("Content-Type", "application/json")
			_ = json.NewEncoder(w).Encode(map[string]string{"Browser": "Open Habitat", "webSocketDebuggerUrl": "ws://localhost/devtools/browser"})
			return
		}
		http.Error(w, "websocket only", http.StatusBadRequest)
		return
	}
	conn, brw, err := http.NewResponseController(w).Hijack()
	if err != nil {
		return
	}
	ws := &wsConn{c: conn, r: brw.Reader}
	// A relaunch in progress finishes first, so the agent drives the new
	// Chrome.
	h.chromeMu.RLock()
	m := h.cdp()
	a, err := m.connect(ws)
	h.chromeMu.RUnlock()
	if err != nil {
		code, text := "409 Conflict", "another agent is using the browser; try again when it has finished"
		if !errors.Is(err, errAgentBusy) {
			code, text = "503 Service Unavailable", "the browser is closing"
		}
		_, _ = conn.Write([]byte("HTTP/1.1 " + code + "\r\nContent-Type: text/plain\r\nContent-Length: " + strconv.Itoa(len(text)) + "\r\nConnection: close\r\n\r\n" + text))
		conn.Close()
		h.log.Info("browser_agent", "outcome", "refused", "reason", map[bool]string{true: "busy", false: "closing"}[errors.Is(err, errAgentBusy)])
		return
	}
	if _, err := conn.Write(wsframe.SwitchingProtocols(r.Header.Get("Sec-WebSocket-Key"))); err != nil {
		a.disconnect(1011, "")
		return
	}
	h.log.Info("browser_agent", "outcome", "opened", "reason", "connected")
	for {
		msg, err := ws.next()
		if err != nil {
			a.disconnect(1000, "")
			return
		}
		if h.cfg.Allowed != nil && !h.cfg.Allowed() {
			a.disconnect(1008, "server_browser site rule changed")
			return
		}
		if err := m.fromAgent(a, msg); err != nil {
			a.disconnect(1008, "refused")
			return
		}
	}
}
