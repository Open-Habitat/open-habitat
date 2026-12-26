//go:build linux

package daemon

import "regexp"

// creation_key is an additive snapshot field, sent only to a browser that
// opts in with wireAdditionsHeader so older closed v1 schemas keep working.
var creationKeyPattern = regexp.MustCompile(`^[0-9a-fA-F]{8}(-[0-9a-fA-F]{4}){3}-[0-9a-fA-F]{12}$`)

func validCreationKey(key string) bool {
	return creationKeyPattern.MatchString(key)
}
