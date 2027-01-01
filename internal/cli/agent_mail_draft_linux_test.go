//go:build linux

package cli

import (
	"strings"
	"testing"
)

func TestDraftCLIPrivateInput(t *testing.T) {
	key := "00000000-0000-4000-8000-000000000001"
	args := []string{"draft", "--idempotency-key", key, "--input-file", "-"}
	if body, got, err := parseMailDraft(args, strings.NewReader(`{"provider":"imap","address":"person@example.test","body":"Päivää","to":["other@example.test"]}`)); err != nil || got != key || !strings.Contains(string(body), key) {
		t.Fatal(got, err)
	}
	if _, _, err := parseMailDraft(append(args, "--dry-run"), strings.NewReader("")); err == nil || err.(*cliError).code != "dry_run_unsupported" {
		t.Fatalf("dry run: %v", err)
	}
	for _, input := range []string{
		`{"body":"secret","body":"other"}`,
		`{"body":"secret","Body":"other"}`,
		`{"body":"secret","send":true}`,
		`{"body":null}`,
		`{"key":"one"}`,
		`{"key":"one","body":"secret"}`,
		`{"body":"secret"}{}`,
	} {
		if _, _, err := parseMailDraft(args, strings.NewReader(input)); err == nil || strings.Contains(err.Error(), "secret") {
			t.Errorf("invalid input: %v", err)
		}
	}
}
