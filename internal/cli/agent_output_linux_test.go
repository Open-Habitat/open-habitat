//go:build linux

package cli

import (
	"bytes"
	"encoding/json"
	"errors"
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
