//go:build linux

package daemon

import (
	"context"
	_ "embed"
	"encoding/json"
	"errors"
	"io"
	"net"
	"net/http"
	"os"
	"path/filepath"
	"regexp"
	"slices"
	"strings"
	"time"

	"golang.org/x/sys/unix"
)

const multiplayerUnavailable = "multiplayer_unavailable"
const multiplayerSocket = "/run/open-habitat-multiplayer/inference.sock"

var multiplayerModelID = regexp.MustCompile(`^[a-zA-Z0-9][a-zA-Z0-9._:-]{0,159}$`)

//go:embed multiplayer_inference.mjs
var multiplayerBootstrap []byte

type multiplayerLaunch struct {
	model, provider string
	// rule is the site rule's reason for pausing the provider. The start is
	// refused with multiplayerUnavailable either way; callers that answer a
	// person name the rule (refusal).
	rule string
}

// refusal names the rule that pauses the site's shared model, nil when none
// does. No other model stands in for it: the key is the site's.
func (l multiplayerLaunch) refusal(home string) *aiRuleRefusal {
	if l.rule == "" {
		return nil
	}
	p, err := readPreferences(home)
	return &aiRuleRefusal{Provider: l.provider, Model: l.model, Reason: l.rule, Shared: true, Message: sharedRuleMessage(l.rule, err == nil && p.Language == "fi")}
}

// choice is what the conversation's state says of the model from its start,
// before Pi has reported its own: nil for an ordinary conversation.
func (l multiplayerLaunch) choice() *piStartupChoice {
	if l.model == "" {
		return nil
	}
	return &piStartupChoice{Provider: l.provider, Model: l.model}
}

func resolveMultiplayerModel(ctx context.Context, requested string, gatewayUID int, socket string) (string, string, string) {
	// Verify the listener's authority before accepting its policy. The
	// systemd RuntimeDirectory beneath /run is not writable by users.
	client := &http.Client{Timeout: 4 * time.Second, CheckRedirect: func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse }, Transport: &http.Transport{
		DisableKeepAlives: true,
		DialContext: func(ctx context.Context, _, _ string) (net.Conn, error) {
			conn, err := (&net.Dialer{}).DialContext(ctx, "unix", socket)
			if err != nil {
				return nil, err
			}
			sc, err := conn.(*net.UnixConn).SyscallConn()
			if err == nil {
				var cred *unix.Ucred
				err = sc.Control(func(fd uintptr) { cred, _ = unix.GetsockoptUcred(int(fd), unix.SOL_SOCKET, unix.SO_PEERCRED) })
				if err == nil && gatewayUID > 0 && cred != nil && cred.Uid == uint32(gatewayUID) {
					return conn, nil
				}
			}
			_ = conn.Close()
			return nil, errors.New("unverified multiplayer listener")
		},
	}}
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, "http://multiplayer.invalid/models", nil)
	if err != nil {
		return "", "", multiplayerUnavailable
	}
	res, err := client.Do(req)
	if err != nil {
		return "", "", multiplayerUnavailable
	}
	defer res.Body.Close()
	var policy struct {
		Provider string   `json:"provider"`
		Models   []string `json:"models"`
		Default  string   `json:"default_model"`
	}
	if res.StatusCode != http.StatusOK || json.NewDecoder(io.LimitReader(res.Body, 8192)).Decode(&policy) != nil || !slices.Contains(policy.Models, policy.Default) || (policy.Provider != "openai" && policy.Provider != "anthropic") {
		return "", "", multiplayerUnavailable
	}
	if requested == "" {
		requested = policy.Default
	}
	if !multiplayerModelID.MatchString(requested) || !slices.Contains(policy.Models, requested) {
		return "", "", "multiplayer_model_unavailable"
	}
	return requested, policy.Provider, ""
}

// FixtureSetMultiplayerModel supplies a model policy to a synthetic daemon,
// never a key or a production configuration option.
func (c *ConversationController) FixtureSetMultiplayerModel(model string) {
	if c.fixture && multiplayerModelID.MatchString(model) {
		c.fixtureMultiplayer = func(requested string) (string, string) {
			if requested != "" && requested != model {
				return "", "multiplayer_model_unavailable"
			}
			return model, ""
		}
	}
}

func (c *ConversationController) multiplayerPolicy(ctx context.Context, requested string) (multiplayerLaunch, string) {
	var launch multiplayerLaunch
	var problem string
	if c.fixtureMultiplayer != nil {
		launch.provider = "openai"
		launch.model, problem = c.fixtureMultiplayer(requested)
	} else {
		launch.model, launch.provider, problem = resolveMultiplayerModel(ctx, requested, c.cfg.GatewayUID, multiplayerSocket)
	}
	// The operator's key, never the person's, but still one of the site's routes.
	if problem == "" {
		if launch.rule = c.aiLimits().Off(launch.provider, false); launch.rule != "" {
			problem = multiplayerUnavailable
		}
	}
	return launch, problem
}

// multiplayerContinuation never guesses another model or an ordinary
// credential. A real inference request is still checked by the holder,
// including after policy changes between this preflight and delivery.
func (c *ConversationController) multiplayerContinuation(ctx context.Context, id string) (multiplayerLaunch, string) {
	model, err := readMultiplayerModel(c.home, id)
	if err != nil {
		return multiplayerLaunch{}, multiplayerUnavailable
	}
	if model == "" {
		return multiplayerLaunch{}, ""
	}
	return c.multiplayerPolicy(ctx, model)
}

// The model binding lives separately from invitations: removing the last
// participant, archiving, or evicting an in-memory handle cannot make the
// conversation ordinary again.
func saveMultiplayerModel(home, id, model string) error {
	if !sessionIDPattern.MatchString(id) || !multiplayerModelID.MatchString(model) {
		return errors.New("invalid multiplayer binding")
	}
	return writeStateFile(home, "multiplayer-"+id, []byte(model))
}

func readMultiplayerModel(home, id string) (string, error) {
	if !sessionIDPattern.MatchString(id) {
		return "", errors.New("invalid conversation ID")
	}
	d, err := stateDir(home, false)
	if errors.Is(err, unix.ENOENT) {
		return "", nil
	}
	if err != nil {
		return "", err
	}
	defer unix.Close(d)
	b, st, status := readSmallStat(unix.Openat2, d, "multiplayer-"+id, 160)
	if status == "missing" {
		return "", nil
	}
	if status != "valid" || st.Uid != uint32(os.Geteuid()) || st.Mode&0077 != 0 || !multiplayerModelID.Match(b) {
		return "", errors.New("multiplayer model binding unavailable")
	}
	return string(b), nil
}

// prepareMultiplayerPi gives Pi an ephemeral agent directory, no personal
// auth/settings or automatic extension discovery, and the same native
// history path as other Habitat-owned sessions. The API key field is only
// an inert value needed by Pi's SDK; neither it nor its headers are relayed.
func prepareMultiplayerPi(processDir, home, cwd, provider, model string) ([]string, []string, error) {
	if !multiplayerModelID.MatchString(model) {
		return nil, nil, errors.New("invalid multiplayer model")
	}
	boot := filepath.Join(processDir, "multiplayer.mjs")
	if err := os.WriteFile(boot, multiplayerBootstrap, 0400); err != nil {
		return nil, nil, err
	}
	base, api := "https://multiplayer.invalid", ""
	compat := map[string]any{"supportsAdditionalTools": false, "supportsMidConvoEffort": false}
	switch provider {
	case "openai":
		base += "/v1"
		api = "openai-responses"
		compat["supportsToolSearch"] = false
		compat["supportsOpenAIGrammarTools"] = false
	case "anthropic":
		api = "anthropic-messages"
		compat["supportsMessageThreads"] = false
		compat["supportsEagerToolInputStreaming"] = false
		compat["supportsMidConvoSystemMessages"] = false
		compat["supportsMidConvoToolChanges"] = false
		compat["allowedFallbackModels"] = []any{}
	default:
		return nil, nil, errors.New("invalid multiplayer provider")
	}
	models, err := json.Marshal(map[string]any{"providers": map[string]any{provider: map[string]any{
		"baseUrl": base, "apiKey": "multiplayer-proxy", "api": api,
		// Use Pi's top-level function declarations and reasoning settings even
		// for models that support adding tools or updating effort mid-transcript.
		// The holder deliberately does not admit those transcript item types.
		"modelOverrides": map[string]any{model: map[string]any{"compat": compat}},
	}}})
	if err != nil {
		return nil, nil, err
	}
	if err := os.WriteFile(filepath.Join(processDir, "models.json"), models, 0400); err != nil {
		return nil, nil, err
	}
	if err := os.WriteFile(filepath.Join(processDir, "settings.json"), []byte(`{"defaultProjectTrust":false}`), 0400); err != nil {
		return nil, nil, err
	}
	encoded := strings.NewReplacer("/", "-", "\\", "-", ":", "-").Replace(strings.TrimPrefix(cwd, "/"))
	dir := home
	for _, part := range strings.Split(historyRoot+"/--"+encoded+"--", "/") {
		dir = filepath.Join(dir, part)
		if err := os.Mkdir(dir, 0700); err != nil && !errors.Is(err, os.ErrExist) {
			return nil, nil, err
		}
		st, err := os.Lstat(dir)
		if err != nil || !st.IsDir() {
			return nil, nil, errors.New("multiplayer history directory unavailable")
		}
		if uid, ok := fileOwner(st); !ok || uid != os.Geteuid() || st.Mode().Perm()&0022 != 0 {
			return nil, nil, errors.New("multiplayer history directory is not private to the owner")
		}
	}
	return []string{"--extension", boot}, []string{"--provider", provider, "--model", model, "--session-dir", dir, "--no-extensions", "--no-skills", "--no-prompt-templates", "--no-themes"}, nil
}
