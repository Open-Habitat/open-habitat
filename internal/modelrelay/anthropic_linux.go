//go:build linux

package modelrelay

func mpAnthropicField(key string, v any) bool {
	switch key {
	case "model":
		return mpText(v)
	case "stream":
		_, ok := v.(bool)
		return ok
	case "max_tokens":
		return mpNumber(v, 1, 1<<20, true)
	case "temperature":
		return mpNumber(v, 0, 1, false)
	case "system":
		return mpText(v) || mpList(v, mpClaudeText)
	case "messages":
		return mpList(v, func(msg any) bool {
			return mpKeys(msg, "role content", "") && mpOne(mpAt(msg, "role"), "user", "assistant") &&
				(mpText(mpAt(msg, "content")) || mpList(mpAt(msg, "content"), mpClaudeBlock))
		})
	case "tools":
		return mpList(v, mpClaudeTool)
	case "thinking":
		switch mpAt(v, "type") {
		case "disabled":
			return mpKeys(v, "type", "")
		case "adaptive":
			return mpKeys(v, "type", "display") && mpOptional(v, "display", mpClaudeThinkingDisplay)
		case "enabled":
			return mpKeys(v, "type budget_tokens", "display") && mpNumber(mpAt(v, "budget_tokens"), 1024, 1<<20, true) && mpOptional(v, "display", mpClaudeThinkingDisplay)
		}
	case "output_config":
		return mpKeys(v, "effort", "") && mpOne(mpAt(v, "effort"), "low", "medium", "high", "xhigh", "max")
	}
	return false
}

func mpClaudeThinkingDisplay(v any) bool { return mpOne(v, "summarized", "omitted") }

func mpClaudeTool(v any) bool {
	if mpAt(v, "type") == "web_search_20250305" {
		return mpKeys(v, "type name", "max_uses") && mpAt(v, "name") == "web_search" && mpOptional(v, "max_uses", func(x any) bool { return mpNumber(x, 1, 10, true) })
	}
	_, schema := mpAt(v, "input_schema").(map[string]any)
	return schema && mpKeys(v, "name input_schema", "description strict") && mpName(mpAt(v, "name")) &&
		mpOptional(v, "description", mpText) && mpOptional(v, "strict", func(x any) bool { _, ok := x.(bool); return ok })
}

func mpClaudeText(v any) bool {
	return mpKeys(v, "type text", "") && mpAt(v, "type") == "text" && mpText(mpAt(v, "text"))
}

func mpClaudeInline(v any) bool {
	if mpAt(v, "type") != "image" {
		return mpClaudeText(v)
	}
	source := mpAt(v, "source")
	data, ok := mpAt(source, "data").(string)
	media, mediaOK := mpAt(source, "media_type").(string)
	return ok && mediaOK && mpKeys(v, "type source", "") && mpKeys(source, "type media_type data", "") &&
		mpAt(source, "type") == "base64" && mpInlineImage.MatchString("data:"+media+";base64,"+data)
}

func mpClaudeBlock(v any) bool {
	switch mpAt(v, "type") {
	case "tool_use":
		_, input := mpAt(v, "input").(map[string]any)
		return input && mpKeys(v, "type id name input", "") && mpName(mpAt(v, "id")) && mpName(mpAt(v, "name"))
	case "tool_result":
		return mpKeys(v, "type tool_use_id content", "is_error") && mpName(mpAt(v, "tool_use_id")) &&
			(mpText(mpAt(v, "content")) || mpList(mpAt(v, "content"), mpClaudeInline)) &&
			mpOptional(v, "is_error", func(x any) bool { _, ok := x.(bool); return ok })
	case "thinking":
		return mpKeys(v, "type thinking signature", "") && mpText(mpAt(v, "thinking")) && mpText(mpAt(v, "signature"))
	case "redacted_thinking":
		return mpKeys(v, "type data", "") && mpText(mpAt(v, "data"))
	default:
		return mpClaudeInline(v)
	}
}
