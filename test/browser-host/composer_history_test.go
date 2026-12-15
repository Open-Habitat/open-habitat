//go:build linux

package main

import (
	"bytes"
	"encoding/base64"
	"encoding/json"
	"image/png"
	"os"
	"path/filepath"
	"testing"
)

func TestComposerHistoryProfiles(t *testing.T) {
	for _, want := range []struct {
		name                                                                                                                            string
		bytes, users, assistants, visible, thinking, results, images, failures, system, snapshots, checkpoints, recaps, notices, offers int
		userText, replyText, resultText, systemBytes, assistantBytes, resultBytes, maxResult                                            int
		tools                                                                                                                           map[string]int
	}{
		{"a", 1_150_000, 40, 151, 79, 112, 114, 3, 0, 3, 77, 43, 12, 3, 2, 9400, 58_000, 778_000, 0, 0, 0, 0,
			map[string]int{"bash": 96, "catalog_query": 9, "screenshot": 3, "read": 3, "edit": 2, "write": 1}},
		{"b", 271_000, 5, 30, 16, 22, 28, 0, 1, 2, 9, 6, 2, 0, 0, 2000, 11_000, 71_000, 82_000, 0, 0, 0, map[string]int{"bash": 27, "edit": 1}},
		{"c", 271_000, 11, 22, 16, 20, 11, 0, 0, 2, 22, 11, 2, 0, 0, 3300, 36_000, 82_000, 84_000, 85_000, 86_000, 22_000,
			map[string]int{"bash": 6, "catalog_query": 4, "read": 1}},
	} {
		t.Run(want.name, func(t *testing.T) {
			const fixtureID = "00000000-0000-4000-8000-000000000001"
			const cwd = "/synthetic/worksheet"
			p := composerProfiles[want.name]
			write := func() []byte {
				dir := t.TempDir()
				s := &fakeSession{id: fixtureID, cwd: cwd, dir: dir, path: filepath.Join(dir, "worksheet.jsonl")}
				for _, row := range composerRows(want.name, p, cwd, fixtureID) {
					s.append(row)
				}
				data, err := os.ReadFile(s.path)
				if err != nil {
					t.Fatal(err)
				}
				_, rows, ok := bytes.Cut(data, []byte{'\n'}) // skip the runtime-generated session header
				if !ok {
					t.Fatal("no native entries")
				}
				return rows
			}
			data := write()
			if !bytes.Equal(data, write()) {
				t.Fatal("profile JSONL is not deterministic")
			}
			var users, assistants, visible, thinking, results, images, failures, system, snapshots, checkpoints, recaps, notices, offers int
			var userText, replyText, resultText, systemBytes, assistantBytes, resultBytes, maxResult int
			tools, pending, entries := map[string]int{}, map[string]string{}, map[string]string{}
			var parent string
			for _, line := range bytes.Split(bytes.TrimSuffix(data, []byte{'\n'}), []byte{'\n'}) {
				var row struct {
					Type, ID, ParentID, CustomType string
					Data                           struct {
						UserEntryID, Through string
						FileOffer            json.RawMessage `json:"file_offer"`
						View                 json.RawMessage
					}
					Message struct {
						Role, ToolCallID, ToolName string
						IsError                    bool
						Content                    json.RawMessage
					}
				}
				if err := json.Unmarshal(line, &row); err != nil {
					t.Fatal(err)
				}
				if row.ID == "" || entries[row.ID] != "" || row.ParentID != parent {
					t.Fatalf("invalid chain at %q, parent %q", row.ID, row.ParentID)
				}
				entries[row.ID], parent = row.Type, row.ID
				switch row.Type {
				case "custom":
					switch row.CustomType {
					case "turn-snapshot", "oh-rewind-checkpoint":
						if entries[row.Data.UserEntryID] != "user" {
							t.Fatalf("%s has no user anchor", row.CustomType)
						}
						if row.CustomType == "turn-snapshot" {
							snapshots++
						} else {
							checkpoints++
						}
					case "conversation-recap":
						recaps++
						if entries[row.Data.Through] != "assistant" {
							t.Fatal("recap has no answer anchor")
						}
					case "oh-agent-notice":
						notices++
						if row.Data.FileOffer != nil || row.Data.View != nil {
							offers++
						}
					default:
						t.Fatalf("unexpected custom type %s", row.CustomType)
					}
				case "message":
					m := row.Message
					entries[row.ID] = m.Role
					if m.Role == "system" {
						system++
						systemBytes += len(line) + 1
						continue
					}
					if m.Role == "toolResult" {
						results++
						resultBytes += len(line) + 1
						maxResult = max(maxResult, len(line)+1)
						if m.IsError {
							failures++
						}
						if name := pending[m.ToolCallID]; name == "" || name != m.ToolName {
							t.Fatalf("result %s has no matching %s call", m.ToolCallID, m.ToolName)
						}
						delete(pending, m.ToolCallID)
					} else if len(pending) != 0 {
						t.Fatalf("unfinished calls before %s: %v", m.Role, pending)
					}
					var content []struct{ Type, Text, Name, ID, Data, Thinking, MimeType string }
					if err := json.Unmarshal(m.Content, &content); err != nil || len(content) == 0 {
						t.Fatalf("invalid %s content: %v", m.Role, err)
					}
					switch m.Role {
					case "user":
						users++
					case "assistant":
						assistants++
						assistantBytes += len(line) + 1
					case "toolResult":
					default:
						t.Fatalf("unexpected role %s", m.Role)
					}
					for _, block := range content {
						switch block.Type {
						case "text":
							switch m.Role {
							case "user":
								userText += len(block.Text)
							case "assistant":
								visible++
								replyText += len(block.Text)
							case "toolResult":
								resultText += len(block.Text)
							}
						case "thinking":
							thinking++
						case "toolCall":
							if pending[block.ID] != "" || block.ID == "" || block.Name == "" {
								t.Fatalf("invalid call: %q, %q", block.ID, block.Name)
							}
							tools[block.Name]++
							pending[block.ID] = block.Name
						case "image":
							images++
							if m.Role != "toolResult" || m.ToolName != "screenshot" || block.MimeType != "image/png" {
								t.Fatal("invalid image output shape")
							}
							if _, err := png.Decode(base64.NewDecoder(base64.StdEncoding, bytes.NewBufferString(block.Data))); err != nil {
								t.Fatal(err)
							}
						default:
							t.Fatalf("unexpected block type %s", block.Type)
						}
					}
				default:
					t.Fatalf("unexpected entry type %s (synthetic profiles never compact)", row.Type)
				}
			}
			if len(pending) != 0 {
				t.Fatalf("unfinished calls: %v", pending)
			}
			for _, c := range []struct {
				name      string
				got, want int
			}{
				{"users", users, want.users}, {"assistants", assistants, want.assistants}, {"visible", visible, want.visible}, {"thinking", thinking, want.thinking},
				{"results", results, want.results}, {"images", images, want.images}, {"failures", failures, want.failures}, {"system", system, want.system},
				{"snapshots", snapshots, want.snapshots}, {"checkpoints", checkpoints, want.checkpoints}, {"recaps", recaps, want.recaps}, {"notices", notices, want.notices}, {"offers", offers, want.offers},
			} {
				if c.got != c.want {
					t.Errorf("%s: %d != %d", c.name, c.got, c.want)
				}
			}
			for name, count := range tools {
				if want.tools[name] != count {
					t.Errorf("%s calls: got %d, want %d", name, count, want.tools[name])
				}
			}
			if len(tools) != len(want.tools) {
				t.Errorf("call types: %v, want %v", tools, want.tools)
			}
			for _, c := range []struct {
				name      string
				got, want int
			}{
				{"JSONL", len(data), want.bytes}, {"user text", userText, want.userText}, {"visible assistant text", replyText, want.replyText}, {"result text", resultText, want.resultText},
				{"system rows", systemBytes, want.systemBytes}, {"assistant rows", assistantBytes, want.assistantBytes}, {"result rows", resultBytes, want.resultBytes}, {"largest result row", maxResult, want.maxResult},
			} {
				if c.want != 0 && (c.got < c.want*94/100 || c.got > c.want*106/100) {
					t.Errorf("%s bytes: got %d, want within 6%% of %d", c.name, c.got, c.want)
				}
			}
			t.Logf("rows=%d JSONL=%d; user text=%d, visible text=%d, result text=%d; system rows=%d, assistant rows=%d, result rows=%d, largest result row=%d", len(entries), len(data), userText, replyText, resultText, systemBytes, assistantBytes, resultBytes, maxResult)
		})
	}
}
