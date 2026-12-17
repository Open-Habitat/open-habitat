//go:build linux

package provision

import (
	"context"
	"net/netip"
	"slices"
	"strings"

	"golang.org/x/sys/unix"
)

const metadataSliceFile = "open-habitat-metadata.conf"

// MetadataAddresses returns the exact AWS and Google metadata endpoints.
// A wider link-local or ULA block would also deny unrelated host services.
func MetadataAddresses() []netip.Addr {
	return []netip.Addr{
		netip.MustParseAddr("169.254.169.254"),
		netip.MustParseAddr("fd00:ec2::254"),
		netip.MustParseAddr("fd20:ce::254"),
	}
}

func metadataSliceDir(uid uint32) string { return daemonSlice(uid) + ".d" }

func metadataSliceContent() string {
	var prefixes []string
	for _, addr := range MetadataAddresses() {
		prefixes = append(prefixes, netip.PrefixFrom(addr, addr.BitLen()).String())
	}
	return "[Slice]\nIPAddressDeny=" + strings.Join(prefixes, " ") + "\n"
}

func ensureMetadataSliceAt(base string, owner, uid uint32) (bool, error) {
	if uid < 1000 || uid > 60000 {
		return false, ErrInvalid
	}
	// The slice is not a product unit: unrelated administrator settings stay.
	return ensureSliceDropInAt(base, owner, metadataSliceDir(uid), metadataSliceFile, metadataSliceContent(), false)
}

func removeMetadataSliceAt(base string, owner, uid uint32) error {
	if uid < 1000 || uid > 60000 {
		return ErrInvalid
	}
	parent, err := openUnitBase(base, owner)
	if err != nil {
		return err
	}
	defer unix.Close(parent)
	dir, err := unix.Openat(parent, metadataSliceDir(uid), unix.O_RDONLY|unix.O_DIRECTORY|unix.O_NOFOLLOW|unix.O_CLOEXEC, 0)
	if err == unix.ENOENT {
		return nil
	}
	if err != nil {
		return err
	}
	defer unix.Close(dir)
	var st unix.Stat_t
	if unix.Fstat(dir, &st) != nil || st.Uid != owner || st.Mode&0022 != 0 {
		return ErrInvalid
	}
	for _, name := range []string{metadataSliceFile, "." + metadataSliceFile + ".next"} {
		switch err := unix.Fstatat(dir, name, &st, unix.AT_SYMLINK_NOFOLLOW); err {
		case unix.ENOENT:
			continue
		case nil:
			if st.Uid != owner || st.Mode&unix.S_IFMT != unix.S_IFREG || st.Nlink != 1 || st.Mode&0022 != 0 {
				return ErrInvalid
			}
		default:
			return err
		}
		if err := unix.Unlinkat(dir, name, 0); err != nil {
			return err
		}
	}
	return unix.Fsync(dir)
}

func (e *LinuxHostExecutor) removeMetadataPolicyAt(ctx context.Context, base string, owner, uid uint32) error {
	if err := removeMetadataSliceAt(base, owner, uid); err != nil {
		return err
	}
	_, err := e.command(ctx, systemctl, "daemon-reload")
	return err
}

// MetadataSliceInstalled observes the broker-owned file without trusting a
// symlink or an administrator's separate drop-ins.
func MetadataSliceInstalled(uid uint32) bool {
	if uid < 1000 || uid > 60000 {
		return false
	}
	parent, err := openUnitBase(unitBase, 0)
	if err != nil {
		return false
	}
	defer unix.Close(parent)
	dir, err := unix.Openat(parent, metadataSliceDir(uid), unix.O_RDONLY|unix.O_DIRECTORY|unix.O_NOFOLLOW|unix.O_CLOEXEC, 0)
	if err != nil {
		return false
	}
	defer unix.Close(dir)
	var st unix.Stat_t
	return unix.Fstat(dir, &st) == nil && st.Uid == 0 && st.Mode&0022 == 0 &&
		sliceDropInExact(dir, metadataSliceFile, metadataSliceContent(), 0)
}

// MetadataSliceShown checks the manager's local access list and loaded file,
// not whether the kernel actually filters packets.
func MetadataSliceShown(output []byte, uid uint32) bool {
	var deny, paths []string
	for _, line := range strings.Split(string(output), "\n") {
		key, value, _ := strings.Cut(line, "=")
		switch key {
		case "IPAddressDeny":
			deny = strings.Fields(value)
		case "DropInPaths":
			paths = strings.Fields(value)
		}
	}
	if !slices.Contains(paths, unitBase+"/"+metadataSliceDir(uid)+"/"+metadataSliceFile) {
		return false
	}
	for _, addr := range MetadataAddresses() {
		if !slices.ContainsFunc(deny, func(entry string) bool {
			// systemd may reduce our exact prefix into a broader operator deny.
			prefix, err := netip.ParsePrefix(entry)
			return entry == addr.String() || err == nil && prefix.Contains(addr)
		}) {
			return false
		}
	}
	return true
}
