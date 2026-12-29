package procreader

import (
	"bytes"
	"context"
	"errors"
	"io"
	"math"
	"os"
	"strconv"
	"strings"
	"time"

	"golang.org/x/sys/unix"
)

const (
	MaxProcesses = 8192
	MaxReply     = 2 << 20
	Interval     = 5 * time.Second
	Expiry       = 2 * Interval
	maxNumber    = 1<<53 - 1
	clockTicks   = 100 // Linux procfs reports clock_t in USER_HZ on supported amd64/arm64.
)

// Snapshot is the private reader protocol, never a browser response.
type Snapshot struct {
	Boot      string    `json:"boot"`
	SampledAt time.Time `json:"sampled_at"`
	Partial   bool      `json:"partial"`
	Rows      []Row     `json:"rows"`
}

type Row struct {
	UID        uint32  `json:"uid"`
	PID        uint32  `json:"pid"`
	StartTicks uint64  `json:"start_ticks"`
	UniformUID bool    `json:"uniform_uid"`
	Service    bool    `json:"service"`
	Program    string  `json:"program"`
	AgeSeconds uint64  `json:"age_seconds"`
	RSSBytes   *uint64 `json:"rss_bytes"`
	CPUBP      *uint64 `json:"cpu_bp"`
}

// Every hit returns a compile-time literal, not the input, even when it
// matches. Linux's comm is mutable; a label is a hint, not an identity.
func label(comm string) string {
	switch comm {
	case "open-habitat", "open-habitat-mc":
		return "open-habitat"
	case "taskfleet":
		return "taskfleet"
	case "issuectl":
		return "issuectl"
	case "pi":
		return "pi"
	case "claude":
		return "claude"
	case "codex":
		return "codex"
	case "node":
		return "node"
	case "npm", "npm run build", "npm run check", "npm run dev", "npm run lint", "npm run start", "npm run test", "npm install":
		return "npm"
	case "podman", "conmon":
		return "podman"
	case "tigervnc", "Xtigervnc":
		return "tigervnc"
	case "bun":
		return "bun"
	case "deno":
		return "deno"
	case "python", "python3", "python3.11", "python3.12", "python3.13", "python3.14":
		return "python"
	case "ruby":
		return "ruby"
	case "perl":
		return "perl"
	case "java":
		return "java"
	case "dotnet":
		return "dotnet"
	case "go":
		return "go"
	case "compile":
		return "compile"
	case "rustc":
		return "rustc"
	case "cargo":
		return "cargo"
	case "gcc", "cc1", "cc1plus":
		return "gcc"
	case "clang", "clang++":
		return "clang"
	case "ld", "ld.lld", "ld.gold", "ld.bfd":
		return "ld"
	case "make":
		return "make"
	case "cmake":
		return "cmake"
	case "ninja":
		return "ninja"
	case "tsc":
		return "tsc"
	case "esbuild":
		return "esbuild"
	case "vitest", "node (vitest)":
		return "vitest"
	case "pytest":
		return "pytest"
	case "playwright":
		return "playwright"
	case "chromium", "chrome", "chrome-headless", "chrome_crashpad":
		return "chromium"
	case "firefox", "firefox-esr":
		return "firefox"
	case "webkit", "WebKitWebProces", "WebKitNetworkPr", "MiniBrowser":
		return "webkit"
	case "git":
		return "git"
	case "gh":
		return "gh"
	case "bash":
		return "bash"
	case "zsh":
		return "zsh"
	case "fish":
		return "fish"
	case "sh", "dash":
		return "sh"
	case "tmux", "tmux: server", "tmux: client":
		return "tmux"
	case "vim", "nvim", "vi":
		return "vim"
	case "emacs":
		return "emacs"
	case "code", "code-server":
		return "code"
	case "rg":
		return "rg"
	case "ffmpeg":
		return "ffmpeg"
	case "magick":
		return "magick"
	case "systemd":
		return "systemd"
	case "systemd-journal":
		return "systemd-journal"
	case "systemd-logind":
		return "systemd-logind"
	case "polkitd":
		return "polkitd"
	case "sshd", "sshd-session":
		return "sshd"
	case "dbus", "dbus-daemon", "dbus-broker":
		return "dbus"
	case "postgres":
		return "postgres"
	case "nginx":
		return "nginx"
	case "caddy":
		return "caddy"
	case "sleep":
		return "sleep"
	case "shell-tools", "awk", "basename", "cat", "chmod", "cp", "cut", "dirname", "find", "grep", "head", "ln", "ls", "mkdir", "mv", "printf", "readlink", "sed", "sort", "tail", "tee", "tr", "uname", "wc", "xargs":
		return "shell-tools"
	default:
		return "unknown"
	}
}

// ValidProgram rejects anything the reader could not have projected.
func ValidProgram(s string) bool { return s == "unknown" || label(s) == s }

func readAt(dir int, name string, max int64) ([]byte, error) {
	fd, err := unix.Openat(dir, name, unix.O_RDONLY|unix.O_CLOEXEC|unix.O_NOFOLLOW|unix.O_NONBLOCK, 0)
	if err != nil {
		return nil, err
	}
	f := os.NewFile(uintptr(fd), name)
	defer f.Close()
	b, err := io.ReadAll(io.LimitReader(f, max+1))
	if int64(len(b)) > max {
		return nil, errors.New("proc read exceeds bound")
	}
	return b, err
}

func procDir(dir int, pid uint32) (int, error) {
	return unix.Openat(dir, strconv.FormatUint(uint64(pid), 10), unix.O_RDONLY|unix.O_DIRECTORY|unix.O_CLOEXEC|unix.O_NOFOLLOW, 0)
}

type stat struct {
	start, cpu uint64
	rss        *uint64
	program    string
	dead       bool
}

func parseStat(b []byte, pid uint32) (stat, bool) {
	// comm can contain whitespace, newlines and parentheses. The kernel's
	// last closing parenthesis, not the first, ends the field.
	start, end := bytes.IndexByte(b, '('), bytes.LastIndexByte(b, ')')
	if start <= 0 || end <= start || string(b[:start]) != strconv.FormatUint(uint64(pid), 10)+" " {
		return stat{}, false
	}
	f := bytes.Fields(b[end+1:])
	if len(f) < 22 || len(f[0]) != 1 {
		return stat{}, false
	}
	birth, e1 := strconv.ParseUint(string(f[19]), 10, 64)
	u, e2 := strconv.ParseUint(string(f[11]), 10, 64)
	s, e3 := strconv.ParseUint(string(f[12]), 10, 64)
	if e1 != nil || e2 != nil || e3 != nil || u > math.MaxUint64-s {
		return stat{}, false
	}
	out := stat{start: birth, cpu: u + s, program: label(string(b[start+1 : end])), dead: bytes.ContainsRune([]byte("ZXx"), rune(f[0][0]))}
	if pages, err := strconv.ParseUint(string(f[21]), 10, 64); err == nil && pages <= maxNumber/uint64(os.Getpagesize()) {
		v := pages * uint64(os.Getpagesize())
		out.rss = &v
	}
	return out, true
}

func parseUIDs(b []byte) (ids [4]uint32, ok bool) {
	for _, line := range bytes.Split(b, []byte{'\n'}) {
		if !bytes.HasPrefix(line, []byte("Uid:\t")) {
			continue
		}
		if ok {
			return ids, false
		}
		f := bytes.Fields(line[5:])
		if len(f) != len(ids) {
			return ids, false
		}
		for i, v := range f {
			n, err := strconv.ParseUint(string(v), 10, 32)
			if err != nil {
				return ids, false
			}
			ids[i] = uint32(n)
		}
		ok = true
	}
	return
}

func serviceGroup(b []byte) bool {
	// On the qualified cgroup v2 host only systemd places top-level units
	// under system.slice. Never derive an identity or label from their names.
	path, ok := strings.CutPrefix(strings.TrimSuffix(string(b), "\n"), "0::/system.slice/")
	if !ok || strings.ContainsAny(path, "\n\r") {
		return false
	}
	unit, _, _ := strings.Cut(path, "/")
	return len(unit) > len(".service") && strings.HasSuffix(unit, ".service")
}

type identity struct {
	pid   uint32
	start uint64
	uids  [4]uint32
}
type counter struct {
	cpu uint64
	at  time.Time
}

type sampler struct {
	root     *os.File
	boot     string
	previous map[identity]counter
}

func readRow(root int, pid uint32, prior, next map[identity]counter, uptime uint64) (Row, bool, bool) {
	d, err := procDir(root, pid)
	if err != nil {
		return Row{}, false, true
	}
	defer unix.Close(d)
	status, e1 := readAt(d, "status", 32<<10)
	before, e2 := readAt(d, "stat", 8<<10)
	uids, ok := parseUIDs(status)
	first, parsed := parseStat(before, pid)
	if e1 != nil || e2 != nil || !ok || !parsed {
		return Row{}, false, true
	}
	if first.dead {
		return Row{}, false, false
	}
	cg, ec := readAt(d, "cgroup", 8<<10)
	after, e3 := readAt(d, "stat", 8<<10)
	at := time.Now()
	last, parsed := parseStat(after, pid)
	status, e4 := readAt(d, "status", 32<<10)
	verify, ok := parseUIDs(status)
	if e3 != nil || e4 != nil || !ok || !parsed || last.dead || last.start != first.start || uids != verify || last.start > uptime {
		return Row{}, false, true
	}
	id := identity{pid, last.start, uids}
	row := Row{UID: uids[1], PID: pid, StartTicks: last.start, UniformUID: uids[0] == uids[1] && uids[1] == uids[2] && uids[2] == uids[3], Service: ec == nil && serviceGroup(cg), Program: last.program, AgeSeconds: (uptime - last.start) / clockTicks, RSSBytes: last.rss}
	next[id] = counter{last.cpu, at}
	if b, ok := prior[id]; ok && last.cpu >= b.cpu && at.Sub(b.at) > 0 && at.Sub(b.at) <= Expiry {
		bp := math.Round(float64(last.cpu-b.cpu) * 10000 / (clockTicks * at.Sub(b.at).Seconds()))
		if bp <= maxNumber {
			v := uint64(bp)
			row.CPUBP = &v
		}
	}
	return row, true, ec != nil
}

func (s *sampler) sweep(ctx context.Context) (Snapshot, error) {
	if _, err := s.root.Seek(0, io.SeekStart); err != nil {
		return Snapshot{}, err
	}
	const maxEntries = MaxProcesses + 256
	entries, err := s.root.Readdirnames(maxEntries)
	if err != nil && err != io.EOF {
		return Snapshot{}, err
	}
	out := Snapshot{Boot: s.boot, Partial: len(entries) == maxEntries, Rows: make([]Row, 0, len(entries))}
	var boot unix.Timespec
	if err := unix.ClockGettime(unix.CLOCK_BOOTTIME, &boot); err != nil {
		return Snapshot{}, err
	}
	uptime := uint64(boot.Sec)*clockTicks + uint64(boot.Nsec)/(1e9/clockTicks)
	next := make(map[identity]counter, len(entries))
	for _, name := range entries {
		n, e := strconv.ParseUint(name, 10, 32)
		if e != nil || n == 0 || strconv.FormatUint(n, 10) != name {
			continue
		}
		if len(out.Rows) == MaxProcesses || ctx.Err() != nil {
			out.Partial = true
			break
		}
		row, ok, incomplete := readRow(int(s.root.Fd()), uint32(n), s.previous, next, uptime)
		if ok {
			out.Rows = append(out.Rows, row)
		}
		out.Partial = out.Partial || incomplete
	}
	s.previous = next
	out.SampledAt = time.Now().UTC()
	return out, nil
}
