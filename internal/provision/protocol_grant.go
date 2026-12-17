package provision

import (
	"encoding/base64"
	"encoding/json"

	"github.com/open-habitat/open-habitat/internal/subject"
)

// A sign-in grant is root's one-time way in (ADR 0041): `host sign-in-link`
// writes one into the broker's state and prints its secret inside a link.
// While the installation has no owner the grant sets one up, creating the
// owner's account under the name the link's holder chose; afterwards it
// recovers the owner's existing account. The gateway only relays: it learns
// what a grant does, and uses it, by presenting the secret the browser read
// from the link, so without a live grant no request on its socket creates a
// local person.
const (
	// OpGrantDescribe says what the grant does, OpGrantNameCheck whether an
	// account name is free for it, and OpGrantRedeem uses it up.
	OpGrantDescribe  = "grant_describe"
	OpGrantNameCheck = "grant_name_check"
	OpGrantRedeem    = "grant_redeem"

	GrantSetup    = "setup"
	GrantRecovery = "recovery"

	// NameFree, NameTaken and NameInvalid answer a name check. Taken covers
	// everything on the host that holds the name, whatever it is.
	NameFree    = "free"
	NameTaken   = "taken"
	NameInvalid = "invalid"

	// GrantInvalid refuses a secret that is no grant's, or a grant whose
	// account can no longer be recovered. GrantExpired and GrantUsed answer
	// only the grant's own secret, so they tell nothing to anyone else.
	GrantInvalid Failure = "grant_invalid"
	GrantExpired Failure = "grant_expired"
	GrantUsed    Failure = "grant_used"
)

// grantSecretBytes is the secret's size before encoding; it travels as
// unpadded URL-safe base64.
const grantSecretBytes = 32

// maxNameCandidate bounds what a name check reads from the browser. A
// longer string is refused as a request, a shorter one is answered.
const maxNameCandidate = 64

// GrantReply answers every grant operation. A setup grant carries the name
// the link suggests until it is redeemed; a recovery grant, and any
// redeemed one, names the subject and account it is for.
type GrantReply struct {
	Kind      string `json:"kind"`
	Expires   string `json:"expires"`
	ID        string `json:"id,omitempty"`
	Username  string `json:"username,omitempty"`
	Suggested string `json:"suggested,omitempty"`
	// Name is grant_name_check's answer.
	Name *NameCheck `json:"name,omitempty"`
	// Redeemed is true only in the reply of the call that used the grant up.
	Redeemed bool `json:"redeemed,omitempty"`
	// Invite metadata is fixed at mint, never chosen by the holder.
	Actor         string `json:"actor,omitempty"`
	Administrator bool   `json:"administrator,omitempty"`
}

// NameCheck is one candidate's state and, when it is taken, up to two free
// names built from it.
type NameCheck struct {
	State        string   `json:"state"`
	Alternatives []string `json:"alternatives"`
}

func grantOperation(op string) bool {
	return op == OpGrantDescribe || op == OpGrantNameCheck || op == OpGrantRedeem
}

// validGrantSecret accepts exactly the canonical encoding of 32 bytes.
func validGrantSecret(s string) bool {
	b, err := base64.RawURLEncoding.Strict().DecodeString(s)
	return err == nil && len(b) == grantSecretBytes && base64.RawURLEncoding.EncodeToString(b) == s
}

func parseGrantRequest(raw map[string]json.RawMessage, r Request) (Request, error) {
	present := func(k string) bool { _, ok := raw[k]; return ok }
	for _, k := range []string{"limit_bytes", "login_hint", "actor", "fields", "slug", "teams", "live_limit", "when", "keep_account"} {
		if present(k) {
			return Request{}, ErrInvalid
		}
	}
	if r.Version != 1 || !validGrantSecret(r.Secret) {
		return Request{}, ErrInvalid
	}
	switch r.Operation {
	case OpGrantDescribe, OpGrantNameCheck:
		// Neither names a person: the grant says whom it is for.
		if r.Provider != subject.ProviderGitHub || r.ID != "0" || present("default_limit_bytes") {
			return Request{}, ErrInvalid
		}
		if check := r.Operation == OpGrantNameCheck; present("candidate") != check || check && (r.Candidate == "" || len(r.Candidate) > maxNameCandidate) {
			return Request{}, ErrInvalid
		}
	case OpGrantRedeem:
		// The subject is the gateway's new id at setup and the grant's own
		// at recovery. A setup carries the chosen account name, which is
		// already a name here: the holder was told of an invalid one by the
		// name check.
		if !personRequest(r) || !subject.Local(r.ID) {
			return Request{}, ErrInvalid
		}
		if present("candidate") && !ValidAccountName(r.Candidate) {
			return Request{}, ErrInvalid
		}
		if present("default_limit_bytes") && (r.DefaultLimitBytes == nil || !validLimit(*r.DefaultLimitBytes) || !present("candidate")) {
			return Request{}, ErrInvalid
		}
	}
	return r, nil
}

func parseGrantReply(raw map[string]json.RawMessage, r Reply) (Reply, error) {
	if r.Grant == nil || r.Route != nil || r.Users != nil || r.Quota != nil || r.Quotas != nil || r.Access != nil || r.Integrations != nil || r.LiveLimits != nil || r.Generation != 0 || r.Epoch != 0 || r.Next != "" || r.Created {
		return Reply{}, ErrInvalid
	}
	g := r.Grant
	fields, err := object(raw["grant"], "kind", "expires", "id", "username", "suggested", "name", "redeemed", "actor", "administrator")
	if err != nil || g.Kind != GrantSetup && g.Kind != GrantRecovery && g.Kind != GrantInvite || !validStamp(g.Expires) {
		return Reply{}, ErrInvalid
	}
	if _, ok := fields["redeemed"]; ok && !g.Redeemed {
		return Reply{}, ErrInvalid
	}
	if g.Kind == GrantInvite {
		if !subject.Local(g.Actor) || fields["suggested"] != nil || fields["administrator"] != nil && !g.Administrator {
			return Reply{}, ErrInvalid
		}
	} else if fields["actor"] != nil || fields["administrator"] != nil {
		return Reply{}, ErrInvalid
	}
	// Who the grant is for: always at recovery, at creation only once redeemed.
	named := g.Kind == GrantRecovery || g.Redeemed
	if named != (g.ID != "") || named != (g.Username != "") || named && (!subject.Local(g.ID) || !ValidAccountName(g.Username)) {
		return Reply{}, ErrInvalid
	}
	if _, ok := fields["suggested"]; ok && (named || !username(g.Suggested)) {
		return Reply{}, ErrInvalid
	}
	if _, ok := fields["name"]; ok {
		if g.Name == nil || named {
			return Reply{}, ErrInvalid
		}
		name, err := object(fields["name"], "state", "alternatives")
		if err != nil || g.Name.State != NameFree && g.Name.State != NameTaken && g.Name.State != NameInvalid {
			return Reply{}, ErrInvalid
		}
		alternatives, err := checkArray(name["alternatives"], "alternatives")
		if err != nil || len(alternatives) > 2 || len(alternatives) > 0 && g.Name.State != NameTaken {
			return Reply{}, ErrInvalid
		}
		seen := map[string]bool{}
		for _, a := range g.Name.Alternatives {
			if !ValidAccountName(a) || seen[a] {
				return Reply{}, ErrInvalid
			}
			seen[a] = true
		}
	}
	return r, nil
}
