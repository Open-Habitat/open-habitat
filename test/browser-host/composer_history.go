//go:build linux

package main

import (
	"bytes"
	"encoding/base64"
	"fmt"
	"image"
	"image/color"
	"image/png"
	"math/rand"
	"strings"
	"time"
)

const composerSeed = "synthetic composer typing probe: seed profile-"

type composerProfile struct {
	turns, callSteps, visible, thinking          int
	bash, structured, images, read, edit, write  int
	users, replies, thoughts, results, bigResult int // text bytes, before JSON escaping
	system                                       []int
	endSnapshots, checkpoints, recaps            int
	failure, offers                              bool
}

var composerProfiles = map[string]composerProfile{
	"a": {turns: 40, callSteps: 111, visible: 79, thinking: 112, bash: 96, structured: 12, images: 3, read: 3, edit: 2, write: 1,
		users: 9400, replies: 58_000, thoughts: 104_000, results: 778_000, system: []int{14_000, 18_000, 14_000}, endSnapshots: 37, checkpoints: 40, recaps: 12, offers: true},
	"b": {turns: 5, callSteps: 25, visible: 16, thinking: 22, bash: 27, edit: 1,
		users: 2000, replies: 11_000, thoughts: 78_000, results: 71_000, system: []int{39_000, 42_500}, endSnapshots: 4, checkpoints: 5, recaps: 2, failure: true},
	"c": {turns: 11, callSteps: 11, visible: 16, thinking: 20, bash: 6, structured: 4, read: 1,
		users: 3300, replies: 36_000, thoughts: 43_000, results: 82_000, bigResult: 21_500, system: []int{40_000, 43_500}, endSnapshots: 11, checkpoints: 11, recaps: 2},
}

// composerRows creates only Pi history: no tools execute, no files are offered
// for download, and no snapshot store is restored. The live fake turn that
// follows these rows is shared with the short/heavy benchmarks.
func composerRows(profile string, p composerProfile, cwd, sessionID string) []map[string]any {
	rng := rand.New(rand.NewSource(int64(profile[0])))
	// Weighted budgets keep aggregates steady without uniform messages/results.
	budget := func(total, n, floor, power int) []int {
		sizes := make([]int, n)
		var sum int
		for i := range sizes {
			weight := 1 + rng.Intn(19)
			sizes[i] = weight
			if power == 2 {
				sizes[i] *= weight
			}
			sum += sizes[i]
		}
		for i, w := range sizes {
			sizes[i] = floor + (total-n*floor)*w/sum
		}
		return sizes
	}
	topics := []string{"paper trays", "sample tiles", "label alignment", "folded inserts", "color strips", "divider tabs", "blank covers", "index cards"}
	prose := func(size int, prefix string, phrases []string) string {
		var b strings.Builder
		b.WriteString(prefix)
		for i := 1; b.Len() < size; i++ {
			if i%3 == 0 {
				b.WriteString("\n\n")
			} else {
				b.WriteByte(' ')
			}
			fmt.Fprintf(&b, phrases[rng.Intn(len(phrases))], topics[rng.Intn(len(topics))])
		}
		return strings.TrimSpace(b.String()[:size])
	}
	requests := []string{"Please check the spacing around the %s before the next pass.", "Keep the previous setting for the %s if both samples agree.", "Could you summarize the checks for the %s as a short list?"}
	answers := []string{"The two samples of %s agree at the marked boundary.", "For the %s, the worksheet shows the original setting. No adjustment is needed.", "I recorded the result for the %s and kept the earlier sample for comparison.", "**Check:** The %s fit against the reference edge without a gap."}
	notes := []string{"Compare both readings for the %s before describing the difference.", "Use the smaller batch for the first check of the %s.", "The result for the %s may depend on row order; check the index before deciding."}
	instructions := []string{"Treat the %s as an invented sample. Report only what the worksheet shows.", "Keep observations for the %s separate from settings. Record the sample number with each check.", "If the %s do not match the sample legend, leave the observation blank and explain why."}

	var rows []map[string]any
	var parent any
	stamp := func() time.Time { return time.Unix(1_000_000_000+int64(len(rows))*3, 0).UTC() }
	add := func(row map[string]any) string {
		id := fmt.Sprintf("%x%07x", profile[0]%16, len(rows)+1)
		row["id"], row["parentId"], row["timestamp"] = id, parent, stamp().Format(time.RFC3339)
		parent = id
		rows = append(rows, row)
		return id
	}
	msg := func(role string, content any, fields map[string]any) string {
		body := map[string]any{"role": role, "content": content, "timestamp": stamp().UnixMilli()}
		for k, v := range fields {
			body[k] = v
		}
		return add(map[string]any{"type": "message", "message": body})
	}
	custom := func(kind string, data map[string]any) {
		add(map[string]any{"type": "custom", "customType": kind, "data": data})
	}
	text := func(s string) map[string]any { return map[string]any{"type": "text", "text": s} }

	tools := make([]string, 0)
	for _, tool := range []struct {
		name  string
		count int
	}{
		{"bash", p.bash}, {"catalog_query", p.structured - p.images}, {"screenshot", p.images}, {"read", p.read}, {"edit", p.edit}, {"write", p.write},
	} {
		for i := 0; i < tool.count; i++ {
			tools = append(tools, tool.name)
		}
	}
	rng.Shuffle(len(tools), func(i, j int) { tools[i], tools[j] = tools[j], tools[i] })
	users := budget(p.users, p.turns, 90, 1)
	replies := budget(p.replies, p.visible, 100, 2)
	thoughts := budget(p.thoughts, p.thinking, 100, 2)
	var results []int
	if p.bigResult != 0 {
		results = append([]int{p.bigResult}, budget(p.results-p.bigResult, len(tools)-1, 90, 2)...)
	} else {
		results = budget(p.results, len(tools), 90, 2)
	}
	visibleSteps := make(map[int]bool)
	for _, i := range rng.Perm(p.callSteps)[:p.visible-p.turns] {
		visibleSteps[i] = true
	}
	thinkingSteps := make(map[int]bool)
	for _, i := range rng.Perm(p.callSteps + p.turns)[:p.thinking] {
		thinkingSteps[i] = true
	}
	assistantN, callStep, callN, replyN, thoughtN := 0, 0, 0, 0, 0
	assistant := func(blocks []map[string]any, visible, final bool, prefix string) string {
		var content []map[string]any
		if thinkingSteps[assistantN] {
			content = append(content, map[string]any{"type": "thinking", "thinking": prose(thoughts[thoughtN], "Working note.", notes)})
			thoughtN++
		}
		assistantN++
		if visible {
			content = append(content, text(prose(replies[replyN], prefix, answers)))
			replyN++
		}
		reason := "toolUse"
		if final {
			reason = "stop"
		}
		return msg("assistant", append(content, blocks...), map[string]any{"stopReason": reason, "provider": "synthetic", "model": "fake-pi"})
	}

	var pictures []string
	for i := 0; i < p.images; i++ {
		shot := image.NewRGBA(image.Rect(0, 0, 180+i*48, 100+i*24))
		for y := 0; y < shot.Bounds().Dy(); y++ {
			for x := 0; x < shot.Bounds().Dx(); x++ {
				shot.SetRGBA(x, y, color.RGBA{uint8(40 + x/24*21), uint8(45 + y/16*23), uint8(100 + i*40), 255})
			}
		}
		var buf bytes.Buffer
		_ = png.Encode(&buf, shot) // bytes.Buffer cannot fail a write
		pictures = append(pictures, base64.StdEncoding.EncodeToString(buf.Bytes()))
	}

	for turn := 0; turn < p.turns; turn++ {
		for i, size := range p.system {
			if turn == i*p.turns/len(p.system) {
				msg("system", prose(size, "Synthetic worksheet instructions.", instructions), nil)
			}
		}
		user := msg("user", []any{text(prose(users[turn], fmt.Sprintf("Profile %s sample request %02d.\n\n", profile, turn+1), requests))}, nil)
		snapshot := func(phase string) {
			custom("turn-snapshot", map[string]any{"version": 1, "userEntryId": user, "phase": phase, "tree": nil, "reason": "snapshot-failed", "store": sessionID, "root": cwd, "cwd": cwd, "timestamp": stamp().Format(time.RFC3339), "skipped": map[string]any{"count": 0, "paths": []string{}, "truncated": false}})
		}
		if turn < p.checkpoints {
			custom("oh-rewind-checkpoint", map[string]any{"version": 1, "kind": "snapshot", "userEntryId": user, "cwd": cwd, "timestamp": stamp().Format(time.RFC3339), "files": map[string]any{}, "edited": []string{}})
		}
		snapshot("start")
		for ; callStep < (turn+1)*p.callSteps/p.turns; callStep++ {
			// Parallel calls share an assistant entry, never an orphan result.
			next := (callStep + 1) * len(tools) / p.callSteps
			var blocks []map[string]any
			for i := callN; i < next; i++ {
				path := fmt.Sprintf("samples/tile-%03d.txt", i+1)
				args := map[string]any{"path": path}
				switch tools[i] {
				case "bash":
					args = map[string]any{"command": fmt.Sprintf("./check-samples --batch %03d", i+1)}
				case "catalog_query":
					args = map[string]any{"batch": i + 1, "scope": "worksheet"}
				case "screenshot":
					args = map[string]any{"sample": i + 1}
				case "edit":
					args["edits"] = []map[string]any{{"oldText": "unchecked", "newText": "checked"}}
				case "write":
					args["content"] = "checked\n"
				}
				blocks = append(blocks, map[string]any{"type": "toolCall", "id": fmt.Sprintf("sample-call-%03d", i+1), "name": tools[i], "arguments": args})
				if tools[i] == "edit" || tools[i] == "write" {
					custom("oh-rewind-checkpoint", map[string]any{"version": 1, "kind": "update", "userEntryId": user, "files": map[string]any{}, "edited": []string{path}})
				}
			}
			assistant(blocks, visibleSteps[callStep], false, "Worksheet progress.")
			for _, block := range blocks {
				name := tools[callN]
				failed := p.failure && callN == 2
				var output strings.Builder
				if failed {
					output.WriteString("Sample check failed: the reference strip is missing.\n")
				}
				for line := 1; output.Len() < results[callN]; line++ {
					fmt.Fprintf(&output, "%04d | %s | reference %02d | measured %02d | %s\n", line, topics[rng.Intn(len(topics))], rng.Intn(40), rng.Intn(40), []string{"match", "review", "skipped"}[rng.Intn(3)])
				}
				content := []any{text(strings.TrimSpace(output.String()[:results[callN]]))}
				if name == "screenshot" {
					content = append(content, map[string]any{"type": "image", "data": pictures[0], "mimeType": "image/png"})
					pictures = pictures[1:]
				}
				msg("toolResult", content, map[string]any{"toolCallId": block["id"], "toolName": name, "isError": failed})
				callN++
			}
		}
		answer := assistant(nil, true, true, fmt.Sprintf("Profile %s sample reply %02d.\n\n", profile, turn+1))
		if turn < p.endSnapshots {
			snapshot("end")
		}
		if (turn+1)*p.recaps/p.turns != turn*p.recaps/p.turns {
			custom("conversation-recap", map[string]any{"recap": "The latest sample tray has been checked.", "next": "Check the next tray.", "through": answer, "generatedAt": stamp().UnixMilli(), "trigger": "automatic"})
		}
		if p.offers && turn >= p.turns-3 {
			fixtureComposerNotice(custom, stamp(), turn-(p.turns-3), sessionID)
		}
	}
	return rows
}

func fixtureComposerNotice(custom func(string, map[string]any), at time.Time, kind int, sessionID string) {
	stamp := at.Format(time.RFC3339)
	notice := map[string]any{"notice_id": fmt.Sprintf("00000000-0000-4000-8000-%012d", kind+1), "origin": "agent", "timestamp": stamp, "text": "Sample worksheet checked", "persistence": "persisted"}
	offer := map[string]any{"files": 1, "bytes": 1600, "created_at": stamp, "conversation_id": "pi:" + sessionID}
	switch kind {
	case 0:
		offer["offer_id"], offer["title"] = "f"+strings.Repeat("a", 26), "Sample measurements"
		notice["file_offer"] = offer
	case 1:
		offer["view_id"], offer["title"], offer["entry"] = "v"+strings.Repeat("a", 26), "Sample worksheet", "index.html"
		notice["view"] = offer
	}
	custom("oh-agent-notice", notice)
}
