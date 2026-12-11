//go:build linux

package cli

import (
	"encoding/json"
	"fmt"
	"strconv"
	"strings"
)

func normalizeBrowserLabel(s string) string {
	return strings.Join(strings.Fields(s), " ")
}

// Keep remote element handles for this command only: no page attributes, global
// variables or selector re-resolution between matching and the pointer check.
// Chromium computes accessible names, including labelledby and native labels.
func (c *browserCDP) textClickPoint(a browserAction) (point json.RawMessage, err error) {
	const group = "habitat-text-click"
	defer func() {
		if released := c.release(group); err == nil && released != nil {
			point, err = nil, released
		}
	}()
	within, _ := json.Marshal(a.within)
	var collected struct {
		Result    struct{ ObjectID string }
		Exception json.RawMessage `json:"exceptionDetails"`
	}
	if err := c.call("Runtime.evaluate", c.inContext(map[string]any{
		"expression":  `(()=>{` + textClickHelpers + `const root=scope(` + string(within) + `);return root ? controls(root).filter(eligible) : [];})()`,
		"objectGroup": group,
	}), &collected); err != nil {
		return nil, err
	}
	if len(collected.Exception) != 0 || collected.Result.ObjectID == "" {
		return nil, fmt.Errorf("cannot inspect text-click candidates; inspect the page before retrying")
	}
	var properties struct {
		Result []struct {
			Name  string
			Value struct{ ObjectID string }
		}
	}
	if err := c.call("Runtime.getProperties", map[string]any{"objectId": collected.Result.ObjectID, "ownProperties": true}, &properties); err != nil {
		return nil, err
	}
	type candidate struct {
		Text     string `json:"text"`
		Name     string `json:"name"`
		Role     string `json:"role"`
		Locator  string `json:"locator"`
		objectID string
	}
	candidates := []candidate{}
	var matches []candidate
	label := normalizeBrowserLabel(a.text)
	for _, property := range properties.Result {
		if _, err := strconv.Atoi(property.Name); err != nil || property.Value.ObjectID == "" {
			continue
		}
		if len(candidates) >= 500 {
			return nil, browserActionRefused("more than 500 visible controls; narrow with --within dialog or use --selector; nothing was clicked")
		}
		id := property.Value.ObjectID
		var ax struct {
			Nodes []struct {
				Name, Role struct{ Value string }
			}
		}
		if err := c.call("Accessibility.getPartialAXTree", map[string]any{"objectId": id, "fetchRelatives": false}, &ax); err != nil {
			return nil, err
		}
		v, err := c.elementValue(id, `function(){const e=this;let locator=e.localName;if(e.id){locator+='#'+CSS.escape(e.id)}else{let p=e;const parts=[];while(p && p!==document.documentElement && parts.length<4){parts.unshift(p.localName+':nth-child('+(Array.from(p.parentNode.children).indexOf(p)+1)+')');p=p.parentElement;}locator=parts.join(' > ');}return {Text:(e.innerText || '').trim(),Locator:locator.slice(0,200),Role:e.matches('a')?'link':'button'};}`)
		if err != nil {
			return nil, err
		}
		var row candidate
		if err := json.Unmarshal(v, &row); err != nil {
			return nil, err
		}
		row.objectID = id
		if len(ax.Nodes) != 0 {
			row.Name = ax.Nodes[0].Name.Value
			if ax.Nodes[0].Role.Value != "" {
				row.Role = ax.Nodes[0].Role.Value
			}
		}
		candidates = append(candidates, row)
		if normalizeBrowserLabel(row.Name) == label || normalizeBrowserLabel(row.Text) == label {
			matches = append(matches, row)
		}
	}
	if len(matches) != 1 {
		rows := candidates
		if len(matches) > 0 {
			rows = matches
		}
		// Diagnostics are bounded, but matching always considers every candidate.
		total := len(rows)
		if len(rows) > 20 {
			rows = rows[:20]
		}
		for i := range rows {
			rows[i].Text = truncateBrowserLabel(rows[i].Text)
			rows[i].Name = truncateBrowserLabel(rows[i].Name)
		}
		b, _ := json.Marshal(rows)
		hiddenNote := ""
		if n := c.hiddenTextMatches(a, label); n > 0 {
			hiddenNote = fmt.Sprintf(" (%d more matching control(s) are hidden, disabled or inert and are never clicked)", n)
		}
		return nil, browserActionRefused(fmt.Sprintf("--text %q matched %d visible enabled controls%s; nothing was clicked; candidates (text, accessible name, role, locator; first 20 of %d): %s; use --within dialog or --selector to disambiguate", a.text, len(matches), hiddenNote, total, b))
	}
	return c.elementValue(matches[0].objectID, `async function(){const e=this;`+clickScrolled+`return (()=>{`+textClickHelpers+`const root=scope(`+string(within)+`);if(!e.isConnected || !root || !inScope(root,e) || !eligible(e))return {refused:'text_target_changed'};`+clickPointExpression+`;}`)
}

// hiddenTextMatches counts controls that carry the label but are not
// clickable, so a refusal can say the text exists on the page. Best effort:
// the refusal stands without it.
func (c *browserCDP) hiddenTextMatches(a browserAction, label string) int {
	within, _ := json.Marshal(a.within)
	want, _ := json.Marshal(label)
	v, err := c.evaluate(`(()=>{` + textClickHelpers + `const n=s=>(s||'').split(/\s+/).filter(Boolean).join(' ');const root=scope(` + string(within) + `);if(!root)return 0;return controls(root).filter(e=>!eligible(e) && (n(e.innerText||e.textContent)===` + string(want) + ` || n(e.getAttribute('aria-label'))===` + string(want) + `)).length})()`)
	if err != nil {
		return 0
	}
	var n int
	if json.Unmarshal(v, &n) != nil {
		return 0
	}
	return n
}

func truncateBrowserLabel(s string) string {
	r := []rune(s)
	if len(r) > 200 {
		return string(r[:200]) + "…"
	}
	return s
}

func (c *browserCDP) elementValue(objectID, function string) (json.RawMessage, error) {
	var out struct {
		Result    struct{ Value json.RawMessage }
		Exception json.RawMessage `json:"exceptionDetails"`
	}
	if err := c.call("Runtime.callFunctionOn", map[string]any{"objectId": objectID, "functionDeclaration": function, "returnByValue": true, "awaitPromise": true}, &out); err != nil {
		return nil, err
	}
	if len(out.Exception) != 0 || len(out.Result.Value) == 0 {
		return nil, fmt.Errorf("text-click target changed or could not be inspected; inspect the page before retrying")
	}
	return out.Result.Value, nil
}

const textClickHelpers = `
const visible=e=>e.checkVisibility({visibilityProperty:true,opacityProperty:true}) && Array.from(e.getClientRects()).some(r=>r.width>=1 && r.height>=1);
const openMatches=(root, selector)=>{
  const roots=[root], matches=[];
  if(root.shadowRoot)roots.push(root.shadowRoot);
  for(const scope of roots){
    for(const e of scope.querySelectorAll(selector))matches.push(e);
    for(const e of scope.querySelectorAll('*'))if(e.shadowRoot)roots.push(e.shadowRoot);
  }
  return matches;
};
const openParent=e=>e.parentNode instanceof ShadowRoot ? (e.parentNode.mode==='open' ? e.parentNode.host : null) : e.parentNode;
const inScope=(root,e)=>{for(;e;e=openParent(e))if(e===root)return true;return false;};
const blocked=e=>{
  for(;e instanceof Element;e=e.assignedSlot || openParent(e))if(e.matches('[inert],[aria-disabled="true"]'))return true;
  return false;
};
// controls lists what acts as a control: native buttons, links with or without
// href, ARIA control roles, focusable or click-handler elements, and the
// outermost element of a cursor:pointer region (the page's own signal for
// "clickable" when it routes clicks in script). When a wrapper and a descendant
// carry the same text, only the descendant is kept: both would click the same
// spot and would otherwise make one control look ambiguous.
const controls=root=>{
  const sel='button,a,summary,input[type=button],input[type=submit],input[type=reset],input[type=image],[role~=button],[role~=link],[role~=tab],[role~=menuitem],[onclick],[tabindex]:not([tabindex^="-"])';
  const set=new Set(openMatches(root,sel));
  for(const e of openMatches(root,'*')){
    if(set.has(e) || e.localName==='html' || e.localName==='body')continue;
    const p=openParent(e);
    if(getComputedStyle(e).cursor==='pointer' && !(p instanceof Element && getComputedStyle(p).cursor==='pointer'))set.add(e);
  }
  const all=Array.from(set), text=e=>(e.innerText||e.textContent||'').split(/\s+/).filter(Boolean).join(' ');
  return all.filter(e=>!all.some(o=>o!==e && e.contains(o) && text(o)===text(e)));
};
const eligible=e=>visible(e) && !e.matches(':disabled') && !blocked(e);
const scope=within=>{
  if(!within)return document;
  const dialogs=openMatches(document,'[role=dialog],dialog[open]').filter(e=>visible(e) && !blocked(e) && (!e.matches('dialog') || e.open));
  // Paint-order hit testing handles top-layer modals and overlapping stacking
  // contexts. For disjoint dialogs use z-index, then document order.
  return dialogs.reduce((top,e)=>{
    if(!top)return e;
    if(inScope(top,e))return e;
    if(inScope(e,top))return top;
    const a=top.getBoundingClientRect(),b=e.getBoundingClientRect();
    const l=Math.max(a.left,b.left,0),r=Math.min(a.right,b.right,innerWidth),t=Math.max(a.top,b.top,0),d=Math.min(a.bottom,b.bottom,innerHeight);
    if(l<r && t<d){
      const x=(l+r)/2,y=(t+d)/2;
      for(let hit of document.elementsFromPoint(x,y)){
        while(hit?.shadowRoot){const deeper=hit.shadowRoot.elementFromPoint(x,y);if(!deeper || deeper===hit)break;hit=deeper;}
        if(inScope(e,hit))return e;
        if(inScope(top,hit))return top;
      }
    }
    if(top.matches(':modal')!==e.matches(':modal'))return e.matches(':modal')?e:top;
    return (parseInt(getComputedStyle(top).zIndex)||0)>(parseInt(getComputedStyle(e).zIndex)||0)?top:e;
  },null);
};
`
