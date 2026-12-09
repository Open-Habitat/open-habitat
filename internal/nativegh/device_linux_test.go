package nativegh

import (
	"context"
	"errors"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func TestDeviceLoginWithFakeGH(t *testing.T) {
	home := t.TempDir()
	program := filepath.Join(home, "gh")
	if err := os.WriteFile(program, []byte(`#!/bin/sh
set -eu
[ "$*" = 'auth login --hostname github.com --web --git-protocol https' ]
[ -z "${GH_TOKEN+x}${GH_CONFIG_DIR+x}" ]
[ "$XDG_CONFIG_HOME" = "$HOME/.config" ]
printf '%s\n' 'ignored stdout'
printf '%s\n' '! First copy your one-time code: ABCD-1234' 'Open this URL to continue in your web browser: https://github.com/login/device' '✓ Authentication complete.' '✓ Logged in as alice' >&2
`), 0700); err != nil {
		t.Fatal(err)
	}
	t.Setenv("GH_TOKEN", "fixture-only")
	t.Setenv("GH_CONFIG_DIR", "/not-the-daemon-home")
	var code string
	if login, err := runDeviceLogin(context.Background(), home, program, func(bool) bool { return true }, func(value string) { code = value }); err != nil || code != "ABCD-1234" || login != "alice" {
		t.Fatalf("device login: code = %q, err = %v", code, err)
	}
	ctx, cancel := context.WithCancel(context.Background())
	defer cancel()
	if _, err := runDeviceLogin(ctx, home, program, func(bool) bool { return true }, func(string) { cancel() }); !errors.Is(err, context.Canceled) {
		t.Fatalf("cancelled login = %v", err)
	}
}

func TestDeviceTranscript(t *testing.T) {
	const codeLine = "! First copy your one-time code: ABCD-1234\n"
	const urlLine = deviceURLLine + DeviceVerificationURI + "\n"
	for _, tc := range []struct {
		name, text, shown string
		abort             bool
	}{
		{"recognized prompt", "\n" + codeLine + urlLine + "internal test diagnostic\n", "ABCD-1234", false},
		{"code only", codeLine, "", false},
		{"URL only", urlLine, "", true},
		{"wrong host", codeLine + deviceURLLine + "https://example.test/login/device\n", "", true},
		{"not the verification URL", codeLine + deviceURLLine + DeviceVerificationURI + "?other=value\n", "", true},
		{"repeat", codeLine + urlLine + codeLine + urlLine, "ABCD-1234", true},
		{"long line", strings.Repeat("a", 4097) + codeLine + urlLine, "", true},
	} {
		t.Run(tc.name, func(t *testing.T) {
			aborted, shown := false, ""
			transcript := deviceTranscript{
				relay:  func(code string) { shown += code },
				cancel: func() { aborted = true },
			}
			for i := 0; i < len(tc.text); i++ {
				if n, err := transcript.Write([]byte(tc.text[i : i+1])); n != 1 || err != nil {
					t.Fatalf("Write = %d, %v", n, err)
				}
			}
			if shown != tc.shown || aborted != tc.abort {
				t.Fatalf("shown %q, aborted %t; want %q, %t", shown, aborted, tc.shown, tc.abort)
			}
		})
	}
}
