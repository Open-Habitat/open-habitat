package daemon

import (
	"context"
	"net/http"
	"os"

	"github.com/open-habitat/open-habitat/internal/daemon/integrations"
	"github.com/open-habitat/open-habitat/internal/diagnostic"
	"github.com/open-habitat/open-habitat/internal/transport"
)

const microsoftPinFeature = "microsoft-folder-pin"

func MicrosoftPinHandler(cfg transport.Config, trusted func(*http.Request) bool, catalog *integrations.Catalog) http.Handler {
	return catalog.MicrosoftPinHandler(func(r *http.Request) bool {
		return historyAuthorized(cfg, trusted, r)
	}, func() bool {
		return experimentChosen(cfg.Home, microsoftPinFeature)
	})
}

// MicrosoftProtectedFeature is the experiment that offers protected Microsoft
// connections (ADR 0049) in Settings and names their tools to Pi.
const MicrosoftProtectedFeature = "microsoft-protected"

func microsoftProtectedChosen(home string) (bool, error) {
	prefs, err := readPreferences(home)
	return err == nil && prefs.Experimental[MicrosoftProtectedFeature] && experimentAllowed(home, MicrosoftProtectedFeature), err
}

func syncMicrosoftProtected(ctx context.Context, cfg transport.Config, env integrations.Env) {
	on, err := microsoftProtectedChosen(cfg.Home)
	if err == nil {
		err = integrations.SyncMicrosoftProtected(ctx, env, on)
	}
	if err != nil && ctx.Err() == nil {
		diagnostic.New(os.Stderr, "daemon").With("user", cfg.Username).Warn("microsoft_protected_tools", "outcome", "failed")
	}
}
