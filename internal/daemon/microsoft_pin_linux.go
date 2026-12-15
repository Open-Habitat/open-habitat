package daemon

import (
	"net/http"

	"github.com/open-habitat/open-habitat/internal/daemon/integrations"
	"github.com/open-habitat/open-habitat/internal/transport"
)

func MicrosoftPinHandler(cfg transport.Config, trusted func(*http.Request) bool, catalog *integrations.Catalog) http.Handler {
	return catalog.MicrosoftPinHandler(func(r *http.Request) bool {
		return historyAuthorized(cfg, trusted, r)
	}, func() bool {
		prefs, err := readPreferences(cfg.Home)
		return err == nil && prefs.Experimental["microsoft-folder-pin"]
	})
}
