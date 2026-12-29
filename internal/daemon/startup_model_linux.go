//go:build linux

package daemon

import (
	"context"
	"encoding/json"
	"os"
	"path/filepath"
	"slices"
)

var thinkingOrder = []string{"off", "minimal", "low", "medium", "high", "xhigh", "max"}

func clampThinking(levels []string, wanted string) string {
	if len(levels) == 0 {
		if validThinking(wanted) {
			return wanted
		}
		return "off"
	}
	if slices.Contains(levels, wanted) {
		return wanted
	}
	target := slices.Index(thinkingOrder, wanted)
	if target < 0 {
		target = slices.Index(thinkingOrder, "medium")
	}
	best := levels[0]
	bestDistance := 1000
	for _, level := range levels {
		index := slices.Index(thinkingOrder, level)
		if index < 0 {
			continue
		}
		distance := index - target
		if distance < 0 {
			distance = -distance
		}
		if distance < bestDistance {
			best, bestDistance = level, distance
		}
	}
	return best
}

// defaultStartupChoice resolves the model a new conversation is named with,
// independently of enabledModels order. It starts from Pi's saved default or
// Pi's own provider default, never from the first model of the person's list.
func (c *ConversationController) defaultStartupChoice(ctx context.Context) (*piStartupChoice, error) {
	device := c.piDevice()
	result, err := device.modelSettingsAt(ctx, device.Home, "list", "")
	if err != nil {
		return nil, err
	}
	// Use the saved choice without probing the subscription. The native
	// conversation reports any authentication failure when it actually runs.
	choice := result.standIn(false, func() bool { return device.defaultCredential() != "" })
	if choice == nil {
		return nil, errModelUnavailable
	}
	level := result.DefaultThinking
	if result.DefaultProvider != nil && result.DefaultModel != nil && choice.Provider == *result.DefaultProvider && choice.Model == *result.DefaultModel {
		if validThinking(result.EffectiveDefaultThinking) {
			level = result.EffectiveDefaultThinking
		} else if result.DefaultThinkingLevel != nil && validThinking(*result.DefaultThinkingLevel) {
			level = *result.DefaultThinkingLevel
		}
	} else if pair := choice.Provider + "/" + choice.Model; validThinking(result.ModelThinkingLevels[pair]) {
		level = result.ModelThinkingLevels[pair]
	} else if result.DefaultThinkingLevel != nil && validThinking(*result.DefaultThinkingLevel) {
		level = *result.DefaultThinkingLevel
	} else if !validThinking(level) {
		level = "medium"
	}
	for _, model := range result.Models {
		if model.Provider == choice.Provider && model.ID == choice.Model {
			choice.Thinking = clampThinking(model.ThinkingLevels, level)
			return choice, nil
		}
	}
	choice.Thinking = clampThinking(nil, level)
	return choice, nil
}

// storedPiStartupChoice takes only the model and thinking preferences; no
// other setting is inherited by a separate sign-in.
func storedPiStartupChoice(home string) *piStartupChoice {
	data, err := os.ReadFile(filepath.Join(home, ".pi", "agent", "settings.json"))
	if err != nil {
		return nil
	}
	var settings struct {
		DefaultProvider     string            `json:"defaultProvider"`
		DefaultModel        string            `json:"defaultModel"`
		DefaultThinking     string            `json:"defaultThinkingLevel"`
		ModelThinkingLevels map[string]string `json:"modelThinkingLevels"`
	}
	if json.Unmarshal(data, &settings) != nil || settings.DefaultProvider == "" || settings.DefaultModel == "" {
		return nil
	}
	provider := settings.DefaultProvider
	if provider == "" {
		provider = "openai-codex"
	}
	level := settings.ModelThinkingLevels[provider+"/"+settings.DefaultModel]
	if level == "" {
		level = settings.DefaultThinking
	}
	if !validThinking(level) {
		level = "medium"
	}
	if !validModelPair(provider, settings.DefaultModel) {
		return nil
	}
	return &piStartupChoice{Provider: provider, Model: settings.DefaultModel, Thinking: level}
}
