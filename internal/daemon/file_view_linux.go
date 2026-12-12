//go:build linux

package daemon

import (
	"bytes"
	"context"
	"errors"
	"io"
	"net/http"
	"net/url"
	"os"
	"sort"
	"strconv"
	"strings"
	"time"
	"unicode"
	"unicode/utf8"

	"github.com/open-habitat/open-habitat/internal/transport"
	"golang.org/x/sys/unix"
)

// FileViewPrefix serves a file or one level of a folder by its absolute or
// home path. The daemon runs as the person, so the kernel checks permissions
// under their own UID. It never writes; workspaces keep their editor routes.
const FileViewPrefix = "/api/v1/files/"

const fileViewPathLimit = 4096

// Pseudo-filesystems whose "regular" files are generated on read, may block
// or never end, or expose kernel and process state rather than the person's
// documents. Nothing here is a file anyone links to read.
var fileViewPseudo = map[int64]bool{
	unix.PROC_SUPER_MAGIC: true, unix.SYSFS_MAGIC: true, unix.DEBUGFS_MAGIC: true,
	unix.TRACEFS_MAGIC: true, unix.SECURITYFS_MAGIC: true, unix.SELINUX_MAGIC: true,
	unix.SMACK_MAGIC: true, unix.AAFS_MAGIC: true, unix.CGROUP_SUPER_MAGIC: true,
	unix.CGROUP2_SUPER_MAGIC: true, unix.BPF_FS_MAGIC: true, unix.EFIVARFS_MAGIC: true,
	unix.PSTOREFS_MAGIC: true, unix.DEVPTS_SUPER_MAGIC: true, unix.BINFMTFS_MAGIC: true,
	unix.RDTGROUP_SUPER_MAGIC: true, unix.OPENPROM_SUPER_MAGIC: true, unix.XENFS_SUPER_MAGIC: true,
	unix.NSFS_MAGIC: true, unix.PID_FS_MAGIC: true, unix.ANON_INODE_FS_MAGIC: true,
	unix.SOCKFS_MAGIC: true, unix.PIPEFS_MAGIC: true, unix.BINDERFS_SUPER_MAGIC: true,
	unix.USBDEVICE_SUPER_MAGIC: true, unix.DEVMEM_MAGIC: true, unix.SECRETMEM_MAGIC: true,
	unix.HUGETLBFS_MAGIC: true,
	0x62656570:           true, // configfs
	0x65735543:           true, // fusectl
}

// validFileViewPath accepts an absolute path or one below the home (`~/…`),
// written out: no empty, dot or dot-dot component and no trailing slash, so
// the path the reply names is the path that was opened.
func validFileViewPath(p string) bool {
	if len(p) > fileViewPathLimit || !utf8.ValidString(p) {
		return false
	}
	var rest string
	switch {
	case strings.HasPrefix(p, "~/"):
		rest = p[2:]
	case strings.HasPrefix(p, "/"):
		rest = p[1:]
	default:
		return false
	}
	for _, part := range strings.Split(rest, "/") {
		if part == "" || part == "." || part == ".." || len(part) > 255 {
			return false
		}
		for _, r := range part {
			if unicode.IsControl(r) {
				return false
			}
		}
	}
	return true
}

// fileViewOpen opens p for reading as the daemon's own (the person's) UID.
// The O_PATH lookup pins the inode without opening content, so a device or
// FIFO is never opened; only the requested kind of inode (regular file or
// directory) outside the pseudo-filesystems is reopened, where the
// kernel checks read permission on exactly that inode. Symbolic links are
// followed as any program the person runs would follow them, each step
// under the same permission checks; /proc's magic links are not.
func fileViewOpen(p string, kind uint32, limit int64) (*os.File, error) {
	how := &unix.OpenHow{Flags: unix.O_PATH | unix.O_CLOEXEC, Resolve: unix.RESOLVE_NO_MAGICLINKS}
	fd, err := unix.Openat2(unix.AT_FDCWD, p, how)
	for retry := 0; errors.Is(err, unix.EAGAIN) && retry < 8; retry++ {
		fd, err = unix.Openat2(unix.AT_FDCWD, p, how)
	}
	if err != nil {
		return nil, fileViewOpenError(err)
	}
	defer unix.Close(fd)
	s, err := stat(fd)
	if err != nil {
		return nil, err
	}
	if s.Mode&unix.S_IFMT != kind {
		return nil, fileError(415, "file_unsupported")
	}
	var fs unix.Statfs_t
	if err := unix.Fstatfs(fd, &fs); err != nil {
		return nil, err
	}
	if fileViewPseudo[int64(fs.Type)] {
		return nil, fileError(415, "file_unsupported")
	}
	if kind == unix.S_IFREG && s.Size > limit {
		return nil, fileError(413, "file_too_large")
	}
	flags := unix.O_RDONLY | unix.O_NONBLOCK | unix.O_NOCTTY | unix.O_CLOEXEC
	if kind == unix.S_IFDIR {
		flags |= unix.O_DIRECTORY
	}
	content, err := unix.Open("/proc/self/fd/"+strconv.Itoa(fd), flags, 0)
	if err != nil {
		return nil, fileViewOpenError(err)
	}
	f := os.NewFile(uintptr(content), "view")
	// The reopened descriptor must still be the inode the lookup checked.
	got, err := stat(content)
	if err != nil || !same(s, got) {
		f.Close()
		return nil, fileError(409, "file_changed")
	}
	return f, nil
}

func fileViewOpenError(err error) error {
	switch {
	case errors.Is(err, unix.EACCES), errors.Is(err, unix.EPERM):
		return fileError(403, "file_not_readable")
	case errors.Is(err, unix.ENOENT), errors.Is(err, unix.ENOTDIR):
		return fileError(404, "file_missing")
	case errors.Is(err, unix.ELOOP), errors.Is(err, unix.EXDEV):
		return fileError(404, "file_unavailable")
	case errors.Is(err, unix.ENAMETOOLONG):
		return fileError(400, "invalid_request")
	}
	return err
}

func fileViewRead(p string, limit int64) ([]byte, error) {
	f, err := fileViewOpen(p, unix.S_IFREG, limit)
	if err != nil {
		return nil, err
	}
	defer f.Close()
	raw, err := io.ReadAll(io.LimitReader(f, limit+1))
	if err != nil {
		return nil, err
	}
	if int64(len(raw)) > limit {
		return nil, fileError(413, "file_too_large")
	}
	return raw, nil
}

func fileViewList(p string) ([]string, bool, error) {
	f, err := fileViewOpen(p, unix.S_IFDIR, 0)
	if err != nil {
		return nil, false, err
	}
	defer f.Close()
	const limit = 500
	// Names only: reading a folder must not open, stat or follow its children.
	names, err := f.Readdirnames(limit + 1)
	if err != nil && err != io.EOF {
		return nil, false, fileViewOpenError(err)
	}
	truncated := len(names) > limit
	if truncated {
		names = names[:limit]
	}
	entries := make([]string, 0, len(names))
	for _, name := range names {
		if validFileViewPath("/" + name) {
			entries = append(entries, name)
		} else {
			truncated = true
		}
	}
	sort.Strings(entries)
	return entries, truncated, nil
}

// fileViewText is the viewer's text: UTF-8 without NUL, as the editor
// requires, but with any newline convention shown, since nothing is saved.
func fileViewText(raw []byte) (string, error) {
	if !utf8.Valid(raw) || bytes.IndexByte(raw, 0) >= 0 {
		return "", fileError(415, "file_unsupported")
	}
	raw = bytes.TrimPrefix(raw, []byte{0xef, 0xbb, 0xbf})
	text := strings.ReplaceAll(string(raw), "\r\n", "\n")
	return strings.ReplaceAll(text, "\r", "\n"), nil
}

// FileViewHandler is mounted only on the trusted browser-peer listener.
func FileViewHandler(cfg transport.Config, trusted func(*http.Request) bool) http.Handler {
	// Its own small pool: a read that blocks on a network or FUSE file must
	// not take the editor's slots with it.
	slots := make(chan struct{}, 2)
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Cache-Control", "no-store")
		fail := func(e error) {
			var typed *editorFileError
			if errors.As(e, &typed) {
				snapshotError(w, typed.status, typed.code)
			} else {
				snapshotError(w, 503, "file_io_failed")
			}
		}
		if !historyAuthorized(cfg, trusted, r) {
			fail(fileError(403, "cross_user_denied"))
			return
		}
		op := strings.TrimPrefix(r.URL.Path, FileViewPrefix)
		q, e := url.ParseQuery(r.URL.RawQuery)
		if r.URL.Path != FileViewPrefix+op || r.URL.EscapedPath() != r.URL.Path || op != "view" && op != "image" && op != "list" || e != nil || r.Method != http.MethodGet || len(q) != 1 || len(q["path"]) != 1 || r.ContentLength > 0 || len(r.TransferEncoding) != 0 {
			fail(fileError(400, "invalid_request"))
			return
		}
		requested := q.Get("path")
		if !validFileViewPath(requested) || cfg.Home == "" {
			fail(fileError(400, "invalid_request"))
			return
		}
		target := requested
		if strings.HasPrefix(target, "~/") {
			target = strings.TrimSuffix(cfg.Home, "/") + "/" + target[2:]
		}
		ctx, cancel := context.WithTimeout(r.Context(), 5*time.Second)
		defer cancel()
		select {
		case slots <- struct{}{}:
		case <-ctx.Done():
			fail(fileError(503, "file_busy"))
			return
		}
		limit := int64(editorTextLimit)
		if op == "image" {
			limit = editorImageLimit
		}
		// A lookup or read on a stalled network or FUSE mount cannot be
		// cancelled, so it runs on its own and keeps its slot until the
		// kernel returns; the request answers within its budget either way.
		type viewRead struct {
			raw       []byte
			entries   []string
			truncated bool
			err       error
		}
		done := make(chan viewRead, 1)
		go func() {
			defer func() { <-slots }()
			var got viewRead
			if op == "list" {
				got.entries, got.truncated, got.err = fileViewList(target)
			} else {
				got.raw, got.err = fileViewRead(target, limit)
			}
			done <- got
		}()
		var got viewRead
		select {
		case got = <-done:
		case <-ctx.Done():
			fail(fileError(503, "file_busy"))
			return
		}
		if got.err != nil {
			fail(got.err)
			return
		}
		if op == "list" {
			historyJSON(w, map[string]any{"schema_version": 1, "path": requested, "entries": got.entries, "truncated": got.truncated})
			return
		}
		raw := got.raw
		if op == "image" {
			mime, ok := rasterImageType(raw)
			if !ok {
				fail(fileError(415, "file_unsupported"))
				return
			}
			w.Header().Set("Content-Type", mime)
			w.Header().Set("X-Content-Type-Options", "nosniff")
			w.Header().Set("Content-Security-Policy", "default-src 'none'; sandbox")
			w.Header().Set("Content-Length", strconv.Itoa(len(raw)))
			_, _ = w.Write(raw)
			return
		}
		text, err := fileViewText(raw)
		if err != nil {
			fail(err)
			return
		}
		historyJSON(w, map[string]any{"schema_version": 1, "path": requested, "content": text, "size_bytes": len(raw)})
	})
}
