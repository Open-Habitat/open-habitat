package gateway

import (
	"errors"
	"regexp"
	"strings"
)

var emailDomainPattern = regexp.MustCompile(`^[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?(?:\.[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?)*$`)

// ValidatePreferredEmailDomains is shared by host check and gateway startup.
// Internationalised domains must be supplied as ASCII DNS A-labels (Punycode);
// the gateway never rewrites an address into another equivalence class.
func ValidatePreferredEmailDomains(domains []string) error {
	seen := make(map[string]bool, len(domains))
	for _, d := range domains {
		if len(d) > 252 || !emailDomainPattern.MatchString(d) {
			return errors.New("require ASCII email domains without wildcards, @, surrounding space or trailing dots; use Punycode for internationalised domains")
		}
		d = strings.ToLower(d)
		if seen[d] {
			return errors.New("require unique email domains (ignoring case)")
		}
		seen[d] = true
	}
	return nil
}

// emailDomain takes an already normalised address, or the empty string.
func emailDomain(email string) string {
	return email[strings.LastIndexByte(email, '@')+1:]
}

type githubEmailSnapshot struct {
	primary  string
	verified map[string]bool
}

func (s githubEmailSnapshot) preferred(stored string, domains []string) (email string, ambiguous bool) {
	if s.verified[stored] && containsEmailDomain(domains, stored) {
		return stored, false
	}
	if containsEmailDomain(domains, s.primary) {
		return s.primary, false
	}
	for _, domain := range domains {
		var chosen string
		for address, verified := range s.verified {
			if !verified || emailDomain(address) != domain {
				continue
			}
			if chosen != "" {
				// An ambiguous list doesn't establish a new proof, but it
				// can disprove the old one (even if it was outside the list).
				if s.verified[stored] {
					return stored, true
				}
				return "", true
			}
			chosen = address
		}
		if chosen != "" {
			return chosen, false
		}
	}
	return s.primary, false
}

func containsEmailDomain(domains []string, email string) bool {
	domain := emailDomain(email)
	for _, d := range domains {
		if domain == d {
			return true
		}
	}
	return false
}
