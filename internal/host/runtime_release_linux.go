//go:build linux

package host

import (
	"errors"
	"slices"
	"sort"
	"strconv"
	"strings"

	"golang.org/x/sys/unix"
)

// Profile and archive names come from the authenticated manifest, never from
// site input.
type runtimeProfileProblem struct {
	Profile     string
	Archive     string
	Reason      string
	RequiredBy  []string
	Declaration string
}

// inspectReleaseProfiles requires the site to explicitly select every profile
// whose archive will be staged, since profile selectors are published only for
// those listed in site.json. For a complete declaration it checks the directory
// entries without extraction and returns stat records for the plan fingerprint.
func inspectReleaseProfiles(rel AuthenticatedRelease, profiles []string, dir string, owner uint32) ([]runtimeProfileProblem, []unix.Stat_t) {
	return inspectReleaseProfilesWith(rel, profiles, dir, owner, openDir)
}

func inspectReleaseProfilesWith(rel AuthenticatedRelease, profiles []string, dir string, owner uint32, open func(string, uint32, bool) (int, error)) ([]runtimeProfileProblem, []unix.Stat_t) {
	artifacts, err := rel.Select(profiles)
	if err != nil {
		return []runtimeProfileProblem{{Reason: "selected_profiles_unavailable"}}, nil
	}
	dependents := map[string][]string{}
	for _, a := range artifacts {
		for _, dep := range a.Requires {
			dependents[dep] = append(dependents[dep], a.Profile)
		}
	}
	for profile := range dependents {
		sort.Strings(dependents[profile])
	}
	problems := []runtimeProfileProblem{}
	for _, a := range artifacts {
		if !slices.Contains(profiles, a.Profile) {
			problems = append(problems, runtimeProfileProblem{Profile: a.Profile, Reason: "dependency_not_declared", RequiredBy: dependents[a.Profile]})
		}
	}
	if len(problems) != 0 {
		var names []string
		for _, a := range artifacts {
			names = append(names, strconv.Quote(a.Profile))
		}
		declaration := `"profiles": [` + strings.Join(names, ", ") + `]`
		for i := range problems {
			problems[i].Declaration = declaration
		}
		return problems, nil
	}

	archiveIDs := make([]unix.Stat_t, 0, len(artifacts))
	fd, dirErr := open(dir, owner, false)
	if dirErr == nil {
		defer unix.Close(fd)
	}
	for _, a := range artifacts {
		var st unix.Stat_t
		var reason string
		switch {
		case a.Closure == nil:
			reason = "inventory_missing"
		case dirErr != nil:
			reason = "archive_unavailable"
		default:
			e := unix.Fstatat(fd, a.Archive, &st, unix.AT_SYMLINK_NOFOLLOW)
			switch {
			case errors.Is(e, unix.ENOENT):
				reason = "archive_missing"
			case e != nil:
				reason = "archive_unavailable"
			case st.Mode&unix.S_IFMT != unix.S_IFREG || st.Uid != owner || st.Mode&0022 != 0:
				reason = "archive_untrusted"
			case st.Size != a.Size:
				reason = "archive_size_mismatch"
			}
		}
		archiveIDs = append(archiveIDs, st)
		if reason != "" {
			problems = append(problems, runtimeProfileProblem{Profile: a.Profile, Archive: a.Archive, Reason: reason, RequiredBy: dependents[a.Profile]})
		}
	}
	return problems, archiveIDs
}

func runtimeProfileReason(problems []runtimeProfileProblem) string {
	if len(problems) == 0 {
		return ""
	}
	reason := problems[0].Reason
	for _, p := range problems[1:] {
		if p.Reason != reason {
			return "runtime_profile_archives_incomplete"
		}
	}
	if reason == "selected_profiles_unavailable" {
		return "release_profile_unavailable"
	}
	return "runtime_profile_" + reason
}

func runtimeProfileWarning(p runtimeProfileProblem) Warning {
	if p.Profile == "" {
		return Warning{Code: "release_profile_unavailable",
			Message:       "The release does not contain every profile selected in site.json or its required dependency profiles.",
			FixSuggestion: "Check profiles and their dependencies in the \"Download and verify a release\" section of docs/operations.md, then run host check and host plan again."}
	}
	if p.Reason == "dependency_not_declared" {
		return Warning{Code: "release_profile_dependency_not_declared",
			Message:       "Profile " + strings.Join(p.RequiredBy, ", ") + " requires " + p.Profile + ", which is not listed in site.json.",
			FixSuggestion: "Replace the profiles entry in site.json with " + p.Declaration + "; then run host check and host plan again."}
	}
	var msg strings.Builder
	msg.WriteString("The release archive " + p.Archive + " for profile " + p.Profile)
	if len(p.RequiredBy) != 0 {
		msg.WriteString(" (required by " + strings.Join(p.RequiredBy, ", ") + ")")
	}
	switch p.Reason {
	case "archive_missing":
		msg.WriteString(" is missing from the release directory.")
	case "archive_untrusted":
		msg.WriteString(" is not a root-owned, non-writable regular file in the release directory.")
	case "archive_size_mismatch":
		msg.WriteString(" does not match the size its release manifest declares.")
	case "inventory_missing":
		msg.WriteString(" has no authenticated file inventory in the release manifest.")
	default:
		msg.WriteString(" cannot be read from the release directory.")
	}
	fix := "Download " + p.Archive + " as described in the \"Download and verify a release\" step of docs/operations.md"
	if p.Reason != "archive_missing" {
		fix = "Put the root-owned " + p.Archive + " named by the release manifest in the release directory again as described in the \"Download and verify a release\" step of docs/operations.md"
	}
	fix += "; then run host check and host plan again."
	return Warning{Code: "release_profile_" + p.Reason, Message: msg.String(), FixSuggestion: fix}
}
