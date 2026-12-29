// Package procreader is the only Open Habitat service with a host-wide proc
// view. Its output is a fixed, bounded snapshot, not an arbitrary proc query.
package procreader

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net"
	"os"
	"os/user"
	"strconv"
	"strings"
	"time"
	"unsafe"

	"github.com/open-habitat/open-habitat/internal/udssecure"
	"golang.org/x/sys/unix"
)

const (
	Account        = "open-habitat-procreader"
	GatewayAccount = "open-habitat-gateway"
	Socket         = udssecure.ProcReaderPath
	Request        = "snapshot-v1\n"
)

// Run is a private systemd entry, not an operator command. Only the exact
// socket-activated, sandboxed service identity can serve requests.
func Run(group string) error {
	gid, err := strconv.ParseUint(group, 10, 32)
	if err != nil || gid == 0 || strconv.FormatUint(gid, 10) != group {
		return errors.New("invalid service group")
	}
	exemption, err := user.LookupGroup("open-habitat-proc")
	if err != nil || exemption.Gid != group {
		return errors.New("wrong service group")
	}
	self, err := user.Lookup(Account)
	if err != nil || self.Uid != strconv.Itoa(os.Getuid()) || self.Gid != strconv.Itoa(os.Getgid()) || os.Getuid() == 0 || os.Getgid() == 0 || os.Getuid() != os.Geteuid() || os.Getgid() != os.Getegid() || os.Getgid() == int(gid) {
		return errors.New("wrong reader account")
	}
	groups, err := os.Getgroups()
	if err != nil {
		return errors.New("cannot read supplementary groups")
	}
	exempt := false
	for _, g := range groups {
		if g == int(gid) {
			exempt = true
		} else if g != os.Getgid() {
			return errors.New("wrong supplementary groups")
		}
	}
	if !exempt {
		return errors.New("missing proc visibility group")
	}
	gateway, err := user.Lookup(GatewayAccount)
	if err != nil {
		return errors.New("missing gateway account")
	}
	uid, err := strconv.ParseUint(gateway.Uid, 10, 32)
	if err != nil || uid == 0 || uid == uint64(os.Getuid()) {
		return errors.New("wrong gateway account")
	}
	root, err := os.Open("/proc")
	if err != nil {
		return errors.New("cannot open proc")
	}
	defer root.Close()
	if reason := procIsolationProblem(int(root.Fd()), group); reason != "" {
		return errors.New(reason)
	}
	boot, err := os.ReadFile("/proc/sys/kernel/random/boot_id")
	if err != nil || !validBoot(strings.TrimSpace(string(boot))) {
		return errors.New("missing boot identity")
	}
	listener, err := inheritedListener()
	if err != nil {
		return err
	}
	defer listener.Close()
	if err := sealProcessCreation(); err != nil {
		return errors.New("cannot restrict process creation")
	}
	return serve(listener, uint32(uid), &sampler{root: root, boot: strings.TrimSpace(string(boot))}, func() bool { return procIsolationProblem(int(root.Fd()), group) == "" })
}

func validBoot(s string) bool {
	if len(s) != 36 {
		return false
	}
	for i, c := range s {
		if i == 8 || i == 13 || i == 18 || i == 23 {
			if c != '-' {
				return false
			}
			continue
		}
		if !(c >= '0' && c <= '9' || c >= 'a' && c <= 'f') {
			return false
		}
	}
	return true
}

func procIsolationProblem(root int, gid string) string {
	var fs unix.Statfs_t
	if unix.Fstatfs(root, &fs) != nil || fs.Type != unix.PROC_SUPER_MAGIC {
		return "not_procfs"
	}
	self, err := procDir(root, uint32(os.Getpid()))
	if err != nil {
		return "reader_proc_directory_missing"
	}
	defer unix.Close(self)
	status, err := readAt(self, "status", 32<<10)
	ids, ok := parseUIDs(status)
	if err != nil || !ok || ids != [4]uint32{uint32(os.Getuid()), uint32(os.Getuid()), uint32(os.Getuid()), uint32(os.Getuid())} || !secureStatus(status) {
		return "reader_proc_credentials_unverified"
	}
	var st unix.Statx_t
	if unix.Statx(root, "", unix.AT_EMPTY_PATH, unix.STATX_MNT_ID, &st) != nil || st.Mask&unix.STATX_MNT_ID == 0 {
		return "reader_proc_mount_id_unverified"
	}
	mounts, err := readAt(self, "mountinfo", 1<<20)
	if err != nil {
		return "reader_proc_mountinfo_unavailable"
	}
	if !mountHasPolicy(mounts, strconv.FormatUint(st.Mnt_id, 10), gid) {
		return "reader_proc_mount_policy_unverified"
	}
	init, err := procDir(root, 1)
	if err != nil {
		return "reader_foreign_directory_not_visible"
	}
	defer unix.Close(init)
	b, err := readAt(init, "status", 32<<10)
	uids, ok := parseUIDs(b)
	if err != nil || !ok || uids != [4]uint32{} {
		return "reader_foreign_credentials_not_visible"
	}
	return ""
}

func secureStatus(status []byte) bool {
	want := map[string]string{"NoNewPrivs:": "1", "CapInh:": "0000000000000000", "CapPrm:": "0000000000000000", "CapEff:": "0000000000000000", "CapBnd:": "0000000000000000", "CapAmb:": "0000000000000000"}
	for _, line := range bytes.Split(status, []byte{'\n'}) {
		key, value, ok := bytes.Cut(line, []byte{'\t'})
		if expected, found := want[string(key)]; ok && found {
			if string(value) != expected {
				return false
			}
			delete(want, string(key))
		}
	}
	return len(want) == 0
}

func mountHasPolicy(b []byte, mountID, gid string) bool {
	seen := false
	for _, line := range bytes.Split(b, []byte{'\n'}) {
		before, after, ok := bytes.Cut(line, []byte(" - "))
		pre, post := bytes.Fields(before), bytes.Fields(after)
		if len(pre) < 6 || string(pre[0]) != mountID {
			continue
		}
		if seen || !ok || string(pre[3]) != "/" || string(pre[4]) != "/proc" || len(post) != 3 || string(post[0]) != "proc" {
			return false
		}
		hide, group := "", ""
		for _, opt := range strings.Split(string(post[2]), ",") {
			key, value, _ := strings.Cut(opt, "=")
			switch key {
			case "hidepid":
				if hide != "" {
					return false
				}
				hide = value
			case "gid":
				if group != "" {
					return false
				}
				group = value
			}
		}
		if (hide != "2" && hide != "invisible") || group != gid {
			return false
		}
		seen = true
	}
	return seen
}

func inheritedListener() (*net.UnixListener, error) {
	if os.Getenv("LISTEN_PID") != strconv.Itoa(os.Getpid()) || os.Getenv("LISTEN_FDS") != "1" || os.Getenv("LISTEN_FDNAMES") != "census" {
		return nil, errors.New("expected dedicated inherited listener")
	}
	f := os.NewFile(3, "census")
	defer f.Close()
	l, err := net.FileListener(f)
	if err != nil {
		return nil, errors.New("invalid inherited listener")
	}
	u, ok := l.(*net.UnixListener)
	if !ok || u.Addr().Network() != "unix" || u.Addr().String() != Socket {
		l.Close()
		return nil, errors.New("wrong inherited listener")
	}
	return u, nil
}

func peerUID(c *net.UnixConn) (uint32, error) {
	raw, err := c.SyscallConn()
	if err != nil {
		return 0, err
	}
	var cred *unix.Ucred
	var peerErr error
	if err = raw.Control(func(fd uintptr) { cred, peerErr = unix.GetsockoptUcred(int(fd), unix.SOL_SOCKET, unix.SO_PEERCRED) }); err != nil {
		return 0, err
	}
	if peerErr != nil || cred == nil {
		return 0, errors.New("missing peer credential")
	}
	return cred.Uid, nil
}

// One connection at a time bounds work even if many browser tabs poll.
// A malformed or slow request cannot trigger a sweep.
func serve(l *net.UnixListener, gateway uint32, s *sampler, qualified func() bool) error {
	var body []byte
	var sampled time.Time
	for {
		conn, err := l.AcceptUnix()
		if err != nil {
			return errors.New("reader listener closed")
		}
		func() {
			defer conn.Close()
			uid, err := peerUID(conn)
			if err != nil || uid != gateway {
				return
			}
			_ = conn.SetDeadline(time.Now().Add(2 * time.Second))
			request, err := io.ReadAll(io.LimitReader(conn, int64(len(Request)+1)))
			if err != nil || string(request) != Request {
				return
			}
			if !qualified() {
				body = nil
				s.previous = nil
				return
			}
			if age := time.Since(sampled); body == nil || age < 0 || age >= Interval {
				ctx, cancel := context.WithTimeout(context.Background(), time.Second)
				snap, err := s.sweep(ctx)
				cancel()
				if err != nil || !qualified() {
					body = nil
					s.previous = nil
					return
				}
				body, err = json.Marshal(snap)
				if err != nil || len(body) > MaxReply {
					body = nil
					return
				}
				sampled = snap.SampledAt
			}
			_, _ = conn.Write(body)
		}()
	}
}

// systemd must execute us once. After init, use a thread-synchronized filter
// to close that exception and forbid forks while retaining Go runtime threads.
// SystemCallArchitectures=native in the unit already fences other ABIs.
func sealProcessCreation() error {
	const load = unix.BPF_LD | unix.BPF_W | unix.BPF_ABS
	const equal = unix.BPF_JMP | unix.BPF_JEQ | unix.BPF_K
	const ret = unix.BPF_RET | unix.BPF_K
	const deny = unix.SECCOMP_RET_ERRNO | uint32(unix.ENOSYS)
	filter := []unix.SockFilter{
		{Code: load, K: 0}, // syscall number
		{Code: equal, Jf: 1, K: unix.SYS_EXECVE}, {Code: ret, K: deny},
		{Code: equal, Jf: 1, K: unix.SYS_EXECVEAT}, {Code: ret, K: deny},
		{Code: equal, Jf: 1, K: unix.SYS_CLONE3}, {Code: ret, K: deny},
		{Code: equal, Jf: 3, K: unix.SYS_CLONE},
		{Code: load, K: 16}, // low word of clone flags on supported Linux targets
		{Code: unix.BPF_JMP | unix.BPF_JSET | unix.BPF_K, Jt: 1, K: unix.CLONE_THREAD},
		{Code: ret, K: deny},
		{Code: ret, K: unix.SECCOMP_RET_ALLOW},
	}
	prog := unix.SockFprog{Len: uint16(len(filter)), Filter: &filter[0]}
	r, _, errno := unix.Syscall(unix.SYS_SECCOMP, unix.SECCOMP_SET_MODE_FILTER, unix.SECCOMP_FILTER_FLAG_TSYNC, uintptr(unsafe.Pointer(&prog)))
	if r != 0 || errno != 0 {
		return fmt.Errorf("seccomp filter refused: %v", errno)
	}
	return nil
}
