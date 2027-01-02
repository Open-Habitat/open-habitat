---
created: 2027-01-02
updated: 2027-01-02
type: feature
status: testing
priority: high
preparation: ready
---

# Tell the person before their Claude sign-in ends

A Claude subscription's sign-in lasts about four weeks. Using it, or the automatic renewal of its access token, does not extend it: the person has to sign in again. Habitat says nothing beforehand. When the sign-in ends, agents stop answering and scheduled runs do not start, and a newer user does not know why. A pilot user learned of it only because an agent happened to notice (1.1.2027). The maintainer asked for an advance warning, prototypes first, ahead of other new work (2.1.2027).

Known:
- Claude Code reports when the sign-in ends. `claude auth status --text` gives a range of a few days ("between … and …"); the JSON's `loginExpiresAt` is the later end. The warning counts from the earlier day.
- Signing in again before the end is possible and starts a new period: <https://code.claude.com/docs/en/authentication>.
- `ended-claude-login-reads-connected` covers a sign-in that has already ended; it deliberately does not interpret the expiry.

## Next action

Build *Kello* and the mark on the schedule from round 1 (`design-system/prototypes/rounds/2027-01-02-claude-ends-1`, `NOTES.md`, *Toteutus*), ahead of other new work.

## Acceptance Criteria

- [ ] The person is told some days before the sign-in may end, in a place they meet also when they only read conversations, and gets to the renewal in one press.
- [ ] Renewing makes the warning go away at once, and no running work is lost by it.
- [ ] Scheduled runs and work that would fall after the end are taken into account.
- [ ] An unknown end date gives no warning and no false reassurance.
- [ ] The texts do not promise an exact moment.

## Decisions

### 2027-01-02T05:27:00Z · @jari

(via conductor) 2.1.2027 on round 1: **Kello**, together with the mark on the schedule from *Käyttöpaikka*.
