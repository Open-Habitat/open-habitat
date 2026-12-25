//go:build linux

package cli

import (
	"bytes"
	"encoding/json"
	"errors"
	"path/filepath"
	"strings"
	"testing"
)

func TestAgentJSONLStdoutParsers(t *testing.T) {
	id := "pi:11111111-1111-4111-8111-111111111111"
	for _, args := range [][]string{
		{"history", "list"},
		{"history-block", "show", "--conversation", id, "--entry", "e", "--block", "0", "--revision", "r"},
		{"process", "list", "--conversation", id},
		{"process", "show", "--conversation", id, "--process", "proc_abcd", "--owner-generation", "generation", "--process-token", "pt_123"},
	} {
		if _, err := parseResourceRequest(append(args, "--output", "-")); err != nil {
			t.Fatalf("%v: %v", args, err)
		}
		if _, err := parseResourceRequest(append(args, "--output", "/dev/stdout")); err == nil || !strings.Contains(err.Error(), "omit --output") {
			t.Fatalf("missing stdout guidance: %v", err)
		}
	}
	for _, noun := range []string{"worktree", "trash", "repository", "clone"} {
		if _, err := parseWorkspaceRequest([]string{noun, "list", "--output", "-"}); err != nil {
			t.Fatalf("%s: %v", noun, err)
		}
	}
}

type failedExportWriter struct{}

func (failedExportWriter) Write([]byte) (int, error) { return 0, errors.New("closed pipe") }

func TestAgentRowsStdout(t *testing.T) {
	for _, data := range []json.RawMessage{
		json.RawMessage(`{"state":"present","workspaces":[{"workspace_id":"ws_example123"}]}`),
		json.RawMessage(`{"state":"present","workspaces":[]}`),
	} {
		out, err := writeWorkspaceOutput("-", data)
		if err != nil {
			t.Fatal(err)
		}
		stream := out.(stdoutExport)
		for _, jsonMode := range []bool{false, true} {
			var stdout, stderr bytes.Buffer
			var expected bytes.Buffer
			if err := stream(&expected); err != nil {
				t.Fatal(err)
			}
			if code := emitOutput(out, options{json: jsonMode}, false, &stdout, &stderr); code != 0 || stderr.Len() != 0 || stdout.String() != expected.String() {
				t.Fatalf("JSON=%v: code=%d stdout=%q stderr=%q", jsonMode, code, stdout.String(), stderr.String())
			}
			if expected.Len() > 0 {
				stderr.Reset()
				if code := emitOutput(out, options{json: jsonMode}, false, failedExportWriter{}, &stderr); code != 2 || stderr.Len() == 0 || (jsonMode && !strings.Contains(stderr.String(), "io_output")) {
					t.Fatalf("write error lost: %d %s", code, stderr.String())
				}
			}
		}
		var stdout bytes.Buffer
		if err := stream(&stdout); err != nil {
			t.Fatal(err)
		}
		if bytes.Contains(data, []byte("ws_example123")) {
			if stdout.String() != "{\"schema_version\":1,\"workspace_id\":\"ws_example123\"}\n" {
				t.Fatalf("unexpected stdout: %s", stdout.Bytes())
			}
			if err := stream(failedExportWriter{}); err == nil {
				t.Fatal("write failure succeeded")
			}
		} else if stdout.Len() != 0 {
			t.Fatalf("empty list wrote %q", stdout.String())
		}
	}
}

func TestAgentListsAcceptStdoutJSONL(t *testing.T) {
	id := "pi:11111111-1111-4111-8111-111111111111"
	// Notices stream rows and omit has_more, which only the file envelope carries.
	noticeData := json.RawMessage(`{"schema_version":1,"notices":[{"notice_id":"22222222-2222-4222-8222-222222222222","text":"synthetic","persistence":"persisted"}],"has_more":true}`)
	exchange := func(string, string, []byte) (json.RawMessage, error) { return noticeData, nil }
	out, err := runAgentNoticeCommand([]string{"list", "--conversation", id, "--output", "-"}, exchange)
	if err != nil {
		t.Fatal(err)
	}
	stream, ok := out.(stdoutExport)
	if !ok {
		t.Fatalf("notice list --output - is not a stream: %T", out)
	}
	var stdout bytes.Buffer
	if err := stream(&stdout); err != nil {
		t.Fatal(err)
	}
	if strings.Contains(stdout.String(), "has_more") || !strings.Contains(stdout.String(), `"notice_id"`) {
		t.Fatalf("unexpected notice stream: %s", stdout.String())
	}
	path := filepath.Join(t.TempDir(), "notices.jsonl")
	fileOut, err := runAgentNoticeCommand([]string{"list", "--conversation", id, "--output", path}, exchange)
	if err != nil {
		t.Fatal(err)
	}
	if got := fileOut.(map[string]any)["data"].(map[string]any)["has_more"]; got != true {
		t.Fatalf("file export lost has_more: %v", got)
	}

	// Views and file offers stream their rows through the same writer.
	for _, tc := range []struct {
		name   string
		run    func([]string, func(string, string, []byte) (json.RawMessage, error)) (any, error)
		args   []string
		reply  string
		needle string
	}{
		{"view", runAgentViewCommand, []string{"list", "--output", "-"}, `{"schema_version":1,"views":[{"view_id":"vabcdefghijklmnopqrstuvwxyz"}]}`, `"view_id"`},
		{"file", runAgentFileCommand, []string{"list", "--output", "-"}, `{"schema_version":1,"offers":[{"offer_id":"fabcdefghijklmnopqrstuvwxyz"}]}`, `"offer_id"`},
	} {
		t.Run(tc.name, func(t *testing.T) {
			got, err := tc.run(tc.args, func(string, string, []byte) (json.RawMessage, error) { return json.RawMessage(tc.reply), nil })
			if err != nil {
				t.Fatal(err)
			}
			stream, ok := got.(stdoutExport)
			if !ok {
				t.Fatalf("not a stream: %T", got)
			}
			var buf bytes.Buffer
			if err := stream(&buf); err != nil || !strings.Contains(buf.String(), tc.needle) {
				t.Fatalf("stream %q: %v", buf.String(), err)
			}
		})
	}

	// Wake list accepts - before it needs the launch context. Before the fix
	// the --output check refused it as invalid_arguments first.
	t.Setenv("OPEN_HABITAT_CONVERSATION_ID", "")
	_, err = agentWakeCommand([]string{"list", "--current", "--output", "-"})
	var wakeErr *cliError
	if !errors.As(err, &wakeErr) || wakeErr.code != "current_context_unavailable" {
		t.Fatalf("wake list --output - did not pass output validation: %v", err)
	}
}
