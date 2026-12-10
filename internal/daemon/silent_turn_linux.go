package daemon

import "encoding/json"

const silentTurnType = "oh-no-reply"
const silentTool = "no_reply"

// A presentation fact only. Verify against the active branch and never use
// this to authorize work or infer that any request was accepted or completed.
type silentNative struct {
	id, parent, input, assistant, result, call, generation string
	kind                                                   string
}

func silentFact(e nativeEntry) silentNative {
	f := silentNative{id: e.ID}
	if e.ParentID != nil {
		f.parent = *e.ParentID
	}
	switch e.Type {
	case "custom", "custom_message":
		var outer struct {
			CustomType string `json:"customType"`
			Data       struct {
				Version                                    int `json:"schema_version"`
				Input, Assistant, Result, Call, Generation string
			} `json:"data"`
			Details struct {
				ID string `json:"message_id"`
			} `json:"details"`
		}
		if json.Unmarshal(e.Raw, &outer) != nil {
			return f
		}
		if e.Type == "custom_message" && outer.CustomType == participantMessageType && sessionIDPattern.MatchString(outer.Details.ID) {
			f.kind = "input"
		}
		if e.Type == "custom" && outer.CustomType == silentTurnType && outer.Data.Version == 1 {
			f.kind, f.input, f.assistant, f.result, f.call, f.generation = "mark", outer.Data.Input, outer.Data.Assistant, outer.Data.Result, outer.Data.Call, outer.Data.Generation
		}
	case "message":
		var m struct {
			Role, StopReason, ToolName, ToolCallID string
			IsError                                *bool
			Content                                json.RawMessage
		}
		if json.Unmarshal(e.Message, &m) != nil {
			return f
		}
		switch m.Role {
		case "user":
			f.kind = "input"
		case "toolResult":
			if m.ToolName == silentTool && m.IsError != nil && !*m.IsError {
				f.kind, f.call = "result", m.ToolCallID
			}
		case "assistant":
			if m.StopReason != "toolUse" && m.StopReason != "stop" {
				break
			}
			var blocks []struct {
				Type, Name, ID string
				Arguments      map[string]json.RawMessage
			}
			if json.Unmarshal(m.Content, &blocks) != nil {
				break
			}
			for _, b := range blocks {
				if b.Type == "thinking" {
					continue
				}
				if f.call != "" || b.Type != "toolCall" || b.Name != silentTool || b.Arguments == nil || len(b.Arguments) != 0 || !validLiveID(b.ID) {
					return silentNative{id: f.id, parent: f.parent}
				}
				f.kind, f.call = "assistant", b.ID
			}
		}
	}
	return f
}

func verifySilent(input, assistant, result, mark silentNative) bool {
	return mark.kind == "mark" && result.kind == "result" && assistant.kind == "assistant" && input.kind == "input" &&
		mark.parent == result.id && result.parent == assistant.id && assistant.parent == input.id &&
		mark.input == input.id && mark.assistant == assistant.id && mark.result == result.id && mark.call == assistant.call && mark.call == result.call
}

func isSilentMark(mark silentNative, facts map[string]silentNative) bool {
	result := facts[mark.parent]
	assistant := facts[result.parent]
	return verifySilent(facts[assistant.parent], assistant, result, mark)
}
