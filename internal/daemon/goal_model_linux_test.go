//go:build linux

package daemon

import (
	"context"
	"errors"
	"slices"
	"testing"
)

func TestStartPageGoalModel(t *testing.T) {
	const page = "---\ntitle: Start\ngoals:\n  - title: First\n    guide: none\n    prompt: Go\n  - title: Second\n    guide: none\n    prompt: Go\n"
	for _, tc := range []struct{ fields, model, thinking, bad string }{
		{"    model: unknown/org/model-v2\n    thinking: 'off'\n", "unknown/org/model-v2", "off", ""},
		{"    model: openai-codex/example\n", "openai-codex/example", "", ""},
		{"    model: example\n", "", "", "model"},
		{"    model: null\n", "", "", "model"},
		{"    model: [openai/example]\n", "", "", "model"},
		{"    thinking: low\n", "", "", "thinking"},
		{"    model: openai/example\n    thinking: invented\n", "", "", "thinking"},
		{"    model: openai/example\n    thinking: null\n", "", "", "thinking"},
	} {
		t.Run(tc.fields, func(t *testing.T) {
			parsed, problem := parseStartPageDocument([]byte(page + tc.fields + "---\n"))
			if tc.bad != "" {
				if parsed != nil || problem == nil || problem.Path != "goals[1]."+tc.bad {
					t.Fatalf("page=%+v problem=%+v", parsed, problem)
				}
				return
			}
			if problem != nil || parsed == nil || parsed.Goals[1].Model != tc.model || parsed.Goals[1].Thinking != tc.thinking {
				t.Fatalf("page=%+v problem=%+v", parsed, problem)
			}
		})
	}
}

func TestGoalModelPrecedence(t *testing.T) {
	goal := &piStartupChoice{Provider: "example", Model: "goal", Thinking: "low", Source: "goal"}
	workspace := &piStartupChoice{Provider: "example", Model: "workspace", Thinking: "high"}
	for _, tc := range []struct {
		name         string
		requested    *piStartupChoice
		available    []string
		checks       []string
		source, code string
		notice       bool
	}{
		{"goal wins", goal, []string{"goal", "workspace"}, []string{"goal:low"}, "goal", "", false},
		{"workspace next", goal, []string{"workspace"}, []string{"goal:low", "workspace:high"}, "workspace", "", true},
		{"personal last", goal, nil, []string{"goal:low", "workspace:high"}, "", "", true},
		{"usual workspace refusal", nil, nil, []string{"workspace:high"}, "", "workspace_model_unavailable", false},
		{"catalog error is not absence", goal, []string{"error"}, []string{"goal:low"}, "", "native_source_unavailable", false},
	} {
		t.Run(tc.name, func(t *testing.T) {
			var checked []string
			choice, notice, code := resolveConversationModel(context.Background(), tc.requested, func() (*piStartupChoice, error) {
				if tc.source == "goal" {
					t.Fatal("read workspace despite available goal")
				}
				return workspace, nil
			}, func(_ context.Context, provider, model, thinking string) (bool, error) {
				if provider != "example" {
					t.Fatalf("unexpected provider: %s", provider)
				}
				checked = append(checked, model+":"+thinking)
				if slices.Contains(tc.available, "error") {
					return false, errors.New("catalog unavailable")
				}
				return slices.Contains(tc.available, model), nil
			})
			if !slices.Equal(checked, tc.checks) || notice != tc.notice || code != tc.code || (choice == nil) != (tc.source == "") || (choice != nil && (choice.Source != tc.source || choice.Model != tc.source || (choice.Source == "goal" && choice.Thinking != "low") || (choice.Source == "workspace" && choice.Thinking != "high"))) {
				t.Fatalf("choice=%+v notice=%v code=%q checked=%v", choice, notice, code, checked)
			}
		})
	}
}
