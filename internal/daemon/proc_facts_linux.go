//go:build linux

package daemon

import (
	"bytes"
	"os"
	"strconv"
	"strings"
	"unicode/utf8"

	"golang.org/x/sys/unix"
)

// procfs reports CPU times in USER_HZ, fixed at 100 for the Linux procfs
// files this package reads on the supported architectures.
const procClockTicks = 100

const (
	procMaxPID       = 4194304
	procMaxAgeSecond = 3155760000 // 100 years
)

type procStatLine struct {
	state      byte
	ppid       int
	pgrp       int
	session    int
	utime      uint64
	stime      uint64
	startTicks uint64
}

func parseProcStatLine(b []byte) (procStatLine, bool) {
	s := string(b)
	end := strings.LastIndexByte(s, ')')
	if end < 0 || end+2 >= len(s) {
		return procStatLine{}, false
	}
	fields := strings.Fields(s[end+2:])
	// Fields after comm: state ppid pgrp session ... utime stime ... starttime
	// (indices 0, 1, 2, 3, 11, 12, 19).
	if len(fields) < 20 || len(fields[0]) != 1 {
		return procStatLine{}, false
	}
	parse := func(i int) (uint64, bool) {
		if strings.HasPrefix(fields[i], "-") {
			return 0, false
		}
		n, err := strconv.ParseUint(fields[i], 10, 64)
		return n, err == nil
	}
	ppid, ok1 := parse(1)
	pgrp, ok2 := parse(2)
	session, ok3 := parse(3)
	utime, ok4 := parse(11)
	stime, ok5 := parse(12)
	start, ok6 := parse(19)
	if !ok1 || !ok2 || !ok3 || !ok4 || !ok5 || !ok6 || ppid > procMaxPID || pgrp > procMaxPID || session > procMaxPID {
		return procStatLine{}, false
	}
	return procStatLine{
		state: fields[0][0], ppid: int(ppid), pgrp: int(pgrp), session: int(session),
		utime: utime, stime: stime, startTicks: start,
	}, true
}

func parseProcStatusUID(b []byte) (uint32, bool) {
	for _, line := range strings.Split(string(b), "\n") {
		if !strings.HasPrefix(line, "Uid:") {
			continue
		}
		fields := strings.Fields(strings.TrimPrefix(line, "Uid:"))
		if len(fields) < 3 {
			return 0, false
		}
		n, err := strconv.ParseUint(fields[1], 10, 32)
		if err != nil {
			return 0, false
		}
		return uint32(n), true
	}
	return 0, false
}

func parseProcPSS(b []byte) (uint64, bool) {
	found := false
	var pss uint64
	for _, line := range strings.Split(string(b), "\n") {
		fields := strings.Fields(line)
		if len(fields) != 3 || fields[0] != "Pss:" || fields[2] != "kB" || found {
			continue
		}
		kb, err := strconv.ParseUint(fields[1], 10, 64)
		if err != nil || kb > (9007199254740991>>10) {
			return 0, false
		}
		pss, found = kb<<10, true
	}
	return pss, found
}

func parseProcIO(b []byte) (uint64, bool) {
	var read, write uint64
	var seenRead, seenWrite bool
	for _, line := range strings.Split(string(b), "\n") {
		fields := strings.Fields(line)
		if len(fields) != 2 {
			continue
		}
		n, err := strconv.ParseUint(fields[1], 10, 64)
		if err != nil || n > 9007199254740991 {
			return 0, false
		}
		switch fields[0] {
		case "read_bytes:":
			if seenRead {
				return 0, false
			}
			read, seenRead = n, true
		case "write_bytes:":
			if seenWrite {
				return 0, false
			}
			write, seenWrite = n, true
		}
	}
	if !seenRead || !seenWrite || read > 9007199254740991-write {
		return 0, false
	}
	return read + write, true
}

var procPrograms = map[string]string{
	"pi": "pi", "node": "node", "python": "python", "python3": "python3",
	"bash": "bash", "sh": "sh", "git": "git", "cargo": "cargo",
	"rustc": "rustc", "go": "go", "make": "make", "gcc": "gcc",
	"g++": "g++", "clang": "clang", "ffmpeg": "ffmpeg", "magick": "magick",
	"convert": "convert", "taskfleet": "taskfleet", "tmux": "tmux",
	"open-habitat": "open-habitat", "curl": "curl", "wget": "wget",
	"ssh": "ssh", "scp": "scp", "rsync": "rsync", "java": "java",
	"ruby": "ruby", "perl": "perl", "docker": "docker", "podman": "podman",
	"rg": "rg", "grep": "grep", "sed": "sed", "awk": "awk", "tar": "tar",
	"gzip": "gzip", "xz": "xz", "zstd": "zstd", "sleep": "sleep", "cat": "cat",
	"find": "find", "xargs": "xargs", "du": "du", "df": "df", "less": "less",
	"tail": "tail", "head": "head", "sort": "sort", "code": "code",
	"vim": "vim", "nvim": "nvim", "btop": "btop",
}

// programComm returns the kernel's short process name as bounded safe text
// for the person's own process rows: control characters and path separators
// are dropped, invalid UTF-8 is replaced, and the result is capped to 64 bytes.
// No command line, arguments or path metadata is read here.
func programComm(comm []byte) string {
	name := strings.ToValidUTF8(string(comm), "\uFFFD")
	name = strings.TrimSpace(strings.TrimRight(name, "\r\n\x00"))
	var b strings.Builder
	for _, r := range name {
		if r < 0x20 || r == 0x7f || r == '/' {
			continue
		}
		if b.Len()+len(string(r)) > 64 {
			break
		}
		b.WriteRune(r)
	}
	name = strings.TrimSpace(b.String())
	if name == "" || !utf8.ValidString(name) {
		return "unknown"
	}
	return name
}

// programLabel returns only a fixed dictionary word or "unknown": comm is
// mutable, may contain secrets and is never carried as an identity or raw text.
func programLabel(comm []byte) string {
	name := strings.TrimSpace(string(comm))
	name = strings.TrimRight(name, "\x00")
	if name == "" || len(name) > 64 || !utf8.ValidString(name) {
		return "unknown"
	}
	lower := strings.ToLower(name)
	if label, ok := procPrograms[lower]; ok {
		return label
	}
	return "unknown"
}

func readProcStartTicks(pid int) uint64 {
	if pid <= 1 || pid > procMaxPID {
		return 0
	}
	fd, err := unix.Open("/proc/"+strconv.Itoa(pid)+"/stat", unix.O_RDONLY|unix.O_CLOEXEC|unix.O_NONBLOCK, 0)
	if err != nil {
		return 0
	}
	f := os.NewFile(uintptr(fd), "stat")
	defer f.Close()
	var buf bytes.Buffer
	tmp := make([]byte, 1024)
	for buf.Len() <= 4096 {
		n, err := f.Read(tmp)
		if n > 0 {
			buf.Write(tmp[:n])
		}
		if err != nil || n == 0 {
			break
		}
	}
	st, ok := parseProcStatLine(buf.Bytes())
	if !ok || st.startTicks == 0 {
		return 0
	}
	return st.startTicks
}
