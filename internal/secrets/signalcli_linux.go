//go:build linux

package secrets

import (
	"crypto/sha256"
	"encoding/hex"
	"io"
	"os"
	"path/filepath"
	"runtime"
	"strings"

	"golang.org/x/sys/unix"
)

// The pinned signal-cli (operator-pins/signal-cli/pin.json; a test keeps the two
// equal). Open Habitat does not ship it: the operator installs the verified
// upstream binary at signalCLIPath, and creating signalCLIDir is what offers
// Signal on the installation. A release that raises the pin needs the new
// file installed beside the old one before Signal works again.
const (
	signalCLIVersion = "0.14.11"
	signalCLIDir     = "/usr/local/lib/open-habitat/signal-cli"
	signalCLIName    = "signal-cli-" + signalCLIVersion
	signalCLISHA256  = "0094acf1621948c083079c88bc58c418483c345f3dec6b29cb956c7cb76d8759"
	signalCLISize    = 426837944
	signalCLIArch    = "amd64"
)

// signalInstall names where a verified signal-cli must be. Production uses
// installedSignalCLI; tests point it at a private tree they own.
type signalInstall struct {
	// Trusted is the topmost directory whose chain is checked; "/" in
	// production, so every ancestor must be root's and not writable by
	// anyone else.
	Trusted string
	Dir     string
	Name    string
	SHA256  string
	Size    int64
	Owner   int
}

var installedSignalCLI = signalInstall{Trusted: "/", Dir: signalCLIDir, Name: signalCLIName, SHA256: signalCLISHA256, Size: signalCLISize, Owner: 0}

// offered reports whether the operator created the install directory. An
// installation that never did has no Signal at all; one that did but has no
// verified pinned binary reports runtime_unavailable.
func (i signalInstall) offered() bool {
	var st unix.Stat_t
	return unix.Lstat(i.Dir, &st) != unix.ENOENT
}

// verify returns the binary's path once every directory from Trusted down
// and the file itself belong to Owner, are writable by no one else, and the
// file has the pinned size and SHA-256. The check reads the whole file on
// every call; that costs well under a second and is done only when a child
// starts. Only Owner (root) could swap the file after the check.
func (i signalInstall) verify() (string, error) {
	if runtime.GOARCH != signalCLIArch && i.Trusted == "/" {
		return "", ErrRefused
	}
	dir := filepath.Clean(i.Dir)
	trusted := filepath.Clean(i.Trusted)
	if !filepath.IsAbs(dir) || !filepath.IsAbs(trusted) || i.Name == "" || strings.ContainsRune(i.Name, '/') {
		return "", ErrRefused
	}
	rel, err := filepath.Rel(trusted, dir)
	if err != nil || rel == ".." || strings.HasPrefix(rel, "../") {
		return "", ErrRefused
	}
	for p := dir; ; p = filepath.Dir(p) {
		var st unix.Stat_t
		if unix.Lstat(p, &st) != nil || st.Mode&unix.S_IFMT != unix.S_IFDIR || int(st.Uid) != i.Owner || st.Mode&0o022 != 0 {
			return "", ErrRefused
		}
		if p == trusted || p == "/" {
			break
		}
	}
	path := filepath.Join(dir, i.Name)
	f, err := os.OpenFile(path, os.O_RDONLY|unix.O_NOFOLLOW|unix.O_CLOEXEC, 0)
	if err != nil {
		return "", ErrRefused
	}
	defer f.Close()
	var st unix.Stat_t
	if unix.Fstat(int(f.Fd()), &st) != nil || st.Mode&unix.S_IFMT != unix.S_IFREG || int(st.Uid) != i.Owner ||
		st.Mode&0o022 != 0 || st.Mode&0o111 == 0 || st.Size != i.Size {
		return "", ErrRefused
	}
	h := sha256.New()
	if n, err := io.Copy(h, io.LimitReader(f, i.Size+1)); err != nil || n != i.Size {
		return "", ErrRefused
	}
	if hex.EncodeToString(h.Sum(nil)) != i.SHA256 {
		return "", ErrRefused
	}
	return path, nil
}

// signalAdapterArgs are the companion's own executable's arguments for the
// Signal adapter child; nothing on a listener can change them.
var signalAdapterArgs = []string{"secrets", "signal-adapter"}

// discoverMessaging decides which apps this companion offers. Signal is
// offered once the operator created its install directory; a binary that
// does not verify leaves it offered but unusable, so Settings says an
// operator is needed instead of hiding the app or breaking sign-in.
var discoverMessaging = func() (map[MessagingApp]MessagingRuntime, []MessagingApp) {
	runtimes := map[MessagingApp]MessagingRuntime{}
	var unusable []MessagingApp
	if installedSignalCLI.offered() {
		self, err := os.Executable()
		if _, verr := installedSignalCLI.verify(); err != nil || verr != nil {
			unusable = append(unusable, Signal)
		} else {
			runtimes[Signal] = MessagingRuntime{Path: self, Args: signalAdapterArgs}
		}
	}
	return runtimes, unusable
}
