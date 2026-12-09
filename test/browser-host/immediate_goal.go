//go:build linux

package main

import (
	"encoding/json"
	"fmt"
	"os"
	"path/filepath"
	"strings"
	"time"
)

func seedImmediateGoal(home string) error {
	cwd := filepath.Join(home, "src", "aurinkokello")
	if err := os.WriteFile(filepath.Join(cwd, ".agents/start-page.md"), []byte(`---
{"title":"Synthetic workspace","goals":[{"title":"Sihteerin katsaus","guide":"none","prompt":"Tee katsaus.","skill":"sihteeri","name":"Sihteeri","start":"immediate"}]}
---
Synthetic immediate goal.
`), 0600); err != nil {
		return err
	}
	skill := filepath.Join(cwd, ".agents/skills/sihteeri")
	if err := os.MkdirAll(skill, 0700); err != nil {
		return err
	}
	if err := os.WriteFile(filepath.Join(skill, "SKILL.md"), []byte("---\nname: sihteeri\ndescription: Synthetic overview\n---\nProduce a synthetic overview.\n"), 0600); err != nil {
		return err
	}
	dir := filepath.Join(home, ".pi/agent/sessions", "--"+strings.ReplaceAll(strings.Trim(cwd, "/"), "/", "-")+"--")
	// Keep existing conversations in the rail, but do not turn the
	// first-turn ordering journey into a rail throughput benchmark.
	for i := 0; i < 32; i++ {
		id := fmt.Sprintf("aaaa0000-0000-4000-8000-%012d", i)
		at := time.Now().UTC().Add(-time.Duration(i+30) * time.Hour)
		header, _ := json.Marshal(map[string]any{"type": "session", "version": 3, "id": id, "cwd": cwd, "timestamp": at.Format(time.RFC3339Nano)})
		body := fmt.Sprintf("\n{\"type\":\"message\",\"id\":\"a0000001\",\"parentId\":null,\"timestamp\":%q,\"message\":{\"role\":\"user\",\"content\":[{\"type\":\"text\",\"text\":\"Synthetic history %d\"}]}}\n", at.Format(time.RFC3339Nano), i)
		if err := os.WriteFile(filepath.Join(dir, at.Format("2006-01-02T15-04-05-000Z")+"_"+id+".jsonl"), append(header, body...), 0600); err != nil {
			return err
		}
	}
	return os.WriteFile(filepath.Join(filepath.Dir(home), "immediate-goal-hold"), nil, 0600)
}
