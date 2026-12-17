package sitekeys

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"github.com/open-habitat/open-habitat/internal/ironproxy"
	"github.com/open-habitat/open-habitat/runtime/core/providerregistry"
	"io"
	"slices"
)

// SeedForPerson is the first-login seed as it is to be delivered: behind iron the
// person's proxy token in place of the site key, which stays in the gateway's
// record. Where iron has run but does not answer there is no seed, so the
// person's account is created without a key and an administrator can give it
// later.
func (a *Manager) SeedForPerson(ctx context.Context, subject string, seed *ModelSeed) *ModelSeed {
	if seed == nil {
		return nil
	}
	behind, down := a.IronMode()
	switch {
	case down:
		a.log.Warn("site_ai_key", "outcome", "refused", "reason", "key_proxy_unavailable", "subject", subject)
		return nil
	case !behind:
		return seed
	}
	token, err := a.iron.Token(ctx, subject)
	if err != nil {
		a.log.Warn("site_ai_key", "outcome", "refused", "reason", "key_proxy_unavailable", "subject", subject)
		return nil
	}
	given := *seed
	given.Key = token
	return &given
}

// keyForPerson is the key the site gives subject and what their daemon compares
// it with. Where no iron has run it is the site key itself. Behind iron it is
// the person's proxy token (made on a give, only looked up on a check), and
// every real copy of the site key, the current one included, counts as an
// earlier copy, which is how people who joined before iron get their token.
func (a *Manager) keyForPerson(ctx context.Context, subject string, k siteKeyRecord, m siteKeyMaterial, create bool) (string, siteKeyMaterial, error) {
	behind, down := a.IronMode()
	switch {
	case down:
		return "", m, ErrIronDown
	case !behind:
		return k.Key, m, nil
	}
	var token string
	var err error
	if create {
		token, err = a.iron.Token(ctx, subject)
	} else {
		token, err = a.iron.TokenIfAny(subject)
	}
	if err != nil {
		return "", m, ErrIronDown
	}
	m.Earlier = append(slices.Clone(m.Earlier), m.Current)
	m.Current = siteKeyFingerprint(m.Salt, token)
	return token, m, nil
}

// SaveOwnModel keeps the existing key when Pi definitively refused a swap;
// an uncertain reply may have already installed the token, so keep its key.
func (a *Manager) SaveOwnModel(ctx context.Context, target Person, svc ironproxy.Service, key, expect string) (string, error) {
	token, err := a.iron.Token(ctx, target.Subject)
	if err != nil {
		return "", err
	}
	var outcome string
	err = a.iron.SetOwnChecked(ctx, target.Subject, svc, key, func() (bool, error) {
		var swapErr error
		outcome, swapErr = a.saveProxyToken(ctx, target, svc.Name, token, key[len(key)-4:], expect)
		switch {
		case outcome == "conflict":
			return false, ironproxy.ErrProviderConflict
		case outcome == "changed", errors.Is(swapErr, ErrNotSent):
			return false, swapErr
		default:
			return true, swapErr
		}
	})
	return outcome, err
}

// saveProxyToken has target's daemon make token Pi's key of provider and
// answers saved, changed (the expected key was no longer there), or conflict
// (the daemon did not overwrite a competing plan or credential kind).
func (a *Manager) saveProxyToken(ctx context.Context, target Person, provider, token, suffix, expect string) (string, error) {
	req := map[string]any{"schema_version": 1, "action": "save", "provider": provider, "token": token, "suffix": suffix}
	if expect != "" {
		req["expect"] = expect
	}
	body, _ := json.Marshal(req)
	b, err := target.post(ctx, OwnModelPath, body)
	if err != nil {
		return "", err
	}
	var reply struct {
		SchemaVersion int    `json:"schema_version"`
		Outcome       string `json:"outcome"`
	}
	dec := json.NewDecoder(bytes.NewReader(b))
	dec.DisallowUnknownFields()
	if dec.Decode(&reply) != nil || reply.SchemaVersion != 1 || reply.Outcome != "saved" && reply.Outcome != "changed" && reply.Outcome != "conflict" {
		return "", errors.New("key reply invalid")
	}
	return reply.Outcome, nil
}

// exportKeys reads literal keys in one call; probing every route would run
// the same native Pi helper on each of the mostly unconnected providers.
func (a *Manager) exportKeys(ctx context.Context, target Person) (map[string]string, error) {
	b, err := target.Post(ctx, OwnModelPath, []byte(`{"schema_version":1,"action":"export_all"}`), 8192)
	if err != nil {
		return nil, err
	}
	var reply struct {
		SchemaVersion int               `json:"schema_version"`
		Keys          map[string]string `json:"keys"`
	}
	dec := json.NewDecoder(bytes.NewReader(b))
	dec.DisallowUnknownFields()
	if dec.Decode(&reply) != nil || dec.Decode(new(any)) != io.EOF || reply.SchemaVersion != 1 || reply.Keys == nil {
		return nil, errors.New("key reply invalid")
	}
	for id, key := range reply.Keys {
		if !providerregistry.ValidKey(id, key) {
			return nil, errors.New("key reply invalid")
		}
	}
	return reply.Keys, nil
}

// MoveOwnModels moves the person's literal provider keys out of their Pi behind
// iron: each key is filed with iron first and then replaced in Pi by the
// token, only where Pi still holds that very key, so a key that failed half
// way is in both places and one the person changed meanwhile is left alone.
// A copy of the site key is not the person's own: it is replaced by their
// token as the site key's give does. It returns the providers moved; a dry
// run names the providers it would move and writes nothing.
func (a *Manager) MoveOwnModels(ctx context.Context, target Person, dry bool, guard Guard, route Route) ([]string, error) {
	if behind, down := a.IronMode(); down {
		return nil, ErrIronDown
	} else if !behind {
		return nil, nil
	}
	moved := []string{}
	keys, failed := a.exportKeys(ctx, target)
	if failed != nil {
		return moved, failed
	}
	siteProvider := a.modelProvider()
	for _, id := range providerregistry.KeyIDs() {
		if ctx.Err() != nil {
			return moved, ctx.Err()
		}
		if siteProvider == id {
			state, err := a.CheckModelFor(ctx, "", target.Subject, guard, route)
			if err == nil && (state == "current" || state == "earlier") {
				if dry {
					moved = append(moved, id)
					continue
				}
				if outcome, err := a.GiveModelTo(ctx, "", target.Subject, guard, route, nil); err != nil || outcome != "seeded" && outcome != "replaced" && outcome != "already_current" {
					failed = errors.New("site key not replaced")
				}
				continue
			}
		}
		key := keys[id]
		if key == "" {
			continue
		}
		if dry {
			moved = append(moved, id)
			continue
		}
		svc, _ := ironproxy.ModelService(id)
		outcome, err := a.SaveOwnModel(ctx, target, svc, key, key)
		if err != nil {
			failed = err
		} else if outcome == "saved" {
			moved = append(moved, id)
		}
	}
	return moved, failed
}

func (a *Manager) modelProvider() string {
	a.mu.Lock()
	defer a.mu.Unlock()
	if a.siteKey == nil {
		return ""
	}
	return a.siteKey.Provider
}

const OwnModelPath = "/internal/v1/pi/key"
