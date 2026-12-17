//go:build linux

package modelrelay

import (
	"encoding/json"
	"regexp"
	"strings"
)

// Validate entire objects, not just the top-level names: tools, input items,
// and their content can each carry provider capabilities or references.
func multiplayerRequest(provider string, body map[string]json.RawMessage, models map[string]bool) bool {
	var model string
	if json.Unmarshal(body["model"], &model) != nil || !models[model] {
		return false
	}
	validate := mpOpenAIField
	switch provider {
	case "openai":
		if body["input"] == nil {
			return false
		}
	case "anthropic":
		if body["messages"] == nil || body["max_tokens"] == nil {
			return false
		}
		validate = mpAnthropicField
	default:
		return false
	}
	for key, raw := range body {
		var value any
		if json.Unmarshal(raw, &value) != nil || !validate(key, value) {
			return false
		}
		// Forward the same decoded objects we validated, collapsing duplicate
		// members at every depth before the upstream parser sees the request.
		encoded, err := json.Marshal(value)
		if err != nil {
			return false
		}
		body[key] = encoded
	}
	return true
}

func mpOpenAIField(key string, value any) bool {
	switch key {
	case "model":
	case "store", "stream":
		if _, ok := value.(bool); !ok {
			return false
		}
	case "input":
		if !mpText(value) && !mpList(value, mpItem) {
			return false
		}
	case "instructions":
		if !mpText(value) {
			return false
		}
	case "tools":
		if !mpList(value, func(v any) bool {
			return mpTool(v) || (mpKeys(v, "type", "") && mpOne(mpAt(v, "type"), "web_search", "web_search_preview"))
		}) {
			return false
		}
	case "tool_choice":
		if !mpOne(value, "auto", "none", "required") && !(mpKeys(value, "type name", "") && mpAt(value, "type") == "function" && mpName(mpAt(value, "name"))) {
			return false
		}
	case "temperature":
		if !mpNumber(value, 0, 2, false) {
			return false
		}
	case "top_p":
		if !mpNumber(value, 0, 1, false) {
			return false
		}
	case "max_output_tokens":
		if !mpNumber(value, 16, 1<<20, true) {
			return false
		}
	case "reasoning":
		if !mpKeys(value, "effort", "summary") || !mpOne(mpAt(value, "effort"), "none", "minimal", "low", "medium", "high", "xhigh", "max") || !mpOptional(value, "summary", func(v any) bool { return mpOne(v, "auto", "concise", "detailed") }) {
			return false
		}
	case "include":
		if !mpList(value, func(v any) bool { return mpOne(v, "reasoning.encrypted_content") }) {
			return false
		}
	default:
		return false
	}
	return true
}

func mpItem(v any) bool {
	switch mpAt(v, "type") {
	case nil, "message":
		return mpKeys(v, "role content", "type id status phase") &&
			mpOne(mpAt(v, "role"), "developer", "system", "user", "assistant") &&
			(mpText(mpAt(v, "content")) || mpList(mpAt(v, "content"), mpContent)) &&
			mpOptional(v, "type", func(x any) bool { return mpOne(x, "message") }) &&
			mpOptional(v, "id", mpItemID("msg_")) &&
			mpOptional(v, "status", func(x any) bool { return mpOne(x, "completed", "in_progress", "incomplete") }) &&
			mpOptional(v, "phase", func(x any) bool { return mpOne(x, "commentary", "final_answer") })
	case "function_call":
		return mpKeys(v, "type call_id name arguments", "id") && mpName(mpAt(v, "name")) &&
			mpName(mpAt(v, "call_id")) && mpText(mpAt(v, "arguments")) && mpOptional(v, "id", mpItemID("fc_"))
	case "function_call_output":
		return mpKeys(v, "type call_id output", "") && mpName(mpAt(v, "call_id")) &&
			(mpText(mpAt(v, "output")) || mpList(mpAt(v, "output"), mpContent))
	case "reasoning":
		// Inline encrypted reasoning is not an item reference. Require its
		// payload; never accept an ID-only lookup or annotations.
		return mpKeys(v, "type id summary encrypted_content", "status content") && mpItemID("rs_")(mpAt(v, "id")) &&
			mpAt(v, "encrypted_content") != "" && mpText(mpAt(v, "encrypted_content")) &&
			mpList(mpAt(v, "summary"), func(x any) bool {
				return mpKeys(x, "type text", "") && mpAt(x, "type") == "summary_text" && mpText(mpAt(x, "text"))
			}) &&
			mpOptional(v, "content", func(x any) bool {
				return mpList(x, func(y any) bool {
					return mpKeys(y, "type text", "") && mpAt(y, "type") == "reasoning_text" && mpText(mpAt(y, "text"))
				})
			}) &&
			mpOptional(v, "status", func(x any) bool { return mpOne(x, "completed", "in_progress", "incomplete") })
	default:
		return false
	}
}

func mpContent(v any) bool {
	switch mpAt(v, "type") {
	case "input_text":
		return mpKeys(v, "type text", "") && mpText(mpAt(v, "text"))
	case "output_text":
		a, ok := mpAt(v, "annotations").([]any)
		return mpKeys(v, "type text annotations", "") && mpText(mpAt(v, "text")) && ok && len(a) == 0
	case "input_image":
		img, ok := mpAt(v, "image_url").(string)
		return mpKeys(v, "type image_url detail", "") && ok && mpInlineImage.MatchString(img) && mpOne(mpAt(v, "detail"), "auto", "low", "high")
	default:
		return false
	}
}

var mpInlineImage = regexp.MustCompile(`^data:image/(png|jpeg|webp|gif);base64,[A-Za-z0-9+/]+={0,2}$`)
var mpID = regexp.MustCompile(`^[A-Za-z0-9_-]{1,128}$`)

func mpName(v any) bool { s, ok := v.(string); return ok && mpID.MatchString(s) }
func mpItemID(prefix string) func(any) bool {
	return func(v any) bool { s, ok := v.(string); return ok && strings.HasPrefix(s, prefix) && mpName(s) }
}
func mpText(v any) bool { _, ok := v.(string); return ok }
func mpOne(v any, choices ...string) bool {
	s, ok := v.(string)
	if !ok {
		return false
	}
	for _, choice := range choices {
		if s == choice {
			return true
		}
	}
	return false
}
func mpNumber(v any, min, max float64, integer bool) bool {
	n, ok := v.(float64)
	return ok && n >= min && n <= max && (!integer || float64(int(n)) == n)
}
func mpAt(v any, key string) any { m, _ := v.(map[string]any); return m[key] }
func mpOptional(v any, key string, check func(any) bool) bool {
	m, _ := v.(map[string]any)
	x, ok := m[key]
	return !ok || check(x)
}
func mpList(v any, check func(any) bool) bool {
	a, ok := v.([]any)
	if !ok {
		return false
	}
	for _, x := range a {
		if !check(x) {
			return false
		}
	}
	return true
}
func mpKeys(v any, required, optional string) bool {
	m, ok := v.(map[string]any)
	if !ok {
		return false
	}
	for _, key := range strings.Fields(required) {
		if _, ok := m[key]; !ok {
			return false
		}
	}
	allowed := " " + required + " " + optional + " "
	for key := range m {
		if key == "" || strings.Contains(key, " ") || !strings.Contains(allowed, " "+key+" ") {
			return false
		}
	}
	return true
}
func mpTool(v any) bool {
	_, schema := mpAt(v, "parameters").(map[string]any)
	_, strict := mpAt(v, "strict").(bool)
	return mpKeys(v, "type name parameters", "description strict") && mpAt(v, "type") == "function" && mpName(mpAt(v, "name")) && schema && mpOptional(v, "description", mpText) && mpOptional(v, "strict", func(any) bool { return strict })
}
