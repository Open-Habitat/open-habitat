// Package providerregistry holds the Pi routes supported by Habitat. The core
// runtime ships the same catalogue to the model-key transport extension.
package providerregistry

import (
	_ "embed"
	"encoding/json"
	"regexp"
	"slices"
)

//go:embed routes.json
var catalog []byte

// Route describes what the browser can offer. Host and Header are internal:
// they restrict where iron may substitute the person's real key.
type Route struct {
	Provider        string `json:"provider"`
	Service         string `json:"service"`
	Payment         string `json:"payment"`
	Region          string `json:"region"`
	Plan            string `json:"plan,omitempty"`
	KeyShape        string `json:"key_shape,omitempty"`
	USService       bool   `json:"us_service,omitempty"`
	InteractiveOnly bool   `json:"interactive_only,omitempty"`
	ExistingOnly    bool   `json:"existing_only,omitempty"`
	ExclusiveGroup  string `json:"exclusive_group,omitempty"`
	ExclusiveReason string `json:"exclusive_reason,omitempty"`
}

type binding struct {
	Route
	Host   string `json:"host"`
	Header string `json:"header"`
}

var shapes = map[string]*regexp.Regexp{
	"sk":        regexp.MustCompile(`^sk-[A-Za-z0-9_-]{20,200}$`),
	"google":    regexp.MustCompile(`^(AIza[A-Za-z0-9_-]{35}|AQ\.[A-Za-z0-9_-]{20,200})$`),
	"kimi-code": regexp.MustCompile(`^sk-kimi-[A-Za-z0-9_-]{10,220}$`),
	"glm":       regexp.MustCompile(`^[A-Za-z0-9_-]{8,160}\.[A-Za-z0-9_-]{4,80}$`),
	"minimax":   regexp.MustCompile(`^sk-cp-[A-Za-z0-9_-]{10,220}$`),
	"qwen":      regexp.MustCompile(`^sk-sp-[A-Za-z0-9_-]{10,220}$`),
	"xai":       regexp.MustCompile(`^xai-[A-Za-z0-9_-]{10,220}$`),
}

var bindings []binding
var byID = map[string]binding{}

func init() {
	if err := json.Unmarshal(catalog, &bindings); err != nil {
		panic(err)
	}
	for _, b := range bindings {
		if _, duplicate := byID[b.Provider]; duplicate || b.Provider == "" {
			panic("duplicate or empty provider registry id")
		}
		if b.Payment != "subscription" && (shapes[b.KeyShape] == nil || b.Host == "" || b.Header == "") {
			panic("missing provider key binding")
		}
		byID[b.Provider] = b
	}
}

func Routes() []Route {
	routes := make([]Route, 0, len(bindings))
	for _, b := range bindings {
		routes = append(routes, b.Route)
	}
	return routes
}

func Get(provider string) (Route, bool) {
	b, ok := byID[provider]
	return b.Route, ok
}

func IDs() []string {
	ids := make([]string, 0, len(bindings))
	for _, b := range bindings {
		ids = append(ids, b.Provider)
	}
	return ids
}

func KeyIDs() []string {
	var ids []string
	for _, b := range bindings {
		if b.KeyShape != "" {
			ids = append(ids, b.Provider)
		}
	}
	return ids
}

func KeyBinding(provider string) (host, header string, ok bool) {
	b := byID[provider]
	return b.Host, b.Header, b.KeyShape != ""
}

func ValidKey(provider, key string) bool {
	p := shapes[byID[provider].KeyShape]
	return p != nil && p.MatchString(key)
}

// KeyRulesJSON passes the trusted provider allowlist and shapes to the native
// helper. These patterns use the same anchored literal alphabet in Go and JS.
func KeyRulesJSON() string {
	type keyRule struct {
		Provider        string `json:"provider"`
		Pattern         string `json:"pattern"`
		ExclusiveGroup  string `json:"exclusive_group,omitempty"`
		InteractiveOnly bool   `json:"interactive_only,omitempty"`
	}
	var rules []keyRule
	for _, id := range KeyIDs() {
		b := byID[id]
		rules = append(rules, keyRule{id, shapes[b.KeyShape].String(), b.ExclusiveGroup, b.InteractiveOnly})
	}
	data, _ := json.Marshal(rules)
	return string(data)
}

// ExclusivePeer reports the other plan that uses the same upstream key slot.
func ExclusivePeer(provider string) []string {
	group := byID[provider].ExclusiveGroup
	if group == "" {
		return nil
	}
	ids := KeyIDs()
	return slices.DeleteFunc(ids, func(id string) bool { return id == provider || byID[id].ExclusiveGroup != group })
}
