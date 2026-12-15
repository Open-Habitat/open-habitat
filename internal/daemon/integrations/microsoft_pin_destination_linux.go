package integrations

import (
	"errors"
	"strings"

	"golang.org/x/sys/unix"
)

func microsoftPinValidDestination(key, name string) bool {
	base := microsoftPinDestination(key)
	suffix, ok := strings.CutPrefix(name, base+"-")
	return name == base || (ok && microsoftPinHex(suffix, 16))
}

// A kept directory stays where it is. Offer a fresh destination without
// adopting any existing name, and pin the exact offered name in consent.
func microsoftPinAvailableDestination(home int, key string) (string, error) {
	base := microsoftPinDestination(key)
	cloud, err := microsoftPinDir(home, "cloud", 0o022)
	if errors.Is(err, unix.ENOENT) {
		return base, nil
	}
	if err != nil {
		return "", err
	}
	defer unix.Close(cloud)
	name := base
	for range 4 {
		var st unix.Stat_t
		err := unix.Fstatat(cloud, name, &st, unix.AT_SYMLINK_NOFOLLOW)
		if errors.Is(err, unix.ENOENT) {
			return name, nil
		}
		if err != nil {
			return "", err
		}
		name = base + "-" + microsoftPinChoiceToken()
	}
	return "", errMicrosoftPinLocal
}

func (p microsoftPinConfirmation) destination(key string) string {
	if p.Destination == "" {
		return microsoftPinDestination(key) // confirmations before archive support
	}
	return p.Destination
}
