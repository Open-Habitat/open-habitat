//go:build linux

package host

import (
	"context"
	"errors"
	"net/netip"
	"os"
	"path/filepath"
	"strconv"
	"strings"
	"time"
	"unsafe"

	"github.com/open-habitat/open-habitat/internal/provision"
	"golang.org/x/sys/unix"
)

// InspectMetadata is for host check, not pre-activation planning: a predecessor
// may legitimately not have the successor's drop-ins. It never sends traffic
// to the metadata addresses or starts a unit to collect evidence.
func InspectMetadata(ctx context.Context) []Check {
	state, err := provision.InspectInstallation(ctx)
	if err != nil {
		return []Check{{"metadata.policy", "unavailable", "broker_state_unavailable"}}
	}
	ctx, cancel := context.WithTimeout(ctx, 30*time.Second)
	defer cancel()
	ctl := func(args ...string) ([]byte, error) {
		return nativeCommand(ctx, "/usr/bin/systemctl", args...)
	}
	checks := metadataChecks(state, ctl, provision.MetadataSliceInstalled, queryMetadataBPF)
	resolv, err := os.ReadFile("/etc/resolv.conf")
	if err != nil {
		return append(checks, Check{"metadata.dns", "unavailable", "resolver_configuration_unavailable"})
	}
	upstream, err := os.ReadFile("/run/systemd/resolve/resolv.conf")
	if err != nil && !errors.Is(err, os.ErrNotExist) {
		return append(checks, Check{"metadata.dns", "unavailable", "resolver_configuration_unavailable"})
	}
	return append(checks, metadataDNSCheck(string(resolv), string(upstream)))
}

type metadataUnit struct {
	id, slice, allow, group string
	shown                   []byte
}

func metadataUnits(ctl func(...string) ([]byte, error), units []string) (map[string]metadataUnit, error) {
	out := make(map[string]metadataUnit, len(units))
	for len(units) > 0 {
		n := min(128, len(units))
		b, err := ctl(append([]string{"show", "--all", "--no-pager", "--property=Id,Slice,IPAddressAllow,IPAddressDeny,DropInPaths,ControlGroup", "--"}, units[:n]...)...)
		if err != nil {
			return nil, err
		}
		units = units[n:]
		for _, block := range strings.Split(strings.TrimSpace(string(b)), "\n\n") {
			u := metadataUnit{shown: []byte(block)}
			for _, line := range strings.Split(block, "\n") {
				key, value, _ := strings.Cut(line, "=")
				switch key {
				case "Id":
					u.id = value
				case "Slice":
					u.slice = value
				case "IPAddressAllow":
					u.allow = value
				case "ControlGroup":
					u.group = value
				}
			}
			if u.id != "" {
				out[u.id] = u
			}
		}
	}
	return out, nil
}

func metadataChecks(state provision.InstallationState, ctl func(...string) ([]byte, error), installed func(uint32) bool, query func(string) (bool, error)) []Check {
	policy := Check{"metadata.policy", "pass", "metadata_policy_loaded"}
	unavailable := Check{"metadata.systemd", "unavailable", "systemd_metadata_observation_unavailable"}
	bpf := Check{"metadata.bpf", "pass", "no_active_metadata_workloads_traffic_unverified"}
	slices := map[string]uint32{}
	leaves := map[string]string{}
	names := []string{"-.slice", "user.slice"}
	removing := make(map[string]bool, len(state.Removing))
	for _, id := range state.Removing {
		removing[id] = true
	}
	for id, uid := range state.BoundUIDs {
		if removing[id] {
			continue
		}
		if !installed(uid) {
			return []Check{{"metadata.policy", "fail", "metadata_policy_not_installed"}}
		}
		uidText := strconv.FormatUint(uint64(uid), 10)
		slice, manager := "user-"+uidText+".slice", "user@"+uidText+".service"
		daemon := "open-habitat-daemon@" + state.BoundAccounts[id] + ".service"
		slices[slice] = uid
		leaves[daemon], leaves[manager] = slice, slice
		names = append(names, slice, daemon, manager)
	}
	if len(slices) == 0 {
		return []Check{{"metadata.policy", "pass", "no_bound_metadata_workloads"}}
	}
	policy.Reason = "metadata_policy_installed"
	b, err := ctl("list-units", "--all", "--type=scope", "--plain", "--no-legend", "--no-pager", "session-*.scope")
	if err != nil {
		return []Check{policy, unavailable}
	}
	var sessions []string
	for _, line := range strings.Split(strings.TrimSpace(string(b)), "\n") {
		fields := strings.Fields(line)
		if len(fields) > 0 {
			sessions = append(sessions, fields[0])
		}
	}
	units, err := metadataUnits(ctl, append(names, sessions...))
	if err != nil {
		return []Check{policy, unavailable}
	}
	for _, name := range names {
		if _, ok := units[name]; !ok {
			return []Check{policy, unavailable}
		}
	}
	for name, uid := range slices {
		if !provision.MetadataSliceShown(units[name].shown, uid) {
			return []Check{{"metadata.policy", "fail", "metadata_policy_installed_not_loaded"}}
		}
	}
	policy.Reason = "metadata_policy_loaded"
	for _, name := range sessions {
		if u, ok := units[name]; ok && slices[u.slice] != 0 {
			leaves[name] = u.slice
		}
	}
	for _, name := range names {
		if metadataOverlaps(units[name].allow) {
			return []Check{{"metadata.policy", "fail", "metadata_policy_loaded_allow_overrides_deny"}}
		}
	}
	for name, slice := range leaves {
		u := units[name]
		if metadataOverlaps(u.allow) {
			return []Check{{"metadata.policy", "fail", "metadata_policy_loaded_allow_overrides_deny"}}
		}
		if u.slice != slice {
			return []Check{{"metadata.policy", "fail", "metadata_workload_outside_user_slice"}}
		}
	}
	bpfError := func(err error) Check {
		if errors.Is(err, unix.ENOSYS) || errors.Is(err, unix.EINVAL) || errors.Is(err, unix.EOPNOTSUPP) {
			return Check{"metadata.bpf", "fail", "metadata_cgroup_bpf_unsupported"}
		}
		return Check{"metadata.bpf", "unavailable", "metadata_bpf_attachment_unverified"}
	}
	if _, err := query("/"); err != nil {
		return []Check{policy, bpfError(err)}
	}
	for name, slice := range leaves {
		group := units[name].group
		if group == "" {
			continue // stopped units have no sockets or cgroup to inspect
		}
		if !strings.HasPrefix(group, "/user.slice/"+slice+"/") {
			return []Check{{"metadata.policy", "fail", "metadata_workload_outside_user_slice"}}
		}
		ok, err := query(group)
		if err != nil {
			return []Check{policy, bpfError(err)}
		}
		if !ok {
			return []Check{policy, Check{"metadata.bpf", "fail", "metadata_bpf_attachment_missing"}}
		}
		bpf.Reason = "metadata_bpf_attached_traffic_unverified"
	}
	return []Check{policy, bpf}
}

func metadataOverlaps(value string) bool {
	for _, field := range strings.Fields(value) {
		// systemctl normally expands aliases to numeric prefixes.
		if field == "any" || field == "link-local" {
			return true
		}
		prefix, err := netip.ParsePrefix(field)
		if err != nil {
			addr, err := netip.ParseAddr(field)
			if err != nil {
				continue
			}
			prefix = netip.PrefixFrom(addr, addr.BitLen())
		}
		for _, addr := range provision.MetadataAddresses() {
			if prefix.Contains(addr) {
				return true
			}
		}
	}
	return false
}

// Linux UAPI union bpf_attr, query member. Kernels that report revision
// write it even for a count-only query, so pass storage for the full result.
type bpfQueryAttr struct {
	fd, hook, queryFlags, attachFlags         uint32
	progIDs                                   uint64
	count, _                                  uint32
	progAttachFlags, linkIDs, linkAttachFlags uint64
	revision                                  uint64
	_                                         [64]byte
}

// Query both packet hooks on the leaf itself, not unrelated inherited
// programs. Attachment still cannot prove which addresses a program rejects.
func queryMetadataBPF(group string) (bool, error) {
	if !filepath.IsAbs(group) || filepath.Clean(group) != group {
		return false, unix.ENOENT
	}
	root, err := unix.Open("/sys/fs/cgroup", unix.O_DIRECTORY|unix.O_RDONLY|unix.O_CLOEXEC, 0)
	if err != nil {
		return false, err
	}
	defer unix.Close(root)
	var st unix.Statfs_t
	if err := unix.Fstatfs(root, &st); err != nil {
		return false, err
	}
	if st.Type != unix.CGROUP2_SUPER_MAGIC {
		return false, unix.EOPNOTSUPP
	}
	name := strings.TrimPrefix(group, "/")
	if name == "" {
		name = "."
	}
	fd, err := unix.Openat2(root, name, &unix.OpenHow{
		Flags:   unix.O_DIRECTORY | unix.O_RDONLY | unix.O_CLOEXEC,
		Resolve: unix.RESOLVE_BENEATH | unix.RESOLVE_NO_SYMLINKS,
	})
	if err != nil {
		return false, err
	}
	defer unix.Close(fd)
	attached := true
	for _, hook := range []uint32{unix.BPF_CGROUP_INET_INGRESS, unix.BPF_CGROUP_INET_EGRESS} {
		// Nil prog_ids requests just the count, with no BPF side effects.
		attr := bpfQueryAttr{fd: uint32(fd), hook: hook}
		_, _, errno := unix.Syscall(unix.SYS_BPF, unix.BPF_PROG_QUERY, uintptr(unsafe.Pointer(&attr)), unsafe.Sizeof(attr))
		if errno != 0 {
			return false, errno
		}
		attached = attached && attr.count != 0
	}
	return attached, nil
}

func metadataDNSCheck(resolv, upstream string) Check {
	metadataResolver := func(addr string) bool { return addr == "169.254.169.254" || addr == "fd20:ce::254" }
	servers := func(conf string) []string {
		var nameservers []string
		for _, line := range strings.Split(conf, "\n") {
			fields := strings.Fields(line)
			if len(fields) >= 2 && fields[0] == "nameserver" {
				addr, err := netip.ParseAddr(fields[1])
				if err == nil {
					nameservers = append(nameservers, addr.WithZone("").Unmap().String())
				}
			}
		}
		return nameservers
	}
	for _, addr := range servers(resolv) {
		if metadataResolver(addr) {
			return Check{"metadata.dns", "fail", "metadata_dns_direct_upstream"}
		}
	}
	for _, addr := range servers(upstream) {
		if metadataResolver(addr) {
			local := servers(resolv)
			if len(local) != 1 || local[0] != "127.0.0.53" {
				return Check{"metadata.dns", "fail", "metadata_dns_stub_required"}
			}
			return Check{"metadata.dns", "pass", "metadata_dns_stub_configured"}
		}
	}
	return Check{"metadata.dns", "pass", "metadata_dns_upstream_not_observed"}
}
