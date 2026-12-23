package siterules

import "encoding/json"

// MailAccountsAllowed reads the mail_accounts rule from what the runtime
// reader returned. Unreadable rules allow nothing; a snapshot from before the
// rule existed does not list it, and its default applies.
func MailAccountsAllowed(s Snapshot, err error) bool {
	if err != nil {
		return false
	}
	for _, f := range s.Entries {
		if f.ID == MailAccounts {
			var allowed bool
			return json.Unmarshal(f.Value, &allowed) == nil && allowed
		}
	}
	return true
}
