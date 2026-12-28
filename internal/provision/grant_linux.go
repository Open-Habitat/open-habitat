//go:build linux

package provision

import (
	"context"
	"crypto/rand"
	"crypto/sha256"
	"crypto/subtle"
	"encoding/base64"
	"encoding/hex"
	"errors"
	"os"
	"slices"
	"sort"
	"time"

	"github.com/open-habitat/open-habitat/internal/subject"
	"golang.org/x/sys/unix"
)

// grantState is the owner's setup or recovery grant, in the broker's
// private directory and under its lock, separate from other people's grants.
// Host apply's record of what it published must never carry a grant hash.
const grantState = "sign-in-grant.json"

// GrantLifetime is how long a link works.
const GrantLifetime = 30 * time.Minute

// grantFile is the grant as stored. Hash is the SHA-256 of the secret, so a
// copy of this file opens nothing. A recovery grant names the binding it
// recovers as committed when it was minted, and so can never apply to a
// later account; a redeemed setup grant names the one it created.
type grantFile struct {
	Version   int    `json:"version"`
	Hash      string `json:"hash"`
	Kind      string `json:"kind"`
	ID        string `json:"id,omitempty"`
	Username  string `json:"username,omitempty"`
	Suggested string `json:"suggested,omitempty"`
	Created   string `json:"created"`
	Expires   string `json:"expires"`
	Redeemed  string `json:"redeemed,omitempty"`
}

func grantHash(secret []byte) string {
	sum := sha256.Sum256(secret)
	return hex.EncodeToString(sum[:])
}

// holds reports whether secret, as a request carried it, is this grant's.
func (g grantFile) holds(secret string) bool {
	b, err := base64.RawURLEncoding.Strict().DecodeString(secret)
	if err != nil || len(b) != grantSecretBytes {
		return false
	}
	return subtle.ConstantTimeCompare([]byte(grantHash(b)), []byte(g.Hash)) == 1
}

func (g grantFile) expires() time.Time {
	t, _ := time.Parse(time.RFC3339, g.Expires)
	return t
}

func validGrantFile(g grantFile) bool {
	if g.Version != 1 || len(g.Hash) != sha256.Size*2 || !validStamp(g.Created) || !validStamp(g.Expires) || g.Redeemed != "" && !validStamp(g.Redeemed) {
		return false
	}
	if b, err := hex.DecodeString(g.Hash); err != nil || hex.EncodeToString(b) != g.Hash {
		return false
	}
	named := g.ID != "" || g.Username != ""
	if named && (!subject.Local(g.ID) || !ValidAccountName(g.Username)) {
		return false
	}
	switch g.Kind {
	case GrantSetup:
		return named == (g.Redeemed != "") && (g.Suggested == "" || username(g.Suggested))
	case GrantRecovery:
		return named && g.Suggested == ""
	}
	return false
}

// readGrant returns the stored grant, nil when there is none. A file that
// is not a grant is an error, and opens nothing either.
func readGrant(fd int, owner uint32) (*grantFile, error) {
	if absent(fd, grantState) {
		return nil, nil
	}
	b, err := readAt(fd, grantState, owner)
	if err != nil {
		return nil, err
	}
	g, err := decodeGrant(b)
	if err != nil {
		return nil, err
	}
	return &g, nil
}

func decodeGrant(b []byte) (grantFile, error) {
	var g grantFile
	if decode(b, &g, "version", "hash", "kind", "id", "username", "suggested", "created", "expires", "redeemed") != nil || !validGrantFile(g) {
		return grantFile{}, ErrInvalid
	}
	return g, nil
}

// writeGrant replaces the grant. Unlike the admission file's, a staging
// file left by an interrupted write is the grant's own and decides nothing
// else, so it is cleared instead of closing the broker.
func writeGrant(fd int, g grantFile) error {
	if !validGrantFile(g) {
		return ErrInvalid
	}
	if err := unix.Unlinkat(fd, grantState+".next", 0); err != nil && err != unix.ENOENT {
		return err
	}
	return replace(fd, grantState, marshal(g))
}

// committedState is what every grant operation reads under the directory
// lock: the admission file and ledger, refused while a mutation is pending
// or a staging write was interrupted, as Handle refuses them.
func committedState(ctx context.Context, fd int, owner uint32) (allowFile, ledgerFile, head, []byte, []byte, error) {
	var h head
	for _, n := range []string{"pending.json", "pending.json.next", "bindings.json.next", "head.json.next", "allowlist.json.next"} {
		if !absent(fd, n) {
			return allowFile{}, ledgerFile{}, h, nil, nil, ErrInvalid
		}
	}
	a, l, ab, lb, err := stateAt(ctx, fd, owner)
	if err != nil {
		return a, l, h, nil, nil, err
	}
	hb, err := readAt(fd, "head.json", owner)
	if err != nil || decode(hb, &h, "version", "epoch", "generation") != nil || h.Version != 1 || h.Epoch == 0 || h.Generation == 0 || a.Epoch < h.Epoch || l.Generation != h.Generation {
		return a, l, h, nil, nil, ErrInvalid
	}
	return a, l, h, ab, lb, nil
}

// SignInGrant is a newly minted grant. Secret exists only here: the broker
// keeps its hash, and the caller prints it once.
type SignInGrant struct {
	Kind    string
	Secret  string
	Created string
	Expires string
	// Subject and Account are the binding a recovery grant recovers.
	Subject, Account string
	// Suggested is the account name a setup link proposes.
	Suggested string
	// Replaced reports that an unused, unexpired earlier grant was live.
	Replaced bool
}

// ErrGrantWrite is a mint that failed while replacing the grant file. What
// is stored is then unknown: an earlier link may have been ended, and no
// new one was handed out.
var ErrGrantWrite = errors.New("sign-in grant write failed")

// ErrGrantOwnerDrift refuses a recovery grant for an owner whose committed
// binding is outside the installation's identity pool.
var ErrGrantOwnerDrift = errors.New("the owner's binding is outside the identity pool")

// MintSignInGrant writes root's one-time grant and returns its secret. It
// is root-local and has no listener: like host apply's publication it takes
// the broker's directory lock and writes the broker's own file format. While
// person is empty for the default owner setup or recovery; otherwise it
// must name an existing local account. suggested is used only for setup.
func MintSignInGrant(ctx context.Context, suggested, person string) (SignInGrant, error) {
	if os.Geteuid() != 0 {
		return SignInGrant{}, ErrInvalid
	}
	return signInGrantAt(ctx, brokerState, 0, suggested, person, time.Now(), false)
}

// PreviewSignInGrant reports the grant MintSignInGrant would write now,
// without a secret and without writing anything.
func PreviewSignInGrant(ctx context.Context, suggested, person string) (SignInGrant, error) {
	if os.Geteuid() != 0 {
		return SignInGrant{}, ErrInvalid
	}
	return signInGrantAt(ctx, brokerState, 0, suggested, person, time.Now(), true)
}

func signInGrantAt(ctx context.Context, dir string, owner uint32, suggested, person string, now time.Time, dry bool) (SignInGrant, error) {
	fd, err := lockedDir(ctx, dir, owner)
	if err != nil {
		return SignInGrant{}, err
	}
	defer unix.Close(fd)
	defer unix.Flock(fd, unix.LOCK_UN)
	g, invitees, replaced, err := plannedGrant(ctx, fd, owner, suggested, person, now)
	if err != nil {
		return SignInGrant{}, err
	}
	out := SignInGrant{Kind: g.Kind, Created: g.Created, Expires: g.Expires, Subject: g.ID, Account: g.Username, Suggested: g.Suggested, Replaced: replaced}
	if dry {
		return out, nil
	}
	var secret [grantSecretBytes]byte
	if _, err = rand.Read(secret[:]); err != nil {
		return SignInGrant{}, err
	}
	g.Hash = grantHash(secret[:])
	if ctx.Err() != nil {
		return SignInGrant{}, ctx.Err()
	}
	if invitees == nil {
		err = writeGrant(fd, g)
	} else {
		err = writeInviteeRecoveries(fd, append(invitees, g))
	}
	if err != nil {
		return SignInGrant{}, ErrGrantWrite
	}
	out.Secret = base64.RawURLEncoding.EncodeToString(secret[:])
	return out, nil
}

// plannedGrant returns the next grant and, for an invitee, the other
// invitees' records to carry forward. The caller holds the directory lock.
func plannedGrant(ctx context.Context, fd int, owner uint32, suggested, person string, now time.Time) (grantFile, []grantFile, bool, error) {
	cb, err := readAt(fd, "broker.json", owner)
	if err != nil {
		return grantFile{}, nil, false, err
	}
	cfg, err := parseBrokerConfig(cb)
	if err != nil {
		return grantFile{}, nil, false, ErrInvalid
	}
	a, l, _, _, _, err := committedState(ctx, fd, owner)
	if err != nil {
		return grantFile{}, nil, false, err
	}
	now = now.UTC().Truncate(time.Second)
	g := grantFile{Version: 1, Kind: GrantSetup, Created: stamp(now), Expires: stamp(now.Add(GrantLifetime))}
	b := a.owner(l)
	if person != "" && (b == nil || b.Username != person) {
		return planInviteeRecovery(fd, owner, cfg, a, l, g, person, now)
	}
	if b != nil {
		if b.UID < cfg.UIDMin || b.UID > cfg.UIDMax {
			return grantFile{}, nil, false, ErrGrantOwnerDrift
		}
		g.Kind, g.ID, g.Username = GrantRecovery, b.ID, b.Username
	} else if username(suggested) && suggested != "root" {
		g.Suggested = suggested
	}
	previous, _ := readGrant(fd, owner)
	return g, nil, previous != nil && previous.Redeemed == "" && now.Before(previous.expires()), nil
}

// nameState answers whether id may have an account called name: invalid,
// taken or free, by the rules createBinding applies. It never adopts
// anything: a name the ledger, an operator's declaration or the host holds
// is taken, whoever holds it.
func (w Writer) nameState(ctx context.Context, a allowFile, l ledgerFile, id, name string) (string, error) {
	if !ValidAccountName(name) {
		return NameInvalid, nil
	}
	for _, b := range l.Bindings {
		if b.Username == name || companionName(b.Username) == name {
			return NameTaken, nil
		}
	}
	for _, x := range a.IDs {
		if x.ID != id && x.Alternate == name {
			return NameTaken, nil
		}
	}
	vacant, err := w.Executor.NameAvailable(ctx, name)
	if err != nil {
		return "", err
	}
	if !vacant {
		return NameTaken, nil
	}
	return NameFree, nil
}

// alternativeSuffixes build the names offered beside a taken one, in the
// order they are tried.
var alternativeSuffixes = []string{"-habitat", "-web", "2"}

// handleGrant serves the grant operations on the gateway socket. Every one
// needs the secret of a live grant before it answers anything about the
// host, so a caller without root's link learns nothing and creates nobody.
// A refusal leaves the grant as it was: it is used up only by the
// transaction that does its effect.
func (w Writer) handleGrant(ctx context.Context, r Request) Reply {
	if ctx == nil || !w.valid() {
		return failure(StateUnavailable)
	}
	if _, e := EncodeRequest(r); e != nil {
		return failure(Invalid)
	}
	fd, e := lockedDir(ctx, w.Dir, w.owner)
	if e != nil {
		return failure(StateUnavailable)
	}
	defer unix.Close(fd)
	defer unix.Flock(fd, unix.LOCK_UN)
	a, l, h, ab, lb, e := committedState(ctx, fd, w.owner)
	if e != nil || ctx.Err() != nil {
		return failure(StateUnavailable)
	}
	now := time.Now
	if w.Now != nil {
		now = w.Now
	}
	at := now().UTC().Truncate(time.Second)
	g, _ := readGrant(fd, w.owner)
	var recoveries []grantFile
	recoveryIndex := -1
	if g == nil || !g.holds(r.Secret) {
		g = nil
		// A damaged invitee file opens no account, but must not take away the
		// owner's separate way in or invalidate an unrelated invitation.
		recoveries, _ = readInviteeRecoveries(fd, w.owner)
		recoveryIndex = slices.IndexFunc(recoveries, func(x grantFile) bool { return x.holds(r.Secret) })
		if recoveryIndex >= 0 {
			g = &recoveries[recoveryIndex]
		}
	}
	var invites []inviteGrant
	var invite *inviteGrant
	if g == nil {
		invites, e = readInvites(fd, w.owner)
		if e != nil {
			return failure(StateUnavailable)
		}
		for i := range invites {
			candidate := grantFile{Hash: invites[i].Hash, Kind: GrantInvite, Expires: invites[i].Expires}
			if candidate.holds(r.Secret) {
				invite, g = &invites[i], &candidate
			}
		}
		if invite == nil {
			return failure(GrantInvalid)
		}
		switch invite.row(l).State {
		case "used":
			return failure(GrantUsed)
		case "revoked":
			return failure(GrantRevoked)
		}
	}
	if g.Redeemed != "" {
		return failure(GrantUsed)
	}
	if !at.Before(g.expires()) {
		return failure(GrantExpired)
	}
	if invite != nil {
		if !a.RuntimeAdmission {
			return failure(RuntimeDisabled)
		}
		if !grantBinding(l, invite.Actor) || !a.admits(invite.Actor) || a.removal(invite.Actor) != nil {
			return failure(GrantRevoked)
		}
	}
	// Only the holder of a live grant gets this far, so a caller without one
	// has made the broker write nothing, not even its watermark.
	if a.Epoch > h.Epoch {
		h.Epoch = a.Epoch
		if replace(fd, "head.json", marshal(h)) != nil {
			return failure(StateUnavailable)
		}
	}
	reply := func(grant GrantReply) Reply {
		grant.Kind, grant.Expires = g.Kind, g.Expires
		if invite != nil {
			grant.Actor, grant.Administrator = invite.Actor, invite.Administrator
		}
		out := Reply{Version: 1, Grant: &grant}
		if _, err := EncodeReply(out); err != nil {
			return failure(StateUnavailable)
		}
		return out
	}
	if g.Kind == GrantRecovery {
		// Recovery is for the binding the grant named, still committed under
		// that name and still admitted. It creates nothing and renames
		// nothing; what it adds is the gateway's passkey.
		index := slices.IndexFunc(l.Bindings, func(b binding) bool { return b.ID == g.ID })
		if index < 0 || l.Bindings[index].Username != g.Username || a.removal(g.ID) != nil ||
			!a.admits(g.ID) || recoveryIndex >= 0 && (a.OIDCAdmission || a.inviteeAdmission(g.ID) != "admitted") {
			return failure(GrantInvalid)
		}
		if uid := l.Bindings[index].UID; uid < w.UIDMin || uid > w.UIDMax {
			return failure(Drift)
		}
		switch r.Operation {
		case OpGrantDescribe:
			return reply(GrantReply{ID: g.ID, Username: g.Username})
		case OpGrantRedeem:
			if r.ID != g.ID {
				return failure(Denied)
			}
			if r.Candidate != "" || r.DefaultLimitBytes != nil {
				return failure(Invalid)
			}
			if ctx.Err() != nil {
				return failure(StateUnavailable)
			}
			if recoveryIndex >= 0 {
				recoveries[recoveryIndex].Redeemed = stamp(at)
				e = writeInviteeRecoveries(fd, recoveries)
			} else {
				used := *g
				used.Redeemed = stamp(at)
				e = writeGrant(fd, used)
			}
			if e != nil {
				return failure(StateUnavailable)
			}
			return reply(GrantReply{ID: g.ID, Username: g.Username, Redeemed: true})
		}
		return failure(Invalid)
	}
	// A setup grant is spent once the installation has an owner, also when
	// the broker stopped between committing the owner and recording the use.
	if invite == nil && a.owner(l) != nil {
		return failure(GrantUsed)
	}
	switch r.Operation {
	case OpGrantDescribe:
		return reply(GrantReply{Suggested: g.Suggested})
	case OpGrantNameCheck:
		state, err := w.nameState(ctx, a, l, "", r.Candidate)
		if err != nil {
			return failure(Drift)
		}
		check := &NameCheck{State: state, Alternatives: []string{}}
		if state == NameTaken {
			for _, suffix := range alternativeSuffixes {
				if len(check.Alternatives) == 2 || ctx.Err() != nil {
					break
				}
				other := r.Candidate + suffix
				if s, err := w.nameState(ctx, a, l, "", other); err == nil && s == NameFree {
					check.Alternatives = append(check.Alternatives, other)
				}
			}
		}
		return reply(GrantReply{Suggested: g.Suggested, Name: check})
	case OpGrantRedeem:
	default:
		return failure(Invalid)
	}
	name := r.Candidate
	if name == "" || r.DefaultLimitBytes == nil && !w.NoUserQuota {
		return failure(Invalid)
	}
	// The subject is the gateway's new id. It has no account and no removal;
	// one that does is not this grant's to bind.
	for _, b := range l.Bindings {
		if b.ID == r.ID {
			return failure(Denied)
		}
	}
	// What can refuse the account is decided before anything is written: a
	// name taken since the holder chose it, a full identity pool or missing
	// quota support changes nothing and leaves the link usable. An existing
	// user, group or home is never adopted. Only a fault between the
	// admission write below and the account's journal (the broker stopping,
	// a full disk) can still leave that entry behind, which is the stop the
	// order is chosen for.
	uid, refused := w.reserveBinding(ctx, a, l, r.ID, name, r.DefaultLimitBytes)
	if refused != nil {
		return *refused
	}
	// Admission first, then the account: a stop between the two leaves an
	// entry that admits nobody, where the other order would leave a local
	// account no source admits and no grant recovers. Entries without a
	// binding are earlier setups that did not finish.
	if invite != nil || len(a.Link) != 1 || a.Link[0].ID != r.ID {
		if a.Epoch == ^uint64(0) {
			return failure(StateUnavailable)
		}
		next := a
		if invite != nil {
			// Only a fresh subject gets runtime admission. Discard local
			// entries left by attempts that never committed a binding.
			if a.admits(r.ID) || a.removal(r.ID) != nil || a.linkAdmits(r.ID) {
				return failure(Denied)
			}
			next.Runtime = nil
			for _, x := range a.Runtime {
				if x.ID == r.ID || subject.Local(x.ID) && x.State == "admitted" && a.removal(x.ID) == nil && !grantBinding(l, x.ID) {
					if x.ID == r.ID {
						return failure(Denied)
					}
					continue
				}
				next.Runtime = append(next.Runtime, x)
			}
			if len(next.Runtime) >= MaxRuntimeAdmission {
				return failure(RuntimeFull)
			}
			for _, x := range invites {
				if x.Claim == r.ID {
					return failure(Denied)
				}
			}
			invite.Claim = r.ID
			if ctx.Err() != nil || writeInvites(fd, invites) != nil {
				return failure(StateUnavailable)
			}
			next.Runtime = append(next.Runtime, runtimeEntry{ID: r.ID, State: "admitted", LoginHint: name, Actor: invite.Actor, At: stamp(at)})
		} else {
			next.Link = []linkEntry{{ID: r.ID, At: stamp(at)}}
			for _, x := range a.Link {
				if grantBinding(l, x.ID) {
					next.Link = append(next.Link, x)
				}
			}
			sort.Slice(next.Link, func(i, j int) bool { return next.Link[i].ID < next.Link[j].ID })
		}
		keepRevoked(allowFile{Revoked: a.Revoked}, &next, nil)
		next.Epoch = a.Epoch + 1
		nb := marshal(next)
		if len(nb) > maxAllowlist || ctx.Err() != nil || !sameState(ctx, fd, w.owner, ab, lb, a.Epoch) {
			return failure(StateUnavailable)
		}
		if replace(fd, "allowlist.json", nb) != nil {
			return failure(StateUnavailable)
		}
		h.Epoch = next.Epoch
		if replace(fd, "head.json", marshal(h)) != nil {
			return failure(StateUnavailable)
		}
		if a, l, h, ab, lb, e = committedState(ctx, fd, w.owner); e != nil {
			return failure(StateUnavailable)
		}
	}
	created := w.commitBinding(ctx, fd, a, l, h, ab, lb, r.ID, name, uid, r.DefaultLimitBytes)
	if created.Route == nil {
		return created
	}
	if invite != nil {
		invite.Used = true
		_ = writeInvites(fd, invites)
		return reply(GrantReply{ID: r.ID, Username: name, Redeemed: true})
	}
	// The owner is committed. Recording the use cannot undo that, and a
	// grant left unrecorded is already spent by the owner's existence.
	used := *g
	used.ID, used.Username, used.Suggested, used.Redeemed = r.ID, name, "", at.Format(time.RFC3339)
	_ = writeGrant(fd, used)
	return reply(GrantReply{ID: r.ID, Username: name, Redeemed: true})
}
