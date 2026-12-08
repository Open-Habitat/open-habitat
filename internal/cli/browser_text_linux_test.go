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
	} {
		assertClicked(tc.text, "", tc.id)
	}
	assertRefused("save", "", "matched 0", "save", "button")
	assertRefused("Missing", "", "matched 0", "candidates")
	assertRefused("Duplicate label", "", "matched 2", "#duplicate1", "#duplicate2", "button")
	assertRefused("Covered", "", "covered")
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
<div id=roleDialog role=dialog hidden><button id=high>Confirm</button></div>
<div id=lowDialog role=dialog hidden><button id=low>Confirm</button></div>
<dialog id=modal1><button id=modal1button>Confirm</button></dialog>
<dialog id=modal2><button id=modal2button>Confirm</button></dialog>
<div style="height:1200px"></div><button id=below>Below fold</button>
<script>
window.lastClicked='';
document.addEventListener('click',event=>{const e=event.target.closest('button,a,input,[role=button],[role=link]');if(e){window.lastClicked=e.id;event.preventDefault();}});
</script>`
