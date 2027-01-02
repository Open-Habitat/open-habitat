package nativegh

import (
	"context"
	"errors"
	"os"
	"os/exec"
	"path/filepath"
	"reflect"
	"strconv"
	"strings"
	"testing"
	"time"

	"go.yaml.in/yaml/v3"
	"golang.org/x/sys/unix"
)

const renewalHosts = aliceConfig + `            editor: nano
        bob:
            oauth_token: fixture-bob
            git_protocol: ssh
git.example.test:
    user: person
    oauth_token: fixture-enterprise
    users:
        person:
            oauth_token: fixture-enterprise
`

func TestRenewalIsolatesAndConditionallyReplacesTheActiveCLIAccount(t *testing.T) {
	for _, name := range []string{"success", "staged access", "staged refusal", "wrong account", "wrong id", "fewer scopes", "changed meanwhile", "busy clone", "expired", "abandoned", "not refused", "other app", "keyring"} {
		t.Run(name, func(t *testing.T) {
			newLogin, newID, newScopes := "alice", "42", "repo, read:org, workflow"
			oldClient, repoStatus := CLIClientID, "403"
			switch name {
			case "wrong account":
				newLogin, newID = "bob", "43"
			case "wrong id":
				newID = "53"
			case "fewer scopes":
				newScopes = "repo, read:org"
			case "not refused":
				repoStatus = "200"
			case "other app":
				oldClient = "other-app"
			}
			staged := strings.ReplaceAll(strings.ReplaceAll(aliceConfig, "alice", newLogin), "fixture-only", "fixture-new")
			c := fakeCodeHost(t, `
printf '%s\n' "$*" >>"$HOME/calls"
case "$*" in
'api --hostname github.com --method GET --include /repos/team/project')
    if [ -n "${GH_CONFIG_DIR-}" ]; then
        if [ '`+name+`' = 'staged access' ]; then
            printf '%s\n' 'HTTP/2.0 200 OK' '' 'staged proof'
            exit 0
        fi
        printf '%s\n' 'HTTP/2.0 403 Forbidden' '' '{}'
        exit 1
    fi
    printf '%s\n' 'HTTP/2.0 `+repoStatus+`' 'X-OAuth-Client-Id: `+oldClient+`' 'X-GitHub-SSO: required' '' '{}'
    if [ '`+repoStatus+`' = 200 ]; then exit 0; else exit 1; fi ;;
'api --hostname github.com --method GET --include /user')
    if [ -z "${GH_CONFIG_DIR-}" ]; then
        printf '%s\n' 'HTTP/2.0 200 OK' 'X-OAuth-Scopes: repo, read:org, workflow' '' '{"id":42,"login":"alice"}'
    else
        printf '%s\n' 'HTTP/2.0 200 OK' 'X-OAuth-Scopes: `+newScopes+`' '' '{"id":`+newID+`,"login":"`+newLogin+`"}'
    fi ;;
'auth login --hostname github.com --web --git-protocol https --insecure-storage --scopes read:org,repo,workflow')
    [ "$GH_CONFIG_DIR" = "$HOME/.config/gh/.open-habitat-gh-renewal" ]
    [ "$(stat -c %a "$GH_CONFIG_DIR")" = 700 ]
    [ "$DBUS_SESSION_BUS_ADDRESS" = unix:path=/proc/self/fd/-1 ]
    printf '%s\n' '! First copy your one-time code: ABCD-1234' 'Open this URL to continue in your web browser: https://github.com/login/device' >&2
    if [ '`+name+`' = expired ] || [ '`+name+`' = abandoned ]; then exec sleep 10; fi
    while [ ! -e "$HOME/continue" ]; do sleep 0.01; done
    printf '%s' '`+staged+`' >"$GH_CONFIG_DIR/hosts.yml"
    printf '%s\n' 'version: 1' >"$GH_CONFIG_DIR/config.yml"
    printf '%s\n' '✓ Authentication complete.' '✓ Logged in as `+newLogin+`' >&2 ;;
*) exit 7 ;;
esac`)
			old := renewalHosts
			if name == "keyring" {
				old = "github.com:\n    user: alice\n    users:\n        alice: {}\n"
			}
			path := writeHosts(t, c, old)
			config := filepath.Join(filepath.Dir(path), "config.yml")
			const configData = "version: 1\nprompt: enabled\n"
			if err := os.WriteFile(config, []byte(configData), 0600); err != nil {
				t.Fatal(err)
			}
			delay := 5 * time.Second
			if name == "expired" {
				delay = 500 * time.Millisecond
			}
			ctx, cancel := context.WithTimeout(context.Background(), delay)
			defer cancel()
			if name == "busy clone" {
				c.mu.RLock()
				defer c.mu.RUnlock()
			}
			var code string
			expected := old
			done := make(chan error, 1)
			var verify func([]byte) bool
			if name == "staged access" || name == "staged refusal" {
				verify = func(raw []byte) bool { return strings.HasSuffix(string(raw), "\n\nstaged proof\n") }
			}
			go func() {
				done <- c.RenewDevice(ctx, "team/project", func(raw []byte) bool {
					return strings.HasPrefix(string(raw), "HTTP/2.0 403\nX-OAuth-Client-Id: "+CLIClientID+"\n")
				}, verify, func(prompt string) {
					code = prompt
					if got, err := os.ReadFile(path); err != nil || string(got) != old {
						t.Error("active credential did not remain readable during sign-in")
					}
					if name == "changed meanwhile" {
						expected = strings.ReplaceAll(old, "fixture-only", "fixture-concurrent")
						writeHosts(t, c, expected)
					}
					if name == "abandoned" {
						cancel()
					}
					if err := os.WriteFile(filepath.Join(c.home, "continue"), nil, 0600); err != nil {
						t.Error(err)
					}
				}, func(install func() error) error { return install() })
			}()
			var err error
			select {
			case err = <-done:
			case <-time.After(7 * time.Second):
				t.Fatal("renewal did not finish while the native file was in use")
			}
			var wantErr error
			switch name {
			case "success", "staged access":
				expected = strings.ReplaceAll(old, "fixture-only", "fixture-new")
			case "wrong account", "wrong id":
				wantErr = ErrRenewalWrongAccount
			case "changed meanwhile":
				wantErr = ErrRenewalChanged
			case "expired":
				wantErr = context.DeadlineExceeded
			case "abandoned":
				wantErr = context.Canceled
			default:
				wantErr = denied
			}
			if !errors.Is(err, wantErr) {
				calls, _ := os.ReadFile(filepath.Join(c.home, "calls"))
				raw, apiErr := c.renewalAPI(context.Background(), "", "/repos/team/project")
				t.Fatalf("renewal error = %v; want %v (commands %s; API %q %v)", err, wantErr, calls, raw, apiErr)
			}
			wantCode := name != "not refused" && name != "other app" && name != "keyring"
			if (code == "ABCD-1234") != wantCode {
				t.Fatal("wrong device prompt state")
			}
			got, err := os.ReadFile(path)
			if err != nil {
				t.Fatal(err)
			}
			if name == "success" || name == "staged access" {
				var actual, want any
				if yaml.Unmarshal(got, &actual) != nil || yaml.Unmarshal([]byte(expected), &want) != nil || !reflect.DeepEqual(actual, want) {
					t.Fatal("renewal did not preserve the other accounts, hosts and settings")
				}
			} else if string(got) != expected {
				t.Fatal("failed renewal wrote to the active credential")
			}
			if got, err := os.ReadFile(config); err != nil || string(got) != configData {
				t.Fatal("renewal changed config.yml")
			}
			if _, err := os.Stat(filepath.Join(filepath.Dir(path), renewalDir)); !os.IsNotExist(err) {
				t.Fatal("staging survived renewal")
			}
		})
	}
}

func TestRenewalDaemonStartupCleansInterruptedAttempt(t *testing.T) {
	if home := os.Getenv("OH_TEST_RENEWAL_CHILD"); home != "" {
		c := NewFixtureCodeHost(home, filepath.Join(home, "fake-gh"))
		ctx, cancel := context.WithTimeout(context.Background(), 20*time.Second)
		defer cancel()
		err := c.RenewDevice(ctx, "team/project", func(raw []byte) bool {
			return strings.Contains(string(raw), "X-OAuth-Client-Id: "+CLIClientID)
		}, nil, func(string) {}, func(install func() error) error { return install() })
		t.Fatalf("expected the worker to be killed during renewal, got %v", err)
	}
	c := fakeCodeHost(t, `
case "$*" in
'api --hostname github.com --method GET --include /repos/team/project')
    printf '%s\n' 'HTTP/2.0 403 Forbidden' 'X-OAuth-Client-Id: `+CLIClientID+`' '' '{}'
    exit 1 ;;
'api --hostname github.com --method GET --include /user')
    printf '%s\n' 'HTTP/2.0 200 OK' 'X-OAuth-Scopes: repo' '' '{"id":42,"login":"alice"}' ;;
auth*)
    printf '%s\n' '! First copy your one-time code: ABCD-1234' 'Open this URL to continue in your web browser: https://github.com/login/device' >&2
    printf '%s\n' fixture-interrupted >"$GH_CONFIG_DIR/hosts.yml"
    printf '%s\n' "$$" >"$HOME/device-pid"
    exec sleep 15 ;;
*) exit 7 ;;
esac`)
	live := writeHosts(t, c, renewalHosts)
	dir := filepath.Join(filepath.Dir(live), renewalDir)
	if err := os.WriteFile(filepath.Join(filepath.Dir(live), "config.yml"), []byte("version: 1\n"), 0600); err != nil {
		t.Fatal(err)
	}
	ctx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()
	cmd := exec.CommandContext(ctx, os.Args[0], "-test.run=^TestRenewalDaemonStartupCleansInterruptedAttempt$")
	cmd.Env = append(os.Environ(), "OH_TEST_RENEWAL_CHILD="+c.home)
	if err := cmd.Start(); err != nil {
		t.Fatal(err)
	}
	defer cmd.Wait()
	defer cmd.Process.Kill()
	var pid int
	for ctx.Err() == nil && pid == 0 {
		data, _ := os.ReadFile(filepath.Join(c.home, "device-pid"))
		if bytes, ok := strings.CutSuffix(string(data), "\n"); ok {
			pid, _ = strconv.Atoi(bytes)
		}
		if pid == 0 {
			time.Sleep(10 * time.Millisecond)
		}
	}
	if pid == 0 {
		t.Fatal("device process did not stage a credential")
	}
	fd, err := unix.PidfdOpen(pid, 0)
	if err != nil {
		t.Fatal(err)
	}
	defer unix.Close(fd)
	if err := cmd.Process.Kill(); err != nil {
		t.Fatal(err)
	}
	deadline := time.Now().Add(3 * time.Second)
	poll := []unix.PollFd{{Fd: int32(fd), Events: unix.POLLIN}}
	for {
		remaining := time.Until(deadline)
		if remaining <= 0 {
			t.Fatal("device process survived the daemon's death")
		}
		n, err := unix.Poll(poll, int((remaining+time.Millisecond-1)/time.Millisecond))
		if errors.Is(err, unix.EINTR) {
			// An interrupted observation is not a timeout. Keep the same deadline.
			continue
		}
		if err != nil {
			t.Fatalf("observe device process exit: %v", err)
		}
		if n == 0 {
			t.Fatal("device process survived the daemon's death")
		}
		if n != 1 || poll[0].Revents&unix.POLLIN == 0 {
			t.Fatalf("unexpected device process poll result: n=%d revents=%#x", n, poll[0].Revents)
		}
		break
	}
	if _, err := os.Stat(filepath.Join(dir, "hosts.yml")); err != nil {
		t.Fatal("hard stop did not leave the staged fixture to clean")
	}
	NewCodeHost(c.home).CleanRenewal()
	if _, err := os.Stat(dir); !os.IsNotExist(err) {
		t.Fatal("interrupted attempt survived startup")
	}
	if actual, err := os.ReadFile(live); err != nil || string(actual) != renewalHosts {
		t.Fatal("startup modified the original credential")
	}
}
