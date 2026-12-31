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
	if provider != subject.ProviderLocal {
		return nil
	}
	program := filepath.Join(repoRoot, "test/browser-host/gh-fixture.sh")
	if os.Getenv("BROWSER_HOST_GITHUB_MISSING") == "1" {
		program = filepath.Join(home, "nonexistent-gh")
	}
	return nativegh.NewFixtureCodeHost(home, program)
}

func githubFixture(w http.ResponseWriter, r *http.Request, tmp, webDir string, broker *fixtureBroker) {
	mode := r.URL.Query().Get("mode")
	for _, user := range broker.identities {
		if user.Provider != subject.ProviderLocal {
			continue
		}
		home := filepath.Join(tmp, user.Username)
		var err error
		switch mode {
		case "":
			err = os.WriteFile(filepath.Join(home, ".github-fixture-approved"), nil, 0600)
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
