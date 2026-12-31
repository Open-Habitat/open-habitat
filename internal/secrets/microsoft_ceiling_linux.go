package secrets

import (
	"errors"

	"github.com/open-habitat/open-habitat/internal/siterules"
)

var errMicrosoftSiteLimit = errors.New(siterules.CapabilityOff)

func (h *MicrosoftHost) microsoftLimit() siterules.MicrosoftLevel {
	if h.ceiling == nil {
		return siterules.MicrosoftFull
	}
	return h.ceiling()
}

// The confidential grant stays in the companion. The site limits the effect
// of a mediated request, not the token's scope set or the person's choices.
func microsoftSwitchAllowed(limit siterules.MicrosoftLevel, need string) bool {
	switch need {
	case "", MicrosoftFilesRead, MicrosoftFilesContent, MicrosoftMailRead, MicrosoftCalendarRead:
		return limit.Allows(siterules.MicrosoftRead)
	case MicrosoftMailDrafts:
		return limit.Allows(siterules.MicrosoftDrafts)
	default:
		return false // A new operation needs an explicit classification.
	}
}

func (h *MicrosoftHost) ruleFor(need string) error {
	if h.paused != nil && h.paused() {
		return errMicrosoftPaused
	}
	if !microsoftSwitchAllowed(h.microsoftLimit(), need) {
		return errMicrosoftSiteLimit
	}
	return nil
}
