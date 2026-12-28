//go:build linux

package daemon

import (
	"errors"
	"io"
	"os"
	"path/filepath"
	"sort"
	"strconv"
	"strings"

	"golang.org/x/sys/unix"
)

func procCgroupV2Path(b []byte) string {
	found := ""
	for _, line := range strings.Split(string(b), "\n") {
		if !strings.HasPrefix(line, "0::") {
			continue
		}
		if found != "" {
			return ""
		}
		path := strings.TrimSpace(strings.TrimPrefix(line, "0::"))
		if path == "" || path == "/" || len(path) > 4096 || !strings.HasPrefix(path, "/") || strings.ContainsAny(path, "\x00\r\n") {
			return ""
		}
		for _, part := range strings.Split(path, "/") {
			if part == ".." || part == "." {
				return ""
			}
		}
		found = path
	}
	return found
}

func procHidepidEnabled(mountinfo []byte) (enabled, found bool) {
	for _, line := range strings.Split(string(mountinfo), "\n") {
		fields := strings.Fields(line)
		if len(fields) < 10 || fields[4] != "/proc" {
			continue
		}
		sep := -1
		for i := 5; i < len(fields); i++ {
			if fields[i] == "-" {
				sep = i
				break
			}
		}
		if sep < 0 || sep+3 >= len(fields) || fields[sep+1] != "proc" {
			continue
		}
		found = true
		for _, opt := range strings.Split(fields[sep+3], ",") {
			if !strings.HasPrefix(opt, "hidepid=") {
				continue
			}
			switch strings.TrimPrefix(opt, "hidepid=") {
			case "1", "2", "invisible":
				enabled = true
			}
		}
	}
	return enabled, found
}

func ownUserSlicePrefix(selfCgroup []byte, uid uint32) (string, bool) {
	user := "user-" + strconv.FormatUint(uint64(uid), 10) + ".slice"
	prefix := ""
	for _, line := range strings.Split(string(selfCgroup), "\n") {
		if !strings.HasPrefix(line, "0::") {
			continue
		}
		if prefix != "" {
			return "", false
		}
		path := strings.TrimSpace(strings.TrimPrefix(line, "0::"))
		parts := strings.Split(strings.TrimPrefix(path, "/"), "/")
		for i := 0; i+1 < len(parts); i++ {
			if parts[i] == "user.slice" && parts[i+1] == user {
				prefix = "/" + strings.Join(parts[:i+2], "/")
				break
			}
		}
		if prefix == "" {
			return "", false
		}
	}
	if prefix == "" {
		return "", false
	}
	return prefix, true
}

func readCgroupSlicePIDs(dir string, maxDirs, maxPIDs, maxDepth int) (map[int]bool, bool) {
	type item struct {
		path  string
		depth int
	}
	stack := []item{{dir, 0}}
	pids := map[int]bool{}
	dirs := 0
	for len(stack) > 0 {
		it := stack[len(stack)-1]
		stack = stack[:len(stack)-1]
		dirs++
		if dirs > maxDirs || it.depth > maxDepth {
			return nil, false
		}
		entries, err := os.ReadDir(it.path)
		if err != nil {
			return nil, false
		}
		sort.Slice(entries, func(i, j int) bool { return entries[i].Name() < entries[j].Name() })
		for _, e := range entries {
			name := e.Name()
			if e.Type()&os.ModeSymlink != 0 {
				return nil, false
			}
			if e.IsDir() {
				stack = append(stack, item{filepath.Join(it.path, name), it.depth + 1})
				continue
			}
			if name != "cgroup.procs" {
				continue
			}
			fd, err := unix.Open(filepath.Join(it.path, name), unix.O_RDONLY|unix.O_NOFOLLOW|unix.O_CLOEXEC|unix.O_NONBLOCK, 0)
			if err != nil {
				return nil, false
			}
			f := os.NewFile(uintptr(fd), name)
			b, err := io.ReadAll(io.LimitReader(f, 256<<10+1))
			f.Close()
			if err != nil || len(b) > 256<<10 {
				return nil, false
			}
			for _, line := range strings.Split(string(b), "\n") {
				line = strings.TrimSpace(line)
				if line == "" {
					continue
				}
				pid, err := strconv.Atoi(line)
				if err != nil || pid <= 1 || pid > procMaxPID || strconv.Itoa(pid) != line {
					return nil, false
				}
				pids[pid] = true
				if len(pids) > maxPIDs {
					return nil, false
				}
			}
		}
	}
	return pids, true
}

func readProcStatPath(path string) (procStatLine, bool) {
	fd, err := unix.Open(path, unix.O_RDONLY|unix.O_NOFOLLOW|unix.O_CLOEXEC|unix.O_NONBLOCK, 0)
	if err != nil {
		return procStatLine{}, false
	}
	f := os.NewFile(uintptr(fd), "stat")
	b, err := io.ReadAll(io.LimitReader(f, 8<<10+1))
	f.Close()
	if err != nil || len(b) > 8<<10 {
		return procStatLine{}, false
	}
	return parseProcStatLine(b)
}

// visibilityComplete proves that an own-account sweep saw every own process.
// With hidepid enabled a same-UID non-dumpable process can be absent from
// /proc; its PID still appears in the user slice's cgroup files. A miss there
// makes the sweep incomplete rather than silently moving its memory into the
// remainder. Without hidepid every own process is visible by construction.
func visibilityComplete(root, cgroupRoot string, uid uint32, samples map[int]*procSample) bool {
	mi, err := os.ReadFile(filepath.Join(root, "self", "mountinfo"))
	if err != nil {
		return root != "/proc"
	}
	enabled, found := procHidepidEnabled(mi)
	if !found {
		return false
	}
	if !enabled {
		return true
	}
	self, err := os.ReadFile(filepath.Join(root, "self", "cgroup"))
	if err != nil {
		return false
	}
	slice, ok := ownUserSlicePrefix(self, uid)
	if !ok {
		return false
	}
	for _, s := range samples {
		if s.Cgroup == "" || (s.Cgroup != slice && !strings.HasPrefix(s.Cgroup, slice+"/")) {
			return false
		}
	}
	pids, ok := readCgroupSlicePIDs(filepath.Join(cgroupRoot, strings.TrimPrefix(slice, "/")), 4096, 8192, 16)
	if !ok {
		return false
	}
	for pid := range pids {
		if _, ok := samples[pid]; ok {
			continue
		}
		st, ok := readProcStatPath(filepath.Join(root, strconv.Itoa(pid), "stat"))
		if !ok {
			if _, err := os.Lstat(filepath.Join(root, strconv.Itoa(pid))); errors.Is(err, os.ErrNotExist) {
				continue
			}
			return false
		}
		if st.state == 'Z' || st.state == 'X' || st.state == 'x' {
			continue
		}
		return false
	}
	return true
}
