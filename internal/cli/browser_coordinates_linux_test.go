//go:build linux

package cli

import (
	"errors"
	"reflect"
	"strings"
	"testing"
)

func TestBrowserCoordinateArguments(t *testing.T) {
	tab := strings.Repeat("A", 32)
	for _, flags := range [][]string{
		{"--x", "0"}, {"--y", "0"}, {"--x", "0", "--y"},
		{"--x", "NaN", "--y", "0"}, {"--x", "0", "--y", "+Inf"},
		{"--x", "-1", "--y", "0"}, {"--x", "1e999", "--y", "0"},
		{"--x", "0x1p0", "--y", "0"}, {"--x", "1_0", "--y", "0"},
		{"--x", "0", "--y", ""}, {"--x", " 0", "--y", "0"},
		{"--x", "0", "--y", "0", "--x", "1"},
		{"--x", "0", "--y", "0", "button"},
		{"--x", "0", "--y", "0", "--selector", ""},
		{"--x", "0", "--y", "0", "--text", "Save"},
		{"--x", "0", "--y", "0", "--within", "dialog"},
	} {
		if _, err := parseBrowserAction(append([]string{"click", "--tab", tab}, flags...)); err == nil {
			t.Errorf("accepted %q", flags)
		}
	}
	if _, err := parseBrowserAction([]string{"text", "--tab", tab, "--x", "10", "--y", "20"}); err == nil {
		t.Error("accepted coordinates on text")
	}
	a, err := parseBrowserAction([]string{"click", "--tab", tab, "--x", "0", "--y", "12.5", "--frame", "0"})
	if err != nil || a.point == nil || *a.point != (browserClickPoint{0, 12.5}) || a.frame != "0" {
		t.Fatalf("valid coordinate click: %+v, %v", a, err)
	}
}

func testBrowserCoordinateClicks(t *testing.T, st browserConnectionInfo, tab string, run func(browserAction) map[string]any) {
	t.Helper()
	assertClicked := func(frame, x, y string, wantX, wantY float64) {
		t.Helper()
		args := []string{"click", "--tab", tab, "--x", x, "--y", y}
		if frame != "" {
			args = append(args, "--frame", frame)
		}
		a, err := parseBrowserAction(args)
		if err != nil {
			t.Fatal(err)
		}
		result := run(a)
		if got := result["point"]; !reflect.DeepEqual(got, map[string]any{"x": wantX, "y": wantY}) {
			t.Fatalf("click point is not in tab CSS pixels: %v", result)
		}
	}
	assertEvents := func(frame, want string) {
		t.Helper()
		if got := run(browserAction{verb: "eval", tab: tab, frame: frame, value: "canvasEvents.join('|')"})["value"]; got != want {
			t.Fatalf("frame %q canvas events = %v; want %s", frame, got, want)
		}
	}
	const events = "mousemove:42,50:true|mousedown:42,50:true|mouseup:42,50:true|click:42,50:true"
	assertClicked("", "42", "50", 42, 50)
	assertClicked("canvas-frame", "42", "50", 347, 255)
	assertRefused := func(frame, x, y, message string) {
		t.Helper()
		args := []string{"click", "--tab", tab, "--x", x, "--y", y}
		if frame != "" {
			args = append(args, "--frame", frame)
		}
		a, err := parseBrowserAction(args)
		if err != nil {
			t.Fatal(err)
		}
		_, err = executeBrowserAction(a, st)
		var cli *cliError
		if !errors.As(err, &cli) || cli.code != "browser_action_refused" || cli.exit != 1 || !strings.Contains(cli.message, message) {
			t.Fatalf("frame %q point (%s, %s): expected definite refusal with %q; got %v", frame, x, y, message, err)
		}
	}
	// The exact edges are outside the viewport. The top-level page is in
	// quirks mode with a tall document: its root height is not a viewport bound.
	height := run(browserAction{verb: "eval", tab: tab, value: "String(document.body.clientHeight)"})["value"].(string)
	assertRefused("", "42", height, "outside the viewport")
	assertRefused("canvas-frame", "200", "50", "outside the viewport (200 × 120 CSS pixels)")

	run(browserAction{verb: "eval", tab: tab, value: `const f=document.querySelector('iframe');f.style.position='absolute';f.style.top='2400px'`})
	assertRefused("canvas-frame", "42", "50", "outside the visible part of the iframe")
	if got := run(browserAction{verb: "eval", tab: tab, value: "scrollY"})["value"]; got != float64(0) {
		t.Fatalf("coordinate click scrolled the tab: %v", got)
	}
	assertEvents("", events)
	assertEvents("canvas-frame", events)
}

const canvasClickFixture = `<title>Canvas click fixture</title>
<canvas width="360" height="160" style="position:fixed;left:20px;top:30px"></canvas>
<script>
window.canvasEvents=[];
const canvas=document.querySelector('canvas');
for(const type of ['mousemove','mousedown','mouseup','click']){
  canvas.addEventListener(type,e=>canvasEvents.push(type+':'+e.clientX+','+e.clientY+':'+e.isTrusted));
}
</script>`
