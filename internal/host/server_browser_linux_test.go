//go:build linux

package host

import (
	"bufio"
	"context"
	"encoding/json"
	"errors"
	"os"
	"os/exec"
	"path/filepath"
	"runtime"
	"slices"
	"strings"
	"syscall"
	"testing"
	"time"
)

func TestPageReaderChromeMinimumMatchesRequiredPackage(t *testing.T) {
	loader, err := os.ReadFile("../../runtime/core/page-reader-loader.mjs")
	if err != nil {
		t.Fatal(err)
	}
	version, _, _ := strings.Cut(serverBrowserChromeMinimum, "-")
	if !strings.Contains(string(loader), "minimumBrowserVersion: '"+version+"'") {
		t.Fatalf("page reader must require the upstream version %s from the Chrome package floor", version)
	}
}

type fakeApt struct {
	root      string
	candidate string
	fail      string
	calls     [][]string
	version   string
	status    string
	queryErr  error
	noRepair  bool
}

func (f *fakeApt) query(context.Context) ([]byte, error) {
	if f.queryErr != nil {
		return nil, f.queryErr
	}
	base := "base-files\tarm64\t13ubuntu10\tinstall ok installed\n"
	if f.version == "" {
		return []byte(base), nil
	}
	status := f.status
	if status == "" {
		status = "install ok installed"
	}
	// Both fixture architectures use the same version/status.
	for _, arch := range []string{"amd64", "arm64"} {
		base += serverBrowserPackage + "\t" + arch + "\t" + f.version + "\t" + status + "\n"
	}
	return []byte(base), nil
}

func (f *fakeApt) run(_ context.Context, _ time.Duration, path string, args ...string) ([]byte, error) {
	call := append([]string{filepath.Base(path)}, args...)
	f.calls = append(f.calls, call)
	switch {
	case f.fail != "" && slices.Contains(call, f.fail):
		return nil, ErrNativeApply
	case call[0] == "apt-cache":
		return []byte(serverBrowserPackage + ":\n  Installed: (none)\n  Candidate: " + f.candidate + "\n"), nil
	case call[0] == "apt-get" && call[1] != "--simulate" && slices.Contains(call, "install"):
		if f.noRepair {
			return nil, nil
		}
		f.version, f.status = f.candidate, "install ok installed"
		p := filepath.Join(f.root, serverBrowserChrome)
		_ = os.MkdirAll(filepath.Dir(p), 0o755)
		return nil, os.WriteFile(p, nil, 0o755)
	}
	return nil, nil
}

func TestServerBrowserLeavesAnInstalledChromeToApt(t *testing.T) {
	root := t.TempDir()
	p := filepath.Join(root, serverBrowserChrome)
	if err := os.MkdirAll(filepath.Dir(p), 0o755); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(p, nil, 0o755); err != nil {
		t.Fatal(err)
	}
	apt := &fakeApt{root: root, version: "158.0.8127.36-1"}
	installed, err := installServerBrowser(context.Background(), root, 0, "arm64", apt.run, apt.query)
	if installed || err != nil || len(apt.calls) != 0 {
		t.Fatalf("installed=%v err=%v calls=%v", installed, err, apt.calls)
	}
}

// An administrator's own Google source is used as it is, only Google's index
// is refreshed, and nothing older than the qualified Chrome is installed.
func TestServerBrowserInstallsFromTheExistingGoogleSource(t *testing.T) {
	for _, tc := range []struct {
		candidate, fail string
		want            error
	}{
		{"158.0.8127.36-1", "", nil},
		{"120.0.6099.71-1", "", errServerBrowserCandidate},
		{"158.0.8127.36-1", "update", errServerBrowserSource},
		{"158.0.8127.36-1", "--simulate", errServerBrowserSolve},
	} {
		root := t.TempDir()
		list := filepath.Join(root, googleChromeLegacyList)
		if err := os.MkdirAll(filepath.Dir(list), 0o755); err != nil {
			t.Fatal(err)
		}
		if err := os.WriteFile(list, []byte("deb [arch=amd64] https://dl.google.com/linux/chrome/deb/ stable main\n"), 0o644); err != nil {
			t.Fatal(err)
		}
		apt := &fakeApt{root: root, candidate: tc.candidate, fail: tc.fail}
		installed, err := installServerBrowser(context.Background(), root, 0, "amd64", apt.run, apt.query)
		if !errors.Is(err, tc.want) || installed != (tc.want == nil) {
			t.Fatalf("%+v: installed=%v err=%v", tc, installed, err)
		}
		update := apt.calls[0]
		if !slices.Contains(update, "update") || !slices.Contains(update, "Dir::Etc::SourceList="+googleChromeLegacyList) || !slices.Contains(update, "Dir::Etc::SourceParts=-") || !slices.Contains(update, "APT::Get::List-Cleanup=false") {
			t.Fatalf("update touches more than Google's index: %v", update)
		}
		for _, c := range apt.calls {
			if c[0] == "apt-get" && slices.Contains(c, "install") && (!slices.Contains(c, "--no-remove") || c[len(c)-1] != serverBrowserPackage) {
				t.Fatalf("unsafe install: %v", c)
			}
		}
		if _, err := os.Lstat(filepath.Join(root, googleChromeSourcesPath)); !errors.Is(err, os.ErrNotExist) {
			t.Fatalf("a second Google source was written beside the administrator's: %v", err)
		}
	}
}

// A source the host cannot use is withdrawn again: left behind it would make
// every later apt update fail or stop apt reading its sources. A Google source
// that works is written exactly as Chrome's package will rewrite it.
func TestServerBrowserWithdrawsAGoogleSourceThatDoesNotWork(t *testing.T) {
	for _, fail := range []string{"update", "--simulate", ""} {
		root, owner := operationFixture(t)
		apt := &fakeApt{root: root, candidate: "158.0.8127.36-1", fail: fail}
		installed, err := installServerBrowser(context.Background(), root, owner, "arm64", apt.run, apt.query)
		if installed != (fail == "") || (err == nil) != (fail == "") {
			t.Fatalf("fail=%q: installed=%v err=%v", fail, installed, err)
		}
		for _, p := range []policyFile{{googleChromeKeyringPath, googleChromeKeyring}, {googleChromeSourcesPath, googleChromeSources("arm64")}} {
			b, err := os.ReadFile(filepath.Join(root, p.Path))
			if fail != "" && !errors.Is(err, os.ErrNotExist) {
				t.Fatalf("fail=%q: %s left behind: %v", fail, p.Path, err)
			}
			if fail == "" && (err != nil || string(b) != p.Content) {
				t.Fatalf("%s not written as Chrome writes it: %v", p.Path, err)
			}
		}
	}
}

func TestServerBrowserRepairsAndVerifiesRequiredRuntime(t *testing.T) {
	for _, tc := range []struct {
		name, version, status string
		executable, noRepair  bool
		queryErr              error
		wantReason            string
		wantErr               error
	}{
		{name: "missing", wantReason: "google_chrome_not_installed"},
		{name: "stray executable", executable: true, wantReason: "google_chrome_not_installed"},
		{name: "old", version: "120.0.6099.71-1", executable: true, wantReason: "google_chrome_below_minimum"},
		{name: "broken", version: "158.0.8127.36-1", status: "install ok unpacked", executable: true, wantReason: "google_chrome_not_installed"},
		{name: "missing executable", version: "158.0.8127.36-1", wantReason: "google_chrome_executable_missing"},
		{name: "lying apt", noRepair: true, wantReason: "google_chrome_not_installed", wantErr: errServerBrowserInstall},
		{name: "unreadable database", queryErr: ErrRuntimePackageObservation, wantReason: "package_observation_unavailable", wantErr: errServerBrowserObservation},
	} {
		t.Run(tc.name, func(t *testing.T) {
			root, owner := operationFixture(t)
			apt := &fakeApt{root: root, candidate: "158.0.8127.36-1", version: tc.version, status: tc.status, noRepair: tc.noRepair, queryErr: tc.queryErr}
			if tc.executable {
				p := filepath.Join(root, serverBrowserChrome)
				if err := os.MkdirAll(filepath.Dir(p), 0755); err != nil {
					t.Fatal(err)
				}
				if err := os.WriteFile(p, nil, 0755); err != nil {
					t.Fatal(err)
				}
			}
			check := observeServerBrowser(context.Background(), root, "arm64", apt.query)
			if check.Status == "pass" || check.Reason != tc.wantReason {
				t.Fatalf("check=%+v", check)
			}
			installed, err := installServerBrowser(context.Background(), root, owner, "arm64", apt.run, apt.query)
			if !errors.Is(err, tc.wantErr) || installed != (tc.wantErr == nil) {
				t.Fatalf("installed=%v err=%v", installed, err)
			}
			if tc.queryErr != nil && len(apt.calls) != 0 {
				t.Fatalf("mutated with unreadable database: %v", apt.calls)
			}
			if tc.wantErr == nil {
				if check := observeServerBrowser(context.Background(), root, "arm64", apt.query); check.Status != "pass" {
					t.Fatal(check)
				}
				if tc.wantReason == "google_chrome_executable_missing" {
					for _, call := range apt.calls {
						if slices.Contains(call, "install") && !slices.Contains(call, "--reinstall") {
							t.Fatalf("did not repair deleted executable: %v", call)
						}
					}
				}
			}
		})
	}
}

// Only the disposable container runner sets this opt-in. Never use on a host:
// it adds Google's repository and installs Chrome.
func TestServerBrowserChromeAptContainer(t *testing.T) {
	if os.Getenv("HOST_UBUNTU_APT_CONTAINER") != "1" {
		t.Skip("requires disposable Ubuntu apt container")
	}
	if b, err := os.ReadFile("/etc/os-release"); err != nil || !strings.Contains(string(b), "Ubuntu") || os.Geteuid() != 0 {
		t.Fatal("requires root in disposable Ubuntu")
	}
	installed, err := installServerBrowser(context.Background(), "/", 0, runtime.GOARCH, nativeCommandTimeout, queryRuntimePackages)
	if err != nil || !installed {
		t.Fatalf("installed=%v err=%v", installed, err)
	}
	// Chrome's postinst now owns the source and the key; it must have written
	// the same bytes, or the two writers would fight on every apply.
	for _, p := range []policyFile{{googleChromeKeyringPath, googleChromeKeyring}, {googleChromeSourcesPath, googleChromeSources(runtime.GOARCH)}} {
		b, err := os.ReadFile(p.Path)
		if err != nil || string(b) != p.Content {
			t.Fatalf("%s differs from Chrome's own: %v", p.Path, err)
		}
	}
	if !trustedOperatorExecutableForTest(serverBrowserChrome) {
		t.Fatal("installed Chrome is not a root-owned executable")
	}
	if installed, err = installServerBrowser(context.Background(), "/", 0, runtime.GOARCH, nativeCommandTimeout, queryRuntimePackages); installed || err != nil {
		t.Fatalf("second run: installed=%v err=%v", installed, err)
	}
}

func trustedOperatorExecutableForTest(path string) bool {
	info, err := os.Stat(path)
	return err == nil && info.Mode().IsRegular() && info.Mode()&0o111 != 0 && info.Mode()&0o022 == 0
}

// Apply puts the managed policy back however it went missing or changed, and
// host check names each state. A file someone else could write is neither
// trusted nor replaced: Chrome would still read what they wrote.
func TestServerBrowserPolicyIsInstalledAndChecked(t *testing.T) {
	root, owner := operationFixture(t)
	path := filepath.Join(root, serverBrowserPolicyPath)
	expect := func(status, reason string) {
		t.Helper()
		if c := observeServerBrowserPolicy(root, owner); c.Code != "server_browser.chrome_policy" || c.Status != status || c.Reason != reason {
			t.Fatalf("check=%+v, want %s %s", c, status, reason)
		}
	}
	install := func() {
		t.Helper()
		if err := installPolicy(root, serverBrowserPolicy, owner); err != nil {
			t.Fatal(err)
		}
		expect("pass", "chrome_policy_installed")
	}
	expect("fail", "chrome_policy_missing")
	install()
	install()
	if err := os.WriteFile(path, []byte(`{"PasswordManagerEnabled": true}`), 0o644); err != nil {
		t.Fatal(err)
	}
	expect("fail", "chrome_policy_changed")
	install()
	if err := os.Chmod(path, 0o600); err != nil {
		t.Fatal(err)
	}
	expect("fail", "chrome_policy_changed")
	install()
	if err := os.Remove(path); err != nil {
		t.Fatal(err)
	}
	expect("fail", "chrome_policy_missing")
	install()
	// An administrator's directory that people cannot list is left as it
	// is, and reported: their Chrome would not see the policy.
	if err := os.Chmod(filepath.Dir(path), 0o700); err != nil {
		t.Fatal(err)
	}
	expect("fail", "chrome_policy_unreadable")
	if err := installPolicy(root, serverBrowserPolicy, owner); err != nil {
		t.Fatal(err)
	}
	expect("fail", "chrome_policy_unreadable")
	if err := os.Chmod(filepath.Dir(path), 0o755); err != nil {
		t.Fatal(err)
	}
	expect("pass", "chrome_policy_installed")
	// Chrome would read a stage beside the published file: a complete one is
	// published, any other is left for the administrator.
	if err := os.WriteFile(path+".next", []byte(serverBrowserPolicy.Content), 0o644); err != nil {
		t.Fatal(err)
	}
	if err := os.Chmod(path+".next", 0o644); err != nil { // whatever the umask
		t.Fatal(err)
	}
	expect("fail", "chrome_policy_staged")
	install()
	if err := os.WriteFile(path+".next", []byte(`{"Passw`), 0o644); err != nil {
		t.Fatal(err)
	}
	expect("fail", "chrome_policy_staged")
	if err := installPolicy(root, serverBrowserPolicy, owner); !errors.Is(err, ErrRecovery) {
		t.Fatalf("replaced a partial stage: %v", err)
	}
	if err := os.Remove(path + ".next"); err != nil {
		t.Fatal(err)
	}
	expect("pass", "chrome_policy_installed")
	if err := os.Chmod(path, 0o664); err != nil {
		t.Fatal(err)
	}
	expect("fail", "chrome_policy_unsafe")
	if err := installPolicy(root, serverBrowserPolicy, owner); !errors.Is(err, ErrTrust) {
		t.Fatalf("replaced a group-writable policy: %v", err)
	}
}

// Only scripts/test-chrome-policy.sh sets this opt-in, in a disposable
// container whose /etc/opt is its own. It installs the policy as apply does,
// starts the host's Chrome as an ordinary user, as a person's browser runs,
// and reads chrome://policy: every policy must have reached Chrome as
// mandatory machine policy that this Chrome knows.
func TestServerBrowserChromePolicyContainer(t *testing.T) {
	if os.Getenv("HOST_CHROME_POLICY_CONTAINER") != "1" {
		t.Skip("requires a disposable container with the host's Chrome")
	}
	if os.Geteuid() != 0 {
		t.Fatal("requires root in a disposable container")
	}
	if err := installPolicy("/", serverBrowserPolicy, 0); err != nil {
		t.Fatal(err)
	}
	if c := ServerBrowserPolicyCheck(); c.Status != "pass" {
		t.Fatal(c)
	}
	got := chromePolicyStatus(t, serverBrowserChrome)
	for name := range serverBrowserPolicies {
		p, ok := got[name]
		if !ok {
			t.Errorf("%s: not shown by Chrome", name)
			continue
		}
		// Deprecated is reported for the older autofill switches, which
		// still act; Error is an unknown name or a value Chrome refused.
		if p.Source != "Platform" || p.Scope != "Machine" || p.Level != "Mandatory" || (p.Status != "OK" && p.Status != "Deprecated") || p.Problem != "" {
			t.Errorf("%s: %+v", name, p)
		}
		t.Logf("%s: %s", name, p.Status)
	}
}

type chromePolicy struct{ Source, Scope, Level, Status, Problem string }

// chromePolicyStatus reads chrome://policy as rendered. The page has no data
// interface, so this walks its leaf elements in document order: a policy's
// name is followed by its value, source, scope, level and status cells and
// then by labelled detail rows.
func chromePolicyStatus(t *testing.T, chrome string) map[string]chromePolicy {
	t.Helper()
	toChrome, chromeIn, err := os.Pipe()
	if err != nil {
		t.Fatal(err)
	}
	chromeOut, fromChrome, err := os.Pipe()
	if err != nil {
		t.Fatal(err)
	}
	ctx, cancel := context.WithTimeout(context.Background(), time.Minute)
	defer cancel()
	// nobody, so the policy must be readable by someone other than root.
	const person = 65534
	// Not t.TempDir: its parent is root's 0700 directory.
	home, err := os.MkdirTemp("", "chrome-person-")
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { os.RemoveAll(home) })
	if err := os.Chown(home, person, person); err != nil {
		t.Fatal(err)
	}
	// The container offers no user namespace for the sandbox; the sandbox is
	// not what this test is about.
	cmd := exec.CommandContext(ctx, chrome, "--headless=new", "--no-sandbox", "--remote-debugging-pipe", "--user-data-dir="+filepath.Join(home, "profile"), "--no-first-run", "about:blank")
	cmd.Env = []string{"HOME=" + home, "PATH=/usr/bin:/bin"}
	cmd.SysProcAttr = &syscall.SysProcAttr{Credential: &syscall.Credential{Uid: person, Gid: person}}
	cmd.ExtraFiles = []*os.File{toChrome, fromChrome}
	if err := cmd.Start(); err != nil {
		t.Fatal(err)
	}
	toChrome.Close()
	fromChrome.Close()
	defer func() { _ = cmd.Process.Kill(); _ = cmd.Wait() }()
	r := bufio.NewReader(chromeOut)
	next := 0
	call := func(method string, params any, session string) json.RawMessage {
		t.Helper()
		next++
		msg := map[string]any{"id": next, "method": method, "params": params}
		if session != "" {
			msg["sessionId"] = session
		}
		b, _ := json.Marshal(msg)
		if _, err := chromeIn.Write(append(b, 0)); err != nil {
			t.Fatal(err)
		}
		for {
			b, err := r.ReadBytes(0)
			if err != nil {
				t.Fatalf("%s: %v", method, err)
			}
			var reply struct {
				ID     int             `json:"id"`
				Result json.RawMessage `json:"result"`
				Error  json.RawMessage `json:"error"`
			}
			if json.Unmarshal(b[:len(b)-1], &reply) == nil && reply.ID == next {
				if reply.Error != nil {
					t.Fatalf("%s: %s", method, reply.Error)
				}
				return reply.Result
			}
		}
	}
	var target struct{ TargetID string }
	_ = json.Unmarshal(call("Target.createTarget", map[string]any{"url": "chrome://policy"}, ""), &target)
	var attached struct{ SessionID string }
	_ = json.Unmarshal(call("Target.attachToTarget", map[string]any{"targetId": target.TargetID, "flatten": true}, ""), &attached)
	const read = `(() => {
  const leaves = [];
  const walk = n => {
    if (n.shadowRoot) walk(n.shadowRoot);
    for (const c of n.children || []) walk(c);
    if (n.children && n.children.length === 0 && n.textContent.trim()) leaves.push([n.tagName, n.className || '', n.textContent.trim()]);
  };
  walk(document);
  const out = {};
  let cur = null, label = '';
  for (const [tag, cls, text] of leaves) {
    if (tag === 'SPAN' && cls === '') { cur = out[text] = {Source: '', Scope: '', Level: '', Status: '', Problem: ''}; label = ''; continue; }
    if (!cur) continue;
    if (cls === 'source') cur.Source = text;
    else if (cls === 'scope') cur.Scope = text;
    else if (cls === 'level') cur.Level = text;
    else if (cls === 'messages') cur.Status = text;
    else if (cls === 'name') label = text;
    else if (cls === 'value' && (label === 'Error' || label === 'Warning')) cur.Problem += label + ': ' + text;
  }
  return JSON.stringify(out);
})()`
	got := map[string]chromePolicy{}
	for deadline := time.Now().Add(20 * time.Second); ; time.Sleep(500 * time.Millisecond) {
		var result struct {
			Result struct{ Value string }
		}
		_ = json.Unmarshal(call("Runtime.evaluate", map[string]any{"expression": read, "returnByValue": true}, attached.SessionID), &result)
		if json.Unmarshal([]byte(result.Result.Value), &got) == nil && len(got) > 0 {
			if _, rendered := got["PasswordManagerEnabled"]; rendered {
				return got
			}
		}
		if time.Now().After(deadline) {
			t.Fatalf("chrome://policy did not render: %s", result.Result.Value)
		}
	}
}
