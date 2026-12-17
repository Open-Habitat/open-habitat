package gateway

import (
	"context"
	"path/filepath"

	"github.com/open-habitat/open-habitat/internal/ironproxy"
	"github.com/open-habitat/open-habitat/internal/sitekeys"
)

func (a *Auth) loadKeys(path string) error {
	var ironDir string
	// The installed gateway reaches iron through their shared group; a lab
	// installation uses an iron directory beside its own state records.
	if path != "" && filepath.Dir(path) == StateDir {
		ironDir = ironproxy.StateDirectory
	}
	manager, err := sitekeys.Open(sitekeys.Config{
		ModelFile: path, IronDir: ironDir,
		ModelOffered: a.onboardingLocked().AIAccount.Offer == "site_key",
		AllowsModel:  a.settings.aiSettings().allows,
		StateLock:    &a.mu, Healthy: a.administrationHealthy,
		Now: a.now, Random: a.random, Log: a.log,
	})
	if err != nil {
		return ErrAdministrationState
	}
	a.keys = manager
	return nil
}

func (a *Auth) serviceKeyGuard(caller string) sitekeys.Guard {
	return func() error {
		if !a.isAdministratorLocked(caller) {
			return errAdminDenied
		}
		return nil
	}
}

func (a *Auth) joinedKeySubjects(ctx context.Context) ([]string, error) {
	list, err := a.accessList(ctx)
	if err != nil {
		return nil, err
	}
	var joined []string
	for _, entry := range list.Entries {
		if !entry.Denied && entry.State == "joined" {
			joined = append(joined, entry.ID)
		}
	}
	return joined, nil
}

func (a *Auth) giveFirstLoginServiceKeys(target Identity) {
	person := a.keyPerson(target)
	a.keys.GiveSpeechAtFirstLogin(person)
	a.keys.GiveSearchAtFirstLogin(person)
}
