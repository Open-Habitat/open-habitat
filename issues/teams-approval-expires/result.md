# Teams approvals wait for the person

An unanswered message has no deadline while its asking Pi is running. On the next preparation, Habitat frees places held by ended Pis and expired send approvals. If all 128 places are still in use, the new message is refused rather than displacing a live question.

Allow still gives five minutes to send the exact reviewed message. Only the asking Pi launch can spend the approval, for the same account, connection binding and tool. The approval is spent before forwarding, so a lost reply does not cause a second send.

## Proof and limits

- The ticket-store regression advances a synthetic clock by 24 hours, prepares another message to exercise cleanup, then approves and spends the first approval once. It also checks the five-minute send window.
- The capacity test fills the 128 places, checks that a new preparation is refused, then ends and reaps the oldest question’s Pi and checks that the new preparation takes the freed place.
- Focused relay tests (with the race detector) cover the frozen payload, wrong Pi/account/tool, denial and lost reply. The pinned Pi test exercises the question and send through both direct and script tools against a synthetic Teams server. Focused integration tests cover Teams grants and settings.
- No live Teams message was sent. The 24-hour wait was simulated; approvals are not restored when Pi or the daemon stops.
