package daemon

import "encoding/json"

const silentTurnType = "oh-no-reply"
const silentTool = "no_reply"
const silentBookkeepingLimit = 8

// A presentation fact only. Verify against the active branch and never use
// this to authorize work or infer that any request was accepted or completed.
type silentNative struct {
	id, parent, input, assistant, result, call, generation string
	kind                                                   string
	usageWarning                                           bool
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
				Kind, Phase                                string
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
		if silentBookkeeping(e.Type, outer.CustomType, outer.Data.Kind, outer.Data.Phase) {
			f.kind = "bookkeeping"
			f.usageWarning = outer.CustomType == usageWarningType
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

// silentBookkeeping is Habitat's own record of file state that lands inside
// a turn as it runs: the rewind checkpoint and the turn snapshot taken as the
// agent starts answering, the snapshot taken as the run settles, and a
// provider usage warning. None is input or work; anything else
// between its entries, an edit's checkpoint update included, breaks the
// proof. The companion's silentBookkeeping keeps the same list.
func silentBookkeeping(entryType, customType, kind, phase string) bool {
	return entryType == "custom" && (customType == rewindCheckpointType && kind == "snapshot" ||
		customType == turnSnapshotType && (phase == "start" || phase == "end") || customType == usageWarningType)
}

// silentChain reads active-branch entries root first and says which entry
// is a mark closing a verified silent turn. Bookkeeping is skipped, and an
// entry whose parent was bookkeeping is read as a child of the nearest
// entry kept before it.
type silentChain struct {
	moved map[string]string
	prior [3]silentNative
}

func (c *silentChain) next(f silentNative) bool {
	if p, ok := c.moved[f.parent]; ok {
		f.parent = p
	}
	if f.kind == "bookkeeping" {
		if c.moved == nil {
			c.moved = map[string]string{}
		}
		c.moved[f.id] = f.parent
		return false
	}
	ok := verifySilent(c.prior[0], c.prior[1], c.prior[2], f)
	c.prior = [3]silentNative{c.prior[1], c.prior[2], f}
	return ok
}

func verifySilent(input, assistant, result, mark silentNative) bool {
	return mark.kind == "mark" && result.kind == "result" && assistant.kind == "assistant" && input.kind == "input" &&
		mark.parent == result.id && result.parent == assistant.id && assistant.parent == input.id &&
		mark.input == input.id && mark.assistant == assistant.id && mark.result == result.id && mark.call == assistant.call && mark.call == result.call
}

// verifySilentMark follows parents past bookkeeping and returns any usage
// warnings that belong to the verified silent turn rather than its neighbors.
func verifySilentMark(mark silentNative, facts map[string]silentNative) (bool, []string) {
	var warnings []string
	parent := func(f silentNative) silentNative {
		p := facts[f.parent]
		// A turn holds a few bookkeeping entries; a longer run (or a
		// cycle in a damaged file) is not a silent turn.
		for i := 0; p.kind == "bookkeeping"; i++ {
			if i == silentBookkeepingLimit {
				return silentNative{}
			}
			if p.usageWarning {
				warnings = append(warnings, p.id)
			}
			p = facts[p.parent]
		}
		return p
	}
	result := parent(mark)
	assistant := parent(result)
	input := parent(assistant)
	mark.parent, result.parent, assistant.parent = result.id, assistant.id, input.id
	if !verifySilent(input, assistant, result, mark) {
		return false, nil
	}
	return true, warnings
}

// skipSilentBookkeeping reads past bookkeeping when a branch is read from
// its leaf: the entry read just before it (last, or the mark when nothing is
// held yet) becomes a child of the bookkeeping's own parent.
func skipSilentBookkeeping(mark, last *silentNative, bookkeeping silentNative) {
	if last == nil {
		last = mark
	}
	if last.parent == bookkeeping.id {
		last.parent = bookkeeping.parent
	}
}
