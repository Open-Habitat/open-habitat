package siterules

import (
	"bytes"
	"encoding/json"
	"slices"

	"github.com/open-habitat/open-habitat/runtime/core/providerregistry"
)

// CapabilityOff is the code every refusal by a site rule carries.
const CapabilityOff = "capability_off"

// The reasons a route is paused. A reason names the rule, never a person or
// a credential.
const (
	RouteOff     = "provider"    // ai.providers does not list the route
	OwnKeyOff    = "own_key"     // the route is allowed, a personal API key is not
	RulesUnknown = "unavailable" // the applied rules cannot be read
)

// RouteChoice is a registry route as the rule editor offers it: an API key and
// a subscription of the same service are separate routes.
type RouteChoice struct {
	ID      string `json:"id"`
	Payment string `json:"payment"`
}

func aiRouteChoices() []RouteChoice {
	out := []RouteChoice{}
	for _, r := range providerregistry.Routes() {
		out = append(out, RouteChoice{r.Provider, r.Payment})
	}
	return out
}

// parseAIProviders accepts "all" or distinct registry route IDs, in any order,
// and stores them in the registry's. An empty list is a value: no route at all.
// "all" also covers routes a later release adds; a list never does.
func parseAIProviders(b json.RawMessage) (json.RawMessage, error) {
	b = bytes.TrimSpace(b)
	if string(b) == `"all"` {
		return json.RawMessage(`"all"`), nil
	}
	var given []*string
	if len(b) == 0 || b[0] != '[' || json.Unmarshal(b, &given) != nil {
		return nil, ErrInvalid
	}
	named := map[string]bool{}
	for _, id := range given {
		if id == nil || named[*id] {
			return nil, ErrInvalid
		}
		if _, ok := providerregistry.Get(*id); !ok {
			return nil, ErrInvalid
		}
		named[*id] = true
	}
	ids := slices.DeleteFunc(providerregistry.IDs(), func(id string) bool { return !named[id] })
	return json.Marshal(ids)
}

func narrowerAIProviders(before, after json.RawMessage) bool {
	if string(after) == `"all"` {
		return false
	}
	var old, next []string
	if string(before) == `"all"` {
		return true
	}
	if json.Unmarshal(before, &old) != nil || json.Unmarshal(after, &next) != nil {
		return true
	}
	return slices.ContainsFunc(old, func(id string) bool { return !slices.Contains(next, id) })
}

// AI is the applied limit on AI routes and personal API keys. The zero value
// allows nothing; use Unlimited for a site without rules.
type AI struct {
	all     bool
	routes  []string
	ownKeys bool
	unknown bool
}

func Unlimited() AI { return AI{all: true, ownKeys: true} }

// AILimits reads the two rules from a snapshot the runtime reader validated.
// An unreadable snapshot (err) allows nothing. A snapshot from before these
// rules existed does not list them, and one from before site rules is empty.
func AILimits(s Snapshot, err error) AI {
	if err != nil {
		return AI{unknown: true}
	}
	limits := Unlimited()
	for _, f := range s.Entries {
		switch f.ID {
		case AIProviders:
			if string(f.Value) == `"all"` {
				continue
			}
			limits.all = false
			if json.Unmarshal(f.Value, &limits.routes) != nil {
				return AI{unknown: true}
			}
		case AIOwnKeys:
			if json.Unmarshal(f.Value, &limits.ownKeys) != nil {
				return AI{unknown: true}
			}
		}
	}
	return limits
}

// Limited reports whether any rule could pause anything.
func (a AI) Limited() bool { return !a.all || !a.ownKeys }

// OwnKeysOff reports whether personal API keys are paused by a rule that was read.
func (a AI) OwnKeysOff() bool { return !a.unknown && !a.ownKeys }

// Unknown reports that the rules could not be read, so nothing is allowed.
func (a AI) Unknown() bool { return a.unknown }

// AllRoutes reports whether routes outside the registry are allowed too.
func (a AI) AllRoutes() bool { return a.all }

// Off says why a route is paused, "" when it is not. ownKey tells whether an
// API key used on it is the person's own; a site key and a subscription
// (including a plan that connects with a key) are not.
func (a AI) Off(provider string, ownKey bool) string {
	switch {
	case a.unknown:
		return RulesUnknown
	case !a.all && !slices.Contains(a.routes, provider):
		return RouteOff
	case !a.ownKeys && ownKey && UsesAPIKey(provider):
		return OwnKeyOff
	}
	return ""
}

// UsesAPIKey reports whether a route is billed by use on an API key.
func UsesAPIKey(provider string) bool {
	r, ok := providerregistry.Get(provider)
	return ok && r.Payment == "api_key"
}

// Routes is the public registry with the paused routes marked, as a browser
// shows them: own_key pauses a personal key and not a copy of the site's.
func (a AI) Routes() []providerregistry.Route {
	routes := providerregistry.Routes()
	for i := range routes {
		routes[i].RuleOff = a.Off(routes[i].Provider, true)
	}
	return routes
}
