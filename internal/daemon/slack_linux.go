//go:build linux

package daemon

import (
	_ "embed"
	"encoding/json"
	jsonv2 "encoding/json/v2"
	"errors"
	"io"
	"net/http"
	"os"
	"path/filepath"
	"strconv"
	"strings"

	"github.com/open-habitat/open-habitat/internal/integrationapps"
	"github.com/open-habitat/open-habitat/internal/ironproxy"
	"github.com/open-habitat/open-habitat/internal/slackread"
	"github.com/open-habitat/open-habitat/internal/transport"
	"golang.org/x/sys/unix"
)

func slackSentinelFile(team string) string { return "slack-" + team + ".sentinel" }

func slackRequest(cfg transport.Config, trusted func(*http.Request) bool, w http.ResponseWriter, r *http.Request, path string, dst any) bool {
	if !historyAuthorized(cfg, trusted, r) {
		snapshotError(w, 403, "peer_denied")
		return false
	}
	if r.Method != http.MethodPost || r.URL.EscapedPath() != path || r.URL.RawQuery != "" || r.URL.ForceQuery || r.Header.Get("Content-Type") != "application/json" || r.ContentLength <= 0 || r.ContentLength > 4096 || len(r.TransferEncoding) != 0 {
		snapshotError(w, 400, "invalid_request")
		return false
	}
	raw, err := io.ReadAll(io.LimitReader(r.Body, 4097))
	if err != nil || len(raw) > 4096 || jsonv2.Unmarshal(raw, dst, jsonv2.RejectUnknownMembers(true)) != nil {
		snapshotError(w, 400, "invalid_request")
		return false
	}
	return true
}

// slackHandoff is mounted on the existing gateway-owned daemon socket only.
func slackHandoff(cfg transport.Config, trusted func(*http.Request) bool) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		var req slackread.Handoff
		if !slackRequest(cfg, trusted, w, r, slackread.HandoffPath, &req) {
			return
		}
		if !integrationapps.ValidSlackWorkspaceID(req.TeamID) || req.Binding != nil && !req.Binding.Valid() {
			snapshotError(w, 400, "invalid_request")
			return
		}
		name := slackSentinelFile(req.TeamID)
		var err error
		if req.Binding == nil {
			var fd int
			fd, err = stateDir(cfg.Home, false)
			if err == nil {
				defer unix.Close(fd)
				err = unix.Unlinkat(fd, name, 0)
				if err == nil {
					err = unix.Fsync(fd)
				}
			}
			if errors.Is(err, unix.ENOENT) {
				err = nil
			}
		} else {
			b, _ := json.Marshal(req.Binding)
			err = writeStateFile(cfg.Home, name, b)
		}
		if err != nil {
			snapshotError(w, 503, "slack_unavailable")
			return
		}
		historyJSON(w, map[string]string{"outcome": "saved"})
	}
}

func readSlackBinding(fd int, name string) (slackread.Binding, bool) {
	b, status := readSmall(unix.Openat2, fd, name, 1024)
	var binding slackread.Binding
	ok := status == "valid" && jsonv2.Unmarshal(b, &binding, jsonv2.RejectUnknownMembers(true)) == nil && binding.Valid()
	return binding, ok
}

func slackAgentRead(cfg transport.Config, trusted func(*http.Request) bool, ironDir string) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		var q slackread.Query
		if !slackRequest(cfg, trusted, w, r, slackread.AgentPath, &q) {
			return
		}
		if !q.Valid() {
			snapshotError(w, 400, "invalid_request")
			return
		}
		fd, err := stateDir(cfg.Home, false)
		if err != nil {
			snapshotError(w, 503, "slack_unavailable")
			return
		}
		binding, ok := readSlackBinding(fd, slackSentinelFile(q.TeamID))
		unix.Close(fd)
		if !ok {
			snapshotError(w, 503, "slack_unavailable")
			return
		}
		content, err := slackread.Read(r.Context(), ironDir, binding, q)
		var limited slackread.RateLimited
		switch {
		case errors.As(err, &limited):
			if limited.Seconds > 0 {
				w.Header().Set("Retry-After", strconv.Itoa(limited.Seconds))
			}
			snapshotError(w, 429, limited.Error())
		case errors.Is(err, slackread.ErrMissingScope):
			snapshotError(w, 403, err.Error())
		case err != nil:
			snapshotError(w, 503, "slack_unavailable")
		default:
			historyJSON(w, struct {
				SchemaVersion int             `json:"schema_version"`
				Result        json.RawMessage `json:"result"`
			}{1, content})
		}
	}
}

func slackAgentRoute(cfg transport.Config) http.Handler {
	return slackAgentRead(cfg, transport.AgentPeer, ironproxy.RunDirectory)
}

//go:embed slack-extension.mjs
var slackExtension string

// Install native Pi tools only when a workspace is connected at launch.
// Daemon reads resolve the current sentinel again on every call, so open Pi
// sessions do not keep an old credential or continue after disconnection.
func installSlackExtension(home, launchDir string) (string, error) {
	fd, err := stateDir(home, false)
	if err != nil {
		return "", nil
	}
	dir := os.NewFile(uintptr(fd), "slack state")
	defer dir.Close()
	entries, err := dir.ReadDir(-1)
	if err != nil {
		return "", nil
	}
	teams := []string{}
	for _, e := range entries {
		team, ok := strings.CutPrefix(e.Name(), "slack-")
		team, suffix := strings.CutSuffix(team, ".sentinel")
		if !ok || !suffix || !integrationapps.ValidSlackWorkspaceID(team) {
			continue
		}
		if _, ok := readSlackBinding(fd, e.Name()); ok {
			teams = append(teams, team)
		}
		if len(teams) == 8 {
			break
		}
	}
	if len(teams) == 0 {
		return "", nil
	}
	binary, err := os.Executable()
	if err != nil {
		return "", err
	}
	binding, _ := json.Marshal(struct {
		Binary string   `json:"binary"`
		Teams  []string `json:"teams"`
	}{binary, teams})
	path := filepath.Join(launchDir, "slack-extension.mjs")
	return path, os.WriteFile(path, []byte("const localSlack = "+string(binding)+";\n"+slackExtension), 0400)
}
