//go:build linux

// Standalone browser-test host. Never imported by cmd/open-habitat.
package main

import (
	"context"
	"crypto/sha256"
	"crypto/tls"
	"encoding/base64"
	"encoding/json"
	"errors"
	"fmt"
	"html"
	"io"
	"log"
	"net"
	"net/http"
	"net/http/httptest"
	"net/url"
	"os"
	"os/exec"
	"os/signal"
	"os/user"
	"path/filepath"
	"regexp"
	"slices"
	"strconv"
	"strings"
	"sync"
	"sync/atomic"
	"syscall"
	"time"

	"github.com/open-habitat/open-habitat/internal/cli"
	"github.com/open-habitat/open-habitat/internal/core"
	"github.com/open-habitat/open-habitat/internal/daemon"
	"github.com/open-habitat/open-habitat/internal/daemon/integrations"
	"github.com/open-habitat/open-habitat/internal/diagnostic"
	"github.com/open-habitat/open-habitat/internal/gateway"
	"github.com/open-habitat/open-habitat/internal/nativegh"
	"github.com/open-habitat/open-habitat/internal/procreader"
	"github.com/open-habitat/open-habitat/internal/siterules"
	"github.com/open-habitat/open-habitat/internal/subject"
	"github.com/open-habitat/open-habitat/internal/testgitenv"
	"github.com/open-habitat/open-habitat/internal/testoidc"
	"github.com/open-habitat/open-habitat/internal/transport"
)

type provider struct {
	origin       string
	challenges   sync.Map
	missingName  atomic.Bool
	missingEmail atomic.Bool // one-shot synthetic fixture for onboarding
}

func (p *provider) AuthorizationURL(state, challenge string, extraScopes []string) string {
	p.challenges.Store("state:"+state, challenge)
	p.challenges.Store("challenge:"+challenge, true)
	return p.origin + "/fixture/provider?state=" + url.QueryEscape(state) + "&challenge=" + url.QueryEscape(challenge)
}
func (p *provider) Exchange(_ context.Context, code, verifier string) (string, string, string, error) {
	sum := sha256.Sum256([]byte(verifier))
	challenge := base64.RawURLEncoding.EncodeToString(sum[:])
	if _, found := p.challenges.LoadAndDelete("challenge:" + challenge); !found {
		return "", "", "", errors.New("PKCE mismatch")
	}
	if code != "42" && code != "43" && code != "99" {
		return "", "", "", errors.New("unknown identity")
	}
	login := "alice"
	if code == "43" {
		login = "bob"
	}
	return "synthetic-token", code, login, nil
}

// CheckRepository is the sign-in's access check: the synthetic person can
// read fixture/ and public-org/ repositories and nothing else.
func (p *provider) CheckRepository(_ context.Context, token, name string) string {
	if token != "synthetic-token" {
		return "check_failed"
	}
	if strings.HasPrefix(name, "fixture/") || strings.HasPrefix(name, "public-org/") {
		return "readable"
	}
	return "no_access"
}

func (p *provider) ExchangeProfile(ctx context.Context, code, verifier string) (string, string, string, gateway.AccountProfile, error) {
	token, id, login, err := p.Exchange(ctx, code, verifier)
	if err != nil {
		return "", "", "", gateway.AccountProfile{}, err
	}
	name := "Alice Example"
	if code == "43" {
		name = "Bob Example"
	}
	if p.missingName.Swap(false) {
		name = ""
	}
	email := login + "@example.invalid"
	if p.missingEmail.Swap(false) {
		email = ""
	}
	return token, id, login, gateway.AccountProfile{Name: name, Email: email}, nil
}

type sink struct {
	scenario *atomic.Value
	// The synthetic daemons' clone jobs, by subject, for the first-login plan.
	plans map[string]*daemon.CloneJobs
	// The synthetic daemons' native Pi credential helpers, by subject, for
	// the site AI key; seeded marks the fake Pi status usable, as native Pi
	// reports a literal key.
	seeds    map[string]*daemon.PiDevice
	piState  string
	seedFail *atomic.Bool
}

func (s sink) Deliver(context.Context, gateway.Identity, string, string) (gateway.Handoff, error) {
	if s.scenario.Load() == "native-error" {
		return "", errors.New("synthetic native failure")
	}
	return gateway.HandoffInUse, nil
}

// DeliverFirst answers the plan and the seed as the person's daemon does after
// installing the token: through that synthetic daemon's own clone jobs and
// its native Pi credential helper.
func (s sink) DeliverFirst(ctx context.Context, m gateway.Identity, subject, token string, first gateway.FirstLogin) (gateway.FirstLoginReply, error) {
	use, err := s.Deliver(ctx, m, subject, token)
	if err != nil {
		return gateway.FirstLoginReply{}, err
	}
	reply := gateway.FirstLoginReply{Token: use}
	if plan := first.Plan; plan != nil {
		jobs := s.plans[subject]
		if jobs == nil {
			return reply, errors.New("no synthetic daemon")
		}
		for _, o := range jobs.Plan(ctx, transport.Plan{Mode: plan.Mode, Defaults: plan.Defaults}) {
			reply.Defaults = append(reply.Defaults, gateway.PlanOutcome{FullName: o.FullName, Outcome: o.Outcome})
		}
	}
	if seed := first.Seed; seed != nil {
		device := s.seeds[subject]
		if device == nil {
			return reply, errors.New("no synthetic daemon")
		}
		reply.AIKey = "failed"
		if !s.seedFail.Load() {
			reply.AIKey = device.SeedSiteKey(ctx, seed.Provider, seed.Key)
		}
		if reply.AIKey == "seeded" {
			if err := os.WriteFile(s.piState, []byte("usable"), 0600); err != nil {
				return reply, err
			}
		}
	}
	return reply, nil
}

// Synthetic hosts must not talk to GitHub when an administrator opens the app.
type noFixtureReleases struct{}

func (noFixtureReleases) RoundTrip(*http.Request) (*http.Response, error) {
	return &http.Response{StatusCode: http.StatusOK, Header: make(http.Header), Body: io.NopCloser(strings.NewReader("[]"))}, nil
}

func main() {
	// Native Pi creates settings using the inherited umask. Keep invented
	// credentials/settings private, independently of the developer or runner.
	syscall.Umask(0077)
	if len(os.Args) == 3 && os.Args[1] == "fake-messaging" {
		os.Exit(runFakeMessaging(os.Args[2]))
	}
	// Git runs this binary as the registered Gitea credential helper, as it
	// runs the installed open-habitat binary in production.
	if len(os.Args) >= 2 && (os.Args[1] == "gitea" || os.Args[1] == "gitlab") {
		os.Exit(cli.Run(os.Args[1:], os.Stdout, os.Stderr))
	}
	// Playwright may run under `git bisect run` or a hook, which exports
	// GIT_DIR for the checkout; the fixtures' `git init` would then rewrite
	// that repository (marking it bare from a linked worktree).
	testgitenv.Scrub()
	// The daemon runs this binary as the fixture runtime's node; the icon
	// suggestion helper gets a synthetic model, other helpers none.
	if len(os.Args) >= 4 && os.Args[1] == "--input-type=module" && os.Args[2] == "-e" && strings.HasPrefix(os.Args[3], "// open-habitat icon suggestions") {
		os.Exit(runFakeIconModel())
	}
	if isFakePi(os.Args) {
		guardLifetime(true)
		runFakePi(os.Args)
		return
	}
	checkPi := len(os.Args) == 3 && os.Args[2] == "--check-pi"
	if len(os.Args) != 2 && !checkPi {
		log.Fatal("usage: browser-host <built web/dist> [--check-pi]")
	}
	repoRoot, err := filepath.Abs(filepath.Join(os.Args[1], "../.."))
	if err != nil {
		log.Fatal(err)
	}
	nativePkg, err := pinnedPiFixture(repoRoot)
	if err != nil {
		log.Fatal(err)
	}
	if checkPi {
		return
	}
	guardLifetime(false)
	nativeNode, err := exec.LookPath("node")
	if err != nil {
		log.Fatal(err)
	}
	daemon.UseFixtureAgentTools()
	u, e := user.Current()
	if e != nil {
		log.Fatal(e)
	}
	uid, e := strconv.Atoi(u.Uid)
	if e != nil {
		log.Fatal(e)
	}
	marker := os.Getenv("BROWSER_HOST_MARKER")
	resume := os.Getenv("BROWSER_HOST_RESUME") == "1"
	tmp, e := browserHostHome(marker, uid, resume)
	if e != nil {
		log.Fatal(e)
	}
	defer os.RemoveAll(tmp)
	messagingCtx, stopMessaging := context.WithCancel(context.Background())
	defer stopMessaging()
	var messaging fixtureMessagingCaller
	if os.Getenv("BROWSER_HOST_MESSAGING") == "1" {
		self, err := os.Executable()
		if err != nil {
			log.Fatal(err)
		}
		messaging, err = fixtureMessaging(messagingCtx, tmp, self)
		if err != nil {
			log.Fatal(err)
		}
	}
	microsoftProtected, e := newFixtureMicrosoft(tmp)
	if e != nil {
		log.Fatal(e)
	}
	giteaServer := startGiteaFixture(tmp)
	if giteaServer != nil {
		defer giteaServer.Close()
	}
	gitlabServer := startGitLabFixture(tmp)
	if gitlabServer != nil {
		defer gitlabServer.Close()
	}
	// Lab mode adds richer synthetic history and workspaces; both modes run
	// the real conversation controller against the fake Pi child.
	lab := os.Getenv("BROWSER_HOST_LAB") == "1"
	// The README story (readme_story.go) gives Alice's lab home an English
	// studio and the fake Pi its scripted turns.
	story := lab && os.Getenv("BROWSER_HOST_LAB_STORY") == "readme"
	// Editor mode serves the app and the workspace editor on two sibling host
	// names, with a stand-in code-server unless BROWSER_HOST_CODE_SERVER names
	// a real one.
	editorMode := os.Getenv("BROWSER_HOST_EDITOR") == "1"
	// Views mode adds the per-view origin of agent HTML views (ADR 0032) on
	// the same sibling-host domain.
	viewsMode := os.Getenv("BROWSER_HOST_VIEWS") == "1"
	// Shared view links (ADR 0033) need views; the site's maximum is 90 days.
	viewLinkDays := 0
	if viewsMode && os.Getenv("BROWSER_HOST_VIEW_LINKS") == "1" {
		viewLinkDays = 90
	}
	viewInternalSharing := ""
	if viewsMode && os.Getenv("BROWSER_HOST_VIEW_SHARES") == "1" {
		viewInternalSharing = "named"
	}
	// Ending the host stops a real code-server's process group.
	editorCtx, editorStop := context.WithCancel(context.Background())
	defer func() {
		editorStop()
		time.Sleep(200 * time.Millisecond)
	}()
	base := 4174
	if raw, set := os.LookupEnv("OH_PORT_BASE"); set {
		base, e = strconv.Atoi(raw)
		if e != nil || strings.Trim(raw, "0123456789") != "" || base < 1024 || base > 65525 {
			log.Fatal("OH_PORT_BASE must be an integer from 1024 to 65525")
		}
	}
	port := base
	if lab {
		port++
	}
	if raw := os.Getenv("BROWSER_HOST_PORT"); raw != "" {
		port, e = strconv.Atoi(raw)
		if e != nil || port < 1024 || port > 65535 {
			log.Fatal("BROWSER_HOST_PORT must be a port from 1024 to 65535")
		}
	}
	listen := net.JoinHostPort("127.0.0.1", strconv.Itoa(port))
	self, e := os.Executable()
	if e != nil {
		log.Fatal(e)
	}
	// The synthetic helper validates HOME as a daemon would; this process uses
	// one UID, so this is not distinct-UID evidence.
	os.Setenv("HOME", tmp)
	if marker != "" {
		if e := os.MkdirAll(filepath.Dir(marker), 0700); e != nil {
			log.Fatal(e)
		}
		if e := os.WriteFile(marker, []byte(tmp), 0600); e != nil {
			log.Fatal(e)
		}
		defer os.Remove(marker)
	}
	// Disposable native helper; never uses a real Pi runtime, home or provider.
	fakeNode := filepath.Join(tmp, "fake-node")
	piStateFile := filepath.Join(tmp, "pi-state")
	_ = os.WriteFile(piStateFile, []byte("missing"), 0600)
	// A spec that depends on seeing the code holds it with
	// /fixture/pi-device-hold; otherwise the code lasts two seconds.
	piDeviceHold := filepath.Join(tmp, "pi-device-hold")
	deviceWait := "if [ -e " + piDeviceHold + " ]; then while [ -e " + piDeviceHold + " ] && kill -0 " + strconv.Itoa(os.Getpid()) + " 2>/dev/null; do sleep 0.1; done; else sleep 2; fi"
	if os.Getenv("BROWSER_HOST_HOLD_PI_DEVICE") == "1" {
		// Layout cases need a persistent native device-code state. The loop
		// also ends when this host exits, even after forced test teardown.
		deviceWait = "while kill -0 " + strconv.Itoa(os.Getpid()) + " 2>/dev/null; do sleep 0.1; done"
	}
	fakeScript := `#!/bin/sh
case "$6" in
 status) state=$(cat "` + piStateFile + `"); printf '{"type":"status","state":"%s"}\n' "$state" ;;
 login) printf '%s\n' '{"type":"device_code","verificationUri":"https://auth.openai.com/codex/device","userCode":"ABCD-1234"}'; ` + deviceWait + `; if [ "$(cat "` + piStateFile + `")" = usable ]; then printf '%s\n' '{"type":"completed"}'; else printf '%s\n' '{"type":"unknown"}'; fi ;;
esac
`
	if e := os.WriteFile(fakeNode, []byte(fakeScript), 0700); e != nil {
		log.Fatal(e)
	}
	identities := []gateway.Identity{{Provider: "github", Subject: "42", UID: 1001, Username: "alice", Socket: "/run/open-habitat/users/alice/daemon.sock"}, {Provider: "github", Subject: "43", UID: 1002, Username: "bob", Socket: "/run/open-habitat/users/bob/daemon.sock"}}
	localSignIn := os.Getenv("BROWSER_HOST_LOCAL_SIGN_IN") == "1"
	oidcSignIn := os.Getenv("BROWSER_HOST_OIDC_SIGN_IN") == "1"
	if localSignIn {
		identities[0] = gateway.Identity{Provider: "local", Subject: fixtureLocalSubject, UID: 1001, Username: "alice-habitat", Socket: "/run/open-habitat/users/alice-habitat/daemon.sock"}
	}
	var scenario atomic.Value
	scenario.Store("ready")
	var snapshotHeld snapshotHold
	var steerHeld steerHold
	var aiMissing sync.Map
	fakePiScenario := filepath.Join(tmp, "fakepi-scenario")
	// The pi-snapshots scenario runs the recorder's module with this node,
	// from this checkout (snapshots.go).
	_ = os.WriteFile(filepath.Join(tmp, "fakepi-node"), []byte(nativeNode), 0600)
	_ = os.WriteFile(filepath.Join(tmp, "fakepi-repo"), []byte(repoRoot), 0600)
	if story {
		if e := os.WriteFile(filepath.Join(tmp, storyFile), []byte("readme"), 0600); e != nil {
			log.Fatal(e)
		}
	}
	var clock atomic.Int64
	var localSeconds atomic.Int64
	now := func() time.Time {
		return time.Now().Add(time.Duration(clock.Load())*time.Hour + time.Duration(localSeconds.Load())*time.Second)
	}
	var oidcFixture *testoidc.Provider
	oidcGitHub := os.Getenv("BROWSER_HOST_OIDC_GITHUB")
	if oidcSignIn {
		oidcFixture = testoidc.New("", now)
		defer oidcFixture.Server.Close()
		if oidcGitHub == "fresh" {
			identities[0].Provider = subject.ProviderOIDC
			identities[0].Subject = subject.NewOIDC(oidcFixture.Issuer, "synthetic-subject")
		}
	}
	paths := map[string]string{}
	histories := map[string]string{}
	peers := map[string]int{}
	var servers []*http.Server
	var attempts []*atomic.Value
	var clearAuth []func()
	var subscriptionControl http.HandlerFunc
	var devices []*daemon.PiDevice
	var configs []transport.Config
	var experimentalAgent *http.Client
	var trusters []func(*http.Request) bool
	var conversationHandlers []*atomic.Value
	var conversationFactories []func() (http.Handler, context.CancelFunc)
	var conversationCancels []context.CancelFunc
	// Each user's tab reports live only in their daemon's memory, so a new
	// synthetic daemon incarnation starts without them.
	var activeDeviceResets []func()
	defer func() {
		for _, cancel := range conversationCancels {
			cancel()
		}
	}()
	var cloneCalls atomic.Int64
	planTargets := map[string]*daemon.CloneJobs{}
	// The synthetic Soniox lives on this host's origin, known once the
	// listener is up.
	var sonioxBase atomic.Pointer[string]
	soniox := newSonioxFake(func() string { return *sonioxBase.Load() })
	brave := newBraveFake(func() string { return *sonioxBase.Load() })
	nativeSearch := nativeSearchList(tmp)
	seedTargets := map[string]*daemon.PiDevice{}
	var seedFail atomic.Bool
	var busyMu sync.Mutex
	var busy []*exec.Cmd
	defer func() {
		busyMu.Lock()
		defer busyMu.Unlock()
		for _, p := range busy {
			_ = p.Process.Kill()
			_ = p.Wait()
		}
	}()
	defer func() {
		for _, srv := range servers {
			_ = srv.Close()
		}
	}()
	gitProgram := filepath.Join(tmp, "synthetic-git")
	gitScript := `#!/bin/sh
if [ -n "${HABITAT_GH_PROGRAM:-}" ]; then
  [ "$HOME" = /dev/null ] && [ "$GIT_CONFIG_GLOBAL" = /dev/null ] || exit 1
  [ "$2" = credential.helper= ] && [ "$9" = -c ] || exit 1
  helper=${4#*=!}
  result=$(printf 'protocol=https\nhost=github.com\n\n' | /bin/sh -c "$helper get") || exit 1
  case "$result" in *password=fixture*) ;; *) exit 1 ;; esac
  shift 10
fi
if [ "$1" = clone ]; then
  # clone --progress --config openhabitat.managedClone=true [--filter=blob:none] -- <url> .
  n=0
  for a; do n=$((n+1)); [ "$n" -eq $(($#-1)) ] && url=$a; done
  /usr/bin/git init -q . || exit 1
  /usr/bin/git remote add origin "$url" || exit 1
  /usr/bin/git config openhabitat.managedClone true || exit 1
  printf 'remote: https://host:secret@invalid.example/private\rReceiving objects: 22%% (1/4), 1.25 MiB\r' >&2
  # /fixture/clone: fail-once ends this clone as GitHub cutting the
  # connection; hold keeps it receiving until the marker is removed.
  if rm "__CTL__/clone-fail-once" 2>/dev/null; then
    printf 'Receiving objects: 31%% (2/4), 12.50 MiB\rfatal: early EOF\n' >&2
    exit 128
  fi
  if [ -e "__CTL__/clone-hold" ]; then
    printf 'Receiving objects: 14%% (1/4), 120.00 MiB\r' >&2
    while [ -e "__CTL__/clone-hold" ]; do sleep 1; done
  fi
  # A successful empty repository has neither refs nor an index.
  case "$url" in */last.git) exit 0 ;; esac
  sleep 0.2
  printf 'Updating files: 100%% (4/4)\n' >&2
  printf '%s\n' "$url" > .git/origin
  printf 'synthetic\n' > README.md
  : > .git/synthetic-head
  exit 0
fi
if [ ! -e .git/synthetic-head ]; then exec /usr/bin/git "$@"; fi
if [ "$1" = -c ]; then shift 2; fi
case "$1" in
 rev-parse) test -d .git || exit 1; if [ "$2" = --verify ]; then test -e .git/synthetic-head || exit 1; printf '0123456789abcdef0123456789abcdef01234567\n'; else printf 'true\n'; fi ;;
 for-each-ref) test -e .git/synthetic-head && printf 'refs/heads/main\n'; exit 0 ;;
 remote) cat .git/origin ;;
 config) cat .git/origin ;;
 status) test -d .git ;;
 *) exit 1 ;;
esac
`
	if e := os.WriteFile(gitProgram, []byte(strings.ReplaceAll(gitScript, "__CTL__", tmp)), 0700); e != nil {
		log.Fatal(e)
	}
	// The broker is made after the daemons that read its rules.
	var rulesBroker atomic.Pointer[fixtureBroker]
	readRules := func() (siterules.Snapshot, error) {
		if b := rulesBroker.Load(); b != nil {
			return b.ReadSiteRulesSnapshot()
		}
		return siterules.Snapshot{}, nil
	}
	newAttemptDevice := func() *daemon.PiDevice {
		return &daemon.PiDevice{Home: tmp, Node: fakeNode, Entry: "/synthetic/entry", Manifest: "/synthetic/manifest", SiteRules: readRules}
	}
	var pinCatalog *integrations.Catalog
	for _, m := range identities {
		home := filepath.Join(tmp, m.Username)
		daemon.FixtureSetHomeRules(home, readRules)
		if e := os.MkdirAll(filepath.Join(home, "src"), 0700); e != nil {
			log.Fatal(e)
		}
		bin := filepath.Join(home, ".local", "bin")
		if e := os.MkdirAll(bin, 0700); e != nil {
			log.Fatal(e)
		}
		if e := os.WriteFile(filepath.Join(bin, "agent-probe"), []byte("#!/bin/sh\nprintf '%s\\n' '"+m.Username+"'\n"), 0700); e != nil {
			log.Fatal(e)
		}
		// Synthetic Taskfleet: unavailable until /fixture/taskfleet writes runs.
		if e := os.WriteFile(filepath.Join(bin, "taskfleet"), []byte(fakeTaskfleet), 0700); e != nil {
			log.Fatal(e)
		}
		// The shell's prompt names the invented identity, not the test's user.
		if e := os.WriteFile(filepath.Join(home, ".bash_profile"), []byte("PS1='\\[\\e[1;32m\\]"+m.Username+"@open-habitat-lab\\[\\e[0m\\]:\\[\\e[1;34m\\]\\w\\[\\e[0m\\]\\$ '\nexport HISTFILE=/dev/null\n"), 0600); e != nil {
			log.Fatal(e)
		}
		if !resume {
			for _, name := range []string{"git-project", "ordinary-dir", "without-metadata"} {
				if e := os.Mkdir(filepath.Join(home, "src", name), 0700); e != nil {
					log.Fatal(e)
				}
			}
			_ = os.Mkdir(filepath.Join(home, "src", "git-project", ".git"), 0700)
			// A file for conversation links, independent of code-server availability.
			_ = os.MkdirAll(filepath.Join(home, "src", "git-project", "cmd"), 0700)
			_ = os.WriteFile(filepath.Join(home, "src", "git-project", "cmd", "main.go"), []byte("package main\n\nfunc main() {\n\tprintln(\"hei\")\n}\n"), 0600)
			writePreviewFixtures(filepath.Join(home, "src", "git-project", "cmd"))
		}
		sessionRoot := filepath.Join(home, ".pi", "agent", "sessions")
		if e := os.MkdirAll(sessionRoot, 0700); e != nil {
			log.Fatal(e)
		}
		historyPath := filepath.Join(sessionRoot, "synthetic.jsonl")
		histories[m.Username] = historyPath
		if !resume {
			if e := seedBrowserHistory(historyPath, filepath.Join(home, "src", "ordinary-dir"), 251); e != nil {
				log.Fatal(e)
			}
		}
		if lab && !resume {
			seed := seedLab
			if story && m.Username == "alice" {
				seed = seedReadmeStory
			}
			if e := seed(home); e != nil {
				log.Fatal(e)
			}
		}
		path := filepath.Join(tmp, m.Username+".sock")
		ln, e := listenFixtureSocket(path, resume)
		if e != nil {
			log.Fatal(e)
		}
		defer ln.Close()
		paths[m.Socket] = path
		peers[path] = m.UID
		cfg := transport.Config{GatewayUID: uid, UID: uid, Username: u.Username, Home: u.HomeDir, Socket: "/run/open-habitat/users/" + u.Username + "/daemon.sock", Provider: m.Provider, Subject: m.Subject}
		discover := func(transport.Config) daemon.Discovery {
			switch scenario.Load().(string) {
			case "empty":
				return daemon.Discovery{State: "empty"}
			case "missing":
				return daemon.Discovery{State: "missing"}
			case "error":
				return daemon.Discovery{State: "error"}
			case "partial":
				return daemon.Discovery{State: "partial", Entries: []daemon.Workspace{{Name: "git-project", Kind: "git_main_worktree", Metadata: "error"}, {Name: "uncertain", Kind: "unknown", Metadata: "error"}}}
			}
			if lab || scenario.Load() == "pi-onboarding" {
				return daemon.DiscoverFixtureRoot(home, uid)
			}
			names := []string{"git-project", "ordinary-dir", "without-metadata"}
			entries := []daemon.Workspace{}
			for _, n := range names {
				if _, e := os.Stat(filepath.Join(home, "src", n)); e == nil {
					k := "directory"
					if n == "git-project" {
						k = "git_main_worktree"
					}
					entries = append(entries, daemon.Workspace{Name: n, Kind: k, Metadata: "absent"})
				}
			}
			return daemon.Discovery{State: "present", Entries: entries}
		}
		ghProgram := filepath.Join(tmp, "synthetic-gh-"+m.Username)
		ghScript := `#!/bin/sh
row() { printf '{"name":"%s","full_name":"%s/%s","private":%s,"description":%s,"pushed_at":%s,"html_url":"https://github.com/%s/%s","size":%s,"default_branch":"main","owner":{"login":"%s","type":"%s"}}' "$2" "$1" "$2" "$3" "$4" "$5" "$1" "$2" "$6" "$1" "$7"; }
if [ "$2" = --include ]; then
  case "$5" in
   /repos/fixture/*|/repos/public-org/*) owner="${5#/repos/}"; owner="${owner%%/*}"; name="${5##*/}"
     printf 'HTTP/2.0 200 OK\r\nContent-Type: application/json\r\n\r\n'
     row "$owner" "$name" false '"Synthetic lookup"' '"2026-10-01T10:00:00Z"' 2048 User; printf '\n' ;;
   *) printf 'HTTP/2.0 404 Not Found\r\nContent-Type: application/json\r\n\r\n{"message":"Not Found"}\n'; exit 1 ;;
  esac
  exit 0
fi
` + storyGitHub(story, m.Subject, m.Username) + `case "$4" in
 /user) printf '{"id":` + m.Subject + `,"login":"fixture","name":"Fixture Person"}\n' ;;
 /user/emails*) exit 1 ;;
 /user/repos*)
   case "$4" in
    *page=1\&*)
      printf '['
      row fixture first false '"Synthetic first"' '"2026-09-28T12:00:00Z"' 12 User
      printf ','; row fixture second true '"Synthetic second"' null 640000 User
      i=1
      while [ "$i" -le 48 ]; do
        printf ','; row fixture "$(printf 'repo%03d' "$i")" false null null 1 User
        i=$((i+1))
      done
      printf ','; row fixture last false null '"2025-01-01T00:00:00Z"' 1 User
      printf ','; row fixture older false null null 1 User
      printf ','; row synthetic-org org-tool true '"Organisation repository"' '"2026-09-20T09:00:00Z"' 4096 Organization
      printf ']\n' ;;
    *) printf '[]\n' ;;
   esac ;;
 /repos/fixture/*) name="${4##*/}"; printf '{"name":"%s","full_name":"fixture/%s","clone_url":"https://github.com/fixture/%s.git","owner":{"login":"fixture"}}\n' "$name" "$name" "$name" ;;
 *) exit 1 ;;
esac
`
		if m.Username == "bob" {
			ghScript = strings.ReplaceAll(ghScript, "first", "bob-only")
		}
		if e := os.WriteFile(ghProgram, []byte(ghScript), 0700); e != nil {
			log.Fatal(e)
		}
		mux := http.NewServeMux()
		trusted := func(r *http.Request) bool { return r.Context().Value("peer") == uid }
		device := newAttemptDevice()
		status := func(ctx context.Context) string {
			if gone, _ := aiMissing.Load(m.Username); gone == true {
				return "missing"
			}
			if scenario.Load() == "pi-onboarding" {
				return device.StatusContext(ctx)
			}
			if scenario.Load() == "pi-blocked" {
				return "missing"
			}
			return "usable"
		}
		githubHost := fixtureGitHubCodeHost(home, repoRoot, cfg.Provider)
		var renewal *nativegh.CodeHost
		if githubHost != nil {
			mux.Handle(daemon.RepoCatalogPath, daemon.LocalGitHubCatalog(cfg, trusted, githubHost))
			mux.Handle(daemon.RepoLookupPath, daemon.LocalGitHubLookup(cfg, trusted, githubHost))
		} else {
			mux.Handle(daemon.RepoCatalogPath, daemon.RepoCatalogHandlerWithFixtureGH(cfg, trusted, ghProgram, home))
			if oidcGitHub == "migrated" && cfg.Subject == "42" {
				program := filepath.Join(repoRoot, "test/browser-host/gh-fixture.sh")
				if err := seedMigratedGitHub(home); err != nil {
					log.Fatal(err)
				}
				migrated := nativegh.NewFixtureCodeHost(home, program)
				adapter, err := nativegh.New(home, cfg.Subject, nil, nil)
				if err != nil {
					log.Fatal(err)
				}
				migrated.SetSiteAdapter(adapter)
				mux.Handle(daemon.RepoLookupPath, daemon.RepoLookupHandlerWithFixtureGH(cfg, trusted, program, home, migrated))
				renewal = migrated
			} else {
				mux.Handle(daemon.RepoLookupPath, daemon.RepoLookupHandlerWithFixtureGH(cfg, trusted, ghProgram, home))
			}
		}
		mux.Handle(daemon.GitIdentityPath, daemon.GitIdentityHandlerWithFixturePrograms(cfg, trusted, home, ghProgram, "/usr/bin/git"))
		if giteaServer != nil {
			if e := giteaFixtureHome(home, giteaServer); e != nil {
				log.Fatal(e)
			}
		}
		if gitlabServer != nil {
			if e := gitlabFixtureHome(home, gitlabServer); e != nil {
				log.Fatal(e)
			}
		}
		catalogOptions := []integrations.Option{
			integrations.WithMailAccounts(func() bool { return siterules.MailAccountsAllowed(readRules()) }),
			integrations.WithMicrosoftCeiling(func() siterules.MicrosoftLevel { return siterules.MicrosoftCeiling(readRules()) }),
			integrations.WithGitHubCodeHost(githubHost),
		}
		if renewal != nil {
			catalogOptions = append(catalogOptions, daemon.GitHubRenewalOption(cfg.Provider, renewal))
		}
		nativePin := m.Subject == identities[0].Subject && microsoftPinFixtureEnabled()
		catalog, forges := fixtureIntegrations(home, repoRoot, self, giteaServer, gitlabServer, nativePin, catalogOptions...)
		handler := daemon.SnapshotHandlerWithNativeRootAndForges(cfg, func(r *http.Request) bool { return r.Context().Value("peer") == uid }, discover, home, forges)
		cloneJobs := daemon.NewCloneJobsWithFixturePrograms(context.Background(), cfg, trusted, home, ghProgram, gitProgram).WithForges(forges).WithLocalGitHub(githubHost)
		planTargets[m.Subject] = cloneJobs
		clones := cloneJobs.Handler()
		mux.Handle(daemon.RepoClonesPath, http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			if r.Method == http.MethodPost {
				cloneCalls.Add(1)
			}
			clones.ServeHTTP(w, r)
		}))
		mux.Handle(daemon.RepoCloneEventsPath, cloneJobs.Events())
		mux.Handle(daemon.RepoObservePath, daemon.RepoObserveHandlerWithFixtureGit(cfg, trusted, home, gitProgram, cloneJobs))
		mux.Handle("GET /api/v1/onboarding/pi/status", daemon.PiStatusHandler(cfg, trusted, status))
		credentialDevice := &daemon.PiDevice{Home: home, Node: nativeNode, Entry: filepath.Join(nativePkg, "dist/index.js"), Manifest: filepath.Join(nativePkg, "package.json"), FixtureHome: true, SiteRules: readRules}
		if mode := os.Getenv("BROWSER_HOST_DEFAULT_UPDATE"); mode != "" {
			if err := defaultModelUpdateFixture(credentialDevice, mode); err != nil {
				log.Fatal(err)
			}
			catalogHandler, stop := daemon.PiModelsHandler(context.Background(), cfg, trusted, credentialDevice)
			defer stop()
			mux.Handle("/api/v1/pi/models", catalogHandler)
		} else if os.Getenv("BROWSER_HOST_CONTEXT_CATALOG") == "1" {
			catalogHandler, stop, err := contextCatalogFixture(cfg, trusted, home)
			if err != nil {
				log.Fatal(err)
			}
			defer stop()
			mux.Handle("/api/v1/pi/models", catalogHandler)
		} else {
			mux.Handle("/api/v1/pi/models", piModelsFixture(home, trusted, readRules))
		}
		mux.Handle(daemon.PiModelListPath, modelListFixture(home, trusted))
		seedTargets[m.Subject] = credentialDevice
		attachmentCfg := cfg
		attachmentCfg.Home = home
		attachments := daemon.AttachmentsHandler(attachmentCfg, trusted)
		mux.Handle(daemon.AttachmentsPath, attachments)
		mux.Handle(daemon.AttachmentsPath+"/", attachments)
		credentialHandler := daemon.PiCredentialsHandler(cfg, trusted, credentialDevice)
		for _, path := range daemon.PiCredentialPaths(daemon.PiCredentialsPath) {
			mux.Handle(path, credentialHandler)
		}
		// The gateway's own request giving the site key to a joined person,
		// decided by the same native Pi helper under Pi's lock.
		mux.Handle(daemon.SiteKeyPath, daemon.SiteKeyHandler(cfg, trusted, credentialDevice))
		speechCfg := cfg
		speechCfg.Home = home
		// The real handler and Pi's own SettingsManager, as with the keys above.
		mux.Handle(daemon.RecapSettingsPath, daemon.RecapSettingsHandler(speechCfg, trusted, credentialDevice))
		daemon.NewSpeechWithFixtureEndpoints(speechCfg, trusted, soniox.endpoints, soniox.client()).Mount(mux)
		// The real search key routes against the synthetic Brave, with the
		// search extension's own list of providers that search by themselves.
		daemon.NewWebSearchWithFixture(speechCfg, trusted, brave.endpoint, brave.client(), nativeSearch).Mount(mux)
		brave.homes[m.Username] = home
		// The daemon's real availability handler, without an installed Claude runtime.
		mux.Handle("/api/v1/pi/claude-login", daemon.ClaudeLoginHandler(cfg, trusted, credentialDevice))
		// The real Google plan sign-in through the pinned Pi, against a synthetic
		// Google token endpoint: no real sign-in happens.
		googleStub := filepath.Join(repoRoot, "internal/daemon/pi-device-test/google-fetch-stub.mjs")
		mux.Handle("/api/v1/pi/google-login", daemon.GoogleLoginHandlerWithFixture(cfg, trusted, credentialDevice, googleStub))

		attempt := &atomic.Value{}
		current := &atomic.Value{}

		clear := func() { current.Load().(*daemon.ConversationController).ClearPiAuthFailures() }
		attempt.Store(daemon.PiAttemptHandler(cfg, trusted, device, clear))
		clearAuth = append(clearAuth, clear)
		attempts = append(attempts, attempt)
		devices = append(devices, device)
		configs = append(configs, cfg)
		trusters = append(trusters, trusted)
		mux.HandleFunc("/api/v1/onboarding/pi/attempt", func(w http.ResponseWriter, r *http.Request) {
			attempt.Load().(http.Handler).ServeHTTP(w, r)
		})
		// The fixture can replace the daemon incarnation between browser cases.
		conversationRuntime := &core.PiRuntimeConfig{Node: self, Entry: "/synthetic/pi/dist/index.js", Manifest: "/synthetic/pi/package.json"}
		testSubscriptions := m.Username == "alice" && os.Getenv("BROWSER_HOST_SUBSCRIPTIONS") == "1"
		var subscriptionMode atomic.Value
		if testSubscriptions {
			subscriptionMode.Store("")
			var closeFixture func()
			var providerControl http.HandlerFunc
			var err error
			conversationRuntime, closeFixture, providerControl, err = subscriptionFixture(home, nativeNode, nativePkg)
			if err != nil {
				log.Fatal(err)
			}
			defer closeFixture()
			subscriptionControl = func(w http.ResponseWriter, r *http.Request) {
				switch action := r.URL.Query().Get("action"); action {
				case "on", "off", "release-mode":
					if action == "release-mode" {
						action = ""
					}
					subscriptionMode.Store(action)
					current.Load().(*daemon.ConversationController).FixtureSnapshotNotice()
					w.WriteHeader(204)
				default:
					providerControl(w, r)
				}
			}
			serveSubscriptions := http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
				current.Load().(*daemon.ConversationController).WorkspaceSubscriptions().ServeHTTP(w, r)
			})
			mux.Handle(daemon.WorkspaceSubscriptionsPath, serveSubscriptions)
			mux.Handle(daemon.WorkspaceSubscriptionsPath+"/", serveSubscriptions)
		}
		newConversations := func() (http.Handler, context.CancelFunc) {
			ctx, cancel := context.WithCancel(context.Background())
			c := daemon.ConversationHandlerWithFixtureRuntime(ctx, cfg, trusted, status, home, conversationRuntime)
			if testSubscriptions {
				c.FixtureSetSubscriptionMode(func() string { return subscriptionMode.Load().(string) })
			}
			c.FixtureSetCatalogModel(func(provider, id, thinking string) (string, bool, error) {
				if provider == "openai-codex" && id == handoffFixtureModel {
					return "GPT-6 Astra", scenario.Load() != "handoff-model-removed", nil
				}
				return id, true, nil
			})
			c.FixtureSetSiteRules(readRules)
			c.FixtureSetAIAlternative(func(l siterules.AI) string {
				if l.Off("openai-codex", false) == "" {
					return "openai-codex/gpt-6-luna"
				}
				return ""
			})
			c.FixtureSetMultiplayerModel("gpt-example")
			c.FixtureSetAGY(filepath.Join(repoRoot, "test", "fixtures", "fake-acp.py"))
			subject := cfg.Subject
			c.FixtureSetLiveLimits(func() ([]byte, error) { return liveFixture.file(subject) })
			c.FixtureWatchUpgradeNotice(ctx, upgradeFixture.read)
			// Only the recap scenarios' fake Pi can make a recap; elsewhere a
			// restarted daemon would only start Pis the cases do not expect.
			if name, _ := scenario.Load().(string); name == "pi-recap" || name == "pi-recap-unsupported" || name == "pi-recap-failing" {
				c.FixtureSetRecapIdleDelay(600 * time.Millisecond)
				c.FixtureRecapResting(ctx)
			}
			return c, cancel
		}
		conversations, cancel := newConversations()
		if !resume && m.Username == "alice" && os.Getenv("BROWSER_HOST_SCHEDULE_CONTINUATION") == "1" {
			if _, err := conversations.(*daemon.ConversationController).FixtureSeedScheduleContinuation(); err != nil {
				log.Fatal(err)
			}
		}
		current.Store(conversations)
		conversationHandlers = append(conversationHandlers, current)
		conversationCancels = append(conversationCancels, cancel)
		conversationFactories = append(conversationFactories, newConversations)
		serveConversation := http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			current.Load().(http.Handler).ServeHTTP(w, r)
		})
		fixtureWorkspaceCfg := cfg
		fixtureWorkspaceCfg.Home = home // All workspace writes in the browser host stay in its disposable home.
		mux.Handle(daemon.WorkspaceGitPath, daemon.WorkspaceGitHandler(fixtureWorkspaceCfg, trusted))
		mux.Handle(daemon.WorkspaceGitFetchPath, daemon.WorkspaceGitFetchHandler(fixtureWorkspaceCfg, trusted, forges))
		mux.HandleFunc(daemon.AccountPreferencesPath, func(w http.ResponseWriter, r *http.Request) {
			current.Load().(*daemon.ConversationController).AccountPreferences(fixtureWorkspaceCfg, trusted).ServeHTTP(w, r)
		})
		if m.Username == "alice" {
			var err error
			agentRoutes := http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
				current.Load().(*daemon.ConversationController).FixtureAgentHandler(fixtureWorkspaceCfg).ServeHTTP(w, r)
			})
			experimentalAgent, err = experimentalAgentClient(home, fixtureWorkspaceCfg, agentRoutes, resume)
			if err != nil {
				log.Fatal(err)
			}
		}
		// The real handler and the system's own ssh-keygen and age-keygen,
		// writing only into the disposable home.
		mux.Handle(daemon.AccountKeysPath, daemon.AccountKeysHandlerWithFixtureTools(fixtureWorkspaceCfg, trusted, "/usr/bin/ssh-keygen", "/usr/bin/age-keygen"))
		mux.Handle(daemon.FirstRoutePath, daemon.FirstRouteHandler(fixtureWorkspaceCfg, trusted))
		activeDevice := &atomic.Value{}
		resetActiveDevice := func() { activeDevice.Store(daemon.ActiveDeviceHandler(fixtureWorkspaceCfg, trusted)) }
		resetActiveDevice()
		activeDeviceResets = append(activeDeviceResets, resetActiveDevice)
		mux.Handle(daemon.ActiveDevicePath, http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			activeDevice.Load().(http.Handler).ServeHTTP(w, r)
		}))
		serveReadPositions := http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			current.Load().(*daemon.ConversationController).FixtureReadPositions().ServeHTTP(w, r)
		})
		mux.Handle(daemon.ReadPositionsPath, serveReadPositions)
		mux.Handle(daemon.ReadPositionsPath+"/", serveReadPositions)
		mux.Handle(daemon.AgentInstructionsPath, daemon.AgentInstructionsHandler(fixtureWorkspaceCfg, trusted))
		mux.Handle(daemon.StorageBreakdownPath, daemon.StorageBreakdownHandler(fixtureWorkspaceCfg, trusted))
		if _, own, e := newOwnMachinesHost(tmp, home, m.Username); e != nil {
			log.Fatal(e)
		} else {
			mux.Handle(daemon.OwnMachinesPath, daemon.OwnMachinesHandlerWithFixture(fixtureWorkspaceCfg, trusted, own))
		}
		mux.Handle(daemon.EditorFilesPrefix, http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			current.Load().(*daemon.ConversationController).EditorFiles().ServeHTTP(w, r)
		}))
		mux.Handle(daemon.FileViewPrefix, daemon.FileViewHandler(fixtureWorkspaceCfg, trusted))
		mux.Handle(daemon.WorkspaceFilesPath, daemon.WorkspaceFilesHandler(fixtureWorkspaceCfg, trusted))
		mux.Handle(daemon.WorkspaceFilePreviewPath, daemon.WorkspaceFilePreviewHandler(fixtureWorkspaceCfg, trusted))
		mux.Handle(daemon.WorkspaceFileTreePath, daemon.WorkspaceFileTreeHandler(fixtureWorkspaceCfg, trusted))
		mux.Handle(daemon.WorkspaceIconPath, daemon.WorkspaceIconHandler(fixtureWorkspaceCfg, trusted))
		mux.Handle(daemon.WorkspaceStartPageCheckPath, http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			current.Load().(*daemon.ConversationController).WorkspaceStartPageCheck().ServeHTTP(w, r)
		}))
		mux.Handle(daemon.WorkspaceStartPagePath, http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			current.Load().(*daemon.ConversationController).WorkspaceStartPage().ServeHTTP(w, r)
		}))
		mux.Handle(daemon.WorkspaceIconSuggestionsPath, http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			current.Load().(*daemon.ConversationController).WorkspaceIconSuggestions().ServeHTTP(w, r)
		}))
		mux.Handle(daemon.WorkspaceCommandsPath, http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			current.Load().(*daemon.ConversationController).WorkspaceCommands().ServeHTTP(w, r)
		}))
		// Real shells: tmux and bash run as the test's own UID in the invented
		// home, on a tmux server that ends with this host.
		daemon.MountTerminalFixture(context.Background(), mux, fixtureWorkspaceCfg, trusted, filepath.Join(tmp, "tmux-"+m.Username), diagnostic.New(os.Stderr, "daemon").With("user", cfg.Username, "component", "terminal"))
		mux.Handle(daemon.WorkspacePath, http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			daemon.WorkspaceHandlerWithArchive(fixtureWorkspaceCfg, trusted, current.Load().(*daemon.ConversationController)).ServeHTTP(w, r)
		}))
		mux.Handle("/api/v1/conversations", serveConversation)
		mux.Handle("/api/v1/conversations/", serveConversation)
		// Scheduled runs (scheduled-agent-runs): the real handler of the
		// current incarnation, like the conversations it starts.
		serveSchedules := http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			current.Load().(*daemon.ConversationController).SchedulesHandler().ServeHTTP(w, r)
		})
		mux.Handle(daemon.SchedulesPath, serveSchedules)
		mux.Handle(daemon.SchedulesPath+"/", serveSchedules)
		mux.Handle("/api/v1/events", http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			if scenario.Load() != "ready" && scenario.Load() != "pi-deltas" && scenario.Load() != "pi-typed" && scenario.Load() != "pi-visual-hold" && scenario.Load() != "pi-no-reply" && scenario.Load() != "pi-auth-failure" && scenario.Load() != "pi-server-model-key-refused" && scenario.Load() != "pi-model-unsupported" && scenario.Load() != "pi-recap" && scenario.Load() != "pi-recap-unsupported" && scenario.Load() != "pi-recap-failing" && scenario.Load() != "pi-rewind" && scenario.Load() != "pi-reload" && scenario.Load() != "pi-snapshots" && scenario.Load() != "pi-slow-start" && scenario.Load() != "pi-hold-start" && scenario.Load() != "pi-start-fail" && scenario.Load() != "pi-slow-intake" {
				http.NotFound(w, r) // Fault scenarios exercise the HTTP fallback.
				return
			}
			current.Load().(*daemon.ConversationController).FixtureEvents().ServeHTTP(w, r)
		}))
		fileOffers := daemon.FileOffersHandler(fixtureWorkspaceCfg, trusted)
		mux.Handle(daemon.FileOffersPath, fileOffers)
		mux.Handle(daemon.FileOffersPath+"/", fileOffers)
		if viewsMode {
			views := daemon.ViewsHandler(fixtureWorkspaceCfg, trusted)
			mux.Handle(daemon.ViewsPath, views)
			mux.Handle(daemon.ViewsPath+"/", views)
			mux.Handle(daemon.ViewExportPrefix, daemon.ViewExportHandler(fixtureWorkspaceCfg, trusted))
			outputs := http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
				current.Load().(*daemon.ConversationController).OutputHandler(fixtureWorkspaceCfg, trusted).ServeHTTP(w, r)
			})
			mux.Handle(daemon.OutputOffersPath, outputs)
			mux.Handle(daemon.OutputVersionsPath, outputs)
		}
		// The person's server browser: a stand-in host (browser.go), or the
		// real one where BROWSER_HOST_REAL_BROWSER names Xvnc and Chrome.
		daemon.MountBrowserFixture(context.Background(), mux, fixtureWorkspaceCfg, trusted, daemon.BrowserFixture{
			Dir: filepath.Join(tmp, "browser-"+m.Username), Start: newBrowserStart(tmp, m.Username), Installed: func() bool { return !browserRuntimeMissing.Load() },
			Policy: func() (siterules.BrowserMode, bool) {
				browser, _, _, known := siterules.ToolRules(readRules())
				return browser, known
			},
		}, diagnostic.New(os.Stderr, "daemon").With("user", cfg.Username, "component", "browser"))
		if editorMode {
			editorDir := filepath.Join(tmp, "editor-"+filepath.Base(home))
			daemon.MountEditorFixture(editorCtx, mux, fixtureWorkspaceCfg, trusted, editorDir, os.Getenv("BROWSER_HOST_CODE_SERVER"), os.Getenv("BROWSER_HOST_CODE_SERVER_EXTENSIONS"), startFakeEditor, diagnostic.New(os.Stderr, "daemon").With("user", cfg.Username), readRules)
		}
		mux.Handle("/api/v1/agents/", daemon.HistoryHandlerWithNativeRoot(cfg, trusted, home))
		mux.Handle(daemon.SearchPath, daemon.SearchHandlerWithNativeRoot(cfg, trusted, home))
		mux.Handle(daemon.ContextDetailPattern, daemon.ContextDetailHandlerWithNativeRoot(cfg, trusted, credentialDevice, home))
		mux.Handle("/api/v1/content/", daemon.HistoryHandlerWithNativeRoot(cfg, trusted, home))
		if nativePin {
			// The native socket bind briefly changes the process umask.
			// Start only one real slot, after creating both fixture homes.
			pinCatalog = catalog
		} else {
			catalog.Start(context.Background())
		}
		integrationRoutes := catalog.Handler(func(r *http.Request) bool {
			return trusted(r) && r.Host == "unix" && r.ProtoMajor == 1 && r.ProtoMinor == 1
		})
		mux.Handle(integrations.MicrosoftPinPath, daemon.MicrosoftPinHandler(fixtureWorkspaceCfg, trusted, catalog))
		for _, path := range []string{integrations.ListPath, integrations.AccountsPath, integrations.LoginPath, integrations.GiteaPath, integrations.GiteaReposPath, integrations.GitLabPath, integrations.GitLabReposPath, integrations.GitLabTokensPath, integrations.FilesPath, integrations.GitHubPath} {
			mux.Handle(path, integrationRoutes)
		}
		mux.Handle(daemon.SnapshotPath, http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			snapshotHeld.extendWriteDeadline(w)
			switch scenario.Load().(string) {
			case "malformed":
				w.Header().Set("Content-Type", "application/json")
				fmt.Fprint(w, `{"schema_version":1}`)
				return
			case "oversize":
				w.Header().Set("Content-Type", "application/json")
				fmt.Fprint(w, strings.Repeat("x", 65537))
				return
			case "delay":
				time.Sleep(650 * time.Millisecond)
			case "ready", "pi-deltas", "pi-typed", "pi-visual-hold", "pi-no-reply", "pi-auth-failure", "pi-server-model-key-refused", "pi-model-unsupported", "pi-recap", "pi-recap-unsupported", "pi-recap-failing", "pi-rewind", "pi-reload", "pi-snapshots", "pi-slow-start", "pi-hold-start", "pi-start-fail", "pi-slow-intake":
				current.Load().(*daemon.ConversationController).FixtureSnapshotWithForges(forges).ServeHTTP(w, r)
				return

			}
			handler.ServeHTTP(w, r)
		}))
		// Match the production daemon's response deadline. A deadline-free lab
		// hid lost creation replies when native Pi startup exceeded five seconds.
		logged := daemon.RequestLog(diagnostic.New(os.Stderr, "daemon").With("user", cfg.Username), trusted, mux)
		srv := &http.Server{Handler: logged, WriteTimeout: 5 * time.Second, ConnContext: func(ctx context.Context, c net.Conn) context.Context {
			uc, ok := c.(*net.UnixConn)
			if !ok {
				return ctx
			}
			got, e := daemon.PeerUID(uc)
			if e != nil {
				return ctx
			}
			return context.WithValue(ctx, "peer", int(got))
		}}
		servers = append(servers, srv)
		go srv.Serve(ln)
		// The person's guest socket (ADR 0038): the daemon's real guest route
		// table, reached only by the gateway when another person participates
		// in one of this person's conversations. Only the gateway dials it.
		guestPath := filepath.Join(tmp, m.Username+"-guest.sock")
		gln, e := listenFixtureSocket(guestPath, resume)
		if e != nil {
			log.Fatal(e)
		}
		defer gln.Close()
		paths[filepath.Join(filepath.Dir(m.Socket), "guest.sock")] = guestPath
		peers[guestPath] = m.UID
		guestSrv := &http.Server{WriteTimeout: 5 * time.Second, Handler: http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			current.Load().(*daemon.ConversationController).FixtureGuestHandler(func(*http.Request) bool { return true }).ServeHTTP(w, r)
		})}
		go guestSrv.Serve(gln)
	}
	// TLS is real at the gateway. Browser trusts only this ephemeral local certificate.
	ts := httptest.NewUnstartedServer(nil)
	_ = ts.Listener.Close()
	// BROWSER_HOST_EDGE puts a relay that a test can break (/fixture/edge)
	// on the public port, between the browser and the TLS gateway.
	var edge *edgeRelay
	public := listen
	if os.Getenv("BROWSER_HOST_EDGE") == "1" {
		listen = "127.0.0.1:0"
	}
	ts.Listener, e = net.Listen("tcp", listen)
	if e != nil {
		log.Fatal(e)
	}
	origin := "https://" + ts.Listener.Addr().String()
	if listen != public {
		ln, err := net.Listen("tcp", public)
		if err != nil {
			log.Fatal(err)
		}
		edge = newEdgeRelay(ln, ts.Listener.Addr().String())
		origin = "https://" + ln.Addr().String()
	}
	if localSignIn || oidcSignIn {
		origin = "https://localhost:" + strconv.Itoa(port)
	}
	editorOrigin, viewOrigin := "", ""
	if editorMode || viewsMode {
		// Same-site sibling hosts, as the installation's app and editor
		// hosts are; browsers resolve *.localhost to the loopback listener.
		domain := "oh.localhost"
		if d := os.Getenv("BROWSER_HOST_EDITOR_DOMAIN"); d != "" {
			domain = d // for browsers that resolve *.localhost differently
		}
		origin = "https://app." + domain + ":" + strconv.Itoa(port)
		if story {
			// The README story's pages show an installation's address: the
			// capture maps the standard port to this listener.
			origin = "https://app." + domain
		}
		if editorMode {
			editorOrigin = "https://oh-code-*." + domain
		}
		if viewsMode {
			viewOrigin = "https://oh-view-*." + domain
		}
	}
	sonioxBase.Store(&origin)
	serverResources := newServerResourcesFixture()
	serverResourcesHistory := newServerResourcesHistoryFixture()
	accountResources := newAccountResourcesFixture()
	var census censusFixture
	fixtureProvider := &provider{origin: origin}
	adminPath := filepath.Join(tmp, "administration.json")
	siteName := "Synthetic lab"
	if story {
		siteName = "Example Studio"
	}
	if err := os.WriteFile(adminPath, []byte(`{"version":1,"name":"`+siteName+`","administrators":["42"],"default_limit_bytes":8589934592}`), 0600); err != nil {
		log.Fatal(err)
	}
	broker := &fixtureBroker{identities: identities, created: map[string]bool{}, access: newFixtureAccess()}
	rulesBroker.Store(broker)
	var localBroker *localFixtureBroker
	gatewayBroker := gateway.Broker(broker)
	if localSignIn {
		localBroker = &localFixtureBroker{fixtureBroker: broker, now: now}
		gatewayBroker = localBroker
	}
	if oidcSignIn && oidcGitHub != "fresh" {
		broker.created["42"] = true
	}
	if oidcGitHub == "fresh" {
		broker.access.runtime[identities[0].Subject] = "admitted"
		broker.access.unbound[identities[0].Subject] = true
	}
	localRandom := &localFixtureRandom{}
	var currentAuth atomic.Pointer[gateway.Auth]
	// /fixture/upgrade replaces the served bundle and the gateway's version, as
	// a release switch does; the main loop reads both only when it restarts.
	var release atomic.Int32
	webDir := os.Args[1]
	var stopFollowing context.CancelFunc
	newProduct := func() http.Handler {
		version := "0.0.0-lab"
		if n := release.Load(); n > 0 {
			version += "." + strconv.Itoa(int(n))
		}
		cfg := gateway.OAuthConfig{ClientID: "fixture", ClientSecret: "fixture", Origin: origin, EditorOrigin: editorOrigin, ViewOrigin: viewOrigin, ViewLinkMaxDays: viewLinkDays, ViewInternalSharing: viewInternalSharing, CallbackURL: origin + "/auth/github/callback"}
		var provider gateway.Provider = fixtureProvider
		var random io.Reader
		if localSignIn {
			cfg.SignIn, cfg.ClientID, cfg.ClientSecret, cfg.CallbackURL = gateway.SignInLocal, "", "", ""
			provider, random = nil, localRandom
		}
		var oidcHTTP *http.Client
		if oidcFixture != nil {
			cfg.SignIn, cfg.ClientID, cfg.ClientSecret, cfg.CallbackURL = gateway.SignInOIDC, "", "", ""
			provider = nil
			cfg.OIDC = &gateway.OIDCConfig{Issuer: oidcFixture.Issuer, ClientID: testoidc.ClientID, ClientSecret: testoidc.ClientSecret, OrganisationRestricted: true}
			if oidcGitHub != "fresh" {
				cfg.OIDC.MigrationEmails = map[string]string{"42": "alice@example.invalid"}
			}
			oidcHTTP = oidcFixture.Client()
		}
		auth, err := gateway.NewAuth(cfg, gateway.AuthOptions{Multiplayer: true, ServerCensus: true, ServerCensusSiteFixture: census.enabled, ServerCensusSource: func(context.Context) (procreader.Snapshot, error) {
			if census.mode.Load() == 3 {
				return procreader.Snapshot{}, procreader.ErrUnavailable
			}
			return census.read(now()), nil
		}, IdentityFile: filepath.Join(tmp, "sign-in-identities.json"), OIDCHTTPClient: oidcHTTP, MessagingFixture: messaging, MicrosoftFixture: microsoftProtected.call, MicrosoftAppsFile: microsoftProtected.apps, ServerResourcesFixture: serverResources, ServerResourcesHistoryFixture: serverResourcesHistory, AccountResourcesFixture: accountResources, Version: version, ReleaseTransport: noFixtureReleases{}, Commit: strings.Repeat(strconv.Itoa(int(release.Load())%10), 40), Provider: provider, Random: random, Sink: sink{&scenario, planTargets, seedTargets, piStateFile, &seedFail}, Broker: gatewayBroker, AdminFile: adminPath, AuditDir: tmp, LocalFile: filepath.Join(tmp, "local-identities.json"), SiteKeyFile: filepath.Join(tmp, "site-ai-key.json"), SessionFile: filepath.Join(tmp, "sessions.json"), Now: now, SnapshotDial: func(ctx context.Context, p string) (net.Conn, error) {
			return (&net.Dialer{}).DialContext(ctx, "unix", paths[p])
		}, SnapshotPeerUID: func(c *net.UnixConn) int { return peers[c.RemoteAddr().String()] }})
		if err != nil {
			log.Fatal(err)
		}
		currentAuth.Store(auth)
		if viewInternalSharing != "" {
			// A restarted gateway's predecessor must not keep following.
			if stopFollowing != nil {
				stopFollowing()
			}
			var ctx context.Context
			ctx, stopFollowing = context.WithCancel(context.Background())
			go auth.RunFollowingShares(ctx, func() bool { return true })
		}
		return gateway.NewWithAuth(webDir, auth)
	}
	product := newProduct()
	gatewayRestart := make(chan struct{}, 1)
	// /fixture/edge-hold-head makes the event stream behave as the live
	// Cloudflare route does: the browser receives the response head only
	// together with the first body bytes, not on a bare header flush.
	var edgeHoldHead atomic.Bool
	delayReply := replyDelayFromEnv()
	handler := http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Path == "/fixture/github-approve" && (localBroker != nil || oidcGitHub != "") && r.Method == http.MethodPost {
			githubFixture(w, r, tmp, webDir, broker)
			return
		}
		// Moves the gateway's clock forward by seconds, on either sign-in
		// source: passkey windows and the administrator confirmation.
		if r.URL.Path == "/fixture/passkey-clock" {
			seconds, err := strconv.ParseInt(r.URL.Query().Get("seconds"), 10, 64)
			if err != nil || seconds < 0 || seconds > 7200 {
				http.Error(w, "invalid clock advance", 400)
				return
			}
			localSeconds.Add(seconds)
			w.WriteHeader(http.StatusNoContent)
			return
		}
		if r.URL.Path == "/fixture/sign-in-link" && localBroker != nil {
			localBroker.mint(w, r)
			return
		}
		if r.URL.Path == "/fixture/soniox" || strings.HasPrefix(r.URL.Path, "/fixture/soniox/") {
			soniox.serve(w, r)
			return
		}
		if r.URL.Path == "/fixture/brave" || strings.HasPrefix(r.URL.Path, "/fixture/brave/") {
			brave.serve(w, r)
			return
		}
		if strings.HasPrefix(r.URL.Path, "/fixture/") {
			switch r.URL.Path {
			case "/fixture/workspace-subscriptions":
				if subscriptionControl == nil {
					http.NotFound(w, r)
					return
				}
				subscriptionControl(w, r)
			case "/fixture/story-hold":
				// The README story's held steps wait while this is on.
				if !story {
					http.NotFound(w, r)
					return
				}
				hold := filepath.Join(tmp, storyHoldFile)
				var e error
				if r.URL.Query().Get("on") == "1" {
					e = os.WriteFile(hold, nil, 0600)
				} else if e = os.Remove(hold); errors.Is(e, os.ErrNotExist) {
					e = nil
				}
				if e != nil {
					http.Error(w, "fixture failed", 500)
					return
				}
				w.WriteHeader(204)
				return
			case "/fixture/story-view":
				// The sales report the story's agent built, offered as its view.
				if !story {
					http.NotFound(w, r)
					return
				}
				id, ok := conversationHandlers[0].Load().(*daemon.ConversationController).FixtureViewOf(r.URL.Query().Get("target"), "sales-report", "report", "october.html", "October 2026 sales")
				if !ok {
					http.Error(w, "fixture failed", 400)
					return
				}
				w.Header().Set("Content-Type", "application/json")
				fmt.Fprintf(w, `{"view_id":%q}`, id)
				return
			case "/fixture/microsoft-protected":
				microsoftProtected.serve(w, r)
				return
			case "/fixture/messaging-scan":
				if messaging == nil {
					http.NotFound(w, r)
					return
				}
				fixtureMessagingScan(tmp, w, r)
			case "/fixture/lab-marker":
				if !lab {
					http.NotFound(w, r)
					return
				}
				w.WriteHeader(http.StatusNoContent)
				return
			case "/fixture/upgrade":
				// A new release: the same assets under different index.html
				// references, so the bundle identity changes but still loads.
				n := release.Load() + 1
				dir, e := upgradedWeb(os.Args[1], filepath.Join(tmp, "web-release-"+strconv.Itoa(int(n))), int(n))
				if e != nil {
					http.Error(w, "fixture failed", 500)
					return
				}
				webDir = dir
				release.Store(n)
				w.WriteHeader(http.StatusNoContent)
				w.(http.Flusher).Flush()
				gatewayRestart <- struct{}{}
				return
			case "/fixture/upgrade-notice":
				// The host's announced upgrade as every daemon reads it:
				// status countdown (with seconds to the deadline), withdrawn,
				// unknown (an owner that stopped renewing) or clear.
				seconds, _ := strconv.Atoi(r.URL.Query().Get("seconds"))
				if !upgradeFixture.set(r.URL.Query().Get("status"), time.Duration(seconds)*time.Second) {
					http.Error(w, "invalid fixture", 400)
					return
				}
				for _, current := range conversationHandlers {
					current.Load().(*daemon.ConversationController).FixtureRefreshUpgrade(r.Context())
				}
				w.WriteHeader(http.StatusNoContent)
				return
			case "/fixture/edge":
				// freeze: existing connections go silent (a laptop's sleep, a
				// proxy that drops an idle stream without telling anyone);
				// cut: they are reset; down&ms=N: no route for N ms.
				mode := r.URL.Query().Get("mode")
				ms, _ := strconv.Atoi(r.URL.Query().Get("ms"))
				if edge == nil || (mode != "freeze" && mode != "cut" && mode != "down") || ms < 0 || ms > 120000 {
					http.Error(w, "invalid fixture", 400)
					return
				}
				w.WriteHeader(http.StatusNoContent)
				w.(http.Flusher).Flush()
				edge.apply(mode, r.RemoteAddr, time.Duration(ms)*time.Millisecond)
				return
			case "/fixture/edge-silence-streams":
				streamSilence.Add(1)
				w.WriteHeader(http.StatusNoContent)
				return
			case "/fixture/edge-hold-head":
				edgeHoldHead.Store(true)
				w.WriteHeader(http.StatusNoContent)
				return
			case "/fixture/gateway-restart":
				w.WriteHeader(http.StatusNoContent)
				w.(http.Flusher).Flush()
				gatewayRestart <- struct{}{}
				return
			case "/fixture/daemon-restart":
				// Restart the actual Unix HTTP servers as well as their controller
				// incarnations. The gateway/session and invented native homes survive.
				// The fake Pi marks a turn the restart cuts, as Pi's companion does
				// when the daemon stops it for its own restart.
				restarting := filepath.Join(tmp, "fakepi-restarting")
				if err := os.WriteFile(restarting, nil, 0600); err != nil {
					http.Error(w, "fixture failed", 500)
					return
				}
				defer os.Remove(restarting)
				for i, srv := range servers {
					if err := srv.Close(); err != nil {
						http.Error(w, "fixture close failed", 500)
						return
					}
					if r.URL.Query().Get("transport_only") != "1" {
						// A restart receipt means the old native writers and
						// ownership fences are gone, not just cancellation queued.
						old := conversationHandlers[i].Load().(*daemon.ConversationController)
						if r.URL.Query().Get("crash") == "1" {
							old.FixtureCrash()
						} else {
							old.FixtureShutdown()
						}
						conversations, cancel := conversationFactories[i]()
						previous := conversationCancels[i]
						conversationHandlers[i].Store(conversations)
						conversationCancels[i] = cancel
						previous()
					}
					ln, err := net.Listen("unix", paths[identities[i].Socket])
					if err != nil {
						http.Error(w, "fixture listen failed", 500)
						return
					}
					next := &http.Server{Handler: srv.Handler, WriteTimeout: srv.WriteTimeout, ConnContext: srv.ConnContext}
					servers[i] = next
					go next.Serve(ln)
				}
				w.WriteHeader(http.StatusNoContent)
				return
			case "/fixture/conversations-reset":
				// Each browser case starts from Pi's native unset default.
				upgradeFixture.set("clear", 0)
				if err := os.Remove(filepath.Join(tmp, "fakepi-ai-refused")); err != nil && !os.IsNotExist(err) {
					http.Error(w, "fixture failed", 500)
					return
				}
				for _, user := range []string{"alice", "bob"} {
					if err := os.Remove(filepath.Join(tmp, user, ".pi", "agent", "settings.json")); err != nil && !os.IsNotExist(err) {
						http.Error(w, "fixture failed", 500)
						return
					}
				}
				// Tests explicitly discard the previous synthetic daemon incarnation.
				for i, current := range conversationHandlers {
					current.Load().(*daemon.ConversationController).FixtureForgetUnsent()
					conversations, cancel := conversationFactories[i]()
					previous := conversationCancels[i]
					current.Store(conversations)
					conversationCancels[i] = cancel
					previous()
				}
				for _, reset := range activeDeviceResets {
					reset()
				}
				w.WriteHeader(204)
				return
			case "/fixture/immediate-goal":
				if !lab {
					http.NotFound(w, r)
					return
				}
				var err error
				if r.URL.Query().Get("release") == "1" {
					err = os.Remove(filepath.Join(tmp, "immediate-goal-hold"))
				} else {
					err = seedImmediateGoal(filepath.Join(tmp, "alice"))
				}
				if err != nil {
					http.Error(w, "fixture failed", 500)
					return
				}
				w.WriteHeader(204)
				return
			case "/fixture/acp-sign-out":
				dir := filepath.Join(tmp, "alice", ".fake-acp")
				if err := os.MkdirAll(dir, 0700); err != nil || os.WriteFile(filepath.Join(dir, "signed-out"), nil, 0600) != nil {
					http.Error(w, "fixture failed", 500)
					return
				}
				w.WriteHeader(204)
				return
			case "/fixture/workspace-file":
				// A lab workspace file's content, for specs that check what a
				// restore wrote to disk.
				name, rel := r.URL.Query().Get("workspace"), r.URL.Query().Get("path")
				if !lab || name == "" || strings.Contains(name, "/") || rel == "" || filepath.IsAbs(rel) || strings.HasPrefix(filepath.Clean(rel), "..") {
					http.NotFound(w, r)
					return
				}
				data, err := os.ReadFile(filepath.Join(tmp, "alice", "src", name, filepath.Clean(rel)))
				if err != nil {
					http.NotFound(w, r)
					return
				}
				w.Header().Set("Content-Type", "text/plain; charset=utf-8")
				_, _ = w.Write(data)
				return
			case "/fixture/lab-conversations-clean":
				if !lab {
					http.NotFound(w, r)
					return
				}
				// Only the invented aurinkokello history is reset. Preserve the
				// seeded sessions; never delete a real profile or unrelated fixture.
				dir := filepath.Join(tmp, "alice", ".pi", "agent", "sessions", "--"+strings.ReplaceAll(strings.Trim(filepath.Join(tmp, "alice", "src", "aurinkokello"), "/"), "/", "-")+"--")
				entries, err := os.ReadDir(dir)
				if err != nil {
					http.Error(w, "fixture failed", 500)
					return
				}
				for _, entry := range entries {
					if !strings.HasSuffix(entry.Name(), ".jsonl") || strings.HasSuffix(entry.Name(), "_a1a1a1a1-0000-4000-8000-000000000001.jsonl") || strings.HasSuffix(entry.Name(), "_a1a1a1a1-0000-4000-8000-000000000002.jsonl") {
						continue
					}
					if err := os.Remove(filepath.Join(dir, entry.Name())); err != nil {
						http.Error(w, "fixture failed", 500)
						return
					}
				}
				w.WriteHeader(204)
				return
			case "/fixture/clone":
				// Steers the synthetic git clone: hold, release, fail-once or normal.
				hold, fail := filepath.Join(tmp, "clone-hold"), filepath.Join(tmp, "clone-fail-once")
				var err error
				switch r.URL.Query().Get("mode") {
				case "hold":
					err = os.WriteFile(hold, nil, 0600)
				case "release":
					err = os.Remove(hold)
				case "fail-once":
					err = os.WriteFile(fail, nil, 0600)
				case "normal":
					_ = os.Remove(hold)
					_ = os.Remove(fail)
				default:
					http.Error(w, "invalid fixture", 400)
					return
				}
				if err != nil && !os.IsNotExist(err) {
					http.Error(w, "fixture failed", 500)
					return
				}
				w.WriteHeader(204)
				return
			case "/fixture/clone-count":
				fmt.Fprint(w, cloneCalls.Load())
				return
			case "/fixture/checkout":
				// An existing native checkout or conflicting directory, never a real home.
				name := r.URL.Query().Get("name")
				mode := r.URL.Query().Get("mode")
				if mode == "gitea-interrupted" {
					giteaInterruptedFixture(giteaServer, filepath.Join(tmp, "alice"), name, w)
					return
				}
				if (name != "first" && name != "second") || (mode != "existing" && mode != "conflict" && mode != "absent" && mode != "interrupted") {
					http.Error(w, "invalid fixture", 400)
					return
				}
				destination := filepath.Join(tmp, "alice", "src", name)
				if mode == "absent" {
					if e := os.RemoveAll(destination); e != nil {
						http.Error(w, "fixture failed", 500)
						return
					}
					w.WriteHeader(204)
					return
				}
				if e := os.RemoveAll(destination); e != nil {
					http.Error(w, "fixture failed", 500)
					return
				}
				if e := os.MkdirAll(destination, 0700); e != nil {
					http.Error(w, "fixture failed", 500)
					return
				}
				if mode == "existing" {
					if e := os.MkdirAll(filepath.Join(destination, ".git"), 0700); e != nil {
						http.Error(w, "fixture failed", 500)
						return
					}
					if e := os.WriteFile(filepath.Join(destination, ".git", "synthetic-head"), nil, 0600); e != nil {
						http.Error(w, "fixture failed", 500)
						return
					}
					if e := os.WriteFile(filepath.Join(destination, ".git", "origin"), []byte("https://github.com/fixture/"+name+".git\n"), 0600); e != nil {
						http.Error(w, "fixture failed", 500)
						return
					}
				}
				if mode == "interrupted" {
					// What git clone leaves when the daemon stops mid-receive.
					origin := "https://github.com/fixture/" + name + ".git"
					for _, args := range [][]string{{"init", "-q", destination}, {"-C", destination, "remote", "add", "origin", origin}, {"-C", destination, "config", "openhabitat.managedClone", "true"}} {
						if out, e := exec.Command("/usr/bin/git", args...).CombinedOutput(); e != nil {
							http.Error(w, "fixture failed: "+string(out), 500)
							return
						}
					}
					if e := os.WriteFile(filepath.Join(destination, ".git", "origin"), []byte(origin+"\n"), 0600); e != nil {
						http.Error(w, "fixture failed", 500)
						return
					}
				}
				w.WriteHeader(204)
				return
			case "/fixture/open-at-end":
				if !lab {
					http.NotFound(w, r)
					return
				}
				if err := seedOpeningHistory(filepath.Join(tmp, "alice")); err != nil {
					http.Error(w, "fixture failed", 500)
					return
				}
				w.WriteHeader(204)
				return
			case "/fixture/view":
				controller := conversationHandlers[0].Load().(*daemon.ConversationController)
				offer := controller.FixtureView
				if r.URL.Query().Get("page") == "large" {
					offer = controller.FixtureLargeView
				} else if r.URL.Query().Get("native") == "1" {
					offer = controller.FixtureViewNative
				}
				id, ok := offer(r.URL.Query().Get("target"))
				if !ok {
					http.Error(w, "fixture failed", 400)
					return
				}
				w.Header().Set("Content-Type", "application/json")
				fmt.Fprintf(w, `{"view_id":%q}`, id)
				return
			case "/fixture/output":
				q := r.URL.Query()
				page := "<!doctype html><title>Example price list</title><body data-version=\"" + html.EscapeString(q.Get("version")) + "\"><h1>Example price list</h1><p id=\"version\">" + html.EscapeString(q.Get("version")) + "</p></body>"
				id, reply, ok := conversationHandlers[0].Load().(*daemon.ConversationController).FixtureOutput(q.Get("target"), page, q.Get("change"), q.Get("remove"), q.Get("native") == "1")
				if !ok {
					http.Error(w, "fixture failed", 400)
					return
				}
				w.Header().Set("Content-Type", "application/json")
				_ = json.NewEncoder(w).Encode(map[string]any{"view_id": id, "reply": reply})
				return
			case "/fixture/files":
				controller := conversationHandlers[0].Load().(*daemon.ConversationController)
				files := controller.FixtureFiles
				if r.URL.Query().Get("native") == "1" {
					files = controller.FixtureFilesNative
				}
				ids, ok := files(r.URL.Query().Get("target"), r.URL.Query().Get("set"))
				if !ok {
					http.Error(w, "fixture failed", 400)
					return
				}
				w.Header().Set("Content-Type", "application/json")
				_ = json.NewEncoder(w).Encode(map[string]any{"offer_ids": ids})
				return
			case "/fixture/files-remove":
				if !conversationHandlers[0].Load().(*daemon.ConversationController).FixtureRemoveFiles(r.URL.Query().Get("id")) {
					http.Error(w, "fixture failed", 400)
					return
				}
				w.WriteHeader(204)
				return
			case "/fixture/server-resources":
				serverResources.serve(w, r)
				return
			case "/fixture/server-processes":
				if !census.set(r.URL.Query().Get("state")) {
					http.Error(w, "unknown fixture state", 400)
					return
				}
				w.WriteHeader(204)
				return
			case "/fixture/server-resources-history":
				serverResourcesHistory.serve(w, r)
				return
			case "/fixture/account-resources":
				accountResources.serve(w, r)
				return
			case "/fixture/own-machines":
				ownMachinesFixture(w, r)
				return
			case "/fixture/browser":
				fakeBrowserFixture(w, r, "alice")
				return
			case "/fixture/agent-experimental":
				req, err := http.NewRequest(r.Method, "http://unix"+daemon.AgentExperimentalPath, r.Body)
				if err != nil {
					http.Error(w, "fixture request", 500)
					return
				}
				req.ContentLength = r.ContentLength
				req.Header.Set("Content-Type", "application/json")
				res, err := experimentalAgent.Do(req)
				if err != nil {
					http.Error(w, "fixture agent unavailable", 500)
					return
				}
				defer res.Body.Close()
				w.Header().Set("Content-Type", "application/json")
				w.WriteHeader(res.StatusCode)
				io.Copy(w, res.Body)
				return
			case "/fixture/agent-files":
				if e := seedAgentFiles(filepath.Join(tmp, "alice")); e != nil {
					http.Error(w, "fixture failed", 500)
					return
				}
				w.WriteHeader(204)
				return
			case "/fixture/agent-key":
				// The agent, as the same Unix user, makes a key beside the
				// page: ssh-keygen in the person's home, outside the page.
				home := filepath.Join(tmp, "alice")
				name := r.URL.Query().Get("name")
				if name != "id_ed25519" && name != "deploy_ed25519" {
					http.Error(w, "unknown key", 400)
					return
				}
				_ = os.Mkdir(filepath.Join(home, ".ssh"), 0700)
				_ = os.Remove(filepath.Join(home, ".ssh", name))
				_ = os.Remove(filepath.Join(home, ".ssh", name+".pub"))
				if e := exec.Command("/usr/bin/ssh-keygen", "-q", "-t", "ed25519", "-N", "", "-C", "agent@example", "-f", filepath.Join(home, ".ssh", name)).Run(); e != nil {
					http.Error(w, "fixture failed", 500)
					return
				}
				w.WriteHeader(204)
				return
			case "/fixture/heavy":
				mib, _ := strconv.Atoi(r.URL.Query().Get("mib"))
				if e := appendHeavyHistory(filepath.Join(tmp, "alice"), r.URL.Query().Get("id"), mib); e != nil {
					http.Error(w, "fixture failed", 400)
					return
				}
				w.WriteHeader(204)
				return
			case "/fixture/agent-message":
				// As open-habitat agent message create run by the Pi of from
				// (empty: outside any conversation).
				q := r.URL.Query()
				status, body := conversationHandlers[0].Load().(*daemon.ConversationController).FixtureAgentMessage(q.Get("target"), q.Get("from"), q.Get("kind"), q.Get("text"), q.Get("quote"))
				w.Header().Set("Content-Type", "application/json")
				w.WriteHeader(status)
				_, _ = w.Write(body)
				return
			case "/fixture/agent-section":
				// As the conversation's Pi running open-habitat agent section
				// update --current during its turn.
				if status := conversationHandlers[0].Load().(*daemon.ConversationController).FixtureAgentSection(r.URL.Query().Get("id"), r.URL.Query().Get("section")); status != 204 {
					http.Error(w, "fixture failed", status)
					return
				}
				w.WriteHeader(204)
				return
			case "/fixture/take-over-runs":
				// As the conversation's Pi running open-habitat agent run
				// update --current --run <id>…: the runs become its own.
				if status := conversationHandlers[0].Load().(*daemon.ConversationController).FixtureTakeOverRuns(r.URL.Query().Get("id"), r.URL.Query()["run"]); status != 204 {
					http.Error(w, "fixture failed", status)
					return
				}
				w.WriteHeader(204)
				return
			case "/fixture/handoff-hold", "/fixture/handoff-refuse", "/fixture/pi-start-hold":
				flag := filepath.Join(tmp, map[string]string{
					"/fixture/handoff-hold":   "fakepi-handoff-hold",
					"/fixture/handoff-refuse": "fakepi-handoff-refuse",
					"/fixture/pi-start-hold":  "fakepi-start-hold",
				}[r.URL.Path])
				var err error
				if r.URL.Query().Get("on") == "1" {
					err = os.WriteFile(flag, nil, 0600)
				} else {
					err = os.Remove(flag)
				}
				if err != nil && !os.IsNotExist(err) {
					http.Error(w, "fixture failed", 500)
					return
				}
				w.WriteHeader(204)
				return
			case "/fixture/wake-resting":
				// The minute's check that continues cut turns and what waited.
				waking := filepath.Join(tmp, "fakepi-waking")
				if err := os.WriteFile(waking, nil, 0600); err != nil {
					http.Error(w, "fixture failed", 500)
					return
				}
				conversationHandlers[0].Load().(*daemon.ConversationController).FixtureWakeResting(r.Context())
				_ = os.Remove(waking)
				w.WriteHeader(http.StatusNoContent)
				return
			case "/fixture/worker-attention":
				conversationHandlers[0].Load().(*daemon.ConversationController).FixtureObserveWorkerAttention(r.Context())
				w.WriteHeader(http.StatusNoContent)
				return
			case "/fixture/due-wakes":
				fired := conversationHandlers[0].Load().(*daemon.ConversationController).FixtureFireWakes(r.Context())
				w.Header().Set("Content-Type", "application/json")
				fmt.Fprintf(w, `{"fired":%d}`, fired)
				return
			case "/fixture/wake":
				// As the conversation's Pi running open-habitat agent wake
				// create --current: the wake is stored; the rail section is
				// left to the ordinary rule.
				q := r.URL.Query()
				if status := conversationHandlers[0].Load().(*daemon.ConversationController).FixtureWake(q.Get("id"), q.Get("at"), q.Get("note")); status != 204 {
					http.Error(w, "fixture failed", status)
					return
				}
				w.WriteHeader(204)
				return
			case "/fixture/wake-attempted":
				// A due wake whose delivery has begun, for the handoff refusal
				// the synthetic host cannot reach by waiting out Pi's dedup.
				q := r.URL.Query()
				if status := conversationHandlers[0].Load().(*daemon.ConversationController).FixtureAttemptedWake(q.Get("id"), q.Get("note")); status != 204 {
					http.Error(w, "fixture failed", status)
					return
				}
				w.WriteHeader(204)
				return
			case "/fixture/schedule":
				// As the conversation's Pi running open-habitat agent schedule
				// create: the body is the command's flags as the daemon reads
				// them, and the reply is what the command prints as its result.
				body, err := io.ReadAll(io.LimitReader(r.Body, 16<<10))
				if err != nil || r.Method != http.MethodPost {
					http.Error(w, "fixture failed", 400)
					return
				}
				status, reply := conversationHandlers[0].Load().(*daemon.ConversationController).FixtureSchedule(r.URL.Query().Get("id"), body)
				if status != 200 && reply == nil {
					http.Error(w, "fixture failed", status)
					return
				}
				w.Header().Set("Content-Type", "application/json")
				w.WriteHeader(status)
				_, _ = w.Write(reply)
				return
			case "/fixture/snapshot-hold":
				// Alice's snapshot read held open between its first
				// observations and its journal cursor (snapshot_hold.go).
				controller := conversationHandlers[0].Load().(*daemon.ConversationController)
				snapshotHeld.serve(w, r, controller.FixtureSetSnapshotGate, controller.FixtureSnapshotNotice)
				return
			case "/fixture/steer-hold":
				// Hold one steer reply after the real gateway and daemon have
				// handled it, without intercepting the browser request (steer_hold.go).
				steerHeld.serve(w, r)
				return
			case "/fixture/notice":
				if !conversationHandlers[0].Load().(*daemon.ConversationController).FixtureNotice(r.URL.Query().Get("id"), r.URL.Query().Get("text")) {
					http.Error(w, "fixture failed", 400)
					return
				}
				w.WriteHeader(204)
				return
			case "/fixture/history":
				mode := r.URL.Query().Get("mode")
				path := histories["alice"]
				if mode == "missing" {
					if e := os.Remove(path); e != nil && !os.IsNotExist(e) {
						http.Error(w, "fixture failed", 500)
						return
					}
				} else if mode == "empty" {
					if e := os.WriteFile(path, []byte(`{"type":"session","version":3,"id":"11111111-1111-4111-8111-111111111111","cwd":"`+filepath.Join(tmp, "alice", "src", "ordinary-dir")+`"}`+"\n"), 0600); e != nil {
						http.Error(w, "fixture failed", 500)
						return
					}
				} else if mode == "corrupt" {
					if e := os.WriteFile(path, []byte(`{"type":"session","version":3,"id":"11111111-1111-4111-8111-111111111111","cwd":"`+filepath.Join(tmp, "alice", "src", "ordinary-dir")+`"}`+"\n"+`{"type":"message","id":"a","message":{`+"\n"), 0600); e != nil {
						http.Error(w, "fixture failed", 500)
						return
					}
				} else if mode == "notice" {
					row := map[string]any{"type": "custom", "id": "notice1", "parentId": nil, "timestamp": "2026-10-21T10:00:00Z", "customType": "oh-agent-notice", "data": map[string]any{"notice_id": "22222222-2222-4222-8222-222222222222", "origin": "agent", "timestamp": "2026-10-21T10:00:00Z", "text": "Synthetic notice <img src=x onerror=alert(1)> <script>alert(1)</script>", "persistence": "unknown"}}
					header, _ := json.Marshal(map[string]any{"type": "session", "version": 3, "id": "11111111-1111-4111-8111-111111111111", "cwd": filepath.Join(tmp, "alice", "src", "ordinary-dir")})
					encoded, _ := json.Marshal(row)
					if e := os.WriteFile(path, append(append(header, '\n'), append(encoded, '\n')...), 0600); e != nil {
						http.Error(w, "fixture failed", 500)
						return
					}
				} else if mode == "tool-outcomes" {
					if e := seedToolOutcomeHistory(path, filepath.Join(tmp, "alice", "src", "ordinary-dir")); e != nil {
						http.Error(w, "fixture failed", 500)
						return
					}
				} else if mode == "images" {
					if e := seedImageHistory(path, filepath.Join(tmp, "alice"), filepath.Join(tmp, "alice", "src", "ordinary-dir")); e != nil {
						http.Error(w, "fixture failed", 500)
						return
					}
				} else if mode == "append" {
					f, e := os.OpenFile(path, os.O_APPEND|os.O_WRONLY, 0600)
					if e != nil {
						http.Error(w, "fixture failed", 500)
						return
					}
					_, e = f.WriteString(`{"type":"message","id":"terminal_append","message":{"role":"user","content":"Ulkoinen terminaaliviesti"}}` + "\n")
					if closeErr := f.Close(); e == nil {
						e = closeErr
					}
					if e != nil {
						http.Error(w, "fixture failed", 500)
						return
					}
				} else if mode == "several" {
					// Three short settled conversations beside the default
					// one, for archiving several in quick succession.
					if e := seedSeveralHistories(filepath.Dir(path), filepath.Join(tmp, "alice", "src", "ordinary-dir")); e != nil {
						http.Error(w, "fixture failed", 500)
						return
					}
				} else if mode == "agent-messages" {
					if e := seedAgentMessagesHistory(path, filepath.Join(tmp, "alice", "src", "ordinary-dir")); e != nil {
						http.Error(w, "fixture failed", 500)
						return
					}
				} else if mode == "times" {
					if e := seedTimesHistory(path, filepath.Join(tmp, "alice", "src", "ordinary-dir")); e != nil {
						http.Error(w, "fixture failed", 500)
						return
					}
				} else if mode == "wake-fired" {
					if e := seedWakeFiredHistory(path, filepath.Join(tmp, "alice", "src", "ordinary-dir")); e != nil {
						http.Error(w, "fixture failed", 500)
						return
					}
				} else if mode == "turn-changes" {
					if e := seedTurnChangesHistory(path, filepath.Join(tmp, "alice", "src", "ordinary-dir")); e != nil {
						http.Error(w, "fixture failed", 500)
						return
					}
				} else if mode == "turn-changes-many" {
					if e := seedTurnChangesManyHistory(path, filepath.Join(tmp, "alice", "src", "ordinary-dir"), 140); e != nil {
						http.Error(w, "fixture failed", 500)
						return
					}
				} else if mode == "turn-changes-one" {
					if e := seedTurnChangesOneHistory(path, filepath.Join(tmp, "alice", "src", "ordinary-dir")); e != nil {
						http.Error(w, "fixture failed", 500)
						return
					}
				} else if mode == "regroup-before" || mode == "regroup-return" {
					if e := seedRegroupedReturn(path, filepath.Join(tmp, "alice", "src", "ordinary-dir"), mode == "regroup-return"); e != nil {
						http.Error(w, "fixture failed", 500)
						return
					}
				} else if mode == "search" || mode == "search-return" || mode == "file-scroll" {
					cwd := filepath.Join(tmp, "alice", "src", "ordinary-dir")
					if e := seedSearchHistory(path, cwd, mode); e != nil {
						http.Error(w, "fixture failed", 500)
						return
					}
					if e := seedSeveralHistories(filepath.Dir(path), cwd); e != nil {
						http.Error(w, "fixture failed", 500)
						return
					}
				} else if mode == "conductor" && r.URL.Query().Has("id") {
					id := strings.TrimPrefix(r.URL.Query().Get("id"), "pi:")
					if !regexp.MustCompile(`^[0-9a-f-]{36}$`).MatchString(id) {
						http.Error(w, "bad id", 400)
						return
					}
					if e := appendConductorHistory(filepath.Dir(path), id); e != nil {
						http.Error(w, "fixture failed", 500)
						return
					}
				} else if mode == "conductor" {
					if e := seedConductorHistory(path, filepath.Join(tmp, "alice", "src", "ordinary-dir")); e != nil {
						http.Error(w, "fixture failed", 500)
						return
					}
				} else if mode == "remove-other" {
					if e := os.Remove(filepath.Join(filepath.Dir(path), "busy-other.jsonl")); e != nil && !os.IsNotExist(e) {
						http.Error(w, "fixture failed", 500)
						return
					}
				} else if mode == "dot-workspace" {
					cwd := filepath.Join(tmp, "alice", "src", ".tool-state")
					if e := os.Mkdir(cwd, 0700); e != nil || appendOtherSession(filepath.Dir(path), cwd) != nil {
						http.Error(w, "fixture failed", 500)
						return
					}
				} else if mode == "append-other" {
					if e := appendOtherSession(filepath.Dir(path), filepath.Join(tmp, "alice", "src", "ordinary-dir")); e != nil {
						http.Error(w, "fixture failed", 500)
						return
					}
				} else if mode == "switch-benchmark" && lab {
					cwd := filepath.Join(tmp, "alice", "src", "aurinkokello")
					dir := filepath.Join(filepath.Dir(path), "--"+strings.ReplaceAll(strings.Trim(cwd, "/"), "/", "-")+"--")
					if e := os.MkdirAll(dir, 0700); e != nil {
						http.Error(w, "fixture failed", 500)
						return
					}
					for i := 1; i <= 48; i++ {
						id := fmt.Sprintf("33333333-3333-4333-8333-%012d", i)
						turns := 4
						if i <= 2 {
							turns = 1200
						}
						prompt := fmt.Sprintf("Switch benchmark #%02d", i)
						if e := seedToolHeavySession(filepath.Join(dir, "2026-10-21T10-00-00-000Z_"+id+".jsonl"), cwd, id, prompt, turns); e != nil {
							http.Error(w, "fixture failed", 500)
							return
						}
					}
				} else if mode == "tool-heavy" {
					if e := seedToolHeavyHistory(path, filepath.Join(tmp, "alice", "src", "ordinary-dir"), 150); e != nil {
						http.Error(w, "fixture failed", 500)
						return
					}
				} else if mode == "ready" || mode == "short" || mode == "cut-off" {
					// A 100-message tail page and two older pages reach the
					// untrusted oldest rows.
					if e := seedBrowserHistory(path, filepath.Join(tmp, "alice", "src", "ordinary-dir"), 251); e != nil {
						http.Error(w, "fixture failed", 500)
						return
					}
					if mode == "cut-off" {
						f, err := os.OpenFile(path, os.O_APPEND|os.O_WRONLY, 0600)
						if err != nil {
							http.Error(w, "fixture failed", 500)
							return
						}
						_, err = f.WriteString(`{"type":"message","id":"cut","message":{"role":"assistant","content":"lost`)
						closeErr := f.Close()
						if err != nil || closeErr != nil {
							http.Error(w, "fixture failed", 500)
							return
						}
					}
				} else {
					http.Error(w, "unknown fixture", 400)
					return
				}
				w.WriteHeader(204)
				return
			case "/fixture/provider":
				state := r.URL.Query().Get("state")
				challenge := r.URL.Query().Get("challenge")
				if stored, ok := fixtureProvider.challenges.Load("state:" + state); !ok || stored != challenge || state == "" || challenge == "" {
					http.Error(w, "bad fixture state", 400)
					return
				}
				w.Header().Set("Content-Type", "text/html; charset=utf-8")
				fmt.Fprintf(w, `<!doctype html><html lang="fi"><title>Test OAuth</title><h1>Test OAuth provider</h1><a href="/auth/github/callback?state=%s&amp;code=42">Alice</a> <a href="/auth/github/callback?state=%s&amp;code=43">Bob</a> <a href="/auth/github/callback?state=%s&amp;code=99">Unknown</a> <a href="/auth/github/callback?state=%s&amp;error=access_denied">Cancel</a>`, html.EscapeString(url.QueryEscape(state)), html.EscapeString(url.QueryEscape(state)), html.EscapeString(url.QueryEscape(state)), html.EscapeString(url.QueryEscape(state)))
			case "/fixture/onboarding":
				// Root's admin onboarding update, as the installing agent runs
				// it: mode, comma-separated defaults, integration steps
				// ("google:required,microsoft"; none when absent), the AI
				// offer ("all" when absent), the site's note instruction
				// (note) and Habitat's note questions it hides (hidden,
				// comma-separated).
				defaults := []string{}
				if raw := r.URL.Query().Get("defaults"); raw != "" {
					defaults = strings.Split(raw, ",")
				}
				steps := []any{}
				if raw := r.URL.Query().Get("integrations"); raw != "" {
					for _, item := range strings.Split(raw, ",") {
						provider, flag, _ := strings.Cut(item, ":")
						steps = append(steps, map[string]any{"provider": provider, "required": flag == "required"})
					}
				}
				mode := r.URL.Query().Get("mode")
				if mode == "" {
					mode = "preselected"
				}
				offer := r.URL.Query().Get("offer")
				if offer == "" {
					offer = "all"
				}
				shown, err := currentAuth.Load().AdminControl(r.Context(), []byte(`{"operation":"onboarding_show"}`))
				var current struct {
					Version int `json:"version"`
				}
				if err != nil || json.Unmarshal(shown, &current) != nil {
					http.Error(w, "fixture failed", 500)
					return
				}
				hidden := []string{}
				if raw := r.URL.Query().Get("hidden"); raw != "" {
					hidden = strings.Split(raw, ",")
				}
				instructions := map[string]any{"text": r.URL.Query().Get("note"), "hidden": hidden}
				doc, _ := json.Marshal(map[string]any{"repositories": map[string]any{"mode": mode, "defaults": defaults}, "integrations": steps, "ai_account": map[string]any{"offer": offer}, "instructions": instructions})
				payload, _ := json.Marshal(map[string]any{"operation": "onboarding_update", "expected_version": current.Version, "document": json.RawMessage(doc)})
				if _, err := currentAuth.Load().AdminControl(r.Context(), payload); err != nil {
					http.Error(w, "fixture refused", 400)
					return
				}
				w.WriteHeader(204)
				return
			case "/fixture/seed-fail":
				// The next seeds answer failed, as a daemon whose native Pi
				// write did not succeed.
				seedFail.Store(r.URL.Query().Get("value") != "0")
				w.WriteHeader(204)
				return
			case "/fixture/profile-missing-name":
				fixtureProvider.missingName.Store(true)
				w.WriteHeader(204)
				return
			case "/fixture/broker-refusal":
				// Every ensure refuses: name_collision, uids_exhausted or
				// state_unavailable; an empty value answers normally again.
				value := r.URL.Query().Get("value")
				if value != "" && value != "name_collision" && value != "uids_exhausted" && value != "state_unavailable" {
					http.Error(w, "unknown refusal", 400)
					return
				}
				broker.refusal.Store(value)
				w.WriteHeader(204)
				return
			case "/fixture/profile-missing-email":
				fixtureProvider.missingEmail.Store(true)
				w.WriteHeader(204)
				return
			case "/fixture/recap-hold":
				// Hold exactly one fake model call across a daemon restart.
				if r.URL.Query().Get("arm") == "1" {
					_ = os.Remove(filepath.Join(tmp, "fakepi-recap-started"))
					if err := os.WriteFile(filepath.Join(tmp, "fakepi-recap-hold"), nil, 0600); err != nil {
						http.Error(w, "fixture failed", 500)
						return
					}
					w.WriteHeader(204)
				} else if _, err := os.Stat(filepath.Join(tmp, "fakepi-recap-started")); err == nil {
					w.WriteHeader(204)
				} else {
					w.WriteHeader(404)
				}
				return
			case "/fixture/scenario":
				name := r.URL.Query().Get("value")
				switch name {
				case "ready", "empty", "missing", "error", "partial", "malformed", "oversize", "delay", "native-error", "pi-blocked", "pi-onboarding", "pi-deltas", "pi-typed", "pi-visual-hold", "pi-no-reply", "pi-auth-failure", "pi-server-model-key-refused", "pi-model-unsupported", "pi-recap", "pi-recap-unsupported", "pi-recap-failing", "pi-rewind", "pi-reload", "pi-snapshots", "pi-slow-start", "pi-hold-start", "pi-start-fail", "pi-slow-intake", "handoff-model-removed":
					// Read by the fake Pi child at turn start. Switching back to ready
					// keeps subsequent lab cases on the old, faster fixture.
					if err := os.Remove(filepath.Join(tmp, "fakepi-start-fail")); err != nil && !os.IsNotExist(err) {
						http.Error(w, "fixture failed", 500)
						return
					}
					if err := os.Remove(filepath.Join(tmp, visualPhaseFile)); err != nil && !os.IsNotExist(err) {
						http.Error(w, "fixture failed", 500)
						return
					}
					// Replaced whole: a held fake Pi reads this file in a loop, and
					// an empty one, as a write in place leaves for a moment, would
					// end the hold and finish the running tool.
					next := fakePiScenario + ".next"
					if e := os.WriteFile(next, []byte(name), 0600); e != nil {
						http.Error(w, "fixture failed", 500)
						return
					}
					if e := os.Rename(next, fakePiScenario); e != nil {
						http.Error(w, "fixture failed", 500)
						return
					}
					scenario.Store(name)
					// A recap case may wait longer than its fake Pi takes to
					// reach the idle stop, as a delay past ten minutes does.
					recapDelay := 600 * time.Millisecond
					if ms, err := strconv.Atoi(r.URL.Query().Get("recap_delay_ms")); err == nil && ms > 0 && ms <= 60000 {
						recapDelay = time.Duration(ms) * time.Millisecond
					}
					for _, current := range conversationHandlers {
						if name == "pi-recap" || name == "pi-recap-unsupported" || name == "pi-recap-failing" {
							current.Load().(*daemon.ConversationController).FixtureSetRecapIdleDelay(recapDelay)
						} else {
							current.Load().(*daemon.ConversationController).FixtureSetRecapIdleDelay(0)
						}
						// A slow Pi misses a two-second budget for taking in a
						// prompt with a few megabytes of images.
						if name == "pi-slow-intake" {
							current.Load().(*daemon.ConversationController).FixtureSetPromptTimeout(2 * time.Second)
						} else {
							current.Load().(*daemon.ConversationController).FixtureSetPromptTimeout(0)
						}
					}
					if name == "pi-onboarding" || name == "pi-blocked" {
						// An isolated onboarding case starts a new synthetic daemon
						// attempt and device. A previous browser may have left a native
						// helper running; its lease must not affect the next case.
						clock.Add(1)
						for i, attempt := range attempts {
							devices[i] = newAttemptDevice()
							attempt.Store(daemon.PiAttemptHandler(configs[i], trusters[i], devices[i], clearAuth[i]))
						}
					}
				default:
					http.Error(w, "unknown scenario", 400)
					return
				}
				w.WriteHeader(204)
			case "/fixture/ai-refused":
				// claude: the fake Pi's Claude refuses every prompt, as an
				// expired subscription does. off: a sign-in, which rewrites
				// Claude Code's own credential store.
				value := r.URL.Query().Get("value")
				if value != "claude" && value != "off" {
					http.Error(w, "unknown value", 400)
					return
				}
				if e := os.WriteFile(filepath.Join(tmp, "fakepi-ai-refused"), []byte(value), 0600); e != nil {
					http.Error(w, "fixture failed", 500)
					return
				}
				if value == "off" {
					for _, user := range []string{"alice", "bob"} {
						store := filepath.Join(tmp, user, ".claude", ".credentials.json")
						if os.MkdirAll(filepath.Dir(store), 0700) != nil || os.WriteFile(store, []byte("{}"), 0600) != nil {
							http.Error(w, "fixture failed", 500)
							return
						}
					}
				}
				w.WriteHeader(204)
			case "/fixture/idle-stop":
				// The daemon's idle timeout, without waiting ten minutes.
				for _, current := range conversationHandlers {
					current.Load().(*daemon.ConversationController).FixtureIdleStop(r.Context())
				}
				w.WriteHeader(204)
			case "/fixture/pi-visual-fail":
				if scenario.Load() != "pi-visual-hold" {
					w.WriteHeader(http.StatusConflict)
					return
				}
				if err := os.WriteFile(filepath.Join(tmp, visualPhaseFile), []byte(visualErrorPhase), 0600); err != nil {
					http.Error(w, "fixture failed", 500)
					return
				}
				w.WriteHeader(http.StatusNoContent)
				return
			case "/fixture/pi-visual-ready":
				if !lab {
					http.NotFound(w, r)
					return
				}
				if _, err := os.Stat(filepath.Join(tmp, visualPhaseFile)); err != nil {
					w.WriteHeader(http.StatusConflict)
					return
				}
				w.WriteHeader(http.StatusNoContent)
				return
			case "/fixture/keep-workspaces":
				// One- and two-workspace homes: only the named workspaces stay in
				// Alice's disposable ~/src; the others are removed outright.
				var keep []string
				for _, n := range strings.Split(r.URL.Query().Get("names"), ",") {
					if !regexp.MustCompile(`^[a-z0-9-]{1,40}$`).MatchString(n) {
						http.Error(w, "invalid fixture", 400)
						return
					}
					keep = append(keep, n)
				}
				src := filepath.Join(tmp, identities[0].Username, "src")
				entries, e := os.ReadDir(src)
				if e != nil {
					http.Error(w, "fixture failed", 500)
					return
				}
				for _, entry := range entries {
					if !slices.Contains(keep, entry.Name()) {
						if e := os.RemoveAll(filepath.Join(src, entry.Name())); e != nil {
							http.Error(w, "fixture failed", 500)
							return
						}
					}
				}
				w.WriteHeader(204)
				return
			case "/fixture/pushed-clone":
				// A clean clone whose remote holds every commit: a bare
				// repository inside the disposable home, so the fetch before an
				// outright deletion runs offline. Ignored files are local only.
				if !lab {
					http.NotFound(w, r)
					return
				}
				name := r.URL.Query().Get("name")
				if name != "kokeilu-wasm" && name != "vanha-demo" {
					http.Error(w, "invalid fixture", 400)
					return
				}
				if e := labPushedClone(filepath.Join(tmp, "alice"), name); e != nil {
					http.Error(w, "fixture failed", 500)
					return
				}
				w.WriteHeader(204)
				return
			case "/fixture/worktrees":
				// Linked worktrees of aurinkokello in each Git state, one of
				// them owned by a live synthetic Taskfleet run.
				if !lab {
					http.NotFound(w, r)
					return
				}
				if e := labWorktrees(filepath.Join(tmp, "alice"), r.URL.Query().Get("beside") == "1"); e != nil {
					http.Error(w, "fixture failed", 500)
					return
				}
				w.WriteHeader(204)
				return
			case "/fixture/busy-process":
				// A real same-UID process whose cwd is in the workspace, so the
				// daemon's /proc scan blocks deletion. It ends with the host.
				if !lab {
					http.NotFound(w, r)
					return
				}
				name := r.URL.Query().Get("name")
				if name != "reseptikirja" {
					http.Error(w, "invalid fixture", 400)
					return
				}
				busyMu.Lock()
				defer busyMu.Unlock()
				if r.URL.Query().Get("stop") == "1" {
					for _, p := range busy {
						_ = p.Process.Kill()
						_ = p.Wait()
					}
					busy = nil
					w.WriteHeader(204)
					return
				}
				cmd := exec.Command("/bin/sleep", "600")
				cmd.Dir = filepath.Join(tmp, "alice", "src", name)
				if e := cmd.Start(); e != nil {
					http.Error(w, "fixture failed", 500)
					return
				}
				busy = append(busy, cmd)
				w.WriteHeader(204)
				return
			case "/fixture/cross-workspace":
				if e := crossWorkspaceFixture(filepath.Join(tmp, "alice"), r.URL.Query().Get("parent")); e != nil {
					http.Error(w, "fixture failed", 400)
					return
				}
				w.WriteHeader(204)
			case "/fixture/parked-worker":
				if e := writeParkedWorker(filepath.Join(tmp, "alice"), r.URL.Query().Get("parent")); e != nil {
					http.Error(w, "fixture failed", 400)
					return
				}
				w.WriteHeader(204)
			case "/fixture/taskfleet":
				// One spinoff of a parent session, in a native-shaped run record
				// whose manifest the snapshot's listing cache stamps.
				// ask=open|escalated gives the running worker an open
				// question to its parent (taskfleet node ask).
				q := r.URL.Query()
				if e := writeFakeTaskfleet(filepath.Join(tmp, "alice"), q.Get("parent"), q.Get("workspace"), q.Get("status"), q.Get("ask"), q.Get("resident"), q.Get("rounds"), q.Get("children")); e != nil {
					http.Error(w, "fixture failed", 400)
					return
				}
				if q.Get("harness") == "claude" {
					if e := writeFakeClaudeWorker(filepath.Join(tmp, "alice"), q.Get("workspace"), q.Get("history"), q.Get("landed") == "1"); e != nil {
						http.Error(w, "fixture failed", 400)
						return
					}
				}
				w.WriteHeader(204)
			case "/fixture/pi-start-fail":
				// on=1 makes every following Pi start fail; anything else ends it.
				flag := filepath.Join(tmp, "fakepi-start-fail")
				var err error
				if r.URL.Query().Get("on") == "1" {
					err = os.WriteFile(flag, nil, 0600)
				} else if err = os.Remove(flag); os.IsNotExist(err) {
					err = nil
				}
				if err != nil {
					http.Error(w, "fixture failed", 500)
					return
				}
				w.WriteHeader(204)
			case "/fixture/pi-restart":
				// Replace ephemeral leases as if each synthetic daemon restarted.
				for i, attempt := range attempts {
					attempt.Store(daemon.PiAttemptHandler(configs[i], trusters[i], devices[i], clearAuth[i]))
				}
				w.WriteHeader(204)
			case "/fixture/pi-device-hold":
				var e error
				switch r.URL.Query().Get("value") {
				case "on":
					e = os.WriteFile(piDeviceHold, nil, 0600)
				case "off":
					if e = os.Remove(piDeviceHold); errors.Is(e, os.ErrNotExist) {
						e = nil
					}
				default:
					http.Error(w, "unknown hold", 400)
					return
				}
				if e != nil {
					http.Error(w, "fixture failed", 500)
					return
				}
				w.WriteHeader(204)
			case "/fixture/ai-missing":
				// One person has no AI account while the others work: value=0
				// gives it back.
				aiMissing.Store(r.URL.Query().Get("user"), r.URL.Query().Get("value") != "0")
				w.WriteHeader(204)
			case "/fixture/pi-state":
				state := r.URL.Query().Get("value")
				if state != "missing" && state != "usable" && state != "unknown" {
					http.Error(w, "unknown state", 400)
					return
				}
				if e := os.WriteFile(piStateFile, []byte(state), 0600); e != nil {
					http.Error(w, "fixture failed", 500)
					return
				}
				w.WriteHeader(204)
			case "/fixture/gitea":
				giteaFixtureControl(giteaServer, w, r)
				return
			case "/fixture/gitlab":
				gitlabFixtureControl(gitlabServer, w, r)
				return
			case "/fixture/integrations":
				if !integrationFixture.set(r.URL.Query()) {
					http.Error(w, "unknown integration fixture action", 400)
					return
				}
				w.WriteHeader(204)
				return
			case "/fixture/integration-apps":
				if err := appFixture.fixture(r.URL.Query()); err != nil {
					http.Error(w, err.Error(), 400)
					return
				}
				w.WriteHeader(204)
			case "/fixture/access":
				if err := broker.fixture(r.URL.Query()); err != nil {
					http.Error(w, err.Error(), 400)
					return
				}
				w.WriteHeader(204)
			case "/fixture/expire":
				// Cross the browser session's renewable 90-day idle deadline.
				clock.Add(90*24 + 1)
				w.WriteHeader(204)
			case "/fixture/reset-clock":
				clock.Add(1)
				w.WriteHeader(204)
			default:
				http.NotFound(w, r)
			}
			return
		}
		if r.URL.Path == "/api/v1/events" && edgeHoldHead.Load() {
			w = &headHoldingWriter{ResponseWriter: w}
		}
		if !delayReply(w, r) {
			return
		}
		if r.URL.Path == "/api/v1/events" {
			serveSilenceable(w, r, product)
			return
		}
		steerHeld.hold(w, r, product)
	})
	ts.Config.Handler = handler
	ts.TLS = &tls.Config{MinVersion: tls.VersionTLS12}
	if pinCatalog != nil {
		pinCatalog.Start(context.Background())
		defer pinCatalog.Stop()
	}
	ts.StartTLS()
	defer func() { ts.CloseClientConnections(); ts.Close() }()
	fmt.Println("BROWSER_HOST_READY " + ts.URL)
	stop := make(chan os.Signal, 1)
	signal.Notify(stop, syscall.SIGINT, syscall.SIGTERM)

	defer signal.Stop(stop)
	for {
		select {
		case <-stop:
			return
		case <-gatewayRestart:
			// Replace the real TLS listener/server and the production gateway auth
			// instance. Only the durable session file and invented homes survive.
			address := ts.Listener.Addr().String()
			ts.CloseClientConnections()
			ts.Close()
			product = newProduct()
			ts = httptest.NewUnstartedServer(handler)
			_ = ts.Listener.Close()
			ts.Listener, e = net.Listen("tcp", address)
			if e != nil {
				log.Fatal(e)
			}
			ts.TLS = &tls.Config{MinVersion: tls.VersionTLS12}
			ts.StartTLS()
		}
	}
}

// upgradedWeb links every entry of the built bundle into dir and rewrites
// index.html so that its asset references carry ?release=n.
// headHoldingWriter sends the status and headers only with the first body
// bytes, as a buffering edge proxy does; a flush before them sends nothing.
type headHoldingWriter struct {
	http.ResponseWriter
	status int
	sent   bool
}

func (w *headHoldingWriter) WriteHeader(code int) {
	if w.status == 0 {
		w.status = code
	}
}

func (w *headHoldingWriter) Write(b []byte) (int, error) {
	if !w.sent && len(b) > 0 {
		w.sent = true
		if w.status == 0 {
			w.status = http.StatusOK
		}
		w.ResponseWriter.WriteHeader(w.status)
	}
	return w.ResponseWriter.Write(b)
}

func (w *headHoldingWriter) Flush() {
	if w.sent {
		w.ResponseWriter.(http.Flusher).Flush()
	}
}

func (w *headHoldingWriter) Unwrap() http.ResponseWriter { return w.ResponseWriter }

func upgradedWeb(source, dir string, n int) (string, error) {
	if e := os.Mkdir(dir, 0700); e != nil {
		return "", e
	}
	entries, e := os.ReadDir(source)
	if e != nil {
		return "", e
	}
	for _, entry := range entries {
		if entry.Name() == "index.html" {
			continue
		}
		if e := os.Symlink(filepath.Join(source, entry.Name()), filepath.Join(dir, entry.Name())); e != nil {
			return "", e
		}
	}
	index, e := os.ReadFile(filepath.Join(source, "index.html"))
	if e != nil {
		return "", e
	}
	mark := "?release=" + strconv.Itoa(n)
	page := strings.NewReplacer(`.js"`, `.js`+mark+`"`, `.css"`, `.css`+mark+`"`).Replace(string(index))
	return dir, os.WriteFile(filepath.Join(dir, "index.html"), []byte(page), 0600)
}

type fixtureBroker struct {
	access      *fixtureAccess
	identities  []gateway.Identity
	limits      sync.Map
	mu          sync.Mutex
	created     map[string]bool
	siteText    siterules.Snapshot
	ruleChoices []siterules.Choice
	// refusal is the broker failure every ensure answers with, as set by
	// /fixture/broker-refusal; empty answers normally.
	refusal atomic.Value
}

func (b *fixtureBroker) ReadSiteText() (siterules.Snapshot, error) {
	b.mu.Lock()
	defer b.mu.Unlock()
	if b.siteText.Revision == 0 {
		b.siteText.Revision = 1
	}
	return b.siteText, nil
}

func (b *fixtureBroker) SetSiteText(_ context.Context, revision uint64, text, actor string) (uint64, error) {
	b.mu.Lock()
	defer b.mu.Unlock()
	if revision != b.siteText.Revision {
		return 0, gateway.ErrSiteTextConflict
	}
	b.siteText.Revision++
	b.siteText.SiteText = text
	return b.siteText.Revision, nil
}

func (b *fixtureBroker) ruleStateLocked() siterules.AdminState {
	if b.siteText.Revision == 0 {
		b.siteText.Revision = 1
	}
	applied := siterules.EmptyDeclarations()
	// The Rules layout normally shows a locked example alongside editable
	// rules. The personal journey exercises a browser-editable ceiling.
	if os.Getenv("BROWSER_HOST_EDITOR_RULES") != "1" {
		applied.Entries = append(applied.Entries, siterules.Entry{Key: siterules.Key{For: siterules.Everyone, ID: siterules.EditorExtensions}, Value: json.RawMessage(`"builtin"`)})
	}
	browser := siterules.EmptyBrowser()
	browser.Entries = append(browser.Entries, b.ruleChoices...)
	facts, _ := siterules.Resolve(applied, browser)
	state := siterules.AdminState{Revision: b.siteText.Revision}
	for _, f := range facts {
		row := siterules.AdminFact{Fact: f}
		for _, c := range b.ruleChoices {
			if f.Source == siterules.FromBrowser && c.Key == f.Key {
				row.By, row.At = c.By, c.At
			}
		}
		state.Rows = append(state.Rows, row)
	}
	return state
}

func (b *fixtureBroker) ReadSiteRules(context.Context) (siterules.AdminState, error) {
	b.mu.Lock()
	defer b.mu.Unlock()
	return b.ruleStateLocked(), nil
}

// ReadSiteRulesSnapshot is what the synthetic gateway and daemons enforce. Only
// the rules this host applies for real are in it, with no revision, so the
// switches it configures itself (editor, public links) keep their settings.
func (b *fixtureBroker) ReadSiteRulesSnapshot() (siterules.Snapshot, error) {
	b.mu.Lock()
	defer b.mu.Unlock()
	var s siterules.Snapshot
	for _, row := range b.ruleStateLocked().Rows {
		switch row.ID {
		case siterules.AIProviders, siterules.AIOwnKeys, siterules.MailAccounts, siterules.SharedConversations, siterules.ExperimentSet, siterules.MicrosoftMaxLevel,
			siterules.ServerBrowser, siterules.ServerHistory, siterules.ReadPage, siterules.Editor, siterules.OwnMachines, siterules.ScheduledRuns:
			s.Entries = append(s.Entries, row.Fact)
		}
		// The fixture's own link and extension configuration wins until
		// a test explicitly sets either rule through the gateway.
		if row.Source == siterules.FromBrowser {
			switch row.ID {
			case siterules.PublicLinks:
				s.Entries, s.Revision = append(s.Entries, row.Fact), 1
			case siterules.EditorExtensions:
				s.Entries = append(s.Entries, row.Fact)
			}
		}
	}
	return s, nil
}

func (b *fixtureBroker) EditSiteRule(_ context.Context, edit siterules.Edit, actor string) (siterules.AdminState, error) {
	b.mu.Lock()
	defer b.mu.Unlock()
	if _, _, err := b.ruleStateLocked().Preview(edit); err != nil {
		return siterules.AdminState{}, err
	}
	b.ruleChoices = slices.DeleteFunc(b.ruleChoices, func(c siterules.Choice) bool { return c.Key == edit.Key })
	if edit.Value != nil {
		b.ruleChoices = append(b.ruleChoices, siterules.Choice{Entry: siterules.Entry{Key: edit.Key, Value: edit.Value}, By: actor, At: "2026-01-02T03:04:05Z"})
	}
	b.siteText.Revision++
	return b.ruleStateLocked(), nil
}

// Exchange binds each synthetic person at their first ensure on this host,
// as the broker reports it, so that login carries the site's plan.
func (b *fixtureBroker) Exchange(_ context.Context, r gateway.BrokerRequest) (gateway.BrokerReply, error) {
	if !b.admitted(r.ID) {
		return gateway.BrokerReply{}, gateway.BrokerDenied
	}
	if refusal, _ := b.refusal.Load().(string); r.Operation == "ensure" && refusal != "" {
		switch refusal {
		case "name_collision":
			return gateway.BrokerReply{}, gateway.BrokerCollision{Name: "alice"}
		case "uids_exhausted":
			return gateway.BrokerReply{}, gateway.BrokerUIDsExhausted
		default:
			return gateway.BrokerReply{}, gateway.BrokerStateUnavailable
		}
	}
	if r.Operation == "ensure" {
		// The first sign-in of a person who had none creates the binding.
		b.access.mu.Lock()
		delete(b.access.unbound, r.ID)
		b.access.mu.Unlock()
	}
	for _, m := range b.identities {
		if m.Subject == r.ID {
			b.mu.Lock()
			created := r.Operation == "ensure" && !b.created[m.Subject]
			if created {
				b.created[m.Subject] = true
			}
			b.mu.Unlock()
			return gateway.BrokerReply{Route: &gateway.BrokerRoute{UID: uint32(m.UID), Username: m.Username, Socket: m.Socket}, Epoch: 1, Generation: 1, Created: created}, nil
		}
	}
	return gateway.BrokerReply{}, gateway.BrokerDenied
}

func (b *fixtureBroker) ListBound(context.Context) ([]gateway.BoundUser, error) {
	b.access.mu.Lock()
	defer b.access.mu.Unlock()
	users := []gateway.BoundUser{}
	for _, m := range b.identities {
		if _, ok := b.bound(m.Subject); ok {
			users = append(users, gateway.BoundUser{ID: m.Subject, Username: m.Username})
		}
	}
	return users, nil
}
func (b *fixtureBroker) LookupBound(_ context.Context, id string) (bool, error) {
	b.access.mu.Lock()
	defer b.access.mu.Unlock()
	_, ok := b.bound(id)
	return ok, nil
}
func (b *fixtureBroker) ReadQuota(_ context.Context, id string) (gateway.Quota, gateway.QuotaFilesystem, error) {
	limit := uint64(8 << 30)
	if v, ok := b.limits.Load(id); ok {
		limit = v.(uint64)
	}
	return gateway.Quota{UsageBytes: 2 << 30, LimitBytes: limit}, gateway.QuotaFilesystem{CapacityBytes: 40 << 30, FreeBytes: 32 << 30}, nil
}
func (b *fixtureBroker) SetQuota(_ context.Context, id string, limit uint64) error {
	b.limits.Store(id, limit)
	return nil
}
func (b *fixtureBroker) ReadFilesystem(context.Context) (gateway.QuotaFilesystem, error) {
	return gateway.QuotaFilesystem{CapacityBytes: 40 << 30, FreeBytes: 32 << 30}, nil
}

// seedSeveralHistories writes three short settled native histories, titled
// "Arkistoitava 1".."Arkistoitava 3", with IDs 33333333-…-00000000000N.
func seedSeveralHistories(dir, cwd string) error {
	for n := 1; n <= 3; n++ {
		id := fmt.Sprintf("33333333-3333-4333-8333-%012d", n)
		rows := []map[string]any{
			{"type": "session", "version": 3, "id": id, "cwd": cwd},
			{"type": "message", "id": "u1", "message": map[string]any{"role": "user", "content": fmt.Sprintf("Arkistoitava %d", n)}},
			{"type": "message", "id": "a1", "message": map[string]any{"role": "assistant", "content": []map[string]any{{"type": "text", "text": "Selvä."}}}},
		}
		var b []byte
		for _, row := range rows {
			line, e := json.Marshal(row)
			if e != nil {
				return e
			}
			b = append(append(b, line...), '\n')
		}
		if e := os.WriteFile(filepath.Join(dir, fmt.Sprintf("several-%d.jsonl", n)), b, 0600); e != nil {
			return e
		}
	}
	return nil
}

func seedBrowserHistory(path, cwd string, count int) error {
	f, e := os.OpenFile(path, os.O_CREATE|os.O_TRUNC|os.O_WRONLY, 0600)
	if e != nil {
		return e
	}
	defer f.Close()
	encode := json.NewEncoder(f)
	if e := encode.Encode(map[string]any{"type": "session", "version": 3, "id": "11111111-1111-4111-8111-111111111111", "cwd": cwd}); e != nil {
		return e
	}
	for i := 0; i < count; i++ {
		content := fmt.Sprintf("Synteettinen viesti %d", i)
		if strings.Contains(cwd, "/bob/") {
			content = fmt.Sprintf("Bobin synteettinen viesti %d", i)
		}
		if i == count-3 {
			content = strings.Repeat("ä", 40000) + "<script>alert('bad')</script>"
		}
		row := map[string]any{"type": "message", "id": fmt.Sprintf("native%04d", i), "message": map[string]any{"role": "user", "content": content}}
		if i == count-1 {
			row["type"] = "unknown_fixture"
		}
		if e := encode.Encode(row); e != nil {
			return e
		}
	}
	return f.Sync()
}

const fakeTaskfleetRunID = "01m53wnktnxb4w2xgdd79a66de"
const fakeTaskfleetChildID = "01m53wnktnxb4w2xgdd79a66df"

const fakeTaskfleet = `#!/bin/sh
dir="$TASKFLEET_HOME"
case "$1 $2" in
 "version --output") printf '%s\n' '{"schema_version":1,"data":{"version":"0.15.0"}}' ;;
 "run list") test -f "$dir/fixture-list.json" && cat "$dir/fixture-list.json" || exit 1 ;;
 "run show") if [ -f "$dir/runs/$3/show.json" ]; then cat "$dir/runs/$3/show.json"; else test -f "$dir/fixture-show.json" && cat "$dir/fixture-show.json" || exit 1; fi ;;
 "run cancel")
   id="$3"
   if [ -f "$dir/fixture-cancel-fail" ]; then printf '%s\n' '{"schema_version":1,"error":{"code":"worker_stop_failed","message":"synthetic worker stop failure"}}' >&2; exit 1; fi
   for f in "$dir/fixture-show.json" "$dir/fixture-list.json" "$dir/runs/$id/manifest.json"; do
     if [ -f "$f" ]; then
       sed 's/"status":"running"/"status":"cancelled"/g; s/"status":"pending"/"status":"cancelled"/g' "$f" > "$f.tmp" && mv "$f.tmp" "$f"
     fi
   done
   if [ -f "$dir/fixture-child-id" ]; then
     cid=$(cat "$dir/fixture-child-id")
     for f in "$dir/runs/$cid/manifest.json"; do
       if [ -f "$f" ]; then
         sed 's/"status":"running"/"status":"cancelled"/g; s/"status":"pending"/"status":"cancelled"/g' "$f" > "$f.tmp" && mv "$f.tmp" "$f"
       fi
     done
   fi
   case " $* " in
     *" --with-children "*)
       sed 's/"status":"running"/"status":"cancelled"/g; s/"status":"pending"/"status":"cancelled"/g' "$dir/fixture-cancel-tree.json"
       ;;
     *)
       printf '{"schema_version":1,"data":{"run_id":"%s","cancelled_nodes":["n-0001"],"nodes_already_terminal":[],"already_cancelled":false,"live_children":[]}}\n' "$id"
       ;;
   esac
   ;;
 "run interrupt")
   id="$3"
   if [ -f "$dir/fixture-interrupt-fail" ]; then printf '%s\n' '{"schema_version":1,"error":{"code":"worker_still_running","message":"synthetic worker interrupt failure"}}' >&2; exit 1; fi
   for f in "$dir/fixture-show.json" "$dir/fixture-list.json" "$dir/runs/$id/manifest.json"; do
     if [ -f "$f" ]; then
       sed 's/"round_state":"working"/"round_state":"waiting"/g; s/"worker_running":true/"worker_running":false/g' "$f" > "$f.tmp" && mv "$f.tmp" "$f"
     fi
   done
   printf '{"schema_version":1,"data":{"run_id":"%s","node_id":"n-0001","resident_name":"ui-helper","harness":"pi","attempt":0,"outcome":"interrupted","round":1,"worker_state":"live","signals":["SIGTERM"],"next":"the worker is between rounds"}}\n' "$id"
   ;;
 *) exit 1 ;;
esac
`

func writeFakeTaskfleet(home, parent, workspace, status string, extra ...string) error {
	for len(extra) < 4 {
		extra = append(extra, "")
	}
	root := filepath.Join(home, ".taskfleet")
	if status == "none" {
		for _, name := range []string{"fixture-list.json", "fixture-show.json"} {
			if e := os.Remove(filepath.Join(root, name)); e != nil && !os.IsNotExist(e) {
				return e
			}
		}
		return os.RemoveAll(filepath.Join(root, "runs"))
	}
	if status == "empty" {
		// Installed and answering, with no runs at all.
		if e := os.MkdirAll(root, 0700); e != nil {
			return e
		}
		return os.WriteFile(filepath.Join(root, "fixture-list.json"), []byte(`{"schema_version":1,"data":{"runs":[]}}`+"\n"), 0600)
	}
	if !regexp.MustCompile(`^[0-9a-f-]{36}$`).MatchString(parent) || !regexp.MustCompile(`^[a-z-]+$`).MatchString(workspace) || status != "running" && status != "done" {
		return fmt.Errorf("invalid taskfleet fixture")
	}
	run := map[string]any{
		"run_id": fakeTaskfleetRunID, "kind": "spinoff", "title": "ui-test-ok", "status": status,
		"lifecycle": "headless", "agent_owner": "taskfleet", "source_branch": "main",
		"source_repo": filepath.Join(home, "src", workspace), "created_at": "2026-10-16T16:04:37.321422491Z",
		"created_by_session": map[string]string{"harness": "pi", "session_id": parent},
		"supervisor":         map[string]string{"state": "running"}, "node_transcripts": []any{},
		"preserved_work": []any{}, "report": map[string]string{"summary": "Synteettinen spinoff."},
	}
	ask, resident, rounds, children := extra[0], extra[1], extra[2], extra[3]
	if children != "" && children != "1" {
		return fmt.Errorf("invalid taskfleet children fixture")
	}
	if ask != "" {
		if status != "running" || ask != "open" && ask != "escalated" {
			return fmt.Errorf("invalid taskfleet ask fixture")
		}
		run["open_ask"] = map[string]any{"ask_id": 1, "node_id": "n-0001", "state": ask, "question": "Pudotetaanko v1-rajapinta?\nOhje sallii kumman tahansa.", "options": []string{"pidä", "pudota"}, "default": "pidä", "asked_at": "2026-12-27T10:00:00Z", "expires_at": "2999-01-01T00:00:00Z"}
	}
	if resident != "" {
		if status != "running" || resident != "waiting" && resident != "working" {
			return fmt.Errorf("invalid taskfleet resident fixture")
		}
		n := 1
		if rounds != "" {
			var err error
			if n, err = strconv.Atoi(rounds); err != nil || n < 0 {
				return fmt.Errorf("invalid taskfleet resident rounds")
			}
		}
		run["resident"] = map[string]any{"name": "ui-helper", "round_state": resident, "rounds_reported": n, "worker_running": resident == "working"}
	}
	if status == "done" {
		// Taskfleet records no end time; an ended run's manifest was last
		// written when it ended.
		run["manifest"] = map[string]string{"updated_at": time.Now().UTC().Format(time.RFC3339Nano)}
	}
	runs := []any{run}
	treeRuns := []any{map[string]any{
		"run_id": fakeTaskfleetRunID, "title": "ui-test-ok", "depth": 0,
		"parent_run_id": nil, "created_by_run_id": nil, "status": "running",
		"outcome": "stopped", "proven_ended": true,
	}}
	if children == "1" {
		child := map[string]any{
			"run_id": fakeTaskfleetChildID, "kind": "spinoff", "title": "ui-test-child", "status": "running",
			"lifecycle": "headless", "agent_owner": "taskfleet", "source_branch": "main",
			"source_repo": filepath.Join(home, "src", workspace), "created_at": "2026-10-16T16:05:37.321422491Z",
			"created_by_session": map[string]string{"harness": "pi", "session_id": parent},
			"parent_run_id":      fakeTaskfleetRunID,
			"supervisor":         map[string]string{"state": "running"}, "node_transcripts": []any{},
			"preserved_work": []any{}, "report": map[string]string{"summary": "Synteettinen lapsityöläinen."},
		}
		runs = append(runs, child)
		treeRuns = append(treeRuns, map[string]any{
			"run_id": fakeTaskfleetChildID, "title": "ui-test-child", "depth": 1,
			"parent_run_id": fakeTaskfleetRunID, "created_by_run_id": nil,
			"status": "running", "outcome": "stopped", "proven_ended": true,
		})
	}
	dir := filepath.Join(root, "runs", fakeTaskfleetRunID)
	if e := os.MkdirAll(dir, 0700); e != nil {
		return e
	}
	files := map[string]any{
		"fixture-list.json":                             map[string]any{"schema_version": 1, "data": map[string]any{"runs": runs}},
		"fixture-show.json":                             map[string]any{"schema_version": 1, "data": run},
		"fixture-cancel-tree.json":                      map[string]any{"schema_version": 1, "data": map[string]any{"run_id": fakeTaskfleetRunID, "dry_run": false, "complete": true, "runs": treeRuns}},
		"runs/" + fakeTaskfleetRunID + "/manifest.json": run,
	}
	if children == "1" {
		childDir := filepath.Join(root, "runs", fakeTaskfleetChildID)
		if e := os.MkdirAll(childDir, 0700); e != nil {
			return e
		}
		files["fixture-child-id"] = fakeTaskfleetChildID
		files["runs/"+fakeTaskfleetChildID+"/show.json"] = map[string]any{"schema_version": 1, "data": runs[1]}
		files["runs/"+fakeTaskfleetChildID+"/manifest.json"] = runs[1]
	} else if e := os.Remove(filepath.Join(root, "fixture-child-id")); e != nil && !os.IsNotExist(e) {
		return e
	}
	for name, value := range files {
		var b []byte
		if text, ok := value.(string); ok {
			b = []byte(text)
		} else {
			b, _ = json.Marshal(value)
		}
		if e := os.WriteFile(filepath.Join(root, name), b, 0600); e != nil {
			return e
		}
	}
	return nil
}

func (b *fixtureBroker) ListQuotas(ctx context.Context) ([]gateway.QuotaRow, gateway.QuotaFilesystem, error) {
	users, err := b.ListBound(ctx)
	if err != nil {
		return nil, gateway.QuotaFilesystem{}, err
	}
	rows := make([]gateway.QuotaRow, 0, len(users))
	var fs gateway.QuotaFilesystem
	for _, u := range users {
		q, disk, err := b.ReadQuota(ctx, u.ID)
		if err != nil {
			return nil, fs, err
		}
		fs = disk
		rows = append(rows, gateway.QuotaRow{BoundUser: u, Quota: q, RemovalDue: b.removalDue(u.ID)})
	}
	return rows, fs, nil
}

// writePreviewFixtures gives the editor one file of each previewable kind:
// Markdown for the preview and heading folds, a table, a picture and a page.
func writePreviewFixtures(dir string) {
	// Markdown for the editor's preview and heading folds.
	_ = os.WriteFile(filepath.Join(dir, "notes.md"), []byte("# Muistiinpanot\n\nJohdanto.\n\n## Kaavio\n\n```mermaid\ngraph LR\n  A --> B\n```\n\n## Loppu\n\nViimeinen rivi.\n"), 0600)
	// A table, a picture and a page for the editor's other previews.
	_ = os.WriteFile(filepath.Join(dir, "taulu.csv"), []byte(browserTable()), 0600)
	_ = os.WriteFile(filepath.Join(dir, "tunnus.svg"), []byte(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 80" width="120" height="80"><script>document.title="svg-ran"</script><rect x="10" y="10" width="100" height="60" rx="8" fill="teal"/><image href="https://example.test/tracker.png" width="1" height="1"/></svg>
`), 0600)
	_ = os.WriteFile(filepath.Join(dir, "sivu.html"), []byte(`<!doctype html>
<html>
<head>
<title>Kutsu</title>
<link rel="stylesheet" href="tyyli.css">
<style>h1 { color: teal; }</style>
</head>
<body>
<h1>Kutsu</h1>
<p>Tervetuloa <a href="https://example.test/">sivuille</a>.</p>
<img src="kuva.png" alt="kuva">
<script>document.body.dataset.ran = "1"; fetch("https://example.test/beacon");</script>
</body>
</html>
`), 0600)
}

// browserTable is a semicolon CSV long enough to scroll, with a quoted line
// break, so a row and its text line numbers part ways.
func browserTable() string {
	var b strings.Builder
	b.WriteString("Nimi;Ryhmä;Maksettu\n")
	b.WriteString("\"Kaksi\nriviä\";A;125\n")
	for i := 1; i <= 200; i++ {
		fmt.Fprintf(&b, "Henkilö %d;%c;%d\n", i, 'A'+rune(i%2), i*5)
	}
	return b.String()
}
