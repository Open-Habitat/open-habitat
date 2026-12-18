//go:build linux

package host

import (
	"context"
	"errors"
	"fmt"
	"os"
	"path/filepath"
	"strings"

	"golang.org/x/mod/semver"
	"golang.org/x/sys/unix"
)

type selectorUpgrade struct {
	prefix                 string
	profiles               []string
	predecessor, successor AuthenticatedRelease
	owner                  uint32
	immutable              Immutable
}

type selectorChange struct {
	path, have, want string
}

func (p *UpgradePlan) checkUpgradeSelectors(ctx context.Context, u selectorUpgrade) {
	if _, check := u.changes(ctx, true); check.Status == "fail" {
		p.Checks = append(p.Checks, check)
		p.Approvable = false
	}
}

func (u selectorUpgrade) switchLinks(ctx context.Context) error {
	changes, check := u.changes(ctx, false)
	if check.Status == "fail" {
		return selectorRefusal(check)
	}
	for _, c := range changes {
		if err := replaceUpgradeLink(c.path, c.have, c.want); err != nil {
			return err
		}
	}
	return nil
}

func selectorRefusal(check Check) error {
	return fmt.Errorf("%s: %s: %w", check.Code, check.Reason, upgradeRecovery("selector_unexpected"))
}

// changes uses the same predecessor and selector checks before and after the
// fence. Preview alone permits a successor generation that isn't staged yet.
// Resolve every change before publishing any, including on a partial resume.
func (u selectorUpgrade) changes(ctx context.Context, preview bool) ([]selectorChange, Check) {
	fail := func(profile, reason string) ([]selectorChange, Check) {
		return nil, Check{"upgrade.selector." + profile, "fail", reason}
	}
	oldGen, newGen := u.generation(u.predecessor), u.generation(u.successor)
	current, err := selectorTarget(u.prefix+"/current", u.owner)
	if err != nil || current != oldGen && (preview || current != newGen) {
		return fail("current", "selector_unexpected")
	}
	changes := []selectorChange{{u.prefix + "/current", current, newGen}}
	if !changes[0].stageMatches(u.owner) {
		return fail("current", "selector_unexpected")
	}
	oldArtifacts, err := u.predecessor.Select(u.profiles)
	if err != nil {
		return fail("current", "predecessor_inventory_invalid")
	}
	newArtifacts, err := u.successor.Select(u.profiles)
	if err != nil {
		return fail("current", "successor_inventory_invalid")
	}
	_, err = os.Lstat(newGen)
	unstaged := preview && errors.Is(err, os.ErrNotExist)
	if err != nil && !unstaged {
		return fail("current", "successor_generation_unavailable")
	}
	for _, profile := range u.profiles {
		old, next := profileArtifact(oldArtifacts, profile), profileArtifact(newArtifacts, profile)
		if old.Closure == nil {
			return fail(profile, "predecessor_inventory_invalid")
		}
		if next.Closure == nil || profile == "core" && !shipsRuntime(next) {
			return fail(profile, "successor_inventory_invalid")
		}
		if !shipsRuntime(next) {
			continue // a metadata-only successor does not publish this selector
		}
		adding := !shipsRuntime(old)
		if adding && profile != "browser" {
			return fail(profile, "runtime_addition_unsupported")
		}

		have, err := u.runtime(ctx, u.predecessor, oldArtifacts, old, profile == "browser")
		if err != nil {
			return fail(profile, "predecessor_runtime_invalid")
		}
		var want string
		if !unstaged {
			want, err = u.runtime(ctx, u.successor, newArtifacts, next, preview && profile == "browser")
			if err != nil {
				return fail(profile, "successor_runtime_invalid")
			}
		}
		path := u.prefix + "/profiles/" + profile
		if profile == "core" {
			path = u.prefix + "/core"
		}
		target, err := selectorTarget(path, u.owner)
		if err != nil || target == "" && !adding {
			return fail(profile, "selector_unexpected")
		}
		if target != have && (want == "" || target != want) {
			if !adding {
				return fail(profile, "selector_unexpected")
			}
			if !u.historicalBrowser(ctx, target) {
				return fail(profile, "historical_runtime_unverified")
			}
		}
		c := selectorChange{path, target, want}
		if !c.stageMatches(u.owner) {
			return fail(profile, "selector_unexpected")
		}
		changes = append(changes, c)
	}
	return changes, Check{}
}

func (u selectorUpgrade) generation(r AuthenticatedRelease) string {
	return u.prefix + "/generations/" + r.digest
}

func profileArtifact(artifacts []ReleaseArtifact, profile string) ReleaseArtifact {
	for _, a := range artifacts {
		if a.Profile == profile {
			return a
		}
	}
	return ReleaseArtifact{}
}

func shipsRuntime(a ReleaseArtifact) bool {
	if a.Closure != nil {
		for _, f := range a.Closure.Files {
			if strings.HasPrefix(f.Path, "runtime/") {
				return true
			}
		}
	}
	return false
}

func shipsBrowserRuntime(r AuthenticatedRelease) bool {
	return shipsRuntime(profileArtifact(r.manifest.Artifacts, "browser"))
}

func (u selectorUpgrade) runtime(ctx context.Context, r AuthenticatedRelease, artifacts []ReleaseArtifact, a ReleaseArtifact, verify bool) (string, error) {
	gen := u.generation(r)
	fd, err := openDir(gen, u.owner, false)
	if err != nil {
		return "", err
	}
	unix.Close(fd)
	dir, err := generationPayloads(gen, artifacts)
	if err != nil {
		return "", err
	}
	profile := dir + "/" + a.Profile
	if verify {
		if err = verifyPayloadTree(ctx, profile, a, r.manifest.Platform, u.owner, false); err != nil {
			return "", err
		}
	}
	// An empty directory left during a previous recovery is not a runtime.
	// Conversely ENOENT is a failure when the authenticated inventory names files.
	if !shipsRuntime(a) {
		return "", nil
	}
	path := profile + "/runtime"
	fd, err = openDir(path, u.owner, false)
	if err != nil {
		return "", err
	}
	unix.Close(fd)
	return path, nil
}

// A historical selector can name either an inline generation or a content
// store entry. Shape alone is never evidence: require a retained, older local
// generation from this installation, its pinned release and selected profile, the matching
// payload location, and the complete browser tree. Do not follow other links.
func (u selectorUpgrade) historicalBrowser(ctx context.Context, target string) bool {
	if !filepath.IsAbs(target) || filepath.Clean(target) != target || !strings.HasSuffix(target, "/browser/runtime") {
		return false
	}
	dir := strings.TrimSuffix(target, "/browser/runtime")
	parent := u.prefix + "/generations"
	var candidates []string
	stored := filepath.Dir(dir) == u.prefix+"/payloads" && digestRE.MatchString(filepath.Base(dir))
	switch {
	case stored:
		fd, err := openDir(parent, u.owner, false)
		if err != nil {
			return false
		}
		f := os.NewFile(uintptr(fd), parent)
		candidates, err = f.Readdirnames(-1)
		f.Close()
		if err != nil {
			return false
		}
	case filepath.Base(dir) == "payloads" && filepath.Dir(filepath.Dir(dir)) == parent:
		candidates = []string{filepath.Base(filepath.Dir(dir))}
	default:
		return false
	}
	for _, id := range candidates {
		if ctx.Err() != nil {
			return false
		}
		if !digestRE.MatchString(id) || id == u.predecessor.digest || id == u.successor.digest {
			continue
		}
		gen := parent + "/" + id
		// Store lookups need only read metadata of generations that name it.
		if stored {
			if link, err := os.Readlink(gen + "/payloads"); err != nil || link != dir {
				continue
			}
		}
		s, err := loadSite(gen+"/site.json", u.owner)
		if err != nil || s.Release.ManifestSHA256 != id || s.Immutable() != u.immutable {
			continue
		}
		version, previous := "v"+s.Release.Version, "v"+u.predecessor.manifest.Version
		if !semver.IsValid(version) || !semver.IsValid(previous) || semver.Compare(version, previous) >= 0 {
			continue
		}
		b, err := trustedBytesAs(gen+"/release.json", MaxReleaseManifestBytes, u.owner)
		if err != nil {
			continue
		}
		r, err := AuthenticateRelease(b, s.Release)
		if err != nil || r.Platform() != u.predecessor.Platform() {
			continue
		}
		artifacts, err := r.Select(s.Profiles)
		if err != nil {
			continue
		}
		a := profileArtifact(artifacts, "browser")
		if !shipsRuntime(a) {
			continue
		}
		if runtime, err := u.runtime(ctx, r, artifacts, a, true); err == nil && runtime == target {
			return true
		}
	}
	return false
}

// Only the missing final link is optional. Its parent and any existing link
// must remain under the same ownership as the generation publication.
func selectorTarget(path string, owner uint32) (string, error) {
	fd, err := openDir(filepath.Dir(path), owner, false)
	if err != nil {
		return "", err
	}
	defer unix.Close(fd)
	var st unix.Stat_t
	err = unix.Fstatat(fd, filepath.Base(path), &st, unix.AT_SYMLINK_NOFOLLOW)
	if errors.Is(err, os.ErrNotExist) {
		return "", nil
	}
	if err != nil {
		return "", err
	}
	if st.Mode&unix.S_IFMT != unix.S_IFLNK || st.Uid != owner {
		return "", ErrTrust
	}
	return os.Readlink(path)
}

func (c selectorChange) stageMatches(owner uint32) bool {
	staged, err := selectorTarget(c.path+".next", owner)
	return err == nil && (staged == "" || staged == c.want)
}
