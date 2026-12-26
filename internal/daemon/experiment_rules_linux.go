//go:build linux

package daemon

import (
	"context"
	"errors"
	"net/http"
	"slices"
	"sync"
	"time"

	"github.com/open-habitat/open-habitat/internal/core"
	"github.com/open-habitat/open-habitat/internal/experimental"
	"github.com/open-habitat/open-habitat/internal/siterules"
)

// The site's experiments rule (ADR 0050) masks what the person turned on and
// never writes it: their choice is what applies again when the rule is lifted,
// and one they never made stays unmade. Everything that asks whether an
// experiment is on asks experimentOn, so the browser's copy, an old tab and the
// agent's command decide nothing.

var fixtureHomeRules sync.Map // home -> siteRulesReader, synthetic hosts only

// FixtureSetHomeRules supplies the applied rules to everything a synthetic
// host does for one home. Call before the home is served.
func FixtureSetHomeRules(home string, read func() (siterules.Snapshot, error)) {
	fixtureHomeRules.Store(home, siteRulesReader(read))
}

func homeRules(home string) siteRulesReader {
	if read, ok := fixtureHomeRules.Load(home); ok {
		return read.(siteRulesReader)
	}
	return nil
}

func (read siteRulesReader) experiments() siterules.Experiments {
	limits, _ := read.experimentLimits()
	return limits
}

func (read siteRulesReader) experimentLimits() (siterules.Experiments, bool) {
	if read == nil {
		read = installedSiteRules
	}
	facts, err := read()
	if errors.Is(err, core.ErrOperatorFileMissing) {
		return siterules.EveryExperiment(), true
	}
	return siterules.ExperimentsAllowed(facts, err), err == nil
}

// A rule read can fail closed without anyone having paused the experiment.
func experimentRefusal(home, id string) string {
	limits, known := homeRules(home).experimentLimits()
	if limits.Allows(id) {
		return ""
	}
	if !known {
		return "site_rules_unavailable"
	}
	return siterules.CapabilityOff
}

func experimentAllowed(home, id string) bool { return homeRules(home).experiments().Allows(id) }

// experimentOn: the release ships the experiment, the person chose it and the site allows it.
func experimentOn(home, id string) bool {
	return !experimental.Withheld(id) && experimentChosen(home, id) && experimentAllowed(home, id)
}

// experimentChosen is the person's own switch alone, for reading back and
// clearing up what an experiment left while a rule pauses it.
func experimentChosen(home, id string) bool {
	p, err := readPreferences(home)
	return err == nil && p.Experimental[id]
}

// maskExperiments splits the saved switches: those in effect, and for each
// experiment the rule leaves out, what the person had chosen.
func maskExperiments(saved map[string]bool, limits siterules.Experiments) (on, paused map[string]bool) {
	on, paused = map[string]bool{}, map[string]bool{}
	for id, chosen := range saved {
		if chosen && !experimental.Withheld(id) && limits.Allows(id) {
			on[id] = true
		}
	}
	for _, id := range limits.Excluded() {
		if !experimental.Withheld(id) {
			paused[id] = saved[id]
		}
	}
	return on, paused
}

// refuseExperiment answers a switch that would turn on an experiment the rule
// leaves out. Turning one off is always possible.
func refuseExperiment(w http.ResponseWriter, home string, change map[string]bool) bool {
	for id, on := range change {
		if !on {
			continue
		}
		if experimental.Withheld(id) {
			writeSnapshotProblem(w, http.StatusConflict, "experimental_feature_unavailable", "This release does not offer this experiment.", nil)
			return true
		}
		switch code := experimentRefusal(home, id); code {
		case siterules.CapabilityOff:
			writeSnapshotProblem(w, http.StatusConflict, code, "The administrator has paused this experiment; your saved choice is kept, and ordinary features still work.", nil)
			return true
		case "site_rules_unavailable":
			writeSnapshotProblem(w, http.StatusServiceUnavailable, code, "The experiment's limit could not be checked; your saved choice is unchanged, and ordinary features still work.", nil)
			return true
		}
	}
	return false
}

const experimentRuleEvery = 15 * time.Second

// watchExperimentRules applies a changed rule to what runs without anyone
// asking: tools offered to agents and Antigravity's sessions. A session in the
// middle of a turn is looked at again when the turn has ended.
func (c *ConversationController) watchExperimentRules(ctx context.Context) {
	tick := time.NewTicker(experimentRuleEvery)
	defer tick.Stop()
	last := homeRules(c.home).experiments().Excluded()
	for {
		select {
		case <-ctx.Done():
			return
		case <-tick.C:
		}
		now := homeRules(c.home).experiments().Excluded()
		if !slices.Equal(now, last) {
			last = now
			c.experimentsChanged()
			if c.journal != nil {
				c.journal.appendInvalidation("")
			}
		} else {
			c.stopACPIfDisabled()
		}
	}
}
