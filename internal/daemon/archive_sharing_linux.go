//go:build linux

package daemon

import "strings"

// archiveParticipantWire is one person affected by ending a conversation's
// sharing, in the archive question, refusal, reply and contract. state keeps
// the product's own distinction between a joined participant and a pending
// invitation.
type archiveParticipantWire struct {
	Subject     string `json:"subject"`
	DisplayName string `json:"display_name"`
	State       string `json:"state"`
}

func validArchiveEndSharing(list []string) bool {
	if len(list) > maxMembersPerConversation {
		return false
	}
	seen := map[string]bool{}
	for _, subj := range list {
		if !validMemberSubject(subj) || seen[subj] {
			return false
		}
		seen[subj] = true
	}
	return true
}

func archiveParticipantsOf(conv *membershipSettings) []archiveParticipantWire {
	out := []archiveParticipantWire{}
	if conv == nil {
		return out
	}
	for _, x := range conv.Members {
		out = append(out, archiveParticipantWire{Subject: x.Subject, DisplayName: x.DisplayName, State: x.State})
	}
	return out
}

// readArchiveParticipants reads the people whose access or invitation an
// archive would end. A record that cannot be read is unknown, never an empty
// record: the archive refuses instead of archiving a shared conversation
// without naming anyone. It takes only memberMu, like the other membership
// reads.
func (c *ConversationController) readArchiveParticipants(key string) ([]archiveParticipantWire, bool) {
	c.memberMu.Lock()
	defer c.memberMu.Unlock()
	record, err := loadMembership(c.home)
	if err != nil {
		return []archiveParticipantWire{}, false
	}
	return archiveParticipantsOf(record.Conversations[key]), true
}

// archiveSharingAgreementMissing says whether someone is in the record who was
// not in the exact list the person saw. An agreement covers only that list.
func archiveSharingAgreementMissing(list []archiveParticipantWire, agreed []string) bool {
	ok := map[string]bool{}
	for _, subj := range agreed {
		ok[subj] = true
	}
	for _, p := range list {
		if !ok[p.Subject] {
			return true
		}
	}
	return false
}

// endConversationSharing ends a conversation's membership record for an
// archive. Under memberMu it rechecks that the record still names only people
// the person agreed to end sharing with, so somebody added after the question
// was shown is asked about again instead of being removed by stale agreement.
// It returns the people that were ended, the removed record so a later failed
// archive can put sharing back, and whether the agreement still covered them.
func (c *ConversationController) endConversationSharing(key string, agreed []string) ([]archiveParticipantWire, *membershipSettings, bool, error) {
	c.memberMu.Lock()
	defer c.memberMu.Unlock()
	record, err := loadMembership(c.home)
	if err != nil {
		return []archiveParticipantWire{}, nil, false, err
	}
	conv := record.Conversations[key]
	ended := archiveParticipantsOf(conv)
	if archiveSharingAgreementMissing(ended, agreed) {
		return ended, nil, false, nil
	}
	if conv != nil {
		delete(record.Conversations, key)
		c.endGuestStreamsLocked(key, "")
		c.dropPresence(strings.TrimPrefix(key, "pi:"), "")
		if err := saveMembership(c.home, record); err != nil {
			return ended, conv, true, err
		}
		c.publishMembers(key, nil)
		return ended, conv, true, nil
	}
	c.endGuestStreamsLocked(key, "")
	return ended, nil, true, nil
}

// restoreConversationSharing puts back a membership record whose end was
// written before a later archive step failed, so an active conversation keeps
// its participants and invitations. A failed archive already says so as a
// plain error; a rollback failure is rare and the caller still refuses.
func (c *ConversationController) restoreConversationSharing(key string, conv *membershipSettings) error {
	if conv == nil {
		return nil
	}
	c.memberMu.Lock()
	defer c.memberMu.Unlock()
	record, err := loadMembership(c.home)
	if err != nil {
		return err
	}
	if record.Conversations[key] != nil {
		return nil
	}
	record.Conversations[key] = conv
	if err := saveMembership(c.home, record); err != nil {
		return err
	}
	c.publishMembers(key, conv)
	return nil
}
