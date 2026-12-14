//go:build linux

package daemon

import (
	"bytes"
	"encoding/json"
)

const providerRetryType = "oh-provider-retry"

type providerRetryProof struct {
	Reply    string   `json:"reply"`
	Attempts []string `json:"attempts"`
}

// A plain context_edit is not a retry outcome: Pi can settle or be stopped
// after omitting a failure, and a later independent run can then answer.
func nativeProviderRetry(e nativeEntry) providerRetryProof {
	if e.Type != "custom" || !bytes.Contains(e.Raw, []byte(providerRetryType)) {
		return providerRetryProof{}
	}
	var record struct {
		CustomType string             `json:"customType"`
		Data       providerRetryProof `json:"data"`
	}
	if json.Unmarshal(e.Raw, &record) != nil || record.CustomType != providerRetryType ||
		!entryIDPattern.MatchString(record.Data.Reply) || len(record.Data.Attempts) == 0 || len(record.Data.Attempts) > 64 {
		return providerRetryProof{}
	}
	seen := map[string]bool{record.Data.Reply: true}
	for _, key := range record.Data.Attempts {
		if !entryIDPattern.MatchString(key) || seen[key] {
			return providerRetryProof{}
		}
		seen[key] = true
	}
	return record.Data
}

func resolvesProviderLimit(reply historyEntry) bool {
	return reply.Kind == "assistant" && (reply.StopReason == "stop" || reply.StopReason == "toolUse" ||
		(reply.StopReason == "error" && reply.ProviderLimit != nil && reply.ProviderLimit.Warning == nil))
}

// This projection never drops attempt entries or changes their outcome.
// A proven retry can replace an old limit with a newer one, or clear it
// after a model response. An abort or a different error is neither.
type providerRetryLimits struct {
	replies    map[string][]string
	superseded map[string]bool
}

func (p *providerRetryLimits) record(proof providerRetryProof) {
	if p.replies == nil {
		p.replies, p.superseded = map[string][]string{}, map[string]bool{}
	}
	p.replies[proof.Reply] = proof.Attempts
	for _, key := range proof.Attempts {
		p.superseded[key] = true
	}
}

func (p providerRetryLimits) apply(e *historyEntry) {
	if e.Kind != "assistant" {
		return
	}
	if p.superseded[e.Key] {
		e.ProviderLimit = nil
	}
	e.ProviderLimitSupersedes = p.replies[e.Key]
}
