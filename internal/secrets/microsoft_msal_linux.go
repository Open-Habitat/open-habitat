//go:build linux

package secrets

import (
	"bytes"
	"context"
	"encoding/json"
	"io"
	"os"
	"os/exec"
	"path/filepath"
	"syscall"
	"time"

	"golang.org/x/sys/unix"

	"github.com/open-habitat/open-habitat/internal/deathsig"
	"github.com/open-habitat/open-habitat/internal/integrationapps"
)

// The MSAL step is a fixed operator-installed program run once per exchange
// under the companion's UID (runtime/profiles/integrations/
// microsoft-protected.mjs). It gets everything on stdin and answers on
// stdout; it opens no file, so the companion alone decides when a rotated
// cache is durable and when its token may be used.

type microsoftMSALRequest struct {
	Op        string `json:"op"` // exchange | refresh
	Client    string `json:"client_id"`
	Tenant    string `json:"tenant_id"`
	Assertion string `json:"assertion"`
	// exchange
	Code     string `json:"code,omitempty"`
	Verifier string `json:"verifier,omitempty"`
	Nonce    string `json:"nonce,omitempty"`
	Redirect string `json:"redirect_uri,omitempty"`
	// refresh
	Home   string `json:"home_account_id,omitempty"`
	Object string `json:"local_account_id,omitempty"`
	Cache  string `json:"cache,omitempty"`
}

type microsoftMSALResult struct {
	Home    string   `json:"home_account_id"`
	Object  string   `json:"local_account_id"`
	Scopes  []string `json:"scopes"`
	Expires int64    `json:"expires_at"`
	Access  string   `json:"access_token"`
	Cache   string   `json:"cache"`
}

// Outcomes of a step that produced no token. Anything unrecognised, a dead
// child included, is uncertain.
const (
	msalTemporary   = "temporary"
	msalUncertain   = "uncertain"
	msalInteraction = "interaction"
	msalApplication = "application"
	msalMismatch    = "mismatch"
	msalInvalid     = "invalid"
)

const (
	msalTimeout    = 25 * time.Second
	maxMSALMessage = 2 << 20
	maxMSALCache   = 1 << 20
)

type microsoftMSAL func(context.Context, microsoftMSALRequest) (microsoftMSALResult, string)

// microsoftAdapterPath is the adapter root's operator file names now, or
// false: an installation without it has no protected Microsoft.
func microsoftAdapterPath() (string, bool) {
	data, err := readRootFile(integrationapps.Path, integrationapps.MaxFile)
	if err != nil {
		return "", false
	}
	var file struct {
		Tools map[string]string `json:"tools"`
	}
	if json.Unmarshal(data, &file) != nil {
		return "", false
	}
	path := file.Tools["microsoft-protected"]
	if path == "" || !filepath.IsAbs(path) || filepath.Clean(path) != path {
		return "", false
	}
	// The stable profile path goes through a link root owns, so this follows
	// links but accepts only root's own, unwritable program and directories.
	real, err := filepath.EvalSymlinks(path)
	if err != nil {
		return "", false
	}
	var st unix.Stat_t
	if unix.Lstat(real, &st) != nil || st.Mode&unix.S_IFMT != unix.S_IFREG || st.Mode&0111 == 0 || st.Uid != 0 || st.Mode&0022 != 0 || !rootDirs(real) || !rootDirs(path) {
		return "", false
	}
	return real, true
}

// rootDirs reports whether every directory above path is root's alone.
func rootDirs(path string) bool {
	for dir := filepath.Dir(path); ; dir = filepath.Dir(dir) {
		var st unix.Stat_t
		if unix.Stat(dir, &st) != nil || st.Mode&unix.S_IFMT != unix.S_IFDIR || st.Uid != 0 || st.Mode&0022 != 0 {
			return false
		}
		if dir == "/" {
			return true
		}
	}
}

func readRootFile(path string, max int64) ([]byte, error) {
	if !rootDirs(path) {
		return nil, ErrRefused
	}
	f, err := os.OpenFile(path, os.O_RDONLY|unix.O_NOFOLLOW|unix.O_NONBLOCK, 0)
	if err != nil {
		return nil, ErrRefused
	}
	defer f.Close()
	var st unix.Stat_t
	if unix.Fstat(int(f.Fd()), &st) != nil || st.Mode&unix.S_IFMT != unix.S_IFREG || st.Uid != 0 || st.Mode&0022 != 0 || st.Nlink != 1 {
		return nil, ErrRefused
	}
	b, err := io.ReadAll(io.LimitReader(f, max+1))
	if err != nil || int64(len(b)) > max {
		return nil, ErrRefused
	}
	return b, nil
}

// runMicrosoftMSAL performs one step with the installed adapter. Ending ctx
// kills the child, and a killed child is uncertain like any other lost answer.
func runMicrosoftMSAL(ctx context.Context, r microsoftMSALRequest) (microsoftMSALResult, string) {
	path, ok := microsoftAdapterPath()
	if !ok {
		return microsoftMSALResult{}, msalTemporary
	}
	in, err := json.Marshal(r)
	if err != nil || len(in) > maxMSALMessage {
		return microsoftMSALResult{}, msalInvalid
	}
	ctx, cancel := context.WithTimeout(ctx, msalTimeout)
	defer cancel()
	cmd := exec.CommandContext(ctx, path)
	cmd.Dir = "/"
	cmd.Env = []string{"LANG=C.UTF-8", "PATH=/usr/bin:/bin"}
	cmd.Stdin = bytes.NewReader(in)
	out := &boundedBuffer{limit: maxMSALMessage}
	cmd.Stdout = out
	cmd.SysProcAttr = &syscall.SysProcAttr{Setpgid: true}
	cmd.Cancel = func() error { return syscall.Kill(-cmd.Process.Pid, syscall.SIGKILL) }
	cmd.WaitDelay = time.Second
	if deathsig.Start(cmd, syscall.SIGKILL) != nil {
		return microsoftMSALResult{}, msalTemporary
	}
	if cmd.Wait() != nil || out.over {
		return microsoftMSALResult{}, msalUncertain
	}
	var answer struct {
		Result *microsoftMSALResult `json:"result"`
		Reason string               `json:"reason"`
	}
	d := json.NewDecoder(&out.buf)
	d.DisallowUnknownFields()
	if d.Decode(&answer) != nil || d.Decode(new(json.RawMessage)) != io.EOF || (answer.Result == nil) == (answer.Reason == "") {
		return microsoftMSALResult{}, msalUncertain
	}
	if answer.Result == nil {
		switch answer.Reason {
		case msalTemporary, msalInteraction, msalApplication, msalMismatch, msalInvalid:
			return microsoftMSALResult{}, answer.Reason
		}
		return microsoftMSALResult{}, msalUncertain
	}
	return *answer.Result, ""
}

// boundedBuffer hides bytes.Buffer's ReadFrom, which would skip the bound.
type boundedBuffer struct {
	buf   bytes.Buffer
	limit int
	over  bool
}

func (b *boundedBuffer) Write(p []byte) (int, error) {
	if b.buf.Len()+len(p) > b.limit {
		b.over = true
		return 0, io.ErrShortWrite
	}
	return b.buf.Write(p)
}

// microsoftHome is MSAL's homeAccountId as the adapter admits it.
func validMicrosoftHome(s string) bool {
	if len(s) < 1 || len(s) > 160 {
		return false
	}
	for _, c := range s {
		if !(c >= 'a' && c <= 'z' || c >= 'A' && c <= 'Z' || c >= '0' && c <= '9' || c == '.' || c == '_' || c == '-') {
			return false
		}
	}
	return true
}

// token checks an adapter result and turns it into the token of identity.
func (r microsoftMSALResult) token(client, tenant string) (microsoftToken, bool) {
	id := microsoftIdentity{Tenant: tenant, Client: client, HomeAccount: r.Home, LocalObject: r.Object}
	expires := time.Unix(r.Expires, 0)
	if !id.valid() || !validMicrosoftHome(r.Home) || r.Cache == "" || len(r.Cache) > maxMSALCache || len(r.Scopes) > 64 || !microsoftBearer.MatchString(r.Access) ||
		!expires.After(time.Now()) || expires.After(time.Now().Add(48*time.Hour)) {
		return microsoftToken{}, false
	}
	// The adapter asked for Graph's .default and refuses a grant that names
	// another resource.
	return microsoftToken{identity: id, audience: "https://" + microsoftGraphHost, scopes: r.Scopes, expires: expires, bearer: r.Access}, true
}
