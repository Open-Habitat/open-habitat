//go:build linux

package daemon

import (
	"bytes"
	"crypto/sha256"
	"encoding/base64"
	"encoding/hex"
	"encoding/json"
	"flag"
	"fmt"
	"os"
	"path/filepath"
	"reflect"
	"strings"
	"testing"
)

var writeSlimGolden = flag.Bool("write-slim-golden", false, "rewrite testdata/history-slim-golden.json from the current reader")

// syntheticPicture is deterministic base64 of n bytes, standing in for a
// screenshot.
func syntheticPicture(n, seed int) string {
	raw := make([]byte, n)
	x := uint32(seed*2654435761 + 1)
	for i := range raw {
		x ^= x << 13
		x ^= x >> 17
		x ^= x << 5
		raw[i] = byte(x)
	}
	return base64.StdEncoding.EncodeToString(raw)
}

// slimOddLines are records whose image data or keys the slim scan must
// either rewrite exactly or leave alone.
func slimOddLines() []string {
	pic := syntheticPicture(3001, 7)
	return []string{
		`{"type":"message","id":"odd-pad1","parentId":null,"message":{"role":"toolResult","toolCallId":"c1","toolName":"browser","content":[{"type":"image","mimeType":"image/png","data":"` + syntheticPicture(3002, 1) + `"}]}}`,
		`{"type":"message","id":"odd-pad2","parentId":null,"message":{"role":"toolResult","toolCallId":"c1","toolName":"browser","content":[{"type":"image","mimeType":"image/png","data":"` + syntheticPicture(3000, 1) + `"}]}}`,
		`{"type":"message","id":"odd-notb64","parentId":null,"message":{"role":"user","content":[{"type":"image","mimeType":"image/png","data":"QUJD!EVG"}]}}`,
		`{"type":"message","id":"odd-midpad","parentId":null,"message":{"role":"user","content":[{"type":"image","mimeType":"image/png","data":"QU=DQUJD"}]}}`,
		`{"type":"message","id":"odd-badlen","parentId":null,"message":{"role":"user","content":[{"type":"image","mimeType":"image/png","data":"QUJDQ"}]}}`,
		`{"type":"message","id":"odd-escaped","parentId":null,"message":{"role":"user","content":[{"type":"image","mimeType":"image/png","data":"QUJ\u0044"}]}}`,
		`{"type":"message","id":"odd-escquote","parentId":null,"message":{"role":"user","content":[{"type":"image","mimeType":"image/png","data":"a\"b\\c\/d\n"}]}}`,
		`{"type":"message","id":"odd-null","parentId":null,"message":{"role":"user","content":[{"type":"image","mimeType":"image/png","data":null}]}}`,
		`{"type":"message","id":"odd-number","parentId":null,"message":{"role":"user","content":[{"type":"image","mimeType":"image/png","data":12}]}}`,
		`{"type":"message","id":"odd-upper","parentId":null,"message":{"role":"user","content":[{"type":"image","mimeType":"image/png","Data":"` + pic + `"}]}}`,
		`{"type":"message","id":"odd-uptype","parentId":null,"message":{"role":"user","content":[{"TYPE":"image","mimeType":"image/png","data":"` + pic + `"}]}}`,
		`{"type":"message","id":"odd-esctype","parentId":null,"message":{"role":"user","content":[{"type":"imag\u0065","mimeType":"image/png","data":"` + pic + `"}]}}`,
		`{"type":"message","id":"odd-esckey","parentId":null,"message":{"role":"user","content":[{"type":"image","mimeType":"image/png","d\u0061ta":"` + pic + `"}]}}`,
		`{"type":"message","id":"odd-dupdata","parentId":null,"message":{"role":"user","content":[{"type":"image","data":"QUJD","mimeType":"image/png","data":"` + pic + `"}]}}`,
		`{"type":"message","id":"odd-duptype","parentId":null,"message":{"role":"user","content":[{"type":"image","data":"` + pic + `","type":"text","text":"later type wins"}]}}`,
		`{"type":"message","id":"odd-typelast","parentId":null,"message":{"role":"user","content":[{"data":"` + pic + `","mimeType":"image/jpeg","type":"image"}]}}`,
		`{"type":"message","id":"odd-nested","parentId":null,"message":{"role":"user","content":[{"type":"image","meta":{"type":"image","data":"QUJD"},"mimeType":"image/png","data":"` + pic + `"}]}}`,
		`{"type":"message","id":"odd-textdata","parentId":null,"message":{"role":"user","content":[{"type":"text","text":"hello","data":"` + pic + `"}]}}`,
		`{"type":"message","id":"odd-args","parentId":null,"message":{"role":"assistant","content":[{"type":"toolCall","id":"c9","name":"write","arguments":{"type":"image","data":"` + pic + `"}}]}}`,
		`{"type":"message","id":"odd-space","parentId":null,"message":{"role":"user","content":[ { "type" : "image" , "mimeType":"image/png" , "data" : "` + pic + `" } ] } }`,
		`{"type":"custom_message","id":"odd-custom","parentId":null,"customType":"x","display":true,"content":[{"type":"text","text":"see"},{"type":"image","mimeType":"image/webp","data":"` + pic + `"}]}`,
		`{"type":"image","id":"odd-toptype","parentId":null,"data":"` + pic + `"}`,
		`{"type":"message","id":"odd-ctl","parentId":null,"message":{"role":"user","content":[{"type":"image","mimeType":"image/png","data":"QU` + "\x01" + `JD"}]}}`,
		`{"type":"message","id":"odd-badesc","parentId":null,"message":{"role":"user","content":[{"type":"image","mimeType":"image/png","data":"QU\xJD"}]}}`,
		`{"type":"message","id":"odd-trail","parentId":null,"message":{"role":"user","content":[{"type":"image","mimeType":"image/png","data":"QUJD"}]}} x`,
		`{"type":"message","id":"odd-torn","parentId":null,"message":{"role":"user","content":[{"type":"image","mimeType":"image/png","data":"QUJD`,
		`{"type":"message","id":"odd-literal","parentId":nul,"message":{"role":"user","content":[{"type":"image","data":"QUJD"}]}}`,
		`{"type":"message","id":"odd-bash","parentId":null,"message":{"role":"bashExecution","command":"ls","output":"` + strings.Repeat("x", 9000) + `","exitCode":0}}`,
		`{"type":"message","id":"odd-typenull","parentId":null,"message":{"role":"user","content":[{"type":"image","type":null,"mimeType":"image/png","data":"QUJD"}]}}`,
		`{"type":"message","id":"odd-typenull2","parentId":null,"message":{"role":"user","content":[{"type":"image","type":null,"mimeType":"image/png","data":12}]}}`,
		`{"type":"message","id":"odd-nulltype","parentId":null,"message":{"role":"user","content":[{"type":null,"mimeType":"image/png","data":"QUJD"}]}}`,
		`{"type":"message","id":"odd-escapes","parentId":null,"message":{"role":"toolResult","toolCallId":"c2","toolName":"bash","content":[{"type":"text","text":"` + strings.Repeat(`line "quoted"
`, 2000) + `"},{"type":"image","mimeType":"image/png","data":"` + pic + `"}]}}`,
		`[{"type":"image","data":"QUJD"}]`,
		`"just a string"`,
		``,
	}
}

// writeSlimFixture writes a synthetic Pi session with screenshots in tool
// results and prompts, tool-heavy steps, a branch, the odd records above and,
// when torn, a final record cut short.
func writeSlimFixture(t testing.TB, dir, name string, turns, picture int, torn bool) string {
	t.Helper()
	var b strings.Builder
	header, _ := json.Marshal(map[string]any{"type": "session", "version": 3, "id": "11111111-1111-4111-8111-111111111111", "cwd": "/synthetic/source", "timestamp": "2026-11-01T10:00:00.000Z"})
	b.Write(header)
	b.WriteByte('\n')
	parent := any(nil)
	n := 0
	write := func(row map[string]any) string {
		n++
		key := fmt.Sprintf("e%05d", n)
		row["id"], row["parentId"] = key, parent
		row["timestamp"] = fmt.Sprintf("2026-11-01T10:%02d:%02d.000Z", n/60%60, n%60)
		line, err := json.Marshal(row)
		if err != nil {
			t.Fatal(err)
		}
		b.Write(line)
		b.WriteByte('\n')
		parent = key
		return key
	}
	message := func(m map[string]any) string { return write(map[string]any{"type": "message", "message": m}) }
	var branchPoint string
	for i := 0; i < turns; i++ {
		user := []any{map[string]any{"type": "text", "text": fmt.Sprintf("Synthetic request %d", i)}}
		if i%7 == 3 {
			user = append(user, map[string]any{"type": "image", "mimeType": "image/jpeg", "data": syntheticPicture(picture/4+1, i)})
		}
		message(map[string]any{"role": "user", "content": user})
		if i == turns/2 {
			branchPoint = parent.(string)
		}
		for step := 0; step < 3; step++ {
			call := fmt.Sprintf("call-%d-%d", i, step)
			message(map[string]any{"role": "assistant", "stopReason": "toolUse", "model": "synthetic-model", "provider": "synthetic", "usage": map[string]any{"input": 100, "output": 20, "totalTokens": 120}, "content": []any{
				map[string]any{"type": "thinking", "thinking": "Synthetic reasoning."},
				map[string]any{"type": "toolCall", "id": call, "name": "browser", "arguments": map[string]any{"action": "screenshot"}},
			}})
			content := []any{map[string]any{"type": "text", "text": strings.Repeat("synthetic tool output\n", 20)}}
			if step == 1 {
				content = append(content, map[string]any{"type": "image", "mimeType": "image/png", "data": syntheticPicture(picture+i%3, i*10+step)})
			}
			message(map[string]any{"role": "toolResult", "toolCallId": call, "toolName": "browser", "isError": step == 2 && i%5 == 0, "content": content})
		}
		if i%9 == 4 {
			message(map[string]any{"role": "bashExecution", "command": "make", "output": strings.Repeat("o", 9000), "exitCode": 2})
			write(map[string]any{"type": "model_change", "provider": "synthetic", "modelId": "other"})
			write(map[string]any{"type": "custom_message", "customType": "synthetic", "display": true, "content": []any{map[string]any{"type": "text", "text": "pictured"}, map[string]any{"type": "image", "mimeType": "image/png", "data": syntheticPicture(500, i)}}})
		}
		message(map[string]any{"role": "assistant", "stopReason": "stop", "model": "synthetic-model", "content": []any{map[string]any{"type": "text", "text": fmt.Sprintf("Synthetic reply %d", i)}}})
	}
	// Odd records, then a branch from the middle that becomes the leaf.
	for _, line := range slimOddLines() {
		var row map[string]any
		if json.Unmarshal([]byte(line), &row) != nil || row["id"] == nil {
			continue
		}
		delete(row, "id")
		write(row)
	}
	if branchPoint != "" {
		parent = branchPoint
		message(map[string]any{"role": "user", "content": "Synthetic branch prompt"})
		message(map[string]any{"role": "assistant", "stopReason": "stop", "content": []any{map[string]any{"type": "text", "text": "Synthetic branch reply"}}})
	}
	text := b.String()
	if torn {
		text += `{"type":"message","id":"torn","parentId":"` + parent.(string) + `","message":{"role":"toolResult","content":[{"type":"image","data":"` + syntheticPicture(900, 1)[:400]
	}
	path := filepath.Join(dir, name+".jsonl")
	if err := os.WriteFile(path, []byte(text), 0600); err != nil {
		t.Fatal(err)
	}
	return path
}

func slimGoldenSession(s nativeSession) map[string]any {
	entries := []map[string]any{}
	for _, e := range s.entries {
		// The page bytes of each entry, by hash: the golden file stays small
		// and a difference still names the entry.
		wire, _ := json.Marshal(e)
		sum := sha256.Sum256(append(append(append(wire, 0), e.full...), 0))
		entries = append(entries, map[string]any{"key": e.Key, "kind": e.Kind, "bytes": len(wire), "sha256": hex.EncodeToString(sum[:12]), "raw": len(e.raw), "skill": e.skillLocation})
	}
	return map[string]any{"id": s.id, "state": s.state, "refusal": s.refusal, "revision": s.revision, "boundary": s.boundaryFound, "older": s.olderComplete, "cut": s.cutOff, "entries": entries}
}

// The history reads give the same entries, byte for byte, as before the
// slim scan: the golden file was written by the reader that decoded every
// record whole.
func TestHistoryReadsMatchTheWholeRecordGolden(t *testing.T) {
	dir := t.TempDir()
	got := map[string]any{}
	for _, torn := range []bool{false, true} {
		name := fmt.Sprintf("torn-%v", torn)
		path := writeSlimFixture(t, dir, name, 30, 2000, torn)
		got[name+"/page"] = slimGoldenSession(readNativePageSettled(path, -1, "", 400, 100))
		got[name+"/small"] = slimGoldenSession(readNativePageSettled(path, -1, "", 25, 0))
		got[name+"/before"] = slimGoldenSession(readNativePageSettled(path, -1, "e00040", 400, 20))
		got[name+"/content"] = slimGoldenSession(readNativeWindowSettled(path, -1, "", 1, "e00004"))
		got[name+"/tail"] = slimGoldenSession(readNativeTail(path, -1, 50))
		raw, _ := os.ReadFile(path)
		got[name+"/whole"] = slimGoldenSession(decodeNative(raw, path))
	}
	// A broken record in the window is refused as before.
	broken := writeSlimFixture(t, dir, "broken", 4, 500, false)
	raw, _ := os.ReadFile(broken)
	lines := strings.SplitAfter(string(raw), "\n")
	lines[len(lines)-4] = `{"type":"message","id":"bad",` + "\n"
	os.WriteFile(broken, []byte(strings.Join(lines, "")), 0600)
	got["broken/page"] = slimGoldenSession(readNativePageSettled(broken, -1, "", 400, 100))
	raw, _ = os.ReadFile(broken)
	got["broken/whole"] = slimGoldenSession(decodeNative(raw, broken))

	wire, err := json.MarshalIndent(got, "", " ")
	if err != nil {
		t.Fatal(err)
	}
	golden := filepath.Join("testdata", "history-slim-golden.json")
	if *writeSlimGolden {
		if err := os.WriteFile(golden, append(wire, '\n'), 0644); err != nil {
			t.Fatal(err)
		}
		return
	}
	want, err := os.ReadFile(golden)
	if err != nil {
		t.Fatal(err)
	}
	if !bytes.Equal(bytes.TrimSpace(want), bytes.TrimSpace(wire)) {
		var w, g map[string]any
		json.Unmarshal(want, &w)
		json.Unmarshal(wire, &g)
		for k := range w {
			if !reflect.DeepEqual(w[k], g[k]) {
				t.Errorf("%s differs from the golden reader", k)
			}
		}
		t.Fatal("history reads differ from testdata/history-slim-golden.json")
	}
}

// BenchmarkNativeWindowImageTail reads a 100-message page whose tail is
// mostly screenshots in tool results, as a conversation that drives a
// browser has. Divide ns/op by the file's MB (reported as the metric) for
// ms/MB.
func BenchmarkNativeWindowImageTail(b *testing.B) {
	benchmarkNativeWindow(b, 200<<10)
}

func benchmarkNativeWindow(b *testing.B, picture int) {
	path := writeSlimFixture(b, b.TempDir(), "bench", 110, picture, false)
	info, err := os.Stat(path)
	if err != nil {
		b.Fatal(err)
	}
	mb := float64(info.Size()) / (1 << 20)
	b.ReportMetric(mb, "file-MB")
	b.ResetTimer()
	for i := 0; i < b.N; i++ {
		s := readNativeWindowBounded(path, -1, "", 400, 100, "")
		if s.state != "readable" || len(s.entries) == 0 {
			b.Fatalf("%s %s", s.state, s.refusal)
		}
	}
	b.ReportMetric(b.Elapsed().Seconds()*1000/float64(b.N)/mb, "ms/MB")
}
