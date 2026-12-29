//go:build linux

package host

import (
	"errors"
	"sort"
	"strings"

	"golang.org/x/sys/unix"
)

// runtimeArchiveProblem is one selected runtime profile whose authenticated
// release archive cannot be used as supplied. Profile and archive names come
// from the authenticated manifest, never from site input.
type runtimeArchiveProblem struct {
	Profile    string
	Archive    string
	Reason     string
	RequiredBy []string
}

// inspectReleaseArchives checks every artifact the site selects, including
// profile dependencies from the manifest's requires field. It reads directory
// entries without extracting archives and returns the archive stat records
// that bind the observation into the plan fingerprint.
func inspectReleaseArchives(rel AuthenticatedRelease, profiles []string, dir string, owner uint32) ([]runtimeArchiveProblem, []unix.Stat_t) {
	return inspectReleaseArchivesWith(rel, profiles, dir, owner, openDir)
}

func inspectReleaseArchivesWith(rel AuthenticatedRelease, profiles []string, dir string, owner uint32, open func(string, uint32, bool) (int, error)) ([]runtimeArchiveProblem, []unix.Stat_t) {
	artifacts, err := rel.Select(profiles)
	if err != nil {
		return []runtimeArchiveProblem{{Reason: "selected_profiles_unavailable"}}, nil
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
	problems := []runtimeArchiveProblem{}
	archiveIDs := make([]unix.Stat_t, 0, len(artifacts))
	fd, dirErr := open(dir, owner, false)
	if dirErr == nil {
		defer unix.Close(fd)
	}
	for _, a := range artifacts {
		if a.Closure == nil {
			problems = append(problems, runtimeArchiveProblem{Profile: a.Profile, Archive: a.Archive, Reason: "inventory_missing", RequiredBy: dependents[a.Profile]})
			archiveIDs = append(archiveIDs, unix.Stat_t{})
			continue
		}
		if dirErr != nil {
			problems = append(problems, runtimeArchiveProblem{Profile: a.Profile, Archive: a.Archive, Reason: "archive_unavailable", RequiredBy: dependents[a.Profile]})
			archiveIDs = append(archiveIDs, unix.Stat_t{})
			continue
		}
		var st unix.Stat_t
		e := unix.Fstatat(fd, a.Archive, &st, unix.AT_SYMLINK_NOFOLLOW)
		archiveIDs = append(archiveIDs, st)
		switch {
		case errors.Is(e, unix.ENOENT):
			problems = append(problems, runtimeArchiveProblem{Profile: a.Profile, Archive: a.Archive, Reason: "archive_missing", RequiredBy: dependents[a.Profile]})
		case e != nil:
			problems = append(problems, runtimeArchiveProblem{Profile: a.Profile, Archive: a.Archive, Reason: "archive_unavailable", RequiredBy: dependents[a.Profile]})
		case st.Mode&unix.S_IFMT != unix.S_IFREG || st.Uid != owner || st.Mode&0022 != 0:
			problems = append(problems, runtimeArchiveProblem{Profile: a.Profile, Archive: a.Archive, Reason: "archive_untrusted", RequiredBy: dependents[a.Profile]})
		case st.Size != a.Size:
			problems = append(problems, runtimeArchiveProblem{Profile: a.Profile, Archive: a.Archive, Reason: "archive_size_mismatch", RequiredBy: dependents[a.Profile]})
		}
	}
	return problems, archiveIDs
}

func runtimeArchiveReason(problems []runtimeArchiveProblem) string {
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

func runtimeArchiveWarning(p runtimeArchiveProblem) Warning {
	if p.Profile == "" {
		return Warning{Code: "release_profile_unavailable",
			Message:       "The release does not contain every profile selected in site.json or its required dependency profiles.",
			FixSuggestion: "Check profiles and their dependencies in the \"Download and verify a release\" section of docs/operations.md, then run host check and host plan again."}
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
	fix := "Add " + p.Profile + " to profiles and run the \"Download and verify a release\" step in docs/operations.md again"
	if len(p.RequiredBy) != 0 {
		fix += " (it is a dependency of " + strings.Join(p.RequiredBy, ", ") + ")"
	}
	if p.Reason != "archive_missing" {
		fix = "Put the root-owned " + p.Archive + " named by the release manifest in the release directory again as described in the \"Download and verify a release\" step of docs/operations.md"
	}
	fix += "; then run host check and host plan again."
	return Warning{Code: "release_profile_" + p.Reason, Message: msg.String(), FixSuggestion: fix}
}
