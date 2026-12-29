//go:build linux

package host

import (
	"context"
	"errors"
	policy "github.com/open-habitat/open-habitat"
	"github.com/open-habitat/open-habitat/internal/provision"
	"net"
	"os"
	"path/filepath"
	"strconv"
	"strings"
)

var ErrUnitPolicy = errors.New("foreign_unit_policy: product units have foreign fragments or overrides; qualify the policy explicitly")

// Keep the refusal and the location of its evidence separate. Enforcement
// callers do not need to publish filesystem names to report a refusal.
type unitOverrideError struct {
	unit, path string
	directory  bool
	cause      error
}

func (e *unitOverrideError) Error() string { return e.cause.Error() }
func (e *unitOverrideError) Unwrap() error { return e.cause }

type effectiveUnitError struct {
	unit, expected string
	fields         map[string]string
	cause          error
}

func (e *effectiveUnitError) Error() string { return e.cause.Error() }
func (e *effectiveUnitError) Unwrap() error { return e.cause }

// The gateway binds TCP itself (only daemon sockets support activation).
// Grant only low-port binding, never root or filesystem capabilities. High-port
// services get an empty capability set regardless of the host sysctl.
func applyUnitPolicies(s Site) []policyFile {
	ps := legacyApplyUnitPolicies()
	caps := ""
	_, port, _ := net.SplitHostPort(s.Gateway.Listen)
	if n, e := strconv.ParseUint(port, 10, 16); e == nil && n > 0 && n < 1024 {
		caps = "CAP_NET_BIND_SERVICE"
	}
	ps[2].Content = strings.Replace(ps[2].Content, "NoNewPrivileges=yes", "NoNewPrivileges=yes\n# Direct TCP bind: only declared low ports need this capability.\nAmbientCapabilities="+caps+"\nCapabilityBoundingSet="+caps, 1)
	return ps
}

// Exact pre-pilot.6 bytes are recognized only for bounded roll-forward repair.
func legacyApplyUnitPolicies() []policyFile {
	return []policyFile{
		{"/etc/systemd/system/open-habitat-daemon@.service", policy.DaemonService},
		{"/etc/systemd/system/open-habitat-revoke.socket", policy.RevokeSocket},
		{"/etc/systemd/system/open-habitat-gateway.service", strings.ReplaceAll(policy.GatewayService, "/etc/open-habitat/gateway.json", "/etc/open-habitat/gateway/gateway.json")},
	}
}

// predecessorOptionalPolicies are unit policies this release added. An
// authenticated predecessor generation that predates them is still upgraded
// from: its saved policy list may lack exactly these, and nothing else.
var predecessorOptionalPolicies = map[string]bool{"/etc/systemd/system/open-habitat-guest@.socket": true, "/etc/systemd/system/open-habitat-secrets@.socket": true, "/etc/systemd/system/open-habitat-secrets@.service": true, "/etc/systemd/system/open-habitat-iron.service": true}

// retiredPolicies are unit policies an earlier release shipped and this one
// does not. A predecessor generation may list them; they are not compared to
// the host (the file may remain or be deleted, and nothing starts it), so
// removing a unit never blocks an upgrade from the release that had it.
var retiredPolicies = map[string]bool{"/etc/systemd/system/open-habitat-secrets-use@.socket": true}

const (
	unitDir       = "/etc/systemd/system"
	probeInstance = "0-host-qualification"
)

var productUnitFragments = []string{"open-habitat-proc.service", "open-habitat-storage.service", "open-habitat-binding@.service", "open-habitat-broker.service", "open-habitat-broker.socket", "open-habitat-revoke.socket", "open-habitat-gateway.service", "open-habitat-daemon@.service", "open-habitat-daemon@.socket", "open-habitat-agent@.socket", "open-habitat-guest@.socket", "open-habitat-secrets@.socket", "open-habitat-secrets@.service", "open-habitat-iron.service", censusService, censusSocket}

func unitSearchPaths(ctx context.Context) ([]string, error) {
	b, e := nativeCommand(ctx, "/usr/bin/systemd-analyze", "--system", "unit-paths")
	if e != nil {
		return nil, e
	}
	paths := strings.Split(strings.TrimSpace(string(b)), "\n")
	if len(paths) == 0 || len(paths) > 128 {
		return nil, ErrNativeApply
	}
	for _, p := range paths {
		if !absolute(p) {
			return nil, ErrNativeApply
		}
	}
	return paths, nil
}

// Product actors use fixed unit templates. Unknown overrides can add root
// hooks, ambient capabilities or foreign groups even when base bytes are right.
// Resource budgets belong on user slices, not unqualified actor overrides.
// The one drop-in accepted is the broker's own slice drop-in on a person's
// daemon instance in productDir (/etc/systemd/system), which puts that daemon
// in the person's user slice; its bytes must be exactly what the broker
// writes, so it can set nothing but that slice.
func unitOverridesSafe(paths []string, productDir string, owner uint32) error {
	for _, path := range paths {
		fd, e := openDir(path, owner, false)
		if errors.Is(e, os.ErrNotExist) {
			continue
		}
		if e != nil {
			return &unitOverrideError{path: path, directory: true, cause: e}
		}
		dir := os.NewFile(uintptr(fd), "unit-search")
		entries, e := dir.ReadDir(-1)
		dir.Close()
		if e != nil {
			return e
		}
		if len(entries) > 100000 {
			return ErrUnitPolicy
		}
		for _, entry := range entries {
			name := entry.Name()
			override := name == "service.d" || name == "socket.d" || name == "open-.service.d" || name == "open-.socket.d" || name == "open-habitat-.service.d" || name == "open-habitat-.socket.d"
			for _, base := range productUnitFragments {
				if name == base+".d" {
					override = true
				}
				if prefix, suffix, ok := strings.Cut(base, "@"); ok {
					if strings.HasPrefix(name, prefix+"@") && strings.HasSuffix(name, suffix+".d") {
						override = true
					}
					if name != base && strings.HasPrefix(name, prefix+"@") && strings.HasSuffix(name, suffix) {
						return &unitOverrideError{unit: name, path: filepath.Join(path, name), cause: ErrUnitPolicy}
					}
				}
			}
			if !override {
				continue
			}
			dropInDir := filepath.Join(path, name)
			scope := strings.TrimSuffix(name, ".d")
			child, e := openDir(dropInDir, owner, false)
			if e != nil {
				return &unitOverrideError{unit: scope, path: dropInDir, directory: true, cause: e}
			}
			f := os.NewFile(uintptr(child), "unit-overrides")
			members, e := f.ReadDir(-1)
			f.Close()
			if e != nil {
				return &unitOverrideError{unit: scope, path: dropInDir, directory: true, cause: e}
			}
			if path == productDir && productDaemonSlice(path, name, members, owner) {
				continue
			}
			var refused string
			for _, member := range members {
				if strings.HasSuffix(member.Name(), ".conf") && (refused == "" || refused == provision.DaemonSliceFile || member.Name() != provision.DaemonSliceFile && member.Name() < refused) {
					refused = member.Name()
				}
			}
			if refused != "" {
				return &unitOverrideError{unit: scope, path: filepath.Join(dropInDir, refused), cause: ErrUnitPolicy}
			}
		}
	}
	return nil
}

// productDaemonSlice reports whether dir/name is a person's daemon drop-in
// directory whose only loaded member is the broker's exact slice drop-in.
func productDaemonSlice(dir, name string, members []os.DirEntry, owner uint32) bool {
	person := strings.TrimSuffix(strings.TrimPrefix(name, "open-habitat-daemon@"), ".service.d")
	if provision.DaemonSliceDir(person) != name {
		return false
	}
	found := false
	for _, member := range members {
		if !strings.HasSuffix(member.Name(), ".conf") {
			continue
		}
		if member.Name() != provision.DaemonSliceFile {
			return false
		}
		found = true
	}
	if !found {
		return false
	}
	got, e := policyBytes("/", policyFile{Path: filepath.Join(dir, name, provision.DaemonSliceFile)}, owner)
	if e != nil || got.Mode != 0644 {
		return false
	}
	_, ok := provision.ParseDaemonSlice(person, []byte(got.Content))
	return ok
}

func nativeUnitInputs(ctx context.Context, s Site, initialized bool) error {
	if _, present, err := existingCensusPolicies(ctx); err != nil || len(present) > 0 && !initialized {
		return ErrUnitPolicy
	}
	for _, p := range applyUnitPolicies(s) {
		got, e := policyBytes("/", p, 0)
		if errors.Is(e, os.ErrNotExist) {
			continue
		}
		if e != nil {
			return e
		}
		if !initialized || !recognizedUnitPolicy(got, p) {
			return ErrUnitPolicy
		}
	}
	paths, e := unitSearchPaths(ctx)
	if e != nil {
		return e
	}
	return unitOverridesSafe(paths, unitDir, 0)
}

func verifyInstalledUnits(ctx context.Context, s Site) error {
	ps, err := nativePreparePolicies(ctx, s)
	if err != nil {
		return err
	}
	census, err := verifyCensusPolicies(ctx, s)
	if err != nil {
		return err
	}
	return verifyUnitPolicies(ctx, append(append(ps, applyUnitPolicies(s)...), census...))
}
func verifyUnitPolicies(ctx context.Context, policies []policyFile) error {
	if !policiesMatch("/", policies, 0) {
		return ErrUnitPolicy
	}
	paths, e := unitSearchPaths(ctx)
	if e != nil {
		return e
	}
	if e = unitOverridesSafe(paths, unitDir, 0); e != nil {
		return e
	}
	listed := map[string]bool{}
	for _, p := range policies {
		listed[p.Path] = true
	}
	for _, base := range productUnitFragments {
		// A predecessor generation that predates a unit has no fragment for
		// it; only such a unit may be absent from the verified list.
		if path := "/etc/systemd/system/" + base; (predecessorOptionalPolicies[path] || base == censusService || base == censusSocket) && !listed[path] {
			continue
		}
		// The probe instance is no possible account name (those start with a
		// letter), so no person's own slice drop-in can attach to it.
		name := unitProbeName(base)
		want := unitDir + "/" + base
		b, e := nativeCommand(ctx, "/usr/bin/systemctl", "show", "--property=FragmentPath,DropInPaths", name)
		if e != nil {
			return &effectiveUnitError{unit: base, expected: want, cause: e}
		}
		if !unitFragmentMatches(b, want) {
			return &effectiveUnitError{unit: base, expected: want, fields: unitFragmentFields(b), cause: ErrUnitPolicy}
		}
	}
	return nil
}

func unitProbeName(base string) string { return strings.ReplaceAll(base, "@.", "@"+probeInstance+".") }

func unitFragmentMatches(b []byte, want string) bool {
	fields := unitFragmentFields(b)
	return len(fields) == 2 && fields["FragmentPath"] == want && fields["DropInPaths"] == ""
}

func unitFragmentFields(b []byte) map[string]string {
	fields := map[string]string{}
	for _, line := range strings.Split(strings.TrimSpace(string(b)), "\n") {
		key, value, ok := strings.Cut(line, "=")
		if !ok || (key != "FragmentPath" && key != "DropInPaths") {
			return nil
		}
		if _, exists := fields[key]; exists {
			return nil
		}
		fields[key] = value
	}
	return fields
}

// A deliberate config apply may change the declared port across 1024. Both
// exact product-rendered variants are legitimate inputs; final verification
// still requires the variant for the current declaration.
func recognizedUnitPolicy(got policySnapshot, want policyFile) bool {
	if repairableUnitPolicy(got, want) {
		return true
	}
	if got.Mode != 0644 {
		return false
	}
	for _, endpoint := range []string{"0.0.0.0:443", "0.0.0.0:8443"} {
		s := Site{}
		s.Gateway.Listen = endpoint
		p := applyUnitPolicies(s)[2]
		if p.Path == want.Path && p.Content == got.Content {
			return true
		}
	}
	return false
}

func repairableUnitPolicy(got policySnapshot, want policyFile) bool {
	if got.Mode != 0644 {
		return false
	}
	if got.Content == want.Content {
		return true
	}
	for _, old := range legacyApplyUnitPolicies() {
		if old.Path == want.Path && old.Content == got.Content {
			return true
		}
	}
	return false
}

// Called only under the original operation lock and protected-input binding.
// Never rewrite a foreign unit, override, generation, or service executable.
func repairGatewayUnit(ctx context.Context, s Site) error {
	if e := nativeUnitInputs(ctx, s, true); e != nil {
		return e
	}
	if e := rollForwardGatewayPolicy("/", 0, s); e != nil {
		return e
	}
	// Also reload on a retry after policy publication but before daemon-reload.
	_, e := nativeCommand(ctx, "/usr/bin/systemctl", "daemon-reload")
	return e
}

func rollForwardGatewayPolicy(root string, owner uint32, s Site) error {
	want := applyUnitPolicies(s)[2]
	got, e := policyBytes(root, want, owner)
	if e != nil || !repairableUnitPolicy(got, want) {
		return ErrUnitPolicy
	}
	if got.Content == want.Content {
		return nil
	}
	return installPolicy(root, want, owner)
}
