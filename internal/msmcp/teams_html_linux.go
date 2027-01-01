//go:build linux

package msmcp

import (
	"encoding/json"
	"errors"
	"fmt"
	"regexp"
	"strconv"
	"strings"
	"unicode"

	"golang.org/x/net/html"
	"golang.org/x/net/html/atom"
)

var (
	teamsShorthand    = regexp.MustCompile(`(?i)<at\s+user-id="([^"]*)">([^<]*)</at>`)
	teamsHasShorthand = regexp.MustCompile(`(?i)<at\b[^>]*\buser-id\b`)
	teamsMentionID    = regexp.MustCompile(`(?i)<at\s+id="(\d+)"`)
	teamsUserID       = regexp.MustCompile(`(?i)^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$`)
)

func prepareTeamsHTML(source, signature string, message map[string]json.RawMessage) (string, error) {
	// Close the draft's HTML fragment before placing the signature outside it.
	// In particular an unclosed quotation must not enclose the added text.
	nodes, err := html.ParseFragment(strings.NewReader(source), &html.Node{Type: html.ElementNode, Data: "div", DataAtom: atom.Div})
	if err != nil {
		return "", errors.New("Habitat could not read the Teams HTML message")
	}
	var visible, content strings.Builder
	var walk func(*html.Node)
	boundary := func() { visible.WriteByte('\n') }
	walk = func(n *html.Node) {
		if n.Type == html.TextNode {
			visible.WriteString(n.Data)
			return
		}
		if n.Type != html.ElementNode {
			return
		}
		for _, a := range n.Attr {
			if a.Key == "style" || a.Key == "class" || a.Key == "hidden" {
				visible.WriteString("\n\x00\n")
				return
			}
		}
		switch n.DataAtom {
		case atom.Blockquote, atom.Q, atom.Pre, atom.Code, atom.Script, atom.Style, atom.Template:
			// Quoted words are not the signature, even at the end.
			visible.WriteString("\n\x00\n")
			return
		case atom.Br:
			boundary()
			return
		}
		block := n.DataAtom == atom.P || n.DataAtom == atom.Div || n.DataAtom == atom.Li
		if block {
			boundary()
		}
		for child := n.FirstChild; child != nil; child = child.NextSibling {
			walk(child)
		}
		if block {
			boundary()
		}
	}
	for _, n := range nodes {
		walk(n)
		if err := html.Render(&content, n); err != nil {
			return "", errors.New("Habitat could not prepare the Teams HTML message")
		}
	}
	if signature != "" && !endsWithSignature(visible.String(), signature) && !endsWithSignature(strings.TrimRightFunc(visible.String(), unicode.IsSpace), signature) {
		content.WriteString("<br/><br/>")
		content.WriteString(strings.ReplaceAll(html.EscapeString(signature), "\n", "<br/>"))
	}
	return expandTeamsMentions(content.String(), message)
}

// Expand the pinned relay's Teams shorthand before the preview, so there is
// nothing left for that relay to rewrite after approval. Explicit Graph
// mentions and their IDs are kept; this is only the user-id shorthand.
func expandTeamsMentions(content string, message map[string]json.RawMessage) (string, error) {
	if !teamsHasShorthand.MatchString(content) {
		return content, nil
	}
	var mentions []json.RawMessage
	if raw, ok := message["mentions"]; ok && json.Unmarshal(raw, &mentions) != nil {
		return "", errors.New("Use a Teams mentions array")
	}
	next := 0
	for _, raw := range mentions {
		var m struct {
			ID int `json:"id"`
		}
		if json.Unmarshal(raw, &m) != nil || m.ID > 1<<30 {
			return "", errors.New("Use numeric Teams mention IDs")
		}
		next = max(next, m.ID+1)
	}
	for _, m := range teamsMentionID.FindAllStringSubmatch(content, -1) {
		id, err := strconv.Atoi(m[1])
		if err != nil || id > 1<<30 {
			return "", errors.New("Use numeric Teams mention IDs")
		}
		next = max(next, id+1)
	}
	out := teamsShorthand.ReplaceAllStringFunc(content, func(tag string) string {
		m := teamsShorthand.FindStringSubmatch(tag)
		if !teamsUserID.MatchString(m[1]) {
			return tag
		}
		mention, _ := json.Marshal(map[string]any{"id": next, "mentionText": m[2], "mentioned": map[string]any{"user": map[string]string{
			"id": m[1], "displayName": m[2], "userIdentityType": "aadUser",
		}}})
		mentions = append(mentions, mention)
		tag = fmt.Sprintf(`<at id="%d">%s</at>`, next, m[2])
		next++
		return tag
	})
	if teamsHasShorthand.MatchString(out) {
		return "", errors.New("Use Teams mention shorthand with an Entra object ID and a plain display name")
	}
	message["mentions"], _ = json.Marshal(mentions)
	return out, nil
}
