//go:build linux

package daemon

import (
	"bytes"
	"encoding/json"
	"reflect"
	"strings"
	"testing"
)

func projectLine(line []byte, slim bool) (map[string]any, error) {
	var e nativeEntry
	if err := json.Unmarshal(line, &e); err != nil {
		return nil, err
	}
	var header struct {
		ID       string          `json:"id"`
		Type     string          `json:"type"`
		ParentID json.RawMessage `json:"parentId"`
	}
	_ = json.Unmarshal(line, &header)
	e.Raw, e.slim = line, slim
	out := nativeBlocks(e)
	return map[string]any{"entry": out, "full": out.full, "skill": out.skillLocation, "turn": out.turnMark, "approval": out.approvalMark, "header": header}, nil
}

// The slim record projects to exactly what the original record does, and
// is valid JSON exactly when the original is.
func checkSlimEquivalent(t *testing.T, line []byte) {
	t.Helper()
	record, slim := slimNativeLine(line)
	if !slim && !bytes.Equal(record, line) {
		t.Fatalf("a record not slimmed was changed: %q", line)
	}
	if json.Valid(record) != json.Valid(line) {
		t.Fatalf("validity changed: %q -> %q", line, record)
	}
	want, wantErr := projectLine(line, false)
	got, gotErr := projectLine(record, slim)
	if (wantErr == nil) != (gotErr == nil) {
		t.Fatalf("decode outcome changed for %q: %v / %v", line, wantErr, gotErr)
	}
	if !reflect.DeepEqual(want, got) {
		w, _ := json.Marshal(want)
		g, _ := json.Marshal(got)
		t.Fatalf("projection changed for %.200q:\n%s\n%s", line, w, g)
	}
}

func TestSlimNativeLineKeepsTheProjection(t *testing.T) {
	for _, line := range slimOddLines() {
		checkSlimEquivalent(t, []byte(line))
	}
	pic := syntheticPicture(3001, 7)
	for _, c := range []struct {
		name string
		slim bool
		cut  bool
	}{{"odd-pad1", true, true}, {"odd-notb64", true, true}, {"odd-upper", false, false}, {"odd-esctype", false, false}, {"odd-esckey", false, false}, {"odd-null", false, false}, {"odd-textdata", true, false}, {"odd-args", true, true}, {"odd-toptype", true, true}, {"odd-ctl", false, false}, {"odd-torn", false, false}} {
		for _, line := range slimOddLines() {
			if !strings.Contains(line, `"id":"`+c.name+`"`) {
				continue
			}
			record, slim := slimNativeLine([]byte(line))
			if slim != c.slim || (len(record) < len(line)) != c.cut {
				t.Errorf("%s: slim %v, %d -> %d bytes", c.name, slim, len(line), len(record))
			}
			if c.cut && bytes.Contains(record, []byte(pic[:64])) {
				t.Errorf("%s: picture data survived", c.name)
			}
		}
	}
}

func FuzzSlimNativeLine(f *testing.F) {
	for _, line := range slimOddLines() {
		f.Add([]byte(line))
	}
	f.Fuzz(func(t *testing.T, line []byte) {
		checkSlimEquivalent(t, line)
	})
}
