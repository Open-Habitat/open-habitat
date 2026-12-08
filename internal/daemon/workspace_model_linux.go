//go:build linux

package daemon

import "encoding/json"

type workspaceModelChange struct {
	id     string
	choice *piStartupChoice
}

func validWorkspaceModel(choice piStartupChoice) bool {
	return scheduleModel.MatchString(choice.Provider+"/"+choice.Model) && piConversationProvider(choice.Provider) && validThinking(choice.Thinking)
}

func decodeWorkspaceModelChange(raw json.RawMessage) *workspaceModelChange {
	var one map[string]json.RawMessage
	if json.Unmarshal(raw, &one) != nil || len(one) != 1 {
		return nil
	}
	for id, value := range one {
		if !validWorkspaceID(id) {
			return nil
		}
		if string(value) == "null" {
			return &workspaceModelChange{id: id}
		}
		var fields map[string]string
		if json.Unmarshal(value, &fields) != nil || len(fields) != 3 {
			return nil
		}
		choice := piStartupChoice{Provider: fields["provider"], Model: fields["model"], Thinking: fields["thinking"]}
		if !validWorkspaceModel(choice) {
			return nil
		}
		return &workspaceModelChange{id: id, choice: &choice}
	}
	return nil
}

// Conversation and scheduled starts share this lookup when they have no
// explicit model. It never consults an existing session.
func (c *ConversationController) workspaceModel(id string) (*piStartupChoice, error) {
	prefs, err := readPreferences(c.home)
	if err != nil {
		return nil, err
	}
	if choice, ok := prefs.WorkspaceModels[id]; ok {
		return &choice, nil
	}
	return nil, nil
}
