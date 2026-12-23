//go:build linux

package daemon

import (
	"bytes"
	"encoding/json"
	"errors"
	"io"
	"log/syslog"
	"net/url"
	"os"
	"path/filepath"
	"strings"

	"github.com/open-habitat/open-habitat/internal/siterules"
	"github.com/open-habitat/open-habitat/runtime/core/providerregistry"
	"golang.org/x/sys/unix"
)

// Native Claude's aliases and resumed model are its own. Its Anthropic route
// is not chat-only. An Anthropic-compatible endpoint may instead be a plan
// route: check every applicable endpoint source before handing off unchanged
// argv. Don't assume an override is active or inactive based on Claude's
// project trust prompt or on which environment tmux carries into the pane.
func resolveClaudeWorkerModel(home, cwd, managed string, req workerModelRequest, unresolved workerModelReply, warnUnknown func(), limits siterules.AI) workerModelReply {
	if filepath.Base(req.Executable) != "claude" || req.Resume != nil && req.Resume.Harness != "claude" {
		return unresolved
	}
	model, sources := "", "user,project,local"
	for i := 0; i < len(req.Args); i++ {
		key, value, inline := strings.Cut(req.Args[i], "=")
		switch key {
		case "--", "--settings": // Taskfleet owns these; don't accept a settings source it didn't check.
			return unresolved
		case "--model", "--setting-sources":
			if !inline {
				i++
				if i == len(req.Args) || strings.HasPrefix(req.Args[i], "--") {
					return unresolved
				}
				value = req.Args[i]
			}
			if key == "--model" {
				model = value
			} else {
				sources = value
			}
		}
	}
	cfgDir := filepath.Join(home, ".claude")
	if configured := os.Getenv("CLAUDE_CONFIG_DIR"); configured != "" {
		cfgDir = configured
		if !filepath.IsAbs(cfgDir) {
			cfgDir = filepath.Join(cwd, cfgDir)
		}
	}
	var paths []string
	if sources != "" {
		for _, source := range strings.Split(sources, ",") {
			switch source {
			case "user":
				paths = append(paths, filepath.Join(cfgDir, "settings.json"))
			case "project":
				paths = append(paths, filepath.Join(cwd, ".claude", "settings.json"))
			case "local":
				paths = append(paths, filepath.Join(cwd, ".claude", "settings.local.json"))
			default:
				return unresolved
			}
		}
	}
	paths = append(paths, filepath.Join(managed, "managed-settings.json"))
	entries, err := os.ReadDir(filepath.Join(managed, "managed-settings.d"))
	if err != nil && !errors.Is(err, os.ErrNotExist) {
		return workerCheckUnavailable
	}
	for _, entry := range entries {
		if !entry.IsDir() && !strings.HasPrefix(entry.Name(), ".") && strings.HasSuffix(entry.Name(), ".json") {
			paths = append(paths, filepath.Join(managed, "managed-settings.d", entry.Name()))
		}
	}
	baseURLs := []string{os.Getenv("ANTHROPIC_BASE_URL")}
	for _, path := range paths {
		base, err := readClaudeWorkerEndpoint(path)
		if err != nil {
			return workerCheckUnavailable
		}
		baseURLs = append(baseURLs, base)
	}
	if req.Resume != nil || model == "" {
		// A default/alias is deliberately not rewritten to a release-specific
		// model ID. Claude also owns the model of its resumed session.
		model = "default"
	}
	model = strings.TrimSuffix(model, "[1m]")
	if !scheduleModel.MatchString("anthropic/" + model) {
		return unresolved
	}
	provider := "anthropic"
	unknown := false
	for _, base := range baseURLs {
		if base == "" {
			continue
		}
		u, err := url.Parse(base)
		if err != nil || u.Hostname() == "" || (u.Scheme != "http" && u.Scheme != "https") {
			return unresolved
		}
		host := strings.TrimSuffix(strings.ToLower(u.Hostname()), ".")
		route := ""
		for _, registered := range providerregistry.Routes() {
			bound, _, keyRoute := providerregistry.KeyBinding(registered.Provider)
			if !keyRoute || bound != host {
				continue
			}
			if r := workerRouteRefusal(home, registered.Provider, model, "gateway"); r.Code != "" {
				return r
			}
			// Any of the sources may be the one in effect.
			if r := workerRuleRefusal(home, registered.Provider, model, "gateway", aiRouteOff(limits, home, registered.Provider)); r.Code != "" {
				return r
			}
			route = registered.Provider
		}
		if route == "" {
			unknown = true
			provider = "claude-gateway"
		} else if !unknown {
			provider = route
		}
	}
	// Claude Code signs in with the person's Claude subscription unless its
	// endpoint is a registered plan. An unregistered endpoint is on no list.
	if limits.Limited() {
		route := provider
		if route == "anthropic" {
			route = "claude-bridge"
		}
		if r := workerRuleRefusal(home, route, model, "gateway", aiRouteOff(limits, home, route)); r.Code != "" {
			return r
		}
	}
	if unknown {
		warnUnknown()
	}
	return workerModelReply{Model: provider + "/" + model, Args: req.Args}
}

func warnUnknownClaudeWorkerGateway() {
	// Taskfleet intentionally drops resolver stderr. Send one local
	// diagnostic for this launch without URL, path, model or credentials.
	if log, err := syslog.Dial("unixgram", "/dev/log", syslog.LOG_WARNING|syslog.LOG_USER, "open-habitat"); err == nil {
		_ = log.Warning(`{"event":"taskfleet_model_resolver","reason":"unregistered_claude_gateway"}`)
		_ = log.Close()
	}
}

func readClaudeWorkerEndpoint(path string) (string, error) {
	// Same-user native configuration can be symlinked, but not a FIFO or
	// device which could block the bounded pre-launch check.
	fd, err := unix.Open(path, unix.O_RDONLY|unix.O_NONBLOCK|unix.O_CLOEXEC, 0)
	if errors.Is(err, os.ErrNotExist) {
		return "", nil
	}
	if err != nil {
		return "", err
	}
	f := os.NewFile(uintptr(fd), "Claude settings")
	defer f.Close()
	if st, err := f.Stat(); err != nil || !st.Mode().IsRegular() {
		return "", errors.New("non-regular Claude settings")
	}
	const limit = 1 << 20
	b, err := io.ReadAll(io.LimitReader(f, limit+1))
	if err != nil || len(b) > limit {
		return "", errors.New("unreadable Claude settings")
	}
	b = bytes.TrimSpace(bytes.TrimPrefix(b, []byte("\xef\xbb\xbf")))
	if len(b) == 0 {
		return "", nil
	}
	var settings struct {
		Env map[string]json.RawMessage `json:"env"`
	}
	if json.Unmarshal(b, &settings) != nil {
		return "", errors.New("unreadable Claude settings")
	}
	var endpoint string
	if raw, ok := settings.Env["ANTHROPIC_BASE_URL"]; ok && json.Unmarshal(raw, &endpoint) != nil {
		return "", errors.New("invalid Claude endpoint")
	}
	return endpoint, nil
}
