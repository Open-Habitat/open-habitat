package nativegh

import (
	"context"
	"os"
	"path/filepath"
	"testing"
	"time"
)

const aliceConfig = `github.com:
    user: alice
    git_protocol: https
    oauth_token: fixture-only
    users:
        alice:
            oauth_token: fixture-only
`

func TestCodeHostObserveRefusesAmbiguousOrUnverifiedState(t *testing.T) {
	for _, tc := range []struct {
		name, config, api string
		wantID            uint64
		wantError         bool
	}{
		{"absent", "", "unexpected", 0, false},
		{"sole account", aliceConfig, `{"id":42,"login":"alice"}`, 42, false},
		{"changed remote login", aliceConfig, `{"id":42,"login":"bob"}`, 0, true},
		{"missing numeric ID", aliceConfig, `{"id":0,"login":"alice"}`, 0, true},
		{"ambiguous", aliceConfig + "        bob: {}\n", `{"id":42,"login":"alice"}`, 0, true},
		{"legacy unqualified", "github.com:\n    user: alice\n    oauth_token: fixture-only\n", `{"id":42,"login":"alice"}`, 0, true},
		{"duplicate", aliceConfig + aliceConfig, `{"id":42,"login":"alice"}`, 0, true},
	} {
		t.Run(tc.name, func(t *testing.T) {
			c := fakeCodeHost(t, `printf '%s\n' '`+tc.api+`'`)
			if tc.config != "" {
				path := writeHosts(t, c, tc.config)
				if err := os.WriteFile(filepath.Join(filepath.Dir(path), "config.yml"), []byte("version: \"1\"\nhttp_unix_socket:\n"), 0600); err != nil {
					t.Fatal(err)
				}
			}
			account, err := c.Observe(context.Background())
			if (err != nil) != tc.wantError || account.ID != tc.wantID {
				t.Fatalf("id %d, err %v; want %d, error %t", account.ID, err, tc.wantID, tc.wantError)
			}
		})
	}
}

func TestCodeHostDisconnectRequiresTheObservedGeneration(t *testing.T) {
	c := fakeCodeHost(t, `case "$*" in
'api --hostname github.com /user --jq {id: .id, login: .login}') printf '%s\n' '{"id":42,"login":"alice"}' ;;
'auth logout --hostname github.com --user alice') rm "$HOME/.config/gh/hosts.yml" ;;
*) exit 1 ;;
esac`)
	path := writeHosts(t, c, aliceConfig)
	if err := os.WriteFile(filepath.Join(filepath.Dir(path), "config.yml"), []byte("version: 1\n"), 0600); err != nil {
		t.Fatal(err)
	}
	ctx := context.Background()
	before, err := c.Observe(ctx)
	if err != nil || before.ID != 42 {
		t.Fatalf("initial observation = %+v, %v", before, err)
	}
	writeHosts(t, c, aliceConfig+"# replaced outside Habitat\n")
	if err := c.Disconnect(ctx, before.Generation); err == nil {
		t.Fatal("disconnected after the native files changed")
	}
	current, err := c.Observe(ctx)
	if err != nil || current.ID != 42 {
		t.Fatalf("replacement observation = %+v, %v", current, err)
	}
	if err := c.Disconnect(ctx, current.Generation); err != nil {
		t.Fatal(err)
	}
	if after, err := c.Observe(ctx); err != nil || after.ID != 0 {
		t.Fatalf("post-logout observation = %+v, %v", after, err)
	}
}

func TestCodeHostDoesNotMigrateRestoredAccounts(t *testing.T) {
	for _, tc := range []struct{ name, hosts string }{
		{"github", aliceConfig},
		{"enterprise", "git.example.test:\n    user: person\n    oauth_token: fixture-only\n"},
	} {
		t.Run(tc.name, func(t *testing.T) {
			c := fakeCodeHost(t, `touch "$HOME/cli-invoked"; exit 1`)
			writeHosts(t, c, tc.hosts) // no config.yml version, a native CLI would migrate
			if tc.name == "github" {
				if _, err := c.Observe(context.Background()); err == nil {
					t.Error("observed an account that would need migration")
				}
			}
			if _, err := c.ConnectDevice(context.Background(), func(string) {}); err == nil {
				t.Error("started consent over an account that would need migration")
			}
			if _, err := os.Stat(filepath.Join(c.home, "cli-invoked")); !os.IsNotExist(err) {
				t.Fatalf("migration-prone subprocess was callable: stat error %v", err)
			}
		})
	}
}

func TestCodeHostRejectsPrivateConfigLookalikes(t *testing.T) {
	for _, name := range []string{"symlink", "hardlink", "wide file", "wide parent", "socket override"} {
		t.Run(name, func(t *testing.T) {
			c := fakeCodeHost(t, `exit 1`)
			path := writeHosts(t, c, aliceConfig)
			var err error
			switch name {
			case "symlink":
				if err := os.Rename(path, path+".old"); err != nil {
					t.Fatal(err)
				}
				err = os.Symlink(path+".old", path)
			case "hardlink":
				err = os.Link(path, path+".alias")
			case "wide file":
				err = os.Chmod(path, 0644)
			case "wide parent":
				err = os.Chmod(filepath.Dir(path), 0755)
			case "socket override":
				err = os.WriteFile(filepath.Join(filepath.Dir(path), "config.yml"), []byte("http_unix_socket: /tmp/synthetic.sock\n"), 0600)
			}
			if err != nil {
				t.Fatal(err)
			}
			if _, ok := readNativeConfig(c.home); ok {
				t.Fatal("accepted unsafe native config")
			}
		})
	}
}

func TestCodeHostDetectsChangeDuringDevicePromptAndDoesNotRollback(t *testing.T) {
	for _, changed := range []bool{false, true} {
		t.Run(map[bool]string{true: "terminal change", false: "successful login"}[changed], func(t *testing.T) {
			c := fakeCodeHost(t, `
if [ "$1" = api ]; then
    printf '%s\n' '{"id":42,"login":"alice"}'
    exit 0
fi
[ "$*" = 'auth login --hostname github.com --web --git-protocol https' ]
printf '%s\n' '! First copy your one-time code: ABCD-1234' 'Open this URL to continue in your web browser: https://github.com/login/device' >&2
while [ ! -e "$HOME/continue" ]; do sleep 0.01; done
# When this fixture represents interference, the process must be stopped
# by the reader. Never overwrite the terminal's file from the fixture.
if [ -e "$HOME/terminal-change" ]; then
    printf '%s\n' '✓ Authentication complete.' >&2
    exec sleep 10
fi
mkdir -p "$HOME/.config/gh"
printf 'version: 1\nhttp_unix_socket:\n' >"$HOME/.config/gh/config.yml"
printf '%s' '`+aliceConfig+`' >"$HOME/.config/gh/hosts.yml"
# Model a reader that sees completed persistence before reading the prompt
# stream. The real CLI emits the message first but never waits for the reader.
printf '%s\n' '✓ Authentication complete.' '✓ Logged in as alice' >&2
`)
			var gotCode string
			ctx, cancel := context.WithTimeout(context.Background(), 3*time.Second)
			defer cancel()
			account, err := c.ConnectDevice(ctx, func(code string) {
				gotCode = code
				if changed {
					writeHosts(t, c, aliceConfig+"        bob: {}\n")
					if err := os.WriteFile(filepath.Join(c.home, "terminal-change"), nil, 0600); err != nil {
						t.Error(err)
					}
				}
				if err := os.WriteFile(filepath.Join(c.home, "continue"), nil, 0600); err != nil {
					t.Error(err)
				}
			})
			if gotCode != "ABCD-1234" || (err != nil) != changed {
				t.Fatalf("code %q, err %v; change %t", gotCode, err, changed)
			}
			if changed {
				if err != denied {
					t.Fatalf("expected interference refusal before deadline, got %v", err)
				}
				actual, err := os.ReadFile(filepath.Join(c.home, ".config/gh/hosts.yml"))
				if err != nil || string(actual) != aliceConfig+"        bob: {}\n" {
					t.Fatal("cancellation changed the terminal's config")
				}
			} else if account.ID != 42 || account.Generation == [32]byte{} {
				t.Fatal("success lacked a verified account and generation")
			}
		})
	}
}

func fakeCodeHost(t *testing.T, script string) *CodeHost {
	t.Helper()
	c := NewCodeHost(t.TempDir())
	c.program = filepath.Join(c.home, "fake-gh")
	if err := os.WriteFile(c.program, []byte("#!/bin/sh\nset -eu\numask 077\n"+script+"\n"), 0700); err != nil {
		t.Fatal(err)
	}
	return c
}

func writeHosts(t *testing.T, c *CodeHost, data string) string {
	t.Helper()
	dir := filepath.Join(c.home, ".config/gh")
	if err := os.MkdirAll(dir, 0700); err != nil {
		t.Fatal(err)
	}
	name := filepath.Join(dir, "hosts.yml")
	if err := os.WriteFile(name, []byte(data), 0600); err != nil {
		t.Fatal(err)
	}
	return name
}

func TestCodeHostMultiAccountUseKeepsTheDisconnectBoundary(t *testing.T) {
	c := fakeCodeHost(t, `printf '%s\n' '{"id":42,"login":"alice"}'`)
	path := writeHosts(t, c, renewalHosts)
	if err := os.WriteFile(filepath.Join(filepath.Dir(path), "config.yml"), []byte("version: 1\n"), 0600); err != nil {
		t.Fatal(err)
	}
	u, err := c.Use(context.Background())
	if err != nil || u.Account.ID != 42 {
		t.Fatal("active account was not available for a repository read")
	}
	generation := u.Account.Generation
	u.Release()
	if err := c.Disconnect(context.Background(), generation); err == nil {
		t.Fatal("disconnect could change the active account")
	}
}
