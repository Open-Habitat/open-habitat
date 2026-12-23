//go:build linux

package daemon

import (
	"bufio"
	"context"
	_ "embed"
	"encoding/json"
	"io"
	"net/http"
	"net/url"
	"os"
	"os/exec"
	"strings"
	"sync"
	"time"

	"github.com/open-habitat/open-habitat/internal/transport"
)

const googleLoginPath = "/api/v1/pi/google-login"

//go:embed pi_google_login_helper.mjs
var piGoogleLoginHelper string

// Pi owns the Google AI Ultra plan sign-in and its stored credential; the host
// keeps only an expiring, adapter-owned process lease, never a token. The
// browser the person signs in with is not on this machine, so Google's
// redirect to this machine's loopback fails to load there; the person copies
// that address from the browser's address bar and the daemon relays it to Pi,
// which exchanges the code itself. Browser session owners and the own-UID agent
// owner occupy disjoint namespaces, as for the Claude sign-in.
type googleLogin struct {
	mu                    sync.Mutex
	device                *PiDevice
	owner, id, state, uri string
	// The loopback address Pi listens on and the sign-in's state, from the
	// authorization URL: the only redirect address the daemon passes on.
	redirectHost, signInState string
	until                     time.Time
	cancel                    context.CancelFunc
	input                     io.WriteCloser
	submitted                 bool
	// A cancelled child can still write Pi's store until it is reaped.
	done chan struct{}
	// Synthetic Google for same-UID tests (a Node preload that answers the
	// token endpoint); honoured only for a fixture home, never in production.
	fixturePreload string
	// onSignedIn hears of a completed sign-in, which ends the conversations'
	// record of the provider refusing them.
	onSignedIn func()
}

type googleLoginResponse struct {
	SchemaVersion   int    `json:"schema_version"`
	State           string `json:"state"`
	AttemptID       string `json:"attempt_id,omitempty"`
	VerificationURI string `json:"verification_uri,omitempty"`
}

type googleFrame struct {
	Type  string `json:"type"`
	State string `json:"state,omitempty"`
	URL   string `json:"url,omitempty"`
}

// GoogleLoginHandler serves the browser's Google AI Ultra plan sign-in.
func GoogleLoginHandler(cfg transport.Config, trusted func(*http.Request) bool, p *PiDevice) http.Handler {
	return (&googleLogin{device: p}).handler(cfg, trusted)
}

// GoogleLoginHandlerWithFixture is GoogleLoginHandler against a synthetic
// Google: preload is a Node module that answers the token endpoint.
func GoogleLoginHandlerWithFixture(cfg transport.Config, trusted func(*http.Request) bool, p *PiDevice, preload string) http.Handler {
	return (&googleLogin{device: p, fixturePreload: preload}).handler(cfg, trusted)
}

func (a *googleLogin) command(ctx context.Context, action string) (*exec.Cmd, error) {
	if err := a.device.validateConfiguration(); err != nil {
		return nil, err
	}
	// Pi's native auth storage follows symlinks and does not repair old file modes.
	if err := a.device.validateCredentials(); err != nil {
		return nil, err
	}
	// -e contains only static helper code. Pi module paths are operator-controlled.
	args := []string{}
	if a.fixturePreload != "" && a.device.FixtureHome {
		args = append(args, "--import", a.fixturePreload)
	}
	args = append(args, "--input-type=module", "--eval", piGoogleLoginHelper, a.device.Entry, a.device.Manifest, action)
	cmd := exec.CommandContext(ctx, a.device.Node, args...)
	var env []string
	for _, item := range os.Environ() {
		// Do not let ambient Pi directory or Node preloads redirect native credentials.
		if strings.HasPrefix(item, "PI_CODING_AGENT_DIR=") || strings.HasPrefix(item, "NODE_OPTIONS=") || strings.HasPrefix(item, "HOME=") {
			continue
		}
		env = append(env, item)
	}
	cmd.Env = append(env, "HOME="+a.device.Home, "PI_OFFLINE=1")
	cmd.Dir = a.device.Home
	cmd.Stderr = &storageDiagnostics{operation: "pi_google_login"} // Native errors may contain secrets.
	// No Pdeathsig: it fires when the forking OS thread exits, which Go does
	// to a thread another goroutine locked and left. The helper ends when its
	// stdin closes, which also covers a killed daemon.
	cmd.WaitDelay = time.Second
	return cmd, nil
}

// status asks Pi whether the stored plan sign-in is still usable.
func (a *googleLogin) status(parent context.Context) string {
	ctx, cancel := context.WithTimeout(parent, 15*time.Second)
	defer cancel()
	cmd, err := a.command(ctx, "status")
	if err != nil {
		return "unavailable"
	}
	in, err := cmd.StdinPipe()
	if err != nil {
		return "unknown"
	}
	// The parent pipe stays open for the life of the child.
	defer in.Close()
	var out limitedOutput
	cmd.Stdout = &out
	if err := cmd.Run(); err != nil || out.overflow {
		return "unknown"
	}
	var frame googleFrame
	if json.Unmarshal([]byte(strings.TrimSpace(string(out.data))), &frame) != nil || frame.Type != "status" {
		return "unknown"
	}
	switch frame.State {
	case "usable":
		return "completed"
	case "missing":
		return "missing"
	}
	return "unknown"
}

// googleAuthorization checks the authorization URL Pi reports and returns the
// loopback address Pi listens on and the sign-in's state.
func googleAuthorization(raw string) (redirectHost, state string, ok bool) {
	if len(raw) > 4096 {
		return "", "", false
	}
	u, err := url.Parse(raw)
	if err != nil || u.Scheme != "https" || u.Host != "accounts.google.com" || u.Path != "/o/oauth2/v2/auth" || u.User != nil || u.Fragment != "" {
		return "", "", false
	}
	q := u.Query()
	redirect, err := url.Parse(q.Get("redirect_uri"))
	if err != nil || redirect.Scheme != "http" || redirect.Hostname() != "127.0.0.1" || redirect.Port() == "" || redirect.Path != "/oauth2callback" || redirect.RawQuery != "" || redirect.User != nil {
		return "", "", false
	}
	if q.Get("response_type") != "code" || q.Get("code_challenge_method") != "S256" || q.Get("state") == "" || q.Get("code_challenge") == "" {
		return "", "", false
	}
	return redirect.Host, q.Get("state"), true
}

// googleCallbackMatches reports whether the pasted address is the redirect of
// this attempt: Pi's loopback address with this attempt's state. Anything
// else never reaches Pi.
func (a *googleLogin) callbackMatches(raw string) bool {
	u, err := url.Parse(raw)
	if err != nil || u.Scheme != "http" || u.Host != a.redirectHost || u.Path != "/oauth2callback" || u.User != nil || u.Fragment != "" {
		return false
	}
	q := u.Query()
	return q.Get("state") == a.signInState && (q.Get("code") != "" || q.Get("error") != "")
}

func (a *googleLogin) stop() {
	if a.cancel != nil {
		a.cancel()
	}
	if a.input != nil {
		_ = a.input.Close()
	}
	a.input = nil
	a.uri = ""
	a.state = "unknown"
}

func (a *googleLogin) start(owner string) error {
	// The credential store and runtime checks happen at each spawn, as for every native operation.
	ctx, cancel := context.WithTimeout(context.Background(), 10*time.Minute)
	cmd, err := a.command(ctx, "login")
	if err != nil {
		cancel()
		return err
	}
	input, err := cmd.StdinPipe()
	if err != nil {
		cancel()
		return err
	}
	output, err := cmd.StdoutPipe()
	if err != nil {
		cancel()
		_ = input.Close()
		return err
	}
	if err = cmd.Start(); err != nil {
		cancel()
		_ = input.Close()
		return err
	}
	// A monotonic per-process generation is sufficient: the session token, never
	// this ID, supplies ownership. An old tab cannot submit to a newer generation.
	id := time.Now().UTC().Format("20060102T150405.000000000")
	a.owner, a.id, a.state, a.uri = owner, id, "pending", ""
	a.redirectHost, a.signInState = "", ""
	a.until = time.Now().Add(10 * time.Minute)
	a.input = input
	a.cancel = cancel
	a.submitted = false
	done := make(chan struct{})
	a.done = done
	go func() {
		defer close(done)
		scanner := bufio.NewScanner(output)
		scanner.Buffer(make([]byte, 1024), 8192)
		completed, frames := false, 0
		for scanner.Scan() {
			frames++
			var frame googleFrame
			if frames > 2 || json.Unmarshal(scanner.Bytes(), &frame) != nil {
				cancel()
				break
			}
			switch frame.Type {
			case "auth_url":
				host, state, ok := googleAuthorization(frame.URL)
				if !ok || frames != 1 {
					cancel()
					break
				}
				a.mu.Lock()
				if a.id == id && a.state == "pending" {
					a.state, a.uri, a.redirectHost, a.signInState = "code", frame.URL, host, state
				}
				a.mu.Unlock()
			case "completed":
				completed = frames == 2
			}
		}
		if scanner.Err() != nil {
			cancel()
		}
		err := cmd.Wait()
		_ = input.Close()
		state := "unknown"
		if err == nil && completed && ctx.Err() == nil {
			state = a.status(ctx)
		}
		a.mu.Lock()
		signedIn := a.onSignedIn
		if a.id == id && a.state != "unknown" {
			a.state = state
			a.uri = ""
			a.input = nil
		}
		a.mu.Unlock()
		if state == "completed" && signedIn != nil {
			signedIn()
		}
		cancel()
	}()
	return nil
}

func (a *googleLogin) handler(cfg transport.Config, trusted func(*http.Request) bool) http.Handler {
	return a.handlerAt(cfg, trusted, googleLoginPath, false)
}

func (a *googleLogin) handlerAt(cfg transport.Config, trusted func(*http.Request) bool, path string, agent bool) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Path != path || r.RequestURI != path || r.URL.RawQuery != "" || !historyAuthorized(cfg, trusted, r) {
			snapshotError(w, 403, "cross_user_denied")
			return
		}
		owner := "agent-own-uid"
		if !agent {
			tokens := r.Header.Values("X-Agent-Host-Session")
			if len(tokens) != 1 || !sessionToken.MatchString(tokens[0]) {
				snapshotError(w, 403, "cross_user_denied")
				return
			}
			owner = tokens[0]
		}
		var body struct {
			AttemptID   string `json:"attempt_id"`
			CallbackURL string `json:"callback_url"`
		}
		switch r.Method {
		case "PUT", "DELETE":
			if decodeControl(r, &body, 4096) != nil || body.AttemptID == "" || (r.Method == "PUT" && (len(body.CallbackURL) < 40 || len(body.CallbackURL) > 2048 || strings.ContainsAny(body.CallbackURL, "\r\n"))) || (r.Method == "DELETE" && body.CallbackURL != "") {
				snapshotError(w, 400, "invalid_request")
				return
			}
		case "GET", "POST":
			if r.ContentLength > 0 || len(r.TransferEncoding) > 0 {
				snapshotError(w, 400, "invalid_request")
				return
			}
		default:
			snapshotError(w, 405, "method_not_allowed")
			return
		}
		if (r.Method == "POST" || r.Method == "PUT") && a.device.refuseNewConnection(w, "google-ai-ultra") {
			return
		}
		a.mu.Lock()
		defer a.mu.Unlock()
		if a.owner != "" && time.Now().After(a.until) {
			a.stop()
			a.owner = ""
			a.id = ""
		}
		if r.Method == "POST" {
			if a.done != nil && !channelClosed(a.done) {
				snapshotError(w, 409, "attempt_active")
				return
			}
			// A finished or cancelled attempt does not hold the lease: the live
			// child, if any, was fenced by done above.
			if a.owner != "" && (a.state == "pending" || a.state == "code") {
				snapshotError(w, 409, "attempt_active")
				return
			}
			if err := a.start(owner); err != nil {
				snapshotError(w, 503, "native_unavailable")
				return
			}
		} else if r.Method != "GET" {
			if a.owner != owner || a.id != body.AttemptID {
				snapshotError(w, 404, "attempt_not_found")
				return
			}
			if r.Method == "DELETE" {
				a.stop()
			} else {
				if a.state != "code" || a.submitted || a.input == nil {
					snapshotError(w, 409, "attempt_active")
					return
				}
				if !a.callbackMatches(body.CallbackURL) {
					snapshotError(w, 400, "invalid_request")
					return
				}
				a.submitted = true
				// Small bounded pipe write; the address, which carries the one-time
				// code, is not retained in the lease.
				if _, err := io.WriteString(a.input, body.CallbackURL+"\n"); err != nil {
					a.stop()
				}
			}
		}
		result := googleLoginResponse{SchemaVersion: 1}
		if a.owner == owner {
			result.State = a.state
			result.AttemptID = a.id
			result.VerificationURI = a.uri
			if result.State == "completed" {
				// Completion is a process outcome, not a credential cache.
				// Reobserve native sign-out or expiry on an explicit status read.
				a.mu.Unlock()
				result.State = a.status(r.Context())
				a.mu.Lock()
				if a.owner != owner || a.id != result.AttemptID {
					snapshotError(w, 404, "attempt_not_found")
					return
				}
				// Cancellation won while native status was running.
				if a.state != "completed" {
					result.State = a.state
				}
			}
			// An attempt that ended without completing says nothing about the
			// stored sign-in, which may still be usable: read Pi again.
			if a.state == "unknown" && r.Method == "GET" && (a.done == nil || channelClosed(a.done)) {
				id := a.id
				a.mu.Unlock()
				state := a.status(r.Context())
				a.mu.Lock()
				if a.owner == owner && a.id == id && a.state == "unknown" && state != "unavailable" {
					// Not this attempt's outcome, so not its completion either.
					result.State, result.AttemptID = state, ""
				}
			}
		} else {
			// A different browser may read native presence, never this lease.
			// Slow native I/O must not prevent its owner from cancelling.
			a.mu.Unlock()
			result.State = a.status(r.Context())
			a.mu.Lock()
		}
		historyJSON(w, result)
	})
}
