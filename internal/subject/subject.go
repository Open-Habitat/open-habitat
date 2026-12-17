// Package subject is the one definition of who a person is on the wire and
// in stored state (ADR 0041). Every component that reads a subject checks it
// here, so no two of them can disagree about which strings name a person.
//
// A subject has two written forms. The bare form is what the broker, the
// gateway's sessions and administration state, the daemon's configuration
// and root's site.json carry: a GitHub person is the canonical decimal of
// their numeric id, as it always was, and a local person is "local:<id>".
// The qualified form is what conversation membership and the browser
// contract carry, where every subject names its source: "github:<decimal>"
// or the same "local:<id>". A local subject is therefore written the same
// way everywhere, and existing GitHub state needs no rewrite. An OIDC
// subject is likewise written the same way everywhere: "oidc:<sha256 hex>".
//
// The package only recognizes forms. It holds no authority: whether a
// subject has an account, is admitted or may do something is the broker's
// and each caller's decision.
package subject

import (
	"crypto/sha256"
	"encoding/base32"
	"encoding/hex"
	"strconv"
)

// Providers a subject can come from. They are also the broker wire's and the
// daemon configuration's provider names.
const (
	ProviderGitHub = "github"
	ProviderLocal  = "local"
	ProviderOIDC   = "oidc"
)

const (
	githubPrefix = "github:"
	localPrefix  = "local:"
	oidcPrefix   = "oidc:"
	// localIDLen is 128 random bits as unpadded lowercase base32.
	localIDLen = 26
)

// MaxLen bounds every valid subject in either form.
const MaxLen = len(oidcPrefix) + sha256.Size*2

// GitHub reports whether s is a GitHub subject in the bare form: the
// canonical decimal of a nonzero 64-bit id.
func GitHub(s string) bool {
	n, err := strconv.ParseUint(s, 10, 64)
	return err == nil && n > 0 && strconv.FormatUint(n, 10) == s
}

// Local reports whether s is a local subject: "local:" and 26 characters of
// lowercase base32. The id is random and carries nothing about the person.
func Local(s string) bool {
	if len(s) != len(localPrefix)+localIDLen || s[:len(localPrefix)] != localPrefix {
		return false
	}
	for _, c := range []byte(s[len(localPrefix):]) {
		if !(c >= 'a' && c <= 'z' || c >= '2' && c <= '7') {
			return false
		}
	}
	return true
}

// OIDC reports whether s is an OIDC subject in either written form.
func OIDC(s string) bool {
	if len(s) != MaxLen || s[:len(oidcPrefix)] != oidcPrefix {
		return false
	}
	for _, c := range []byte(s[len(oidcPrefix):]) {
		if !(c >= '0' && c <= '9' || c >= 'a' && c <= 'f') {
			return false
		}
	}
	return true
}

// NewOIDC names a verified issuer/subject pair. Length framing keeps the
// inputs unambiguous without normalizing either identifier.
func NewOIDC(issuer, sub string) string {
	if issuer == "" || sub == "" {
		return ""
	}
	h := sha256.Sum256([]byte(strconv.Itoa(len(issuer)) + ":" + issuer + sub))
	return oidcPrefix + hex.EncodeToString(h[:])
}

// Valid reports whether s is a subject in the bare form.
func Valid(s string) bool { return GitHub(s) || Local(s) || OIDC(s) }

// Provider names the source of a bare subject, or is empty for a string
// that is not one.
func Provider(s string) string {
	switch {
	case GitHub(s):
		return ProviderGitHub
	case Local(s):
		return ProviderLocal
	case OIDC(s):
		return ProviderOIDC
	}
	return ""
}

// Qualified is the qualified form of a bare subject, or empty for a string
// that is not one.
func Qualified(s string) string {
	switch {
	case GitHub(s):
		return githubPrefix + s
	case Local(s), OIDC(s):
		return s
	}
	return ""
}

// Bare is the bare form of a qualified subject; ok is false for a string
// that is not one.
func Bare(q string) (s string, ok bool) {
	if Local(q) || OIDC(q) {
		return q, true
	}
	if len(q) > len(githubPrefix) && q[:len(githubPrefix)] == githubPrefix && GitHub(q[len(githubPrefix):]) {
		return q[len(githubPrefix):], true
	}
	return "", false
}

// ValidQualified reports whether q is a subject in the qualified form.
func ValidQualified(q string) bool {
	_, ok := Bare(q)
	return ok
}

// localEncoding writes a local id: lowercase base32 without padding.
var localEncoding = base32.NewEncoding("abcdefghijklmnopqrstuvwxyz234567").WithPadding(base32.NoPadding)

// LocalHandleLen is the size of the random value a local subject is made
// from. The same bytes are the person's WebAuthn user handle, so a passkey
// names its person without anything personal in it.
const LocalHandleLen = 16

// NewLocal is the local subject of handle, which must be LocalHandleLen
// random bytes; any other length has no subject.
func NewLocal(handle []byte) string {
	if len(handle) != LocalHandleLen {
		return ""
	}
	return localPrefix + localEncoding.EncodeToString(handle)
}

// LocalHandle is the handle a local subject was made from. A string that
// has a local subject's form but is no handle's encoding (its last
// character carries bits a handle does not have) names nobody NewLocal
// made, and has none.
func LocalHandle(s string) ([]byte, bool) {
	if !Local(s) {
		return nil, false
	}
	handle, err := localEncoding.DecodeString(s[len(localPrefix):])
	if err != nil || len(handle) != LocalHandleLen || NewLocal(handle) != s {
		return nil, false
	}
	return handle, true
}
