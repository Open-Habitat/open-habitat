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
	"github.com/open-habitat/open-habitat/internal/siterules"
	"github.com/open-habitat/open-habitat/internal/siterules/installed"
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
	if read == nil {
		read = installed.Read
	}
	facts, err := read()
	if errors.Is(err, core.ErrOperatorFileMissing) {
		return siterules.EveryExperiment()
	}
	return siterules.ExperimentsAllowed(facts, err)
}

func experimentAllowed(home, id string) bool { return homeRules(home).experiments().Allows(id) }

// experimentOn: the person turned the experiment on and the site allows it.
func experimentOn(home, id string) bool {
	return experimentChosen(home, id) && experimentAllowed(home, id)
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
		if chosen && limits.Allows(id) {
			on[id] = true
		}
	}
	for _, id := range limits.Excluded() {
		paused[id] = saved[id]
	}
	return on, paused
}

// refuseExperiment answers a switch that would turn on an experiment the rule
// leaves out. Turning one off is always possible.
func refuseExperiment(w http.ResponseWriter, home string, change map[string]bool) bool {
	for id, on := range change {
		if on && !experimentAllowed(home, id) {
			writeSnapshotProblem(w, http.StatusConflict, siterules.CapabilityOff, "A site rule doesn't allow this experiment here. Ask your administrator.", nil)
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
