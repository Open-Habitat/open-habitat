# Result

Queue reconciliation now runs on either the acknowledgment or the queue/history observation. An acknowledged steer that has left the native queue disappears as soon as its native user entry is present. That entry cannot settle a second equal send; an equal message still in the queue remains visible.

The hook regression covers both arrival orders, an equal message still waiting, and a distinct second native delivery. The browser case that lets a steer arrive after turn end passed 3/3 with two workers and reply jitter, and 3/3 with Chromium slowed 4× and reply jitter.

## Changelog

- A steer that reaches the agent just as a turn ends no longer stays in the composer queue after it appears in the conversation.
