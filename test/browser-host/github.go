package main

import (
	"net/http"
	"os"
	"os/exec"
	"path/filepath"

	"github.com/open-habitat/open-habitat/internal/nativegh"
	"github.com/open-habitat/open-habitat/internal/subject"
)

func fixtureGitHubCodeHost(home, repoRoot, provider string) *nativegh.CodeHost {
	if provider != subject.ProviderLocal && provider != subject.ProviderOIDC {
		return nil
	}
	program := filepath.Join(repoRoot, "test/browser-host/gh-fixture.sh")
	if os.Getenv("BROWSER_HOST_GITHUB_MISSING") == "1" {
		program = filepath.Join(home, "nonexistent-gh")
	}
	return nativegh.NewFixtureCodeHost(home, program)
}

func seedMigratedGitHub(home string) error {
	dir := filepath.Join(home, ".config", "gh")
	if err := os.MkdirAll(dir, 0700); err != nil {
		return err
	}
	if err := os.WriteFile(filepath.Join(dir, "config.yml"), []byte("version: 1\n"), 0600); err != nil {
		return err
	}
	return os.WriteFile(filepath.Join(dir, "hosts.yml"), []byte("github.com:\n    user: fixture-octo\n    oauth_token: fixture-old-site\n    users:\n        fixture-octo:\n            oauth_token: fixture-old-site\n"), 0600)
}

func githubFixture(w http.ResponseWriter, r *http.Request, tmp, webDir string, broker *fixtureBroker) {
	mode := r.URL.Query().Get("mode")
	for _, user := range broker.identities {
		if user.Provider != subject.ProviderLocal && user.Provider != subject.ProviderOIDC && !(os.Getenv("BROWSER_HOST_OIDC_GITHUB") == "migrated" && user.Subject == "42") {
			continue
		}
		home := filepath.Join(tmp, user.Username)
		var err error
		switch mode {
		case "":
			err = os.WriteFile(filepath.Join(home, ".github-fixture-approved"), nil, 0600)
		case "sso", "wrong":
			err = os.WriteFile(filepath.Join(home, ".github-fixture-"+mode), nil, 0600)
		case "slow", "input", "silent":
			err = os.WriteFile(filepath.Join(home, ".github-fixture-mode"), []byte(mode), 0600)
		case "release":
			err = os.Remove(filepath.Join(home, ".github-fixture-mode"))
		case "terminal":
			// Write the native account without using Habitat's device relay.
			program, _ := filepath.Abs(filepath.Join(webDir, "../../test/browser-host/gh-fixture.sh"))
			cmd := exec.CommandContext(r.Context(), program, "auth", "login")
			cmd.Env = []string{"HOME=" + home, "PATH=/usr/bin:/bin"}
			err = cmd.Run()
		default:
			http.Error(w, "invalid fixture mode", 400)
			return
		}
		if err != nil {
			http.Error(w, "fixture unavailable", 500)
			return
		}
	}
	w.WriteHeader(204)
}
