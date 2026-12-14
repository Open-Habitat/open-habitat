//go:build linux

package daemon

import (
	"context"
	"encoding/json"
	"os"
	"os/exec"
	"path/filepath"
	"reflect"
	"strings"
	"testing"

	"github.com/open-habitat/open-habitat/internal/core"
	"github.com/open-habitat/open-habitat/runtime/core/providerregistry"
)

func TestTitleHelperSkipsChatOnlyBeforeOpeningRegistry(t *testing.T) {
	home := t.TempDir()
	// The runtime entry does not exist: a known refusal needs neither a
	// credential lookup nor a working alternative provider.
	c := &ConversationController{home: home, runtime: &core.PiRuntimeConfig{Node: nativeNodePath(t), Entry: filepath.Join(home, "entry.js")}}
	name, err := c.generateTitle(context.Background(), "A plain title", &piStartupChoice{Provider: "kimi-coding", Model: "fixture-medium"})
	if name != "" || titleReason(err) != titleModelInteractiveOnly {
		t.Fatalf("title = %q, err = %v", name, err)
	}
}

func TestRecapHelperChatOnlyRoute(t *testing.T) {
	root := t.TempDir()
	if err := installBackgroundModel(root); err != nil {
		t.Fatal(err)
	}
	iconTree(t, root, map[string]string{
		"recap-extension.mjs":   string(recapExtension),
		"process-extension.mjs": `export const silentTurns = () => [];`,
		"exercise.mjs": `
import load from './recap-extension.mjs';
const model = (provider, id) => ({provider, id, input: ['text']});
const chat = model('kimi-coding', 'fixture-medium');
const picked = model('other', 'fixture-medium');
const fallback = model('third', 'fixture-sonnet');
const branch = [
  {type: 'model_change', provider: chat.provider, modelId: chat.id},
  {type: 'message', id: 'm1', message: {role: 'user', content: 'hello'}},
  {type: 'message', id: 'm2', message: {role: 'assistant', content: 'hi', provider: chat.provider, model: chat.id}},
];
let command, outcome;
const calls = [], writes = [];
load({ registerCommand(_, {handler}) { command = handler; }, appendEntry: (...args) => writes.push(args) });
const scenario = process.argv[2];
if (scenario === 'reply without selection') branch.shift();
if (scenario === 'newer eligible reply') branch[2].message = {role: 'assistant', content: 'hi', provider: fallback.provider, model: fallback.id};
await command('automatic', {
  model: ['restore', 'reply without selection', 'newer eligible reply'].includes(scenario) ? fallback : chat,
  sessionManager: {getBranch: () => branch},
  ui: {notify: text => outcome = JSON.parse(text.slice('oh-conversation-recap:'.length))},
  modelRegistry: {
    hasConfiguredAuth: () => true,
    getAvailable: () => scenario === 'missing' ? [fallback] : [chat, fallback, picked],
    complete: async model => {
      calls.push(model.provider + '/' + model.id);
      if (scenario === 'failed') return {stopReason: 'error'};
      return {stopReason: 'stop', content: [{type: 'text', text: '{"recap":"A result","next":"Done"}'}]};
    },
  },
});
console.log(JSON.stringify({outcome, calls, writes: writes.length}));`,
	})
	for _, tc := range []struct {
		name, preference, outcome, model string
		calls                            []string
		writes                           int
	}{
		{name: "inherited", outcome: providerregistry.ModelInteractiveOnly, model: "kimi-coding/fixture-medium"},
		{name: "restore", outcome: providerregistry.ModelInteractiveOnly, model: "kimi-coding/fixture-medium"},
		{name: "reply without selection", outcome: providerregistry.ModelInteractiveOnly, model: "kimi-coding/fixture-medium"},
		{name: "newer eligible reply", outcome: "done", model: "third/fixture-sonnet", calls: []string{"third/fixture-sonnet"}, writes: 1},
		{name: "chosen", preference: "other/fixture-medium", outcome: "done", model: "other/fixture-medium", calls: []string{"other/fixture-medium"}, writes: 1},
		{name: "missing", preference: "other/fixture-medium", outcome: "no_model"},
		{name: "failed", preference: "other/fixture-medium", outcome: "model_error", model: "other/fixture-medium", calls: []string{"other/fixture-medium"}},
		{name: "stale restricted setting", preference: "qwen-token-plan/fixture-medium", outcome: providerregistry.ModelInteractiveOnly, model: "qwen-token-plan/fixture-medium"},
	} {
		t.Run(tc.name, func(t *testing.T) {
			settings := t.TempDir()
			b, _ := json.Marshal(map[string]any{"openHabitat": map[string]any{"recap": map[string]string{"model": tc.preference}}})
			if err := os.WriteFile(filepath.Join(settings, "settings.json"), b, 0600); err != nil {
				t.Fatal(err)
			}
			cmd := exec.Command(nativeNodePath(t), filepath.Join(root, "exercise.mjs"), tc.name)
			cmd.Env = []string{"HOME=" + settings, "PI_CODING_AGENT_DIR=" + settings}
			b, err := cmd.CombinedOutput()
			if err != nil {
				t.Fatalf("recap: %v: %s", err, b)
			}
			var reply struct {
				Outcome recapExtensionOutcome
				Calls   []string
				Writes  int
			}
			if err := json.Unmarshal(b, &reply); err != nil {
				t.Fatal(err)
			}
			if reply.Outcome.Outcome != tc.outcome || reply.Outcome.Model != tc.model || !reflect.DeepEqual(reply.Calls, append([]string{}, tc.calls...)) || reply.Writes != tc.writes {
				t.Fatalf("unexpected result: %s", b)
			}
			// Check the daemon's RPC allowlist, not only the extension's stdout.
			p := &piRPC{}
			note, _ := json.Marshal(reply.Outcome)
			frame, _ := json.Marshal(map[string]string{"method": "notify", "message": recapOutcomePrefix + string(note)})
			if !p.noteRecapOutcome(frame) || p.takeRecapOutcome().Outcome != tc.outcome {
				t.Fatal("daemon did not recognize the recap outcome")
			}
		})
	}
}

func TestIconHelperRanksOnlyBackgroundEligibleRoutes(t *testing.T) {
	root := t.TempDir()
	iconTree(t, root, map[string]string{
		"package.json": `{"type":"module"}`,
		"core/model-runtime.js": `
export class ModelRuntime {
 static async create() { return new ModelRuntime(); }
 getAvailableSnapshot() {
  const model = (provider, id) => ({provider, id, input: ['text']});
  return [model('qwen-token-plan', 'fixture-sonnet'), ...(process.env.ELIGIBLE ? [model('synthetic', 'fixture-medium')] : [])];
 }
 async completeSimple(model) {
  process.stderr.write(model.provider + '/' + model.id);
  return {stopReason: 'stop', content: [{type: 'text', text: '{"suggestions":[{"icon":"A","why":"Initial"}]}'}]};
 }
}`,
	})
	for _, tc := range []struct{ name, eligible, failure, called string }{
		{"mixed catalog", "1", "", "synthetic/fixture-medium"},
		{"no eligible route", "", "model_unavailable", ""},
	} {
		t.Run(tc.name, func(t *testing.T) {
			cmd := exec.Command(nativeNodePath(t), "--input-type=module", "-e", iconHelper, filepath.Join(root, "entry.js"), backgroundModelURL, "", "2000")
			cmd.Env = []string{"ELIGIBLE=" + tc.eligible}
			cmd.Stdin = strings.NewReader(`{"facts":{}}`)
			var calls strings.Builder
			cmd.Stderr = &calls
			out, err := cmd.Output()
			if err != nil {
				t.Fatalf("icon helper: %v: %s", err, calls.String())
			}
			var reply struct {
				Failure, Model string
				Suggestions    []iconSuggestion
			}
			if err := json.Unmarshal(out, &reply); err != nil || reply.Failure != tc.failure || reply.Model != tc.called || calls.String() != tc.called || (len(reply.Suggestions) != 0) != (tc.called != "") {
				t.Fatalf("unexpected result: %s (called %q, error %v)", out, calls.String(), err)
			}
		})
	}
}
