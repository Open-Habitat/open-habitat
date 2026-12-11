//go:build linux

package cli

import (
	"errors"
	"strings"
	"testing"
	"time"
)

func TestNormalizeBrowserLabel(t *testing.T) {
	for _, tc := range []struct{ input, want string }{
		{"\u00a0\tJatka\u00a0\u202f\u2003tilausta\r\n", "Jatka tilausta"},
		{"A\u0085B\u3000C\u2028D", "A B C D"},
		{" \t\u00a0", ""},
		{"É vs e\u0301, A\u200bB!", "É vs e\u0301, A\u200bB!"},
	} {
		if got := normalizeBrowserLabel(tc.input); got != tc.want {
			t.Errorf("normalizeBrowserLabel(%q) = %q; want %q", tc.input, got, tc.want)
		}
	}
}

func testBrowserTextClicks(t *testing.T, st browserConnectionInfo, tab string, run func(browserAction) map[string]any) {
	t.Helper()
	assertClicked := func(text, within, id string) {
		t.Helper()
		result := run(browserAction{verb: "click", tab: tab, text: text, within: within})
		if result["text"] != text || result["point"] == nil {
			t.Fatalf("missing text click metadata: %v", result)
		}
		if got := run(browserAction{verb: "eval", tab: tab, value: "window.lastClicked"}); got["value"] != id {
			t.Fatalf("click %q: want %s, got %v", text, id, got)
		}
	}
	assertRefused := func(text, within string, fragments ...string) {
		t.Helper()
		run(browserAction{verb: "eval", tab: tab, value: "window.lastClicked=''"})
		_, err := executeBrowserAction(browserAction{verb: "click", tab: tab, text: text, within: within, timeout: 10 * time.Second}, st)
		var cli *cliError
		if !errors.As(err, &cli) || cli.code != "browser_action_refused" || cli.exit != 1 {
			t.Fatalf("click %q: expected definite exit-1 refusal, got %v", text, err)
		}
		for _, fragment := range fragments {
			if !strings.Contains(cli.message, fragment) {
				t.Fatalf("click %q: missing %q in %s", text, fragment, cli.message)
			}
		}
		if got := run(browserAction{verb: "eval", tab: tab, value: "window.lastClicked"}); got["value"] != "" {
			t.Fatalf("refusal clicked %v", got)
		}
	}
	for _, tc := range []struct{ text, id string }{
		{"Save", "save"}, {"Accessible", "aria"}, {"Visible alternative", "aria"},
		{"Referenced name", "labelled"}, {"Image name", "image"}, {"Submit name", "submit"},
		{"Link label", "link"}, {"Role button", "rolebutton"}, {"Role link", "rolelink"},
		{"Jatka tilausta", "nbsp"}, {"\tContinue\u3000  booking\u00a0", "axspace"},
		{"Below fold", "below"},
		// An SPA-style nav: anchors without href, and a hidden mobile copy.
		{"Results", "spa"}, {"Pointer item", "pointer"}, {"Tab stop", "tabstop"}, {"Handler item", "handler"},
	} {
		assertClicked(tc.text, "", tc.id)
	}
	assertRefused("save", "", "matched 0", "save", "button")
	assertRefused("Missing", "", "matched 0", "candidates")
	assertRefused("Duplicate label", "", "matched 2", "#duplicate1", "#duplicate2", "button")
	assertRefused("Covered", "", "covered")
	assertRefused("Mobile only", "", "matched 0", "2 more matching control(s) are hidden")
	assertRefused("Twin", "", "matched 2", "#twin1", "#twin2")
	// A selector that hits a visible control and its hidden copy picks the
	// visible one; with no visible one, or several, it refuses and says so.
	run(browserAction{verb: "click", tab: tab, selector: ".nav-link"})
	if got := run(browserAction{verb: "eval", tab: tab, value: "window.lastClicked"}); got["value"] != "spa" {
		t.Fatalf("selector click with a hidden copy: got %v", got)
	}
	for sel, want := range map[string]string{".hidden-only": "0 visible, 2 hidden", ".nav-twin": "selector matches: 2"} {
		_, err := executeBrowserAction(browserAction{verb: "click", tab: tab, selector: sel, timeout: 10 * time.Second}, st)
		var cli *cliError
		if !errors.As(err, &cli) || cli.code != "browser_action_refused" || !strings.Contains(cli.message, want) {
			t.Fatalf("selector %s: expected refusal naming %q, got %v", sel, want, err)
		}
	}
	assertRefused("Save", "dialog", "matched 0")
	// Search never crosses the frame boundary.
	assertRefused("Frame only", "", "matched 0")

	run(browserAction{verb: "eval", tab: tab, value: "document.querySelector('#roleDialog').hidden=false;document.querySelector('#lowDialog').hidden=false"})
	assertClicked("Confirm", "dialog", "high")
	run(browserAction{verb: "eval", tab: tab, value: "document.querySelector('#roleDialog').hidden=true;document.querySelector('#lowDialog').hidden=true;document.querySelector('#modal2').showModal();document.querySelector('#modal1').showModal()"})
	// The top-layer opening order is opposite to DOM order.
	assertClicked("Confirm", "dialog", "modal1button")
	run(browserAction{verb: "eval", tab: tab, value: "document.querySelector('#modal1').close()"})
	assertClicked("Confirm", "dialog", "modal2button")
	run(browserAction{verb: "eval", tab: tab, value: "document.querySelector('#modal2').close()"})
}

const textClickFixture = `<!doctype html><title>Text click fixture</title>
<style>
[role=dialog]{position:fixed;left:100px;top:100px;background:white;padding:40px}
#roleDialog{z-index:20}#lowDialog{z-index:10}
</style>
<button id=save>  Save  </button>
<button hidden>Save</button><button style="visibility:hidden">Save</button><button style="opacity:0">Save</button>
<button disabled>Save</button><fieldset disabled><button>Save</button></fieldset>
<div aria-disabled=true><button>Save</button></div><div inert><button>Save</button></div>
<button id=aria aria-label=Accessible>Visible alternative</button>
<span id=name hidden>Referenced name</span><button id=labelled aria-labelledby=name>Icon</button>
<button id=image><img alt="Image name"></button><input id=submit type=submit value="Submit name">
<a id=link href=#>Link label</a><div id=rolebutton role=button>Role button</div><div id=rolelink role=link>Role link</div>
<button id=nbsp aria-label="Another label">Jatka&nbsp;tilausta</button>
<button id=axspace aria-label="Continue&#8239;booking">Next</button>
<button id=duplicate1>Duplicate label</button><button id=duplicate2>Duplicate&nbsp;label</button>
<div style="position:relative;width:100px;height:40px"><button id=covered>Covered</button><div style="position:absolute;inset:0;background:white"></div></div>
<iframe srcdoc="<button>Frame only</button>"></iframe>
<button id=outside>Confirm</button>
<nav><a id=spa class=nav-link>Results</a><a id=mobile class=nav-link style="display:none">Results</a><a class=hidden-only style="display:none">X</a><a class=hidden-only hidden>Y</a>
<a id=mobile1 style="display:none">Mobile only</a><a id=mobile2 hidden>Mobile only</a>
<a id=twin1 class=nav-twin>Twin</a><a id=twin2 class=nav-twin>Twin</a></nav>
<ul><li id=pointer style="cursor:pointer">Pointer item</li></ul><span id=tabstop tabindex=0>Tab stop</span><div id=handler onclick="">Handler item</div>
<div id=roleDialog role=dialog hidden><button id=high>Confirm</button></div>
<div id=lowDialog role=dialog hidden><button id=low>Confirm</button></div>
<dialog id=modal1><button id=modal1button>Confirm</button></dialog>
<dialog id=modal2><button id=modal2button>Confirm</button></dialog>
<div style="height:1200px"></div><button id=below>Below fold</button>
<script>
window.lastClicked='';
document.addEventListener('click',event=>{const e=event.target.closest('button,a,input,[role=button],[role=link],li,[tabindex],[onclick]');if(e){window.lastClicked=e.id;event.preventDefault();}});
</script>`

const dialogNavFixture = `<!doctype html><title>Dialog then nav</title>
<dialog id=d><p>Sure?</p><button id=ok onclick="document.querySelector('#d').close()">OK</button></dialog>
<nav><a href="/dialog-nav-target">Next page</a></nav>
<script>
document.querySelector('#d').showModal();
</script>`

// A modal confirmation closed by OK, then a link that navigates: each click
// must come back definite, never browser_action_uncertain.
func testBrowserClickAfterDialog(t *testing.T, st browserConnectionInfo, tab, base string, run func(browserAction) map[string]any) {
	t.Helper()
	for _, byText := range []bool{true, false} {
		run(browserAction{verb: "goto", tab: tab, value: base + "/dialog-nav"})
		run(browserAction{verb: "click", tab: tab, text: "OK", within: "dialog"})
		next := browserAction{verb: "click", tab: tab, selector: "nav a"}
		if byText {
			next = browserAction{verb: "click", tab: tab, text: "Next page"}
		}
		got := run(next)
		if got["url"] != base+"/dialog-nav-target" {
			t.Fatalf("click after dialog (text=%v) did not report the navigation: %v", byText, got)
		}
	}
}
