//go:build linux

package cli

import (
	"strings"
	"testing"
)

func TestAgentShowOutputRequiresExactlyOneOfferID(t *testing.T) {
	t.Setenv("OPEN_HABITAT_SHOW_TICKET", "")
	const id = "faaaaaaaaaaaaaaaaaaaaaaaaaa"
	for _, tc := range []struct{ args, want string }{
		{"--target share-output", "--item-id is required"},
		{"--target share-output --item-id ../other", "invalid --item-id"},
		{"--target share-output --item-id " + id + " --item-id " + id, "duplicate --item-id"},
		{"--target send-attachment --item-id " + id, "not allowed for other targets"},
		{"--target share-output --item-id " + id + " --person Bob", "unknown flag"},
	} {
		_, err := agentPlaceCommand(append([]string{"show", "--current"}, strings.Fields(tc.args)...))
		if err == nil || !strings.Contains(err.Error(), tc.want) {
			t.Errorf("%s: wanted %q, got %v", tc.args, tc.want, err)
		}
	}
}
