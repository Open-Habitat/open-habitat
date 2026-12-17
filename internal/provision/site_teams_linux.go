//go:build linux

package provision

import (
	"errors"
	"slices"
	"strings"
)

// ErrDeclaredTeamsConflict means the combined policy exceeds the team limit
// or a declaration's key is already pinned to a different runtime team.
var ErrDeclaredTeamsConflict = errors.New("declared teams conflict with the runtime team list or combined team limit")

// DeclaredTeamsConflict is the read-only compatibility check for host planning.
func DeclaredTeamsConflict(s InstallationState, teams []DeclaredTeam) error {
	return publishTeams(allowFile{Teams: s.teams}, &allowFile{}, teams)
}

func compareDeclaredTeams(a, b DeclaredTeam) int {
	return strings.Compare(a.OrgID+"/"+a.Slug, b.OrgID+"/"+b.Slug)
}

func declaredTeams(a allowFile) []DeclaredTeam {
	var out []DeclaredTeam
	for _, t := range a.Teams {
		if t.OperatorOwned {
			out = append(out, DeclaredTeam{Provider: "github", OrgID: t.OrgID, Org: t.Org, TeamID: t.TeamID, Slug: t.Slug})
		}
	}
	slices.SortFunc(out, compareDeclaredTeams)
	return out
}

func pruneTeamMembers(members []teamMember, removed func(string) bool) []teamMember {
	var kept []teamMember
	for _, m := range members {
		ids := slices.DeleteFunc(slices.Clone(m.Teams), removed)
		m.UnconfirmedTeams = slices.DeleteFunc(slices.Clone(m.UnconfirmedTeams), removed)
		if len(ids) == 0 && len(m.UnconfirmedTeams) != 0 {
			m.Teams, m.UnconfirmedTeams = m.UnconfirmedTeams, nil
			m.State = "unconfirmed"
		} else if len(ids) != 0 || len(m.Teams) == 0 {
			m.Teams = ids
		} else {
			continue
		}
		kept = append(kept, m)
	}
	return kept
}

// publishTeams replaces the operator declarations but keeps the broker's
// observations for unchanged stable team identities. A matching runtime team
// becomes operator-owned, without a second source that would survive removal
// from site.json. A conflicting runtime pin is never silently replaced.
func publishTeams(current allowFile, next *allowFile, declarations []DeclaredTeam) error {
	decl := slices.Clone(declarations)
	slices.SortFunc(decl, compareDeclaredTeams)
	for _, t := range decl {
		source := teamSource{OrgID: t.OrgID, Org: t.Org, Slug: t.Slug, TeamID: t.TeamID, OperatorOwned: true}
		if old := current.team(t.TeamID); old != nil && old.OrgID == t.OrgID {
			source.UnavailableAt = old.UnavailableAt
		}
		next.Teams = append(next.Teams, source)
	}
	for _, runtime := range current.Teams {
		if runtime.OperatorOwned {
			continue
		}
		promote := false
		for _, t := range decl {
			sameKey := t.OrgID == runtime.OrgID && t.Slug == runtime.Slug
			sameID := t.TeamID == runtime.TeamID
			if (sameKey && runtime.TeamID == "") || (sameID && t.OrgID == runtime.OrgID) {
				promote = true
			} else if sameKey || sameID {
				return ErrDeclaredTeamsConflict
			}
		}
		if !promote {
			next.Teams = append(next.Teams, runtime)
		}
	}
	if len(next.Teams) > MaxTeams {
		return ErrDeclaredTeamsConflict
	}
	next.Members = pruneTeamMembers(current.Members, func(id string) bool {
		old := current.team(id)
		if old == nil || !old.OperatorOwned {
			return false
		}
		new := next.team(id)
		return new == nil || new.OrgID != old.OrgID
	})
	return nil
}
