//go:build linux

package daemon

import "regexp"

// The live conversation catalog carries creation_key; snapshots include it
// only with wireAdditionsHeader so older closed v1 schemas keep working.
var creationKeyPattern = regexp.MustCompile(`^[0-9a-fA-F]{8}(-[0-9a-fA-F]{4}){3}-[0-9a-fA-F]{12}$`)

func validCreationKey(key string) bool {
	return creationKeyPattern.MatchString(key)
}
