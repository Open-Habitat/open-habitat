package main

import (
	"net/http"
	"os"
	"path/filepath"

	"github.com/open-habitat/open-habitat/internal/daemon/integrations"
	"github.com/open-habitat/open-habitat/internal/nativegh"
	"github.com/open-habitat/open-habitat/internal/subject"
)

func fixtureGitHubCodeHost(home, repoRoot, provider string) integrations.Option {
	if provider != subject.ProviderLocal {
		return integrations.WithGitHubCodeHost(nil)
	}
	return integrations.WithGitHubCodeHost(nativegh.NewFixtureCodeHost(home, filepath.Join(repoRoot, "test/browser-host/gh-fixture.sh")))
}

func approveFixtureGitHub(w http.ResponseWriter, tmp string, broker *fixtureBroker) {
	for _, user := range broker.identities {
		if user.Provider == subject.ProviderLocal {
			if err := os.WriteFile(filepath.Join(tmp, user.Username, ".github-fixture-approved"), nil, 0600); err != nil {
				http.Error(w, "fixture unavailable", 500)
				return
			}
		}
	}
	w.WriteHeader(204)
}
